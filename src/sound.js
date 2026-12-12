import { clamp, random } from './world.js'

// "Afterimage" — original 80 BPM score. All voices and effects are synthesized
// locally. Chords last two bars. The same harmony links the overlook and flight.
const beat = 60 / 80
const progression = [
  [38, 53, 57, 60, 64],
  [34, 53, 57, 60, 62],
  [29, 48, 55, 57, 64],
  [36, 52, 55, 62, 67],
  [38, 53, 57, 62, 69],
  [41, 53, 57, 60, 67],
  [32, 51, 55, 58, 65],
  [34, 50, 53, 60, 65],
  [38, 50, 57, 60, 64],
  [45, 52, 55, 60, 64],
  [34, 53, 57, 62, 69],
  [36, 52, 55, 62, 67],
  [31, 50, 53, 57, 62],
  [34, 50, 57, 60, 65],
  [29, 53, 55, 60, 64],
  [36, 50, 55, 60, 67],
]
// Gesture, offset in beats, pitch, length, velocity, glide from previous pitch
const phrases = [
  [
    [2, 69, 2, 0.61],
    [5, 72, 1.3, 0.46, 69],
    [6.5, 76, 3.8, 0.65, 72],
  ],
  [[4, 74, 2.4, 0.74, 76]],
  [
    [1, 69, 1.4, 0.55],
    [3, 67, 1, 0.48],
    [4, 64, 3, 0.6, 67],
  ],
  [[4, 62, 3.8, 0.62]],
  [
    [1, 77, 2.1, 0.76],
    [4, 76, 0.8, 0.58],
    [5, 74, 3.5, 0.7, 76],
  ],
  [
    [5, 72, 1, 0.41],
    [6, 69, 3, 0.6, 72],
  ],
  [
    [3, 67, 2, 0.69],
    [5.5, 63, 2.4, 0.62, 67],
  ],
  [
    [3, 65, 2, 0.58],
    [5, 60, 2.9, 0.45, 65],
  ],
  [
    [0, 62, 3, 0.65],
    [4, 64, 1, 0.55],
    [5, 69, 2, 0.67, 64],
  ],
  [
    [1, 67, 2, 0.56],
    [5, 64, 2.8, 0.64, 67],
  ],
  [
    [2, 65, 1.6, 0.6],
    [4, 69, 2.3, 0.58],
    [7, 72, 2, 0.62, 69],
  ],
  [[2, 74, 3.6, 0.74, 72]],
  [
    [1, 69, 2.1, 0.69],
    [4, 65, 3, 0.52, 69],
  ],
  [
    [3, 62, 1, 0.49],
    [4, 60, 2.1, 0.65, 62],
  ],
  [[1, 57, 3.7, 0.58]],
  [
    [2, 55, 2, 0.49],
    [5, 60, 3, 0.47, 55],
  ],
]
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12)
const min = 0.00001

export class Soundtrack {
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
    if (this.ctx) this[key].gain.setTargetAtTime(value, this.ctx.currentTime, 0.05)
  }
  async toggle() {
    if (!this.ctx) this.init()
    const ctx = this.ctx
    const next = !this.enabled
    clearTimeout(this.suspend)
    if (next) await ctx.resume()
    this.enabled = next
    this.master.gain.setTargetAtTime(next ? 0.82 : 0, ctx.currentTime, next ? 0.25 : 0.05)
    if (!next) this.suspend = setTimeout(() => ctx.suspend(), 400)
    else this.schedule()
  }
  visibility(hidden) {
    if (!this.enabled) return
    if (hidden) this.ctx.suspend()
    else this.ctx.resume().catch(() => {})
  }
  gain(dest, value = 1) {
    const node = this.ctx.createGain()
    node.gain.value = value
    if (dest) node.connect(dest)
    return node
  }
  pan(dest, x) {
    const node = this.ctx.createStereoPanner()
    node.pan.value = x
    node.connect(dest)
    return node
  }
  filter(dest, type, hz, q = 0.55, start = this.ctx.currentTime) {
    const f = this.ctx.createBiquadFilter()
    f.type = type
    f.frequency.setValueAtTime(hz, start)
    f.Q.value = q
    f.connect(dest)
    return f
  }
  envelope(dest, t, peak, attack, sustain, release) {
    const n = this.gain(dest, 0)
    n.gain.setValueAtTime(0, t)
    n.gain.linearRampToValueAtTime(peak, t + attack)
    n.gain.setValueAtTime(peak, t + attack + sustain)
    n.gain.exponentialRampToValueAtTime(min, t + attack + sustain + release)
    n.gain.linearRampToValueAtTime(0, t + attack + sustain + release + 0.04)
    return n
  }
  osc(dest, type, f, t, duration, detune = 0) {
    const o = this.ctx.createOscillator()
    o.type = type
    o.frequency.setValueAtTime(f, t)
    o.detune.setValueAtTime(detune, t)
    o.connect(dest)
    o.start(t)
    o.stop(t + duration + 0.08)
    return o
  }
  noise(dest, when, duration, buffer = this.white) {
    const source = this.ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.connect(dest)
    source.start(when, this.rand() * buffer.duration)
    if (duration) source.stop(when + duration + 0.08)
  }
  init() {
    const ctx = (this.ctx = new AudioContext())
    const limiter = ctx.createDynamicsCompressor()
    limiter.threshold.value = -16
    limiter.knee.value = 12
    limiter.ratio.value = 5
    limiter.attack.value = 0.005
    limiter.release.value = 0.24
    limiter.connect(ctx.destination)
    this.master = this.gain(limiter, 0)
    this.music = this.gain(this.master, this.values.music)
    this.ambient = this.gain(this.master, this.values.ambient)
    // A parallel soft-clipped bus brings out the sequencer harmonics in flight.
    const drive = ctx.createWaveShaper()
    drive.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 7.5))
    drive.oversample = '2x'
    drive.connect(this.filter(this.gain(this.music, 0.028), 'lowpass', 1540))
    this.drive = this.gain(drive, 2.1)
    const sr = ctx.sampleRate
    this.white = ctx.createBuffer(1, sr * 6, sr)
    this.rainNoise = ctx.createBuffer(2, sr * 9, sr)
    const samples = this.white.getChannelData(0)
    for (let i = 0; i < samples.length; i++) samples[i] = this.rand() * 2 - 1
    // Reuse a bank of short resonant impulses instead of calculating millions
    // of trigonometric functions on the first interaction.
    const ping = Array.from({ length: 48 }, (_, i) => {
      const f = (hz(76 + i * 0.8) * Math.PI * 2) / sr
      return Float32Array.from(
        { length: 1100 },
        (_, j) => Math.sin(f * j * (1 + j * 0.00034)) * Math.exp(-j * 0.0065),
      )
    })
    for (let ch = 0; ch < 2; ch++) {
      const drops = this.rainNoise.getChannelData(ch)
      for (let i = 0; i < 16000; i++) {
        const offset = Math.floor(this.rand() * (drops.length - 1200))
        const impulse = ping[Math.floor(this.rand() * ping.length)]
        const power = 0.008 + this.rand() ** 5 * 0.16
        for (let j = 0; j < 1100; j++) drops[offset + j] += power * impulse[j]
      }
    }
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
    this.wet = this.gain(hall, 0.64)
    this.wet.connect(this.music)
    const delay = ctx.createDelay(1)
    delay.delayTime.value = beat * 0.75
    const echo = this.filter(this.pan(this.wet, 0.53), 'lowpass', 2600)
    delay.connect(echo)
    echo.connect(this.gain(delay, 0.38))
    this.echo = this.gain(delay, 0.62)
    this.echo.connect(this.wet)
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
      const hiss = this.pan(this.rain, p)
      this.noise(this.filter(air, 'lowpass', 340), 0)
      this.noise(this.filter(hiss, 'bandpass', 3800, 0.5), 0)
      const gust = this.filter(this.gain(air, 0.24), 'bandpass', 650, 1.2)
      const mod = ctx.createOscillator()
      mod.frequency.value = 0.065 + p * 0.019
      mod.connect(this.gain(gust.frequency, 300))
      mod.start()
      this.noise(gust, 0)
    }
    this.noise(this.gain(this.rain, 1.6), 0, 0, this.rainNoise)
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
    this.scene(this.index, this.mode, this.flying, this.paused)
    this.start = ctx.currentTime + 0.06
    this.step = 0
    this.nextEnv = this.start + 2
    this.engineTime = -10
    this.timer = setInterval(() => this.schedule(), 70)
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
    Object.assign(this, { index, mode, flying, paused })
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.rain.gain.setTargetAtTime([[0.046, 0, 0.033, 0][index], 0.005, 0.086, 0][mode], t, 0.75)
    this.wind.gain.setTargetAtTime([0.14, 0.18, 0.094, 0.15][index], t, 1)
    this.throttle(this.speed)
    this.nextEnv = t + 2.2
  }
  schedule() {
    if (!this.enabled || this.ctx.state !== 'running') return
    const now = this.ctx.currentTime
    const grid = beat * 0.25
    if (this.start + this.step * grid < now - 0.2) this.step = Math.ceil((now - this.start) / grid)
    while (this.start + this.step * grid < now + 0.35) {
      this.playStep(this.start + this.step * grid, this.step)
      this.step++
    }
    if (this.nextEnv < now + 0.1) {
      this.environment(now + 0.13)
      this.nextEnv = now + 9 + this.rand() * 12
    }
  }
  playStep(t, s) {
    const section = Math.floor(s / 32)
    const part = section % 16
    const [root, ...harmony] = progression[part]
    const sub = s % 32
    const bar = sub % 16
    const cruise = this.flying && !this.paused
    const intensity = cruise
      ? 1
      : [0.12, 0.14, 0.26, 0.35, 0.42, 0.55, 0.44, 0.28, 0.7, 0.85, 0.96, 1, 0.66, 0.55, 0.27, 0.12][part]
    if (!sub) {
      this.pad(t, harmony)
      const bass = this.envelope(this.wet, t, 0.093, 0.37, 4.41, 2.9)
      this.osc(bass, 'sine', hz(root), t, 8)
      this.osc(this.gain(bass, 0.32), 'triangle', hz(root + 12), t, 8, -4)
      if (s === 0 || part === 8 || part === 4) this.impact(t, part === 0 ? 0.34 : 0.24)
    }
    // Leave space between the answering lines on every other pass.
    for (const [offset, n, len, vel, from] of phrases[part]) {
      if (sub === offset * 4 && (section % 32 < 16 || part % 3 !== 1))
        this.lead(t, n, len * beat, vel, from)
    }
    if ([0, 3, 6, 8, 11, 14].includes(bar) && (intensity > 0.24 || bar === 0)) {
      const pitch = root + (bar === 11 ? 12 : 0)
      const bass = this.envelope(
        this.music,
        t,
        (bar === 0 ? 0.088 : 0.057) * (0.6 + intensity),
        0.012,
        0.025,
        0.5,
      )
      if (cruise || part === 10) bass.connect(this.drive)
      const f = this.filter(bass, 'lowpass', 175 + intensity * (bar === 0 ? 810 : 510), 1.6, t)
      f.frequency.exponentialRampToValueAtTime(67, t + 0.28)
      this.osc(f, 'sawtooth', hz(pitch), t, 0.57)
      this.osc(this.gain(f, 0.59), 'square', hz(pitch), t, 0.57, 6)
    }
    if (
      (bar === 0 && intensity > 0.3) ||
      (intensity > 0.6 && (bar === 8 || (bar === 6 && sub > 16) || sub === 27))
    )
      this.kick(t, intensity)
    if (intensity > 0.49 && bar === 8) this.snare(t, intensity)
    if (intensity > 0.45 && (bar % 4 === 2 || bar === 13 || sub === 31)) {
      const env = this.envelope(
        this.pan(this.music, this.rand() - 0.5),
        t,
        (bar % 4 === 2 ? 0.042 : 0.016) * intensity,
        0.002,
        0,
        0.095 + this.rand() * 0.09,
      )
      this.noise(this.filter(env, 'highpass', 7200), t, 0.2)
    }
    if (([2, 10, 19, 24, 30].includes(sub) && intensity > 0.38) || sub === 13 || sub === 28) {
      const n = harmony[([2, 10, 19, 24, 30, 13, 28].indexOf(sub) + part) % 4] + 12
      this.pluck(t, n, 0.023 * (0.45 + intensity))
    }
  }
  pad(t, notes) {
    for (let i = 0; i < notes.length; i++) {
      const onset = t + this.rand() * 0.24
      const gain = this.envelope(
        this.pan(this.wet, (i - 1.5) * 0.34),
        onset,
        0.021,
        1.9 + this.rand(),
        2.48,
        5.6,
      )
      const f = this.filter(gain, 'lowpass', 320, 0.9, onset)
      f.frequency.exponentialRampToValueAtTime(1550 + this.rand() * 830, onset + 3.1)
      f.frequency.exponentialRampToValueAtTime(363, onset + 8.9)
      for (const detune of [-7, 6]) {
        const o = this.osc(f, 'sawtooth', hz(notes[i]), onset, 11.3, detune)
        o.detune.linearRampToValueAtTime(detune + this.rand() * 9 - 4.5, onset + 6)
      }
      this.osc(this.gain(gain, 0.82), 'sine', hz(notes[i]), onset, 10.8)
    }
  }
  lead(t, n, d, vel, from = n - 0.4) {
    const env = this.envelope(this.pan(this.echo, -0.16), t, vel * 0.043, 0.32, d * 0.51, 2.2)
    const f = this.filter(env, 'lowpass', 490, 1.1, t)
    f.frequency.exponentialRampToValueAtTime(1270 + vel * 960, t + 0.62)
    f.frequency.exponentialRampToValueAtTime(522, t + 0.8 + d * 0.65)
    const vibrato = this.envelope(null, t, 10, 0.88, d * 0.48, 1.4)
    this.osc(vibrato, 'sine', 4.6, t, d + 2.8)
    for (const drift of [-8, 5]) {
      const voice = this.osc(f, 'sawtooth', hz(from), t, d + 2.8, drift)
      voice.frequency.exponentialRampToValueAtTime(hz(n), t + 0.16)
      vibrato.connect(voice.detune)
    }
    this.osc(this.gain(env, 0.83), 'triangle', hz(n - 12), t, d + 2.8)
  }
  pluck(t, n, vel) {
    const gain = this.envelope(this.pan(this.echo, -0.64 + this.rand() * 0.44), t, vel, 0.01, 0, 1.66)
    this.osc(gain, 'triangle', hz(n), t, 1.7)
    this.osc(this.gain(gain, 0.46), 'sine', hz(n) * 2.003, t, 1.7)
  }
  kick(t, k) {
    const amp = this.envelope(this.music, t, 0.24 * k, 0.004, 0.018, 0.54)
    const o = this.osc(amp, 'sine', 148, t, 0.59)
    o.frequency.exponentialRampToValueAtTime(53, t + 0.077)
    o.frequency.exponentialRampToValueAtTime(38, t + 0.44)
    this.noise(
      this.filter(this.envelope(this.music, t, 0.056 * k, 0.001, 0, 0.044), 'lowpass', 1120),
      t,
      0.08,
    )
  }
  snare(t, k) {
    this.noise(
      this.filter(this.envelope(this.wet, t, 0.12 * k, 0.006, 0.02, 0.39), 'bandpass', 1400, 0.65),
      t,
      0.46,
    )
    for (const hz of [170, 241, 563])
      this.osc(this.envelope(this.wet, t, k * 0.029, 0.004, 0, 0.29), 'sine', hz, t, 0.32)
  }
  impact(t, k) {
    const hit = this.envelope(this.wet, t, k, 0.016, 0, 3.2)
    this.noise(this.filter(hit, 'lowpass', 178), t, 3.3)
    const sweep = this.filter(this.gain(hit, 0.24), 'bandpass', 1800, 2.5, t)
    sweep.frequency.exponentialRampToValueAtTime(160, t + 1.6)
    this.noise(sweep, t, 3.3)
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
    } else {
      this.passBy(-0.67, 138)
    }
  }
  passBy(x, range) {
    if (!this.enabled || range > 182 || Math.abs(x) > 0.85) return
    const t = this.ctx.currentTime + 0.03
    if (t - this.engineTime < 6) return
    this.engineTime = t
    const p = this.pan(this.space, clamp(x * 1.6, -1, 1))
    p.pan.linearRampToValueAtTime(clamp(-x * 2, -1, 1), t + 3)
    const env = this.envelope(p, t, 0.17, 1.04, 0.09, 2.93)
    const engine = this.filter(env, 'bandpass', 280, 1.7)
    engine.frequency.exponentialRampToValueAtTime(1000, t + 1.13)
    engine.frequency.exponentialRampToValueAtTime(140, t + 3.6)
    this.noise(engine, t, 4.2)
    for (const f of [122, 245, 491]) {
      const o = this.osc(this.gain(env, 0.061), 'triangle', f, t, 4.2)
      o.frequency.exponentialRampToValueAtTime(f * 1.16, t + 0.9)
      o.frequency.exponentialRampToValueAtTime(f * 0.6, t + 1.6)
    }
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
