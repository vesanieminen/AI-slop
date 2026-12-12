import { hz } from './synth.js'

// A step is a sixteenth, or a sixteenth in compound time at the harbor.
export const songs = [
  { title: 'Afterimage', bpm: 80, division: 4, play: afterimage },
  { title: 'Tidal Memory', bpm: 68, division: 6, play: tidalMemory },
  { title: 'Paper Lanterns', bpm: 92, division: 4, play: paperLanterns },
  { title: 'Sunward', bpm: 108, division: 4, play: sunward },
]

// Neon Heights. Each chord spans two bars. The lead answers itself over
// the second half of a 32-bar progression.
const progression = [
  [38, 53, 57, 60, 64],
  [34, 53, 57, 60, 62],
  [29, 48, 55, 57, 64],
  [36, 52, 55, 62, 67],
  [38, 53, 57, 62, 69],
  [41, 53, 57, 60, 67],
  [32, 51, 55, 58, 65],
  [34, 50, 53, 60, 65],
  [38, 50, 57, 60, 64],
  [45, 52, 55, 60, 64],
  [34, 53, 57, 62, 69],
  [36, 52, 55, 62, 67],
  [31, 50, 53, 57, 62],
  [34, 50, 57, 60, 65],
  [29, 53, 55, 60, 64],
  [36, 50, 55, 60, 67],
]
// Gesture, offset in beats, pitch, length, velocity, glide from previous pitch
const phrases = [
  [
    [2, 69, 2, 0.61],
    [5, 72, 1.3, 0.46, 69],
    [6.5, 76, 3.8, 0.65, 72],
  ],
  [[4, 74, 2.4, 0.74, 76]],
  [
    [1, 69, 1.4, 0.55],
    [3, 67, 1, 0.48],
    [4, 64, 3, 0.6, 67],
  ],
  [[4, 62, 3.8, 0.62]],
  [
    [1, 77, 2.1, 0.76],
    [4, 76, 0.8, 0.58],
    [5, 74, 3.5, 0.7, 76],
  ],
  [
    [5, 72, 1, 0.41],
    [6, 69, 3, 0.6, 72],
  ],
  [
    [3, 67, 2, 0.69],
    [5.5, 63, 2.4, 0.62, 67],
  ],
  [
    [3, 65, 2, 0.58],
    [5, 60, 2.9, 0.45, 65],
  ],
  [
    [0, 62, 3, 0.65],
    [4, 64, 1, 0.55],
    [5, 69, 2, 0.67, 64],
  ],
  [
    [1, 67, 2, 0.56],
    [5, 64, 2.8, 0.64, 67],
  ],
  [
    [2, 65, 1.6, 0.6],
    [4, 69, 2.3, 0.58],
    [7, 72, 2, 0.62, 69],
  ],
  [[2, 74, 3.6, 0.74, 72]],
  [
    [1, 69, 2.1, 0.69],
    [4, 65, 3, 0.52, 69],
  ],
  [
    [3, 62, 1, 0.49],
    [4, 60, 2.1, 0.65, 62],
  ],
  [[1, 57, 3.7, 0.58]],
  [
    [2, 55, 2, 0.49],
    [5, 60, 3, 0.47, 55],
  ],
]

function afterimage(v, t, s, cruise) {
  const beat = v.beat
  const section = Math.floor(s / 32)
  const part = section % 16
  const [root, ...harmony] = progression[part]
  const sub = s % 32
  const bar = sub % 16
  const intensity = cruise
    ? 1
    : [0.12, 0.14, 0.26, 0.35, 0.42, 0.55, 0.44, 0.28, 0.7, 0.85, 0.96, 1, 0.66, 0.55, 0.27, 0.12][part]
  if (!sub) {
    v.pad(t, harmony)
    const bass = v.envelope(v.wet, t, 0.088, 0.37, 4.41, 2.9)
    v.osc(bass, 'sine', hz(root), t, 8)
    v.osc(v.gain(bass, 0.32), 'triangle', hz(root + 12), t, 8, -4)
    if (s === 0 || part === 8 || part === 4) v.impact(t, part === 0 ? 0.34 : 0.24)
  }
  // Leave space between the answering lines on every other pass.
  for (const [offset, n, len, vel, from] of phrases[part]) {
    if (sub === offset * 4 && (section % 32 < 16 || part % 3 !== 1)) v.lead(t, n, len * beat, vel, from)
  }
  if ([0, 3, 6, 8, 11, 14].includes(bar) && (intensity > 0.24 || bar === 0)) {
    const pitch = root + (bar === 11 ? 12 : 0)
    const bass = v.envelope(v.music, t, (bar === 0 ? 0.088 : 0.057) * (0.6 + intensity), 0.012, 0.025, 0.5)
    if (cruise || part === 10) bass.connect(v.drive)
    const f = v.filter(bass, 'lowpass', 175 + intensity * (bar === 0 ? 810 : 510), 1.6, t)
    f.frequency.exponentialRampToValueAtTime(67, t + 0.28)
    v.osc(f, 'sawtooth', hz(pitch), t, 0.57)
    v.osc(v.gain(f, 0.59), 'square', hz(pitch), t, 0.57, 6)
  }
  if (
    (bar === 0 && intensity > 0.3) ||
    (intensity > 0.6 && (bar === 8 || (bar === 6 && sub > 16) || sub === 27))
  )
    v.kick(t, intensity)
  if (intensity > 0.49 && bar === 8) v.snare(t, intensity)
  if (intensity > 0.45 && (bar % 4 === 2 || bar === 13 || sub === 31)) {
    const env = v.envelope(
      v.pan(v.music, v.rand() - 0.5),
      t,
      (bar % 4 === 2 ? 0.042 : 0.016) * intensity,
      0.002,
      0,
      0.095 + v.rand() * 0.09,
    )
    v.noise(v.filter(env, 'highpass', 7200), t, 0.2)
  }
  if (([2, 10, 19, 24, 30].includes(sub) && intensity > 0.38) || sub === 13 || sub === 28) {
    const n = harmony[([2, 10, 19, 24, 30, 13, 28].indexOf(sub) + part) % 4] + 12
    v.pluck(t, n, 0.066 * (0.56 + intensity))
  }
}

// Echo Harbor. Four bars of 6/8 per harmony. The upper tine melody falls
// through the ninth while a lower voice bends up to answer it.
// prettier-ignore
const tide = [
  // bass, voicing, melody [eighth, pitch], optional call [from, to]
  [31, [50, 57, 58, 65], [[0,74], [3,70], [5,69], [9,67], [16,65], [18,62]], [55, 62]],
  [39, [51, 55, 62, 65], [[1,67], [4,70], [8,74], [11,77], [15,75], [21,70]]],
  [34, [53, 57, 62, 65], [[0,72], [5,70], [6,69], [12,65], [17,62], [19,65]], [57, 65]],
  [33, [53, 55, 60, 65], [[2,67], [6,69], [8,72], [19,67], [21,65]]],
  [36, [51, 55, 58, 62], [[0,63], [4,67], [6,70], [11,74], [14,72], [18,67]], [51, 58]],
  [39, [50, 55, 58, 65], [[3,70], [6,74], [12,77], [15,79], [17,77], [21,74]]],
  [38, [50, 55, 58, 65], [[0,69], [1,70], [6,67], [12,62], [20,58]], [58, 67]],
  [33, [50, 57, 60, 65], [[0,65], [4,64], [6,62], [17,65], [20,69], [22,72]]],
  [34, [53, 57, 62, 65], [[0,77], [3,74], [5,72], [9,70], [12,69], [15,70], [18,74]], [53, 62]],
  [33, [53, 55, 60, 65], [[0,72], [5,69], [7,67], [11,65], [17,72], [21,77]]],
  [39, [51, 55, 62, 65], [[0,79], [2,77], [6,74], [9,70], [13,67], [18,65]], [55, 62]],
  [36, [51, 55, 58, 62], [[2,62], [6,63], [8,67], [13,70], [17,72], [21,74]]],
  [31, [50, 57, 58, 65], [[0,74], [3,70], [5,69], [9,67], [16,74], [18,77]], [62, 67]],
  [39, [51, 55, 60, 65], [[3,75], [5,74], [9,70], [14,67], [21,63]]],
  [36, [51, 55, 58, 65], [[0,67], [6,70], [9,65], [12,62], [20,60]], [58, 55]],
  [38, [50, 55, 57, 60], [[2,62], [6,67], [17,69], [20,65]]],
]
function tidalMemory(v, t, s, cruise) {
  const part = Math.floor(s / 48) % tide.length
  const [root, notes, melody, call] = tide[part]
  const step = s % 48,
    bar = step % 12
  const length = 48 * v.grid
  const lift = cruise ? 1 : [0.36, 0.6, 0.93, 0.25][Math.floor(part / 4)]
  if (!step) {
    v.strings(t, notes, length, 0.033, 930 + lift * 770)
    v.bass(t, root, length * 0.57, 0.117)
    if (part % 4 === 0) v.impact(t, 0.19)
  }
  if (step === 24) v.bass(t, root, length * 0.47, 0.093, root - 2)
  if (step === 18 && call) v.call(t, ...call, 3.8, part % 4 === 0 ? -0.48 : 0.46)
  for (const [eighth, note] of melody) {
    if (step === eighth * 2)
      v.tine(t, note, eighth % 3 === 0 ? 0.218 : 0.153, 0.14 + 0.12 * Math.sin(part * 3 + eighth))
  }
  if (bar === 4 || bar === 10) {
    const n = notes[(Math.floor(step / 6) + part) % 4]
    v.tine(t + 0.014, n, 0.056 + lift * 0.027, bar === 4 ? -0.69 : 0.66, 3.8)
  }
  if (bar === 0 || (step === 32 && lift > 0.5)) v.drum(t, 62, 0.24 * lift)
  if (bar === 6) v.brush(t, 0.104 * lift, -0.23, 0.68, 2080)
  if (lift > 0.4 && [2, 5, 8, 10].includes(bar))
    v.brush(t + 0.012, 0.033 * lift, 0.57, bar === 10 ? 0.51 : 0.21, 6720)
  if (step === 42 && lift > 0.5) v.drum(t, 326, 0.046, 0.44)
}

// Sky Shrine. Plucked fragments in D, E-flat, G, A and B-flat leave room
// for the flute. The drum accents group the eighths in threes, then twos.
// prettier-ignore
const lanterns = [
  // root, open strings, plucks [step, pitch, bend], flute [step, from, to, beats]
  [38, [50, 57, 62], [[0,62], [3,69,1], [9,74], [14,75], [18,74], [26,69]], [12, 67, 69, 3.8]],
  [34, [46, 53, 62], [[0,58], [6,65], [8,69], [17,70], [20,69], [23,67], [30,62]]],
  [31, [50, 55, 58], [[0,55], [1,62], [6,67], [14,70], [22,74,-2]], [3, 74, 79, 2.4]],
  [38, [50, 57, 62], [[2,75], [6,74], [12,69], [16,62], [27,57,1]]],
  [39, [51, 58, 62], [[0,63], [6,70], [11,75], [13,79], [16,82], [24,79], [27,75]], [4, 62, 63, 4.7]],
  [31, [50, 55, 58], [[0,74], [4,70], [7,67], [14,62], [16,55], [20,62], [23,67,2], [29,70]]],
  [38, [50, 57, 62], [[0,69], [6,74], [12,81], [15,82], [21,81], [27,74]], [8, 70, 69, 3.3]],
  [33, [45, 52, 62], [[0,69], [3,62], [12,57], [25,62], [28,63,-1]]],
  [34, [46, 53, 62], [[0,70], [6,74], [10,77], [14,81], [17,82], [23,77], [28,74]], [4, 69, 70, 5.4]],
  [36, [48, 55, 62], [[0,72], [1,79], [8,75], [15,74], [19,70], [26,67]]],
  [39, [51, 58, 62], [[0,63], [3,67], [6,70], [9,74], [12,75], [18,79], [25,82]], [13, 62, 67, 3.6]],
  [31, [50, 55, 58], [[0,79], [5,74], [11,70], [14,67], [17,62], [26,67,2]]],
  [38, [50, 57, 62], [[0,62], [3,69,1], [9,74], [14,75], [18,74], [26,69]], [8, 79, 81, 3.5]],
  [39, [51, 58, 62], [[0,63], [6,67], [11,70], [13,75], [20,74], [29,70]]],
  [31, [50, 55, 58], [[0,67], [6,62], [11,58], [17,55], [21,62], [29,67]], [5, 75, 74, 4.7]],
  [38, [50, 57, 62], [[0,69], [7,63,-1], [16,62]]],
]
function paperLanterns(v, t, s, cruise) {
  const part = Math.floor(s / 32) % lanterns.length
  const [root, notes, plucks, flute] = lanterns[part]
  const step = s % 32,
    bar = step % 16
  const second = Math.floor(s / 512) % 2
  const lift = cruise ? 1 : [0.5, 0.7, 1, 0.38][Math.floor(part / 4)]
  if (!step) {
    v.strings(t, notes, v.beat * 8, 0.035, 700 + lift * 670)
    v.bass(t, root, v.beat * 7.3, 0.094)
  }
  for (const [offset, n, bend] of plucks) {
    if (step !== offset) continue
    const strong = step % 3 === 0 || step === 16
    v.zither(t + v.rand() * 0.008, n, strong ? 0.217 : 0.133, step < 16 ? -0.44 : 0.39, bend)
    if (strong && n < 74 && (second || part === 10)) v.zither(t + 0.028, n + 12, 0.056, 0.68)
  }
  if (flute && step === flute[0]) v.flute(t, flute[1], flute[2], flute[3] * v.beat)
  if (bar === 0 || bar === 12) v.drum(t, bar === 0 ? 73 : 109, (bar === 0 ? 0.29 : 0.16) * lift, -0.17)
  if (bar === 6) v.drum(t, 196, 0.117 * lift, 0.36)
  if ((step === 10 || step === 22 || step === 29) && part !== 15) {
    v.drum(t, step === 22 ? 794 : 563, 0.067 * lift, 0.58)
    if (step === 22) v.drum(t + 0.076, 563, 0.038 * lift, -0.33)
  }
  if ((cruise || (part >= 8 && part < 12)) && [3, 7, 10, 15].includes(bar))
    v.brush(t, 0.052, -0.54, 0.23, 5200)
  if (cruise && (step === 18 || step === 25)) v.drum(t, 89, 0.13, 0.35)
}

// Solstice. A major, then a turn through the relative minor. The long
// brass notes rise above an alternating pair of sixteenth-note arpeggios.
// prettier-ignore
const sun = [
  // bass, voicing, horn line [beat, note, duration in beats]
  [33, [52, 57, 61, 71], [[0,64,2.4], [2.5,69,1.3], [4,73,3.8]]],
  [32, [52, 59, 64, 68], [[1,71,2.4], [3.5,68,1.1], [5,64,2.8]]],
  [30, [49, 57, 64, 69], [[0,66,2.6], [3,69,1], [4,73,2], [6.5,76,1.5]]],
  [38, [50, 57, 61, 66], [[0,74,3.4], [4,73,1.25], [5.5,69,2.2]]],
  [35, [54, 57, 62, 69], [[0,71,1.8], [2,73,1.8], [4,74,3.4]]],
  [37, [52, 56, 59, 64], [[0,73,2], [2,71,1.5], [4,68,3]]],
  [38, [50, 57, 64, 66], [[0,69,2.4], [2.5,73,1.3], [4,76,3.5]]],
  [40, [52, 57, 59, 68], [[0,76,2.8], [3.5,71,3.2]]],
  [30, [49, 57, 64, 69], [[0,69,3.4], [4,68,2], [6,64,1.5]]],
  [37, [52, 56, 59, 64], [[0,61,4.6], [6,64,2]]],
  [38, [50, 54, 61, 69], [[0,66,2.6], [3,69,1], [4,73,3.7]]],
  [33, [52, 57, 61, 68], [[0,68,3.6], [5,64,2.8]]],
  [35, [50, 57, 62, 66], [[0,62,2], [2.5,66,1.4], [4,71,4]]],
  [37, [52, 56, 59, 64], [[1,73,1.5], [3,68,2.4], [6,64,1.9]]],
  [38, [50, 57, 61, 66], [[0,66,2.7], [3,69,1], [4,74,3.7]]],
  [40, [52, 56, 59, 66], [[0,71,2], [2.5,76,3.2]]],
  [33, [52, 57, 61, 71], [[0,64,2.4], [2.5,69,1.3], [4,73,2], [6.5,76,1.5]]],
  [32, [52, 59, 64, 68], [[0,80,2], [2,76,1.8], [4,71,3.8]]],
  [30, [49, 57, 64, 69], [[0,73,2.6], [3,76,1], [4,81,3.6]]],
  [38, [50, 57, 61, 66], [[0,78,2.7], [3,76,1], [4,74,3.8]]],
  [35, [54, 57, 62, 69], [[0,71,2], [2,73,1.8], [4,74,3.5]]],
  [38, [50, 57, 64, 66], [[0,69,2.4], [2.5,73,1.3], [4,76,3.5]]],
  [40, [52, 57, 59, 68], [[0,76,2.8], [3.5,71,2], [6,68,2]]],
  [33, [52, 57, 61, 64], [[0,69,5.3]]],
]
const rays = [0, 2, 1, 3, 2, 1, 3, 2, 0, 1, 3, 2, 1, 3, 2, 1]
function sunward(v, t, s, cruise) {
  const part = Math.floor(s / 32) % sun.length
  const [root, notes, melody] = sun[part]
  const step = s % 32,
    bar = step % 16
  const lift = [0.6, 0.82, 0.38, 0.76, 1, 0.65][Math.floor(part / 4)]
  const force = cruise ? 0.68 + 0.32 * lift : lift
  if (!step) {
    v.strings(t, notes, v.beat * 8, 0.036, 1370 + lift * 1210)
    if (part % 8 === 0) v.impact(t, 0.215)
  }
  for (const [offset, n, len] of melody) {
    if (step === offset * 4) v.brass(t, n, len, 0.76 + 0.45 * lift)
  }
  if (bar === 0 || bar === 8 || (bar === 14 && force > 0.72)) {
    const turn = bar === 14
    v.bass(t, root + (turn ? 12 : 0), v.beat * (turn ? 0.44 : 1.75), turn ? 0.062 : 0.11)
  }
  if ((bar % 2 === 0 || force > 0.75) && part !== 23) {
    const tone = notes[rays[bar]] + (step >= 16 && bar % 4 === 2 ? 12 : 0)
    const accent = bar % 4 === 0 ? 1 : bar % 2 === 0 ? 0.72 : 0.36
    v.pulse(t, tone, accent * (0.083 + force * 0.081), bar % 4 < 2 ? -0.57 : 0.57)
  }
  if (bar === 0 || (force > 0.48 && bar === 8) || (force > 0.72 && bar % 8 === 4)) v.kick(t, 0.75 * force)
  if (bar % 8 === 4 && part !== 23) v.snare(t, force * 0.95)
  if (bar % 4 === 2) v.brush(t, 0.079 * force, bar === 6 ? 0.49 : -0.31, bar === 14 ? 0.54 : 0.18, 7110)
  if (step === 30 && part % 4 === 3) v.drum(t, 111, 0.17 * force, 0.31)
}
