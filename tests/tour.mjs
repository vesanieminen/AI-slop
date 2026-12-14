import { inspectHall } from './northworks.mjs'
import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { build, preview } from 'vite'
import { avenue, block, length } from '../src/blocks.js'
import { MeshBasicMaterial, Scene } from 'three'
import { cityStream } from '../src/streaming.js'
import { ranges } from '../src/world.js'
import { steam } from '../src/fittings.js'
import { model } from '../src/vehicles.js'
import { spirit } from '../src/spirits.js'

// Check the indexed geometry, material slots and occlusion bake before
// launching a browser. Corrupt indices can render without a JS exception.
function inspectModel(name) {
  const packed = readFileSync(new URL('../public/assets/' + name + '.bin', import.meta.url))
  const bytes = gunzipSync(packed)
  assert.equal(bytes.toString('ascii', 0, 4), 'KST1')
  const vertices = bytes.readUInt32LE(4),
    indices = bytes.readUInt32LE(8)
  const size = vertices < 65536 ? 2 : 4
  const offset = 12 + vertices * 12
  assert.equal(bytes.length, offset + indices * size)
  assert.equal(indices % 3, 0)
  const materials = new Set(),
    shadow = new Set()
  for (let i = 12; i < offset; i += 12) {
    materials.add(bytes[i + 9])
    shadow.add(bytes[i + 10])
    const normal = Math.hypot(bytes.readInt8(i + 6), bytes.readInt8(i + 7), bytes.readInt8(i + 8))
    assert.ok(normal > 125 && normal < 129, 'Invalid surface normal')
  }
  for (let j = offset; j < bytes.length; j += size) assert.ok(bytes.readUIntLE(j, size) < vertices)
  return { faces: indices / 3, materials, shadow }
}
const hero = inspectModel('kestrel'),
  courier = inspectModel('courier')
assert.ok(hero.faces > 50000 && courier.faces < hero.faces / 5)
for (const slot of [0, 4, 6, 7, 16, 17, 19, 20, 21, 22]) assert.ok(hero.materials.has(slot))
assert.ok(hero.shadow.size > 150)
console.log('Kestrel geometry, materials and baked lighting passed.')

// Verify that the streamed road is traversable and identical for shared links.
for (const name of ['liner', 'ship', 'commuter']) {
  const geo = model(name)
  assert.ok(geo.attributes.position.count > 1000)
  assert.ok(geo.index.array.every((i) => i < geo.attributes.position.count))
  for (const a of Object.values(geo.attributes)) assert.ok(a.array.every(Number.isFinite), name)
}
for (const id of [1, 2, 3]) {
  const projection = spirit(id)
  projection.tick(0.1)
  const pose = projection.quaternion.clone()
  projection.tick(1.7)
  assert.ok(projection.quaternion.angleTo(pose) > 0.01)
  assert.ok(projection.geometry.attributes.position.count > 3000)
  for (const a of Object.values(projection.geometry.attributes)) assert.ok(a.array.every(Number.isFinite))
  projection.traverse((obj) => {
    obj.geometry?.dispose()
    obj.material?.dispose()
  })
}

const road = avenue(124828, 0)
const ctx = { district: 0, seed: 124828, road, material: new MeshBasicMaterial() }
const generate = () => block(8, ctx).mesh.geometry.attributes.position.data.array
const first = generate()
assert.deepEqual(first, generate())
assert.ok(first.every(Number.isFinite))
for (let s = 0; s < 100000; s += 5) assert.ok(road.height(s) > road.y(s) + 22)

// Cross a district boundary after preparing geometry a frame at a time.
// Change the draw distance on both sides of the crossing and check that
// the streamed result is identical to a fresh load at the same position.
{
  const scene = new Scene()
  const stream = cityStream(
    scene,
    { ...ctx, capture: ctx.material, distant: ctx.material },
    null,
    ctx.material,
  )
  stream.update(0, 0, 0)
  const initial = scene.children.length
  for (let i = 1; i <= 640; i++) stream.update(i * 0.5, i < 35 ? 0 : 2, 1 / 64)
  assert.ok(scene.children.length > initial)
  assert.equal(stream.blocks.size, 7)
  const approach = stream.blocks.get(4)
  const fresh = block(4, { ...ctx, capture: ctx.material })
  for (const key of ['mesh', 'details', 'proxy']) {
    const geo = approach[key].geometry
    assert.deepEqual(geo.attributes.position.data.array, fresh[key].geometry.attributes.position.data.array)
    assert.deepEqual(geo.index.array, fresh[key].geometry.index.array)
    assert.deepEqual(geo.attributes.normal.array, fresh[key].geometry.attributes.normal.array)
    assert.ok(geo.index.array.every((v) => v < geo.attributes.position.count))
    fresh[key].geometry.dispose()
  }
  scene.updateMatrixWorld()
  for (const [id, part] of stream.blocks) {
    const z = -(id + 0.5) * length
    for (const mesh of [part.mesh, part.proxy, part.details, part.steam]) {
      if (mesh) assert.equal(mesh.matrixWorld.elements[14], z)
    }
    if (part.projector) assert.equal(part.projector.matrixWorld.elements[14], part.signal.z)
  }
  stream.update(648, 0, 0)
  assert.equal(scene.children.length, initial)
  assert.equal(stream.blocks.size, 7)
  assert.ok(stream.blocks.has(5))
  scene.traverse((obj) => obj.geometry?.dispose())
}

// Both the long-range mesh and the full-detail blocks must carry the
// planned city through to the player. Keep the key buildings on every seed.
assert.ok(ranges.every((v, i) => !i || v > ranges[i - 1]))
assert.ok(ranges[3] > 5000)
for (const [district, expected] of [
  ['katakana', 'screen', 'citadel'],
  ['quay', 'lattice', 'terminal'],
  ['pagoda', 'ward', 'annex'],
  ['dome', 'garden'],
].entries()) {
  const path = avenue(ctx.seed, district)
  assert.ok(path.plan.sites.length >= 100)
  const principal = (route) => route.plan.sites.filter((site) => site.kind !== 'horizon')
  assert.deepEqual(principal(path), principal(avenue(918192, district)))
  for (const kind of expected) assert.ok(path.plan.sites.some((s) => s.kind === kind))
  const cladding = new Set()
  for (const id of path.plan.sections.keys()) {
    const far = block(id, { ...ctx, road: path, district, distant: ctx.material }, true)
    const pos = far.geometry.attributes.position
    assert.ok(pos.data.array.every(Number.isFinite))
    assert.equal(far.position.z, -(id + 0.5) * length)
    const types = far.geometry.attributes.kind
    for (let i = 0; i < types.count; i += 4) cladding.add(types.getX(i))
    far.geometry.dispose()
  }
  assert.ok(cladding.has(26), 'missing interior windows')
  assert.ok(cladding.has(27 + district), 'missing district cladding')
}

// Towers, roofs and gates must leave space for the banked craft and its
// side-to-side drift. Sample the swept route against each quad's bounds.
for (const district of [0, 1, 2, 3]) {
  const path = avenue(ctx.seed, district)
  for (const id of [-1, 0, 1, 2, 3, 4, 5, 6, 7, 9, 15, 27, 42, 63, 106]) {
    const { mesh, details, vents, lamps } = block(id, { ...ctx, road: path, district })
    const plume = steam(vents, ctx.material, mesh.position.z)
    assert.ok(plume.geometry.attributes.tint.array.every(Number.isFinite))
    plume.geometry.dispose()
    assert.ok(lamps.every(([p, size, color]) => [...p, size, ...color].every(Number.isFinite)))
    assert.equal(mesh.position.z, -(id + 0.5) * length)
    for (const obj of [mesh, details]) {
      const pos = obj.geometry.attributes.position
      assert.ok(pos.data.array.every(Number.isFinite))
      const normal = obj.geometry.attributes.normal
      assert.equal(normal.count, pos.count)
      for (let i = 0; i < pos.count; i += 4) {
        const magnitude = Math.hypot(normal.getX(i), normal.getY(i), normal.getZ(i))
        assert.ok(Math.abs(magnitude - 1) < 0.001, 'Invalid building normal')
        const x = [],
          y = [],
          s = []
        for (let j = i; j < i + 4; j++) {
          x.push(pos.getX(j))
          y.push(pos.getY(j))
          s.push(-pos.getZ(j) - mesh.position.z)
        }
        const start = Math.min(...s),
          end = Math.max(...s)
        const left = Math.min(...x),
          right = Math.max(...x)
        const bottom = Math.min(...y),
          top = Math.max(...y)
        for (let d = start; d <= end; d += 3) {
          if (path.x(d) + 8 < left || path.x(d) - 8 > right) continue
          assert.ok(
            path.height(d) + 4 < bottom || path.height(d) - 4 > top,
            'Blocked route in district ' + district + ' at ' + d,
          )
        }
      }
      obj.geometry.dispose()
    }
  }
}

// Sample 12.8 km. Vaadin's two atlas entries should remain a rare find.
let ads = 0,
  vaadin = 0
for (let index = 0; index < 40; index++) {
  const { mesh } = block(index, ctx)
  const surface = mesh.geometry.attributes.kind
  for (let i = 0; i < surface.count; i += 4) {
    const type = surface.getX(i)
    if (type >= 10 && type < 26) ads++
    if (type === 10 || type === 11) vaadin++
  }
  mesh.traverse((obj) => obj.geometry.dispose())
}
assert.ok(vaadin > 0 && vaadin < ads * 0.04)
console.log('Sample route:', vaadin, 'Vaadin panels out of', ads, 'billboards.')

const live = process.env.TOUR_URL
const server = live ? null : await preview({ base: '/AI-slop/', preview: { host: '127.0.0.1', port: 0 } })
const url = live || 'http://127.0.0.1:' + server.httpServer.address().port + '/AI-slop/'
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] })
const errors = []
const resources = new Set()
async function open(page, suffix = '') {
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (
      msg.type() === 'error' ||
      /INVALID_(ENUM|OPERATION|VALUE|FRAMEBUFFER)|GL_INVALID|Shader Error/.test(msg.text())
    )
      errors.push(msg.text())
  })
  page.on('response', (res) => {
    resources.add(new URL(res.url()).pathname.split('/').pop())
    if (res.status() >= 400) errors.push(res.status() + ' ' + res.url())
  })
  await page.goto(url + suffix)
}
async function scene(page, name) {
  await page.waitForSelector('body[data-scene="' + name + '"]')
  const canvas = page.locator('#view canvas')
  assert.ok(await canvas.isVisible())
  assert.ok(await page.locator('#poster').isHidden())
  assert.deepEqual(errors, [])
}
async function checkHideControls(page) {
  const hide = page.locator('.tools').getByRole('button', { name: 'Hide controls' })
  const show = page.getByRole('button', { name: 'Show controls' })
  const position = await hide.boundingBox()
  await hide.click()
  assert.ok(await page.locator('#hud[inert][aria-hidden=true]').count())
  assert.deepEqual(await show.boundingBox(), position)
  await show.click()
  assert.ok(await hide.isVisible())
  assert.ok(await show.isHidden())
}
async function checkWebGL(page) {
  const code = await page.locator('#view canvas').evaluate((canvas) => {
    const gl = canvas.getContext('webgl2')
    return gl && !gl.isContextLost() ? gl.getError() : -1
  })
  assert.equal(code, 0, 'Unexpected WebGL failure')
}
// Bundle the audio and rendering checks in memory to keep diagnostics
// and shader instrumentation out of the published site.
async function browserCheck(entry) {
  const [bundle] = await build({
    configFile: false,
    logLevel: 'error',
    build: { write: false, lib: { entry, formats: ['iife'], name: 'checks' } },
  })
  const page = await browser.newPage()
  try {
    // Let audio fetch the published recording relative to the repository path.
    await page.route(url, (route) => route.fulfill({ contentType: 'text/html', body: '<!doctype html>' }))
    await page.goto(url)
    await page.addScriptTag({ content: bundle.output[0].code })
    return await page.evaluate(() => window.checks.run())
  } finally {
    await page.close()
  }
}
try {
  if (!live) {
    const songs = await browserCheck('tests/audio.js')
    console.log('Rain level and loop, stereo flybys and district transitions passed for', songs.join(', '))
    const { peaks, covered, missing, error } = await browserCheck('tests/pixels.js')
    assert.equal(error, 0)
    for (const peak of peaks) assert.ok(peak > 1 && peak < 32, 'Invalid hologram radiance ' + peak)
    assert.ok(covered > 10000, 'Missing window mask')
    assert.equal(missing, 0, 'Backing wall broke through the glass')
    console.log('Checked whale and koi highlights and', covered, 'window pixels.')
  }
  const page = await browser.newPage({ viewport: { width: 720, height: 405 }, reducedMotion: 'reduce' })
  await open(page)
  await scene(page, 'neon')
  // An idle overview must remain available after the compositor has
  // presented it, even if reduced motion prevents any subsequent draws.
  const still = await page.locator('#view canvas').evaluate(async (canvas) => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    const gl = canvas.getContext('webgl2')
    const pixels = new Uint8Array(32 * 32 * 4)
    gl.readPixels(
      Math.floor(canvas.width / 2) - 16,
      Math.floor(canvas.height / 2) - 16,
      32,
      32,
      gl.RGBA,
      gl.UNSIGNED_BYTE,
      pixels,
    )
    return pixels.some((channel, i) => i % 4 !== 3 && channel > 20)
  })
  assert.ok(still, 'Static overview lost its image after presentation')
  assert.equal(await page.title(), 'The Last City')
  assert.ok(!resources.has('rain.mp3'), 'Rain loaded before audio was enabled')
  const rain = page.waitForResponse('**/assets/rain.mp3')
  await page.click('#sound')
  await page.waitForSelector('#sound[aria-pressed=true]')
  assert.ok((await rain).ok(), 'Rain recording unavailable')
  await page.click('#settings')
  assert.equal(await page.textContent('#track-title'), 'Afterimage')
  assert.equal(await page.inputValue('#weather'), 'storm')
  assert.equal(page.url(), url)
  await page.selectOption('#weather', 'dusk')
  assert.equal(page.url(), url + '?sky=dusk')
  await page.selectOption('#weather', 'storm')
  await page.selectOption('#quality', 'low')
  assert.ok(await page.locator('#range-note').isHidden())
  await page.fill('#ambient', '44')
  await page.fill('#bloom', '135')
  assert.equal(await page.inputValue('#bloom'), '135')
  await page.keyboard.press('Escape')
  await page.click('#next')
  await scene(page, 'bay')
  assert.equal(await page.textContent('#track-title'), 'Tidal Memory')
  assert.equal(await page.inputValue('#weather'), 'storm')
  await page.click('#next')
  await scene(page, 'shrine')
  assert.equal(await page.textContent('#track-title'), 'Paper Lanterns')
  assert.ok(resources.has('reindeer.webp') && resources.has('vaadin-symbol.svg'))
  await page.keyboard.press('ArrowRight')
  await scene(page, 'spire')
  assert.equal(await page.textContent('#track-title'), 'Sunward')
  await page.click('#next')
  await scene(page, 'neon')
  await page.keyboard.press('m')
  await page.waitForSelector('#sound[aria-pressed=false]')
  await page.click('#share')
  assert.equal(await page.inputValue('#url'), url + '?sky=storm')
  await page.keyboard.press('Escape')
  assert.ok(await page.isVisible('#fullscreen'))
  await checkHideControls(page)
  await page.keyboard.press('h')
  assert.ok(await page.isVisible('#restore'))
  await page.click('#view', { position: { x: 120, y: 106 } })
  assert.ok(!(await page.isVisible('#restore')))
  await page.click('#settings')
  await page.selectOption('#weather', 'local')
  assert.equal(await page.inputValue('#weather'), 'storm')
  assert.equal(page.url(), url)
  const download = page.waitForEvent('download')
  await page.click('#capture')
  const saved = await download
  assert.ok(saved.suggestedFilename().endsWith('.jpg'))
  assert.ok((await (await saved.createReadStream()).toArray()).reduce((n, b) => n + b.length, 0) > 5000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('#fly')
  await scene(page, 'flight')
  assert.equal(await page.textContent('#track-title'), 'Afterimage')
  assert.equal(await page.inputValue('#weather'), 'storm')
  assert.doesNotMatch(page.url(), /sky=/)
  // Avoid false positives from an intact interface over a blank WebGL buffer.
  const crop = { x: 65, y: 210, width: 260, height: 310 }
  const image = await page.screenshot({ clip: crop, type: 'jpeg', quality: 90 })
  assert.ok(image.length > 3000, 'Expected city details in the center of the flight view')
  await page.keyboard.press('Space')
  await page.waitForSelector('#pause[aria-label="Resume flight"]')
  assert.equal(await page.textContent('#range-note span'), '1.35 km')
  for (const asset of [
    'kestrel.bin',
    'courier.bin',
    'spectres.webp',
    'cladding.webp',
    'interiors.webp',
    'ward.ttf',
    'port.webp',
  ]) {
    assert.ok(resources.has(asset), 'missing asset ' + asset)
  }
  await checkHideControls(page)
  assert.ok(await page.isVisible('#angle'))
  await page.click('#angle')
  assert.match(page.url(), /view=forward/)
  await page.keyboard.press('c')
  assert.doesNotMatch(page.url(), /view=forward/)
  await page.mouse.move(160, 410)
  await page.mouse.down()
  await page.mouse.move(312, 457)
  await page.mouse.up()
  await page.mouse.wheel(0, -355)
  await page.waitForTimeout(500)
  await checkWebGL(page)
  const afterOrbit = await page.screenshot({ clip: crop, type: 'jpeg', quality: 90 })
  assert.ok(!image.equals(afterOrbit) && afterOrbit.length > 3000)
  await page.click('#speed')
  assert.match(await page.textContent('#speed'), /1.5/)
  const route = page.url()
  assert.match(route, /seed=/)
  await page.click('#shuffle')
  await page.waitForFunction((old) => location.href !== old, route)
  await page.click('#fly')
  await scene(page, 'neon')
  await page.close()
  console.log('Overlooks, audio, settings, snapshot and flight controls passed.')

  const shared = await browser.newPage({ viewport: { width: 450, height: 325 }, reducedMotion: 'reduce' })
  await shared.addInitScript(() => {
    localStorage.setItem('lc-quality', JSON.stringify('high'))
    Object.defineProperty(window, 'DecompressionStream', { value: undefined })
  })
  await open(shared, '?district=bay&seed=124828&sky=night')
  await scene(shared, 'flight')
  // Sample the very first exposed frame, before pausing or changing the view.
  const harborFrame = () =>
    shared.screenshot({
      clip: { x: 82, y: 60, width: 280, height: 175 },
      type: 'jpeg',
      quality: 90,
    })
  assert.ok((await harborFrame()).length > 2200, 'Blank frame after removing the poster')
  assert.equal(await shared.textContent('#label'), 'Route 124828')
  assert.equal(await shared.textContent('h1'), 'Echo Harbor')
  assert.equal(await shared.inputValue('#weather'), 'night')
  assert.equal(await shared.textContent('#range-note span'), '3.56 km')
  await shared.keyboard.press('Space')
  await shared.waitForSelector('#pause[aria-label="Resume flight"]')
  await checkWebGL(shared)
  assert.ok((await harborFrame()).length > 2200, 'Blank paused flight')
  // Simulate a GPU reset while paused. Restoration must work even when
  // reduced motion means there may be no subsequent animation frame.
  const reset = await shared.locator('#view canvas').evaluate(async (canvas) => {
    const ext = canvas.getContext('webgl2').getExtension('WEBGL_lose_context')
    if (!ext) return false
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('WebGL context did not recover')), 30000)
      canvas.addEventListener('webglcontextlost', () => setTimeout(() => ext.restoreContext(), 300), {
        once: true,
      })
      canvas.addEventListener(
        'webglcontextrestored',
        () => {
          clearTimeout(timer)
          requestAnimationFrame(() => resolve(true))
        },
        { once: true },
      )
      ext.loseContext()
    })
  })
  if (reset) {
    await checkWebGL(shared)
    assert.equal(await shared.getAttribute('#pause', 'aria-label'), 'Resume flight')
    assert.ok((await harborFrame()).length > 2200, 'Blank flight after graphics recovery')
    await shared.keyboard.press('Escape')
    await scene(shared, 'bay')
    await checkWebGL(shared)
  }
  await shared.close()

  const fallback = await browser.newPage({ viewport: { width: 320, height: 600 } })
  await fallback.addInitScript(() => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false })
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name === 'webgl2' ? null : get.call(this, name, ...args)
    }
  })
  await open(fallback, '?district=shrine&seed=124828')
  await scene(fallback, 'shrine')
  assert.equal(await fallback.inputValue('#weather'), 'local')
  assert.ok(await fallback.isHidden('#bloom'))
  assert.ok(await fallback.isHidden('#fullscreen'))
  await checkHideControls(fallback)
  await fallback.click('#next')
  await scene(fallback, 'spire')
  assert.equal(await fallback.inputValue('#weather'), 'local')
  assert.ok(await fallback.isHidden('#fly'))
  await fallback.click('#next')
  await scene(fallback, 'neon')
  assert.equal(await fallback.inputValue('#weather'), 'storm')
  assert.equal(fallback.url(), url)
  await fallback.click('#next')
  await scene(fallback, 'bay')
  assert.equal(await fallback.inputValue('#weather'), 'local')
  assert.equal(fallback.url(), url + '?district=bay')
  await fallback.close()
  await inspectHall(browser, open)
  assert.deepEqual(errors, [])
  console.log('Shared flight, compatibility mode and asset checks passed at ' + url)
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
  await server?.close()
}
