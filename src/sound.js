import { rainfall, random } from './world.js'
import { Flybys } from './flybys.js'
import { Synth, hz } from './synth.js'
import { Score } from './score.js'

export class Soundtrack extends Synth {
  enabled = false
  values = { music: 0.7, ambient: 0.75 }
  index = 0
  mode = 0
  flying = false
  paused = false
  speed = 1
  rand = random(132)
  level(key, value) {
    this.values[key] = value
    if (key === 'ambient') {
      if (value) this.loadRain()
      else this.flybys?.clear()
    }
    if (this.ctx) this[key].gain.setTargetAtTime(value, this.ctx.currentTime, 0.05)
  }
  async toggle() {
    if (!this.ctx) this.init()
    const ctx = this.ctx
    const next = !this.enabled
    clearTimeout(this.suspend)
    if (next) await ctx.resume()
    this.enabled = next
    this.master.gain.setTargetAtTime(next ? 0.82 : 0, ctx.currentTime, next ? 0.1 : 0.05)
    clearInterval(this.timer)
    if (!next) {
      this.flybys.clear()
      this.suspend = setTimeout(() => ctx.suspend(), 400)
    } else {
      this.loadRain()
      this.schedule()
      this.timer = setInterval(() => this.schedule(), 70)
    }
  }
  visibility(hidden) {
    if (!this.enabled) return
    if (hidden) {
      this.flybys.clear()
      this.ctx.suspend()
    } else this.ctx.resume().catch(() => {})
  }
  init(ctx = new AudioContext()) {
    this.ctx = ctx
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -16
    limiter.knee.value = 12
    limiter.ratio.value = 5
    limiter.attack.value = 0.005
    limiter.release.value = 0.24
    limiter.connect(ctx.destination)
    this.master = this.gain(limiter, 0)
    // Keep the sub-bass under the engines and keep the lead present on small speakers.
    const presence = this.filter(this.master, 'highshelf', 1430)
    presence.gain.value = 2.7
    const lows = this.filter(presence, 'lowshelf', 132)
    lows.gain.value = -1.6
    this.music = this.gain(lows, this.values.music)
    this.ambient = this.gain(this.master, this.values.ambient)
    const sr = ctx.sampleRate
    this.white = ctx.createBuffer(1, sr * 6, sr)
    const samples = this.white.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = this.rand() * 2 - 1
    const ir = ctx.createBuffer(2, Math.floor(sr * 4.6), sr)
    for (let ch = 0; ch < 2; ch++) {
      const channel = ir.getChannelData(ch)
      for (let i = 0; i < channel.length; i++) {
        const falloff = Math.pow(1 - i / channel.length, 3.8)
        channel[i] = (this.rand() * 2 - 1) * falloff * Math.min(1, i / (sr * 0.037))
      }
    }
    const hall = ctx.createConvolver()
    hall.buffer = ir
    hall.connect(this.filter(this.music, 'lowpass', 5400))
    this.hall = this.filter(hall, 'highpass', 145)
    const distant = ctx.createConvolver()
    distant.buffer = ir
    distant.connect(this.ambient)
    this.space = this.gain(distant, 0.53)
    this.space.connect(this.ambient)

    // Filtered stereo city bed, modulated by a slow crosswind.
    this.rain = this.gain(this.ambient, 0)
    this.wind = this.gain(this.ambient, 0)
    this.engine = this.gain(this.ambient, 0)
    for (const p of [-0.8, 0.8]) {
      const air = this.pan(this.wind, p)
      this.noise(this.filter(air, 'lowpass', 340), 0)
      const gust = this.filter(this.gain(air, 0.24), 'bandpass', 650, 1.2)
      const mod = ctx.createOscillator()
      mod.frequency.value = 0.065 + p * 0.019
      mod.connect(this.gain(gust.frequency, 300))
      mod.start()
      this.noise(gust, 0)
    }
    this.noise(this.filter(this.engine, 'lowpass', 155), 0)
    this.intake = this.filter(this.gain(this.engine, 0.22), 'bandpass', 420)
    this.noise(this.intake, 0)
    // Two counter-rotating impellers, detuned just enough to beat slowly.
    this.impellers = [-0.65, 0.65].map((x) => {
      const o = ctx.createOscillator()
      o.type = 'triangle'
      o.frequency.value = 73.42 + x * 0.4
      o.connect(this.gain(this.pan(this.engine, x), 0.047))
      o.start()
      return o
    })
    this.flybys = new Flybys(this)
    this.scene(this.index, this.mode, this.flying, this.paused)
  }
  async loadRain() {
    if (!this.enabled || !this.rainLevel || !this.values.ambient || this.rainStarted) return
    this.rainStarted = true
    const { ctx } = this
    const layer = this.gain(this.rain, 0)
    try {
      const file = await fetch('./assets/rain.mp3')
      if (!file.ok) throw new Error('Rain recording unavailable')
      const buffer = await ctx.decodeAudioData(await file.arrayBuffer())
      const drops = ctx.createBufferSource()
      drops.buffer = buffer
      // The recording repeats half a second on both sides of the splice.
      // Loop inside those handles to skip any encoder padding.
      drops.loop = true
      drops.loopStart = 0.5
      drops.loopEnd = 36.5
      drops.connect(layer)
      drops.start(ctx.currentTime, drops.loopStart)
    } catch {
      // Keep just a soft wash if the device cannot load or decode the field recording.
      for (const side of [-0.73, 0.73]) {
        const air = this.pan(this.gain(layer, 0.16), side)
        this.noise(this.filter(air, 'bandpass', 1330, 0.73), ctx.currentTime)
      }
    }
    layer.gain.setTargetAtTime(1, ctx.currentTime, 0.42)
  }
  throttle(speed) {
    this.speed = speed
    if (!this.ctx) return
    const t = this.ctx.currentTime
    const power = this.paused ? 0 : speed
    this.engine.gain.setTargetAtTime(this.flying ? (power > 0 ? 0.19 + 0.092 * power : 0.04) : 0, t, 0.46)
    this.intake.frequency.setTargetAtTime(190 + power * 230, t, 0.32)
    const hz = power > 0 ? { 0.5: 55, 1: 73.42, 1.5: 97.99, 2: 110 }[power] : 36.71
    this.impellers.forEach((o, i) => o.frequency.setTargetAtTime(hz + (i - 0.5) * 0.51, t, 0.39))
  }
  scene(index, mode, flying, paused) {
    const changeSong = !this.score || this.index !== index
    if (changeSong || this.flying !== flying || paused) this.flybys?.clear()
    Object.assign(this, { index, mode, flying, paused })
    if (!this.ctx) return
    const t = this.ctx.currentTime
    if (changeSong) {
      this.score?.fade(0, this.enabled ? 0.3 : 0.01)
      this.score = new Score(this, index)
      this.start = t + 0.12
      this.step = 0
    }
    // Let light showers remain audible but keep a full storm behind the music.
    this.rainLevel = 0.13 * rainfall(index, mode) ** 0.7
    this.rain.gain.setTargetAtTime(this.rainLevel, t, 0.75)
    this.loadRain()
    this.wind.gain.setTargetAtTime([0.12, 0.15, 0.082, 0.125][index], t, 1)
    this.throttle(this.speed)
    this.nextEnv = t + 2.2
    if (changeSong) this.schedule()
  }
  schedule() {
    if (!this.enabled || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    if (now - this.flybys.lastUpdate > 0.55) this.flybys.clear()
    const { grid } = this.score
    if (this.start + this.step * grid < now - 0.2) this.step = Math.ceil((now - this.start) / grid)
    while (this.start + this.step * grid < now + 0.35) {
      this.score.play(this.start + this.step * grid, this.step, this.flying && !this.paused)
      this.step++
    }
    if (this.nextEnv < now + 0.1) {
      this.environment(now + 0.13)
      this.nextEnv = now + 9 + this.rand() * 12
    }
  }
  crossing() {
    if (!this.enabled) return
    const t = this.ctx.currentTime + 0.02
    // Broad pressure wave under the transit deck, tuned chimes in the high districts.
    const rush = this.envelope(this.space, t, 0.25, 0.25, 0, 1.8)
    const air = this.filter(rush, 'lowpass', 220, 1.2, t)
    air.frequency.exponentialRampToValueAtTime(1410, t + 0.21)
    air.frequency.exponentialRampToValueAtTime(80, t + 0.71)
    this.noise(air, t, 2.1)
    if (this.index < 2) return
    const pitch = this.index === 2 ? 74 : 69
    for (const dir of [-1, 1]) {
      const start = t + 0.24 + dir * 0.089
      const ring = this.envelope(this.pan(this.space, 0.78 * dir), start, 0.026, 0.008, 0, 4)
      this.osc(ring, 'sine', hz(pitch), start, 4.1, dir * 5)
      this.osc(this.gain(ring, 0.3), 'sine', hz(pitch) * 2.012, start, 4.1)
    }
  }
  environment(t) {
    if (this.index === 1) {
      // Distant harbor horn, beating slightly against its fifth.
      const horn = this.envelope(this.pan(this.space, -0.55), t, 0.023, 0.8, 1.52, 3.4)
      const low = this.filter(horn, 'lowpass', 420)
      for (const f of [73.42, 110, 146.83, 147.2]) this.osc(low, 'sawtooth', f, t, 6)
    } else if (this.index === 2 || this.index === 3) {
      const p = this.pan(this.space, 0.78 * this.rand() - 0.39)
      const n = this.index === 2 ? 587.33 : 440
      for (const [ratio, k] of [
        [1, 1],
        [2.009, 0.35],
        [3.017, 0.19],
        [4.73, 0.09],
      ]) {
        const amp = this.envelope(p, t, k * 0.018, 0.01, 0, 5 / Math.sqrt(ratio))
        this.osc(amp, 'sine', n * ratio, t, 5.2)
      }
    }
  }
  passBy(ships, camera, time) {
    if (!this.enabled || this.paused || !this.values.ambient) return
    this.flybys.update(ships, camera, time)
  }
  thunder() {
    if (!this.enabled) return
    const t = this.ctx.currentTime + 1
    for (let i = 0; i < 6; i++) {
      const offset = t + this.rand() * 1.45
      const amp = this.envelope(
        this.pan(this.space, this.rand() * 1.5 - 0.75),
        offset,
        0.29,
        0.03 + i * 0.05,
        0,
        4,
      )
      this.noise(this.filter(amp, 'lowpass', 100 + this.rand() * 210), offset, 4.6)
    }
  }
  chime(type) {
    if (!this.enabled) return
    const t = this.ctx.currentTime + 0.01
    const notes = type === 'flight' ? [50, 57, 64] : [76, 69]
    notes.forEach((note, i) => {
      const start = t + i * 0.105
      const env = this.envelope(this.space, start, 0.023, 0.012, 0, 0.72)
      this.osc(env, 'sine', hz(note), start, 0.8)
    })
  }
}
