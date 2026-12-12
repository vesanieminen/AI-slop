import * as T from 'three'
import { radiometry, brdf } from './optics.js'
import { random } from './world.js'

const iron = [0.16, 0.183, 0.249],
  gray = [0.39, 0.463, 0.512],
  enamel = [0.91, 0.891, 0.84],
  navy = [0.069, 0.125, 0.19],
  oxide = [0.74, 0.19, 0.076]
const amber = [1.49, 0.72, 0.24],
  ice = [0.37, 1.08, 1.46],
  red = [1.48, 0.028, 0.08],
  green = [0.03, 1.19, 0.51],
  gilt = [0.94, 0.696, 0.35]
const Y = new T.Vector3(0, 1, 0)

// A shared vertex layout for the passing vehicles. Bake small fittings
// into the hull so the whole ship or carriage only consumes one draw call.
class Model {
  points = []
  normals = []
  attributes = []
  indices = []
  shape(geometry, x, y, z, color, rough = 0.41) {
    const base = this.points.length / 3
    const pos = geometry.getAttribute('position'),
      normals = geometry.getAttribute('normal')
    for (let i = 0; i < pos.count; i++) {
      this.points.push(pos.getX(i) + x, pos.getY(i) + y, pos.getZ(i) + z)
      this.normals.push(normals.getX(i), normals.getY(i), normals.getZ(i))
      this.attributes.push(...color, rough)
    }
    const index = geometry.index?.array
    for (let i = 0; i < (index?.length ?? pos.count); i++) this.indices.push(base + (index?.[i] ?? i))
    geometry.dispose()
  }
  box(x, y, z, w, h, d, c = iron, rough = 0.41) {
    this.shape(new T.BoxGeometry(w, h, d), x, y, z, c, rough)
  }
  oval(x, y, z, w, h, d, c = iron, rough = 0.39, steps = 16) {
    this.shape(
      new T.SphereGeometry(1, steps, Math.floor(steps / 2)).scale(w / 2, h / 2, d / 2),
      x,
      y,
      z,
      c,
      rough,
    )
  }
  bar(a, b, width, c = gray, rough = 0.36, end = width) {
    const v = new T.Vector3().subVectors(b, a)
    const center = new T.Vector3().addVectors(a, b).multiplyScalar(0.5)
    const dir = new T.Quaternion().setFromUnitVectors(Y, v.clone().normalize())
    this.shape(
      new T.CylinderGeometry(end * 0.5, width * 0.5, v.length(), 6).applyQuaternion(dir),
      ...center,
      c,
      rough,
    )
  }
  beam(x, y, z, dx, dy, dz, w, color, rough, tip) {
    this.bar(new T.Vector3(x, y, z), new T.Vector3(x + dx, y + dy, z + dz), w, color, rough, tip)
  }
  lamp(x, y, z, w, h, d, c = ice) {
    this.box(x, y, z, w, h, d, c, -1)
  }
  // Loft a sequence of eight-sided transverse ship frames. Positive Z aft.
  body(stations, c) {
    const pos = [],
      index = []
    for (const [z, r, low, top] of stations) {
      const o = pos.length / 3
      for (const [dx, dy] of [
        [-1, 1],
        [-1, 0.61],
        [-0.81, 0.16],
        [-0.53, 0],
        [0.53, 0],
        [0.81, 0.16],
        [1, 0.61],
        [1, 1],
      ])
        pos.push(r * dx, low + (top - low) * dy, z)
      if (!o) continue
      for (let j = 0; j < 8; j++) {
        const a = o + j,
          b = o + ((j + 1) % 8)
        index.push(a, a - 8, b - 8, a, b - 8, b)
      }
    }
    const end = pos.length / 3 - 8
    for (let i = 1; i < 7; i++) index.push(0, i + 1, i, end, end + i, end + i + 1)
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    geometry.setIndex(index)
    geometry.computeVertexNormals()
    this.shape(geometry, 0, 0, 0, c)
  }
  geometry() {
    const geo = new T.BufferGeometry()
    const attr = (name, data, size = 3) => geo.setAttribute(name, new T.Float32BufferAttribute(data, size))
    attr('position', this.points)
    attr('normal', this.normals)
    attr('finish', this.attributes, 4)
    geo.setIndex(this.indices)
    geo.computeBoundingSphere()
    return geo
  }
}

function ship() {
  const m = new Model()
  const r = random(2159)
  const frames = [
    [-23, 0.22, -0.72, 4.14],
    [-20, 2.52, -1, 3.8],
    [-15, 4.69, -1, 3.01],
    [-11, 5.54, -1, 2.91],
    [13, 5.54, -1, 2.91],
    [20, 5.22, -1, 3.17],
    [22, 4.12, -1, 3.28],
  ]
  m.body(frames, navy)
  m.body(
    frames.map(([z, w]) => [z, w + 0.08, 0.22, 1.07]),
    oxide,
  )
  m.body(
    frames.map(([z, w, , top]) => [z, w + 0.21, top - 0.24, top]),
    gray,
  )
  for (const s of [-1, 1]) {
    for (let j = 0; j < frames.length - 1; j++) {
      const [z0, a, , y0] = frames[j],
        [z1, b, , y1] = frames[j + 1]
      m.beam(s * a, y0 + 0.72, z0, s * (b - a), y1 - y0, z1 - z0, 0.091, enamel)
      const n = Math.ceil((z1 - z0) / 3)
      for (let i = 0; i < n; i++)
        m.beam(
          s * T.MathUtils.lerp(a, b, i / n),
          T.MathUtils.lerp(y0, y1, i / n),
          T.MathUtils.lerp(z0, z1, i / n),
          0,
          0.76,
          0,
          0.063,
          enamel,
        )
    }
    for (let k = 0; k < 8; k++) {
      m.box(s * 5.58, 2, -11 + k * 3.71, 0.26, 1.64, 0.74, iron)
      m.lamp(s * 5.71, 2.72, -11 + k * 3.71, 0.1, 0.24, 0.63, k % 2 ? amber : ice)
    }
    m.lamp(s * 5, 7.36, 11, 0.48, 0.48, 0.61, s > 0 ? green : red)
  }
  const paint = [oxide, gray, [0.094, 0.27, 0.39], [0.83, 0.412, 0.092], navy]
  for (let row = 0; row < 4; row++)
    for (let col = -1; col <= 1; col++) {
      const x = col * 2.88,
        z = -11 + row * 5.8
      const n = 1 + Math.floor(r() * 2.61)
      for (let j = 0; j < n; j++) {
        const y = 4.07 + j * 2.24
        const color = paint[Math.floor(r() * paint.length)]
        m.box(x, y, z, 2.79, 2.21, 5.67, color, 0.59)
        m.box(
          x,
          y + 1.11,
          z,
          2.73,
          0.11,
          5.64,
          color.map((a) => a * 1.41),
        )
        for (const k of [-1, 1]) m.box(x + k * 0.91, y, z + 2.86, 0.13, 2.23, 0.08, gray)
        if (col !== 0)
          for (let k = 0; k < 11; k++)
            m.box(
              x + col * 1.39,
              y,
              z - 2.44 + k * 0.488,
              0.08,
              2.08,
              0.116,
              color.map((a) => a * 0.68),
            )
      }
    }
  // Deckhouse, engine stack, port lights, radar mast and cargo crane.
  m.box(0, 5.4, 14.4, 8.35, 5.67, 9.23, enamel)
  m.box(0, 8.83, 12.8, 9.86, 3.12, 6.43, enamel)
  m.box(0, 10.48, 12.8, 10.22, 0.44, 6.88, iron)
  for (let j = 0; j < 3; j++) {
    const y = 4.76 + j * 2.16
    for (let i = -3; i <= 3; i++)
      m.lamp(i * 1.12, y, j === 2 ? 16.1 : 19.1, 0.89, 1, 0.28, j === 2 || i % 3 ? amber : ice)
    for (const s of [-1, 1]) {
      const x = s * (j === 2 ? 4.95 : 4.19)
      for (let k = 0; k < 4; k++) m.lamp(x, y, 10.5 + k * 1.71, 0.12, 0.92, 1.14, k % 3 ? amber : ice)
      m.box(x, y - 0.8, 13.8, 0.89, 0.26, 9.38, gray)
    }
  }
  m.box(0, 10.24, 17.6, 2.64, 4, 2.15, oxide)
  m.box(0, 12.3, 17.6, 2.81, 0.91, 2.22, iron)
  m.beam(0, 10.6, 11, 0, 6.8, 0, 0.44, gray, 0.38, 0.1)
  m.box(0, 14.9, 11, 3.3, 0.24, 0.19, enamel)
  m.box(0, 12.99, 11, 4.2, 0.23, 0.49, enamel)
  m.lamp(0, 17.54, 11, 0.31, 0.38, 0.31, red)
  m.lamp(0, 8.44, 11, 10.22, 0.18, 2.69, amber)
  m.beam(0, 3, -16, 0, 9.17, 0, 0.63, gilt)
  m.beam(0, 9, -16, -1.7, 1.9, 10, 0.53, gilt)
  m.beam(0, 12.2, -16, -1.7, -1.32, 10, 0.075, iron)
  return m.geometry()
}

function liner() {
  const m = new Model()
  m.oval(0, 0, 0, 24, 23, 108, [0.814, 0.733, 0.586], 0.25, 44)
  // Brass hoops follow the envelope, with a seam and a line of portholes
  // beneath each promenade deck. The fins carry aircraft navigation lights.
  for (let k = -5; k <= 5; k++) {
    const z = k * 8.46,
      span = Math.sqrt(1 - (z / 54) ** 2)
    const hoop = new T.TorusGeometry(12 * span, k % 3 ? 0.14 : 0.43, 5, 32)
    m.shape(hoop.scale(1, 0.964, 1), 0, 0, z, k % 3 ? gray : gilt, 0.23)
  }
  m.oval(0, -10, 2, 13, 7.4, 58, iron)
  m.oval(0, -11.2, 0, 13.2, 3.1, 55, gilt, 0.21)
  for (const s of [-1, 1]) {
    const fin = new T.BoxGeometry(1.37, 14, 18)
    m.shape(fin.rotateX(-s * 0.41), 0, s * 7.9, 44, navy)
    m.lamp(0, s * 14.1, 45, 1.54, 0.56, 7, s === 1 ? red : ice)
    m.box(s * 9.2, 0, 43, 12, 1.68, 13, navy)
    m.lamp(s * 15.3, 0, 43, 0.4, 0.53, 7.1, s > 0 ? green : red)
    for (let j = -13; j <= 13; j++) {
      const span = Math.sqrt(1 - (j / 16) ** 2)
      m.lamp(s * 6.51 * span, -10.65, j * 1.62, 0.65, 1.17, 1.22, j % 8 ? amber : ice)
      m.box(s * 11.88 * span, 0, j * 3.33, 0.68, 1.02, 3.62, iron)
      m.lamp(s * 12.23 * span, 0.09, j * 3.33, 0.46, 0.39, 3.44, amber)
    }
    for (const z of [-18, 17]) {
      m.beam(s * 3, -11, z, s * 8, -2, 0, 1.34, iron)
      m.oval(s * 10, -13, z, 6, 6, 15, gray)
      m.lamp(s * 10, -13, z + 6.78, 3.22, 3.22, 1.89, ice)
    }
  }
  m.lamp(0, 11.67, 4, 0.83, 0.77, 1.61, red)
  return m.geometry()
}

function commuter() {
  const m = new Model()
  m.box(0, 2.1, 0, 18.43, 3.17, 3.6, enamel)
  m.box(0, 2.6, 0, 18.51, 1.82, 3.68, navy, 0.22)
  m.box(0, 0.63, 0, 18.1, 0.63, 3.41, iron)
  m.box(0, 3.88, 0, 18.16, 0.51, 3.3, gray)
  m.box(0, 4.2, 0, 8.17, 0.69, 2.11, iron)
  for (let i = -6; i <= 6; i++) m.box(i * 0.57, 4.58, 0, 0.36, 0.15, 1.96, gray)
  for (const s of [-1, 1]) {
    m.lamp(0, 1.44, s * 1.82, 18.44, 0.19, 0.09, ice)
    for (let i = -5; i <= 5; i++) {
      if (Math.abs(i) === 3) {
        m.box(i * 1.57, 2.19, s * 1.89, 1.47, 2.99, 0.16, gray)
        m.box(i * 1.57, 2.19, s * 1.98, 0.084, 2.89, 0.09, iron)
        for (const j of [-1, 1]) m.lamp(i * 1.57 + j * 0.366, 2.51, s * 1.99, 0.5, 1.17, 0.06, ice)
      } else {
        m.lamp(i * 1.57, 2.58, s * 1.87, 1.39, 1.37, 0.11, i % 4 ? [0.953, 0.666, 0.354] : [0.75, 0.93, 1])
        m.box(i * 1.57 - 0.29, 2.17, s * 1.93, 0.44, 0.55, 0.09, navy)
        m.oval(i * 1.57 - 0.29, 2.54, s * 1.95, 0.36, 0.41, 0.13, navy, 0.46, 6)
      }
    }
    m.box(s * 9.36, 2.2, 0, 0.43, 2.78, 2.89, iron)
    m.lamp(s * 9.59, 2.5, 0, 0.11, 1.15, 2.31, ice)
    m.box(s * 6, 0.5, 0, 3.17, 1, 3.61, iron)
    for (const j of [-1, 1]) m.lamp(s * 9.7, 1.4, j * 1.04, 0.16, 0.28, 0.63, s > 0 ? ice : red)
  }
  return m.geometry()
}

const models = new Map()
export function model(type) {
  if (!models.has(type)) models.set(type, { ship, liner, commuter }[type]())
  return models.get(type)
}

export function paint(panorama, uniforms, display = false) {
  return new T.ShaderMaterial({
    uniforms: {
      fade: { value: 1 },
      clock: uniforms.t,
      reflectionMap: { value: panorama },
      daylight: uniforms.day ?? { value: 0 },
      mistColor: uniforms.haze ?? { value: new T.Vector3(0.11, 0.24, 0.34) },
    },
    defines: display ? { OVERLOOK: 1 } : {},
    vertexShader: `
    attribute vec4 finish;
    varying vec4 coatingData;
    varying vec3 world,norm,local;
    void main(){
      coatingData=finish;local=position;
      mat4 transform=modelMatrix;
      #ifdef USE_INSTANCING
      transform=transform*instanceMatrix;
      #endif
      world=(transform*vec4(position,1.)).xyz;
      norm=normalize(mat3(transform)*normal);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader:
      radiometry +
      brdf +
      /* glsl */ `
    varying vec4 coatingData;
    varying vec3 world,norm,local;
    uniform sampler2D reflectionMap;
    uniform float clock,daylight,fade;
    uniform vec3 mistColor;
    void main(){
      vec4 color=coatingData;
      vec3 n=normalize(norm),eye=normalize(cameraPosition-world);
      vec3 l=normalize(vec3(.21,.56,-.92));
      float u=max(dot(n,l),0.);
      vec3 reflected=reflect(-eye,n);
      vec2 uv=vec2(atan(reflected.x,-reflected.z)*.159+.5,.5+.28*reflected.y);
      vec3 env=texture2D(reflectionMap,uv).rgb;
      float rough=abs(color.a);
      vec3 coating=envBRDF(vec3(.086)+.32*color.rgb*color.rgb,rough,max(0.,dot(n,eye)));
      float fleck=.84+.16*fract(sin(dot(floor(local*17.),vec3(19.77,141.31,46.84)))*23738.);
      vec3 linear=radiance(color.rgb*.66)*fleck*(.21+daylight*.32+.74*u);
      linear+=coating*radiance(env)*.89;
      linear+=highlight(n,eye,l,vec3(.11),rough)*mix(vec3(.55,.79,1.14),vec3(1.,.62,.24),daylight);
      if(color.a<0.)linear=radiance(color.rgb)*(.89+.11*cos(clock*3.6+local.x*.36));
      #ifndef OVERLOOK
      float distance=length(cameraPosition-world);
      linear=mix(linear,radiance(mistColor),1.-exp(-distance*.0011));
      float cut=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      if(cut<smoothstep(471.,699.,distance))discard;
      gl_FragColor=vec4(linear,1.);
      #else
      gl_FragColor=vec4(linear,fade);
      #endif
    }`,
  })
}
