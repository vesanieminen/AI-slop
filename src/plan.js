import { random, mix, clamp } from './world.js'

// Coordinates in the 1672 by 941 overlooks. The furthest roof ridges double
// as the coverage masks for the sky, including breaks for the landmark towers.
export const ridges = [
  [
    [0, 0],
    [334, 0],
    [350, 155],
    [414, 220],
    [416, 360],
    [492, 355],
    [521, 310],
    [538, 357],
    [682, 354],
    [712, 323],
    [778, 311],
    [802, 265],
    [820, 217],
    [839, 282],
    [884, 253],
    [933, 198],
    [955, 150],
    [968, 177],
    [997, 157],
    [1004, 110],
    [1018, 63],
    [1028, 136],
    [1047, 104],
    [1069, 12],
    [1085, 125],
    [1117, 116],
    [1124, 197],
    [1194, 194],
    [1207, 267],
    [1247, 267],
    [1266, 152],
    [1272, 0],
    [1672, 0],
  ],
  [
    [0, 0],
    [198, 0],
    [198, 122],
    [268, 91],
    [337, 151],
    [366, 200],
    [367, 272],
    [407, 256],
    [434, 192],
    [463, 219],
    [495, 288],
    [565, 257],
    [577, 300],
    [608, 275],
    [631, 304],
    [688, 322],
    [758, 313],
    [805, 263],
    [836, 312],
    [877, 295],
    [896, 355],
    [931, 341],
    [962, 358],
    [1037, 342],
    [1115, 369],
    [1182, 380],
    [1230, 329],
    [1282, 353],
    [1314, 315],
    [1342, 362],
    [1431, 328],
    [1456, 240],
    [1484, 273],
    [1510, 324],
    [1577, 311],
    [1618, 176],
    [1672, 103],
  ],
  [
    [0, 0],
    [374, 0],
    [386, 232],
    [439, 254],
    [476, 244],
    [521, 173],
    [545, 251],
    [599, 278],
    [620, 378],
    [660, 318],
    [679, 388],
    [714, 402],
    [743, 433],
    [794, 412],
    [854, 435],
    [912, 407],
    [954, 442],
    [981, 407],
    [1032, 454],
    [1137, 451],
    [1185, 435],
    [1358, 462],
    [1438, 433],
    [1468, 467],
    [1495, 444],
    [1541, 505],
    [1571, 448],
    [1610, 423],
    [1660, 421],
    [1672, 383],
  ],
  [
    [0, 0],
    [147, 0],
    [193, 327],
    [298, 338],
    [349, 362],
    [374, 301],
    [407, 340],
    [484, 348],
    [575, 323],
    [627, 348],
    [718, 309],
    [772, 348],
    [809, 380],
    [851, 334],
    [891, 213],
    [910, 156],
    [938, 139],
    [960, 107],
    [990, 11],
    [1010, 118],
    [1051, 126],
    [1082, 238],
    [1095, 343],
    [1162, 324],
    [1244, 370],
    [1298, 341],
    [1351, 371],
    [1403, 373],
    [1453, 336],
    [1497, 383],
    [1523, 269],
    [1563, 0],
    [1672, 0],
  ],
]
export function ridgeAt(id, x) {
  const a = ridges[id]
  let i = 1
  while (i < a.length - 1 && a[i][0] < x) i++
  const [u, v] = a[i - 1],
    [w, h] = a[i]
  return mix(v, h, clamp((x - u) / Math.max(1, w - u), 0, 1))
}

// Sight lines are authored for the approach and join the seeded street
// tangentially beyond the last landmark. The water and road use the same
// path as the camera, the drones, the transit stations and the reflections.
const routes = [
  [
    [-410, -77, 230],
    [-180, 17, 220],
    [0, 0, 211],
    [151, -23, 196],
    [360, 19, 168],
    [530, 9, 147],
    [815, -48, 192],
    [1175, 62, 262],
    [1520, 115, 322],
    [1780, 47, 303],
    [2020, -54, 234],
    [2400, 0, 185],
  ],
  [
    [-350, -32, 145],
    [0, 0, 93],
    [267, 5, 84],
    [491, 45, 103],
    [947, 97, 145],
    [1210, 133, 156],
    [1515, 61, 195],
    [1890, -44, 170],
    [2220, -19, 153],
    [2460, 0, 140],
  ],
  [
    [-400, -37, 202],
    [0, 0, 201],
    [97, -7, 203],
    [294, 52, 215],
    [553, 76, 254],
    [817, -19, 219],
    [1125, -42, 186],
    [1401, 27, 165],
    [1730, 81, 215],
    [2010, 17, 243],
    [2390, 0, 185],
  ],
  [
    [-376, -25, 285],
    [0, 0, 311],
    [111, 5, 323],
    [294, 47, 345],
    [540, 84, 310],
    [781, 19, 263],
    [1083, -57, 251],
    [1260, -93, 270],
    [1590, -62, 325],
    [1884, 36, 307],
    [2050, 49, 274],
    [2375, 0, 229],
  ],
]
function interpolate(nodes, key, s) {
  let i = 1
  while (i < nodes.length - 1 && nodes[i][0] < s) i++
  const a = nodes[i - 1],
    b = nodes[i],
    c = nodes[Math.max(0, i - 2)],
    d = nodes[Math.min(i + 1, nodes.length - 1)]
  const size = b[0] - a[0],
    t = clamp((s - a[0]) / size, 0, 1)
  const m0 = (size * (b[key] - c[key])) / (b[0] - c[0]),
    m1 = (size * (d[key] - a[key])) / (d[0] - a[0])
  return (
    a[key] + t * (m0 + t * (3 * (b[key] - a[key]) - 2 * m0 - m1 + t * (2 * (a[key] - b[key]) + m0 + m1)))
  )
}
export function approach(district, key, outer) {
  const knots = routes[district]
  return (s) => {
    const u = clamp(s < 0 ? (-s - 111) / 390 : (s - 2010) / 683, 0, 1)
    if (u === 1) return outer(s)
    const fixed = interpolate(knots, key, s)
    if (!u) return fixed
    return mix(fixed, outer(s), u * u * (3 - 2 * u))
  }
}

// [type, image x, image roof y, depth (metres), width, depth of footprint,
// optional wayfinding index]. Each entry has a closed, solid footprint,
// so even the backs of the towers are visible on an orbit or a reverse view.
const anchors = [
  [
    ['katakana', 281, -379, 111, 55, 50, 0],
    ['screen', 1431, -269, 108, 58, 66],
    ['ward', 474, 484, 220, 43, 51, 6],
    ['ward', 1218, 328, 267, 43, 49, 1],
    ['spire', 656, 430, 328, 53, 54],
    ['spire', 1132, 361, 399, 48, 57],
    ['ward', 532, 338, 515, 67, 62, 2],
    ['ward', 1038, 350, 627, 61, 60, 3],
    ['spire', 715, 297, 854, 52, 73],
    ['spire', 824, 218, 952, 52, 63],
    ['spire', 942, 192, 1093, 56, 74],
    ['spire', 1184, 196, 1160, 71, 71],
    ['citadel', 1066, 16, 1465, 274, 260],
    ['spire', 986, 101, 1714, 84, 78],
    ['spire', 1109, 133, 1846, 93, 82],
    ['spire', 872, 233, 1966, 75, 84],
  ],
  [
    ['quay', 90, -161, 170, 59, 72, 8],
    ['quay', 1616, 2, 214, 65, 56, 9],
    ['lattice', 350, 198, 376, 45, 47],
    ['quay', 457, 206, 520, 77, 91, 10],
    ['quay', 610, 260, 631, 68, 84, 11],
    ['quay', 1468, 232, 547, 79, 71, 13],
    ['quay', 1379, 334, 399, 62, 66, 12],
    ['spire', 492, 243, 801, 71, 83],
    ['terminal', 946, 338, 1009, 144, 177],
    ['spire', 1218, 318, 1146, 45, 56],
    ['quay', 792, 280, 1324, 104, 77, 14],
    ['terminal', 1045, 347, 1637, 153, 167],
    ['spire', 1262, 344, 1901, 63, 79],
    ['spire', 653, 291, 1864, 79, 79],
  ],
  [
    ['annex', 100, -165, 94, 46, 54, 5],
    ['pagoda', 517, 197, 269, 87, 76, 1],
    ['ward', 375, 455, 317, 67, 63, 2],
    ['ward', 1634, 416, 186, 54, 62, 3],
    ['ward', 1387, 525, 313, 53, 72, 4],
    ['spire', 656, 334, 487, 47, 56],
    ['spire', 1024, 432, 373, 53, 49],
    ['spire', 951, 391, 617, 50, 66],
    ['spire', 831, 426, 749, 41, 60],
    ['lattice', 1340, 316, 876, 47, 50],
    ['beacon', 865, 492, 1020, 37, 42],
    ['ward', 694, 371, 1064, 69, 67, 2],
    ['spire', 1136, 429, 1205, 63, 66],
    ['ward', 430, 298, 1450, 64, 74, 6],
    ['pagoda', 1085, 366, 1739, 115, 112, 5],
  ],
  [
    ['garden', 94, -438, 125, 62, 71],
    ['garden', 1598, -390, 156, 62, 74],
    ['dome', 1382, 663, 235, 54, 71],
    ['garden', 438, 586, 249, 57, 62],
    ['dome', 740, 710, 381, 74, 55],
    ['garden', 1066, 419, 462, 94, 92],
    ['garden', 366, 308, 541, 72, 81],
    ['garden', 566, 345, 734, 63, 73],
    ['dome', 1466, 372, 656, 57, 55],
    ['spire', 708, 311, 889, 57, 73],
    ['garden', 1298, 320, 1021, 71, 88],
    ['garden', 1132, 364, 1182, 102, 87],
    ['dome', 493, 315, 1479, 79, 84],
    ['garden', 1276, 354, 1689, 77, 90],
  ],
]
const vanishing = [385, 441, 492, 337]
export function survey(road, district) {
  const sites = [],
    occupied = new Map(),
    sections = new Map()
  const reserve = (data) => {
    const [kind, u, v, s, w, d, sign] = data
    const x0 = (u - 836) * s * 0.001
    const center = road.x(s)
    const side = Math.sign(x0 - center) || 1
    const room = road.spacing + Math.min(18, d * 0.18)
    let x = center + side * Math.max(Math.abs(x0 - center), room + w * 0.5)
    let h = Math.max(52, road.height(0) + (vanishing[district] - v) * s * 0.001)
    if (district === 3 && kind === 'horizon' && Math.abs(x - 0.161 * s) < 75 + 0.044 * s)
      h = Math.min(h, 249 + 0.078 * s)
    const site = { kind, x, h, s, w, d, side, sign, u, v }
    const nearby = sites.filter((a) => Math.abs(a.s - s) < (a.d + d) * 0.5 + 7)
    if (kind === 'horizon') {
      if (nearby.some((a) => Math.abs(a.x - x) < (a.w + w) * 0.5 + 5)) return false
    } else {
      // If the road cuts through a projected building, preserve the building
      // on the nearest bank, sliding it clear of its neighbours.
      for (const a of nearby.sort((a, b) => side * (a.x - b.x))) {
        if (Math.abs(x - a.x) < (a.w + w) * 0.5 + 7) x = a.x + side * ((a.w + w) * 0.5 + 7)
      }
      site.x = x
    }
    sites.push(site)
    const id = Math.floor(s / 320)
    if (!sections.has(id)) sections.set(id, [])
    sections.get(id).push(site)
    for (let j = Math.floor((s - d / 2 - 48) / 320); j <= Math.floor((s + d / 2 + 48) / 320); j++) {
      if (!occupied.has(j)) occupied.set(j, [])
      occupied.get(j).push(site)
    }
    return true
  }
  for (const data of anchors[district]) reserve(data)
  const r = random(8415 + district)
  // Fit three successively finer ridgelines into the gaps in the skyline.
  for (let layer = 0; layer < 3; layer++) {
    for (let u = 194 + r() * 10; u < 1504; u += 10 + r() * 15) {
      const x = Math.round(u)
      const roof = ridgeAt(district, x)
      if (roof < 38) continue
      const depth = Math.floor(533 + layer * 596 + r() * 603)
      const width = 23 + depth * 0.009 + r() * 26
      const row = roof + r() * 39 + 55 * (2 - layer)
      reserve(['horizon', x, row, depth, width, 36 + r() * 37])
    }
  }
  return {
    sections,
    sites,
    covers(x, s, w, d) {
      const row = occupied.get(Math.floor(s / 320))
      return row?.some(
        (a) => Math.abs(a.s - s) < (d + a.d) * 0.5 + 3 && Math.abs(a.x - x) < (w + a.w) * 0.5 + 5,
      )
    },
    ceiling(x, s) {
      // Keep the solar aperture clear of rooflines along the sunrise axis.
      if (district === 3 && s > 321 && Math.abs(x - 0.161 * s) < 75 + 0.044 * s) return 249 + 0.078 * s
      if (s > 2250 || s < 0) return Infinity
      // Keep gaps between near towers for the skyline and the lit road.
      const distance = Math.abs(x - road.x(s))
      const inner = clamp((distance - 75) / 440, 0, 1)
      const low = [158, 63, 155, 241][district]
      return low + inner * 171 + s * 0.128
    },
  }
}
