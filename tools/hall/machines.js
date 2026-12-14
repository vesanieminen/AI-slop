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
  gold,
  wood,
  glow,
  amber,
  stripe,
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

const brush = mat('c9cccb', 0.914, 0.419, 6),
  zinc = mat('7f8e98', 0.77, 0.46, 6)
const along = [half, 0, 0],
  across = [0, 0, half]
function wheel(x, y, z, r) {
  ring(red, x, y, z, r, 0.019)
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * pi) / 5
    bar(red, [x, y, z - 0.03], [x + r * Math.sin(a), y + r * Math.cos(a), z], 0.012)
  }
  cyl(red, x, y, z - 0.034, 0.05, 0.098, along)
  cyl(steel, x, y, z + 0.03, 0.026, 0.034, along, 6)
}
function gauge(x, y, z, r) {
  cyl(black, x, y, z, r, 0.083, along, 32)
  cyl(mat('eee9db', 0, 0.75, 3, 0.48), x, y, z + 0.047, r * 0.916, 0.009, along, 32)
  ring(chrome, x, y, z + 0.046, r * 0.94, 0.008)
  for (let i = -10; i <= 10; i++) {
    const a = i * 0.235
    box(
      i < 7 ? ink : red,
      x + r * 0.735 * Math.sin(a),
      y + r * 0.735 * Math.cos(a),
      z + 0.055,
      0.006,
      i % 2 ? r * 0.1 : r * 0.21,
      0.003,
      [0, 0, -a],
    )
  }
  box(red, x + r * 0.25, y + r * 0.19, z + 0.056, 0.011, r * 0.83, 0.004, [0, 0, -0.92])
  cyl(ink, x, y, z + 0.06, 0.014, 0.01, along)
}
export function tank(x, z, r, id) {
  place(x, 0, z, r, () => {
    solid(0, 0, 2.38, 5.46)
    const y = 1.69
    for (const s of [-1, 1]) {
      const p = s * 1.54
      box(navy, 0, 0.065, p, 2.49, 0.129, 0.67, 0, 0.025)
      box(blue, 0, 0.38, p, 1.42, 0.51, 0.51, 0, 0.04)
      box(blue, 0, 0.62, p, 1.82, 0.15, 0.57)
      for (const k of [-1, 1]) {
        box(blue, k * 0.672, 0.66, p, 0.29, 1.28, 0.51, [0, 0, -k * 0.68])
        for (const j of [-1, 1]) {
          cyl(steel, k * 1.099, 0.19, p + j * 0.19, 0.067, 0.135, 0, 6)
          cyl(ink, k * 1.099, 0.14, p + j * 0.19, 0.083, 0.05)
        }
      }
      box(stripe, 0, 0.36, p + s * 0.26, 1.26, 0.15, 0.024)
    }
    cyl(brush, 0, y, 0, 1.06, 4.2, along, 72, 1, 48)
    for (const s of [-1, 1]) {
      ball(brush, 0, y, s * 2.08, 1.056, 1.056, 0.69, 0, 48)
      cyl(iron, 0, y, s * 2.085, 1.078, 0.086, along, 64)
      for (const d of [-0.045, 0.045]) ring(zinc, 0, y, s * 2.085 + d, 1.064, 0.014, 0, 56)
      cyl(zinc, 0, y, s * 1.54, 1.082, 0.14, along, 64)
      for (const d of [-0.076, 0.076]) ring(steel, 0, y, s * 1.54 + d, 1.069, 0.016, 0, 56)
      ring(iron, 0, y, s * 0.49, 1.058, 0.01, 0, 56)
      for (const i of [-1, 1]) {
        const u = i * 0.36,
          a = s * 1.314
        box(iron, u, 2.73, a, 0.12, 0.19, 0.085)
        ring(zinc, u, 2.85, a, 0.093, 0.033)
      }
    }
    // Manway, gasket, retaining bolts and test port.
    cyl(zinc, 0, y, 2.73, 0.41, 0.26, along, 48)
    for (const d of [2.83, 2.93]) cyl(steel, 0, y, d, 0.51, 0.082, along, 48)
    cyl(rubber, 0, y, 2.88, 0.49, 0.032, along, 48)
    cyl(brush, 0, y, 2.978, 0.373, 0.027, along, 48)
    for (let i = 0; i < 16; i++) {
      const a = (pi * i) / 8,
        X = 0.441 * Math.sin(a),
        Y = y + 0.441 * Math.cos(a)
      cyl(ink, X, Y, 2.981, 0.044, 0.018, along)
      cyl(chrome, X, Y, 2.999, 0.033, 0.049, along, 6)
    }
    cyl(iron, 0, y, 3.051, 0.095, 0.15, along)
    cyl(chrome, 0, y, 3.144, 0.034, 0.15, along)
    wheel(0, y, 3.24, 0.249)
    for (const s of [-1, 1]) {
      const Z = s * 1.09
      cyl(zinc, 0, 2.745, Z, 0.325, 0.133, 0, 36)
      cyl(brush, 0, 2.986, Z, 0.212, 0.43, 0, 32)
      for (const h of [3.15, 3.24]) cyl(steel, 0, h, Z, 0.31, 0.073, 0, 32)
      cyl(black, 0, 3.194, Z, 0.271, 0.029)
      for (let i = 0; i < 10; i++)
        cyl(iron, 0.269 * Math.sin((i * pi) / 5), 3.29, Z + 0.269 * Math.cos((i * pi) / 5), 0.03, 0.047, 0, 6)
    }
    cyl(chrome, 0, 3.408, 1.09, 0.038, 0.29)
    gauge(0, 3.66, 1.09, 0.216)
    for (const s of [-1, 1]) {
      place(0, 0, 0, s * half, () => {
        box(iron, 0, 1.75, 1.075, 1.17, 0.54, 0.035)
        label(id, 0, 1.816, 1.1, 1.12, 0.34, 0, 'sign', 'f2f1e4', '1b2b33')
        label('NORTHWORKS     //     18 BAR', 0, 1.57, 1.1, 1.12, 0.117, 0, 'sign', '11181b', 'ffb80c')
        for (const k of [-1, 1]) bar(iron, [k * 1.76, 1.29, 0.87], [k * 1.76, 1.29, 1.2], 0.067)
        bar(zinc, [-1.88, 1.29, 1.18], [1.88, 1.29, 1.18], 0.043)
      })
    }
    pipe(
      steel,
      [
        [-0.55, 2.41, 2.34],
        [-0.55, 2.41, 2.63],
        [-0.55, 2.55, 2.69],
        [-0.55, 2.83, 2.69],
      ],
      0.033,
      12,
    )
    gauge(-0.55, 2.96, 2.69, 0.135)
    bar(iron, [0.52, 1.01, 2.287], [0.52, 1.01, 2.601], 0.041)
    box(ink, 0.52, 1.01, 2.61, 0.64, 0.28, 0.05)
    label(id, 0.52, 1.01, 2.645, 0.61, 0.254)
  })
}
export function pallet(x, z, r = 0, load = 0) {
  place(x, 0, z, r, () => {
    solid(0, 0, 1.34, 1.12)
    for (const a of [-0.56, 0, 0.56]) {
      box(wood, a, 0.08, 0, 0.13, 0.115, 1.12)
      box(wood, a, 0.02, 0, 0.2, 0.04, 1.12)
    }
    for (let i = -3; i <= 3; i++) box(wood, 0, 0.148, i * 0.161, 1.34, 0.04, 0.14)
    if (load == 1) {
      for (let i = 0; i < 7; i++) {
        box(i % 2 ? steel : iron, random() * 0.04, 0.196 + i * 0.056, 0, 1.26, 0.05, 1)
      }
      for (const s of [-1, 1]) box(black, s * 0.42, 0.36, 0, 0.055, 0.402, 1.024)
    } else if (load == 2) {
      for (const i of [-0.32, 0.32])
        for (let j = 0; j < 5; j++) {
          cyl(iron, i, 0.237 + j * 0.135, 0, 0.291, 0.128, 0, 24)
          cyl(steel, i, 0.283 + j * 0.135, 0, 0.294, 0.015, 0, 24)
        }
    }
  })
}
export function forklift(x, z, r) {
  place(x, 0, z, r, () => {
    solid(0, -0.17, 1.5, 2.93)
    solid(0, 1.83, 1.16, 1.46)
    box(ink, 0, 0.365, -0.157, 1.25, 0.39, 2.53, 0, 0.084)
    box(gold, 0, 0.66, -0.352, 1.31, 0.53, 2.39, 0, 0.086)
    box(gold, 0, 1.015, -0.84, 1.38, 0.46, 1.31, 0, 0.16)
    box(ink, 0, 0.74, -1.34, 1.34, 0.23, 0.49, 0, 0.11)
    label('NORTHWORKS', 0, 1.03, -1.5, 1.04, 0.2, pi, 'ink', '12171b')
    box(black, 0, 0.91, 0.419, 1.22, 0.11, 0.99)
    box(rubber, 0, 1.19, -0.29, 0.644, 0.178, 0.6, 0, 0.08)
    box(rubber, 0, 1.51, -0.588, 0.636, 0.651, 0.151, [-0.17, 0, 0], 0.07)
    box(rubber, 0, 1.89, -0.64, 0.42, 0.18, 0.127, 0, 0.035)
    box(navy, 0, 1.105, 0.738, 1.15, 0.42, 0.276, 0, 0.05)
    bar(ink, [0, 1.25, 0.75], [0, 1.56, 0.459], 0.04)
    ring(black, 0, 1.56, 0.46, 0.188, 0.021, [0.94, 0, 0])
    for (const s of [-1, 1]) {
      for (const a of [-1.022, 0.78]) {
        const R = a > 0 ? 0.419 : 0.348
        place(s * 0.57, R, a, s * half, () => {
          cyl(rubber, 0, 0, 0.008, R, 0.29, along, 32)
          ring(rubber, 0, 0, 0.121, R * 0.86, 0.058)
          for (let i = 0; i < 24; i++) {
            const b = (i * pi) / 12
            box(black, R * Math.sin(b), R * Math.cos(b), 0, 0.05, 0.018, 0.189, [0, 0, -b])
          }
          cyl(ink, 0, 0, 0.16, R * 0.672, 0.063, along, 32)
          cyl(iron, 0, 0, 0.188, R * 0.542, 0.064, along, 24)
          ring(steel, 0, 0, 0.221, R * 0.487, 0.013)
          cyl(black, 0, 0, 0.22, 0.092, 0.125, along)
          for (let i = 0; i < 6; i++)
            cyl(
              chrome,
              0.127 * Math.cos((i * pi) / 3),
              0.127 * Math.sin((i * pi) / 3),
              0.24,
              0.019,
              0.062,
              along,
              6,
            )
        })
      }
      box(gold, s * 0.63, 0.914, 0.738, 0.24, 0.1, 0.765, 0, 0.028)
      box(black, s * 0.621, 0.468, -0.067, 0.229, 0.075, 0.767)
      box(ink, s * 0.583, 1.662, -0.769, 0.095, 1.491, 0.112, 0, 0.017)
      box(ink, s * 0.583, 1.67, 0.67, 0.092, 1.51, 0.123, [-0.157, 0, 0], 0.016)
      box(ink, s * 0.59, 2.369, -0.114, 0.105, 0.148, 1.657, 0, 0.024)
      box(ink, s * 0.48, 2.317, 0.748, 0.209, 0.154, 0.118, 0, 0.027)
      box(glow, s * 0.48, 2.317, 0.812, 0.162, 0.101, 0.017)
      box(red, s * 0.53, 1.092, -1.486, 0.126, 0.112, 0.049)
      for (let i = 0; i < 5; i++)
        box(ink, s * 0.688, 1.039, -1.21 + i * 0.082, 0.026, 0.19, 0.038, [0.19, 0, 0])
      label('35', s * 0.702, 1.058, -0.545, 0.387, 0.284, s * half, 'ink', '161c20')
      label('NORTHWORKS', s * 0.659, 0.732, 0.012, 0.729, 0.112, s * half, 'ink', '161c20')
      // Lift rails, return rollers, hydraulic pistons, backrest and tines.
      for (const d of [1.087, 1.259]) box(ink, s * 0.499, 1.407, d, 0.141, 2.472, 0.115)
      cyl(chrome, s * 0.488, 1.392, 1.178, 0.042, 2.27)
      cyl(iron, s * 0.313, 1.106, 1.157, 0.054, 1.642)
      cyl(chrome, s * 0.313, 2.182, 1.157, 0.028, 0.619)
      cyl(ink, s * 0.31, 2.392, 1.157, 0.125, 0.09, across)
      box(iron, s * 0.354, 0.112, 1.977, 0.132, 0.075, 1.24, 0, 0.016)
      box(iron, s * 0.354, 0.619, 1.409, 0.132, 1.087, 0.076)
      pipe(
        black,
        [
          [s * 0.21, 0.617, 0.91],
          [s * 0.21, 1.865, 1.048],
          [s * 0.21, 2.374, 1.16],
          [s * 0.21, 2.309, 1.273],
          [s * 0.21, 1.002, 1.301],
        ],
        0.022,
      )
    }
    for (let i = -3; i <= 3; i++) {
      box(ink, i * 0.154, 2.384, -0.116, 0.079, 0.062, 1.42)
      box(ink, i * 0.2, 0.967, 1.373, 0.032, 1.39, 0.046)
    }
    for (const h of [0.31, 0.79, 1.649]) box(ink, 0, h, 1.378, 1.24, 0.102, 0.069)
    box(ink, 0, 2.569, 1.18, 1.139, 0.149, 0.298)
    box(stripe, 0, 2.56, 1.34, 0.827, 0.109, 0.029)
    for (const d of [-0.86, 0.593]) box(ink, 0, 2.359, d, 1.245, 0.121, 0.113)
    cyl(ink, 0.436, 2.465, -0.76, 0.103, 0.08)
    cyl(amber, 0.436, 2.577, -0.76, 0.078, 0.164, 0, 16, 0.827)
    for (let i = 0; i < 3; i++) {
      bar(iron, [-0.41, 1.09, 0.62 - i * 0.097], [-0.398, 1.42, 0.566 - i * 0.126], 0.015)
      ball(i === 0 ? red : ink, -0.398, 1.42, 0.566 - i * 0.126, 0.035)
    }
  })
}
