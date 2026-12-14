import { track, duration } from './tour.js'
import { Vector3 } from 'three'
import { createRenderer } from './renderer.js'
import { navigation, paintMap, stops, home, clamp, wrap } from './navigation.js'
import { workshopSound } from './audio.js'

const $ = (id) => document.getElementById(id)
const icon = (id) => '<svg><use href="#i-' + id + '"/></svg>'
const action = (id, name, primary = '') =>
  '<button id="' + id + '" class="' + primary + '">' + name + '</button>'
const panel = $('panel'),
  canvas = $('world'),
  marker = $('waypoint')
const pad = (n) => String(n).padStart(2, '0')
const key = 'northworks:entries:v1'
let progress = 0
try {
  const n = Number(localStorage.getItem(key))
  if (Number.isInteger(n) && n >= 0 && n <= 3) progress = n
} catch {}
let timer
function notice(text) {
  $('alert').textContent = text
  clearTimeout(timer)
  timer = setTimeout(() => ($('alert').textContent = ''), 2400)
}
function failure(err) {
  console.error(err)
  $('load').hidden = false
  $('load').querySelector('.progress').hidden = true
  $('load').querySelector('p').textContent = 'The hall needs WebGL 2 and a current browser.'
  $('load').insertAdjacentHTML(
    'beforeend',
    '<button onclick="location.reload()">Retry</button><a href="./preview.jpg">View still image</a>',
  )
}
window.addEventListener('contextmenu', (e) => {
  if (e.target === canvas) e.preventDefault()
})
canvas.addEventListener('webglcontextrestored', () => location.reload())
createRenderer(canvas).then(start).catch(failure)

function start(view) {
  const { camera, walls } = view
  let touring = false,
    tourTime = 0,
    hideAt = 3
  const nav = navigation(canvas, $('stick'), onKey, () => !panel.open && !touring)
  const p = nav.player
  let audio,
    enabled = false,
    torch = false,
    reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
  let step = stops[progress],
    near = false,
    time = 1,
    dirty = true,
    last = 0,
    distWalked = 0
  let scale = 1,
    quality = 'auto',
    fast = false,
    slowFrames = 0,
    slow = false,
    frames = 0
  let lastMap = '',
    slowTime = 0
  function resize() {
    const density = Math.min(devicePixelRatio, 1.66)
    const budget = quality === 'high' ? 3050000 : quality === 'low' ? 675000 : 1620000
    scale = Math.min(density, Math.sqrt(budget / (innerWidth * innerHeight)))
    fast = quality === 'low'
    view.resize(scale, !fast)
    dirty = true
  }
  function task() {
    step = stops[progress]
    $('objective').textContent = step?.title || 'Inspection complete'
    $('taskLabel').textContent = step ? 'Inspection' : 'Signed off'
    $('destination').textContent = step?.place || 'Open casebook'
    $('count').textContent = pad(Math.min(progress + 1, 3)) + ' / 03'
    $('use').querySelector('span').textContent = step?.action || ''
    lastMap = ''
    updateHUD()
  }
  function save(n) {
    progress = n
    try {
      localStorage.setItem(key, n)
    } catch {}
    task()
  }
  function show(eyebrow, title, content) {
    $('eyebrow').textContent = eyebrow
    $('heading').textContent = title
    $('content').innerHTML = content
    nav.clear()
    if (!panel.open) panel.showModal()
    $('close').focus()
  }
  function close() {
    panel.close()
  }
  panel.addEventListener('click', (e) => {
    const b = panel.getBoundingClientRect()
    if (
      e.target === panel &&
      (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
    )
      close()
  })
  panel.onclose = () => {
    dirty = true
    last = 0
  }
  $('close').onclick = close
  function book() {
    show(
      'Casebook  /  ' + progress + ' of 3 entries',
      'Work order B17',
      '<p>Trace plate B17 from the stock rack to the finished vessel. Match the heat number and weld ID before signing off.</p>' +
        stops
          .map(
            (s, i) =>
              '<div class="row">' +
              (i < progress ? icon('check') : '<small>' + pad(i + 1) + '</small>') +
              '<div><strong>' +
              s.name +
              '</strong>' +
              (i < progress ? s.record : i === progress ? s.place : 'Pending') +
              '</div></div>',
          )
          .join('') +
        (step
          ? action('goMap', icon('map') + ' Open hall map', 'primary')
          : action('again', 'Restart inspection', 'primary')) +
        action('return', step ? 'Back to hall' : 'Explore the hall'),
    )
    if (step) $('goMap').onclick = map
    else $('again').onclick = restart
    $('return').onclick = close
  }
  function inspect() {
    if (!step) return book()
    if (!near) return notice('Move closer to ' + step.place)
    const intro = [
      '<p>The stock tag is attached to the top plate. Log its heat number to identify the matching weld ticket.</p><div class="note"><small>Rack 02  /  Stock tag</small><p>Plate B17 &nbsp; · &nbsp; Heat 6428<br>12 mm steel &nbsp; · &nbsp; Bay 03</p></div>',
      '<p>Two weld tickets are clipped to the bench. Which one uses the heat number from your stock tag?</p><div class="note"><small>Stock tag</small><p>' +
        stops[0].record +
        '</p></div>',
      '<p>Which test belongs to the weld you traced? The matching record closes the work order.</p><div class="note"><small>Weld ticket</small><p>' +
        stops[1].record +
        '</p></div>',
    ]
    show(
      step.place,
      step.action,
      intro[progress] +
        [
          action('match', 'Log plate B17', 'primary'),
          action('other', 'W-19   ·   Heat 6248') + action('match', 'W-09   ·   Heat 6428'),
          action('match', 'V-421   ·   W-09   ·   Passed') + action('other', 'V-505   ·   W-19   ·   Passed'),
        ][progress] +
        '<div role="status" id="feedback" class="error"></div>',
    )
    if (progress)
      $('other').onclick = () => {
        $('feedback').textContent =
          progress === 1
            ? 'That heat number differs from the tag. Check the middle digits.'
            : 'That report is for the other weld. Look for W-09.'
      }
    $('match').onclick = () => {
      audio?.chime()
      save(progress + 1)
      if (step) {
        close()
        notice('Entry logged  ·  Next stop — ' + step.name)
      } else book()
    }
  }
  function travel(pose) {
    nav.teleport(pose)
    toggle('zoom', false)
    if (p.crouch) toggle('crouch', false)
    close()
    dirty = true
  }
  function restart() {
    save(0)
    travel(home)
    notice('Inspection restarted')
  }
  function map() {
    show(
      'Hall 03  /  Floor plan',
      'Fast travel',
      '<canvas id="plan" width="520" height="760"></canvas><div class="teleport">' +
        ['Entrance', ...stops.map((s) => s.name)]
          .map((s, i) => action('travel' + i, s, i === progress + 1 ? 'primary' : ''))
          .join('') +
        '</div>',
    )
    paintMap($('plan'), walls, p, step, true)
    ;[home, ...stops.map((s) => s.pose)].forEach((pose, i) => ($('travel' + i).onclick = () => travel(pose)))
  }
  function toggle(name, state) {
    const next = state ?? (name === 'torch' ? !torch : !p[name])
    if (name === 'torch') torch = next
    else p[name] = next
    $(name).setAttribute('aria-pressed', String(next))
    dirty = true
  }
  function sound() {
    if (!audio) audio = workshopSound()
    enabled = !enabled
    if (enabled) {
      audio.ctx.resume()
      dirty = true
    } else audio.ctx.suspend()
    const label = enabled ? 'Mute sound' : 'Enable sound'
    $('sound').setAttribute('aria-label', label)
    $('sound').title = label + ' (M)'
    $('sound').innerHTML = icon(enabled ? 'sound' : 'mute')
  }
  document.addEventListener('visibilitychange', () => {
    if (enabled) document.hidden ? audio.ctx.suspend() : audio.ctx.resume()
    last = 0
  })
  function photo() {
    // Export only the canvas, without the DOM controls.
    view.draw(time, torch, 1)
    canvas.toBlob((blob) => {
      if (!blob) return notice('Photo unavailable')
      const a = document.createElement('a')
      a.href = URL.createObjectURL(blob)
      a.download = 'Northworks-' + Date.now() + '.png'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      notice('Photo saved')
    })
  }
  function hide() {
    $('hud').hidden = !$('hud').hidden
  }
  canvas.onclick = (e) => {
    if (touring) {
      finish()
      return
    }
    if ($('hud').hidden && !e.defaultPrevented && Math.hypot(e.clientX - downX, e.clientY - downY) < 5) hide()
  }
  let downX = 0,
    downY = 0
  canvas.onpointerdown = (e) => {
    downX = e.clientX
    downY = e.clientY
  }
  function showcase() {
    close()
    nav.clear()
    touring = true
    tourTime = 0
    hideAt = 3
    $('hud').hidden = true
    $('exit').hidden = false
    $('exit').classList.remove('fade')
    $('alert').textContent = ''
    last = 0
  }
  function finish() {
    touring = false
    $('hud').hidden = false
    $('exit').hidden = true
    dirty = true
    last = 0
  }
  $('exit').onclick = finish
  window.addEventListener('keydown', (e) => {
    if (touring && ['Escape', 'Space', 'Enter'].includes(e.code)) {
      e.preventDefault()
      finish()
    }
  })
  window.addEventListener('pointermove', () => {
    if (touring) {
      hideAt = tourTime + 2
      $('exit').classList.remove('fade')
    }
  })
  function menu() {
    show(
      'Northworks  /  Hall 03',
      'Menu',
      action('showcase', 'Play 30-second tour') +
        action('openMap', icon('map') + ' Hall map & fast travel') +
        action('guide', 'Controls') +
        '<label class="row">Graphics<select id="quality"><option value="auto">Adaptive</option><option value="high">High</option><option value="low">Battery saver</option></select></label>' +
        '<label class="row">Reduce motion<input type="checkbox" id="reduce"></label>' +
        action('hide', 'Hide controls') +
        action('reset', 'Restart inspection') +
        '<a href="../">Visit The Last City ↗</a>' +
        action('resume', 'Resume', 'primary'),
    )
    $('showcase').onclick = showcase
    $('openMap').onclick = map
    $('guide').onclick = () => {
      show(
        'Controls',
        'Explore Hall 03',
        '<p>Drag to look around. Walk with WASD or the touch stick. Follow the yellow diamond. Select the round map to jump between stations.</p>' +
          '<p>Press E or tap the prompt to inspect a nearby station. Open the casebook to see your notes.</p>' +
          '<div class="note"><p>Arrow keys — Look &nbsp; · &nbsp; Shift — Run<br>C — Crouch &nbsp; · &nbsp; Space — Jump<br>F — Torch &nbsp; · &nbsp; Z or scroll — Zoom<br>B — Casebook &nbsp; · &nbsp; Tab — Hall map<br>M — Sound &nbsp; · &nbsp; P — Save photo<br>H or tap scene — Restore hidden controls</p></div>' +
          action('back', 'Back'),
      )
      $('back').onclick = menu
    }
    $('quality').value = quality
    $('quality').onchange = (e) => {
      quality = e.target.value
      slow = false
      slowFrames = slowTime = frames = 0
      resize()
    }
    $('reduce').checked = reduced
    $('reduce').onchange = (e) => {
      reduced = e.target.checked
      dirty = true
    }
    $('hide').onclick = () => {
      close()
      hide()
      notice('Tap the scene or press H to restore controls')
    }
    $('reset').onclick = () => {
      show(
        'Work order B17',
        'Restart inspection?',
        '<p>Your saved entries will be cleared.</p>' +
          action('restart', 'Restart', 'primary') +
          action('cancel', 'Cancel'),
      )
      $('restart').onclick = restart
      $('cancel').onclick = menu
    }
    $('resume').onclick = close
  }
  const actions = {
    book,
    task: book,
    menu,
    sound,
    radar: map,
    photo,
    jump: nav.jump,
    crouch: () => toggle('crouch'),
    zoom: () => toggle('zoom'),
    torch: () => toggle('torch'),
    use: inspect,
    full: () =>
      document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen(),
  }
  if (!document.fullscreenEnabled) $('full').hidden = true
  for (const [id, fn] of Object.entries(actions))
    $(id).onclick = (e) => {
      e.currentTarget.blur()
      fn()
    }
  function onKey(code) {
    const keys = {
      Escape: menu,
      KeyB: book,
      KeyE: inspect,
      KeyP: photo,
      KeyF: actions.torch,
      KeyZ: actions.zoom,
      KeyC: actions.crouch,
      KeyM: sound,
      Space: nav.jump,
      Tab: map,
      KeyH: hide,
      ZoomIn: () => toggle('zoom', true),
      ZoomOut: () => toggle('zoom', false),
    }
    if (code === 'Escape' && $('hud').hidden) return hide()
    keys[code]?.()
  }
  // The cardinals and tick marks form one scrolling strip.
  let ticks = ''
  for (let a = -270; a <= 270; a += 5) {
    const major = a % 45 === 0
    const label = major
      ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][((a + 360) % 360) / 45]
      : a % 15 === 0
        ? (a + 360) % 360
        : ''
    ticks += '<i class="' + (major ? 'major' : '') + '" style="left:' + a * 4.85 + 'px">' + label + '</i>'
  }
  $('degrees').innerHTML = ticks
  function updateHUD() {
    const key = [p.x, p.z, p.yaw].join('/')
    if (lastMap !== key) {
      paintMap($('minimap'), walls, p, step)
      $('degrees').style.transform = 'translateX(' + ((p.yaw * 180) / Math.PI) * 4.85 + 'px)'
      lastMap = key
    }
    if (!step) {
      near = false
      marker.hidden = $('use').hidden = true
      return
    }
    const [x, y, z] = step.point
    const distance = Math.hypot(x - p.x, z - p.z)
    near = distance < 2.64 && p.z >= z - 0.27
    $('use').hidden = !near
    marker.hidden = near
    if (near) return
    const point = new Vector3(x, y, z).project(camera)
    const angle = wrap(Math.atan2(x - p.x, p.z - z) + p.yaw)
    const off = Math.abs(angle) > Math.PI / 2 || Math.abs(point.x) > 0.87
    marker.toggleAttribute('data-off', off)
    marker.style.left = off ? (angle > 0 ? '94%' : '6%') : (point.x + 1) * 50 + '%'
    marker.style.top = (off ? 50 : clamp(50 - 50 * point.y, 27, 73)) + '%'
    marker.firstElementChild.style.transform = off && angle < 0 ? 'rotate(225deg)' : ''
    marker.lastElementChild.textContent = Math.ceil(distance) + ' m'
  }
  function frame(now) {
    requestAnimationFrame(frame)
    if (panel.open || document.hidden) return
    const gap = last ? Math.max(0, now - last) : 16
    const dt = Math.min(0.09, gap * 0.001)
    last = now
    if (touring) {
      if (quality === 'auto' && gap > 75 && tourTime > 0.5 && !fast) {
        fast = true
        view.resize(scale * 0.84, false)
      }
      tourTime += Math.min(0.5, gap / 1000)
      if (tourTime > duration) return finish()
      if (tourTime > hideAt) $('exit').classList.add('fade')
      track(camera, tourTime)
      time += dt
      view.draw(time, false, fast ? 0 : 1)
      if (enabled)
        audio.update(
          dt,
          { ...p, x: camera.position.x, z: camera.position.z, yaw: camera.rotation.y, speed: 0 },
          view.arcs,
          view.flash,
        )
      return
    }
    const previousHeight = p.height + p.jump
    nav.tick(dt, walls, reduced)
    const changed =
      p.speed > 0.001 ||
      Math.abs(previousHeight - p.height - p.jump) > 0.0001 ||
      Math.abs(camera.rotation.y - p.yaw) > 0.000001 ||
      Math.abs(camera.rotation.x - p.pitch) > 0.000001
    if (enabled && (!reduced || changed || dirty)) audio.update(dt, p, view.arcs, view.flash)
    if ((reduced || slow) && !changed && !dirty) return
    if (!reduced) time += dt
    distWalked += p.speed * dt
    if (!reduced && quality === 'auto') {
      // Software WebGL may take seconds per frame. Don't queue idle frames
      // behind an already saturated GPU or lower resolution for a single hiccup.
      if (gap > 240) slowTime += gap
      else slowTime = Math.max(0, slowTime - 100)
      if (gap > 240 && slowTime > 900 && ++frames >= 2) slow = true
      if (gap > 42) slowFrames++
      else slowFrames = Math.max(0, slowFrames - 1)
      if (!slow && !fast && slowFrames >= 12) {
        fast = true
        scale *= 0.84
        view.resize(scale, false)
      }
    }
    if (distWalked > 2 || Math.abs(p.yaw) > 0.25) $('tips').style.opacity = 0
    const bob = reduced ? 0 : Math.min(1, p.speed * 0.34) * 0.019 * Math.sin(distWalked * 4.25)
    camera.position.set(p.x, p.height + p.jump + bob, p.z)
    camera.rotation.set(p.pitch, p.yaw, 0, 'YXZ')
    const fov = clamp(62 + Math.max(0, 1.42 - camera.aspect) * 35, 62, 95) * (p.zoom ? 0.5 : 1)
    if (camera.fov !== fov) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    view.draw(time, torch, fast ? 0 : 1)
    dirty = false
    updateHUD()
  }
  window.addEventListener('resize', resize)
  resize()
  $('hud').hidden = false
  if (new URLSearchParams(location.search).has('tour') && !reduced) showcase()
  frame(performance.now())
  task()
  $('load').hidden = true
  document.body.dataset.ready = 'true'
}
