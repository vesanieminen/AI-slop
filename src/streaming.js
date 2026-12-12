import * as T from 'three'
import { block, buildSection, length, outskirts } from './blocks.js'
import { signal } from './signage.js'
import { steam } from './fittings.js'
import { ranges } from './world.js'

// Only the centre seven sections need to contain every
// service fitting, local light, pedestrian bay and projection. Beyond them
// the same site generators run without near-detail and reflection buffers.

export function cityStream(scene, ctx, spectres, vapor) {
  const blocks = new Map(),
    distant = new Map(),
    perimeter = new Map()
  // A section takes ten seconds to cross at cruising speed. Build the next
  // four meshes in small slices of that time, entirely off the render list.
  // A jump, a tier change or context recovery can still load synchronously.
  const radius = 3
  const pending = new Map()
  let preparing, outer
  function schedule(key, id) {
    const work = { id, job: key === 'skirt' ? null : buildSection(id, ctx, key !== 'near') }
    pending.set(key, work)
  }
  function advance(work) {
    if (!work.job) {
      work.value = outskirts(work.id, ctx)
    } else {
      const step = work.job.next()
      if (step.done) work.value = step.value
    }
  }
  function take(key, id) {
    const work = pending.get(key)
    if (work?.id !== id) return key === 'skirt' ? outskirts(id, ctx) : block(id, ctx, key !== 'near')
    pending.delete(key)
    while (!work.value) advance(work)
    return work.value
  }
  function prepare(current, reach) {
    if (preparing !== current) {
      preparing = current
      pending.clear()
      schedule('near', current + radius + 1)
      schedule('rear', current - radius)
      outer = null
    }
    if (reach !== outer) {
      outer = reach
      pending.delete('skirt')
      schedule('ahead', current + reach + 1)
      if (sight >= 1650) schedule('skirt', current + reach + 1)
    }
    for (const work of pending.values()) {
      if (work.value) continue
      const until = performance.now() + 0.65
      do advance(work)
      while (!work.value && performance.now() < until)
      break
    }
  }
  const add = (id) => {
    const part = take('near', id)
    if (part.vents.length) {
      part.steam = steam(part.vents, vapor, part.mesh.position.z)
      part.mesh.add(part.steam)
    }
    if (part.signal) {
      part.projector = signal(part.signal, spectres, id)
      part.projector.position.z -= part.mesh.position.z
      part.mesh.add(part.projector)
    }
    scene.add(part.mesh)
    blocks.set(id, part)
  }
  function release(id, part) {
    part.projector?.release()
    part.mesh.geometry.dispose()
    part.proxy.geometry.dispose()
    part.details.geometry.dispose()
    part.steam?.geometry.dispose()
    scene.remove(part.mesh)
    blocks.delete(id)
  }
  function trim(map, test) {
    for (const [id, m] of map) {
      if (!test(id)) continue
      scene.remove(m)
      m.geometry.dispose()
      map.delete(id)
    }
  }
  let sight = 0
  function update(s, tier, dt) {
    const current = Math.floor(s / length)
    const target = ranges[tier]
    sight =
      !sight || dt <= 0 || Math.abs(sight - target) < 1
        ? target
        : T.MathUtils.damp(sight, target, 2.4, Math.min(dt, 0.25))
    const reach = Math.ceil(sight / length)
    const near = (id) => Math.abs(id - current) <= radius
    const out = (id) => Math.abs(id - current) > reach
    for (const [id, part] of blocks) if (!near(id)) release(id, part)
    trim(distant, (id) => out(id) || near(id))
    trim(perimeter, (id) => out(id) || sight < 1650)
    for (let id = current - reach; id <= current + reach; id++) {
      if (near(id)) {
        if (!blocks.has(id)) add(id)
      } else if (!distant.has(id)) {
        const mesh = take(id < current ? 'rear' : 'ahead', id)
        scene.add(mesh)
        distant.set(id, mesh)
      }
      if (sight >= 1650 && !perimeter.has(id)) {
        const mesh = take('skirt', id)
        scene.add(mesh)
        perimeter.set(id, mesh)
      }
    }
    if (dt > 0 && s % length > 12) prepare(current, reach)
    return sight
  }
  const facing = new T.Vector3(),
    projectorPosition = new T.Vector3()
  function detail(camera, tier, pixels, t) {
    camera.getWorldDirection(facing)
    const z = camera.position.z
    const basis = camera.matrixWorld.elements
    const spread =
      (Math.tan(T.MathUtils.degToRad(camera.fov * 0.5)) *
        (camera.aspect * Math.abs(basis[2]) + Math.abs(basis[6]))) /
      camera.zoom
    const inView = (id) => {
      const offset = -(id + 0.5) * length - z
      const distance = Math.abs(offset) - length * 0.5
      return distance < sight && (distance < 0 || Math.sign(offset) * facing.z + spread >= 0)
    }
    for (const [id, mesh] of distant) mesh.visible = inView(id)
    for (const [id, mesh] of perimeter) mesh.visible = inView(id)
    for (const [id, part] of blocks) {
      const distance = Math.abs((id + 0.5) * length + z) - length * 0.5
      const visible = inView(id)
      const coarse = distance > [260, 385, 525, 650][tier]
      part.mesh.material = tier === 0 ? ctx.economy : ctx.material
      // The probe and depth pass each have their own distance budget.
      part.mesh.layers.mask = visible && !coarse ? 1 : 0
      part.details.visible = visible && distance < [145, 215, 295, 390][tier]
      part.details.material = part.mesh.material
      const reflect = distance < 455
      part.proxy.layers.mask = 8 | (reflect ? 2 : 0) | (visible && coarse ? 1 : 0)
      if (part.steam) part.steam.visible = distance < 460 && visible
      if (part.projector) {
        const d = part.projector.getWorldPosition(projectorPosition).distanceTo(camera.position)
        part.projector.visible = d < 645
        if (part.projector.visible) part.projector.tick(t, d, pixels)
      }
    }
  }
  return { blocks, update, detail }
}
