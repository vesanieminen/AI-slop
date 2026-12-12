import { WebGLRenderer } from 'three'
import { districts, modes, rainfall, clamp, smooth, ranges } from './world.js'
import { overview } from './overlooks.js'
import { Soundtrack } from './sound.js'
import { songs } from './songs.js'
import { canvasRenderer, paintedView } from './fallback.js'

const $ = (s) => document.querySelector(s)
const on = (s, fn) => $(s).addEventListener('click', fn)
const icon = (s, name) => $(s + ' use').setAttribute('href', '#i-' + name)
const pauseFor = (ms) => new Promise((resolve) => setTimeout(resolve, ms))
const params = new URLSearchParams(location.search)
const gpuCanvas = document.createElement('canvas')
const gl = gpuCanvas.getContext('webgl2', {
  alpha: false,
  antialias: false,
  // Keep the composed frame visible across WebKit presentation, resizing
  // and static reduced-motion views. All depth tests run offscreen.
  preserveDrawingBuffer: true,
  depth: false,
  powerPreference: 'high-performance',
})
const fallback = !gl
const prefs = {
  get(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem('lc-' + key)) ?? fallback
    } catch {
      return fallback
    }
  },
  set(key, val) {
    try {
      localStorage.setItem('lc-' + key, JSON.stringify(val))
    } catch {}
  },
}
const sound = new Soundtrack()
const newSeed = () => (crypto.getRandomValues(new Uint32Array(1))[0] % 900000) + 100000
let id = Math.max(
  0,
  districts.findIndex((d) => d.id === params.get('district')),
)
let seed = clamp(parseInt(params.get('seed')) || newSeed(), 1, 999999)
let flying = false,
  paused = false,
  speed = 1,
  scene,
  renderer,
  working = false
// Only an explicit choice follows the visitor to other districts and into share links.
let skyOverride = Math.max(0, modes.indexOf(params.get('sky')))
let reduced = prefs.get('motion', matchMedia('(prefers-reduced-motion: reduce)').matches)
let quality = prefs.get('quality', 'auto'),
  resolution = 1
// Begin conservatively on mobile and respond to measured frame time.
const compactGPU = matchMedia('(pointer:coarse)').matches || (navigator.deviceMemory ?? 8) < 4
let autoTier = compactGPU ? 1 : 2
const view = $('#view')
const resetPose = () => ({ x: 0, y: 0, zoom: 1, hoverX: 0, hoverY: 0 })
const target = resetPose()
const state = {
  t: 0,
  dt: 0,
  h: 1,
  w: 1,
  mode: 0,
  flash: 0,
  eventId: 0,
  rainfall: 0,
  reduced,
  firstPerson: params.get('view') === 'forward',
  thrust: 1,
  tier: autoTier,
  lens: clamp(prefs.get('bloom', 1), 0, 2),
  look: resetPose(),
  passBy: (ships, camera, time) => sound.passBy(ships, camera, time),
  crossing: () => sound.crossing(),
}

let toastTimer
function toast(message, ms = 2400) {
  clearTimeout(toastTimer)
  $('#toast').textContent = message
  $('#toast').classList.add('visible')
  toastTimer = setTimeout(() => $('#toast').classList.remove('visible'), ms)
}
function resize() {
  state.tier = { high: 2, ultra: 3, low: 0 }[quality] ?? autoTier
  $('#range-note').hidden = !flying
  if (flying) $('#range-note span').textContent = ranges[state.tier] / 1000 + ' km'
  const scale =
    quality === 'auto'
      ? resolution
      : quality === 'low'
        ? 0.76
        : quality === 'ultra'
          ? Math.min(3, Math.max(1.25, devicePixelRatio))
          : Math.min(devicePixelRatio, 2)
  const pixels = [1900000, 2800000, 4750000, 8400000][state.tier] * (flying || state.tier === 3 ? 1 : 1.55)
  const limit = renderer?.capabilities?.maxTextureSize ?? 8192
  const ratio = Math.min(
    scale,
    limit / Math.max(innerWidth, innerHeight),
    Math.sqrt(pixels / (innerWidth * innerHeight)),
  )
  state.w = Math.max(1, Math.round(innerWidth * ratio))
  state.h = Math.max(1, Math.round(innerHeight * ratio))
  const canvas = renderer?.domElement
  if (canvas && (canvas.width !== state.w || canvas.height !== state.h)) {
    renderer.setSize(state.w, state.h, false)
  }
}
window.addEventListener('resize', resize)
function reset() {
  if (flying && !state.firstPerson) state.look.x -= Math.round(state.look.x / 2) * 2
  Object.assign(target, resetPose())
}
function address() {
  const url = new URL(location.href)
  url.search = ''
  url.hash = ''
  if (id || flying) url.searchParams.set('district', districts[id].id)
  if (flying) url.searchParams.set('seed', seed)
  if (flying && state.firstPerson) url.searchParams.set('view', 'forward')
  if (skyOverride) url.searchParams.set('sky', modes[skyOverride])
  history.replaceState(null, '', url)
}
function applyWeather() {
  const district = districts[id]
  const mode = skyOverride || modes.indexOf(district.defaultSky ?? 'local')
  if (mode !== state.mode) nextThunder = 6
  state.mode = mode
  state.rainfall = rainfall(id, mode)
  $('#weather').value = modes[mode]
  sound.scene(id, mode, flying, paused)
}
function updateLabels() {
  $('#districts').hidden = flying
  $('#piloting').hidden = !flying
  $('#angle').hidden = !flying
  icon('#angle', state.firstPerson ? 'orbit' : 'forward')
  const cameraHint = state.firstPerson ? 'Switch to chase view' : 'Switch to forward view'
  $('#angle').setAttribute('aria-label', cameraHint)
  $('#angle').title = cameraHint + ' (C)'
  if (!fallback)
    $('.hint').textContent =
      flying && !state.firstPerson
        ? 'Drag to orbit the Kestrel. Pinch or scroll to zoom. Double-tap to reset. Press C to switch cameras.'
        : 'Drag to look around. Scroll or pinch to zoom. Double-tap to reset your view.'
  $('#fly').classList.toggle('exit', flying)
  $('#fly span').textContent = flying ? 'End flight' : 'Start flight'
  icon('#fly', flying ? 'close' : 'fly')
  $('#label').textContent = flying ? 'Route ' + String(seed).padStart(6, '0') : 'District 0' + (id + 1)
  $('h1').textContent = districts[id].name
  $('#track-title').textContent = songs[id].title
  document.querySelectorAll('#steps button').forEach((el, i) => el.setAttribute('aria-current', i === id))
  $('#speed span').textContent = speed + '×'
  $('#speed').setAttribute('aria-label', 'Flight speed ' + speed + ' times. Change speed')
  icon('#pause', paused ? 'play' : 'pause')
  $('#pause').title = paused ? 'Resume flight (Space)' : 'Pause flight (Space)'
  $('#pause').setAttribute('aria-label', paused ? 'Resume flight' : 'Pause flight')
  if (scene) address()
}
let last = 0,
  frames = 0,
  elapsed = 0,
  thunder = 0,
  nextThunder = 6
let queuedTravel
function render(now) {
  const interval = Math.max(0, (now - last) * 0.001)
  const dt = Math.min(interval, 0.12)
  last = now
  if (!scene || document.hidden || gl?.isContextLost()) return
  const look = state.look
  for (const key in look) look[key] = smooth(look[key], target[key], reduced ? 30 : 6, dt)
  if (!reduced || (flying && !paused)) state.t += dt
  state.dt = paused ? 0 : dt * speed
  state.thrust = smooth(state.thrust, paused ? 0 : speed, 6, dt)
  state.reduced = reduced
  if (state.mode === 2 && !reduced) {
    nextThunder -= dt
    if (nextThunder < 0) {
      nextThunder = 9 + Math.random() * 18
      thunder = 0.68
      state.eventId++
      sound.thunder()
    }
  } else thunder = 0
  thunder = Math.max(0, thunder - dt)
  state.flash = thunder * 0.56 * (0.5 + 0.5 * Math.sin(thunder * 28))
  if (!working && quality === 'auto' && dt > 0 && (!reduced || (flying && !paused))) {
    elapsed += interval
    frames++
    if (elapsed > 2.8 || (frames >= 4 && frames / elapsed < 13)) {
      const rate = frames / elapsed
      const old = resolution
      const oldTier = autoTier
      const min = flying ? Math.min(0.81, 740 / Math.max(innerWidth, innerHeight)) : 0.87
      if (rate < 31) {
        if (rate < 19 || resolution <= 0.91) autoTier = Math.max(0, autoTier - 1)
        if (rate < 19 || oldTier === autoTier)
          resolution = Math.max(min, resolution * (rate < 14 ? 0.67 : 0.85))
      } else if (rate > 54) {
        if (resolution < 1) resolution = Math.min(1, resolution + 0.13)
        else if (autoTier < 2) autoTier++
        else if (resolution < Math.min(2, Math.max(1, devicePixelRatio)))
          resolution = Math.min(2, devicePixelRatio, resolution + 0.12)
        else if (!compactGPU && rate > 58) autoTier = 3
      }
      if (old !== resolution || oldTier !== autoTier) resize()
      elapsed = frames = 0
    }
  }
  // Changing a canvas's size clears its pixels. Always draw after adapting.
  scene.render(renderer, state)
}
function tick(now) {
  if (
    !document.hidden &&
    (!reduced ||
      (flying && (!paused || state.thrust > 0.001)) ||
      Object.keys(target).some((k) => Math.abs(target[k] - state.look[k]) > 0.0001))
  )
    render(now)
  requestAnimationFrame(tick)
}
async function travel(index, flight = false, route = seed, first = false) {
  if (working) {
    queuedTravel = [index, flight, route]
    return
  }
  working = true
  const duration = first || reduced ? 0 : 340
  const veil = $('#transition')
  const waiting = setTimeout(() => {
    $('#fly').setAttribute('aria-busy', 'true')
    $('#fly span').textContent = flight ? 'Preparing flight…' : 'Loading…'
  }, 500)
  try {
    if (!first) sound.chime(flight ? 'flight' : 'district')
    const load = flight
      ? import('./flight.js').then((m) => m.flight(index, route))
      : fallback
        ? paintedView(index)
        : overview(index)
    const next = await load
    if (duration) {
      veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration, fill: 'forwards' })
      await pauseFor(duration)
    }
    scene?.dispose()
    scene = next
    id = index
    flying = flight
    if (!flight) state.firstPerson = false
    paused = false
    seed = route
    reset()
    Object.assign(state.look, target)
    updateLabels()
    // Once Start flight becomes End flight, keep keyboard focus on the
    // relevant transport control so Space pauses the newly started route.
    if (flying && document.activeElement === $('#fly')) $('#pause').focus({ preventScroll: true })
    applyWeather()
    state.t = 0
    autoTier = compactGPU ? 1 : 2
    resolution = Math.min(devicePixelRatio, flying ? 1.16 : 1.7)
    frames = elapsed = 0
    resize()
    last = performance.now()
    render(last)
    // A reduced-motion overview may have no further animation frames.
    gl?.flush()
    $('#poster').hidden = true
    document.body.dataset.scene = flying ? 'flight' : districts[id].id
    if (!first && flying)
      toast(
        state.firstPerson
          ? 'Drag to look around  ·  Double-tap to center'
          : 'Drag to orbit  ·  Pinch or scroll to zoom',
        3100,
      )
  } catch (e) {
    console.error(e)
    toast('Could not load this view. Try again.', 4000)
    if (first && flight) {
      queuedTravel = [index, false, route, true]
    }
  } finally {
    clearTimeout(waiting)
    if ($('#fly').hasAttribute('aria-busy')) {
      $('#fly').removeAttribute('aria-busy')
      $('#fly span').textContent = flying ? 'End flight' : 'Start flight'
    }
    if (duration) {
      veil.getAnimations().forEach((a) => a.cancel())
      veil.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 540 })
    }
    working = false
    if (queuedTravel) {
      const destination = queuedTravel
      queuedTravel = null
      travel(...destination)
    }
  }
}
function step(n) {
  if (!flying) travel((id + n + districts.length) % districts.length)
}
districts.forEach((d, i) => {
  const b = document.createElement('button')
  b.title = d.name
  b.setAttribute('aria-label', d.name)
  b.onclick = () => i !== id && travel(i)
  $('#steps').append(b)
})
on('#next', () => step(1))
on('#prev', () => step(-1))
on('#fly', () => travel(id, !flying))
on('#angle', () => {
  state.firstPerson = !state.firstPerson
  reset()
  Object.assign(state.look, target)
  updateLabels()
  toast(state.firstPerson ? 'Forward view' : 'Chase view  ·  Drag to orbit', 1600)
  render(performance.now())
})
on('#shuffle', () => travel(id, true, newSeed()))
on('#pause', () => {
  paused = !paused
  updateLabels()
  sound.scene(id, state.mode, flying, paused)
})
on('#speed', () => {
  speed = { 1: 1.5, 1.5: 2, 2: 0.5, 0.5: 1 }[speed]
  sound.throttle(speed)
  updateLabels()
})

const pointers = new Map()
let tapped = 0,
  start = null
const separation = () => {
  const [a, b] = pointers.values()
  return Math.hypot(a.x - b.x, a.y - b.y)
}
view.onpointerdown = (e) => {
  view.setPointerCapture(e.pointerId)
  pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
  start = pointers.size === 1 ? [e.clientX, e.clientY] : null
}
view.onpointermove = (e) => {
  const p = pointers.get(e.pointerId)
  if (!p) {
    if (e.pointerType === 'mouse' && !reduced) {
      target.hoverX = (e.clientX / innerWidth) * 2 - 1
      target.hoverY = (e.clientY / innerHeight) * 2 - 1
    }
    return
  }
  const dist = pointers.size === 2 ? separation() : null
  const dx = e.clientX - p.x,
    dy = e.clientY - p.y
  p.x = e.clientX
  p.y = e.clientY
  if (dist) target.zoom = clamp((target.zoom * separation()) / dist, 1, 2.7)
  else {
    target.x =
      flying && !state.firstPerson
        ? target.x - (dx * 1.72) / innerWidth
        : clamp(target.x - (dx * 2.7) / innerWidth, -1, 1)
    target.y = clamp(target.y - (dy * 2.7) / innerHeight, -1, 1)
  }
}
view.onpointercancel = (e) => pointers.delete(e.pointerId)
view.onpointerup = (e) => {
  pointers.delete(e.pointerId)
  if (!start || Math.hypot(e.clientX - start[0], e.clientY - start[1]) > 9) return
  if (document.body.classList.contains('clean')) return showHud()
  if (tapped && performance.now() - tapped < 310) reset()
  tapped = performance.now()
}
view.onwheel = (e) => {
  e.preventDefault()
  target.zoom = clamp(target.zoom * Math.exp(-e.deltaY * 0.0012), 1, 2.7)
}
view.oncontextmenu = (e) => e.preventDefault()

const hud = $('#hud')
const restore = $('#restore')
let fadeTimer
function revealRestore() {
  if (restore.hidden) return
  clearTimeout(fadeTimer)
  restore.classList.remove('fade')
  fadeTimer = setTimeout(() => restore.classList.add('fade'), 1600)
}
function showHud(clean = false) {
  const moveFocus = (clean ? $('#hide-ui') : restore).matches(':focus-visible')
  document.body.classList.toggle('clean', clean)
  hud.inert = clean
  hud.setAttribute('aria-hidden', clean)
  restore.hidden = !clean
  if (moveFocus) (clean ? restore : $('#hide-ui')).focus({ preventScroll: true })
  if (clean) {
    revealRestore()
    toast('Tap the scene to show controls', 1600)
  } else {
    clearTimeout(fadeTimer)
    $('#toast').classList.remove('visible')
  }
}
on('#hide-ui', () => showHud(true))
on('#hide', () => {
  $('#prefs').close()
  showHud(true)
})
on('#restore', () => showHud())
document.addEventListener('pointermove', revealRestore)

on('#settings', () => $('#prefs').showModal())
document.querySelectorAll('dialog').forEach((d) => {
  d.querySelector('.close').onclick = () => d.close()
  d.addEventListener('click', (e) => {
    if (e.target !== d) return
    const r = d.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close()
  })
})
$('#motion').checked = reduced
$('#motion').onchange = (e) => {
  reduced = e.target.checked
  prefs.set('motion', reduced)
  reset()
  render(performance.now())
}
$('#weather').onchange = (e) => {
  skyOverride = modes.indexOf(e.target.value)
  applyWeather()
  nextThunder = 2.5
  address()
  render(performance.now())
}
$('#bloom').value = Math.round(state.lens * 100)
$('#bloom').oninput = (e) => {
  state.lens = Number(e.target.value) * 0.01
  prefs.set('bloom', state.lens)
  render(performance.now())
}
$('#quality').value = quality
$('#quality').onchange = (e) => {
  quality = e.target.value
  prefs.set('quality', quality)
  resize()
  render(performance.now())
}
on('#capture', () => {
  $('#prefs').close()
  render(performance.now())
  const a = document.createElement('a')
  a.href = renderer.domElement.toDataURL('image/jpeg', 0.97)
  a.download = 'the-last-city-' + districts[id].id + (flying ? '-' + seed : '') + '.jpg'
  a.click()
})
on('#share', () => {
  $('#url').value = location.href
  $('#device-share').hidden = !navigator.share
  $('#route-note').textContent = flying
    ? 'This link starts the same flight through ' + districts[id].name + '.'
    : 'Send someone to ' + districts[id].name + ' with your atmosphere settings.'
  $('#sharing').showModal()
})
on('#copy', async () => {
  try {
    await navigator.clipboard.writeText($('#url').value)
    $('#sharing').close()
    toast('Link copied')
  } catch {
    $('#url').select()
    $('#route-note').textContent = 'Copy the selected link to share.'
  }
})
on('#device-share', () => navigator.share({ title: 'The Last City', url: location.href }).catch(() => {}))
$('#fullscreen').hidden = !document.fullscreenEnabled
on('#fullscreen', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    toast('Fullscreen is unavailable in this browser')
  }
})
document.onfullscreenchange = () => icon('#fullscreen', document.fullscreenElement ? 'contract' : 'expand')

for (const key of ['music', 'ambient']) {
  const slider = $('#' + key)
  slider.value = prefs.get(key, Number(slider.value))
  const apply = () => {
    prefs.set(key, Number(slider.value))
    sound.level(key, slider.value / 100)
  }
  apply()
  slider.oninput = apply
}
async function toggleSound() {
  try {
    await sound.toggle()
    $('#mix').checked = sound.enabled
    $('#sound').setAttribute('aria-pressed', sound.enabled)
    $('#sound').setAttribute('aria-label', sound.enabled ? 'Mute sound' : 'Enable sound')
    $('#sound-label').textContent = sound.enabled ? 'Sound on' : 'Sound off'
  } catch (e) {
    console.error(e)
    toast('Audio unavailable')
  }
}
on('#sound', toggleSound)
$('#mix').onchange = toggleSound
document.addEventListener('visibilitychange', () => {
  sound.visibility(document.hidden)
  last = performance.now()
  if (!document.hidden && reduced) render(last)
})
window.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
  const key = e.key.toLowerCase()
  if (key === 'arrowleft') step(-1)
  if (key === 'arrowright') step(1)
  if (key === 'h') showHud(restore.hidden)
  if (key === 'escape') {
    if (!restore.hidden) showHud()
    else if (flying) travel(id)
    else reset()
  }
  if (key === ' ' && flying && !e.target.closest('button')) {
    e.preventDefault()
    $('#pause').click()
  }
  if (key === 'c' && flying) $('#angle').click()
  if (key === 'r' && flying) $('#shuffle').click()
  if (key === 'm') toggleSound()
  if (key === 's') $('#settings').click()
  if (key === 'f' && document.fullscreenEnabled) $('#fullscreen').click()
})

applyWeather()
updateLabels()
if (fallback) {
  renderer = canvasRenderer()
  $('#fly').hidden = true
  $('#bloom').closest('.line').hidden = true
  $('.hint').textContent =
    '3D flight requires WebGL 2. You can still explore all four districts, zoom and play the soundtrack.'
  if (params.has('seed')) toast('3D flight needs WebGL 2. Showing the district instead.', 5000)
} else {
  renderer = new WebGLRenderer({ canvas: gpuCanvas, context: gl })
}
view.prepend(renderer.domElement)
// Release GPU handles while they still belong to the lost context. Keep
// the CPU geometry, route clock and camera so the next draw can resume.
renderer.domElement.addEventListener('webglcontextlost', () => scene?.dispose({ preserveScene: true }))
renderer.domElement.addEventListener('webglcontextrestored', () => {
  last = performance.now()
  render(last)
})
window.addEventListener('resize', () => render(performance.now()))
travel(id, !fallback && params.has('seed'), seed, true)
requestAnimationFrame(tick)
