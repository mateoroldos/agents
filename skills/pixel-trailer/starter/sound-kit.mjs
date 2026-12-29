// The mixing desk, and effects made from noise and sine waves. Times are seconds, gains are decibels.
import { spawnSync } from 'node:child_process'

const RATE = 48000, LOUDNESS = -16, PI = Math.PI
const gainOf = db => 10 ** (db / 20)
const ffmpeg = (args, input) => {
  const r = spawnSync('ffmpeg', ['-hide_banner', '-nostdin', ...args], { input, maxBuffer: 1 << 30 })
  if (r.status) throw Error(`${r.error ?? r.stderr}`)
  return r
}

export const createDesk = length => {
  const N = Math.ceil(length * RATE)
  const tracks = { voice: new Float32Array(N * 2), music: new Float32Array(N * 2), effects: new Float32Array(N * 2) }

  /** Places a sound file. Levels are evened out first, so gain 0 is a good start; `skip` seconds of the file are left out. */
  const play = (track, file, at, { gain = 0, skip = 0, length = Infinity, fadeIn = .005, fadeOut = .05 } = {}) => {
    const { stdout } = ffmpeg(['-v', 'error', '-i', file, '-af', 'loudnorm=I=-16:TP=-2', '-ac', '2', '-ar', `${RATE}`, '-f', 'f32le', '-'])
    const s = new Float32Array(stdout.buffer.slice(stdout.byteOffset, stdout.byteOffset + stdout.length))
    const start = Math.round(at * RATE), from = Math.round(skip * RATE), n = Math.min(s.length / 2 - from, Math.round(length * RATE), N - start)
    if (n <= 0) throw Error(`${file} has nothing to play at ${at}s`)

    for (let i = 0; i < n * 2; i++) {
      const frame = i >> 1, k = gainOf(gain) * Math.min(1, frame / (fadeIn * RATE), (n - frame) / (fadeOut * RATE))
      tracks[track][start * 2 + i] += s[from * 2 + i] * k
    }
  }

  let seed = 7
  const rand = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 2147483648 - 1
  /** The base of every effect: f(t, state) gives one sample, about -1..1. */
  const make = (at, length, f, gain = 0) => {
    const start = Math.round(at * RATE), state = {}
    for (let i = 0; i < length * RATE && start + i < N; i++) {
      const v = f(i / RATE, state) * gainOf(gain)
      if (start + i >= 0) { tracks.effects[(start + i) * 2] += v; tracks.effects[(start + i) * 2 + 1] += v }
    }
  }
  const lowpass = (s, key, x, hz) => s[key] = (s[key] ?? 0) + (1 - Math.exp(-2 * PI * hz / RATE)) * (x - (s[key] ?? 0))
  // Kept under 7500 Hz, where this filter stays stable.
  const bandpass = (s, x, hz, q = .3) => {
    s.low ??= 0
    s.band ??= 0
    const c = 2 * Math.sin(PI * Math.min(Math.max(hz, 60), 7500) / RATE)
    s.low += c * s.band
    s.band += c * (x - s.low - q * s.band)
    return s.band * q * 2
  }

  const effects = {
    /** A deep hit, for words that land. */
    boom: (at, gain = 0, length = 2.4) => make(at, length, (t, s) => {
      s.phase = (s.phase ?? 0) + (30 + 85 * Math.exp(-t * 14)) / RATE
      return .8 * Math.tanh(1.6 * Math.sin(2 * PI * s.phase) * Math.exp(-t * 2.1) + lowpass(s, 'n', rand(), 900 * Math.exp(-t * 6) + 60) * 5 * Math.exp(-t * 4) + rand() * .5 * Math.exp(-t * 60))
    }, gain),
    /** The film-trailer brass blast. */
    braam: (at, gain = 0, hz = 55, length = 2.6) => make(at, length, (t, s) => {
      const saw = [[1, 1], [1.005, 1], [1.5, .6], [2.01, .5]].reduce((v, [m, k]) => v + ((t * hz * m) % 1 * 2 - 1) * k, 0)
      return Math.tanh(lowpass(s, 'a', saw, 260 + 900 * Math.exp(-t * 2)) * 1.4) * Math.min(1, t / .03) * Math.exp(-t * 1.3) * .55
    }, gain),
    thunder: (at, gain = 0) => make(at, 3.2, (t, s) => {
      s.crack = rand() > .9993 ? 1 : (s.crack ?? 1) * .9997
      return Math.tanh(lowpass(s, 'a', rand(), 160 + 2200 * Math.exp(-t * 7)) * 7 * (.35 + s.crack)) * Math.exp(-t * 1.2) * .7
    }, gain),
    /** Air moving from one pitch to another: up into a cut, down after it. */
    whoosh: (at, length, fromHz, toHz, gain = 0) => make(at, length, (t, s) =>
      bandpass(s, rand(), fromHz * (toHz / fromHz) ** (t / length), .35) * Math.sin(PI * t / length) ** 2 * 1.6, gain),
    /** A bell; low and short, it is a heartbeat. */
    tone: (at, hz, length, gain = 0, decay = 6) => make(at, length, t =>
      (Math.sin(2 * PI * hz * t) + .3 * Math.sin(2 * PI * hz * 2.01 * t)) * Math.exp(-t * decay) * Math.min(1, t * 400), gain),
    click: (at, gain = 0, hz = 1800) => make(at, .05, (t, s) => bandpass(s, rand(), hz, .4) * Math.exp(-t * 110) * 3, gain),
    rain: (at, length, gain = 0) => make(at, length, (t, s) => {
      const x = rand()
      return ((x - lowpass(s, 'h', x, 1800)) * .16 + (rand() > .9985 ? rand() * .35 : 0)) * Math.min(1, t / .15, (length - t) / .15)
    }, gain),
    wind: (at, length, gain = 0) => make(at, length, (t, s) =>
      bandpass(s, rand(), 560 + 240 * Math.sin(t * 1.3) + 170 * Math.sin(t * 2.9), .22) * Math.min(1, t / .3, (length - t) / .3), gain),
    /** Rising noise and pitch, to cut dead at the end. */
    riser: (at, length, gain = 0) => make(at, length, (t, s) => {
      const q = t / length
      s.phase = (s.phase ?? 0) + (120 + 620 * q * q) / RATE
      return bandpass(s, rand(), 250 * 26 ** q, .2) * q * q * 1.5 + Math.sin(2 * PI * s.phase) * q ** 3 * .3
    }, gain),
  }

  /** Mixes, masters and saves. Music steps down under the voice; `silences` are [from, to] with only the voice left. */
  const save = (file, { silences = [] } = {}) => {
    const { voice, music, effects } = tracks, out = new Float32Array(N * 2)
    let level = 0, duck = 0
    for (let i = 0; i < N; i++) {
      level = Math.max(Math.abs(voice[i * 2]), Math.abs(voice[i * 2 + 1]), level * .99993)
      const talking = level > .03 ? 1 : 0, t = i / RATE
      duck += (talking - duck) / ((talking ? .025 : .22) * RATE)
      const open = silences.some(([a, b]) => t >= a && t < b) ? 0 : 1

      for (const c of [i * 2, i * 2 + 1]) out[c] = voice[c] * 1.15 + (music[c] * gainOf(-7.5 * duck) * .85 + effects[c] * gainOf(-3 * duck) * .62) * open
    }

    const loudest = out.reduce((a, x) => Math.max(a, Math.abs(x)), 0)
    if (!(loudest > 0 && loudest < 6)) throw Error(`the mix peaks at ${loudest}: silent, or an effect blew up`)

    const raw = ['-f', 'f32le', '-ar', `${RATE}`, '-ac', '2', '-i', '-'], samples = Buffer.from(out.buffer)
    const measure = (input, filters, data) => `${ffmpeg([...input, '-af', `${filters}ebur128=peak=true`, '-f', 'null', '-'], data).stderr}`.split('Summary:')[1]
    const glue = 'highpass=f=28,acompressor=threshold=.35:ratio=2.5:attack=8:release=160,'
    const lift = LOUDNESS - Number(measure(raw, glue, samples).match(/I:\s+(\S+)/)[1])

    // The limiter runs at 192 kHz and leaves room, because AAC adds peaks of its own.
    ffmpeg(['-v', 'error', '-y', ...raw, '-af', `${glue}volume=${lift}dB,aresample=192000,alimiter=limit=.66:attack=2:release=70:level=false,aresample=${RATE}`, '-c:a', 'pcm_s24le', file], samples)
    const report = measure(['-i', file], '')
    console.log(`${file}: ${report.match(/(I|Peak):\s+\S+ \S+/g).join(', ')}`)
  }

  return { play, make, save, ...effects }
}
