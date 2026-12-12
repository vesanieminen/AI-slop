import * as T from 'three'

export const districts = [
  { id: 'neon', name: 'Neon Heights', focus: 1264, rain: 0.42, color: '#6edbff', defaultSky: 'storm' },
  { id: 'bay', name: 'Echo Harbor', focus: 1225, rain: 0, color: '#76e4ff' },
  { id: 'shrine', name: 'Sky Shrine', focus: 777, rain: 0.22, color: '#ff70b3' },
  { id: 'spire', name: 'Solstice', focus: 974, rain: 0, color: '#ffb57d' },
]
// The chase arm keeps even the tail several metres from the lens. Spend
// depth precision on the skyline and thin trim in both the view and probe.
export const nearPlane = 2.5
// Radius of the streamed city in metres for each adaptive GPU tier.
export const ranges = [1350, 2250, 3560, 5400]
export const modes = ['local', 'night', 'storm', 'dusk']
export function rainfall(index, mode) {
  return [districts[index].rain, 0.025, 1, 0][mode]
}
export const clamp = T.MathUtils.clamp
export const mix = T.MathUtils.lerp
export const smooth = T.MathUtils.damp
export function random(seed) {
  return () => {
    seed |= 0
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}
export function dispose(scene, preserveScene = false) {
  scene.traverse((obj) => {
    if (obj.isInstancedMesh) obj.dispose()
    obj.geometry?.dispose()
    obj.material?.dispose()
  })
  if (!preserveScene) scene.clear()
  else {
    // Drop old texture listeners as well. Cached source images stay in
    // memory and Three uploads them again on first use after restoration.
    for (const task of textures.values())
      task.then(
        (t) => t.dispose(),
        () => {},
      )
  }
}

const textures = new Map()
export function texture(id) {
  if (!textures.has(id)) {
    const task = new T.TextureLoader().loadAsync('./assets/' + id + '.webp')
    task.catch(() => textures.delete(id))
    textures.set(id, task)
  }
  return textures.get(id)
}

export const vertex = /* glsl */ `
  varying vec2 vUv;
  void main(){
    vUv=uv;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`

export function panel(positions, material) {
  const geo = new T.BufferGeometry()
  geo.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      positions.flatMap((p) => p.toArray()),
      3,
    ),
  )
  geo.setAttribute('uv', new T.Float32BufferAttribute([0, 1, 1, 1, 1, 0, 0, 0], 2))
  geo.setIndex([0, 3, 2, 2, 1, 0])
  return new T.Mesh(geo, material)
}

// Narrow additive cores and wide falloff share a draw call, including moving lights.
export class Lights extends T.Points {
  constructor(count) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.BufferAttribute(new Float32Array(count * 3), 3))
    geo.setAttribute('tint', new T.BufferAttribute(new Float32Array(count * 3), 3))
    geo.setAttribute('diameter', new T.BufferAttribute(new Float32Array(count), 1))
    super(
      geo,
      new T.ShaderMaterial({
        uniforms: { pixels: { value: 1 } },
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        vertexShader: `
        attribute vec3 tint;
        attribute float diameter;
        varying vec3 vTint;
        uniform float pixels;
        void main(){
          vec4 mv=modelViewMatrix*vec4(position,1.);
          gl_Position=projectionMatrix*mv;
          float size=diameter*(pixels*projectionMatrix[1][1])/max(.5,-mv.z);
          gl_PointSize=clamp(size,3.,256.);
          vTint=tint*min(1.,size*.33);
        }`,
        fragmentShader: `
        varying vec3 vTint;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          float r=length(uv);
          float core=12.*exp(-r*r*180.);
          float halo=.18*pow(max(0.,1.-r),3.)+.14*exp(-abs(uv.y)*40.-abs(uv.x)*4.);
          gl_FragColor=vec4((core+halo)*vTint*vTint,1.);
        }`,
      }),
    )
    this.frustumCulled = false
    this.renderOrder = 6
    this.n = 0
  }
  addLight(p, d, c, k = 1) {
    const a = this.geometry.attributes
    if (this.n >= a.position.count) return
    a.position.setXYZ(this.n, p.x, p.y, p.z)
    a.tint.setXYZ(this.n, c[0] * k, c[1] * k, c[2] * k)
    a.diameter.setX(this.n++, d)
  }
  flush(height) {
    this.material.uniforms.pixels.value = height * 0.5
    this.geometry.setDrawRange(0, this.n)
    for (const attr of Object.values(this.geometry.attributes)) {
      attr.clearUpdateRanges()
      attr.addUpdateRange(0, this.n * attr.itemSize)
      attr.needsUpdate = true
    }
    this.n = 0
  }
}

export const colors = {
  red: [1, 0.025, 0.07],
  blue: [0.12, 0.64, 1],
  gold: [1, 0.5, 0.16],
  white: [0.8, 0.93, 1],
  pink: [1, 0.04, 0.32],
}
