export const stops = [
  {
    name: 'Receiving',
    place: 'Receiving  /  Rack 02',
    title: 'Trace cut plate B17',
    point: [-4.813, 1.78, -11.89],
    pose: [-3.37, -10.51, 0.79, 0.023],
    action: 'Read stock tag',
    record: 'Plate B17  ·  Heat 6428',
  },
  {
    name: 'Welding',
    place: 'Welding  /  Bay 03',
    title: 'Verify the weld ticket',
    point: [-3.887, 1.16, -0.19],
    pose: [-3.59, 1.956, 0.32, -0.079],
    action: 'Check weld ticket',
    record: 'Heat 6428  ·  Weld W-09',
  },
  {
    name: 'Hydro test',
    place: 'Hydro test  /  V-421',
    title: 'Check vessel V-421',
    point: [4.515, 1.69, 5.63],
    pose: [2.997, 6.664, -0.725, 0.026],
    action: 'Review test record',
    record: 'V-421  ·  W-09  ·  Test passed',
  },
]
export const home = [0.15, 12.31, 0.013, 0.043]
export const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
export const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Position is a vertical capsule. Resolve in each machine's own X/Z frame
// so the oblique pallet and fork carriage retain walkable corners.
export function move(player, dx, dz, walls) {
  const r = 0.248
  player.x = clamp(player.x + dx, -11.24, 11.24)
  player.z = clamp(player.z + dz, -17.24, 17.24)
  for (const [x, z, w, d, a] of walls) {
    const c = Math.cos(a),
      s = Math.sin(a)
    let u = (player.x - x) * c - (player.z - z) * s,
      v = (player.z - z) * c + (player.x - x) * s
    const p = u - clamp(u, -w / 2, w / 2),
      q = v - clamp(v, -d / 2, d / 2)
    const dist = Math.hypot(p, q)
    if (dist >= r || dist === 0) continue
    const delta = (r - dist) / dist
    player.x += delta * (p * c + q * s)
    player.z += delta * (q * c - p * s)
  }
}
export function navigation(canvas, stick, keyHandler, active) {
  const held = new Set()
  const player = {
    x: 0,
    z: 0,
    pitch: 0,
    yaw: 0,
    height: 1.636,
    jump: 0,
    crouch: false,
    zoom: false,
    speed: 0,
  }
  let vx = 0,
    vz = 0,
    vertical = 0,
    look = null,
    thumb = null
  function teleport([x, z, yaw, pitch]) {
    Object.assign(player, { x, z, pitch, yaw, jump: 0, speed: 0, zoom: false })
    vertical = 0
  }
  teleport(home)
  function release() {
    vx = vz = 0
    thumb = null
    stick.firstElementChild.style.transform = ''
  }
  function clear() {
    held.clear()
    release()
    look = null
  }
  window.addEventListener('blur', clear)
  window.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey || !active()) return
    if (e.code === 'Space' && e.target.tagName === 'BUTTON') return
    if (['Escape', 'Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code))
      e.preventDefault()
    if (!e.repeat) keyHandler(e.code)
    held.add(e.code)
  })
  window.addEventListener('keyup', (e) => held.delete(e.code))
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button || look !== null || !active()) return
    document.activeElement?.blur()
    canvas.setPointerCapture(e.pointerId)
    look = { id: e.pointerId, x: e.clientX, y: e.clientY }
  })
  canvas.addEventListener('pointermove', (e) => {
    if (look?.id !== e.pointerId) return
    const sensitivity = (2.36 / Math.min(970, Math.max(424, innerWidth))) * (player.zoom ? 0.46 : 1)
    player.yaw = wrap(player.yaw - (e.clientX - look.x) * sensitivity)
    player.pitch = clamp(player.pitch - (e.clientY - look.y) * sensitivity, -1.43, 1.43)
    look.x = e.clientX
    look.y = e.clientY
  })
  canvas.addEventListener('lostpointercapture', () => (look = null))
  canvas.addEventListener('wheel', (e) => {
    if (active()) keyHandler(e.deltaY < 0 ? 'ZoomIn' : 'ZoomOut')
  })
  function joystick(e) {
    if (e.pointerId !== thumb) return
    const box = stick.getBoundingClientRect(),
      r = box.width * 0.328
    const x = e.clientX - box.x - box.width / 2,
      z = e.clientY - box.y - box.height / 2
    const d = Math.max(r, Math.hypot(x, z))
    vx = x / d
    vz = z / d
    stick.firstElementChild.style.transform = 'translate(' + vx * r + 'px,' + vz * r + 'px)'
  }
  stick.addEventListener('pointerdown', (e) => {
    stick.setPointerCapture(e.pointerId)
    thumb = e.pointerId
    joystick(e)
  })
  stick.addEventListener('pointermove', joystick)
  stick.addEventListener('lostpointercapture', release)
  const press = (k) => Number(held.has(k))
  function jump() {
    if (!player.jump) vertical = 3.33
  }
  function tick(dt, walls, reduced) {
    const turn = (press('ArrowLeft') - press('ArrowRight')) * dt * 1.72
    if (turn) player.yaw = wrap(player.yaw + turn)
    player.pitch = clamp(player.pitch + (press('ArrowUp') - press('ArrowDown')) * dt * 1.25, -1.43, 1.43)
    const x = press('KeyD') - press('KeyA') + vx,
      z = press('KeyS') - press('KeyW') + vz
    const c = Math.cos(player.yaw),
      s = Math.sin(player.yaw)
    const speed = player.crouch ? 1.54 : press('ShiftLeft') ? 5.4 : 3.26
    const step = (speed * dt) / Math.max(1, Math.hypot(x, z))
    const n = Math.ceil((speed * dt) / 0.097)
    const ox = player.x,
      oz = player.z
    if (x || z)
      for (let i = 0; i < n; i++)
        move(player, ((x * c + z * s) * step) / n, ((z * c - x * s) * step) / n, walls)
    player.speed = Math.hypot(player.x - ox, player.z - oz) / Math.max(0.0001, dt)
    vertical -= 9.81 * dt
    player.jump = Math.max(0, player.jump + vertical * dt)
    if (!player.jump) vertical = 0
    player.height +=
      ((player.crouch ? 1.073 : 1.636) - player.height) * (reduced ? 1 : 1 - Math.exp(-dt * 13))
  }
  return { player, jump, clear, teleport, tick }
}

export function paintMap(canvas, walls, p, stop, big = false) {
  const ctx = canvas.getContext('2d')
  const w = canvas.width,
    h = canvas.height
  const scale = big ? Math.min(w / 27, h / 39) : w / 28
  ctx.clearRect(0, 0, w, h)
  ctx.save()
  ctx.translate(w / 2, h / 2)
  if (!big) ctx.rotate(p.yaw)
  ctx.scale(scale, scale)
  if (!big) ctx.translate(-p.x, -p.z)
  ctx.fillStyle = '#21313a'
  ctx.fillRect(-12, -18, 24, 36)
  ctx.lineWidth = 0.067
  ctx.strokeStyle = '#c2dfed30'
  ctx.beginPath()
  for (let x = -12; x <= 12; x += 3) {
    ctx.moveTo(x, -18)
    ctx.lineTo(x, 18)
  }
  for (let z = -18; z <= 18; z += 3) {
    ctx.moveTo(-12, z)
    ctx.lineTo(12, z)
  }
  ctx.stroke()
  ctx.fillStyle = '#256063'
  ctx.fillRect(-1.27, -18, 2.54, 36)
  ctx.strokeStyle = '#acbec5'
  ctx.lineWidth = 0.189
  ctx.strokeRect(-12, -18, 24, 36)
  ctx.fillStyle = '#99c4cf6b'
  for (const z of [-4.91, 4.313])
    for (let i = -13; i < 14; i++) ctx.fillRect(i * 0.59 - 0.17, z - 1.2, 0.34, 2.4)
  for (const [x, z, width, depth, a] of walls) {
    ctx.save()
    ctx.translate(x, z)
    ctx.rotate(-a)
    ctx.fillStyle = '#7d949f'
    ctx.strokeStyle = '#0c191f'
    ctx.lineWidth = 0.081
    ctx.fillRect(-width / 2, -depth / 2, width, depth)
    ctx.strokeRect(-width / 2, -depth / 2, width, depth)
    ctx.restore()
  }
  ctx.save()
  ctx.translate(p.x, p.z)
  ctx.rotate(-p.yaw)
  const fill = ctx.createRadialGradient(0, 0, 0, 0, 0, 10)
  fill.addColorStop(0, '#e3ffff98')
  fill.addColorStop(1, '#daffff00')
  ctx.fillStyle = fill
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.lineTo(-8, -9)
  ctx.lineTo(8, -9)
  ctx.fill()
  ctx.strokeStyle = '#172327'
  ctx.fillStyle = '#fff'
  ctx.lineWidth = 0.24
  ctx.beginPath()
  ctx.moveTo(0, -1.45)
  ctx.lineTo(1.13, 1.17)
  ctx.lineTo(0, 0.63)
  ctx.lineTo(-1.13, 1.17)
  ctx.closePath()
  ctx.stroke()
  ctx.fill()
  ctx.restore()
  if (stop) {
    const [x, , z] = stop.point
    const f = big ? 1 : Math.min(1, 11.7 / Math.hypot(x - p.x, z - p.z))
    ctx.translate(p.x + (x - p.x) * f, p.z + (z - p.z) * f)
    ctx.rotate(Math.PI / 4)
    ctx.fillStyle = '#ffbf31'
    ctx.strokeStyle = '#172327'
    ctx.lineWidth = 0.17
    ctx.fillRect(-0.98, -0.98, 1.96, 1.96)
    ctx.strokeRect(-0.98, -0.98, 1.96, 1.96)
    ctx.fillStyle = '#172327'
    ctx.fillRect(-0.39, -0.39, 0.78, 0.78)
  }
  ctx.restore()
  if (!big) {
    ctx.save()
    ctx.translate(w / 2, h / 2)
    ctx.lineWidth = 2
    ctx.strokeStyle = '#e7f5ff7f'
    ctx.rotate(p.yaw)
    for (let i = 0; i < 48; i++) {
      ctx.beginPath()
      ctx.moveTo(0, -w * 0.49)
      ctx.lineTo(0, -w * (i % 4 ? 0.471 : 0.45))
      ctx.stroke()
      ctx.rotate(Math.PI / 24)
    }
    ctx.translate(0, -w * 0.407)
    ctx.rotate(-p.yaw)
    ctx.font = '700 29px sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = 'white'
    ctx.shadowColor = 'black'
    ctx.shadowBlur = 4
    ctx.fillText('N', 0, 9)
    ctx.restore()
  } else {
    ctx.font = '700 20px sans-serif'
    ctx.textAlign = 'center'
    for (const [x, z, name] of [
      [-5, -14.5, 'RECEIVING'],
      [-5, -2.86, 'WELDING'],
      [5, 1.61, 'HYDRO'],
      [6, 15.95, 'OFFICE'],
    ]) {
      const px = x * scale + w / 2,
        py = z * scale + h / 2
      ctx.fillStyle = '#09121be6'
      ctx.fillRect(px - ctx.measureText(name).width / 2 - 8, py - 22, ctx.measureText(name).width + 16, 31)
      ctx.fillStyle = '#fff'
      ctx.fillText(name, px, py)
    }
  }
}
