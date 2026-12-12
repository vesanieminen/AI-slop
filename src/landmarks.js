import { colors, random } from './world.js'
import { aerial, bronze, truss, ellipse } from './ornament.js'
import { tree, vines } from './botany.js'
const metal = 4,
  lit = 5,
  office = 2,
  sign = 10
const vermilion = [0.64, 0.069, 0.021],
  flame = [1, 0.2, 0.04],
  gold = [1, 0.58, 0.21],
  black = [0.055, 0.046, 0.069]

// Extrude a curved ribbon in the XY plane. Alternating rails and fascia
// use the same path so their silhouettes stay aligned at grazing angles.
function ribbon(g, points, z, depth, mat, color) {
  for (let i = 1; i < points.length; i++) {
    const [a, b] = points[i - 1]
    const [c, d] = points[i]
    const f = z + depth / 2,
      k = z - depth / 2
    g.quad([...a, f], [...c, f], [...d, f], [...b, f], mat, color)
    g.quad([...b, k], [...d, k], [...c, k], [...a, k], mat, color)
    g.quad([...a, k], [...c, k], [...c, f], [...a, f], mat, color)
    g.quad([...b, f], [...d, f], [...d, k], [...b, k], mat, color)
  }
}

function shrine(g, x, y, z) {
  const high = y + 61
  const eaves = (base, height, length) =>
    Array.from({ length: 25 }, (_, i) => {
      const u = i / 12 - 1
      const py = high + base + 9 * u ** 4
      return [
        [x + u * length, py],
        [x + u * length, py + height],
      ]
    })
  for (const s of [-1, 1]) {
    const cx = x + s * 48
    const ring = Array.from({ length: 16 }, (_, i) => [
      cx + 6.6 * Math.sin((i * Math.PI) / 8),
      z + 6.6 * Math.cos((i * Math.PI) / 8),
    ])
    g.extrude(ring, high - 97, 99, metal, vermilion, metal, 0.72)
    g.box(cx, 0, z, 17, high - 97.4, 17, 1, [1.3, 0.74, 0.5], 0.91)
    g.box(cx, high - 105, z, 16, 10, 16)
    g.box(cx, high - 98, z, 16.3, 1, 16.3, lit, gold)
    g.box(cx, high - 3, z, 12, 4, 12, metal, black, 1.22)
    g.box(cx, high - 0.6, z, 14, 0.62, 14, lit, gold)
    g.box(cx - s * 3.1, high - 95, z + 5, 0.4, 93, 0.38, lit, flame)
    const base = high - 97
    // Lacquered collars, copper banding and riveted feet.
    const collar = (alt, w, dy, m, c) =>
      g.fine.extrude(
        ring.map(([px, pz]) => [cx + (px - cx) * w, z + (pz - z) * w]),
        alt,
        dy,
        m,
        c,
      )
    collar(base, 1.08, 10, metal, black)
    collar(base + 9.57, 1.1, 0.78, metal, [0.67, 0.27, 0.09])
    collar(base + 10.53, 1.045, 0.22, lit, gold)
    collar(base + 12.02, 1.033, 0.22, metal, black)
    collar(high - 22, 0.906, 1.74, metal, black)
    collar(high - 20.71, 0.918, 0.23, lit, gold)
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8
      g.fine.box(
        cx + 7.13 * Math.sin(a),
        base + 6.84,
        z + 7.13 * Math.cos(a),
        0.34,
        0.42,
        0.34,
        metal,
        [0.7, 0.45, 0.17],
      )
    }
    for (const j of [0, 1, 2]) {
      const px = cx - s * (8 + j * 4.2)
      const py = high - 26 - (j % 2) * 4
      g.box(px, py, z, 0.26, high - 14 - py, 0.28, metal, black)
      const lantern = Array.from({ length: 10 }, (_, i) => [
        px + 1.5 * Math.sin(i * 0.6283),
        z + 1.5 * Math.cos(i * 0.6283),
      ])
      g.extrude(lantern, py, 4.7, lit, [1, 0.12, 0.02])
      g.box(px, py - 0.4, z, 2.1, 0.4, 2.1, metal, black)
      g.fine.box(px, py + 4.57, z, 2.1, 0.48, 2.1, metal, black)
      for (let k = 1; k < 7; k++)
        g.fine.extrude(
          lantern.map(([xx, zz]) => [px + (xx - px) * 1.02, z + (zz - z) * 1.02]),
          py + k * 0.636,
          0.096,
          metal,
          black,
        )
      g.fine.box(px, py - 2.37, z, 0.71, 2, 0.73, metal, vermilion)
      g.light(px, py + 2, z + 2, 18, flame)
    }
  }
  g.box(x, high - 18, z, 125, 5, 4, metal, vermilion)
  g.box(x, high - 18, z + 2.1, 122, 0.35, 0.4, lit, gold)
  g.box(x, high - 13, z, 6, 14, 3, metal, vermilion)
  g.box(x, high - 14, z + 2, 8, 14, 1, metal, black)
  g.box(x, high - 13, z + 2.6, 0.9, 11, 0.5, lit, gold)
  ribbon(g, eaves(0, 5, 77), z, 9, metal, vermilion)
  ribbon(g, eaves(5, 2.8, 80), z, 14, metal, black)
  ribbon(g, eaves(4.7, 0.38, 78), z, 12.4, lit, gold)
  const sag = (u) => high - 18.7 - 8.3 * (1 - u * u)
  const rope = Array.from({ length: 41 }, (_, i) => {
    const u = i / 20 - 1,
      px = x + u * 46
    return [
      [px, sag(u)],
      [px, sag(u) + 0.85],
    ]
  })
  ribbon(g, rope, z + 2, 1.3, metal, [0.83, 0.56, 0.27])
  for (let i = -3; i <= 3; i++) {
    const u = i * 0.167
    const px = x + u * 46,
      py = sag(u)
    g.fine.box(px, py - 4.1, z + 2, 0.28, 4.27, 0.41, metal, black)
    for (let k = 0; k < 3; k++) {
      const sx = px + (k % 2 ? -0.5 : 0.5)
      const sy = py - 1.42 - k * 1.63
      ribbon(
        g.fine,
        [
          [
            [sx - 1.2, sy - 0.99],
            [sx - 1.2, sy + 0.14],
          ],
          [
            [sx + 1.24, sy - 2.13],
            [sx + 1.24, sy - 0.96],
          ],
        ],
        z + 2.18,
        0.21,
        metal,
        [0.96, 0.84, 0.72],
      )
    }
    g.light(px, py - 5.3, z + 2, 5, colors.gold)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      const px = x + (63 + i * 2.9) * s,
        py = high + 9 * ((px - x) / 77) ** 4
      g.fine.box(px, py + 6.85, z, 0.85, 1.1, 14.4, metal, [0.55, 0.28, 0.16])
    }
    g.fine.box(x + s * 74, high + 14.02, z, 1.38, 2.41, 12.41, metal, [0.61, 0.39, 0.09])
  }
}

function arc(g, x, y, z, street) {
  // A pair of concentric sun gates carried by stepped bronze buttresses.
  function ring(a, b, offset, depth, mat, color) {
    const points = Array.from({ length: 65 }, (_, i) => {
      const theta = (i * Math.PI) / 32
      const point = (r) => [x + Math.sin(theta) * r, y + Math.cos(theta) * r]
      return [point(b), point(a)]
    })
    ribbon(g, points, z + offset, depth, mat, color)
  }
  for (const s of [-1, 1]) {
    const cx = x + s * 57
    g.box(cx, 0, z, 24, y + 12, 32, 0, [1.4, 1.1, 0.74], 0.6)
    for (let k = 0; k < 4; k++) {
      const tx = cx + s * (k * 2 - 3),
        top = y + 18 + k * 8
      g.box(tx, 0, z + 11, 2, top, 9, metal, [0.49, 0.31, 0.16], 0.8)
      g.box(tx, 0, z + 15.6, 0.44, top, 0.26, lit, gold)
      g.box(tx, top, z + 11, 1.4, 19, 1.4, metal, [0.4, 0.36, 0.25], 0.14)
      g.light(tx, top + 19, z + 11, 8, flame, true)
    }
  }
  ring(47, 56, 0, 9, metal, [0.53, 0.39, 0.2])
  ring(49, 54, 4.55, 0.65, metal, [0.14, 0.081, 0.043])
  ring(46.5, 47.7, 0, 10, lit, [0.94, 0.73, 0.36])
  ring(55, 56.2, 0, 10, lit, gold)
  ring(43, 43.48, -1, 0.52, lit, gold)
  // The illuminated oculus is set into a stepped tower, its service floor
  // and curved outer ribs carrying the entire assembly down to street level.
  const metalwork = [0.57, 0.344, 0.14],
    glass = [1.29, 1.04, 0.83]
  const foot = y - 49
  const underpass = street + 21
  g.box(x, underpass, z, 95, foot - underpass, 29, 30, glass)
  for (const s of [-1, 1]) {
    g.box(x + s * 37, 0, z, 21, underpass, 29, 30, glass)
    g.box(x + s * 26, 0, z, 0.62, underpass, 28, 5, gold)
    for (let i = 0; i < 5; i++) {
      const off = 12 + i * 8.15
      const top = y - Math.sqrt(Math.max(0, 51 * 51 - off * off))
      g.box(x + s * off, underpass, z, 7.92, top - underpass, 29.3, 30, glass)
      g.box(x + s * (off - 3), underpass, z + 15, 1.47, top - underpass, 1.2, metal, bronze)
      g.box(x + s * (off - 3), underpass, z + 15.79, 0.31, top - underpass, 0.32, lit, [0.8, 0.47, 0.121])
    }
    const side = x + s * 64
    g.box(side, 0, z, 15, y + 9, 29, 30, glass, 0.92)
    g.box(side, y + 9, z, 13, 22, 25, 30, glass, 0.36)
    aerial(g, side, y + 31, z, 31)
    for (let k = 0; k < 4; k++) {
      const path = (u) => [
        side + s * (21 - 21 * Math.cos(Math.PI * u) + k * 3.4),
        foot * 0.64 - u * Math.min(61, foot * 0.42),
        z + 8.5 + k * 1.1,
      ]
      const startPoint = path(0),
        endPoint = path(1)
      const size = 6.9 - k * 0.83
      const column = foot - startPoint[1] + 4.8 + 3.3 * k
      g.box(startPoint[0], startPoint[1], startPoint[2], size, column + 68, size, metal, metalwork)
      g.box(endPoint[0], 0, endPoint[2], size, endPoint[1], size, metal, metalwork)
      for (let j = 0; j < 20; j++) {
        const a = path(j / 20),
          b = path((j + 1) / 20)
        truss(g, a, b, size, metalwork)
        if (k % 2 === 0)
          truss(g, [a[0], a[1], a[2] + size * 0.505], [b[0], b[1], b[2] + size * 0.505], 0.65, gold, 5)
      }
    }
    const cx = x + s * 77
    const deckY = Math.max(37, foot - 111)
    g.box(cx, 0, z, 42, deckY, 26, 30, glass)
    const deck = ellipse(cx, z + 16, 57, 38, 16)
    g.extrude(deck, deckY - 3, 8, metal, bronze, 7, 1.13)
    g.extrude(ellipse(cx, z + 16, 65, 43, 16), deckY + 5, 1.24, lit, gold)
    const r = random(3422 + s)
    if (!g.coarse)
      for (let i = 0; i < 8; i++) {
        tree(g.fine, cx + i * 6 - 21, deckY + 6, z + 26, 7 + 7 * r(), r, i % 3 === 0)
        vines(g.fine, cx + 6 * i - 21, deckY + 7, z + 35, 0, 9 + r() * 12, r)
      }
  }
  g.box(x, underpass, z + 11, 16, foot - underpass + 3, 17, 30, glass, 0.89)
  for (let i = -3; i <= 3; i++) {
    const shaft = 81 - 19 * Math.abs(i)
    const base = y + 48 + Math.abs(i) * 0.83
    const px = x + i * 3.57
    g.box(px, base, z, 4.7, shaft, 15, metal, bronze, 0.33)
    g.box(px, base, z + 6.84, 1.48, shaft * 0.62, 1.6, metal, black, 0.34)
    g.box(px, base + 0.5, z + 8.1, 0.42, shaft * 0.61, 0.32, lit, gold, 0.3)
    g.box(px, underpass, z + 20, 0.74, foot - underpass + 2, 0.63, lit, gold)
  }
  aerial(g, x, y + 129, z, 21, 0.89)
  // Split bronze service panels around the central optical ring.
  for (let k = 0; k < 48; k++) {
    const a = (k * Math.PI) / 24
    const seg = (from, to, offset, width, depth, mat, color) => {
      const points = Array.from({ length: 4 }, (_, j) => {
        const angle = a + width * (j / 3 - 0.5)
        const pole = (r) => [x + Math.sin(angle) * r, y + Math.cos(angle) * r]
        return [pole(to), pole(from)]
      })
      ribbon(g.fine, points, z + offset, depth, mat, color)
    }
    const long = k % 3 === 0
    seg(long ? 44.77 : 48, long ? 56.67 : 55.21, 5.63, long ? 0.037 : 0.019, 1.41, metal, black)
    seg(49.36, 53.79, 5.12, 0.085, 0.67, metal, long ? [0.71, 0.44, 0.22] : [0.34, 0.21, 0.115])
    seg(51.24, 51.83, 5.67, 0.064, 0.31, lit, [0.85, 0.46, 0.106])
    if (long) seg(47.07, 49.94, 6.51, 0.017, 0.48, lit, gold)
  }
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12
    g.light(x + Math.sin(a) * 47.6, y + Math.cos(a) * 47.6, z + 5.4, 13, gold)
  }
}

function docks(g, road, s, side) {
  const x = road.x(s),
    z = -s,
    port = x + side * 79
  const fine = g.fine
  fine.phase = g.phase
  const steel = [0.65, 0.174, 0.046],
    white = [0.67, 0.74, 0.805],
    bearing = [0.144, 0.17, 0.205]
  const cargo = [
    [0.79, 0.245, 0.09],
    [0.1, 0.38, 0.55],
    [0.52, 0.62, 0.56],
    [0.19, 0.241, 0.28],
    [0.11, 0.142, 0.27],
  ]
  const variant = Math.abs(Math.floor(s / 320) + g.phase)
  g.box(port, 21, z, 46, 15, 134, 1, [0.71, 0.89, 1])
  g.box(port - side * 22, 33, z, 3, 0.75, 134.48, lit, colors.blue)
  g.box(port - side * 19, 36, z, 1.3, 1.04, 134, metal, bearing)
  function beam(x0, y0, x1, y1, cz, gauge, mat) {
    const pairs = [
      [
        [x0, y0],
        [x0, y0 + gauge],
      ],
      [
        [x1, y1],
        [x1, y1 + gauge],
      ],
    ]
    ribbon(fine, x0 < x1 ? pairs : pairs.reverse(), cz, gauge, metal, mat)
  }
  for (const i of [-32, 32]) {
    const cz = z + i
    for (const a of [-1, 1]) {
      const tx = port + a * 9
      g.box(tx, 35, cz, 3, 61, 6, metal, steel, 0.49)
      g.box(tx, 36, cz, 6, 5, 7)
      g.box(tx, 94, cz, 2.52, 1, 6.6, metal, white)
      g.light(tx, 42, cz + 4, 15, flame)
      g.light(tx, 97, cz + 1, 19, colors.red, true)
      for (let j = 0; j < 4; j++) fine.box(tx, 47 + j * 9, cz, 3.54, 0.48, 6.6, metal, white)
      for (const f of [-1, 1]) {
        const v = cz + f * 2.965
        beam(tx, 95, port - side * 43, 82, v, 0.23, bearing)
        beam(tx, 95, port + side * 17, 82, v, 0.22, white)
        beam(tx, 37, tx - a * 7, 77, v, 0.66, steel)
        if (a > 0) continue
        for (let k = 0; k < 6; k++) {
          beam(port - 8.5, 42 + 6 * k, port + 8.5, 48 + 6 * k, v, 0.74, steel)
          beam(port + 8.5, 42 + 6 * k, port - 8.5, 48 + 6 * k, v, 0.74, steel)
        }
        for (let k = 0; k < 16; k++) {
          const px = port - side * 47 + k * side * 4
          const odd = k % 2
          beam(px, 79 + odd * 3.3, px + 4 * side, 82.3 - odd * 3.3, v, 0.49, steel)
        }
      }
    }
    const bx = port - side * 15
    for (const dy of [0, 3.39]) g.box(bx, 78.6 + dy, cz, 64, 0.85, 6.54, metal, steel)
    g.box(bx, 78.22, cz, 64, 0.36, 7, lit, [0.85, 0.292, 0.061])
    fine.box(bx, 83, cz + 2.99, 64, 0.22, 0.21, metal, white)
    fine.box(bx, 84, cz + 2.99, 64, 0.22, 0.21, metal, white)
    for (let k = 0; k < 14; k++)
      fine.box(bx + k * 4.85 - 31.48, 82.5, cz + 3, 0.17, 1.82, 0.21, metal, white)
    g.box(bx + side * 26, 82.85, cz, 8, 4, 6, 8, white)
    const hook = port - side * (i > 0 ? 34 : 27)
    for (const f of [-1, 1]) {
      fine.box(hook + 2.4 * f, 57, cz, 0.133, 22, 0.135, metal, white)
      fine.box(hook + 2.4 * f, 57, cz + 2, 0.133, 22, 0.135, metal, white)
    }
    g.box(hook, 76, cz, 7, 3, 8, metal, bearing)
    g.box(hook, 56.6, cz + 1, 7, 0.6, 3, metal, steel)
    g.box(hook, 56.2, cz + 1, 5.98, 0.4, 3.1, lit, gold)
    fine.box(hook, 76.4, cz + 4.1, 4.2, 1.81, 0.42, 8, white)
    g.light(hook, 55.7, cz + 1, 11, colors.gold)
  }
  for (let i = 0; i < 8; i++) {
    const xx = port - side * 16
    g.box(xx, 36, z + i * 13 - 50, 8, 4 + ((i + variant) % 3) * 3, 11, metal, cargo[(variant + i) % 5])
    g.light(port - side * 23, 36, z + i * 15 - 53, 14, gold)
    fine.box(port - side * 23, 23, z + i * 17 - 59, 2.6, 13.7, 2.4, metal, black)
  }
  // Twin-chine bow, painted waterline, wheelhouse, radar and deck rails.
  const cx = x + side * 37
  const bow = [
    [cx - 7, z + 33],
    [cx + 7, z + 33],
    [cx + 8.44, z + 29],
    [cx + 8.44, z - 22],
    [cx + 6.6, z - 29],
    [cx + 1.6, z - 36],
    [cx - 1.6, z - 36],
    [cx - 6.6, z - 29],
    [cx - 8.44, z - 22],
    [cx - 8.44, z + 29],
  ]
  g.extrude(bow, 23, 7.88, metal, bearing, metal, 1.04)
  g.extrude(bow, 26.5, 0.79, metal, [0.773, 0.106, 0.037], metal, 1.052)
  g.extrude(bow, 30.75, 0.52, metal, white, metal)
  g.box(cx, 31, z + 23, 12, 8, 12, office, [1, 1, 1])
  g.box(cx, 39, z + 23, 15, 4.4, 11, 8, white, 1.07)
  g.box(cx, 43.4, z + 23, 16, 0.48, 12.4, metal, white)
  g.box(cx, 43.92, z + 23, 15.46, 0.21, 12.1, lit, gold)
  g.box(cx, 44, z + 23, 0.62, 12, 0.62)
  fine.box(cx, 50, z + 23, 8, 0.35, 0.5, metal, white)
  fine.box(cx, 53, z + 23, 4, 0.68, 0.86, metal, white)
  for (const a of [-1, 1]) {
    fine.box(cx + 3.46 * a, 44, z + 26, 1.36, 4, 1.65, metal, steel)
    fine.box(cx + 3.46 * a, 47.5, z + 26, 1.42, 0.97, 1.71, metal, black)
    fine.box(cx + 8.1 * a, 32.51, z + 4, 0.11, 0.14, 49, metal, white)
    for (let k = 0; k < 11; k++) fine.box(cx + 8.1 * a, 31, z + 5 * k - 21, 0.108, 1.6, 0.105, metal, white)
    g.light(cx + 7.61 * a, 44, z + 18, 10, a > 0 ? colors.red : [0.04, 1, 0.62])
    for (const dz of [-24, 10, 26]) g.light(cx + 8.37 * a, 31.7, z + dz, 7, colors.gold)
  }
  g.light(cx, 56, z + 23, 10, colors.red, true)
  for (let i = 0; i < 14; i++) {
    const a = i % 2 ? 1 : -1
    const xx = cx + 3.61 * a,
      zz = z + 12 - Math.floor(i / 2) * 6
    const height = 3.67 + ((i + variant) % 3) * 2.12
    const tint = cargo[(variant + i * 3) % 5]
    g.box(xx, 31, zz, 6.52, height, 5.75, metal, tint)
    for (let j = -2; j <= 2; j++) {
      fine.box(xx + 3.29 * a, 31, zz + j, 0.11, height, 0.18, metal, tint)
      fine.box(xx + 1.24 * j, 31 + height, zz, 0.21, 0.17, 5.73, metal, tint)
    }
    fine.box(xx, 31 + height, zz + 2.78, 6.56, 0.14, 0.19, metal, white)
  }
}

function transit(g, road, s, side) {
  const x = road.x(s),
    y = road.height(s) + 46,
    z = -s
  for (const dir of [-1, 1]) {
    const tx = x + dir * 56
    g.box(tx, 0, z, 18, y + 9, 20, 0, [0.93, 1.07, 1.28], 0.75)
    g.box(tx, 0, z + 10, 1.1, y + 0.24, 1, lit, colors.blue)
    g.box(tx + dir * 2, y - 22, z, 13, 22, 12, 1, grayBlue, 1.8)
    g.box(tx, y - 12, z, 14, 12, 16, metal, grayBlue, 1.6)
    g.box(tx, y - 6, z, 17, 12, 19)
    g.box(tx, y - 4, z + 10.11, 12, 0.84, 1.2, lit, colors.blue)
    g.light(tx, y - 4, z + 11, 21, colors.blue)
    g.box(tx, y + 8, z, 1.5, 28, 2, metal, black, 0.3)
    g.light(tx, y + 36, z, 17, colors.red, true)
    for (let n = 0; n < 3; n++) {
      const px = tx - dir * (3.74 + 1.6 * n)
      g.fine.box(px, y - 81 + n * 7, z + 9.12, 1, 78 - n * 7, 2.33, metal, grayBlue)
      g.fine.box(px, y - 79 + n * 7, z + 10.33, 0.16, 39, 0.32, lit, [0.055, 0.33, 0.84])
    }
    for (let n = 0; n < 7; n++) g.fine.box(tx, y - 12 + n * 2.52, z + 10.03, 16, 0.22, 0.35, metal, black)
  }
  g.box(x, y, z, 147, 6, 15, 8, grayBlue)
  g.box(x, y - 2, z, 148, 2, 16)
  g.box(x, y - 2, z + 8.1, 141, 0.54, 0.42, lit, colors.blue)
  g.box(x, y + 6, z, 149, 0.55, 16)
  const sx = x + side * 22
  g.box(sx, y - 8, z + 8.3, 42, 12, 1)
  g.quad(
    [sx - 20, y - 7, z + 9],
    [sx + 20, y - 7, z + 9],
    [sx + 20, y + 3, z + 9],
    [sx - 20, y + 3, z + 9],
    sign + 2,
    grayBlue,
  )
  for (let i = -6; i <= 6; i++) {
    g.box(x + i * 7, y - 1.6, z, 1.35, 7.94, 15.7)
    g.light(x + i * 7, y - 2.4, z + 8.8, 10, colors.blue)
  }
}
const grayBlue = [0.085, 0.146, 0.22]

const gateSpacing = 960,
  firstGate = 294
export function nextGate(s) {
  return firstGate + Math.ceil((s - firstGate) / gateSpacing) * gateSpacing
}

export function landmarks(g, { district, road, seed }, index, start) {
  g.phase = g.fine.phase = seed % 23
  const side = index % 2 ? 1 : -1
  const s = nextGate(start)
  if (district === 1) {
    docks(g, road, start + 160, side)
    return
  }
  if (s >= start + 320) return
  const x = road.x(s),
    y = road.height(s),
    z = -s
  if (district === 2) shrine(g, x, y, z)
  if (district === 3) arc(g, x, y, z, road.y(s))
  if (district === 0) transit(g, road, s, side)
}

// Physical projector, optics and segmented service platform. Reserve a
// central air corridor along the road, clear even on a steep bend.
export function signalTower(g, { district: id, road }, index, start) {
  if (index % 2 !== 0) return
  const s = start + 109
  const side = index % 4 ? -1 : 1
  const tint = [
    [0.055, 0.79, 1],
    [0.27, 0.46, 1],
    [1, 0.09, 0.26],
    [1, 0.57, 0.082],
  ][id]
  const size = id === 1 ? 80 : 66
  const x = road.x(s) + side * (road.spacing - 9)
  const y = Math.max(id === 1 ? 31 : 54, road.height(s - 109) + 10 - size * 0.664)
  const z = -s
  const yaw = Math.atan((road.x(s - 10) - road.x(s + 10)) / 20) - side * 1.12
  const ring = (r) =>
    Array.from({ length: 16 }, (_, i) => [
      x + Math.sin((i * Math.PI) / 8) * r,
      z + Math.cos((i * Math.PI) / 8) * r,
    ])
  const alloy = [0.154, 0.187, 0.242]
  g.extrude(ring(9.4), 0, y - 18.5, 0, [0.72, 0.88, 1.26])
  g.extrude(ring(9.7), y - 23, 5, metal, alloy, metal, 1.09)
  g.extrude(ring(10.78), y - 19, 0.62, lit, tint)
  g.extrude(ring(6.6), y - 18, 13, 2, [0.81, 1.18, 1.1])
  g.extrude(ring(6.63), y - 6, 4, metal, black, metal, 1.8)
  g.extrude(ring(11.9), y - 2, 1.46, metal, alloy)
  g.extrude(ring(12.1), y - 1.11, 0.36, lit, tint)
  g.extrude(ring(8.7), y - 0.55, 0.46, lit, tint, lit)
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4
    const px = x + Math.sin(a) * 9.94,
      pz = z + Math.cos(a) * 9.94
    g.box(px, y - 0.57, pz, 1.05, 1.39, 1.2, metal, alloy)
    g.box(px, y + 0.8, pz, 0.92, 0.4, 0.92, lit, tint)
    g.light(px, y + 1.38, pz, 8, tint)
    g.box(px, y - 22, pz, 0.87, 13, 0.98, metal, alloy)
    g.box(px, y - 9, pz, 0.46, 1.48, 0.46, lit, tint)
    g.box(px, y - 66, pz, 0.46, 42, 0.49, lit, tint)
  }
  g.light(x, y + 0.27, z, 29, tint)
  return { x, y, z, yaw, id, size, tint }
}
