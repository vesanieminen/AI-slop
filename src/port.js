import { colors } from './world.js'
import {
  gunmetal,
  ice,
  amber,
  white,
  glass,
  ellipse,
  angled,
  front,
  lateral,
  label,
  aerial,
  pipes,
  walkway,
  truss,
} from './ornament.js'

const steel = [0.31, 0.384, 0.48],
  orange = [0.976, 0.179, 0.037],
  gray = [0.745, 0.741, 0.702]

// Latticed radio towers. The flare of the four feet and the alternating
// trusses are geometry, including the view from within the tower.
function lattice(g, x, h, z, w) {
  const segments = 13
  const deck = h * 0.69
  const point = (k, i) => {
    const u = k / segments
    const r = w * (0.12 + 0.378 * (1 - u) ** 2)
    return [
      x + r * (i % 4 === 0 || i % 4 === 3 ? -1 : 1),
      23 + u * (deck - 23),
      z + r * (i % 4 < 2 ? 1 : -1),
    ]
  }
  for (let k = 0; k < segments; k++)
    for (let i = 0; i < 4; i++) {
      const a = point(k, i),
        b = point(k, i + 1),
        c = point(k + 1, i),
        d = point(k + 1, i + 1)
      const warm = k < 8 || k % 2 === 0
      truss(g, a, c, 2 - k * 0.064, warm ? orange : white, 5)
      truss(g, a, b, 0.89, warm ? orange : gray)
      truss(g, a, d, 0.61, warm ? orange : gray, 5)
      truss(g, b, c, 0.61, warm ? orange : gray)
      if (k % 3 === 0) g.light(...a, 12, colors.red, true)
    }
  for (const v of [0.43, 0.69, 0.79]) {
    const y = h * v,
      span = w * (v < 0.5 ? 0.71 : 0.48)
    g.box(x, y, z, span, 5, span, 26, white)
    g.box(x, y - 0.8, z, span + 1, 1.3, span + 1, 5, amber)
    g.box(x, y + 5, z, span + 1, 1.3, span + 1, 5, amber)
  }
  g.box(x, deck, z, 5, h * 0.31, 5, 4, gray, 0.13)
  for (let i = 0; i < 6; i++)
    g.box(x, deck + i * h * 0.047, z, 5.3 - i * 0.71, h * 0.025, 5.3 - i * 0.71, 5, orange, 0.93)
  g.light(x, h, z, 27, colors.red, true)
}

function terminal(g, site) {
  const { x, s, h, w, d } = site,
    z = -s
  const mid = h - 39
  const mech = [0.81, 1.16, 1.37]
  g.extrude(ellipse(x, z, 0.51 * w, 0.51 * d, 24), 23, mid - 23, 2, mech, 7, 0.6)
  // Lens-shaped landing decks on a nest of sweeping arch piers.
  for (let i = 0; i < 10; i++) {
    const a = i * Math.PI * 0.2
    const path = (t, off) => [
      x + Math.cos(a) * w * (0.174 + 0.25 * (t - 0.38) ** 2 + off),
      29 + (mid - 29) * t,
      z + Math.sin(a) * d * (0.184 + 0.25 * (t - 0.38) ** 2 + off),
    ]
    for (let j = 0; j < 12; j++) {
      truss(g, path(j / 12, 0), path((j + 1) / 12, 0), 7.4, steel)
      truss(g, path(j / 12, 0.029), path((j + 1) / 12, 0.029), 0.58, ice, 5)
    }
  }
  const stack = [
    [0, 0.51, 8, 28, mech, 1.61],
    [8, 0.83, 3, 5, ice, 1.16],
    [11, 0.963, 5, 4, steel, 1.066],
    [16, 1.018, 14, 26, glass, 0.92],
    [30, 0.934, 2, 5, ice, 0.99],
    [32, 0.922, 7, 28, mech, 0.56],
  ]
  for (const [dy, k, len, mat, c, taper] of stack)
    g.extrude(ellipse(x, z, w * k, d * k, 36), mid + dy, len, mat, c, 7, taper)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    const X = x + Math.sin(a) * w * 0.51,
      Z = z + Math.cos(a) * d * 0.51
    g.light(X, mid + 16, Z, 19, i % 3 ? ice : colors.red, i % 3 === 0)
  }
  if (!g.coarse)
    for (let k = 0; k < 3; k++) {
      const yy = h + 2 + k * 9,
        px = x + k * 5,
        pz = z + k * d * 0.21
      const strip = ellipse(px, pz, w * (0.655 - k * 0.168), d * 0.69, 24)
      g.fine.extrude(strip, yy, 1.1, 4, steel, 7, 0.76)
      g.fine.extrude(strip, yy - 0.56, 0.61, 5, ice)
      for (const dir of [-1, 1]) g.fine.box(px + dir * 11, h - 1, pz, 1.47, yy - h + 1, 6.7, 4, steel)
    }
}

function quay(g, site) {
  const { x, h, s, w, d, side, sign } = site,
    z = -s
  const face = z + d / 2,
    edge = x - (side * w) / 2
  g.extrude(angled(x, z, w + 12, d + 13, 0.14), 15, 26, 28, glass)
  g.box(x, 28, z, w, h - 43, d, 28, [1.34, 1.44, 1.58])
  g.box(x, h - 16, z, w * 0.82, 13, d * 0.85, 1, glass)
  g.box(x, h - 3, z, w * 0.87, 3, d * 0.88, 4, steel)
  const y = h - 51
  for (const dir of [-1, 1]) {
    const px = x + dir * (w * 0.5 - 2),
      pz = z + dir * (d * 0.5 - 3.1)
    g.box(px, 33, face, 4.4, h - 42, 3.8, 4, gunmetal)
    g.box(edge, 36, pz, 2.4, h - 44, 3.7, 4, gunmetal)
    g.box(px, h - 39, face + 2.01, 0.54, 21, 0.14, 5, ice)
    g.light(px, h - 9, face, 24, colors.red, true)
    aerial(g, px - dir * 7, h, z, 23 + dir * 12)
    for (let i = 0; i < 5; i++) {
      g.box(edge - side * 1.12, 45 + i * 18, pz, 0.47, 0.74, 4.04, 5, amber)
      g.light(edge - side * 1.44, 45 + i * 18, pz, 11, amber)
    }
  }
  const displayY = Math.max(42, h - 109)
  label(g, x, displayY, face + 1, Math.min(w - 14, 45), 53, sign)
  label(g, edge - side * 4, displayY, z, Math.min(39, d - 20), 48, sign, side)
  front(g, x, y, face + 0.19, 35.6, 10, 26)
  lateral(g, edge - side * 0.22, y, z, 44.5, 10, side, 26)
  const cx = edge - side * 6
  // Cantilevered harbour master's observation booth.
  g.extrude(ellipse(cx, z, 22, 34, 10), y + 9, 9, 4, gunmetal, 7, 1.46)
  g.extrude(ellipse(cx, z, 32, 49, 10), y + 18, 1.5, 5, ice)
  g.extrude(ellipse(cx, z, 32, 49, 10), y + 19.5, 10, 26, white, 7, 1.17)
  g.extrude(ellipse(cx, z, 38, 58, 10), y + 29.5, 3.7, 28, white)
  aerial(g, cx - side * 12, y + 33, z, 21, 0.78)
  g.beam(cx - side * 11, y + 33.4, z + 10, side, ice)
  if (g.coarse) return
  pipes(g.fine, edge, 31, z - d * 0.43, side, h - 40, 3, 1.32)
  for (const i of [0, 1, 2]) walkway(g.fine, edge, displayY - 1 - i * 16, z, side, d - 0.52)
  for (let j = 0; j < 8; j++) {
    const a = (j * Math.PI) / 4,
      b = a + Math.PI * 0.25
    g.fine.box(x + 13 * Math.cos(a), h, z + 20 * Math.sin(a), 4, 7, 8, 4, gunmetal)
    truss(
      g.fine,
      [edge - side * 2, 43, z + 25 * Math.sin(a)],
      [edge - side * 2, 53, z + 25 * Math.sin(b)],
      0.21,
    )
  }
  g.fine.vents.push([x, h + 7, z + 20, s * 0.1, ice])
}
export function port(g, site) {
  if (site.kind === 'lattice') lattice(g, site.x, site.h, -site.s, site.w)
  else if (site.kind === 'terminal') terminal(g, site)
  else quay(g, site)
}
