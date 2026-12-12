export const hz = (n) => 440 * Math.pow(2, (n - 69) / 12)
const min = 0.00001

// Small Web Audio building blocks shared by the instruments and the city.
export class Synth {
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
    return source
  }
}
