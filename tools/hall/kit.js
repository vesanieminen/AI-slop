// Coordinates are in metres, with Y up. Parts are flattened into a single
// indexed mesh for both the offline ray tracer and the WebGL renderer.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import fs from 'node:fs'

export const pi = Math.PI,
  half = pi / 2
export const mat = (color, metal = 0.36, rough = 0.43, kind = 0, power = 0) => [
  parseInt(color, 16),
  metal,
  rough,
  kind,
  power,
]
export const ink = mat('101a22'),
  black = mat('171f21', 0.15, 0.62),
  rubber = mat('151717', 0.02, 0.76),
  navy = mat('223849', 0.5),
  steel = mat('97a5ab', 0.84, 0.34),
  iron = mat('55606a', 0.78, 0.44),
  chrome = mat('cfd5dc', 0.95, 0.21),
  blue = mat('246394'),
  red = mat('b72214'),
  orange = mat('fc5c10'),
  gold = mat('ffb208', 0.185, 0.41),
  white = mat('eee7d7', 0.18),
  paper = mat('e4d7b8', 0, 0.86),
  wood = mat('b78153', 0, 0.86),
  teal = mat('148680'),
  glow = mat('cbebff', 0, 0.4, 3, 6),
  amber = mat('ff820a', 0, 0.34, 3, 4),
  green = mat('32ffbd', 0, 0.5, 3, 3),
  stripe = mat('ffc21a', 0.35, 0.49, 4)
export let seed = 127
export function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const verts = [],
  indices = [],
  quads = [],
  labels = [],
  walls = []
let frame = new T.Matrix4()
const V = T.Vector3
function matrix(x, y, z, r) {
  const m = new T.Matrix4()
  if (r instanceof T.Quaternion) m.makeRotationFromQuaternion(r)
  else if (Array.isArray(r)) m.makeRotationFromEuler(new T.Euler(...r, 'YXZ'))
  else if (r) m.makeRotationY(r)
  return m.setPosition(x, y, z).premultiply(frame)
}
export function place(x, y, z, rotation, build) {
  const parent = frame
  frame = matrix(x, y, z, rotation)
  build()
  frame = parent
}
export function solid(x, z, w, d) {
  const p = new V(x, 0, z).applyMatrix4(frame)
  walls.push([p.x, p.z, w, d, Math.atan2(frame.elements[8], frame.elements[0])].map((a) => +a.toFixed(3)))
}
const cache = new Map()
function make(id, fn) {
  if (!cache.has(id)) cache.set(id, fn())
  return cache.get(id)
}
export function part(m, x, y, z, g, r = 0, s = [1, 1, 1], density = 0, stamp = -1) {
  const M = matrix(x, y, z, r).scale(new V(...s)),
    N = new T.Matrix3().getNormalMatrix(M)
  const p = new V(),
    n = new V()
  const offset = verts.length / 13
  const { position, normal, uv } = g.attributes
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i).applyMatrix4(M)
    n.fromBufferAttribute(normal, i).applyMatrix3(N).normalize()
    verts.push(p.x, p.y, p.z, n.x, n.y, n.z, ...m, uv.getX(i), uv.getY(i))
  }
  for (const i of g.index.array) indices.push(offset + i)
  if (density) {
    for (let j = 0; j < position.count; j += 4) {
      const u = (offset + j) * 13
      const dist = (i) => Math.hypot(...[0, 1, 2].map((k) => verts[u + i * 13 + k] - verts[u + k]))
      const w = dist(1),
        h = dist(2)
      if ((w * h > 0.44 && Math.min(w, h) > 0.11) || density >= 30)
        quads.push([offset + j, Math.ceil(w * density) + 1, Math.ceil(h * density) + 1])
    }
  }
  if (stamp >= 0) labels[stamp].offset = offset
}
const cube = new T.BoxGeometry(),
  plane = new T.PlaneGeometry()
export function box(m, x, y, z, w, h, d, r = 0, b = 0) {
  if (b) {
    const geom = make([w, h, d, b].join(), () => mergeVertices(new RoundedBoxGeometry(w, h, d, 1, b)))
    part(m, x, y, z, geom, r)
  } else part(m, x, y, z, cube, r, [w, h, d], 10)
}
export function panel(m, x, y, z, w, h, r = 0, density = 14) {
  part(m, x, y, z, plane, r, [w, h, 1], density)
}
export function label(text, x, y, z, w, h, r = 0, style = 'sign', color = 'ffffff', bg = '12202b') {
  const id = labels.push({ text, style, color, bg, w, h }) - 1
  part(mat('ffffff', 0.12, 0.54, 5), x, y, z, plane, r, [w, h, 1], 8, id)
}
export function cyl(m, x, y, z, r, h, rot = 0, sides = 16, rt = 1, rows = 1) {
  const g = make('c' + [sides, rt, rows], () => new T.CylinderGeometry(rt, 1, 1, sides, rows))
  part(m, x, y, z, g, rot, [r, h, r])
}
export function ball(m, x, y, z, a, b = a, c = a, rot = 0, steps = 16) {
  const g = make('s' + steps, () => new T.SphereGeometry(1, steps, Math.ceil(steps * 0.64)))
  part(m, x, y, z, g, rot, [a, b, c])
}
export function ring(m, x, y, z, r, t, rot = 0, segs = 24) {
  const g = make('r' + [r, t, segs], () => new T.TorusGeometry(r, t, 6, segs))
  part(m, x, y, z, g, rot)
}
export function bar(m, a, b, w, d = 0, n = 10) {
  const v = new V(...b).sub(new V(...a))
  const p = a.map((e, i) => (e + b[i]) / 2)
  const h = v.length(),
    rot = new T.Quaternion().setFromUnitVectors(new V(0, 1, 0), v.normalize())
  if (d) box(m, ...p, w, h, d, rot)
  else cyl(m, ...p, w, h, rot, n)
}
export function pipe(m, pts, r, n = 6, s = 0) {
  const curve = new T.CatmullRomCurve3(pts.map((p) => new V(...p)))
  part(m, 0, 0, 0, new T.TubeGeometry(curve, s || pts.length * 3, r, n, false))
}

export function exportScene(path) {
  const nv = verts.length / 13,
    ni = indices.length
  const data = Buffer.alloc(16 + nv * 32 + ni * 4 + quads.length * 12)
  let o = 0
  function i(u) {
    data.writeUInt32LE(u, o)
    o += 4
  }
  i(nv)
  i(ni)
  i(quads.length)
  i(0)
  for (let v = 0; v < verts.length; v += 13) {
    for (let k = 0; k < 3; k++, o += 4) data.writeFloatLE(verts[v + k], o)
    for (let k = 3; k < 6; k++) data.writeInt8(Math.round(127 * verts[v + k]), o++)
    const c = verts[v + 6]
    data[o++] = c >> 16
    data[o++] = c >> 8
    data[o++] = c
    data[o++] = Math.round(verts[v + 7] * 255)
    data[o++] = Math.round(verts[v + 8] * 255)
    data[o++] = verts[v + 9]
    data[o++] = verts[v + 10] * 16
    for (let k = 11; k <= 12; k++, o += 2)
      data.writeUInt16LE(Math.round(65535 * T.MathUtils.clamp(verts[v + k], 0, 1)), o)
    o += 6
  }
  indices.forEach(i)
  // Pack the largest surfaces first. Small details store irradiance directly per vertex.
  quads
    .sort((a, b) => b[2] - a[2])
    .flat()
    .forEach(i)
  fs.writeFileSync(path + '/hall.raw', data)
  fs.writeFileSync(path + '/layout.json', JSON.stringify({ labels, walls }))
  console.log(nv, 'vertices', ni / 3, 'triangles', quads.length, 'lightmaps', labels.length, 'signs')
}
