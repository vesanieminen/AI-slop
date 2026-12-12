import { random, colors } from './world.js'
import {
  gunmetal,
  bronze,
  black,
  gold,
  ice,
  amber,
  neon,
  white,
  glass,
  angled,
  front,
  lateral,
  accent,
  label,
  aerial,
  pipes,
  walkway,
} from './ornament.js'
import { port } from './port.js'
import { garden, temple } from './garden.js'

function apartments(g, site, district) {
  const { x, s, h, w, d, side, kind, sign } = site,
    z = -s
  const near = x - side * w * 0.5,
    face = z + d * 0.5
  const tall = kind === 'katakana',
    stage = kind === 'screen'
  const energy = district === 2 ? neon : stage ? ice : tall ? neon : [neon, ice, amber][Math.floor(s) % 3]
  const wall = district === 2 ? 29 : 27
  const skin = district === 2 ? [1.24, 0.98, 1.04] : [0.86, 1.03, 1.28]
  g.box(x, 0, z, w, h, d, wall, skin)
  // Glazed workshop bays and a set-back upper lobby. The rooms in these
  // walls have a full glass frontage, extending around the street corner.
  for (let i = 0; i < 4; i++) {
    const bottom = h - 29 - i * 37
    if (bottom < 6) break
    const width = Math.max(26.7, Math.floor(w * 0.079) * 8.9)
    const depth = Math.floor((d - 13) / 8.9) * 8.9
    front(g, x, bottom, face + 0.24, width, 15, 26)
    lateral(g, near - side * 0.24, bottom, z - 3, depth, 15, side, 26)
    for (const dy of [-1.4, 15]) {
      g.box(x, bottom + dy, z, w + 2.7, 1.4, d + 2.4, 4, gunmetal)
      if (i % 2 === 1 && dy > 0) accent(g, x, bottom + dy - 0.19, z, w + 2.41, d + 2.23, energy, 0.21)
    }
    for (const dir of [-1, 1]) {
      g.box(x + dir * (width / 2 + 0.63), bottom, face, 0.91, 15, 1.43, 4, gunmetal)
      g.box(near, bottom, z - 3 + dir * (depth * 0.5 + 0.7), 1.43, 15, 1.04, 4, gunmetal)
    }
    if (!g.coarse) walkway(g.fine, near, bottom - 0.5, z, side, d * 0.96)
  }
  for (const dir of [-1, 1]) {
    const px = x + dir * (w / 2 - 1.6)
    g.box(px, 0, face, 3, h + 6, 3, 4, gunmetal)
    g.box(px, h * 0.33, face + 1.55, 0.29, h * 0.52, 0.24, 5, energy)
    aerial(g, px, h + 6, face, 29 + dir * 6)
  }
  g.box(x, h, z, w + 3, 4, d + 3.5, 4, black)
  g.beam(x - side * w * 0.36, h + 4, z + 12, side, energy)
  g.box(x, h + 4, z, 18, 13, 22, 1, glass)
  aerial(g, x, h + 17, z, 39)
  if (!g.coarse) {
    pipes(g.fine, near, h * 0.26, z + d * 0.33, side, h * 0.74, 3, 1.34)
    pipes(g.fine, near, h * 0.16, z - d * 0.44, side, h * 0.77, 2, 0.77)
    g.fine.vents.push([x - side * 12, h + 4.4, z + 9, s * 0.013, energy])
    for (let j = 0; j < 5; j++) {
      const top = h - 50 - j * 34
      if (top < 0) break
      for (let i = 1; i < 12; i++) {
        const px = x + w * (i / 12 - 0.5)
        g.fine.box(px, top, face + 0.17, 0.176, 17, 1.12, 4, gunmetal)
      }
    }
  }
  if (tall) {
    label(g, x - side * 4, h - 138, face + 2, 18.6, 104, sign)
    label(g, near - side * 4, h - 146, z, 16.9, 103, sign, side)
    for (let k = 0; k < 8; k++) {
      g.box(near - side * 1.6, h - 145 + k * 15, z, 3.8, 0.7, 19, 4, black)
    }
  } else if (!stage) {
    const H = sign === 4 ? 66 : 42
    label(g, x - side * w * 0.19, h - H - 12, face + 2.3, 17.1, H, sign)
    label(g, near - side * 3.4, h - H - 12, z + 4, 15, H, ((sign + 3) % 6) + 1, side)
  } else {
    // Emission frame behind the moving projection.
    for (const dir of [-1, 1]) {
      g.box(near - side * 2, h - 124, z + dir * (d * 0.5 - 5), 3.7, 105, 4, 4, gunmetal)
      g.box(near - side * 4, h - 124, z + dir * (d * 0.5 - 5), 0.43, 33, 1.02, 5, ice)
    }
  }
}

function spire(g, x, h, z, w, d, district, key, monument = false) {
  const r = random(key + 193)
  const color = monument ? [1.18, 1.046, 0.91] : [0.83 + r() * 0.39, 0.95, 1.28]
  const metal = monument ? bronze : gunmetal
  const tone = monument ? gold : [ice, [0.95, 0.21, 0.091], neon, amber][district]
  const steps = monument ? 5 : 3
  const top = h * (monument ? 0.68 : 0.79)
  const height = (h - top) / (steps + 1)
  const mat = monument ? 3 : Math.floor(r() * 4)
  const shaft = angled(x, z, w, d, 0.38)
  g.extrude(shaft, 0, top, mat, color)
  for (let i = 0; i < steps; i++) {
    const k = 1 - (i * 0.71) / steps,
      y = top + height * i
    const footprint = angled(x, z, w * k, d * k, 0.29)
    g.extrude(footprint, y - 0.5, height + 0.5, mat, color, 7, 0.895)
    // Step the trim and the light out past the shaft at every setback.
    // The first illuminated band used to share the wall's exact plane.
    const trim = angled(x, z, w * k + 0.48, d * k + 0.48, 0.29)
    const band = angled(x, z, w * k + 0.96, d * k + 0.96, 0.29)
    g.extrude(trim, y, 1.6, 4, metal)
    g.extrude(band, y - 0.8, 0.84, 5, tone, 4)
    for (const dir of [-1, 1]) {
      g.box(x + dir * w * k * 0.29, y, z + d * k * 0.477, w * 0.041, height, d * 0.08, 4, metal, 0.59)
      g.box(x + dir * w * k * 0.29, y, z + d * k * 0.52, 0.79, height - 0.21, 0.29, 5, tone)
    }
  }
  for (const dir of [-1, 1]) {
    g.box(x + dir * w * 0.286, 0, z + d * 0.49, 2.4, top, 2.17, 4, metal)
    g.box(x + dir * w * 0.286, top * 0.29, z + d * 0.513, 0.48, top * 0.69, 0.51, 5, tone)
    aerial(g, x + dir * w * 0.29, top + height, z + d * 0.313, height * 0.87)
  }
  aerial(g, x, h - height, z, height, 2.7)
  g.light(x, top, z + d * 0.51, 23, tone)
}

function citadel(g, site) {
  const { x, h, s, w, d } = site,
    z = -s
  const r = random(4084)
  // A stepped inhabited escarpment rising to the illuminated central crown.
  const limestone = [1.29, 1.087, 0.945],
    stone = [0.244, 0.196, 0.206]
  for (let j = 0; j < 6; j++) {
    const width = w * (1 - 0.09 * j),
      depth = d * (1 - 0.088 * j)
    const level = 202 + j * 39
    const ring = angled(x, z, width, depth, 0.36)
    g.extrude(ring, j ? level - 39 : 0, j ? 39 : level, 3, limestone)
    g.extrude(angled(x, z, width + 4, depth + 4, 0.36), level - 4.9, 5, 4, stone)
    g.extrude(angled(x, z, width + 4.2, depth + 4.2, 0.36), level - 2.57, 0.96, 5, gold)
    if (!g.coarse) {
      const n = 21 - j * 2
      for (let i = 0; i <= n; i++) {
        const px = x + (i / n - 0.5) * width * 0.61
        g.fine.box(px, level - 37, z + depth * 0.5, 1.2, 32, 1.78, 4, bronze)
        g.fine.box(px, level - 37, z + depth * 0.5 + 0.98, 0.37, 31, 0.27, 5, gold)
      }
      for (const dir of [-1, 1]) {
        for (let i = 0; i < 6; i++)
          g.fine.box(
            x + dir * (width * 0.5 + 1),
            level - 37,
            z + depth * (i * 0.105 - 0.262),
            3.43,
            33,
            1.81,
            30,
            limestone,
          )
      }
    }
  }
  for (let j = 0; j < 12; j++) {
    const a = (j * Math.PI) / 6,
      px = x + Math.sin(a) * w * 0.36,
      pz = z + Math.cos(a) * d * 0.36
    const top = h * (0.57 + r() * 0.195)
    spire(g, px, top, pz, 32 + r() * 9, 39, 0, j, true)
  }
  for (const dir of [-1, 1]) {
    spire(g, x + dir * w * 0.166, h * (0.897 + dir * 0.028), z - 14, 36, 39, 0, dir, true)
    spire(g, x + dir * w * 0.131, h * 0.808, z + 39, 29, 25, 0, dir + 12, true)
  }
  spire(g, x, h, z, 55, 61, 0, 27, true)
}

function horizonBuilding(g, site, district) {
  const { x, s, h, w, d } = site
  const z = -s
  const r = random(Math.round(x * 11 + s * 3))
  const shape = r()
  const mat = Math.floor(r() * 4)
  const stone = district === 3 ? [1.29, 1.17, 0.92] : [0.97, 0.94, 1.31]
  const tone = [ice, amber, neon, gold][district]
  const base = h * (shape < 0.53 ? 0.82 : 0.97)
  const shell = shape > 0.35 ? angled(x, z, w, d, 0.33) : angled(x, z, w, d, 0.039)
  g.extrude(shell, 0, base, mat, stone)
  if (shape < 0.53) {
    g.box(x, base, z, w * 0.65, h - base - 4, d * 0.69, mat, stone, 0.68)
    g.box(x, base - 0.87, z, w + 1, 0.91, d + 1, 5, tone)
  } else if (shape > 0.88) {
    for (const i of [-1, 1])
      g.box(x + i * 0.247 * w, base * 0.22, z + d * 0.5, 1.17, base * 0.78 + 0.18, 0.61, 5, tone)
  }
  if (h > 185) {
    const mast = 11 + 31 * r()
    g.box(x, h - 12, z, 3.8, mast, 4.1, 4, gunmetal, 0.15)
    g.light(x, h + mast - 12, z, 15, colors.red, true)
  }
}

// Beyond the photographed skyline, keep the same language of buildings
// with varied sites, heights and neighbourhood names.
export function districtTower(g, road, district, site, key) {
  const { x, s, h, w, d } = site
  const r = random(key + 19)
  const outer = Math.abs(x - road.x(s)) > road.spacing + 76
  const id = r()
  if (district === 3 && h > 183 && w >= 41) {
    garden(g, { ...site, kind: id < 0.23 ? 'dome' : 'garden' })
  } else if (district === 2 && h > 211 && w >= 46 && d >= 44 && outer && id < 0.36) {
    temple(g, { ...site, sign: 5, kind: 'pagoda' })
  } else if (district === 1 && outer && h > 160 && w >= 46 && d >= 52 && id < 0.55) {
    port(g, { ...site, kind: id < 0.16 ? 'lattice' : 'quay', sign: 14 + Math.floor(r() * 2) })
  } else if ((district === 0 || district === 2) && h > 144 && w >= 45 && d >= 42 && id < 0.74) {
    apartments(g, { ...site, kind: 'ward', sign: 1 + Math.floor(r() * 7) }, district)
  } else if (outer && h > 285) {
    spire(g, x, h + 35, -s, w, d, district, key, district === 3)
  } else return false
  return true
}
export function* architecture(g, { district, road }, index) {
  for (const site of road.plan.sections.get(index) ?? []) {
    const { x, h, s, w, d, kind } = site
    g.phase = g.fine.phase = Math.abs(x + s * 0.43) % 118
    if (kind === 'beacon') {
      g.extrude(angled(x, -s, w, d, 0.38), 0, h - 24, 1, glass)
      g.extrude(angled(x, -s, w, d, 0.38), h - 24, 12, 4, gunmetal, 7, 0.64)
      g.extrude(angled(x, -s, w * 0.66, d * 0.66, 0.17), h - 12, 9.86, 26, white)
      g.extrude(angled(x, -s, w * 0.71, d * 0.71, 0.17), h - 2.14, 1.93, 4, gunmetal)
      g.box(x, h - 0.41, -s, 14, 0.46, 13, 5, ice)
      for (const side of [-1, 1]) {
        g.box(x + side * 13, h - 79, -s + d * 0.5, 0.34, 54, 0.36, 5, ice)
        g.light(x + side * 7, h + 0.13, -s, 13, ice)
      }
    } else if (kind === 'horizon') horizonBuilding(g, site, district)
    else if (kind === 'citadel') citadel(g, site)
    else if (kind === 'spire') spire(g, x, h, -s, w, d, district, s, district === 3)
    else if (kind === 'quay' || kind === 'lattice' || kind === 'terminal') port(g, site)
    else if (kind === 'pagoda' || kind === 'annex') temple(g, site)
    else if (kind === 'garden' || kind === 'dome') garden(g, site)
    else apartments(g, site, district)
    yield
  }
}
