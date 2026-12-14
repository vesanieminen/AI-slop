import {
  pi,
  half,
  mat,
  ink,
  black,
  rubber,
  navy,
  steel,
  iron,
  chrome,
  blue,
  red,
  orange,
  gold,
  wood,
  teal,
  amber,
  green,
  random,
  place,
  solid,
  box,
  label,
  cyl,
  ball,
  ring,
  bar,
  pipe,
} from './kit.js'

import { sign, rail } from './building.js'
import { pallet } from './machines.js'
const cloth = mat('263543', 0, 0.87),
  vest = mat('fa5112', 0, 0.67),
  tape = mat('dddcc6', 0.3, 0.489)
const hide = mat('936038', 0, 0.807),
  visor = mat('143247', 0.574, 0.15)
const along = [half, 0, 0]
function welder() {
  // Local origin is the tip on the seam. The operator braces both hands.
  for (const s of [-1, 1]) {
    const a = s * 0.206,
      d = s * 0.115 - 0.56
    ball(rubber, a, 0.104, d, 0.098, 0.101, 0.182)
    box(black, a, 0.037, d, 0.183, 0.061, 0.372, 0, 0.03)
    const knee = [a, 0.55, d + 0.041],
      hip = [s * 0.117, 0.903, -0.61]
    bar(cloth, [a, 0.16, d], knee, 0.111)
    bar(cloth, knee, hip, 0.128)
    ball(cloth, ...knee, 0.122)
    box(cloth, a + s * 0.089, 0.643, d, 0.084, 0.144, 0.157, 0, 0.02)
    cyl(rubber, a, 0.21, d, 0.106, 0.157)
    cyl(tape, a, 0.331, d, 0.113, 0.063)
  }
  ball(cloth, 0, 0.915, -0.58, 0.257, 0.185, 0.179)
  place(0, 1.016, -0.569, [0.36, 0, 0], () => {
    ball(cloth, 0, 0.178, 0, 0.27, 0.325, 0.174)
    ball(vest, 0, 0.191, 0, 0.277, 0.314, 0.184)
    for (const s of [-1, 1]) {
      ball(tape, s * 0.127, 0.211, 0.024, 0.036, 0.275, 0.145)
      box(vest, s * 0.105, 0.199, 0.161, 0.131, 0.126, 0.041, 0, 0.02)
    }
    for (const y of [0.05, 0.118]) box(tape, 0, y, 0, 0.478, 0.049, 0.317, 0, 0.02)
    box(ink, 0, 0.205, 0.185, 0.019, 0.429, 0.016)
    cyl(cloth, 0, 0.484, 0, 0.089, 0.152)
    place(0, 0.622, 0.074, [0.403, 0, 0], () => {
      ball(ink, 0, 0, 0, 0.148, 0.176, 0.162)
      ball(gold, 0, 0.077, -0.026, 0.156, 0.121, 0.169)
      box(ink, 0, -0.041, 0.103, 0.288, 0.313, 0.152, 0, 0.059)
      box(iron, 0, -0.012, 0.179, 0.231, 0.117, 0.037, 0, 0.017)
      box(visor, 0, -0.012, 0.203, 0.196, 0.084, 0.018, 0, 0.009)
      for (const s of [-1, 1]) cyl(iron, s * 0.147, 0.021, 0.04, 0.056, 0.028, [0, 0, half])
    })
  })
  for (const s of [-1, 1]) {
    const shoulder = [s * 0.239, 1.382, -0.406],
      elbow = [s * 0.313, 1.123, -0.299],
      hand = [s * 0.082, 1.13, -0.126]
    ball(cloth, ...shoulder, 0.118, 0.141, 0.129)
    bar(cloth, shoulder, elbow, 0.103)
    ball(cloth, ...elbow, 0.101)
    bar(tape, [s * 0.272, 1.267, -0.358], [s * 0.287, 1.214, -0.337], 0.113)
    bar(hide, elbow, hand, 0.079)
    ball(hide, ...hand, 0.08, 0.063, 0.098)
  }
  bar(black, [0.208, 1.155, -0.182], [0, 1.115, -0.088], 0.033)
  bar(chrome, [0, 1.115, -0.088], [0, 1.024, 0], 0.014)
}
export function cart(x, z, r = 0) {
  place(x, 0, z, r, () => {
    solid(0, 0, 0.94, 0.6)
    box(ink, 0, 0.544, 0, 0.9, 0.806, 0.565, 0, 0.044)
    for (let i = 0; i < 5; i++) {
      box(red, 0, 0.247 + i * 0.145, 0.29, 0.813, 0.123, 0.048, 0, 0.012)
      box(chrome, 0, 0.285 + i * 0.145, 0.319, 0.689, 0.022, 0.031)
    }
    for (const a of [-1, 1])
      for (const b of [-1, 1]) cyl(rubber, a * 0.365, 0.093, b * 0.204, 0.093, 0.083, along)
    box(iron, 0, 0.967, 0, 0.96, 0.04, 0.6)
    box(steel, -0.286, 1.02, 0, 0.21, 0.062, 0.27)
    cyl(amber, 0.19, 1.086, 0.096, 0.053, 0.198)
  })
}
function extraction(x, y, z) {
  cyl(ink, x, y + 0.226, z, 0.418, 0.452, 0, 24, 0.325)
  cyl(gold, x, y + 0.051, z, 0.417, 0.093, 0, 24, 0.903)
  pipe(
    black,
    [
      [x, y + 0.373, z],
      [x, y + 0.843, z],
      [x - 0.211, y + 1.184, z - 0.372],
      [x - 0.391, 3.717, z - 1.071],
      [-1.95, 3.735, z - 1.071],
    ],
    0.126,
    12,
  )
  for (let i = 0; i < 6; i++) cyl(iron, x, y + 0.451 + i * 0.068, z, 0.139, 0.029)
}
export function booth(x, z, r = 0) {
  place(x, 0, z, r, () => {
    solid(0, -0.701, 4.24, 2.52)
    solid(0, 0.188, 2, 0.646)
    box(black, 0, 0.01, 0, 2.81, 0.018, 1.24)
    for (const a of [-0.798, 0.798])
      for (const b of [-0.11, 0.41]) {
        box(navy, a, 0.473, b, 0.095, 0.946, 0.096)
        box(iron, a, 0.048, b, 0.161, 0.095, 0.154)
      }
    box(iron, 0, 0.914, 0.16, 1.876, 0.125, 0.843, 0, 0.019)
    box(steel, 0, 0.996, 0.112, 1.245, 0.04, 0.431)
    box(iron, 0.41, 1.146, 0.092, 0.259, 0.303, 0.039)
    label('B17', 0.403, 1.154, 0.114, 0.214, 0.119, 0, 'sign', '101a20', 'ffb51f')
    box(blue, 0, 0.328, 0.152, 1.616, 0.066, 0.619)
    for (let i = 0; i < 3; i++) box(iron, i * 0.18, 0.408, 0.168, 0.126, 0.114, 0.473)
    for (const s of [-1, 1]) {
      place(s * 1.014, 0, -1.7, 0, () => {
        const curtain = mat(s < 0 ? 'b22616' : '8e1713', 0.067, 0.55, 8)
        box(curtain, 0, 1.334, 0, 2, 2.392, 0.066)
        for (let i = -6; i <= 6; i++) ring(iron, i * 0.146, 2.56, 0, 0.072, 0.013, [0, half, 0], 10)
      })
      for (const d of [-1.7, 0.345]) cyl(ink, s * 2.045, 1.316, d, 0.038, 2.624)
      box(ink, s * 2.045, 2.618, -0.673, 0.076, 0.076, 2.15)
      box(mat('972117', 0.07, 0.497, 8), s * 2.045, 1.319, -0.69, 0.06, 2.334, 1.951)
      box(black, s * 2.045, 0.041, 0.345, 0.57, 0.082, 0.231)
    }
    box(ink, 0, 2.623, -1.7, 4.16, 0.071, 0.071)
    place(0, 0, 0, 0.597, welder)
    extraction(0.51, 1.986, -0.263)
    place(1.51, 0, -0.095, 0, () => {
      for (const s of [-1, 1]) {
        cyl(s == 1 ? blue : teal, s * 0.17, 0.683, -0.45, 0.15, 1.31)
        ball(s == 1 ? blue : teal, s * 0.17, 1.322, -0.45, 0.15, 0.142, 0.15)
        cyl(iron, s * 0.17, 1.52, -0.45, 0.042, 0.17)
        cyl(gold, s * 0.17, 1.602, -0.45, 0.074, 0.039)
      }
      box(rubber, 0, 0.128, 0.071, 0.689, 0.174, 0.801)
      box(orange, 0, 0.507, 0.087, 0.58, 0.621, 0.703, 0, 0.045)
      box(ink, 0, 0.519, 0.442, 0.514, 0.523, 0.029)
      for (let i = 0; i < 5; i++) box(iron, 0, 0.503 - i * 0.035, 0.467, 0.368, 0.014, 0.034)
      box(green, 0, 0.644, 0.468, 0.145, 0.05, 0.028)
      for (const s of [-1, 1]) cyl(steel, s * 0.151, 0.637, 0.485, 0.053, 0.07, along)
    })
    pipe(
      rubber,
      [
        [1.46, 0.316, 0.391],
        [1.317, 0.137, 0.788],
        [0.83, 0.046, 0.869],
        [0.647, 0.122, 0.667],
        [0.674, 0.704, -0.353],
        [0.267, 1.116, -0.202],
        [0.109, 1.14, -0.208],
      ],
      0.026,
    )
  })
}
export function rack(x, z, r, num, kind) {
  place(x, 0, z, r, () => {
    solid(0, 0, 4.22, 1.39)
    for (const s of [-1, 1]) {
      for (const d of [-0.586, 0.586]) {
        box(blue, s * 2, 1.95, d, 0.137, 3.9, 0.127)
        box(gold, s * 2, 0.362, d, 0.155, 0.719, 0.157)
        box(ink, s * 2, 0.076, d, 0.296, 0.14, 0.266)
      }
      for (let i = 0; i < 3; i++)
        bar(
          blue,
          [s * 2, 0.23 + i * 1.202, i % 2 ? -0.58 : 0.58],
          [s * 2, 1.43 + i * 1.202, i % 2 ? 0.58 : -0.58],
          0.061,
          0.064,
        )
    }
    for (let i = 0; i < 4; i++) {
      const y = 0.317 + i * 1.102
      box(navy, 0, y, 0, 3.94, 0.127, 1.29)
      for (const d of [-0.596, 0.596]) box(orange, 0, y, d, 4.066, 0.138, 0.136)
      label(num + '   /   ' + (i + 1), -1.398, y, 0.67, 0.316, 0.114)
      if (kind == 1 || i == 3) {
        for (let j = 0; j < 4; j++) {
          const R = 0.1 + random() * 0.034
          cyl(
            j % 2 ? steel : iron,
            random() * 0.146,
            y + R + 0.066,
            -0.45 + j * 0.28,
            R,
            3.56,
            [0, 0, half],
            12,
          )
        }
      } else if (kind == 2) {
        for (const a of [-1, 0, 1]) {
          const h = 0.419 + 0.481 * random()
          box(wood, a, y + h / 2 + 0.065, 0, 0.912, h, 1.126)
          for (const b of [-0.291, 0.291]) box(ink, a + b, y + h / 2 + 0.065, 0, 0.034, h + 0.021, 1.143)
          label('↑ ↑  NW', a, y + 0.308, 0.571, 0.294, 0.165, 0, 'sign', '262421', 'e1d6ad')
        }
      } else {
        for (let j = 0; j < 4 + i; j++)
          box(j % 2 ? steel : iron, random() * 0.126, y + 0.135 + j * 0.112, 0, 3.63, 0.092, 1.081)
        for (const s of [-1, 1]) box(rubber, s * 1.29, y + 0.33, 0, 0.068, 0.51, 1.128)
      }
    }
    box(navy, 0, 4.148, 0, 4.14, 0.646, 0.152)
    label('RACK    ' + num, 0, 4.148, 0.082, 3.59, 0.589)
    if (num == '02') {
      box(gold, 0, 1.782, 0.65, 0.884, 0.483, 0.06)
      label('B17', 0, 1.782, 0.685, 0.825, 0.449, 0, 'sign', '16232c', 'ffb611')
    }
  })
}
export function lockers(x, z, r) {
  place(x, 0, z, r, () => {
    solid(0, 0, 2.6, 0.59)
    for (let i = -2; i <= 2; i++) {
      const X = i * 0.509
      box(navy, X, 1, 0, 0.507, 2, 0.573)
      box(i == 1 ? gold : iron, X, 1.047, 0.298, 0.478, 1.84, 0.041)
      for (let j = 0; j < 5; j++) box(ink, X, 1.656 + j * 0.047, 0.329, 0.312, 0.023, 0.02)
      box(ink, X + 0.14, 1.08, 0.334, 0.036, 0.213, 0.042)
      label('0' + (i + 3), X, 1.469, 0.324, 0.16, 0.09)
    }
  })
}
export function office() {
  place(6.7, 0, 15.2, pi, () => {
    solid(0, 0, 9.73, 5.6)
    box(cladding(), 0, 1.801, 0, 9.7, 3.602, 5.48)
    box(navy, 0, 3.6, 0, 10, 0.21, 5.55)
    box(navy, 0, 0.58, 2.746, 9.7, 1.16, 0.118)
    for (let i = -4; i <= 2; i++) {
      box(ink, i, 1.971, 2.78, 0.997, 1.579, 0.102)
      box(mat('365461', 0.71, 0.19, 3, 1), i, 1.971, 2.839, 0.952, 1.471, 0.015)
      box(ink, i, 2.31, 2.851, 1, 0.04, 0.034)
    }
    box(navy, 3.502, 1.277, 2.814, 1.38, 2.554, 0.121)
    box(steel, 3.983, 1.14, 2.904, 0.271, 0.05, 0.071)
    label('SHIFT OFFICE', 3.47, 2.951, 2.888, 2.35, 0.463)
    label('NORTHWORKS   /   03', -1, 3.084, 2.838, 4.173, 0.604)
    for (let i = -4; i <= 4; i++) cyl(gold, i, 4.242, 2.639, 0.035, 1.087)
    for (const y of [4.23, 4.74]) box(gold, 0, y, 2.639, 9.336, 0.067, 0.067)
  })
}
function cladding() {
  return mat('77848b', 0.4, 0.51, 7)
}
