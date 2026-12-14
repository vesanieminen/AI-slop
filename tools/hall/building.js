import {
  pi,
  half,
  mat,
  ink,
  black,
  navy,
  steel,
  iron,
  red,
  orange,
  gold,
  glow,
  amber,
  green,
  stripe,
  place,
  solid,
  box,
  panel,
  label,
  cyl,
  bar,
  pipe,
} from './kit.js'

const cladding = mat('738591', 0.48, 0.5, 7),
  roof = mat('414e58', 0.55, 0.55, 7),
  concrete = mat('9a9690', 0, 0.76, 10)
const enamel = mat('23465b'),
  light = mat('eff5ff', 0, 0.3, 3, 10)
function girder(x, y, z, length, w, h, vertical = false, m = navy) {
  place(x, y, z, vertical ? [0, 0, half] : 0, () => {
    box(m, 0, 0, 0, length, h - 0.05, 0.055)
    for (const s of [-1, 1]) box(m, 0, s * (h / 2 - 0.015), 0, length, 0.03, w)
  })
}
function wall(length, end) {
  box(concrete, 0, 1.58, -0.16, length, 3.16, 0.3)
  box(enamel, 0, 0.79, 0, length, 1.58, 0.04)
  box(gold, 0, 1.6, 0.01, length, 0.065, 0.05)
  box(ink, 0, 0.11, 0.015, length, 0.22, 0.07)
  box(cladding, 0, 9.98, -0.1, length, 2.1, 0.2)
  for (let x = -length / 2; x <= length / 2; x += 6) {
    girder(x, 5.5, 0.18, 11, 0.34, 0.39, true)
    box(gold, x, 1, 0.18, 0.43, 2, 0.4)
    box(stripe, x, 1.86, 0.18, 0.44, 0.28, 0.41)
    box(iron, x, 0.15, 0.22, 0.54, 0.32, 0.5)
    bar(navy, [x, 6.1, 0.35], [x, 7.36, 1.5], 0.15, 0.16)
    box(navy, x, 7.28, 0.97, 0.35, 0.3, 1.74)
    if (x == length / 2) break
    place(x + 3, 0, 0, 0, () => {
      if (end && x !== 0 && x !== -6) {
        box(cladding, 0, 6.02, -0.1, 6, 5.87, 0.2)
        bar(navy, [-2.8, 3.2, 0.06], [2.8, 8.94, 0.06], 0.08, 0.1)
        bar(navy, [2.8, 3.2, 0.06], [-2.8, 8.94, 0.06], 0.08, 0.1)
      } else {
        panel(mat('ffffff', 0, 0.3, 2, 1), 0, 6.05, -0.076, 6.06, 5.96, 0, 0)
        for (let i = -3; i <= 3; i++) box(ink, i, 6, -0.012, i % 3 ? 0.055 : 0.12, 5.95, 0.11)
        for (let j = 0; j <= 5; j++) box(navy, 0, 3.15 + j * 1.16, 0.02, 6, j == 2 ? 0.115 : 0.05, 0.1)
      }
      for (const y of [3.15, 8.98, 10.64]) box(navy, 0, y, 0.07, 6, 0.17, 0.22)
      if (!end) {
        cyl(steel, 0, 8.16, 0.66, 0.29, 6, [0, 0, half])
        for (let i = -2; i <= 2; i += 2) cyl(iron, i, 8.16, 0.66, 0.31, 0.095, [0, 0, half])
        for (const i of [-1, 1]) cyl(i === 1 ? red : iron, 0, 3.03 + i * 0.105, 0.51, 0.074, 6, [0, 0, half])
        for (const i of [-2, 0, 2]) box(black, i, 3.04, 0.47, 0.06, 0.37, 0.31)
        box(ink, 0, 3.7, 0.58, 2, 0.11, 0.34)
        box(glow, 0, 3.64, 0.6, 1.9, 0.05, 0.22)
      }
    })
  }
  if (!end) girder(0, 7.66, 1.53, length, 0.33, 0.46)
}
function truss(z) {
  place(0, 0, z, 0, () => {
    for (const y of [9.18, 10.67]) girder(0, y, 0, 24, 0.29, 0.26)
    for (let i = -12; i < 12; i += 2) {
      bar(navy, [i, i % 4 ? 9.2 : 10.7, 0], [i + 2, i % 4 ? 10.7 : 9.2, 0], 0.16, 0.15)
      for (const y of [9.18, 10.67]) box(navy, i, y, 0.087, 0.38, 0.45, 0.04)
    }
    for (const x of [-9, -3, 3, 9]) {
      for (const s of [-1, 1]) cyl(black, x + s * 0.73, 8.83, 0, 0.012, 0.62)
      box(ink, x, 8.48, 0, 2.28, 0.17, 0.55)
      for (const s of [-1, 1]) box(light, x, 8.39, s * 0.116, 2.12, 0.06, 0.129)
    }
  })
}
export function rail(x, z, length, r = 0, h = 1.04) {
  place(x, 0, z, r, () => {
    solid(0, 0, length + 0.12, 0.14)
    const n = Math.ceil(length / 1.82)
    for (let i = 0; i <= n; i++) {
      const u = -length / 2 + (length * i) / n
      box(iron, u, 0.024, 0, 0.24, 0.048, 0.22)
      box(gold, u, h / 2, 0, 0.102, h, 0.102, 0, 0.009)
      box(ink, u, 0.19, 0, 0.125, 0.31, 0.125)
      for (const y of [0.72, 0.85]) box(black, u, y * h, 0, 0.106, 0.066, 0.106)
    }
    for (const y of [0.48, 1]) cyl(gold, 0, y * h, 0, 0.049, length + 0.09, [0, 0, half], 12)
  })
}
function crane(z, x, id) {
  place(0, 0, z, 0, () => {
    for (const s of [-1, 1]) {
      box(gold, 0, 7.52, s * 0.76, 21.46, 0.84, 0.48)
      box(orange, 0, 7.13, s * 0.76, 21.56, 0.055, 0.59)
      for (let i = -10; i <= 10; i += 2) box(gold, i, 7.51, s * 1.01, 0.066, 0.77, 0.09)
      box(ink, s * 10.4, 7.94, 0, 0.65, 0.42, 2.85)
      box(stripe, s * 9, 7.52, 1.012, 1.85, 0.64, 0.04)
      cyl(amber, s * 8, 7.07, 0.75, 0.072, 0.15)
    }
    for (let i = -10; i <= 10; i += 1.25) box(gold, i, 8.39, 0.94, 0.045, 0.93, 0.045)
    for (const y of [8.36, 8.84]) box(gold, 0, y, 0.94, 20, 0.048, 0.048)
    label('NORTHWORKS', -3, 7.53, 1.012, 1.82, 0.34, 0, 'ink', '201f1d')
    label('SWL  12.5 t', 5, 7.52, 1.012, 1.6, 0.27, 0, 'ink', '201f1d')
    label(id, 1, 7.52, 1.012, 1.35, 0.49)
    for (let i = -9; i < Math.floor(x); i++) {
      pipe(
        black,
        [
          [i, 7.14, 0.93],
          [i + 0.22, 6.81, 0.93],
          [i + 0.7, 6.8, 0.93],
          [i + 1, 7.14, 0.93],
        ],
        0.02,
      )
    }
    box(navy, x, 7.94, 0, 2, 0.41, 1.9)
    cyl(iron, x, 7.38, 0, 0.31, 1.62, [0, 0, half])
    for (const s of [-1, 1]) {
      box(gold, x + s * 0.73, 7.53, 0, 0.11, 0.87, 1.65)
      for (const v of [-1, 1])
        bar(black, [x + s * 0.43, 7.55, v * 0.26], [x + s * 0.18, 4.96, v * 0.13], 0.023)
    }
    box(gold, x, 4.94, 0, 0.65, 0.64, 0.42, 0, 0.09)
    for (const s of [-1, 1]) box(stripe, x, 4.95, s * 0.214, 0.56, 0.45, 0.012)
    cyl(iron, x, 4.55, 0, 0.109, 0.26)
    pipe(
      ink,
      [
        [x, 4.5, 0],
        [x - 0.03, 4.41, 0],
        [x - 0.17, 4.22, 0],
        [x - 0.12, 4.06, 0],
        [x + 0.08, 4.05, 0],
        [x + 0.2, 4.25, 0],
      ],
      0.061,
      10,
    )
  })
}
function gate(x, z, r, id) {
  place(x, 0, z, r, () => {
    box(roof, 0, 2.87, 0.4, 5.1, 5.74, 0.22)
    for (let j = 0; j < 32; j++) box(iron, 0, 0.1 + j * 0.177, 0.52, 4.86, 0.022, 0.03)
    for (const s of [-1, 1]) {
      box(navy, s * 2.6, 2.85, 0.48, 0.28, 5.7, 0.5)
      box(stripe, s * 2.6, 1.36, 0.74, 0.27, 2.69, 0.06)
      for (const y of [2.4, 2.63]) cyl(y > 2.5 ? red : green, 2.62, y, 0.81, 0.083, 0.05, [half, 0, 0])
      cyl(gold, s * 2.92, 0.68, 1.14, 0.097, 1.36)
      cyl(ink, s * 2.92, 1.1, 1.14, 0.099, 0.16)
    }
    box(navy, 0, 5.89, 0.44, 5.67, 0.68, 0.67)
    box(glow, 0, 5.54, 0.81, 4.15, 0.062, 0.1)
    label(id, 0, 5.92, 0.79, 3.32, 0.56, 0, 'ink')
    solid(0, 0.5, 6.2, 1.6)
  })
}
export function hall() {
  // Epoxy lane, expansion joints and crossing paint are evaluated in the floor shader.
  panel(mat('999796', 0, 0.47, 1), 0, 0, 0, 24, 36, [-half, 0, 0], 42)
  box(roof, 0, 11.06, 0, 24, 0.12, 36)
  for (let i = -11; i < 12; i += 2) box(navy, i, 10.82, 0, 0.09, 0.19, 36)
  for (let i = -15; i <= 15; i += 6) truss(i)
  for (const s of [-1, 1]) {
    place(s * -12, 0, 0, s * half, () => wall(36, false))
    place(0, 0, s * -18, s == 1 ? 0 : pi, () => wall(24, true))
  }
  crane(-2.6, 2.22, '03  /  A')
  crane(14, -5, '03  /  B')
  gate(3, -18, 0, '03    /    DISPATCH')
  gate(-3, 18, pi, '02    /    RECEIVING')
  for (const x of [-9, 9]) {
    label('03', x, 6.29, 0.21 - 18, 3.84, 3.42, 0, 'sign', 'ffb800', '233c49')
    label(x < 0 ? 'MATERIALS' : 'TESTING', x, 4.15, 0.21 - 18, 3.84, 0.77)
  }
  for (const i of [-1, 1]) {
    rail(i * 1.75, 8.41, 4, half)
    rail(i * 1.75, -0.53, 3.6, half)
    rail(i * 1.75, -10.25, 5.65, half)
  }
  for (const x of [-6.9, 6.9]) {
    for (const y of [3.74, 4.22]) cyl(iron, x, y, 0, 0.19, 34, [half, 0, 0], 24)
    for (let i = -16; i <= 16; i += 2) {
      for (const y of [3.74, 4.22]) cyl(steel, x, y, i, 0.2, 0.08, [half, 0, 0], 16)
      if (i % 4 == 0) {
        for (const d of [-0.3, 0.3]) cyl(steel, x + d, 6.92, i, 0.017, 6.99)
        box(navy, x, 3.46, i, 0.72, 0.082, 0.14)
      }
    }
  }
}
export function sign(x, z, num, text, y = 3.12, r = 0, width = 3.4) {
  place(x, y, z, r, () => {
    for (const s of [-1, 1]) cyl(ink, s * width * 0.42, (9 - y) / 2, 0, 0.018, 9 - y)
    box(ink, 0, 0, 0, width, 0.75, 0.105)
    label(num, -width / 2 + 0.39, 0, 0.055, 0.73, 0.697, 0, 'sign', '1a2429', 'ffb815')
    label(text, 0.363, 0, 0.055, width - 0.8, 0.69)
    box(glow, 0, -0.38, 0, width * 0.64, 0.012, 0.07)
  })
}
