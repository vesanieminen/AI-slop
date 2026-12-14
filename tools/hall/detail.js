import {
  half,
  ink,
  black,
  rubber,
  navy,
  steel,
  iron,
  blue,
  red,
  orange,
  white,
  teal,
  green,
  place,
  solid,
  box,
  label,
  cyl,
  ball,
  pipe,
} from './kit.js'

const across = [0, 0, half],
  along = [half, 0, 0]
export function extinguisher(x, z, r) {
  place(x, 0, z, r, () => {
    box(red, 0, 1.71, 0, 0.51, 0.51, 0.04)
    label('FIRE', 0, 1.731, 0.024, 0.404, 0.239, 0, 'ink')
    box(ink, 0, 0.761, 0, 0.24, 0.732, 0.06)
    cyl(red, 0, 0.721, 0.156, 0.118, 0.673)
    cyl(black, 0, 0.391, 0.156, 0.126, 0.062)
    ball(red, 0, 1.047, 0.156, 0.117, 0.088, 0.117)
    cyl(steel, 0, 1.151, 0.156, 0.043, 0.081)
    box(ink, -0.075, 1.192, 0.156, 0.226, 0.03, 0.046)
    box(ink, -0.075, 1.238, 0.156, 0.205, 0.021, 0.036, [0, 0, -0.238])
    box(white, 0, 0.769, 0.271, 0.133, 0.227, 0.006)
    for (const y of [0.743, 0.796, 0.849]) box(black, 0, y, 0.277, 0.11, 0.015, 0.006)
    pipe(
      rubber,
      [
        [0.036, 1.156, 0.15],
        [0.171, 1.078, 0.163],
        [0.188, 0.866, 0.156],
        [0.126, 0.648, 0.172],
      ],
      0.021,
    )
  })
}
function cone(x, z) {
  place(x, 0, z, 0.234, () => {
    solid(0, 0, 0.329, 0.33)
    box(rubber, 0, 0.041, 0, 0.378, 0.081, 0.378, 0, 0.022)
    cyl(orange, 0, 0.39, 0, 0.168, 0.63, 0, 16, 0.22)
    for (const h of [0.31, 0.508]) {
      const R = 0.171 - (h - 0.389 + 0.315) * 0.208
      cyl(white, 0, h, 0, R + 0.012, 0.112, 0, 16, (R - 0.011) / (R + 0.012))
    }
  })
}
function drum(x, z, color) {
  place(x, 0, z, 0, () => {
    solid(0, 0, 0.61, 0.61)
    cyl(color, 0, 0.469, 0, 0.3, 0.918, 0, 32)
    for (const y of [0.03, 0.28, 0.684, 0.912]) cyl(iron, 0, y, 0, 0.312, 0.032, 0, 32)
    cyl(steel, 0.202, 0.948, 0, 0.047, 0.042, 0, 8)
    label('NW    /    200 L', 0, 0.484, 0.304, 0.317, 0.123, 0, 'sign', '1a2025', 'eee7cb')
  })
}
function hoses(x, z) {
  place(x, 0, z, 0, () => {
    for (const s of [-1, 1]) {
      const m = s < 0 ? rubber : red
      pipe(
        m,
        [
          [s * 0.116, 0.952, 0],
          [s * 0.14, 0.658, 0.196],
          [s * 0.201, 0.169, 0.246],
          [s * 0.415, 0.033, 0.362],
          [s * 0.893, 0.033, 0.267],
          [s * 1.193, 0.032, -0.135],
          [s * 1.077, 0.033, -0.504],
          [s * 0.716, 0.035, -0.372],
          [s * 0.848, 0.029, 0.352],
          [s * 1.19, 0.028, 0.643],
          [s * 1.767, 0.025, 0.42],
        ],
        0.02,
      )
    }
  })
}
function cabinet(x, z, r) {
  place(x, 0, z, r, () => {
    solid(0, 0, 1.201, 0.632)
    box(navy, 0, 0.966, 0, 1.132, 1.922, 0.617, 0, 0.03)
    for (const s of [-1, 1]) {
      box(steel, s * 0.272, 1.011, 0.32, 0.517, 1.701, 0.028)
      box(ink, s * 0.067, 1.016, 0.356, 0.039, 0.266, 0.073)
      cyl(ink, s * 0.261, 1.616, 0.361, 0.094, 0.069, along)
      cyl(s === 1 ? green : red, s * 0.261, 1.616, 0.398, 0.055, 0.028, along)
      for (let j = 0; j < 6; j++) box(iron, s * 0.271, 0.31 + j * 0.041, 0.341, 0.261, 0.021, 0.027)
    }
    label('400 V', -0.28, 1.321, 0.342, 0.304, 0.153, 0, 'sign', '1c1c19', 'ffbe04')
    for (let i = 0; i < 5; i++) {
      const X = i * 0.15 - 0.3
      pipe(
        iron,
        [
          [X, 1.87, 0],
          [X, 2.1, 0],
          [X, 2.43, -0.23],
          [X, 3.126, -0.23],
        ],
        0.03,
      )
    }
  })
}
export function details() {
  for (const x of [-11.586, 11.586]) {
    const r = x < 0 ? half : -half
    for (const z of [-12, 0, 12]) extinguisher(x, z, r)
    for (const z of [-15.196, 4.157, 10.81]) cabinet(x, z, r)
  }
  for (const i of [0, 1, 2]) {
    drum(8.973 + i * 0.729, 7.506, i == 0 ? blue : teal)
    drum(-10.58 - i * 0.241, 9.81 + i * 0.641, red)
    drum(8.293 + i * 0.696, -5.859, i == 2 ? blue : iron)
  }
  cone(7.072, 6.213)
  cone(7.553, 4.897)
  cone(-6.601, 6.731)
  cone(-10.013, -14.876)
  cone(3.128, -11.295)
  // Test manifold and two trailing service hoses.
  place(7.023, 0, 1.683, -0.61, () => {
    solid(0, 0, 0.932, 0.678)
    box(blue, 0, 0.659, 0, 0.87, 1.309, 0.616, 0, 0.054)
    box(black, 0, 1.073, 0.322, 0.75, 0.386, 0.033)
    label('PRESSURE', 0, 0.665, 0.311, 0.612, 0.128)
    for (const s of [-1, 1]) {
      cyl(iron, s * 0.116, 0.952, 0.37, 0.057, 0.137, along)
      cyl(white, s * 0.116, 1.152, 0.361, 0.094, 0.044, along, 24)
      box(ink, s * 0.116, 1.152, 0.391, 0.008, 0.119, 0.012, [0, 0, s * 0.619])
    }
    hoses(0, 0.438)
  })
}
