import { MathUtils, Vector3 } from 'three'

const { clamp, smoothstep } = MathUtils

// Follow the air traffic in camera space. Only the strongest nearby engines
// get voices. A small preference for active voices prevents chatter in a pack.
export class Flybys {
  constructor(mix) {
    this.mix = mix
    this.cars = []
    this.audible = []
    this.right = new Vector3()
    this.forward = new Vector3()
    this.delta = new Vector3()
    // A soft early reflection returns from the opposite side of the street.
    this.bounce = mix.ctx.createDelay(0.2)
    this.bounce.delayTime.value = 0.118
    this.bounce.connect(mix.filter(mix.gain(mix.ambient, 0.095), 'lowpass', 1290))
    const partials = [0, 1, 0.54, 0.17, 0.37, 0.09, 0.03, 0.19, 0.035, 0.015, 0, 0.055]
    this.rotor = mix.ctx.createPeriodicWave(new Float32Array(partials.length), new Float32Array(partials))
  }
  clear() {
    for (const car of this.cars) car.voice?.stop()
    this.cars.length = this.audible.length = 0
    this.lastTime = this.lastUpdate = undefined
  }
  update(ships, camera, time) {
    const { ctx, flying, speed } = this.mix
    if (this.cars.length !== ships.length && this.cars.length) this.clear()
    const dt = time - this.lastTime
    if (dt >= 0 && dt < 1 / 48) return
    this.lastTime = time
    this.lastUpdate = ctx.currentTime
    this.right.set(1, 0, 0).applyQuaternion(camera.quaternion)
    this.forward.set(0, 0, -1).applyQuaternion(camera.quaternion)
    const candidates = this.audible
    candidates.length = 0
    for (let i = 0; i < ships.length; i++) {
      const ship = ships[i]
      const car = (this.cars[i] ??= { id: i, prev: new Vector3() })
      car.level = 0
      const position = this.delta.subVectors(ship.position, camera.position)
      const range = Math.max(1, position.length())
      const travel = position.distanceTo(car.prev)
      const closing = (car.range - range) / dt
      car.range = range
      car.prev.copy(position)
      // Discard the discontinuity when a looping route wraps to its start.
      if (!ship.visible || !(dt > 0) || dt > 0.5 || travel > 240 * dt + 15) continue
      const rate = flying ? speed : 1
      const velocity = Math.min(115, (rate * travel) / dt)
      const distance = flying ? range : range * 0.36
      const falloff = (1 - smoothstep(distance, 73, 132)) / (1 + (distance / 30) ** 2)
      const size = ship.scale.x
      const activity = flying ? 0.14 + 0.86 * smoothstep(velocity, 1, 56) : 0.72
      car.level = falloff * activity * Math.min(1.15, size)
      if (car.level < 0.008) continue
      car.shift = 343 / (343 - clamp(closing * rate, -102, 102))
      car.speed = velocity
      car.front = this.forward.dot(position) / range
      car.pan = this.right.dot(position) / range
      if (flying) car.pan *= 1.18
      else {
        // Overlooks use an off-axis crop. Pan relative to its visible centre.
        const m = camera.projectionMatrix.elements
        car.pan = (position.x * m[0]) / Math.max(1, -position.z) - m[8]
        car.level /= Math.max(1, Math.abs(car.pan))
      }
      car.pan = clamp(car.pan, -0.94, 0.94)
      car.rank = car.level * (car.voice ? 1.17 : 1)
      candidates.push(car)
    }
    candidates.sort((a, b) => b.rank - a.rank)
    for (let i = 5; i < candidates.length; i++) candidates[i].level = 0
    for (const car of this.cars) {
      if (car.level >= 0.008) {
        car.voice ??= this.engine(car, ships[car.id].scale.x)
        car.voice.follow(car)
      } else if (car.voice) {
        car.voice.stop()
        car.voice = null
      }
    }
  }
  engine({ id, pan, shift }, size) {
    const mix = this.mix
    const { ctx } = mix
    const t = ctx.currentTime
    const panner = mix.pan(mix.space, pan)
    const reflection = mix.pan(this.bounce, -pan)
    const level = mix.gain(panner, 0)
    level.connect(reflection)
    const air = mix.filter(level, 'lowpass', 2400)
    const motor = ctx.createOscillator()
    motor.setPeriodicWave(this.rotor)
    motor.connect(mix.gain(air, 0.314))
    const turbine = ctx.createOscillator()
    turbine.type = 'triangle'
    turbine.connect(mix.gain(air, 0.087))
    const intake = mix.filter(mix.gain(air, 0.54), 'bandpass', 870, 1.22)
    const wind = mix.noise(intake, t)
    wind.connect(mix.filter(mix.gain(air, 1.3), 'lowpass', 255))
    const tone = [83, 106, 92, 123, 74, 134, 97][id % 7] / Math.sqrt(Math.max(1, size))
    const blades = [5.06, 7.12, 4.93, 6.17][id % 4]
    motor.frequency.value = tone * shift
    turbine.frequency.value = tone * shift * blades
    motor.start(t)
    turbine.start(t)
    return {
      follow(car) {
        const now = ctx.currentTime
        const pitch = tone * car.shift
        // At closest approach the slipstream opens up, then dulls astern.
        const near = 1 / (1 + (car.range / (mix.flying ? 30 : 101)) ** 2)
        const rush = near * Math.min(car.speed / 55, 1.3)
        panner.pan.setTargetAtTime(car.pan, now, 0.026)
        reflection.pan.setTargetAtTime(-car.pan, now, 0.065)
        level.gain.setTargetAtTime(0.74 * car.level, now, 0.038)
        motor.frequency.setTargetAtTime(pitch, now, 0.032)
        turbine.frequency.setTargetAtTime(pitch * blades + 26 * rush, now, 0.035)
        intake.frequency.setTargetAtTime(car.shift * (440 + 1120 * rush + 2 * tone), now, 0.04)
        air.frequency.setTargetAtTime(1700 + 1000 * car.front + 4700 * rush, now, 0.05)
      },
      stop() {
        const now = ctx.currentTime
        level.gain.setTargetAtTime(0, now, 0.05)
        for (const source of [motor, turbine, wind]) source.stop(now + 0.38)
      },
    }
  }
}
