import { colors } from './world.js'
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
    g.extrude(ring, high - 97, 99, lit, vermilion, metal, 0.72)
    g.box(cx, 0, z, 17, high - 97, 17, 1, [1.3, 0.74, 0.5], 0.91)
    g.box(cx, high - 105, z, 16, 10, 16)
    g.box(cx, high - 98, z, 16.3, 1, 16.3, lit, gold)
    g.box(cx, high - 3, z, 12, 4, 12, metal, black, 1.22)
    g.box(cx, high - 0.6, z, 14, 0.62, 14, lit, gold)
    g.box(cx - s * 3.1, high - 95, z + 5, 0.4, 93, 0.38, lit, flame)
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
      g.light(px, py + 2, z + 2, 18, flame)
    }
  }
  g.box(x, high - 18, z, 125, 5, 4, lit, vermilion)
  g.box(x, high - 18, z + 2.1, 122, 0.35, 0.4, lit, gold)
  g.box(x, high - 13, z, 6, 14, 3, lit, vermilion)
  g.box(x, high - 14, z + 2, 8, 14, 1, metal, black)
  g.box(x, high - 13, z + 2.6, 0.9, 11, 0.5, lit, gold)
  ribbon(g, eaves(0, 5, 77), z, 9, lit, vermilion)
  ribbon(g, eaves(5, 2.8, 80), z, 14, metal, black)
  ribbon(g, eaves(4.7, 0.38, 78), z, 12.4, lit, gold)
}

function arc(g, x, y, z) {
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
  ring(46.5, 47.7, 0, 10, lit, [1, 0.86, 0.54])
  ring(55, 56.2, 0, 10, lit, gold)
  ring(43, 43.48, -1, 0.52, lit, gold)
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12
    g.light(x + Math.sin(a) * 47.6, y + Math.cos(a) * 47.6, z + 5.4, 13, gold)
  }
}

function docks(g, road, s, side) {
  const x = road.x(s),
    z = -s,
    port = x + side * 79
  g.box(port, 21, z, 46, 15, 134, 1, [0.71, 0.89, 1])
  g.box(port - side * 22, 33, z, 3, 0.75, 134, lit, colors.blue)
  const steel = [0.7, 0.19, 0.075]
  for (const i of [-32, 32]) {
    const cz = z + i
    for (const a of [-1, 1]) {
      g.box(port + a * 9, 35, cz, 3, 61, 6, metal, steel)
      g.box(port + a * 9, 36, cz, 6, 5, 7)
      g.light(port + a * 9, 42, cz + 4, 15, flame)
    }
    g.box(port - side * 15, 79, cz, 64, 5, 7, metal, steel)
    g.box(port - side * 21, 78, cz, 50, 0.72, 7.3, lit, gold)
    g.box(port - side * 36, 58, cz, 0.4, 21, 0.4)
    for (const a of [-1, 1]) {
      const start = port + side * 9,
        end = port + side * a * 45
      const curve = [
        [
          [start, 95],
          [start, 96],
        ],
        [
          [end, 82],
          [end, 83],
        ],
      ]
      if (end < start) curve.reverse()
      ribbon(g, curve, cz, 1, metal, steel)
      g.light(port + a * 9, 97, cz, 14, colors.red, true)
    }
  }
  for (let i = 0; i < 8; i++) {
    const xx = port - side * 17
    g.box(xx, 36, z + i * 13 - 50, 9, 6 + (i % 3) * 3, 11, metal, [0.41, 0.4, 0.43])
    g.light(port - side * 23, 36, z + i * 15 - 53, 14, gold)
  }
  // Cargo vessel with a bridge and a lit line along the gunwale.
  const cx = x + side * 37
  g.box(cx, 24, z, 17, 7, 67, metal, [0.4, 0.16, 0.12], 1.1)
  g.box(cx, 31, z + 23, 15, 12, 12, office, [1, 1, 1])
  g.box(cx, 43, z + 23, 16, 0.91, 12, lit, gold)
  g.box(cx, 44, z + 23, 0.62, 12, 0.62)
  g.light(cx, 56, z + 23, 10, colors.red, true)
  for (let i = 0; i < 14; i++) {
    const xx = cx + 3.6 * (i % 2 ? 1 : -1)
    g.box(
      xx,
      31,
      z + 12 - Math.floor(i / 2) * 6,
      6.52,
      4 + (i % 3) * 2,
      5.75,
      metal,
      i % 4 ? steel : [0.1, 0.35, 0.67],
    )
  }
}

function transit(g, road, s, side) {
  const x = road.x(s),
    y = road.height(s) + 46,
    z = -s
  for (const dir of [-1, 1]) {
    const tx = x + dir * 56
    g.box(tx, 0, z, 18, y + 9, 20, 0, [0.93, 1.07, 1.28], 0.75)
    g.box(tx, 0, z + 10, 1.1, y, 1, lit, colors.blue)
    g.box(tx + dir * 2, y - 22, z, 13, 22, 12, 1, grayBlue, 1.8)
    g.box(tx, y - 12, z, 14, 12, 16, metal, grayBlue, 1.6)
    g.box(tx, y - 6, z, 17, 12, 19)
    g.box(tx, y - 4, z + 10, 12, 1, 1, lit, colors.blue)
    g.light(tx, y - 4, z + 11, 21, colors.blue)
    g.box(tx, y + 8, z, 1.5, 28, 2, metal, black, 0.3)
    g.light(tx, y + 36, z, 17, colors.red, true)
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
  g.phase = seed % 23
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
  if (district === 3) arc(g, x, y, z)
  if (district === 0) transit(g, road, s, side)
}
