import * as T from 'three'
import { random, nearPlane } from './world.js'
import { hdrType } from './optics.js'

// A rolling six-face local environment map. Only purpose-built proxies and
// the sky are on layer 1. No vehicle can appear in its own reflection.
export class ReflectionProbe {
  camera = new T.CubeCamera(nearPlane, 6800)
  next = 0
  last = new T.Vector3()
  frame = 0
  capture(renderer, scene, origin, finish, state, sky) {
    const tier = state.tier ?? 2
    const size = [0, 128, 256, 512][tier]
    if (!size) {
      finish.probe.value = null
      finish.probeLod.value = 0
      this.dispose()
      return
    }
    const camera = this.camera
    const init = this.map?.width !== size
    if (init) {
      this.dispose()
      this.map = new T.WebGLCubeRenderTarget(size, {
        type: hdrType(renderer),
        generateMipmaps: true,
        minFilter: T.LinearMipMapLinearFilter,
      })
      camera.coordinateSystem = renderer.coordinateSystem
      camera.updateCoordinateSystem()
      camera.layers.set(1)
    }
    const reset = init || this.mode !== state.mode || this.last.distanceToSquared(origin) > 45 * 45
    if (!reset && tier === 1 && ++this.frame % 2) return
    this.mode = state.mode
    this.last.copy(origin)
    camera.position.copy(origin)
    camera.updateMatrixWorld()
    sky.position.copy(origin)
    const steps = reset ? 6 : [0, 1, 2, 3][tier]
    finish.probe.value = null
    for (let i = 0; i < steps; i++) {
      const index = [0, 1, 4, 5, 2, 3][this.next]
      this.map.texture.generateMipmaps = i === steps - 1
      renderer.setRenderTarget(this.map, index)
      renderer.render(scene, camera.children[index])
      this.next = (this.next + 1) % 6
    }
    finish.probe.value = this.map.texture
    finish.probeLod.value = Math.log2(size)
  }
  dispose() {
    this.map?.dispose()
    this.map = null
  }
}

// Encode periodic wave slopes rather than displacing the plane. The sum of
// two animated layers drifts continuously with no seams at block boundaries.
export function waveField() {
  const n = 128
  const pixels = new Uint8Array(n * n * 4)
  const rand = random(8102)
  const waves = Array.from({ length: 18 }, (_, i) => {
    const freq = 2 ** (1 + i / 4.6)
    return [
      Math.round((rand() - 0.5) * freq),
      Math.round((0.3 + rand()) * freq),
      rand() * 6.283,
      0.34 / Math.sqrt(freq),
    ]
  })
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      let a = 0,
        b = 0
      for (const [u, v, p, gain] of waves) {
        const slope = Math.sin(((x * u + y * v) * Math.PI * 2) / n + p) * gain
        a += (slope * u) / Math.hypot(u, v)
        b += (slope * v) / Math.hypot(u, v)
      }
      const idx = 4 * (y * n + x)
      pixels[idx] = T.MathUtils.clamp((0.5 + a * 1.3) * 255, 0, 255)
      pixels[idx + 1] = T.MathUtils.clamp((0.5 + b * 0.46) * 255, 0, 255)
      pixels[idx + 2] = rand() * 255
      pixels[idx + 3] = 255
    }
  const field = new T.DataTexture(pixels, n, n)
  field.wrapS = field.wrapT = T.RepeatWrapping
  field.generateMipmaps = true
  field.minFilter = T.LinearMipmapLinearFilter
  field.magFilter = T.LinearFilter
  field.needsUpdate = true
  return field
}

// The water plane is exact. On the elevated highway, use the local road
// tangent and blend into the environment probe as the road curves away.
export class GroundMirror {
  camera = new T.PerspectiveCamera()
  normal = new T.Vector3()
  direction = new T.Vector3()
  capture(renderer, scene, camera, sky, uniforms, state, road, harbor, s) {
    const tier = state.tier ?? 2
    const u = uniforms
    u.mirror.value = null
    u.hasMirror.value = 0
    if (!harbor && (tier === 0 || (tier === 1 && state.rainfall < 0.1))) return
    const width = Math.ceil(state.w * [0.28, 0.34, 0.47, 0.65][tier] * (harbor ? 1 : 0.8))
    const height = Math.max(1, Math.ceil((width * state.h) / state.w))
    if (!this.target) this.target = new T.WebGLRenderTarget(width, height, { type: hdrType(renderer) })
    this.target.setSize(width, height)
    const n = this.normal
    const py = harbor ? 26 : road.y(s)
    n.set(0, 1, harbor ? 0 : (road.y(s + 16) - road.y(s - 16)) / 32).normalize()
    const planeOffset = py * n.y - s * n.z
    const distance = n.dot(camera.position) - planeOffset
    if (distance <= 0.1) return
    const reflected = this.camera
    reflected.copy(camera)
    reflected.layers.set(1)
    reflected.layers.enable(2)
    reflected.position.addScaledVector(n, -2 * distance)
    const dir = camera.getWorldDirection(this.direction).reflect(n)
    reflected.up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(n).negate()
    reflected.lookAt(dir.add(reflected.position))
    reflected.updateMatrixWorld()
    u.clipSurface.value.set(n.x, n.y, n.z, -planeOffset)
    u.mirrorMatrix.value.multiplyMatrices(reflected.projectionMatrix, reflected.matrixWorldInverse)
    u.reflecting.value = 1
    sky.position.copy(reflected.position)
    renderer.setRenderTarget(this.target)
    renderer.render(scene, reflected)
    sky.position.copy(camera.position)
    u.reflecting.value = 0
    u.hasMirror.value = 1
    u.mirror.value = this.target.texture
  }
  dispose() {
    this.target?.dispose()
    this.target = null
  }
}
