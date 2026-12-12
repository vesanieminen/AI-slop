import { PerspectiveCamera, Vector3 } from 'three'
import { Soundtrack } from '../src/sound.js'

const rate = 24000
function check(value, message) {
  if (!value) throw new Error(message)
}
function rms(data, from, until) {
  const section = data.subarray(from * rate, until * rate)
  return Math.sqrt(section.reduce((sum, value) => sum + value * value, 0) / section.length)
}

// Advance the browser's audio clock independently of the GPU and wall clock.
async function render(seconds, interval, update) {
  const ctx = new OfflineAudioContext(2, seconds * rate, rate)
  const sound = new Soundtrack()
  sound.init(ctx)
  sound.master.gain.value = 0.82
  sound.enabled = true
  update(sound, 0)
  let next = ctx.suspend(interval)
  const rendering = ctx.startRendering()
  for (let i = 1; i < seconds / interval; i++) {
    await next
    update(sound, i * interval)
    if ((i + 1) * interval < seconds) next = ctx.suspend((i + 1) * interval)
    await ctx.resume()
  }
  const audio = await rendering
  const channels = [audio.getChannelData(0), audio.getChannelData(1)]
  for (const channel of channels) {
    check(
      channel.every((v) => Number.isFinite(v) && Math.abs(v) < 1),
      'Invalid audio sample',
    )
  }
  return channels
}

async function music() {
  const names = new Set()
  const tracks = await render(12, 3, (sound, time) => {
    sound.level('ambient', 0)
    const index = time / 3
    sound.scene(index, 0, false, false)
    const score = sound.score
    names.add(score.song.title)
    const start = sound.start
    sound.scene(index, 2, true, false)
    sound.scene(index, 2, true, true)
    check(score === sound.score && sound.start === start, 'Flight or weather restarted the music')
    for (let i = 0; i * score.grid < 3; i++) score.play(start + i * score.grid, i, true)
  })
  check(names.size === 4, 'Expected one song per district')
  for (const channel of tracks) {
    for (let i = 0.5; i < 12; i += 0.5) {
      check(rms(channel, i, i + 0.5) > 0.003, 'Gap during song playback or transition')
    }
  }
  return [...names]
}

async function storm() {
  // Isolate the recording at the default mix and render across its 36 s loop.
  const ctx = new OfflineAudioContext(2, 37 * rate, rate)
  const sound = new Soundtrack()
  sound.scene(0, 2, false, false)
  sound.init(ctx)
  sound.wind.disconnect()
  sound.master.gain.value = 0.82
  sound.enabled = true
  await sound.loadRain()
  const audio = await ctx.startRendering()
  for (const channel of [0, 1]) {
    const data = audio.getChannelData(channel)
    const level = rms(data, 3, 36)
    check(level > 0.005 && level < 0.011, 'Storm rain is missing or too loud')
    for (let i = 0; i < 10; i++) {
      const start = 35.9 + i * 0.02
      check(rms(data, start, start + 0.02) > 0.4 * level, 'Gap at the rain loop boundary')
    }
  }
}

async function traffic() {
  const camera = new PerspectiveCamera()
  const car = { position: new Vector3(), scale: new Vector3(1, 1, 1), visible: true }
  // Two passes four seconds apart. Look back for the second pass, so a car
  // on the same road lane must now be heard in the opposite ear.
  const [left, right] = await render(8, 0.05, (sound, time) => {
    if (time === 0) {
      sound.scene(0, 3, true, false)
      for (const bus of [sound.engine, sound.wind, sound.rain]) bus.disconnect()
    }
    camera.rotation.y = time < 4 ? 0 : Math.PI
    car.position.set(-14, 3, 68 * ((time % 4) - 2))
    if (time === 7) sound.scene(0, 3, true, true)
    if (time === 7.25) sound.level('ambient', 0)
    sound.passBy([car], camera, time)
    const current = sound.flybys.cars[0]
    if (time === 1.5) check(current.shift > 1, 'Expected a higher pitch on approach')
    if (time === 2.5) check(current.shift < 1, 'Expected a lower pitch after passing')
    if (time >= 7) check(!current?.voice, 'Engines remained live on pause')
  })
  for (const [t, near, far] of [
    [2, left, right],
    [6, right, left],
  ]) {
    const peak = rms(near, t - 0.15, t + 0.15)
    check(peak > 0.01 && peak > 2 * rms(far, t - 0.15, t + 0.15), 'Missing directional flyby')
    check(peak > 3 * rms(near, t - 1.5, t - 1), 'Engine did not grow louder on approach')
    check(peak > 2 * rms(near, t + 1, t + 1.5), 'Engine did not recede')
    check(rms(near, 7.75, 8) < 0.0001, 'City slider did not mute traffic')
  }
}

export async function run() {
  await storm()
  await traffic()
  return music()
}
