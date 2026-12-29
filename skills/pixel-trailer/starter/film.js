// The scenes, named as in cuts.js. Replace all of them with your own.
import { clamp, easeIn, fbm, flat, glow, hash, linear, mix, noise, paint, particles, progress, put, rect, slam, sprite, text, title, VH, VW, world } from './engine.js'

const robotRows = eyes => [
  '.......pp.......',
  '......pppp......',
  '......pppp......',
  '...kkkkkkkkkk...',
  '..kssssssssssk..',
  '..kslllllllssk..',
  '..kskkkkkkkksk..',
  eyes ? '.kkskookkooksKk.' : '.kkskkkkkkkksKk.',
  eyes ? '.kkskookkooksKk.' : '.kkskkkkkkkksKk.',
  '..kskkkkkkkksk..',
  '..kssssssssssk..',
  '..ksssddddsssk..',
  '...kkkkkkkkkk...',
  '.....kddddk.....',
  '..kkkkwwwwkkkk..',
  '.kbbbbwrrwbbbbk.',
  'kbbbbbbrrbbbbbbk',
  'kbbbbbbrrbbbbbbk',
]
const colors = { k: '#10131f', K: '#10131f', s: '#6f93cf', l: '#a9c6f2', d: '#40598c', p: '#e0499a', o: '#ffc24a', w: '#f2f5fa', r: '#c03a35', b: '#262c42' }
const AWAKE = sprite(robotRows(true), colors), BLINK = sprite(robotRows(false), colors)
const SHADOW = flat(BLINK, '#070b15'), RIM = flat(BLINK, '#bfe0ff')

const rain = t => {
  world.strokeStyle = 'rgba(170,205,235,.45)'
  world.lineWidth = 1
  particles(150, (i, a, b) => {
    const y = (b * 300 + t * (520 + 200 * a)) % 320 - 30, x = a * 560 - y * .25
    world.beginPath()
    world.moveTo(x, y)
    world.lineTo(x - 4, y + 16)
    world.stroke()
  })
}

export const scenes = {
  // A robot alone in a storm. One lightning strike shows it; then its eyes open.
  robot(t, lens) {
    const strike = 1 - progress(t, 0, .6, linear), eyes = progress(t, 1.2, .25)
    paint('storm', (x, y) => clamp((fbm(x * .012 + t * .5, y * .028 - t * .12, 5) - .28) * 1.5) * (.75 + .5 * strike) + strike * .35 * (1 - y / 300))

    if (strike) { world.globalAlpha = strike; put(RIM, 174, 54, 8); world.globalAlpha = 1 }
    put(SHADOW, 176, 56, 8)
    if (eyes) for (const x of [220, 260]) { rect(x, 112, 16, 16, '#ffc24a'); glow(x + 8, 120, 46, 'rgba(255,150,40,.8)', eyes) }
    rain(t)

    title('ONE ROBOT', t, .7, 2.6, { y: 830, size: 110, glow: 'rgba(255,140,40,.8)' })
    lens.zoom = 1 + .05 * t
    lens.flash = .45 * strike ** 2
    lens.shake = .35 * strike
    lens.grain = .2
  },

  // A big red button. The heartbeat, the zoom and the shake all speed up together.
  tempted(t, lens, length) {
    const q = t / length, beat = Math.max(0, Math.sin(t * Math.PI * 2 * (1.2 + q)))
    paint('red', (x, y) => {
      const dx = x - 330, dy = (y - 135) * 1.2, r = Math.hypot(dx, dy) + 1, angle = Math.atan2(dy, dx)
      return fbm(Math.log(r) * 3 + t * (1.6 + 4 * q), Math.cos(angle) * 2.2 + 5) * .9 - .15 + 22 / r
    })
    put(AWAKE, 30 - 8 * q, 78, 8)

    const lift = 4 * beat
    rect(258, 104, 144, 68, '#3a0006')
    rect(258, 98 - lift, 144, 66, '#c01010')
    rect(258, 98 - lift, 144, 7, '#ff6a50')
    glow(330, 128, 110, 'rgba(255,60,20,.6)', .4 + .5 * beat)
    text('BOOK IT', 1320, 532 - 4 * lift, 100, { font: 'sans', weight: 800, spacing: 0 })

    lens.zoom = 1.02 + .3 * easeIn(q)
    lens.center = [.62, .48]
    lens.shake = .1 + 1.2 * q * q
    lens.haze = .8 + 1.5 * q
    lens.aberration = .6 + 4 * q * q
    lens.glitch = Math.max(0, t - 2.1)
  },

  // Two words, two hits. Everything else stops.
  rule(t, lens) {
    const second = t >= .9, since = second ? t - .9 : t
    paint('red', (x, y) => {
      const r = Math.hypot(x - 240, (y - 135) * 1.4)
      return .4 * fbm(x * .014, y * .03 + t * .25) + .6 * Math.exp(-(((r - since * 380) / 34) ** 2)) + .4 * (1 - r / 300) * Math.exp(-since * 1.6)
    })
    particles(110, (i, a, b) => {
      const r = 20 + since * (120 + 380 * a) * Math.exp(-since * .5), size = 1 + 3 * b
      rect(240 + r * Math.cos(i * 2.4) * 1.4, 138 + r * .55 * Math.sin(i * 2.4) + 60 * since * since * b, size, size, i % 3 ? '#8a5a34' : '#ffcf7a')
    })

    slam('ASK', t, 0, .9, { size: 620 })
    slam('FIRST.', t, .9, 2, { size: 500 })
    lens.shake = 1.4 * Math.exp(-since * 5)
    lens.flash = .3 * Math.exp(-since * 14)
    lens.zoom = 1 + .05 * since
  },

  // Dawn. Calm after the noise, so the name is what stays.
  title(t, lens, length) {
    const sun = 150 - 26 * progress(t, 0, 2.4)
    paint('dawn', (x, y) => .85 - Math.hypot(x - 240, y - sun) / 330 + .4 * (fbm(x * .013 + t * .1, y * .04) - .45))
    world.fillStyle = '#fffbe0'
    world.beginPath()
    world.arc(240, sun, 38, 0, 7)
    world.fill()
    for (let x = 0; x < VW; x++) rect(x, 196 - 12 * noise(x * .013, 2), 1, VH, '#5e2a4e')
    put([.9, 2.2].some(b => t > b && t < b + .12) ? BLINK : AWAKE, 208, 124, 4)

    title('goodbots', t, .3, 99, { y: 285, size: 180, weight: 600, fill: '#2a1046', glow: 'rgba(255,240,190,.9)' })
    title('It asks before it books.', t, 1, 99, { y: 850, size: 52, font: 'sans', fill: '#fff', glow: 'rgba(0,0,0,.6)' })
    lens.rays = .5
    lens.rayFrom = [.5, sun / VH]
    lens.zoom = mix(1.06, 1, progress(t, 0, length))
    lens.dark = progress(t, length - .5, .5, linear)
  },
}
