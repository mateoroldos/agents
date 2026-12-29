// Turns the film into pictures and video.
//   node shoot.mjs sheet out/a.jpg              32 frames across the whole film
//   node shoot.mjs sheet out/a.jpg 1.2 3 4.55   these moments
//   node shoot.mjs sheet out/a.jpg 4.55         one moment, full size
//   node shoot.mjs sheet out/a.jpg 2..3.5       32 frames from 2s to 3.5s, to judge motion
//   node shoot.mjs render out/film.mp4          the video, with sound.wav if it exists
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import puppeteer from 'puppeteer-core'
import { cuts } from './cuts.js'

const FPS = 24, WORKERS = 2
const CHROME = process.env.CHROME ?? ['/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].find(existsSync)
const [mode, out, ...times] = process.argv.slice(2)
if (!['sheet', 'render'].includes(mode) || !out) throw Error('usage: node shoot.mjs sheet|render <file> [times]')
if (!CHROME) throw Error('no Chrome found: set CHROME to its path')
mkdirSync(dirname(out), { recursive: true })

const openFilm = async () => {
  const profile = mkdtempSync(join(tmpdir(), 'pixel-trailer-'))
  const args = ['--allow-file-access-from-files', '--ignore-gpu-blocklist', '--force-color-profile=srgb', ...(process.platform === 'linux' ? ['--use-angle=gl-egl'] : [])]
  const browser = await puppeteer.launch({ executablePath: CHROME, headless: true, userDataDir: profile, args })
  const close = async () => { await browser.close(); rmSync(profile, { recursive: true, force: true }) }

  try {
    const page = await browser.newPage()
    page.on('pageerror', e => console.error(e.message))
    page.on('requestfailed', r => console.error('missing', r.url()))
    await page.goto(new URL('index.html', import.meta.url).href)
    await page.evaluate(() => window.ready ?? Promise.reject(Error('the film did not load')))
    return { page, close }
  } catch (e) { await close(); throw e }
}

const sheet = async () => {
  const span = (a, b, n = 32) => Array.from({ length: n }, (_, i) => a + (b - a) * (i + .5) / n)
  const at = times.length ? times.flatMap(x => x.includes('..') ? span(...x.split('..').map(Number)) : Number(x)) : span(0, cuts.end)
  if (!at.every(Number.isFinite)) throw Error('times are seconds, or a range such as 2..3.5')

  const { page, close } = await openFilm()
  try {
    const { data, cut } = await page.evaluate(at => {
      const columns = at.length > 1 ? 4 : 1, w = 1920 / columns, h = 1080 / columns, label = 22, cut = new Map()
      const c = Object.assign(document.createElement('canvas'), { width: columns * w, height: Math.ceil(at.length / columns) * (h + label) })
      const q = c.getContext('2d')
      q.font = '15px monospace'
      at.forEach((t, i) => {
        const x = i % columns * w, y = Math.floor(i / columns) * (h + label)
        for (const words of window.film.seek(t)) if (!cut.has(words)) cut.set(words, t)
        q.drawImage(document.querySelector('#film'), x, y, w - 4, h)
        q.fillStyle = '#fff'
        q.fillText(t.toFixed(2) + 's', x + 4, y + h + 16)
      })
      return { data: c.toDataURL('image/jpeg', .92).split(',')[1], cut: [...cut] }
    }, at)
    writeFileSync(out, Buffer.from(data, 'base64'))
    console.log([`${out}: ${at.length} frames`, ...cut.map(([words, t]) => `"${words}" is cut off, first at ${t.toFixed(2)}s`)].join('\n'))
  } finally { await close() }
}

// JPEG, because packing each frame as PNG takes longer than drawing it.
const renderPiece = async (file, from, to) => {
  const { page, close } = await openFilm()
  const ffmpeg = spawn('ffmpeg', ['-v', 'error', '-y', '-f', 'image2pipe', '-framerate', `${FPS}`, '-c:v', 'mjpeg', '-i', '-',
    '-vf', 'scale=in_color_matrix=bt601:in_range=pc:out_color_matrix=bt709:out_range=tv,format=yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709',
    '-c:v', 'libx264', '-preset', 'faster', '-crf', '21', '-maxrate', '10M', '-bufsize', '20M', '-threads', '4', file], { stdio: ['pipe', 'inherit', 'inherit'] })
  const closed = once(ffmpeg, 'close')

  try {
    for (let i = from; i < to; i++) {
      const data = await page.evaluate(t => { window.film.seek(t); return document.querySelector('#film').toDataURL('image/jpeg', .97).split(',')[1] }, (i + .001) / FPS)
      if (!ffmpeg.stdin.write(Buffer.from(data, 'base64'))) await once(ffmpeg.stdin, 'drain')
    }
  } finally {
    ffmpeg.stdin.end()
    await closed
    await close()
  }
}

/** The average light of each frame, 0..1. */
const measureLight = file => {
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', file, '-vf', 'scale=64:36,format=gray', '-f', 'rawvideo', '-'], { maxBuffer: 1 << 30 })
  return Array.from({ length: raw.length / 2304 }, (_, i) => raw.subarray(i * 2304, (i + 1) * 2304).reduce((a, b) => a + (b / 255) ** 2.2, 0) / 2304)
}

/** The most flashes in any second. Average light misses a small bright area that flashes. */
const countFlashes = light => {
  const swings = []
  let extreme = light[0], direction = 0
  light.forEach((l, i) => {
    if (Math.sign(l - extreme) === direction) extreme = l
    else if (Math.abs(l - extreme) >= .1) { direction = Math.sign(l - extreme); extreme = l; swings.push(i) }
  })
  return Math.max(0, ...swings.map((s, i) => swings.slice(i).filter(x => x < s + FPS).length)) / 2
}

const render = async () => {
  const total = Math.round(cuts.end * FPS), work = mkdtempSync(join(dirname(out), 'pieces-')), started = Date.now()
  try {
    const pieces = Array.from({ length: WORKERS }, (_, i) => ({ file: `${i}.mp4`, from: Math.round(total * i / WORKERS), to: Math.round(total * (i + 1) / WORKERS) }))
    const results = await Promise.allSettled(pieces.map(p => renderPiece(join(work, p.file), p.from, p.to)))
    for (const r of results) if (r.status === 'rejected') throw r.reason

    writeFileSync(join(work, 'list.txt'), pieces.map(p => `file '${p.file}'`).join('\n'))
    const sound = existsSync('sound.wav') ? ['-i', 'sound.wav', '-map', '0:v', '-map', '1:a', '-c:a', 'aac', '-b:a', '256k'] : []
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-f', 'concat', '-i', join(work, 'list.txt'), ...sound, '-c:v', 'copy', '-movflags', '+faststart', out], { stdio: 'inherit' })

    const light = measureLight(out)
    if (light.length !== total) throw Error(`${out} has ${light.length} of ${total} frames`)
    console.log(`${out}: ${total} frames, ${sound.length ? 'with sound' : 'silent'}, in ${Math.round((Date.now() - started) / 1000)}s`)

    const flashes = countFlashes(light)
    console.log(flashes > 3 ? `WARNING: ${flashes} flashes in one second. More than 3 can cause seizures: soften them.` : `flashes: at most ${flashes} in a second`)
  } finally { rmSync(work, { recursive: true, force: true }) }
}

await (mode === 'sheet' ? sheet() : render())
