// A 480×270 pixel world and a sharp 1920×1080 layer of type, put through one lens.
import { SHADER } from './lens.js'

export const VW = 480, VH = 270, W = 1920, H = 1080
const PI = Math.PI

// Motion. Everything is a function of time: never keep state between frames.
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
export const mix = (a, b, q) => a + (b - a) * q
export const linear = x => x
export const easeIn = x => x ** 3
export const easeOut = x => 1 - (1 - x) ** 3
export const easeInOut = x => x * x * (3 - 2 * x)
/** 0 before `at`, 1 after `at + d`. */
export const progress = (t, at, d, ease = easeOut) => ease(clamp((t - at) / d))

// Noise. Use `hash` instead of Math.random, or frames stop being repeatable.
export const hash = (x, y = 0) => {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Smooth noise, 0..1. */
export const noise = (x, y) => {
  const a = Math.floor(x), b = Math.floor(y), u = easeInOut(x - a), v = easeInOut(y - b)
  return mix(mix(hash(a, b), hash(a + 1, b), u), mix(hash(a, b + 1), hash(a + 1, b + 1), u), v)
}
/** Cloudy noise, 0..1: stretch x for clouds, y for smoke. */
export const fbm = (x, y, octaves = 4) => {
  let sum = 0, a = .5
  for (let i = 0; i < octaves; i++) { sum += a * noise(x, y); x = x * 2.03 + 17; y = y * 2.03 + 9; a *= .5 }
  return sum / (1 - .5 ** octaves)
}
/** Calls f(i, r1, r2, r3) with three fixed random numbers for each particle. */
export const particles = (n, f) => { for (let i = 0; i < n; i++) f(i, hash(i, 1), hash(i, 2), hash(i, 3)) }

const canvas = (width, height) => Object.assign(document.createElement('canvas'), { width, height })
const worldCanvas = canvas(VW, VH), typeCanvas = canvas(W, H)

/** The pixel world's 2D context, 480×270. */
export const world = worldCanvas.getContext('2d', { willReadFrequently: true })
/** The type layer's 2D context, 1920×1080. */
export const type = typeCanvas.getContext('2d')
world.imageSmoothingEnabled = false

// The pixel world
export const rect = (x, y, w, h, color) => {
  world.fillStyle = color
  world.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
}

/** Dark to light, five to seven colours each: few colours are what make it look painted. Add your own from film.js. */
export const palettes = {
  dusk: ['#0d0820', '#2a1046', '#5e1a55', '#a92a4f', '#ea5a38', '#ff9a3f', '#ffd98a'],
  storm: ['#03050a', '#080d18', '#101a2b', '#1c2c43', '#31475f', '#5d7a90'],
  red: ['#100004', '#33000a', '#6d0510', '#b8160f', '#f04a12', '#ffa52b', '#fff0a0'],
  night: ['#04051a', '#080a2a', '#0f1340', '#1b1f5c', '#2f2f7c', '#54489a'],
  sand: ['#3a1408', '#70280c', '#a8480f', '#d97a1e', '#f3ad48', '#ffdf90'],
  ice: ['#15243c', '#25446a', '#4777a0', '#83b2cf', '#c2e0ec', '#f4fbff'],
  dawn: ['#4a1f63', '#a03673', '#ec6a5a', '#ffa64d', '#ffd773', '#fff6c8'],
  day: ['#0d63c9', '#1c86e8', '#46aef5', '#8fd6fb', '#d9f4ff', '#ffffff'],
}

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5]
const pixels = world.createImageData(VW, VH)
const toRgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const rgbPalettes = new Map()

/** Paints rows y0..y1 from f(x, y) in 0..1 with a palette, dithered like an old game. */
export const paint = (name, f, y0 = 0, y1 = VH) => {
  if (!rgbPalettes.has(name)) rgbPalettes.set(name, palettes[name].map(toRgb))
  const colors = rgbPalettes.get(name), last = colors.length - 1

  for (let y = y0; y < y1; y++) for (let x = 0; x < VW; x++) {
    const dither = (BAYER[(y & 3) * 4 + (x & 3)] + .5) / 16
    const color = colors[Math.min(last, Math.floor(clamp(f(x, y)) * last + dither))]
    pixels.data.set(color, (y * VW + x) * 4)
    pixels.data[(y * VW + x) * 4 + 3] = 255
  }

  world.putImageData(pixels, 0, 0, 0, y0, VW, y1 - y0)
}

/** A small picture from rows of letters; a letter without a colour is transparent. */
export const sprite = (rows, colors) => {
  const c = canvas(rows[0].length, rows.length), q = c.getContext('2d')
  rows.forEach((row, y) => [...row].forEach((letter, x) => {
    if (colors[letter]) { q.fillStyle = colors[letter]; q.fillRect(x, y, 1, 1) }
  }))
  return c
}
/** Loads a picture file. Await it at the top of film.js. */
export const picture = async src => { const i = new Image(); i.src = src; await i.decode(); return i }
/** Draws a sprite or picture. Keep `scale` whole, so pixels stay square. */
export const put = (image, x, y, scale = 1) =>
  world.drawImage(image, Math.round(x), Math.round(y), image.width * scale, image.height * scale)
/** The image as one flat colour, for silhouettes and rim light. */
export const flat = (image, color) => {
  const c = canvas(image.width, image.height), q = c.getContext('2d')
  q.drawImage(image, 0, 0)
  q.globalCompositeOperation = 'source-in'
  q.fillStyle = color
  q.fillRect(0, 0, c.width, c.height)
  return c
}
/** Adds light over what is already there, so draw small details such as pupils after it. */
export const glow = (x, y, r, color, opacity = 1) => {
  const q = world.createRadialGradient(x, y, 0, x, y, r)
  q.addColorStop(0, color)
  q.addColorStop(1, 'transparent')
  world.save()
  world.globalCompositeOperation = 'lighter'
  world.globalAlpha = opacity
  world.fillStyle = q
  world.fillRect(x - r, y - r, 2 * r, 2 * r)
  world.restore()
}

// The black bars hide the top and bottom 138 rows of type, and 35 rows of the world. Zoom pushes more behind them.
const BAR = .128
let boxes = []
/** Words the frame's edge or the bars cut off, once the lens has zoomed. */
const cutOff = ({ zoom, center: [cx, cy], bars }) => {
  const x = v => (v / W - cx) * zoom + cx, y = v => (v / H - cy) * zoom + cy, bar = BAR * bars
  return boxes.filter(b => x(b.left) < 0 || x(b.right) > 1 || y(b.top) < bar || y(b.bottom) > 1 - bar).map(b => b.words)
}

// Type
const gradient = (size, colors) => {
  const q = type.createLinearGradient(0, -size / 2, 0, size / 2)
  colors.forEach((c, i) => q.addColorStop(i / (colors.length - 1), c))
  return q
}
export const gold = size => gradient(size, ['#fff6cf', '#ffd45e', '#c9801c', '#ffe9a0', '#e09a2c'])
export const metal = size => gradient(size, ['#ffffff', '#cfdcec', '#8a9db9', '#f6faff', '#a9b9d0'])

/** One line of words, centred on x and y. Sheets warn when it is cut off, unless `cropped` says that is on purpose. */
export const text = (words, x, y, size, o = {}) => {
  const { font = 'serif-display', weight = 400, fill = '#fff', align = 'center', spacing = .04, opacity = 1, scale = 1, glow, stroke = 0, cropped = false } = o

  type.save()
  type.globalAlpha *= opacity
  type.translate(x, y)
  type.scale(scale, scale)
  type.font = `${weight} ${size}px ${font}`
  type.letterSpacing = `${size * spacing}px`
  type.textAlign = align
  type.textBaseline = 'middle'

  // Words fading out or still landing may leave the frame.
  if (!cropped && opacity > .5 && scale < 1.1) {
    const m = type.measureText(words)
    boxes.push({ words, left: x - m.actualBoundingBoxLeft * scale, right: x + m.actualBoundingBoxRight * scale, top: y - m.actualBoundingBoxAscent * scale, bottom: y + m.actualBoundingBoxDescent * scale })
  }

  if (glow) { type.shadowColor = glow; type.shadowBlur = size * .35 }
  const dx = align === 'center' ? size * spacing / 2 : 0
  if (stroke) { type.lineWidth = stroke; type.strokeStyle = '#0a0612'; type.lineJoin = 'round'; type.strokeText(words, dx, 0) }
  type.fillStyle = fill
  type.fillText(words, dx, 0)
  type.restore()
}
/** A trailer title: fades up while its letters drift apart. */
export const title = (words, t, from, to, { x = W / 2, y = H / 2, size = 130, ...o } = {}) => {
  if (t < from || t >= to) return
  const opacity = progress(t, from, .45) * (1 - progress(t, to - .22, .22, linear))
  text(words, x, y, size, { fill: metal(size), glow: 'rgba(140,190,255,.55)', ...o, spacing: .05 + .05 * clamp((t - from) / 3), opacity })
}
/** Words that land like a rock. Shake the lens and play `boom` on the same frame. */
export const slam = (words, t, from, to, { x = W / 2, y = H / 2, size = 300, ...o } = {}) => {
  if (t < from || t >= to) return
  const landed = progress(t, from, .16)
  text(words, x, y, size, {
    weight: 700, fill: gold(size), glow: 'rgba(255,120,40,.7)', stroke: size * .05, spacing: -.01, ...o,
    scale: mix(2.6, 1, landed) * (1 + .015 * (t - from)), opacity: landed * (1 - progress(t, to - .1, .1, linear)),
  })
}

/** What a scene may change on the lens, and where it starts on every frame. */
const lensDefaults = () => ({
  zoom: 1, center: [.5, .5],     // push in on a point, 0..1 from the top left
  shake: 0, glitch: 0,           // 0..1
  haze: 0,                       // heat ripple, 0..2
  rays: 0, rayFrom: [.5, .5],    // light from the bright parts of the world
  grain: .12, aberration: .4, vignette: .7,
  flash: 0, dark: 0,             // to white, to black
  halftone: 0, bars: 1,
})

const createLens = () => {
  const out = Object.assign(document.querySelector('#film'), { width: W, height: H })
  const gl = out.getContext('webgl', { preserveDrawingBuffer: true, antialias: false })
  const program = gl.createProgram()

  for (const [kind, source] of [[gl.VERTEX_SHADER, SHADER.vertex], [gl.FRAGMENT_SHADER, SHADER.fragment]]) {
    const s = gl.createShader(kind)
    gl.shaderSource(s, source)
    gl.compileShader(s)
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s))
    gl.attachShader(program, s)
  }
  gl.linkProgram(program)
  gl.useProgram(program)

  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
  const position = gl.getAttribLocation(program, 'position')
  gl.enableVertexAttribArray(position)
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

  // The world twice: square pixels to look at, and a smooth copy for bloom and rays.
  const layers = [['world', worldCanvas, gl.NEAREST], ['type', typeCanvas, gl.LINEAR], ['light', worldCanvas, gl.LINEAR]]
  const uniform = name => gl.getUniformLocation(program, name)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  layers.forEach(([name, , filter], i) => {
    gl.activeTexture(gl.TEXTURE0 + i)
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    gl.uniform1i(uniform(name + 'Layer'), i)
  })

  return (t, lens) => {
    layers.forEach(([, source], i) => {
      gl.activeTexture(gl.TEXTURE0 + i)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source)
    })
    gl.uniform1f(uniform('time'), t)
    for (const [name, v] of Object.entries(lens)) Array.isArray(v) ? gl.uniform2f(uniform(name), ...v) : gl.uniform1f(uniform(name), v)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.finish()
  }
}

/** Returns { end, seek(t) }; seek returns the words that are cut off. A scene is (t, lens, length) => void, with t counted from its own cut. */
export const createFilm = async (cuts, scenes) => {
  const { end, ...starts } = cuts
  const shots = Object.entries(starts).map(([name, from], i, all) => ({ name, from, to: all[i + 1]?.[1] ?? end }))
  for (const { name, from, to } of shots) {
    if (!scenes[name]) throw Error(`cuts.js has "${name}", film.js doesn't`)
    if (!(to > from)) throw Error(`"${name}" ends before it starts`)
  }

  const fonts = [...document.fonts]
  await Promise.all(fonts.map(f => f.load()))
  const draw = createLens()

  const seek = at => {
    const t = clamp(at, 0, end - 1e-4), shot = shots.findLast(s => t >= s.from), lens = lensDefaults()

    world.setTransform(1, 0, 0, 1, 0, 0)
    world.globalAlpha = 1
    world.globalCompositeOperation = 'source-over'
    rect(0, 0, VW, VH, '#000')
    type.setTransform(1, 0, 0, 1, 0, 0)
    type.globalAlpha = 1
    type.globalCompositeOperation = 'source-over'
    type.clearRect(0, 0, W, H)
    boxes = []

    scenes[shot.name](t - shot.from, lens, shot.to - shot.from)

    const known = lensDefaults()
    for (const [name, v] of Object.entries(lens)) {
      if (!(name in known) || ![v].flat().every(Number.isFinite)) throw Error(`"${shot.name}" at ${t.toFixed(2)}s set lens.${name} to ${v}`)
    }
    draw(t, lens)
    return cutOff(lens)
  }

  return { end, seek }
}
