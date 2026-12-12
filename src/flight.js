import * as T from 'three'
import { searchlights } from './illumination.js'
import { wildlife } from './wildlife.js'
import { transitTraffic } from './transit.js'
import { Rain } from './precipitation.js'
import { districts, clamp, mix, random, Lights, dispose, texture, nearPlane } from './world.js'
import { weatherField } from './atmosphere.js'
import { foliage } from './botany.js'
import { wayfinding } from './placards.js'
import { makeSigns, shrineProjection, rooftop } from './signage.js'
import { geometry, craft } from './kestrel.js'
import { engineLights, streetTraffic } from './traffic.js'
import { avenue } from './blocks.js'
import { cityStream } from './streaming.js'
import { ReflectionProbe, GroundMirror, waveField } from './reflections.js'
import { cinematic } from './optics.js'
import { Sunlight } from './sun.js'
import { cityMaterial, skyMesh, distantMaterial } from './lighting.js'
import { plumeMaterial } from './fittings.js'
import { nextGate } from './landmarks.js'

function convoy(scene, road, lights, seed, district, geo, panorama, uniforms) {
  const rand = random(seed)
  const traffic = district === 1 ? null : streetTraffic(scene, road, lights, seed, uniforms)
  const drones = Array.from({ length: 22 }, (_, i) => {
    const ship = craft(geo, panorama, i % 3)
    const lane = i % 2 ? 1 : -1
    const scale = i % 5 ? 1 : 1.75
    ship.scale.setScalar(scale)
    ship.layers.enable(2)
    scene.add(ship)
    return {
      ship,
      lane,
      start: i === 0 ? 90 : rand() * 960,
      x: (12 + rand() * 21) * lane,
      y: i === 0 ? 100 : 38 + rand() * 170,
      speed: i === 0 ? 23 : lane > 0 ? -(22 + rand() * 23) : 17 + rand() * 24,
    }
  })
  return function move(distance, t, passBy, day, camera, tier) {
    traffic?.(distance, t, camera, tier)
    for (const [i, v] of drones.entries()) {
      const offset = (v.start + t * v.speed - distance + 310) % 960
      const d = ((offset + 960) % 960) - 340
      const ship = v.ship
      ship.visible = d > -331 && d < 617
      if (!ship.visible) continue
      const s = distance + d
      const x = road.x(s) + v.x
      let y = (district === 1 ? 38 : road.y(s)) + v.y + Math.sin(t * 0.57 + i) * 5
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
      const opacity = clamp(Math.abs(d) / 780, 0, 0.98)
      ship.material.uniforms.time.value = t
      ship.material.uniforms.mileage.value = s
      ship.material.uniforms.fog.value = opacity
      const dist = ship.position.distanceToSquared(camera.position)
      ship.visible = dist < [115, 182, 242, 325][tier] ** 2
      ship.material.uniforms.evening.value = day
      engineLights(ship, lights, t + i, 1 - opacity)
      if (d < 120 && d > 0 && Math.abs(y - road.height(distance)) < 58) passBy(v.lane * 0.56, d)
    }
  }
}

export async function flight(district, seed) {
  const [
    walls,
    posters,
    horizon,
    banners,
    panorama,
    hero,
    drone,
    spectres,
    interiorMap,
    finishes,
    placards,
    antlers,
  ] = await Promise.all([
    texture('facades'),
    texture('boards'),
    texture('sky'),
    makeSigns(),
    texture(district === 1 ? 'port' : districts[district].id),
    geometry('kestrel'),
    geometry('courier'),
    district === 0 || district === 2 ? texture('spectres') : null,
    texture('interiors'),
    texture('cladding'),
    wayfinding(),
    district === 2 ? shrineProjection() : null,
  ])
  walls.wrapS = walls.wrapT = T.RepeatWrapping
  horizon.wrapS = T.MirroredRepeatWrapping
  walls.anisotropy = 4
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(63, 1, nearPlane, 6800)
  const road = avenue(seed, district)
  const reflection = new GroundMirror()
  const sun = new Sunlight()
  if (district === 3) sun.uniforms.sunDirection.value.set(0.161, 0.105, -1).normalize()
  const uniforms = {
    ...sun.uniforms,
    vapor: { value: weatherField() },
    eventId: { value: 0 },
    district: { value: district },
    satellite: { value: district === 1 ? panorama : null },
    lightAxis: sun.uniforms.sunDirection,
    interiorMap: { value: interiorMap },
    leaves: { value: foliage() },
    finishes: { value: finishes },
    placards: { value: placards },
    walls: { value: walls },
    posters: { value: posters },
    horizon: { value: horizon },
    sight: { value: 0 },
    banners: { value: banners },
    haze: { value: new T.Vector3() },
    t: { value: 0 },
    flash: { value: 0 },
    day: { value: 0 },
    night: { value: 0 },
    mirror: { value: null },
    reflecting: { value: 0 },
    mirrorMatrix: { value: new T.Matrix4() },
    clipSurface: { value: new T.Vector4() },
    hasMirror: { value: 0 },
    wave: { value: waveField() },
    tier: { value: 0 },
    wet: { value: 0 },
    origin: { value: new T.Vector3() },
    sources: { value: Array.from({ length: 8 }, () => new T.Vector4()) },
    flux: { value: Array.from({ length: 8 }, () => new T.Vector3()) },
  }
  const material = cityMaterial(uniforms)
  const economy = cityMaterial(uniforms, false, true)
  const context = {
    material,
    economy,
    seed,
    road,
    district,
    capture: cityMaterial(uniforms, true),
    distant: distantMaterial(uniforms),
  }
  const sky = skyMesh(uniforms)
  sky.layers.enable(1)
  const post = cinematic(true)
  const vapor = plumeMaterial(uniforms)
  const lights = new Lights(8400),
    rain = new Rain(district, uniforms)
  lights.layers.enable(2)
  scene.add(lights, rain, sky)
  const move = convoy(scene, road, lights, seed, district, drone, panorama, uniforms)
  const ship = craft(hero, panorama, 0, true)
  const reflectionHull = craft(drone, panorama)
  reflectionHull.layers.set(2)
  scene.add(reflectionHull)
  const finish = ship.material.uniforms
  Object.assign(finish, sun.uniforms, {
    sources: uniforms.sources,
    flux: uniforms.flux,
    night: uniforms.night,
  })
  const arm = new T.Vector3(),
    rotation = new T.Euler()
  scene.add(ship)
  const probe = new ReflectionProbe()
  uniforms.probe = finish.probe
  uniforms.probeLod = finish.probeLod
  const stream = cityStream(scene, context, spectres, vapor)
  const { blocks } = stream
  const beacon = antlers ? rooftop(scene, road, antlers) : null
  const sweep = searchlights(scene, blocks, uniforms)
  const creatures = wildlife(scene, road, district, uniforms)
  const transit = transitTraffic(scene, road, blocks, panorama, uniforms, district)
  let elapsed = 0
  function render(renderer, state) {
    const { w, h, t, dt, look, passBy, mode, rainfall, reduced } = state
    const previousPosition = elapsed * 32
    elapsed += dt
    const s = elapsed * 32
    if (district !== 1 && nextGate(previousPosition + 8) !== nextGate(s + 8)) state.crossing()
    const tier = state.tier ?? 2
    uniforms.sight.value = stream.update(s, tier, dt)
    const x = road.x(s),
      y = road.height(s)
    const drift = reduced ? 0 : 5 * Math.sin(elapsed * 0.37)
    const day = mode === 3 ? 1 : mode !== 0 ? 0 : district === 3 ? 1 : 0
    const night = mode === 1 ? 1 : mode === 2 ? 0.86 : mode !== 0 ? 0 : [0.18, 0.92, 0.35, 0][district]
    uniforms.t.value = t
    uniforms.flash.value = state.flash
    uniforms.eventId.value = state.eventId ?? 0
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
    // Give the tail and fins some breathing room on tall phone displays.
    const extra = state.firstPerson ? 0 : clamp((0.69 - camera.aspect) * 37, 0, 10)
    camera.fov = clamp(65 + 10 * (1.55 - camera.aspect) + extra, 53, 86)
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
    ship.visible = !state.firstPerson
    if (ship.visible) {
      const steering = Math.atan((road.x(s - 16) - road.x(s + 16)) / 32)
      const climb = Math.atan((road.height(s + 10) - road.height(s - 10)) / 20)
      const heave = reduced ? 0 : Math.sin(elapsed * 1.72) * 0.083
      ship.position.set(x + drift, y + heave, -s)
      ship.rotation.set(climb * 0.47 + heave * 0.14, steering, -bank * 2.1 + heave * 0.36, 'YXZ')
      finish.time.value = t
      finish.spin.value += dt * 6.4
      finish.thrust.value = state.thrust ?? 1
      finish.mileage.value = s
      finish.storm.value = state.flash
      finish.wet.value = rainfall
      finish.evening.value = day
      const portrait = clamp(1.38 - camera.aspect, 0, 1)
      const orbit = look.x * Math.PI
      const swing = reduced ? 0 : Math.sin(elapsed * 0.29) * 0.16
      // In portrait, the narrower horizontal field would clip the first
      // projection. Begin with a three-quarter view and ease back onto the
      // avenue as the tower slips past the shoulder of the aircraft.
      const narrow = clamp((0.96 - camera.aspect) * 2.12, 0, 1)
      const intro = narrow * (1 - T.MathUtils.smoothstep(s, 24, 128))
      const axis = mix(yaw, steering, 0.51) + (-0.206 + swing) * (1 - portrait)
      const opening = [-0.219, -0.65, -0.297, -0.354][district]
      const heading = mix(axis, opening, intro) - orbit - 0.065 * look.hoverX
      const elevation = clamp(0.243 - climb * 0.28 + look.y * 1.18 + 0.04 * look.hoverY, -1.23, 1.48)
      const viewAngle = (camera.fov * Math.PI) / 360
      const diameter = Math.max(
        9.68,
        (6.9 + 1.9 * Math.abs(Math.sin(orbit))) / (camera.aspect * 2 * Math.tan(viewAngle)) + 3.1,
      )
      state.focusDistance = diameter - 1.42 * Math.cos(elevation)
      arm.set(0, 0, diameter).applyEuler(rotation.set(-elevation, heading, 0, 'YXZ'))
      camera.position.copy(ship.position).add(arm)
      const bias = Math.atan(
        ((0.233 - 0.16 * portrait - 0.204 * (look.zoom - 1)) * Math.tan(viewAngle)) / look.zoom,
      )
      camera.rotation.set(-elevation + bias, heading, -bank * 0.5, 'YXZ')
    }
    sky.position.copy(camera.position)
    for (const part of blocks.values())
      for (const [p, size, tint, pulse, phase] of part.lamps) {
        const distance = p.distanceTo(camera.position)
        if (distance > 940) continue
        const k = clamp(1.31 - distance * 0.00135, 0, 1)
        const signal = pulse ? 0.13 + 0.87 * Math.pow(Math.max(0, Math.sin(t * 3.1 + phase)), 4) : 1
        lights.addLight(p, size, tint, signal * k)
      }
    stream.detail(camera, tier, h, t)
    move(s, elapsed, passBy, day, camera, tier)
    transit(s, t, lights)
    creatures?.(s, t, tier)
    sweep(camera, t)
    beacon?.(t, camera)
    lights.flush(h)
    rain.update(state, road, s)
    reflectionHull.visible = ship.visible
    reflectionHull.position.copy(ship.position)
    reflectionHull.quaternion.copy(ship.quaternion)
    uniforms.wet.value = rainfall
    uniforms.tier.value = tier
    uniforms.origin.value.set(x + drift, y, -s)
    const close = []
    for (const part of blocks.values())
      for (const item of part.emitters) {
        item.distance = item.point.distanceToSquared(uniforms.origin.value)
        if (item.distance < 340 ** 2) close.push(item)
      }
    close.sort((a, b) => a.distance - b.distance)
    for (let i = 0; i < 8; i++) {
      const item = close[i]
      if (item) {
        uniforms.sources.value[i].set(...item.point, item.radius)
        uniforms.flux.value[i]
          .set(...item.tint)
          .multiplyScalar(1 - T.MathUtils.smoothstep(item.distance, 185 ** 2, 340 ** 2))
      } else {
        uniforms.sources.value[i].set(0, 0, 0, 1)
        uniforms.flux.value[i].set(0, 0, 0)
      }
    }
    sun.capture(renderer, scene, road, s, tier)
    probe.capture(renderer, scene, uniforms.origin.value, finish, state, sky)
    sky.position.copy(camera.position)
    reflection.capture(renderer, scene, camera, sky, uniforms, state, road, district === 1, s)
    post.render(renderer, scene, camera, state, uniforms)
  }
  return {
    render,
    dispose({ preserveScene = false } = {}) {
      sun.dispose()
      material.dispose()
      economy.dispose()
      context.distant.dispose()
      context.capture.dispose()
      vapor.dispose()
      probe.dispose()
      reflection.dispose()
      uniforms.wave.value.dispose()
      post.dispose()
      if (preserveScene) {
        banners.dispose()
        placards.dispose()
        uniforms.leaves.value.dispose()
        uniforms.vapor.value.dispose()
      }
      dispose(scene, preserveScene)
      if (!preserveScene) blocks.clear()
    },
  }
}
