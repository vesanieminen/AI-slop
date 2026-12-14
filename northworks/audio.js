// A low motor bed, band-limited ventilation, and an individual arc for each bay.
export function workshopSound() {
  const ctx = new AudioContext()
  const master = ctx.createGain()
  master.gain.value = 0.29
  master.connect(ctx.destination)
  const noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const samples = noise.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  function voice(freq, volume, kind, duration = 0) {
    const gain = ctx.createGain()
    gain.gain.value = volume
    gain.connect(master)
    let src
    if (kind === 'noise') {
      src = ctx.createBufferSource()
      src.buffer = noise
      src.loop = true
      const filter = ctx.createBiquadFilter()
      filter.type = 'bandpass'
      filter.frequency.value = freq
      filter.Q.value = 0.727
      src.connect(filter).connect(gain)
    } else {
      src = ctx.createOscillator()
      src.frequency.value = freq
      src.type = kind
      src.connect(gain)
    }
    src.start()
    if (duration) {
      gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration)
      src.stop(ctx.currentTime + duration)
    }
    return gain
  }
  voice(82, 0.076, 'sine')
  voice(122, 0.035, 'triangle')
  voice(124.31, 0.026, 'sine')
  voice(330, 0.124, 'noise')
  voice(1674, 0.019, 'noise')
  const arcs = [1, 2, 3].map((n) => {
    const gain = voice(2400 + n * 883, 0, 'noise'),
      pan = ctx.createStereoPanner()
    gain.disconnect()
    gain.connect(pan).connect(master)
    return { gain, pan }
  })
  let step = 0
  function update(dt, player, positions, flash) {
    const t = ctx.currentTime
    arcs.forEach(({ gain, pan }, i) => {
      const dx = positions[i].x - player.x,
        dz = positions[i].z - player.z,
        d = Math.hypot(dx, dz)
      const level = (flash.getComponent(i) * 0.27) / (1 + d * d * 0.175)
      gain.gain.setTargetAtTime(level, t, 0.035)
      pan.pan.setTargetAtTime(
        (dx * Math.cos(player.yaw) - dz * Math.sin(player.yaw)) / Math.max(0.5, d),
        t,
        0.08,
      )
    })
    step += dt * player.speed
    if (step > 1.46 && !player.jump) {
      step = 0
      voice(89, 0.108, 'sine', 0.141)
      voice(534, 0.218, 'noise', 0.157)
    }
  }
  return {
    ctx,
    update,
    chime() {
      voice(678, 0.19, 'sine', 0.15)
      voice(1017, 0.086, 'sine', 0.325)
    },
  }
}
