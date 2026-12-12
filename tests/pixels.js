import * as T from 'three'
import { avenue, block, length } from '../src/blocks.js'
import { cityMaterial } from '../src/lighting.js'
import { spirit } from '../src/spirits.js'
import { nearPlane } from '../src/world.js'

// Read before bloom and tone mapping. An overflow from one tiny fin triangle
// can contaminate a whole rectangle of pixels after the blur is upsampled.
function highlights(renderer) {
  const w = 288,
    h = 230
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(54, w / h, nearPlane, 6800)
  const frame = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples: 4 })
  const pixels = new Uint16Array(w * h * 4)
  const peaks = []
  for (const id of [1, 3]) {
    const model = spirit(id)
    model.scale.setScalar(35)
    scene.add(model)
    let peak = 0
    for (let i = 0; i < 12; i++) {
      const t = i * 0.211 + 0.1
      model.tick(t)
      camera.position
        .set(0.9 * Math.sin(t * 0.58), 0.56 * Math.cos(t * 1.41), 2.02 + 1.23 * Math.sin(t * 0.321) ** 2)
        .multiplyScalar(35)
      camera.lookAt(0, 0, 0)
      renderer.setRenderTarget(frame)
      renderer.render(scene, camera)
      renderer.readRenderTargetPixels(frame, 0, 0, w, h, pixels)
      // In half floats the magnitude bits sort monotonically, with infinity
      // and NaNs above all finite values.
      for (const channel of pixels) peak = Math.max(peak, channel & 0x7fff)
    }
    peaks.push(T.DataUtils.fromHalfFloat(peak))
    scene.remove(model)
    model.traverse((o) => {
      o.geometry.dispose()
      o.material.dispose()
    })
  }
  frame.dispose()
  return peaks
}

// Compare the window mask with and without the backing wall. Use the actual
// generated Neon Heights tower and projection shader at three route offsets.
function facade(renderer) {
  const w = 192,
    h = 224
  const frame = new T.WebGLRenderTarget(w, h)
  const pixels = new Uint8Array(w * h * 4)
  const camera = new T.PerspectiveCamera(28, w / h, nearPlane, 6800)
  const scene = new T.Scene()
  const seed = 124828,
    road = avenue(seed, 0)
  const tower = road.plan.sites.find((site) => site.kind === 'ward')
  road.plan.covers = () => true
  const reference = { value: 0 }
  const material = cityMaterial({ t: { value: 0 }, reference })
  material.fragmentShader = `
    flat varying float surface;
    uniform float reference;
    void main() {
      if(surface==26.)gl_FragColor=vec4(1.,0.,0.,1.);
      else if(surface==27. && reference<.5)gl_FragColor=vec4(0.,0.,1.,1.);
      else discard;
    }`
  function windowPixels(walls) {
    reference.value = walls ? 0 : 1
    renderer.setRenderTarget(frame)
    renderer.render(scene, camera)
    renderer.readRenderTargetPixels(frame, 0, 0, w, h, pixels)
    let count = 0
    for (let i = 0; i < pixels.length; i += 4) if (pixels[i]) count++
    return count
  }
  let covered = 0,
    missing = 0
  for (const id of [0, 52, 3001]) {
    const site = { ...tower, s: tower.s + id * length }
    road.plan.sections.set(id, [site])
    const { mesh, details } = block(id, { district: 0, seed, road, material })
    details.visible = false
    scene.add(mesh)
    const aim = new T.Vector3(site.x, site.h - 69, -site.s + site.d * 0.5)
    for (let i = 0; i < 8; i++) {
      camera.position.copy(aim).add(new T.Vector3(36 + i * 0.04, 31, 355 - i * 0.59))
      camera.lookAt(aim)
      const expected = windowPixels(false)
      covered += expected
      missing += Math.abs(expected - windowPixels(true))
    }
    scene.remove(mesh)
    mesh.geometry.dispose()
    details.geometry.dispose()
  }
  frame.dispose()
  material.dispose()
  return { covered, missing }
}

export function run() {
  const renderer = new T.WebGLRenderer()
  try {
    const peaks = highlights(renderer)
    const windows = facade(renderer)
    return { peaks, ...windows, error: renderer.getContext().getError() }
  } finally {
    renderer.dispose()
  }
}
