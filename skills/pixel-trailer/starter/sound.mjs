// The soundtrack: node sound.mjs writes sound.wav. Place every sound from a cut, never from a fixed second.
import { cuts } from './cuts.js'
import { createDesk } from './sound-kit.mjs'

const { boom, braam, click, rain, riser, save, thunder, tone, whoosh } = createDesk(cuts.end)

// With voices and music, add them here:
//   play('voice', 'voice/robot.wav', cuts.robot + .6)
//   play('music', 'music/theme.mp3', cuts.tempted, { length: cuts.rule - cuts.tempted })

thunder(cuts.robot)
rain(cuts.robot, cuts.tempted - cuts.robot, -5)
braam(cuts.robot + 1.2, -7, 36.7)

for (let t = cuts.tempted, gap = .48; t < cuts.rule - .3; t += gap, gap *= .92) {
  tone(t, 52, .22, -5, 14)
  tone(t + .11, 46, .2, -8, 16)
}
riser(cuts.tempted, cuts.rule - cuts.tempted - .3, -4)

for (const [t, hz] of [[cuts.rule, 55], [cuts.rule + .9, 41]]) {
  boom(t, 2, 3)
  braam(t, -3, hz)
}

whoosh(cuts.title - .5, .8, 200, 6000, -8)
for (const [i, note] of [0, 4, 7, 12, 16].entries()) tone(cuts.title + .3 + i * .14, 523 * 2 ** (note / 12), 1.6, -13, 3)
click(cuts.title + 1, -12)

// Everything stops just before the first hit.
save('sound.wav', { silences: [[cuts.rule - .3, cuts.rule]] })
