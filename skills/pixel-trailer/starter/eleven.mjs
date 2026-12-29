// Voices and music from ElevenLabs. The key is read from a file and goes only to api.elevenlabs.io.
//   node eleven.mjs voice <key-file> [ids]              every line in lines.json, or only these
//   node eleven.mjs music <key-file> <plan.json> <out.mp3>
import { execFileSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname } from 'node:path'

const [mode, keyFile, ...rest] = process.argv.slice(2)
if (!['voice', 'music'].includes(mode) || !keyFile) throw Error('usage: node eleven.mjs voice|music <key-file> …')
const key = readFileSync(keyFile, 'utf8').trim()

const request = async (path, body) => {
  const r = await fetch(`https://api.elevenlabs.io/v1/${path}?output_format=mp3_44100_128`, {
    method: 'POST', headers: { 'xi-api-key': key, 'content-type': 'application/json' }, body: JSON.stringify(body), signal: AbortSignal.timeout(280_000),
  })
  if (!r.ok) throw Error(`${path}: ${r.status} ${(await r.text()).replaceAll(key, '***').slice(0, 500)}`)
  return Buffer.from(await r.arrayBuffer())
}

const trim = 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse'
const treatments = {
  none: 'anull',
  announcer: 'asetrate=44100*.885,aresample=48000,atempo=1.09,bass=g=5:f=110,acompressor=threshold=.08:ratio=4:attack=4:release=140:makeup=2,aecho=.9:.5:60|95:.12|.08',
  robot: 'asetrate=44100*1.18,aresample=48000,atempo=.92,vibrato=f=7:d=.25,aecho=.8:.6:9|14:.45|.3,acrusher=bits=8:mix=.35:mode=log',
}

if (mode === 'music') {
  const [plan, out] = rest
  mkdirSync(dirname(out), { recursive: true })
  writeFileSync(out, await request('music', JSON.parse(readFileSync(plan))))
  console.log('saved', out)
} else {
  const lines = JSON.parse(readFileSync('lines.json')), queue = rest.length ? rest : Object.keys(lines)
  mkdirSync('voice', { recursive: true })

  const speak = async id => {
    const { text, voice, treatment = 'none', seed = 1 } = lines[id], mp3 = `voice/${id}.mp3`, wav = `voice/${id}.wav`
    writeFileSync(mp3, await request(`text-to-speech/${voice}`, { text, model_id: 'eleven_v4', seed, voice_settings: { stability: .35, similarity_boost: .8, style: .6 } }))
    execFileSync('ffmpeg', ['-v', 'error', '-nostdin', '-y', '-i', mp3, '-af', `${trim},${treatments[treatment]}`, '-ac', '1', '-ar', '48000', wav])
    const seconds = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', wav])
    console.log(`${id}  ${seconds.toFixed(2)}s  ${text}`)
  }
  const worker = async () => { while (queue.length) await speak(queue.shift()) }
  await Promise.all([worker(), worker(), worker()])
}
