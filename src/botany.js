import * as T from 'three'
import { random } from './world.js'
import { truss } from './ornament.js'

const bark = [0.22, 0.13, 0.117],
  pine = [0.377, 0.641, 0.29],
  leaf = [0.709, 0.766, 0.267],
  cherry = [1.33, 0.384, 0.74]
let atlas

// Draw individual leaves into three transparent layers. Each leaf catches
// a different amount of light. The silhouettes are used on crossed branches
// that bend independently with the wind, never a camera-facing tree sprite.
export function foliage() {
  if (atlas) return atlas
  const surface = document.createElement('canvas')
  surface.width = 1536
  surface.height = 512
  const ctx = surface.getContext('2d')
  const r = random(51378)
  for (let i = 0; i < 3; i++) {
    ctx.save()
    ctx.translate(256 + 512 * i, 256)
    const sprays = i === 2 ? 47 : 69
    for (let j = 0; j < sprays; j++) {
      const a = j * 2.39
      const radius = 164 * r() ** 0.59
      const X = i === 2 ? (r() - 0.5) * 138 : Math.cos(a) * radius
      const Y = i === 2 ? -251 + 424 * r() : Math.sin(a) * radius
      const l = 17 + r() * 46
      for (let k = 0; k < 131; k++) {
        const d = Math.sqrt(r()) * l
        const b = r() * 6.283
        const x = X + d * Math.sin(b)
        const y = Y + (i === 2 ? Math.abs(Math.cos(b)) * 65 : d * Math.cos(b))
        const luminance = Math.round(36 + (0.57 - (0.28 * y) / 245) * 128 + r() * 84)
        ctx.fillStyle = 'rgb(' + luminance + ',' + luminance + ',' + luminance + ')'
        ctx.beginPath()
        ctx.ellipse(x, y, i === 1 ? 4.6 : 2.79, 4 + r() * 6, b + y * 0.018, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.restore()
  }
  atlas = new T.CanvasTexture(surface)
  return atlas
}

function spray(g, x, y, z, w, h, angle, color, id) {
  const dx = (Math.cos(angle) * w) / 2,
    dz = (Math.sin(angle) * w) / 2
  const a = [x - dx, y - h * 0.5, z - dz],
    b = [x + dx, y - h * 0.5, z + dz],
    c = [x + dx, y + h * 0.5, z + dz],
    d = [x - dx, y + h * 0.5, z - dz]
  g.quad(a, b, c, d, 47 + id, color)
  g.quad(b, a, d, c, 47 + id, color)
}

export function tree(g, x, y, z, height, r, pink = false) {
  const h = height
  const px = x + (r() - 0.5) * h * 0.19,
    pz = z + (r() - 0.5) * h * 0.22
  const crown = [px, y + h * 0.54, pz]
  truss(g, [x, y, z], crown, 0.066 * h, bark, 4, 0.65)
  for (let j = 0; j < 8; j++) {
    const a = j * 2.39
    const spread = (0.12 + r() * 0.26) * h * (1 - j * 0.061)
    const top = [
      px + spread * Math.cos(a),
      y + h * (0.47 + 0.046 * j + r() * 0.153),
      pz + spread * Math.sin(a),
    ]
    const from = [px, crown[1] - 0.12 * h, pz]
    truss(g, from, top, 0.033 * h, bark, 4, 0.17)
    for (let i = 0; i < 3; i++) {
      const size = h * (0.34 + r() * 0.15),
        color = pink ? cherry : r() > 0.19 ? pine : leaf
      spray(g, ...top, size, size * 0.8, a + i * 2.11, color, pink ? 1 : 0)
    }
  }
}
export function vines(g, x, y, z, angle, h, r) {
  for (let j = 0; j < 5; j++) {
    const len = h * (0.43 + 0.58 * r())
    const t = (r() - 0.5) * 5
    spray(
      g,
      x + Math.cos(angle) * t,
      y - len * 0.5 + 0.71,
      z + Math.sin(angle) * t,
      1 + r() * 3.5,
      len,
      angle + r() * 0.27,
      pine,
      2,
    )
  }
}
