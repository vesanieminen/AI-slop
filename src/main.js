import { WebGLRenderer } from 'three'
import { districts, modes, clamp, smooth } from './world.js'
import { overview } from './overlooks.js'
import { Soundtrack } from './sound.js'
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
let atmosphere = Math.max(0, modes.indexOf(params.get('sky')))
let reduced = prefs.get('motion', matchMedia('(prefers-reduced-motion: reduce)').matches)
let quality = prefs.get('quality', 'auto'),
  resolution = 1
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
  rainfall: 0,
  reduced,
  look: resetPose(),
  passBy: (x, range) => sound.passBy(x, range),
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
  const scale = quality === 'high' ? Math.min(devicePixelRatio, 2) : quality === 'low' ? 0.68 : resolution
  const pixels = quality === 'high' ? 8000000 : flying ? 2300000 : 3600000
  const ratio = Math.min(scale, Math.sqrt(pixels / (innerWidth * innerHeight)))
  state.w = Math.round(innerWidth * ratio)
  state.h = Math.round(innerHeight * ratio)
  renderer?.setSize(state.w, state.h, false)
}
window.addEventListener('resize', resize)
function reset() {
  Object.assign(target, resetPose())
}
function address() {
  const url = new URL(location.href)
  url.search = ''
  url.hash = ''
  if (id || flying) url.searchParams.set('district', districts[id].id)
  if (flying) url.searchParams.set('seed', seed)
  if (atmosphere) url.searchParams.set('sky', modes[atmosphere])
  history.replaceState(null, '', url)
}
function updateLabels() {
  $('#districts').hidden = flying
  $('#piloting').hidden = !flying
  $('#fly').classList.toggle('exit', flying)
  $('#fly span').textContent = flying ? 'End flight' : 'Start flight'
  icon('#fly', flying ? 'close' : 'fly')
  $('#label').textContent = flying ? 'Route ' + String(seed).padStart(6, '0') : 'District 0' + (id + 1)
  $('h1').textContent = districts[id].name
  document.querySelectorAll('#steps button').forEach((el, i) => el.setAttribute('aria-current', i === id))
  $('#speed').textContent = speed + '× speed'
  icon('#pause', paused ? 'play' : 'pause')
  $('#pause').title = paused ? 'Resume flight (Space)' : 'Pause flight (Space)'
  $('#pause').setAttribute('aria-label', paused ? 'Resume flight' : 'Pause flight')
  $('#weather').value = modes[atmosphere]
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
  if (!scene || document.hidden) return
  const look = state.look
  for (const key in look) look[key] = smooth(look[key], target[key], reduced ? 30 : 6, dt)
  if (!reduced || (flying && !paused)) state.t += dt
  state.dt = paused ? 0 : dt * speed
  state.mode = atmosphere
  state.reduced = reduced
  state.rainfall = [districts[id].rain, 0.025, 1, 0][atmosphere]
  if (atmosphere === 2 && !reduced) {
    nextThunder -= dt
    if (nextThunder < 0) {
      nextThunder = 9 + Math.random() * 18
      thunder = 0.68
      sound.thunder()
    }
  } else thunder = 0
  thunder = Math.max(0, thunder - dt)
  state.flash = thunder * 0.56 * (0.5 + 0.5 * Math.sin(thunder * 28))
  if (!working && quality === 'auto' && dt > 0 && (!reduced || flying)) {
    elapsed += interval
    frames++
    if (elapsed > 2.8 || (frames >= 4 && frames / elapsed < 13)) {
      const rate = frames / elapsed
      const old = resolution
      const min = flying ? Math.min(0.81, 740 / Math.max(innerWidth, innerHeight)) : 0.87
      if (rate < 25) resolution = Math.max(min, resolution * (rate < 13 ? 0.61 : 0.8))
      if (rate > 52) resolution = Math.min(Math.max(1, devicePixelRatio), resolution + 0.12)
      if (old !== resolution) resize()
      elapsed = frames = 0
    }
  }
  // Changing a canvas's size clears its pixels. Always draw after adapting.
  scene.render(renderer, state)
}
function tick(now) {
  if (
    !document.hidden &&
    (!reduced || flying || Object.keys(target).some((k) => Math.abs(target[k] - state.look[k]) > 0.0001))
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
    paused = false
    seed = route
    reset()
    Object.assign(state.look, target)
    updateLabels()
    sound.scene(id, atmosphere, flying, paused)
    state.t = 0
    resolution = Math.min(devicePixelRatio, flying ? 1 : 1.55)
    frames = elapsed = 0
    resize()
    last = performance.now()
    render(last)
    $('#poster').hidden = true
    document.body.dataset.scene = flying ? 'flight' : districts[id].id
    if (!first && flying) toast('Drag to look around  ·  Double-tap to center', 3100)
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
on('#shuffle', () => travel(id, true, newSeed()))
on('#pause', () => {
  paused = !paused
  updateLabels()
  sound.scene(id, atmosphere, flying, paused)
})
on('#speed', () => {
  speed = { 1: 1.5, 1.5: 2, 2: 0.5, 0.5: 1 }[speed]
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
    target.x = clamp(target.x - (dx * 2.7) / innerWidth, -1, 1)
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

function showHud(clean = false) {
  document.body.classList.toggle('clean', clean)
  $('#hud').setAttribute('aria-hidden', clean)
  $('#hud').inert = clean
  $('#restore').hidden = !clean
  if (clean) {
    $('#restore').classList.remove('fade')
    toast('Tap to show controls', 1700)
    setTimeout(() => $('#restore').classList.add('fade'), 1900)
  }
}
on('#hide', () => {
  $('#prefs').close()
  showHud(true)
})
on('#restore', () => showHud())
document.addEventListener('pointermove', () => {
  if ($('#restore').hidden) return
  $('#restore').classList.remove('fade')
  clearTimeout(showHud.timer)
  showHud.timer = setTimeout(() => $('#restore').classList.add('fade'), 1400)
})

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
  atmosphere = modes.indexOf(e.target.value)
  nextThunder = 2.5
  sound.scene(id, atmosphere, flying, paused)
  address()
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
on('#fullscreen', async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen()
    else showHud(true)
  } catch {
    toast('Fullscreen is unavailable in this browser')
  }
})
if (!document.fullscreenEnabled) {
  icon('#fullscreen', 'hide')
  $('#fullscreen').setAttribute('aria-label', 'Hide controls')
  $('#fullscreen').title = 'Hide controls'
}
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
})
window.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey || e.repeat) return
  const key = e.key.toLowerCase()
  if (key === 'arrowleft') step(-1)
  if (key === 'arrowright') step(1)
  if (key === 'h') showHud($('#restore').hidden)
  if (key === 'escape') {
    if (!$('#restore').hidden) showHud()
    else if (flying) travel(id)
    else reset()
  }
  if (key === ' ' && flying && !e.target.closest('button')) {
    e.preventDefault()
    $('#pause').click()
  }
  if (key === 'r' && flying) $('#shuffle').click()
  if (key === 'm') toggleSound()
  if (key === 's') $('#settings').click()
  if (key === 'f') $('#fullscreen').click()
})

updateLabels()
if (fallback) {
  renderer = canvasRenderer()
  $('#fly').hidden = true
  $('.hint').textContent =
    '3D flight requires WebGL 2. You can still explore all four districts, zoom and play the soundtrack.'
  if (params.has('seed')) toast('3D flight needs WebGL 2. Showing the district instead.', 5000)
} else {
  renderer = new WebGLRenderer({ canvas: gpuCanvas, context: gl })
}
view.prepend(renderer.domElement)
renderer.domElement.addEventListener('webglcontextrestored', () => render(performance.now()))
window.addEventListener('resize', () => render(performance.now()))
travel(id, !fallback && params.has('seed'), seed, true)
requestAnimationFrame(tick)
