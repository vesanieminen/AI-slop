import * as T from 'three'
import { random } from './world.js'

// One continuous, curved petal with a cleft in the wide end. Each instance
// tumbles about two axes while the gust carries it away from the shrine.
function petals(scene, clock) {
  const g = new T.InstancedBufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [
        0, 0, -0.9, -0.52, 0.22, -0.19, -0.58, 0.31, 0.4, -0.27, 0.19, 0.81, 0, 0.19, 0.63, 0.27, 0.19,
        0.81, 0.58, 0.31, 0.4, 0.52, 0.22, -0.19, 0, -0.142, 0.1,
      ],
      3,
    ),
  )
  const indices = []
  for (let i = 0; i < 8; i++) indices.push(8, i, (i + 1) % 8)
  g.setIndex(indices)
  const count = 2482,
    r = random(314159)
  g.setAttribute('seed', new T.InstancedBufferAttribute(Float32Array.from({ length: count * 4 }, r), 4))
  g.instanceCount = count
  const material = new T.ShaderMaterial({
    uniforms: { clock },
    side: T.DoubleSide,
    transparent: true,
    depthWrite: false,
    forceSinglePass: true,
    vertexShader: /*glsl*/ `
   uniform float clock;
   attribute vec4 seed;
   varying vec3 tint;
   varying float opacity;
   mat2 rot(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
   void main(){
     float phase=seed.w*74.;
     float spin=clock*(1.84+seed.z*2.7)+phase;
     vec3 offset=vec3(-2.87,-1.47-.95*seed.x,.88)*clock;
     offset+=vec3(cos(spin*.52),.4*sin(spin*.88),.65*sin(spin*.362));
     vec3 center=mod(42.*seed.xyz+offset-cameraPosition,42.)-21.;
     vec3 petal=position*(.024+.044*seed.w);
     petal.xz=rot(spin)*petal.xz;
     petal.yz=rot(spin*.71)*petal.yz;
     float light=.6+.4*abs(sin(spin));
     tint=mix(vec3(1.,.026,.295),vec3(2.4,.69,.97),seed.z)*light;
     opacity=smoothstep(.86,3.8,length(center))*(1.-smoothstep(14.,21.,length(center)));
     gl_Position=projectionMatrix*viewMatrix*vec4(center+cameraPosition+petal,1.);
   }`,
    fragmentShader: `
    varying float opacity;
    varying vec3 tint;
    void main(){gl_FragColor=vec4(tint,opacity*.89);}
  `,
  })
  const mesh = new T.Mesh(g, material)
  mesh.renderOrder = 13
  mesh.frustumCulled = false
  scene.add(mesh)
  return (_s, _t, tier) => {
    g.instanceCount = tier ? count : 1190
  }
}

function seabird() {
  const geo = new T.BufferGeometry()
  const vertices = [],
    colors = []
  const wing = [0.37, 0.446, 0.519],
    black = [0.035, 0.051, 0.072],
    white = [0.86, 0.94, 1]
  const tri = (a, b, c, color) => {
    vertices.push(...a, ...b, ...c)
    colors.push(...color, ...color, ...color)
  }
  const fan = (a, b, c, d, color) => {
    tri(a, b, c, color)
    tri(c, d, a, color)
  }
  const front = [0, 0.045, -0.54],
    top = [0, 0.11, -0.06],
    low = [0, -0.079, -0.04],
    tail = [0, 0.02, 0.317]
  for (const s of [-1, 1]) {
    const side = [0.106 * s, 0.02, -0.05]
    tri(front, side, top, white)
    tri(front, low, side, white)
    tri(top, side, tail, wing)
    tri(low, side, tail, white)
    tri(tail, [0, 0.02, 0.55], [s * 0.14, 0.021, 0.5], wing)
    tri([0, 0.021, 0.19], tail, [s * 0.14, 0.021, 0.5], wing)
    const A = [s * 0.57, 0.087, -0.17],
      B = [s * 0.55, 0.062, 0.088]
    const C = [s * 0.81, 0.04, 0.027],
      D = [s * 0.75, 0.04, 0.12]
    fan([0, 0.06, -0.18], A, B, [0, 0.07, 0.17], wing)
    fan(A, C, D, B, white)
    tri(C, [s * 1.03, -0.01, 0.236], D, black)
    tri(C, [s * 0.975, -0.023, 0.276], [s * 0.669, 0.024, 0.135], black)
  }
  geo.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geo.setAttribute('tone', new T.Float32BufferAttribute(colors, 3))
  return geo
}

function flock(scene, road, clock, harbor) {
  const count = 29,
    r = random(94731)
  const geo = seabird()
  const keys = Array.from({ length: count }, () => [r(), r(), r()])
  geo.setAttribute(
    'beat',
    new T.InstancedBufferAttribute(
      Float32Array.from(keys, (k) => k[1]),
      1,
    ),
  )
  const material = new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { clock },
    vertexShader: /*glsl*/ `
    attribute float beat;
    attribute vec3 tone;
    uniform float clock;
    varying vec3 tint;
    void main(){
      vec3 p=position;
      float phase=beat*191.+clock*(7.1+beat*2.4);
      float shoulder=max(0.,abs(p.x)-.123);
      float flap=smoothstep(-.44,.2,sin(clock*1.3+beat*189.));
      float angle=(sin(phase-shoulder*1.71)*flap*.81)+.08;
      p.x-=sign(p.x)*shoulder*(1.-cos(angle));
      p.y+=shoulder*sin(angle);
      vec4 view=modelViewMatrix*instanceMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*view;
      tint=tone*(.3+.24*abs(sin(angle)));
    }
   `,
    fragmentShader: `
    varying vec3 tint;
    void main(){gl_FragColor=vec4(tint,1.);}
   `,
  })
  const flock = new T.InstancedMesh(geo, material, count)
  flock.frustumCulled = false
  flock.layers.enable(2)
  scene.add(flock)
  const obj = new T.Object3D()
  return (s, t) => {
    const rel = T.MathUtils.euclideanModulo(163 + 7.13 * t - s + 322, 644) - 322
    const center = s + rel
    for (const [j, [a, b, c]] of keys.entries()) {
      const d = center + (a - 0.5) * 68
      const phase = t * 0.54 + a * 0.84 + 0.72
      const base = harbor ? 67 : road.height(d) - 24
      const X = road.x(d) + 25 * Math.sin(phase) + (c - 0.5) * 22
      const Y = base + 6 * Math.cos(phase) + 13 * b + 2 * Math.sin(t * 0.51 + c * 5)
      obj.position.set(X, Y, -d)
      obj.rotation.set(0.066 * Math.cos(t + c), -0.83 * Math.cos(phase), 0.32 * Math.sin(phase), 'YXZ')
      obj.scale.setScalar((0.76 + 0.38 * c) * (1 - T.MathUtils.smoothstep(Math.abs(rel), 232, 320)))
      obj.updateMatrix()
      flock.setMatrixAt(j, obj.matrix)
    }
    flock.instanceMatrix.needsUpdate = true
  }
}

export function wildlife(scene, road, district, u) {
  if (district === 2) return petals(scene, u.t)
  if (district === 1 || district === 3) return flock(scene, road, u.t, district === 1)
}
