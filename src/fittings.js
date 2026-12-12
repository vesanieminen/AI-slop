import * as T from 'three'
import { random } from './world.js'

const iron = [0.1, 0.134, 0.18],
  silver = [0.39, 0.423, 0.44],
  safety = [0.76, 0.348, 0.09]
const trim = 4,
  lamp = 5

// An axial ventilator with a recessed fan and rotor guard.
function stack(g, x, y, z, h, r) {
  const ring = (radius) =>
    Array.from({ length: 12 }, (_, k) => {
      const a = (k * Math.PI) / 6
      return [x + radius * Math.sin(a), z + radius * Math.cos(a)]
    })
  g.extrude(ring(r), y, h, trim, silver, trim, 0.88)
  g.extrude(ring(r * 0.97), y + h - 0.44, 0.53, trim, iron, trim)
  g.extrude(ring(r * 0.85), y + h + 0.1, 0.036, trim, [0.023, 0.045, 0.065], trim)
  for (const s of [-1, 1]) {
    g.box(x + s * 0.29 * r, y + h + 0.13, z, 0.096, 0.095, r * 1.7, trim, silver)
    g.box(x, y + h + 0.13, z + s * 0.29 * r, r * 1.7, 0.095, 0.096, trim, silver)
  }
}

// Cable and strut profiles follow a catenary-like sag. A four-sided
// cross-section stays visible from either end of the avenue.
function cable(g, x, y, z, offset, height, sag, radius, tint) {
  let prev
  for (let i = 0; i <= 12; i++) {
    const u = i / 12
    const a = x + offset * u
    const b = y + height * u - 4 * sag * u * (1 - u)
    const ring = [
      [a, b - radius, z],
      [a, b, z - radius],
      [a, b + radius, z],
      [a, b, z + radius],
    ]
    if (prev)
      for (let k = 0; k < 4; k++) {
        const n = (k + 1) % 4
        g.quad(prev[k], ring[k], ring[n], prev[n], trim, tint)
      }
    prev = ring
  }
}

export function fittings(g, phase, x, z, side, r, b, corner, h, roof, accent) {
  const rand = random((phase * 100000) | 0)
  g.phase = phase
  const out = x - side * r
  const edge = z + b - corner
  const u = out - side * 2.15
  const roofClear = roof < h + 90
  // Steel conduits, lift access and finned heat exchangers on the service edge.
  const length = Math.min(122, h * 0.74)
  const base = h - length
  if (rand() > 0.26) {
    const count = Math.floor(length / 13)
    for (let i = 0; i < 3; i++) {
      const mid = edge - 1.42 + i * 0.9
      g.box(u, base, mid, 0.71, length, 0.73, trim, i === 1 ? iron : silver)
      g.box(u - side * 0.37, base, mid + 0.11, 0.093, length, 0.26, trim, iron)
    }
    for (let k = 0; k < count; k++) {
      const cy = h - 5 - k * 13
      g.box(u + side * 0.53, cy, edge - 0.5, 2.4, 0.53, 3.55)
      if (k % 3 === 0) g.box(u - side * 0.79, cy + 0.63, edge - 0.62, 0.31, 0.51, 1.63, lamp, accent)
    }
  }
  const deck = h - 6
  const span = Math.min(29, (b - corner) * 2 + 1)
  g.box(u + side * 0.31, deck, z, 4.36, 0.41, span, trim, silver)
  for (const y of [0.89, 1.66]) g.box(u - 1.69 * side, deck + y, z, 0.09, 0.11, span, trim, iron)
  for (let j = 0; j <= 7; j++) {
    const p = z + span * (j / 7 - 0.5)
    g.box(u - 1.69 * side, deck, p, 0.12, 1.74, 0.14, trim, iron)
    if (j % 2 === 0) g.box(u + 0.4 * side, deck - 0.82, p, 3.5, 0.9, 0.42, trim, iron, 1.17)
  }
  if (rand() < 0.55) g.box(u - 1.94 * side, deck + 0.11, z, 0.13, 0.129, span, lamp, accent)
  if (roofClear) {
    const rx = x - side * r * 0.47
    const rz = z - b * 0.16
    g.box(rx, roof, rz, 8.2, 3.4, 11.3, trim, iron)
    stack(g, rx, roof + 3.4, rz - 2.37, 2.4, 2.13)
    stack(g, rx, roof + 3.4, rz + 2.29, 2.4, 2.13)
    for (let i = 0; i < 5; i++)
      g.box(rx - side * 4.12, roof + 0.34 + i * 0.52, rz, 0.37, 0.183, 10.96, trim, silver)
    g.vents.push([rx, roof + 5.73, rz, rand(), accent])
    const top = roof + 12 + rand() * 22
    const mastX = x + side * 0.27 * r
    const mz = z + b * 0.28
    g.box(mastX, roof, mz, 1.18, top - roof, 1.17, trim, iron, 0.41)
    g.box(mastX, top, mz, 0.32, 5, 0.31, trim, silver)
    g.box(mastX, top + 4.3, mz, 0.53, 0.73, 0.53, lamp, [1, 0.01, 0.03])
    for (let k = 0; k < 4; k++) {
      g.box(mastX, top - 5 - k * 2, mz, 3.69 + k * 0.4, 0.26, 0.45, trim, silver)
      g.box(mastX + 1.6, top - 5 - k * 2, mz, 0.5, 1.8, 0.29, trim, iron)
    }
    for (const s of [-1, 1]) {
      const dx = x + s * 0.58 * r - mastX
      cable(g, mastX, top - 1, mz, dx, roof - top, 2.25, 0.066, iron)
      g.box(mastX + dx, roof, mz, 1.22, 1.55, 1.2, trim, safety)
    }
  }
  // An occasional suspended cleaning rig on the face visible from the street.
  if (rand() < 0.53 && h > 127) {
    const px = x + side * (r - corner - 4)
    const pz = z + b + 3.43
    const y = h - 0.52 * length
    g.box(px, y, pz, 7.36, 1.53, 2.4, trim, safety)
    for (const s of [-1, 1]) {
      g.box(px + 2.89 * s, h, pz - 3, 0.62, 1.34, 8, trim, silver)
      g.box(px + 2.89 * s, y, pz, 0.106, h - y + 0.9, 0.11, trim, iron)
      g.box(px + 2.89 * s, y + 1.63, pz, 0.29, 0.45, 0.28, lamp, [1, 0.247, 0.015])
    }
    g.box(px, y + 1.83, pz + 1, 7.11, 0.12, 0.17, trim, silver)
  }
}

// Orient each frame to the screen basis in the XZ plane.
export function mounting(g, a, b, c, phase, tint) {
  g.phase = phase
  const span = Math.hypot(b[0] - a[0], b[2] - a[2])
  const h = c[1] - a[1]
  const x = (b[0] + a[0]) * 0.5,
    z = (b[2] + a[2]) * 0.5
  const dx = (b[0] - a[0]) / span,
    dz = (b[2] - a[2]) / span
  function bar(u, v, inset, w, height, d, m, color) {
    g.box(
      x + dx * u + dz * inset,
      a[1] + v,
      z + dz * u - dx * inset,
      dx ? w : d,
      height,
      dx ? d : w,
      m,
      color,
    )
  }
  bar(0, -0.43, 0.49, span + 0.92, h + 0.86, 0.81, trim, iron)
  for (const s of [-1, 1]) {
    bar(s * (span * 0.5 + 0.27), -0.71, 0.21, 0.56, h + 1.39, 0.65, trim, silver)
    bar(s * span * 0.39, -0.63, 1.51, 0.44, 0.46, 3.26, trim, silver)
    bar(s * span * 0.39, h + 0.16, 1.51, 0.44, 0.46, 3.26, trim, silver)
    bar(s * (span * 0.5 + 0.32), h * 0.51, -0.14, 0.097, h * 0.39, 0.17, lamp, tint)
  }
  bar(0, -0.91, 0.54, span + 1.22, 0.39, 1.53, trim, iron)
}

// Animated steam is emitted only from a cooling stack. Its base stays in
// world space. Higher up the air carries it downwind across the rooftop.
export function steam(vents, material, originZ = 0) {
  const pos = [],
    uv = [],
    tint = [],
    index = []
  for (const [x, y, z, phase, accent] of vents) {
    const j = pos.length / 3
    for (const [u, v] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ]) {
      pos.push(x, y, z - originZ)
      uv.push(u, v)
      tint.push(...accent, phase)
    }
    index.push(j, j + 1, j + 2, j, j + 2, j + 3)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setAttribute('tint', new T.Float32BufferAttribute(tint, 4))
  geo.setIndex(index)
  const cloud = new T.Mesh(geo, material)
  cloud.renderOrder = 4
  return cloud
}

export function plumeMaterial(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec4 tint;
      varying vec4 source;
      varying vec2 st;
      varying float range;
      uniform float t;
      void main(){
        st=uv;
        source=tint;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        range=length(mv.xyz);
        float h=26.+tint.a*28.;
        float wind=sin(position.z*1.35+t*.16)*7.+12.;
        mv.xy+=vec2((uv.x-.5)*h*.96+uv.y*wind,uv.y*h);
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: `
      varying vec4 source;
      varying vec2 st;
      varying float range;
      uniform sampler2D wave;
      uniform float wet,t,day;
      uniform vec3 haze;
      void main(){
        vec2 p=st;
        vec2 uv=vec2(p.x*7.,(p.y-t*.081)*5.)/128.+source.a;
        float large=texture2D(wave,uv).b;
        float small=texture2D(wave,uv*2.7+vec2(.17,t*.003)).b;
        float grain=texture2D(wave,uv*6.-t*.007).b;
        float noise=.55*large+.29*small+.16*grain;
        float x=p.x-.5+(.21*large-.1)*p.y+.014*sin(t*1.46-p.y*10.);
        float core=exp(-x*x/(.0014+p.y*p.y*.092));
        float steam=core*smoothstep(0.,.04,p.y)*(1.-smoothstep(.15,.96,p.y));
        float fog=steam*smoothstep(.15,.85,noise)*(.34+.096*wet);
        vec3 tone=haze*haze*1.09+source.rgb*source.rgb*.36*exp(-p.y*6.);
        tone+=vec3(.118,.151,.239)*(.44+.58*noise);
        float fade=smoothstep(.0,.053,min(p.x,1.-p.x))*(1.-smoothstep(215.,459.,range));
        gl_FragColor=vec4(tone,fade*fog);
      }`,
  })
}
