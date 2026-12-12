import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { chromium } from 'playwright'
import { preview } from 'vite'
import { avenue, block } from '../src/blocks.js'
import { MeshBasicMaterial } from 'three'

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
const road = avenue(124828, 0)
const ctx = { district: 0, seed: 124828, road, material: new MeshBasicMaterial() }
const generate = () => block(8, ctx).mesh.geometry.attributes.position.data.array
const first = generate()
assert.deepEqual(first, generate())
assert.ok(first.every(Number.isFinite))
for (let s = 0; s < 100000; s += 5) assert.ok(road.height(s) > road.y(s) + 22)

// Towers, roofs and gates must leave space for the banked craft and its
// side-to-side drift. Sample the swept route against each quad's bounds.
for (const district of [0, 1, 2, 3]) {
  const path = avenue(ctx.seed, district)
  for (const id of [0, 1, 3, 6]) {
    const { mesh, details } = block(id, { ...ctx, road: path, district })
    for (const obj of [mesh, details]) {
      const pos = obj.geometry.attributes.position
      assert.ok(pos.data.array.every(Number.isFinite))
      for (let i = 0; i < pos.count; i += 4) {
        const x = [],
          y = [],
          s = []
        for (let j = i; j < i + 4; j++) {
          x.push(pos.getX(j))
          y.push(pos.getY(j))
          s.push(-pos.getZ(j))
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
    if (type >= 10) ads++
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
async function checkWebGL(page) {
  const code = await page.locator('#view canvas').evaluate((canvas) => {
    const gl = canvas.getContext('webgl2')
    return gl && !gl.isContextLost() ? gl.getError() : -1
  })
  assert.equal(code, 0, 'Unexpected WebGL failure')
}
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 405 }, reducedMotion: 'reduce' })
  await open(page)
  await scene(page, 'neon')
  assert.equal(await page.title(), 'The Last City')
  await page.click('#sound')
  await page.waitForSelector('#sound[aria-pressed=true]')
  await page.click('#settings')
  await page.selectOption('#weather', 'storm')
  await page.selectOption('#quality', 'low')
  await page.fill('#ambient', '44')
  await page.fill('#bloom', '135')
  assert.equal(await page.inputValue('#bloom'), '135')
  await page.keyboard.press('Escape')
  await page.click('#next')
  await scene(page, 'bay')
  await page.click('#next')
  await scene(page, 'shrine')
  assert.ok(resources.has('reindeer.webp') && resources.has('vaadin-symbol.svg'))
  await page.keyboard.press('ArrowRight')
  await scene(page, 'spire')
  await page.click('#next')
  await scene(page, 'neon')
  await page.keyboard.press('m')
  await page.waitForSelector('#sound[aria-pressed=false]')
  await page.click('#share')
  assert.equal(await page.inputValue('#url'), url + '?sky=storm')
  await page.keyboard.press('Escape')
  await page.keyboard.press('h')
  assert.ok(await page.isVisible('#restore'))
  await page.click('#view', { position: { x: 120, y: 106 } })
  assert.ok(!(await page.isVisible('#restore')))
  await page.click('#settings')
  const download = page.waitForEvent('download')
  await page.click('#capture')
  const saved = await download
  assert.ok(saved.suggestedFilename().endsWith('.jpg'))
  assert.ok((await (await saved.createReadStream()).toArray()).reduce((n, b) => n + b.length, 0) > 5000)
  await page.setViewportSize({ width: 390, height: 844 })
  await page.click('#fly')
  await scene(page, 'flight')
  // Avoid false positives from an intact interface over a blank WebGL buffer.
  const crop = { x: 65, y: 210, width: 260, height: 310 }
  const image = await page.screenshot({ clip: crop, type: 'jpeg', quality: 90 })
  assert.ok(image.length > 3000, 'Expected city details in the center of the flight view')
  await page.keyboard.press('Space')
  await page.waitForSelector('#pause[aria-label="Resume flight"]')
  assert.ok(resources.has('kestrel.bin') && resources.has('courier.bin') && resources.has('spectres.webp'))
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
  assert.equal(await shared.textContent('#label'), 'Route 124828')
  assert.equal(await shared.textContent('h1'), 'Echo Harbor')
  await shared.keyboard.press('Space')
  await shared.waitForSelector('#pause[aria-label="Resume flight"]')
  await checkWebGL(shared)
  const center = await shared.screenshot({
    clip: { x: 82, y: 60, width: 280, height: 175 },
    type: 'jpeg',
    quality: 90,
  })
  assert.ok(center.length > 2200)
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
    const recovered = await shared.screenshot({
      clip: { x: 82, y: 60, width: 280, height: 175 },
      type: 'jpeg',
      quality: 90,
    })
    assert.ok(recovered.length > 2200)
    await shared.keyboard.press('Escape')
    await scene(shared, 'bay')
    await checkWebGL(shared)
  }
  await shared.close()

  const fallback = await browser.newPage({ viewport: { width: 320, height: 600 } })
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name === 'webgl2' ? null : get.call(this, name, ...args)
    }
  })
  await open(fallback, '?district=shrine&seed=124828')
  await scene(fallback, 'shrine')
  assert.ok(await fallback.isHidden('#bloom'))
  await fallback.click('#next')
  await scene(fallback, 'spire')
  assert.ok(await fallback.isHidden('#fly'))
  await fallback.click('#next')
  await scene(fallback, 'neon')
  await fallback.close()
  assert.deepEqual(errors, [])
  console.log('Shared flight, compatibility mode and asset checks passed at ' + url)
} finally {
  if (errors.length) console.error(errors)
  await browser.close()
  await server?.close()
}
