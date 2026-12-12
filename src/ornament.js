import { colors } from './world.js'
export const gunmetal = [0.113, 0.138, 0.187],
  bronze = [0.65, 0.445, 0.218],
  black = [0.041, 0.039, 0.065]
export const gold = [1, 0.528, 0.152],
  ice = [0.33, 0.79, 0.997],
  amber = [1, 0.251, 0.051],
  neon = [1, 0.019, 0.287]
export const white = [1, 1, 1]
export const glass = [0.73, 0.9, 1.27]

export function ellipse(x, z, w, d, n = 16, rotation = 0) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i * Math.PI * 2) / n + rotation
    return [x + w * 0.5 * Math.sin(a), z + d * 0.5 * Math.cos(a)]
  })
}
export function angled(x, z, w, d, f = 0.15) {
  const a = w * 0.5,
    b = d * 0.5,
    o = Math.min(a, b) * f
  return [
    [x - a + o, z + b],
    [x + a - o, z + b],
    [x + a, z + b - o],
    [x + a, z - b + o],
    [x + a - o, z - b],
    [x - a + o, z - b],
    [x - a, z - b + o],
    [x - a, z + b - o],
  ]
}

// Rectangular frames visible on the front and along the inside of a bend.
export function front(g, x, y, z, w, h, mat, color = white) {
  g.quad(
    [x - w * 0.5, y, z],
    [x + w * 0.5, y, z],
    [x + w * 0.5, y + h, z],
    [x - w * 0.5, y + h, z],
    mat,
    color,
    mat >= 31 ? 1 : w,
    mat >= 31 ? 1 : h,
  )
}
export function lateral(g, x, y, z, w, h, side, mat, color = white) {
  const a = w * 0.5 * side
  g.quad(
    [x, y, z - a],
    [x, y, z + a],
    [x, y + h, z + a],
    [x, y + h, z - a],
    mat,
    color,
    mat >= 31 ? 1 : w,
    mat >= 31 ? 1 : h,
  )
}

export function accent(g, x, y, z, w, d, color, size = 0.29) {
  g.box(x, y, z, w, size, d, 5, color)
  for (const dir of [-1, 1]) g.light(x + dir * w * 0.47, y + 0.13, z + d * 0.52, 8, color)
}

export function label(g, x, y, z, w, h, id, side = 0) {
  if (!side) g.box(x, y - 0.47, z - 0.67, w + 1.23, h + 0.94, 1.3, 4, black)
  else g.box(x + side * 0.67, y - 0.47, z, 1.3, h + 0.94, w + 1.23, 4, black)
  if (!side) front(g, x, y, z + 0.22, w, h, 31 + id)
  else lateral(g, x - 0.22 * side, y, z, w, h, side, 31 + id)
  if (id >= 8) return
  const c = [neon, neon, ice, ice, neon, amber, [0.57, 0.14, 1], gold][id]
  for (let j = 0; j < 4; j++)
    g.light(x - side * 0.23, y + ((j + 0.54) * h) / 4, z + (side ? 0 : 0.25), Math.min(w * 0.62, 10), c)
}

export function aerial(g, x, y, z, h, w = 1.2) {
  g.box(x, y, z, w * 1.95, h * 0.33, w * 1.95, 4, gunmetal, 0.61)
  g.box(x, y + h * 0.32, z, w, h * 0.68, w, 4, gunmetal, 0.27)
  g.box(x, y + h, z, 0.66, 1.39, 0.66, 5, colors.red)
  g.light(x, y + h + 1.5, z, 16, colors.red, true)
  if (!g.fine) return
  for (let j = 0; j < 4; j++) {
    const k = y + h * (0.4 + j * 0.071)
    g.fine.box(x, k, z, w * 3.1, 0.19, w * 1.41, 4, gunmetal)
    g.fine.box(x + w * 1.51, k, z, 0.34, 1.6, 0.33, 4, white)
  }
}

// Tapered vertical service pipes, welds and collars.
export function pipes(g, x, y, z, side, h, n = 3, r = 1.08) {
  const pipe = [0.29, 0.34, 0.41],
    ring = [0.48, 0.46, 0.39]
  for (let i = 0; i < n; i++) {
    const d = (1 - i * 0.117) * r,
      px = x - side * 0.55,
      pz = z + 2.63 * r * i
    const outline = ellipse(px, pz, 2 * d, 2 * d, 10)
    g.extrude(outline, y, h, 4, pipe)
    const steps = Math.ceil(h / 9)
    for (let j = 1; j <= steps; j++) {
      const at = y + (j * h) / steps
      g.extrude(ellipse(px, pz, 2.4 * d, 2.4 * d, 10), at, 0.34, 4, ring)
      if (j % 4 === 0) g.box(px + side * 0.3, at, pz, 3.54, 0.46, 0.67, 4, pipe)
    }
  }
}

export function walkway(g, x, y, z, side, d) {
  const out = x - side * 2.7
  g.box(x - side * 0.98, y, z, 3.7, 0.44, d, 4, gunmetal)
  for (const off of [0.88, 1.61]) g.box(out, y + off, z, 0.08, 0.096, d, 4, bronze)
  const divisions = Math.ceil(d / 4.5)
  for (let i = 0; i <= divisions; i++) {
    const pz = z + d * (i / divisions - 0.5)
    g.box(out, y, pz, 0.106, 1.67, 0.106, 4, bronze)
    if (i % 2 === 0) g.box(x - side * 0.47, y - 1, pz, 2.2, 1.13, 0.37, 4, gunmetal, 1.79)
  }
  g.box(out - side * 0.23, y + 0.14, z, 0.24, 0.14, d - 0.38, 5, gold)
}

// A tapered beam with a square cross section oriented along an arbitrary
// vector. Generate the prism faces in the same pass as the rest of the block.
export function truss(g, a, b, width, color = gunmetal, mat = 4, taper = 1) {
  const dx = b[0] - a[0],
    dy = b[1] - a[1],
    dz = b[2] - a[2]
  const l = Math.hypot(dx, dy, dz)
  if (l < 0.0001) return
  const p = Math.hypot(dx, dz)
  const u = p > 1e-7 ? [dz / p, 0, -dx / p] : [1, 0, 0]
  const v = [(dy * u[2]) / l, (dz * u[0] - dx * u[2]) / l, (-dy * u[0]) / l]
  const ring = (point, r) =>
    [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ].map(([i, j]) => point.map((x, k) => x + r * (i * u[k] + j * v[k])))
  const A = ring(a, width * 0.5),
    B = ring(b, width * taper * 0.5)
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4
    g.quad(A[i], A[j], B[j], B[i], mat, color, width, l)
  }
  g.quad(B[0], B[1], B[2], B[3], mat, color, width, width)
}
