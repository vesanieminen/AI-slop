import { random } from './world.js'
import {
  gunmetal,
  bronze,
  gold,
  ice,
  amber,
  white,
  ellipse,
  angled,
  front,
  label,
  aerial,
  truss,
} from './ornament.js'
import { tree, vines } from './botany.js'

const lacquer = [0.817, 0.126, 0.041],
  vermilion = [1, 0.187, 0.041],
  paper = [1, 0.476, 0.201],
  trim = [0.194, 0.126, 0.12],
  gilded = [1.36, 1.22, 1.05]
export function garden(g, site) {
  const { x, s, h, w, d, kind } = site,
    z = -s
  const r = random(s + 10412)
  const ring = (k) => ellipse(x, z, w * k, d * k, 20, Math.PI * 0.05)
  const shell = kind === 'dome'
  const base = h - (shell ? 19 : 44)
  g.extrude(ring(0.95), 0, base, 30, gilded)
  // Rounded ribs climb the shaft and roll into the roof in a continuous
  // quarter-circle, with a sealed dark slot between brass fins.
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8
    const X = Math.cos(a) * w * 0.471,
      Z = Math.sin(a) * d * 0.471
    const px = X + x,
      pz = Z + z
    g.box(px, 0, pz, 3.8, base, 3.8, 4, bronze)
    if (i % 2 === 0)
      g.box(px + X * 0.063, 0, pz + Z * 0.063, 0.55, base - 0.18, 0.54, 5, i % 4 ? gold : ice)
    for (let j = 0; j < 6; j++) {
      const pole = (u) => [
        px - 0.18 * X * (1 - Math.cos(u)),
        base + Math.sin(u) * 9,
        pz - 0.18 * Z * (1 - Math.cos(u)),
      ]
      truss(g, pole(j * 0.262), pole((j + 1) * 0.262), 3.7, bronze)
    }
  }
  const levels = shell ? [base - 0.2] : [base * 0.43, base * 0.731, base - 1]
  for (const y of levels) {
    g.extrude(ring(0.974), y - 6, 5, 4, bronze, 7, 1.19)
    g.extrude(ring(1.165), y - 0.97, 0.86, 5, gold)
    g.extrude(ring(1.171), y, 1.81, 30, gilded)
    g.extrude(ring(0.977), y + 1.81, 10, 26, white)
    if (y !== base - 1) g.extrude(ring(0.984), y + 11.81, 0.69, 4, bronze)
    if (g.coarse) continue
    const count = 10
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count
      const X = Math.sin(a) * w,
        Z = Math.cos(a) * d
      const pos = [x + X * 0.539, y + 1.69, z + Z * 0.539]
      tree(g.fine, ...pos, 6 + r() * 7.8, r, Math.floor(s) % 2 === 1 && i % 4 === 0)
      if (r() > 0.25) vines(g.fine, x + X * 0.59, y + 2, z + Z * 0.59, -a, r() * 19 + 4, r)
      if (i % 2 === 0) g.light(pos[0], y + 3.4, pos[2], 11, gold)
    }
  }
  if (shell) {
    let last = 0.819
    const scale = (a) => Math.cos(a) * 0.808
    for (let i = 0; i < 9; i++) {
      const k = scale((i + 1) * 0.173)
      const py = base + 6 + 13 * Math.sin(i * 0.173),
        height = base + 6 + 13 * Math.sin((i + 1) * 0.173) - py
      g.extrude(ring(last), py, height, 4, i === 4 ? gilded : bronze, 7, k / last)
      last = k
    }
    aerial(g, x, h, z, 17)
  } else {
    g.extrude(ring(0.72), base + 6, 30, 30, gilded, 7, 0.87)
    g.extrude(ring(0.63), h - 8, 7, 26, white)
    g.extrude(ring(0.66), h - 1, 2, 4, bronze)
    for (let i = 0; i < 6; i++)
      aerial(g, x + Math.sin(i * 1.047) * w * 0.22, h, z + Math.cos(i * 1.047) * d * 0.22, 14 + (i % 3) * 7)
  }
}

// Each corner is higher than the middle of its pitch. Trace the underside,
// gold drip moulding and charcoal ceramic roof on the same curved grid.
function roof(g, x, y, z, width) {
  const sections = 12
  for (let side = 0; side < 4; side++) {
    const a = side * Math.PI * 0.5,
      cs = Math.cos(a),
      sn = Math.sin(a)
    const point = (u, t, dy = 0) => {
      const half = 0.5 * width * (1 - 0.64 * t)
      return [
        x + half * (u * cs + sn),
        y + 1.61 * u ** 4 * (1 - t) + 4.73 * t * t + dy,
        z + half * (cs - u * sn),
      ]
    }
    for (let i = 0; i < sections; i++) {
      const u = (i / sections) * 2 - 1,
        v = ((i + 1) / sections) * 2 - 1
      g.quad(point(u, 0, -0.74), point(v, 0, -0.74), point(v, 0), point(u, 0), 4, bronze, 2, 0.8)
      g.quad(
        point(u, 0, -0.91),
        point(v, 0, -0.91),
        point(v, 0, -0.74),
        point(u, 0, -0.74),
        5,
        gold,
        2,
        0.15,
      )
      for (let j = 0; j < 4; j++) {
        const t = j / 4,
          f = (j + 1) / 4
        g.quad(point(u, t), point(v, t), point(v, f), point(u, f), 4, gunmetal, 2, 1.3)
        g.quad(
          point(u, f, -0.79),
          point(v, f, -0.79),
          point(v, t, -0.79),
          point(u, t, -0.79),
          4,
          trim,
          2,
          1.3,
        )
        if (!g.coarse && i % 2 === 0)
          truss(
            g.fine,
            point(u, t, 0.04),
            point(u, f, 0.04),
            i === 0 ? 0.37 : 0.16,
            i === 0 ? bronze : gunmetal,
          )
      }
    }
    const [px, py, pz] = point(-1, 0)
    g.box(px, py - 2.37, pz, 0.49, 2.1, 0.49, 4, bronze)
    g.box(px, py - 2.91, pz, 0.83, 0.97, 0.81, 5, amber)
    g.light(px, py - 2, pz, 12, amber)
  }
}

function sanctuary(g, x, y, z, w, levels) {
  for (let floor = 0; floor < levels; floor++) {
    const base = y + floor * 12.64
    const size = w * (1 - 0.087 * floor),
      r = size * 0.289
    g.box(x, base, z, 2 * r, 12.76, 2 * r, 29, [1.52, 1.02, 0.81])
    front(g, x, base + 1.6, z + r + 0.22, r * 1.93, 5, 26)
    g.box(x, base, z, size * 0.72, 1.08, size * 0.72, 4, lacquer)
    g.box(x, base + 1.06, z, size * 0.716, 0.25, size * 0.716, 5, paper)
    for (const dir of [-1, 1]) {
      g.box(x, base + 6.6, z + r * dir, r * 2.39, 1.82, 0.91, 4, lacquer)
      g.box(x + dir * r, base + 6.6, z, 1.03, 1.82, r * 2.39, 4, lacquer)
      g.box(x, base + 2.7, z + 1.22 * r * dir, r * 2.42, 0.27, 0.25, 4, bronze)
      for (let i = -3; i <= 3; i++) {
        const off = i * r * 0.336
        g.box(x + off, base + 1, z + r * dir, 1, 7, 0.83, 4, lacquer)
        g.box(x + r * dir, base + 1, z + off, 0.83, 7, 1, 4, lacquer)
        g.box(x + r * dir, base + 2, z + off + 0.5, 1.06, 3.7, 0.64, 5, vermilion)
        if (!g.coarse) g.fine.box(x + off, base, z + 1.218 * r * dir, 0.26, 2.94, 0.27, 4, lacquer)
      }
    }
    roof(g, x, base + 9.1, z, size)
  }
  const top = y + levels * 12.64
  g.box(x, top, z, 4.7, 3, 4.7, 4, bronze, 0.33)
  g.box(x, top + 3, z, 1, 18, 1, 4, bronze, 0.38)
  for (let i = 0; i < 9; i++)
    g.extrude(ellipse(x, z, 3.44 - i * 0.24, 3.44 - i * 0.24, 12), top + 2.9 + i * 1.27, 0.46, 4, bronze)
  g.light(x, top + 21, z, 16, amber, true)
}

export function temple(g, site) {
  const { x, h, s, w, d, kind, sign, side } = site,
    z = -s
  const levels = kind === 'annex' ? 1 : 5
  const high = h - levels * 12.64 - 21
  const r = random(s * 57)
  const plinth = angled(x, z, w, d, 0.18)
  g.extrude(plinth, 0, high, 1, [0.87, 0.77, 1.23])
  g.extrude(angled(x, z, w + 1, d + 1, 0.18), high - 7, 7, 29, white)
  g.extrude(angled(x, z, w + 3, d + 3, 0.18), high - 1.6, 1.6, 4, trim)
  for (let j = 0; j < 3; j++) {
    const y = high - 29 - j * 47
    if (y < 8) break
    g.extrude(angled(x, z, w + 0.32, d + 0.32, 0.18), y, 10, 26, white)
    g.extrude(angled(x, z, w + 1, d + 1, 0.18), y - 0.7, 0.66, 5, j % 2 ? amber : [0.71, 0.14, 0.278])
  }
  for (const i of [-1, 1]) {
    g.box(x + i * 0.371 * w, 0, z + d * 0.5, 3.3, high, 3, 4, trim)
    aerial(g, x + i * 0.37 * w, high, z - d * 0.31, 23)
  }
  label(g, x - side * 0.21 * w, high - 68, z + d * 0.5 + 2, levels === 1 ? 10 : 21, 57, sign)
  label(g, x - side * (w * 0.5 + 2), high - 62, z, 19, 51, sign, side)
  sanctuary(g, x, high, z, w * 0.67, levels)
  if (!g.coarse)
    for (let i = 0; i < 14; i++) {
      const a = (i * Math.PI) / 7,
        px = x + Math.sin(a) * w * 0.416,
        pz = z + Math.cos(a) * d * 0.423
      tree(g.fine, px, high, pz, 8 + r() * 13, r, i % 4 !== 0)
      g.light(px, high + 1, pz, 14, amber)
    }
}
