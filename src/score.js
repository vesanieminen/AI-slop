import { Synth, hz } from './synth.js'
import { random } from './world.js'
import { songs } from './songs.js'

// Each arrangement owns its dry and reverb sends. Both fade when the district
// changes, leaving just the tail of the shared hall in the new scene.
export class Score extends Synth {
  constructor(mix, index) {
    super()
    this.song = songs[index]
    this.rand = random(132 + index * 137)
    const ctx = (this.ctx = mix.ctx)
    this.white = mix.white
    this.beat = 60 / this.song.bpm
    this.grid = this.beat / this.song.division
    this.music = this.gain(mix.music, 0)
    this.send = this.gain(mix.hall, 0)
    this.wet = this.gain(this.music, 0.64)
    this.wet.connect(this.send)
    this.echo = this.gain(this.wet, 0.62)
    const step = this.beat * [0.75, 2 / 3, 0.75, 0.5][index]
    // Two clocked reflections have finite tails, even after rapid scene changes.
    for (const [tap, pan, level] of [
      [1, 0.53, 0.34],
      [2, -0.57, 0.15],
    ]) {
      const delay = ctx.createDelay(2)
      delay.delayTime.value = step * tap
      this.echo.connect(delay)
      delay.connect(this.filter(this.pan(this.gain(this.wet, level), pan), 'lowpass', 2600 / tap))
    }
    if (index === 0) {
      // A parallel soft-clipped bus brings out the sequencer harmonics in flight.
      const drive = ctx.createWaveShaper()
      drive.curve = Float32Array.from({ length: 2049 }, (_, i) => Math.tanh((i / 1024 - 1) * 7.5))
      drive.oversample = '2x'
      drive.connect(this.filter(this.gain(this.music, 0.028), 'lowpass', 1540))
      this.drive = this.gain(drive, 2.1)
    }
    this.fade([1, 0.92, 0.99, 0.86][index], 0.16)
  }
  fade(level, seconds) {
    for (const bus of [this.music, this.send]) {
      bus.gain.setTargetAtTime(level, this.ctx.currentTime, seconds)
    }
  }
  play(t, step, cruise) {
    this.song.play(this, t, step, cruise)
  }
  pad(t, notes) {
    for (let i = 0; i < notes.length; i++) {
      const onset = t + this.rand() * 0.24
      const gain = this.envelope(
        this.pan(this.wet, (i - 1.5) * 0.34),
        onset,
        0.031,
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
    const env = this.envelope(this.pan(this.echo, -0.16), t, vel * 0.096, 0.28, d * 0.51, 2.2)
    const f = this.filter(env, 'lowpass', 490, 1.1, t)
    f.frequency.exponentialRampToValueAtTime(1530 + vel * 1180, t + 0.62)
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
    const amp = this.envelope(this.music, t, 0.22 * k, 0.004, 0.018, 0.54)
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
    this.brush(t + 0.009, k * 0.128, -0.22, 0.35, 4280)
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
  // Swelling string voices. Slow independent drift keeps a held chord moving
  // without retriggering it or putting vibrato on the whole stereo image.
  strings(t, notes, duration, level, brightness) {
    for (const [i, n] of notes.entries()) {
      const start = t + 0.09 * this.rand()
      const side = i / (notes.length - 1) - 0.5
      const attack = duration * (0.17 + 0.16 * this.rand())
      const out = this.envelope(this.pan(this.wet, side), start, level, attack, duration * 0.51, 3.9)
      const tone = this.filter(out, 'lowpass', 240, 0.42, start)
      tone.frequency.exponentialRampToValueAtTime(
        brightness * (0.85 + this.rand() * 0.3),
        start + duration * 0.54,
      )
      tone.frequency.exponentialRampToValueAtTime(380, start + duration + 0.8)
      for (const sign of [-1, 1]) {
        const cents = sign * (3 + this.rand() * 7)
        const o = this.osc(tone, 'sawtooth', hz(n), start, duration + 4, cents)
        o.detune.linearRampToValueAtTime(cents * 0.41, start + duration * 0.4)
        o.detune.linearRampToValueAtTime(cents * 1.37, start + duration)
      }
      this.osc(this.gain(tone, 0.44), 'triangle', hz(n) * 0.999, start, duration + 4)
    }
  }
  bass(t, n, duration, level, from = n + 0.27) {
    const out = this.envelope(
      this.music,
      t,
      level,
      Math.min(0.06, duration * 0.16),
      duration * 0.61,
      duration * 0.58 + 0.3,
    )
    const tone = this.filter(out, 'lowpass', 535, 0.5, t)
    tone.frequency.exponentialRampToValueAtTime(148, t + duration * 0.91)
    for (const [ratio, amp, type] of [
      [1, 1, 'sine'],
      [2.002, 0.33, 'triangle'],
      [3.001, 0.14, 'sawtooth'],
    ]) {
      const o = this.osc(this.gain(tone, amp), type, hz(from) * ratio, t, duration * 1.25 + 0.38)
      o.frequency.exponentialRampToValueAtTime(hz(n) * ratio, t + Math.min(0.18, duration * 0.31))
    }
  }
  // An FM tine loses its metallic attack faster than its fundamental.
  tine(t, n, level, side, duration = 4.8) {
    const out = this.pan(this.echo, side)
    const amp = this.envelope(out, t, level, 0.008, 0.06, duration)
    const f = hz(n)
    const carrier = this.osc(amp, 'sine', f, t, duration + 0.12)
    const mod = this.envelope(carrier.frequency, t, f * level * 8.4, 0.003, 0.01, 1.52)
    this.osc(mod, 'sine', f * 2.004, t, 1.6)
    this.osc(this.gain(amp, 0.27), 'triangle', f * 1.004, t, duration + 0.12)
    this.osc(this.envelope(out, t, level * 0.21, 0.002, 0, 1.5), 'sine', f * 4.011, t, 1.53)
  }
  // Two slowly bending harmonics rise out of the water and sink back down.
  call(t, from, n, duration, side) {
    const out = this.pan(this.echo, side)
    const body = this.envelope(out, t, 0.109, duration * 0.31, duration * 0.29, duration)
    const bend = this.envelope(null, t, 19, duration * 0.44, 0, duration)
    this.osc(bend, 'sine', 1.8, t, duration * 1.5)
    for (const [ratio, level] of [
      [1, 1],
      [2.004, 0.43],
      [3.006, 0.12],
    ]) {
      const o = this.osc(this.gain(body, level), 'sine', hz(from) * ratio, t, duration * 1.65)
      o.frequency.exponentialRampToValueAtTime(hz(n) * ratio, t + duration * 0.38)
      o.frequency.exponentialRampToValueAtTime(hz(n - 0.18) * ratio, t + duration * 0.61)
      o.frequency.exponentialRampToValueAtTime(hz(n - 4) * ratio, t + duration)
      bend.connect(o.detune)
    }
  }
  // Hollow drum head and a short, pitched rim. Each hit relaxes in pitch.
  drum(t, f, level, side = 0) {
    const out = this.pan(this.wet, side)
    const tail = f > 300 ? 0.31 : 1.04
    for (const [ratio, vol] of [
      [1, 1],
      [1.53, 0.32],
      [2.19, 0.19],
    ]) {
      const duration = tail / ratio
      const o = this.osc(
        this.envelope(out, t, vol * level, 0.003, 0.012, duration),
        'sine',
        f * ratio * 1.34,
        t,
        duration + 0.04,
      )
      o.frequency.exponentialRampToValueAtTime(f * ratio, t + 0.051)
      o.frequency.exponentialRampToValueAtTime(f * ratio * 0.88, t + duration)
    }
    this.brush(t, level * 0.68, side, tail * 0.19, f > 300 ? 3200 : 1150)
  }
  brush(t, level, side, duration, center) {
    const out = this.envelope(this.pan(this.wet, side), t, level, 0.006, 0.007, duration)
    const noise = this.filter(out, 'bandpass', center, 0.82, t)
    noise.frequency.exponentialRampToValueAtTime(center * 0.44, t + duration)
    this.noise(noise, t, duration + 0.04)
  }
  // A plectrum strike excites progressively sharper, faster-decaying modes.
  zither(t, n, level, side, bend = 0) {
    const out = this.pan(this.echo, side)
    const f = hz(n)
    const harmonics = [1, 0.42, 0.28, 0.13, 0.17, 0.063]
    for (const [i, amp] of harmonics.entries()) {
      const mode = i + 1
      const pitch = f * mode * Math.sqrt(1 + 0.00055 * mode * mode)
      const tail = 3.6 / mode ** 0.72
      const o = this.osc(
        this.envelope(out, t, level * amp, 0.003, 0.024, tail),
        'sine',
        pitch * 1.012,
        t,
        tail + 0.04,
      )
      o.frequency.exponentialRampToValueAtTime(pitch, t + 0.074)
      if (bend) {
        o.frequency.setValueAtTime(pitch, t + 0.22)
        o.frequency.exponentialRampToValueAtTime(pitch * 2 ** (bend / 12), t + 0.43)
      }
    }
    this.brush(t, level * 0.68, side, 0.13, 3560)
  }
  flute(t, from, n, duration) {
    const out = this.pan(this.wet, 0.2)
    const f = hz(n)
    const amp = this.envelope(out, t, 0.084, 0.16, duration * 0.73, 0.92)
    const vibrato = this.envelope(null, t, 18, 0.54, duration * 0.4, 1.3)
    this.osc(vibrato, 'sine', 4.38 + 0.56 * this.rand(), t, duration + 1.85)
    for (const [ratio, level] of [
      [1, 1],
      [2, 0.27],
      [3, 0.088],
    ]) {
      const o = this.osc(this.gain(amp, level), 'sine', hz(from) * ratio, t, duration + 1.14)
      o.frequency.exponentialRampToValueAtTime(f * ratio, t + 0.14)
      o.frequency.setValueAtTime(f * ratio, t + duration * 0.78)
      o.frequency.exponentialRampToValueAtTime(f * ratio * 0.982, t + duration + 0.12)
      vibrato.connect(o.detune)
    }
    this.noise(this.filter(this.gain(amp, 0.93), 'bandpass', f * 2.08, 3.8, t), t, duration + 1.04)
    this.brush(t, 0.043, 0.19, 0.39, 3160)
  }
  brass(t, n, beats, level) {
    const length = this.beat * beats
    const out = this.envelope(this.wet, t, 0.043 * level, 0.12, length * 0.68, 1.66)
    const filter = this.filter(out, 'lowpass', 375, 0.71, t)
    filter.frequency.exponentialRampToValueAtTime(3100, t + 0.22)
    filter.frequency.exponentialRampToValueAtTime(860, t + length + 0.06)
    for (const [drift, side] of [
      [-9, -0.46],
      [7, 0.46],
      [1, 0],
    ]) {
      const o = this.osc(this.pan(filter, side), 'sawtooth', hz(n - 0.65), t, length + 1.85, drift)
      o.frequency.exponentialRampToValueAtTime(hz(n), t + 0.11)
      o.detune.linearRampToValueAtTime(-drift * 0.47, t + length + 0.52)
    }
    this.osc(this.gain(out, 0.68), 'triangle', hz(n - 12), t, length + 1.85)
  }
  pulse(t, n, level, side) {
    const amp = this.envelope(this.pan(this.echo, side), t, level, 0.009, 0.027, 0.96)
    const f = this.filter(amp, 'lowpass', 3770, 2.2, t)
    f.frequency.exponentialRampToValueAtTime(281, t + 0.31)
    this.osc(f, 'sawtooth', hz(n), t, 1.05)
    this.osc(this.gain(f, 0.63), 'triangle', hz(n + 12), t, 1.05, 4)
  }
}
