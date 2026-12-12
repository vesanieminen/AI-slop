import * as T from 'three'
import { random, colors } from './world.js'
import { fittings, mounting } from './fittings.js'
import { architecture, districtTower } from './architecture.js'
import { approach, survey } from './plan.js'
import { landmarks, signalTower } from './landmarks.js'

// All static structures in a block are packed into a single geometry. UVs are
// in world metres except for signs. Material numbers select a shader surface.
export const length = 320
const accents = [
  [0.05, 0.65, 0.98],
  [1, 0.035, 0.28],
  [0.1, 0.42, 0.98],
  [1, 0.36, 0.076],
  [0.72, 0.92, 1],
  [1, 0.065, 0.09],
]
// Dominant spill colours for the two billboard atlases. Positions and
// intensity are stored with the streamed geometry, shared by all cameras.
const adTints = [
  [0.16, 0.83, 1],
  [0.14, 0.91, 1],
  [1, 0.09, 0.19],
  [1, 0.29, 0.042],
  [0.1, 0.38, 1],
  [1, 0.045, 0.36],
  [1, 0.58, 0.21],
  [0.024, 1, 0.76],
  [1, 0.029, 0.31],
  [0.05, 0.82, 1],
  [1, 0.048, 0.009],
  [0.088, 0.21, 1],
  [1, 0.32, 0.021],
  [1, 0.028, 0.38],
  [0.13, 1, 0.092],
  [1, 0.24, 0.046],
]
const gray = [0.09, 0.12, 0.17]
const asphalt = [0.04, 0.054, 0.083]
const surface = { trim: 4, lamp: 5, road: 6, roof: 7, transit: 8, water: 9, advert: 10, poster: 18 }
const TAU = Math.PI * 2

export function avenue(seed, district) {
  const rand = random(seed * 493 + district * 23)
  const phi = rand() * TAU
  const p = rand() * TAU
  const spacing = district === 1 ? 98 : district === 3 ? 72 : 56
  const x = approach(district, 1, (s) => 91 * Math.sin(s * 0.0036 + phi) + 33 * Math.sin(s * 0.0057 + p))
  const y = (s) => 85 + 19 * Math.sin(s * 0.0034 + p)
  const lift = (s) => 0.5 + 0.5 * Math.sin(s * 0.00183 - 0.17 + 0.4 * Math.sin(s * 0.002 + p))
  const height = approach(district, 2, (s) =>
    district === 1
      ? 64 + 141 * lift(s) ** 1.33 + 12 * Math.sin(s * 0.0023) ** 2
      : y(s) + 47 + lift(s) * 147 + (district === 3 ? 55 : 0) + 13 * Math.sin(s * 0.0047 + p),
  )
  const road = { x, y, height, spacing, phi }
  road.plan = survey(road, district)
  return road
}

// Every face has four independent vertices. Fill the typed index buffer
// once, without an expandable six-element JS array entry per face.
function faces(vertices, selected) {
  const n = selected ? selected.length : vertices / 4
  const indices = vertices < 65536 ? new Uint16Array(6 * n) : new Uint32Array(6 * n)
  for (let i = 0; i < n; i++) {
    const v = selected ? selected[i] : 4 * i
    const j = i * 6
    indices[j] = indices[j + 5] = v
    indices[j + 1] = v + 1
    indices[j + 2] = indices[j + 3] = v + 2
    indices[j + 4] = v + 3
  }
  return new T.BufferAttribute(indices, 1)
}

// The GPU only ever receives positions relative to a section's centre.
// Three combines the section translation and the camera in double precision
// before uploading modelViewMatrix, even hundreds of kilometres into a flight.
class Builder {
  constructor(index, coarse = false) {
    this.originZ = -(index + 0.5) * length
    this.coarse = coarse
    this.bounds = new T.Box3()
    this.data = new Float32Array(coarse ? 65536 : 131072)
  }
  count = 0
  vertex(p, u, v, mat, tint) {
    const dest = this.data,
      i = this.count
    const z = p[2] - this.originZ
    const { min, max } = this.bounds
    min.x = Math.min(min.x, p[0])
    min.y = Math.min(min.y, p[1])
    min.z = Math.min(min.z, z)
    max.x = Math.max(max.x, p[0])
    max.y = Math.max(max.y, p[1])
    max.z = Math.max(max.z, z)
    dest[i] = p[0]
    dest[i + 1] = p[1]
    dest[i + 2] = z
    dest[i + 3] = u
    dest[i + 4] = v
    dest[i + 5] = mat
    dest[i + 6] = tint[0]
    dest[i + 7] = tint[1]
    dest[i + 8] = tint[2]
    dest[i + 9] = this.phase
    this.count += 10
  }
  reflected = []
  emitters = []
  vents = []
  lamps = []
  tracks = []
  beams = []
  quad(a, b, c, d, mat, tint, w = 1, h = 1, u = 0, v = 0) {
    const keep =
      mat >= 8 ||
      mat === 6 ||
      (mat === 5 && w * h > 6) ||
      (mat < 5 && w * h > 125) ||
      (mat === 7 && Math.abs(c[0] - a[0]) + Math.abs(c[2] - a[2]) > 16) ||
      this.landmark
    if (this.coarse && !keep) return
    if (this.count + 40 > this.data.length) {
      const larger = new Float32Array(this.data.length * 2)
      larger.set(this.data)
      this.data = larger
    }
    const off = this.count / 10
    if (!this.coarse && mat >= 10 && mat < 26) {
      if (this.fine) mounting(this.fine, a, b, c, this.phase, adTints[mat - 10])
      this.emitters.push({
        point: new T.Vector3((a[0] + c[0]) * 0.5, (a[1] + c[1]) * 0.5, (a[2] + c[2]) * 0.5),
        tint: adTints[mat - 10],
        radius: Math.abs(c[1] - a[1]) * 0.66 + 5,
      })
    }
    this.vertex(a, u, v, mat, tint)
    this.vertex(b, u + w, v, mat, tint)
    this.vertex(c, u + w, v + h, mat, tint)
    this.vertex(d, u, v + h, mat, tint)
    if (keep && !this.coarse) this.reflected.push(off)
  }
  light(x, y, z, diameter, c, blink = false) {
    if (this.coarse) return
    this.lamps.push([new T.Vector3(x, y, z), diameter, c, blink, this.phase])
  }
  beam(x, y, z, side, tint) {
    if (this.coarse) return
    this.box(x, y, z, 2.77, 1.63, 2.78)
    this.box(x, y + 1.6, z, 1.44, 0.21, 1.48, 5, tint)
    this.light(x, y + 2, z, 12, tint)
    this.beams.push({ point: new T.Vector3(x, y + 1.74, z), tint, side, phase: this.phase })
  }
  // Polygon loops run from the near left corner, counterclockwise from above.
  extrude(ring, base, height, wall, color, cap = surface.roof, topScale = 1) {
    const len = ring.length
    const cx = (ring[0][0] + ring[len / 2][0]) / 2
    const cz = (ring[0][1] + ring[len / 2][1]) / 2
    const bottom = ring.map(([x, z]) => [x, base, z])
    const top = ring.map(([x, z]) => [cx + (x - cx) * topScale, base + height, cz + (z - cz) * topScale])
    for (let i = 0; i < len; i++) {
      const j = (i + 1) % len
      const w = Math.hypot(bottom[i][0] - bottom[j][0], bottom[i][2] - bottom[j][2])
      this.quad(bottom[i], bottom[j], top[j], top[i], wall, color, w, height)
    }
    for (let i = 1; i < len - 1; i += 2) {
      this.quad(top[0], top[i], top[i + 1], top[i + 2], cap, cap === surface.roof ? gray : color)
      if (base > 12) this.quad(bottom[0], bottom[i + 2], bottom[i + 1], bottom[i], surface.trim, gray)
    }
  }
  box(x, base, z, w, h, d, m = surface.trim, c = gray, topScale = 1) {
    const r = w / 2,
      l = d / 2
    this.extrude(
      [
        [x - r, z + l],
        [x + r, z + l],
        [x + r, z - l],
        [x - r, z - l],
      ],
      base,
      h,
      m,
      c,
      m === surface.lamp ? m : surface.roof,
      topScale,
    )
  }
  build(material) {
    const geo = new T.BufferGeometry()
    const vertices = new T.InterleavedBuffer(this.data.slice(0, this.count), 10)
    for (const [name, size, offset] of [
      ['position', 3, 0],
      ['uv', 2, 3],
      ['kind', 1, 5],
      ['tint', 3, 6],
      ['phase', 1, 9],
    ]) {
      geo.setAttribute(name, new T.InterleavedBufferAttribute(vertices, size, offset))
    }
    // Each face owns four vertices. One fixed normal per quad keeps its
    // reflections and panel mapping stable, including across the diagonal.
    const normals = new Int16Array(vertices.count * 3)
    const { array, stride } = vertices
    const a = new T.Vector3(),
      b = new T.Vector3(),
      temp = new T.Vector3()
    for (let i = 0; i < vertices.count; i += 4) {
      a.fromArray(array, (i + 2) * stride).sub(temp.fromArray(array, i * stride))
      b.fromArray(array, (i + 3) * stride).sub(temp.fromArray(array, (i + 1) * stride))
      // Pack once per face, then copy to each of its four corners.
      a.cross(b).normalize().multiplyScalar(32767).round()
      for (let j = i; j < i + 4; j++) a.toArray(normals, j * 3)
    }
    geo.setAttribute('normal', new T.BufferAttribute(normals, 3, true))
    geo.setIndex(faces(vertices.count))
    geo.boundingBox = this.bounds
    geo.boundingSphere = this.bounds.getBoundingSphere(new T.Sphere())
    const mesh = new T.Mesh(geo, material)
    mesh.position.z = this.originZ
    return mesh
  }
}

function tower(g, r, ctx, col, side, s, i) {
  const { road, district } = ctx
  const x = road.x(s) + side * (road.spacing + col * 80 + 34 + r() * 12)
  const z = -s
  const near = col < 3
  const w = 34 + r() * 33,
    d = 38 + r() * 29
  const h = Math.min(
    (46 + Math.pow(r(), 1.42) * 336) * (1 + 0.3 * Math.sin(0.002 * s + road.phi + col)),
    road.plan.ceiling(x, s),
  )
  const mat = Math.floor(r() * 4)
  const accent = accents[Math.floor(r() * accents.length)]
  const glazing = [0.5 + r() * 0.65, 0.6 + r() * 0.6, 0.68 + r() * 0.72]
  const shape = r()
  const corners = shape < 0.4 ? 0 : Math.min(w, d) * (0.07 + r() * 0.23)
  const radius = w * 0.5,
    depth = d * 0.5
  g.phase = r() * 100
  const ring = (scale = 1) => {
    const a = radius * scale,
      b = depth * scale,
      c = corners * scale
    if (shape > 0.91 && col < 5) {
      return Array.from({ length: 12 }, (_, k) => {
        const angle = ((k - 0.5) * Math.PI) / 6
        return [x + a * Math.sin(angle), z + b * Math.cos(angle)]
      })
    }
    if (!corners)
      return [
        [x - a, z + b],
        [x + a, z + b],
        [x + a, z - b],
        [x - a, z - b],
      ]
    return [
      [x - a + c, z + b],
      [x + a - c, z + b],
      [x + a, z + b - c],
      [x + a, z - b + c],
      [x + a - c, z - b],
      [x - a + c, z - b],
      [x - a, z - b + c],
      [x - a, z + b - c],
    ]
  }
  // Protect the projection volume including the whale's flukes, which
  // sweep outward on the downstroke.
  if (col === 0) {
    const booth = Math.round((s - 109) / 640)
    if (side === (booth % 2 ? -1 : 1) && Math.abs(s - 109 - booth * 640) < (district === 1 ? 101 : 79))
      return
  }
  if (road.plan.covers(x, s, w, d)) return
  const alternate = s > 2080 && col < 3 && Math.abs(i * 17 + col * 13 + side + ctx.seed) % 4 === 1
  if (alternate) {
    g.fine.phase = g.phase
    if (districtTower(g, road, district, { x, h, s, w, d, side }, ctx.seed + i + col)) return
  }
  const main = ring()
  g.extrude(main, 0, h, mat, glazing)
  if (col > 5) {
    if (h > 205 && r() < 0.65) {
      g.extrude(ring(0.55), h, 62, mat, glazing, surface.roof, 0.25)
      g.light(x, h + 64, z, 22, colors.red, true)
    }
    return
  }
  // Cornice, setbacks and a mix of planted technical equipment and aerials.
  g.extrude(ring(1.027), h - 4.1, 4.2, surface.trim, gray)
  if (r() < 0.59) g.extrude(ring(1.032), h - 4.5, 0.75, surface.lamp, accent, surface.trim)
  let roof = h
  if (r() < 0.55 && h + 20 < road.plan.ceiling(x, s)) {
    const set = 8 + r() * 55
    g.extrude(ring(0.73), roof, set, mat, glazing, surface.roof, shape < 0.13 ? 0.72 : 1)
    roof += set
    g.extrude(ring(0.72), roof, 3, surface.trim, gray)
    roof += 3
  }
  if (h > 268 && shape > 0.46 && h + 103 < road.plan.ceiling(x, s)) {
    // Crown of staggered fluted spires.
    for (let k = 0; k < 3; k++) {
      const spire = 12 + radius * (0.54 + k * 0.48)
      g.extrude(ring(0.63 - k * 0.17), roof, spire, mat, glazing, surface.roof, 0.74)
      roof += spire
      g.extrude(ring(0.47 - k * 0.12), roof, 1.1, surface.lamp, accent, surface.trim)
    }
  }
  if (r() < 0.45 || h > 310) {
    const mast = 11 + r() * 46
    g.box(x, roof, z, 6, 9, 7)
    g.box(x, roof + 8, z, 1.8, mast, 1.8, surface.trim, gray, 0.22)
    g.box(x, roof + mast + 7, z, 0.81, 2, 0.81, surface.lamp, colors.red)
    g.light(x, roof + mast + 9, z, 31, colors.red, true)
    if (near) {
      g.box(x, roof + 9, z, 3, mast * 0.24, 3)
      g.box(x, roof + mast * 0.5, z, 4, 1, 4)
      g.box(x + 3, roof, z + 5, 0.67, mast * 0.9, 0.67)
    }
  }
  if (r() < 0.57) {
    const y = h - 0.3
    for (const sign of [-1, 1]) {
      const bx = x + sign * (radius - corners) * 0.91
      g.light(bx, y + 1, z + depth - 0.1, 17, colors.red, true)
    }
  }
  if (!near || g.coarse) return
  if (col < 2 && roof > 108 && Math.abs(i + side * 7 + col) % 3 === 1) {
    g.beam(x - side * radius * 0.39, roof + 1, z + depth * 0.39, side, accent)
  }
  if (roof < h + 90)
    for (let k = 0; k < 4; k++) {
      const a = x + (r() - 0.5) * radius,
        b = z + (r() - 0.5) * depth
      const hh = 2 + r() * 6
      g.box(a, roof, b, 3 + r() * 6, hh, 5 + r() * 6, 1, glazing)
      if (k === 2) {
        g.box(a, roof + hh, b, 5, 0.65, 6)
        g.box(a, roof + hh + 0.6, b, 4, 0.5, 0.5, surface.lamp, colors.gold)
        g.light(a, roof + hh + 1, b, 8, colors.gold)
      }
    }
  if (col === 0 && g.fine) fittings(g.fine, g.phase, x, z, side, radius, depth, corners, h, roof, accent)
  if (shape < 0.91) {
    const inner = x - side * radius
    const span = h * (0.3 + r() * 0.61)
    for (const dir of [-1, 1]) {
      const u = x + dir * (radius - corners - 1.6)
      const v = z + dir * (depth - corners - 1.7)
      g.box(u, 0, z + depth, 3, h + 2, 2.4)
      g.box(inner, 0, v, 2.6, h + 2, 3.8)
      if (shape < 0.4 || shape > 0.75) {
        g.box(u, h - span, z + depth + 1.23, 0.56, span, 0.45, surface.lamp, accent)
        g.box(inner - side * 1.35, h - span, v, 0.31, span, 0.66, surface.lamp, accent)
        g.light(u, h, z + depth + 1.5, 10, accent)
      }
    }
    if (r() < 0.65) {
      const floors = Math.floor(h / (32 + r() * 52))
      for (let f = 1; f < floors; f++) {
        const y = (h * f) / floors
        g.extrude(ring(1.06), y, 2.7, surface.trim, gray)
        if (f % 2 === 0 && mat === 1)
          g.extrude(ring(1.065), y + 1.85, 0.35, surface.lamp, accent, surface.trim)
      }
    }
    if (h > 72) {
      const booth = Math.round((s - 109) / 640)
      const behindSignal =
        col === 0 && side === (booth % 2 ? -1 : 1) && Math.abs(s - 109 - booth * 640) < 114
      const adWidth = Math.min(36, (radius - corners - 2.5) * 1.99)
      const banner = r()
      const adY = Math.min(h - 8, road.height(s) + r() * 74 - 18)
      const inset = z + depth + 2.25
      // Sparse commercial panels only in the inner streets.
      if (banner < 0.5 && adWidth > 13) {
        const height = adWidth * 0.32
        const brand = col === 0 && (i + side) % 11 === 0
        const id = brand ? Math.floor(r() * 2) : 2 + Math.floor(r() * 6)
        if (!behindSignal)
          g.quad(
            [x - adWidth / 2, adY - height, inset],
            [x + adWidth / 2, adY - height, inset],
            [x + adWidth / 2, adY, inset],
            [x - adWidth / 2, adY, inset],
            surface.advert + id,
            gray,
          )
      }
      if (col < 2 && r() < 0.67) {
        const size = Math.max(9, Math.min(31, (depth - corners) * 1.28))
        const x1 = inner - side * 2.2
        const mid = Math.min(h - size - 6, road.height(s) + r() * 105 - 50)
        const id = (Math.floor(r() * 3) * 2 + i + side + col + 2401) % 8
        if (!behindSignal)
          g.quad(
            [x1, mid - size, z - (side * size) / 2],
            [x1, mid - size, z + (side * size) / 2],
            [x1, mid + size, z + (side * size) / 2],
            [x1, mid + size, z - (side * size) / 2],
            surface.poster + id,
            gray,
          )
      }
    }
  }
  if (col === 0) {
    // Smaller companion buildings break up the repeating footprint grid.
    const smallH = 26 + r() * 68
    const bx = x - side * (radius + 11)
    g.box(bx, 0, z, 18, smallH, 30, 1, glazing)
    g.box(bx, smallH, z, 19, 3, 31)
    g.box(bx, smallH + 3, z, 14, 4, 22, 2, glazing)
    if (r() < 0.65) g.box(bx, smallH - 4, z + 15.2, 17, 0.6, 0.4, surface.lamp, accent)
  }
}

function expressway(g, r, ctx, start) {
  const { road, district } = ctx
  const step = 16
  const p = (s, u, v) => [road.x(s) + u, road.y(s) + v, -s]
  for (let s = start; s < start + length; s += step) {
    g.phase = 0.4
    function strip(x, y, u, v, mat, tint) {
      g.quad(
        p(s, x, y),
        p(s, u, v),
        p(s + step, u, v),
        p(s + step, x, y),
        mat,
        tint,
        Math.hypot(u - x, v - y),
        step,
        0,
        s,
      )
    }
    if (district !== 1) {
      strip(-19, 0, 19, 0, surface.road, asphalt)
      strip(-19, -5, 19, -5, surface.trim, gray)
      for (const side of [-1, 1]) {
        strip(19 * side, -5, 19 * side, 1, surface.trim, gray)
        strip(19 * side, 1, 17.7 * side, 1, surface.trim, gray)
        strip(17.7 * side, 1, 17.7 * side, 0, surface.trim, gray)
        strip(
          19.05 * side,
          -0.84,
          19.05 * side,
          -0.23,
          surface.lamp,
          side === 1 ? colors.blue : colors.pink,
        )
        if (s % 32 === 0) {
          const [x, y, z] = p(s, 18.3 * side, 0)
          g.box(x, y, z, 0.37, 7.1, 0.4)
          g.box(x - side * 0.98, y + 7, z, 2.4, 0.31, 0.36, surface.lamp, colors.gold)
          g.light(x - side * 2, y + 7, z, 13, colors.gold)
        }
      }
      if (s % 64 === 0) g.box(road.x(s), 0, -s, 10, road.y(s) - 4, 8, surface.trim, gray, 1.3)
    }
  }
  for (const s of [start + 80, start + 240]) {
    if ((r() < 0.35 || s === 240) && district !== 1) {
      const x = road.x(s),
        z = -s,
        y = road.y(s) + 13
      g.box(x, y - 2, z, 250, 2, 10.43)
      for (const side of [-1, 1]) {
        for (const lane of [29, 83]) {
          g.box(x + side * lane, 0, z, 4, y - 2, 6)
          g.box(x + side * lane, y - 7, z, 4, 5, 6, surface.trim, gray, 2.4)
        }
        // Open tunnel portals conceal the ends of the rolling stock.
        const terminal = x + side * 96
        g.box(terminal, y + 6, z, 43, 4, 16.4, 8, gray)
        for (const dir of [-1, 1]) g.box(terminal, y, z + dir * 6.66, 43, 6, 2.74, 4, gray)
        g.box(terminal, y + 5.4, z, 44, 0.68, 15, 5, colors.gold)
        g.box(terminal, y + 10, z, 45, 1.17, 17)
        g.box(
          x,
          y - 0.83,
          z + side * 5.31,
          244,
          0.19,
          0.3,
          surface.lamp,
          side === 1 ? colors.blue : colors.pink,
        )
        for (const rail of [1.01, 3.8]) g.box(x, y, z + side * rail, 238, 0.17, 0.22)
        g.tracks.push([x, y, z, Math.abs((s * 9.19 + side * 769) % 359), side])
        for (let k = -4; k <= 4; k++) {
          g.box(x + k * 16, y, z + side * 4.74, 0.26, 1.31, 0.27)
          g.light(x + k * 16, y + 1.4, z + side * 4.74, 6, colors.gold)
        }
      }
    }
  }
  const y = district === 1 ? 26 : 0
  g.quad(
    [-1700, y, -start],
    [1700, y, -start],
    [1700, y, -start - length],
    [-1700, y, -start - length],
    district === 1 ? surface.water : surface.roof,
    gray,
    3400,
    length,
    0,
    start,
  )
}

// Lower-density perimeter beyond the first thirteen blocks on either bank.
// It stays in the same world coordinates when rotating all the way around.
export function outskirts(index, ctx) {
  const g = new Builder(index, true)
  const r = random(ctx.seed + Math.imul(index, 71083))
  for (let row = 0; row < 2; row++)
    for (const side of [-1, 1])
      for (let i = 0; i < 24; i++) {
        const s = ((index * 2 + row + 0.5) * length) / 2 + 57 * (r() - 0.5)
        const x = ctx.road.x(s) + side * (1190 + 187 * i + r() * 31)
        const w = 48 + r() * 96,
          d = 71 + r() * 68
        const h = 78 + Math.pow(r(), 2.13) * 540 + Math.min(i * 10, 154)
        const mat = Math.floor(r() * 4)
        const tint = [1, 0.98, 1.14]
        g.phase = r() * 100
        g.box(x, 0, -s, w, h, d, mat, tint)
        if (r() > 0.66) g.box(x, h, -s, w * 0.68, 44 + r() * 150, d * 0.68, mat, tint, 0.58)
      }
  return g.build(ctx.distant)
}

const noDetail = { quad() {}, box() {}, extrude() {}, light() {}, vents: [] }
// The same generator handles initial scene construction and incremental
// preparation while flying. Every source of randomness is local to the job.
export function* buildSection(index, ctx, coarse = false) {
  const g = new Builder(index, coarse)
  g.fine = coarse ? noDetail : new Builder(index)
  const start = index * length
  const rand = random((index + 200) * 37519 + ctx.seed)
  for (let row = 0; row < 4; row++) {
    const s = start + 40 + row * 80
    for (const side of [-1, 1])
      for (let col = 0; col < 13; col++) {
        const site = random(ctx.seed + Math.imul(index * 4 + row, 37519) + 8281 * col + side * 881)
        tower(g, site, ctx, col, side, s + site() * 9 - 4, index * 4 + row)
        if (col % 4 === 0) yield
      }
  }
  expressway(g, rand, ctx, start)
  yield
  yield* architecture(g, ctx, index)
  g.landmark = true
  landmarks(g, ctx, index, start)
  g.landmark = false
  yield
  if (coarse) return g.build(ctx.distant)
  const signal = signalTower(g, ctx, index, start)
  if (signal)
    g.emitters.push({
      point: new T.Vector3(signal.x, signal.y + signal.size * 0.65, signal.z),
      tint: signal.tint,
      radius: 36,
    })
  const mesh = g.build(ctx.material)
  yield
  const details = g.fine.build(ctx.material)
  details.position.z = 0 // Inherit the same section origin from the parent.
  mesh.add(details)
  let proxy
  if (ctx.capture) {
    const low = new T.BufferGeometry()
    for (const [name, attr] of Object.entries(mesh.geometry.attributes)) low.setAttribute(name, attr)
    low.setIndex(faces(mesh.geometry.attributes.position.count, g.reflected))
    low.boundingSphere = mesh.geometry.boundingSphere
    proxy = new T.Mesh(low, ctx.capture)
    proxy.layers.set(1)
    mesh.add(proxy)
  }
  return {
    mesh,
    proxy,
    details,
    tracks: g.tracks,
    beams: g.beams,
    vents: g.fine.vents,
    lamps: g.lamps,
    signal,
    emitters: g.emitters,
  }
}

export function block(index, ctx, coarse = false) {
  const job = buildSection(index, ctx, coarse)
  let step
  do step = job.next()
  while (!step.done)
  return step.value
}
