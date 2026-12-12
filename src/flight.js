import * as T from 'three'
import { clamp, mix, random, colors, Lights, Rain, dispose, texture } from './world.js'
import { makeSigns } from './signage.js'
import { flyer, engineLights } from './traffic.js'
import { avenue, block, length } from './blocks.js'
import { cityMaterial, skyMesh, postProcessing } from './lighting.js'
import { nextGate } from './landmarks.js'

function convoy(scene, road, lights, seed, district) {
  const rand = random(seed)
  const point = new T.Vector3()
  const traffic = Array.from({ length: district === 1 ? 0 : 293 }, (_, i) => ({
    start: rand() * 1060,
    lane: (2.1 + 4.3 * (i % 4)) * (i % 3 ? -1 : 1),
    speed: 14 + rand() * 9,
    tint: i % 3 ? (rand() > 0.24 ? colors.red : colors.gold) : colors.white,
  }))
  const drones = Array.from({ length: 22 }, (_, i) => {
    const ship = flyer(i % 3)
    const lane = i % 2 ? 1 : -1
    const scale = i % 5 ? 1 : 1.75
    ship.scale.setScalar(scale)
    scene.add(ship)
    return {
      ship,
      lane,
      start: i === 0 ? 90 : rand() * 960,
      x: (9 + rand() * 28) * lane,
      y: i === 0 ? 100 : 38 + rand() * 170,
      speed: i === 0 ? 23 : lane > 0 ? -(22 + rand() * 23) : 17 + rand() * 24,
    }
  })
  return function move(distance, t, passBy, day) {
    for (const car of traffic) {
      const offset = (car.start + t * car.speed * Math.sign(-car.lane) - distance) % 1060
      const d = ((offset + 1060) % 1060) - 30
      if (d < 0 || d > 920) continue
      const s = d + distance
      const k = clamp(1.3 - d * 0.0014, 0, 1)
      point.set(road.x(s) + car.lane, road.y(s) + 1.2, -s)
      lights.addLight(point, 6, car.tint, k)
      point.y -= 0.91
      point.z += 1.2
      lights.addLight(point, 9, car.tint, 0.26 * k)
    }
    for (const [i, v] of drones.entries()) {
      const offset = (v.start + t * v.speed - distance) % 960
      const d = ((offset + 960) % 960) - 30
      const ship = v.ship
      ship.visible = d > -14 && d < 880
      if (!ship.visible) continue
      const s = distance + d
      const x = road.x(s) + v.x
      let y = road.y(s) + v.y + Math.sin(t * 0.57 + i) * 5
      // Fliers in the upper lanes steer through the air corridor at each gate.
      if (district !== 1) {
        const gate = nextGate(s - 480)
        const strength = 1 - T.MathUtils.smoothstep(Math.abs(s - gate), 20, 230)
        const height = road.height(gate)
        if (district === 3 && Math.abs(road.y(gate) + v.y - height) < 70) {
          y = mix(y, road.height(s) + ((i % 3) - 1) * 9, strength)
        } else if (district !== 3 && Math.abs(road.y(gate) + v.y - height - 46) < 34) {
          y = mix(y, road.height(s) + ((i % 3) - 1) * 9, strength)
        }
      }
      const yaw = Math.atan((road.x(s - 2) - road.x(s + 2)) * 0.25)
      ship.position.set(x, y, -s)
      ship.rotation.set(0, yaw + (v.lane > 0 ? Math.PI : 0), Math.sin(t * 0.57 + i) * 0.13)
      const opacity = clamp(d / 870, 0, 0.98)
      ship.material.uniforms.fog.value = opacity
      ship.material.uniforms.evening.value = day
      engineLights(ship, lights, t + i, 1 - opacity)
      if (d < 120 && d > 0 && Math.abs(y - road.height(distance)) < 58) passBy(v.lane * 0.56, d)
    }
  }
}

export async function flight(district, seed) {
  const [walls, posters, horizon, banners] = await Promise.all([
    texture('facades'),
    texture('boards'),
    texture('sky'),
    makeSigns(),
  ])
  walls.wrapS = walls.wrapT = T.RepeatWrapping
  horizon.wrapS = T.MirroredRepeatWrapping
  walls.anisotropy = 1
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(63, 1, 0.6, 2300)
  const road = avenue(seed, district)
  const reflection = district === 1 ? new T.WebGLRenderTarget(1, 1) : null
  const reflectedCamera = new T.PerspectiveCamera()
  const uniforms = {
    walls: { value: walls },
    posters: { value: posters },
    horizon: { value: horizon },
    banners: { value: banners },
    haze: { value: new T.Vector3() },
    t: { value: 0 },
    flash: { value: 0 },
    day: { value: 0 },
    night: { value: 0 },
    mirror: { value: null },
    reflecting: { value: 0 },
    resolution: { value: new T.Vector2() },
  }
  const material = cityMaterial(uniforms)
  const context = { material, seed, road, district }
  const sky = skyMesh(uniforms)
  const post = postProcessing()
  const lights = new Lights(4200),
    rain = new Rain()
  scene.add(lights, rain, sky)
  const move = convoy(scene, road, lights, seed, district)
  const blocks = new Map()
  function updateBlocks(s) {
    const current = Math.floor(s / length)
    for (const [id, part] of blocks) {
      if (id < current - 2) {
        part.mesh.geometry.dispose()
        scene.remove(part.mesh)
        blocks.delete(id)
      }
    }
    for (let id = current - 2; id <= current + 5; id++) {
      if (blocks.has(id)) continue
      const part = block(id, context)
      scene.add(part.mesh)
      blocks.set(id, part)
    }
  }
  let elapsed = 0
  function render(renderer, state) {
    const { w, h, t, dt, look, passBy, mode, rainfall, reduced } = state
    const previousPosition = elapsed * 32
    elapsed += dt
    const s = elapsed * 32
    if (district !== 1 && nextGate(previousPosition + 8) !== nextGate(s + 8)) state.crossing()
    updateBlocks(s)
    const x = road.x(s),
      y = road.height(s)
    const drift = reduced ? 0 : 5 * Math.sin(elapsed * 0.37)
    const day = mode === 3 ? 1 : mode !== 0 ? 0 : district === 3 ? 1 : 0
    const night = mode === 1 ? 1 : mode === 2 ? 0.86 : mode !== 0 ? 0 : [0.18, 0.92, 0.35, 0][district]
    uniforms.t.value = t
    uniforms.flash.value = state.flash
    uniforms.day.value = day
    uniforms.night.value = night
    uniforms.haze.value.set(
      0.31 + day * 0.41 - night * 0.18,
      0.41 + day * 0.12 - night * 0.17,
      0.58 - 0.21 * day - night * 0.23,
    )
    if (district === 2 && !mode) uniforms.haze.value.set(0.42, 0.24, 0.53)
    camera.position.set(x + drift, y, -s)
    camera.aspect = w / h
    camera.fov = clamp(65 + 10 * (1.55 - camera.aspect), 53, 77)
    camera.zoom = look.zoom
    camera.updateProjectionMatrix()
    const yaw = Math.atan((road.x(s) - road.x(s + 165)) / 165)
    let pitch = Math.atan((road.height(s + 130) - y) / 380) - 0.145
    if (district !== 1) {
      // Ease the camera toward the next landmark before passing underneath.
      const gate = nextGate(s)
      const distance = gate - s
      const aim = road.height(gate) + (district === 3 ? 0 : 14)
      const weight =
        T.MathUtils.smoothstep(distance, 0, 136) * (1 - T.MathUtils.smoothstep(distance, 250, 500))
      pitch = mix(pitch, Math.atan2(aim - y, distance), weight * (district === 0 ? 0.37 : 0.85))
    }
    const bank = reduced ? 0 : clamp((road.x(s + 105) + road.x(s - 105) - 2 * x) * 0.004, -0.067, 0.067)
    camera.rotation.set(
      pitch - look.y * 0.54 - look.hoverY * 0.04,
      yaw - look.x * 1.18 - look.hoverX * 0.072,
      bank,
      'YXZ',
    )
    sky.position.copy(camera.position)
    for (const part of blocks.values())
      for (const [p, size, tint, pulse, phase] of part.lamps) {
        const distance = p.distanceTo(camera.position)
        if (distance > 940) continue
        const k = clamp(1.31 - distance * 0.00135, 0, 1)
        const signal = pulse ? 0.13 + 0.87 * Math.pow(Math.max(0, Math.sin(t * 3.1 + phase)), 4) : 1
        lights.addLight(p, size, tint, signal * k)
      }
    move(s, elapsed, passBy, day)
    lights.flush(h)
    rain.update(t, rainfall, bank)
    if (reflection) {
      // The harbor surface is at +26 m. Look up from the reflected eye
      // and project this low-resolution pass into the changing wave normals.
      reflectedCamera.copy(camera)
      reflectedCamera.position.y = 52 - y
      reflectedCamera.rotation.set(-camera.rotation.x, camera.rotation.y, -camera.rotation.z, 'YXZ')
      reflection.setSize(Math.ceil(w * 0.34), Math.ceil(h * 0.34))
      uniforms.reflecting.value = 1
      uniforms.mirror.value = null
      sky.position.copy(reflectedCamera.position)
      rain.visible = false
      renderer.setRenderTarget(reflection)
      renderer.render(scene, reflectedCamera)
      sky.position.copy(camera.position)
      rain.visible = rainfall > 0
      uniforms.reflecting.value = 0
      uniforms.resolution.value.set(w, h)
      uniforms.mirror.value = reflection.texture
    }
    post.render(renderer, scene, camera, w, h)
  }
  return {
    render,
    dispose: () => {
      reflection?.dispose()
      post.dispose()
      dispose(scene)
      blocks.clear()
    },
  }
}
