import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { move, home, stops } from '../northworks/navigation.js'

export async function inspectHall(browser, open) {
  const walls = JSON.parse(readFileSync(new URL('../public/northworks/layout.json', import.meta.url))).walls
  // Check an uninterrupted walk past both barriers and on to all three stations.
  const p = { x: home[0], z: home[1] }
  function walk(x, z) {
    const n = Math.ceil(Math.hypot(p.x - x, p.z - z) / 0.072)
    const dx = (x - p.x) / n,
      dz = (z - p.z) / n
    for (let i = 0; i < n; i++) move(p, dx, dz, walls)
    assert.ok(Math.hypot(p.x - x, p.z - z) < 0.1, 'Blocked walking to ' + x + ', ' + z)
  }
  walk(0, -5)
  walk(-2.39, -5)
  walk(-2.39, -9.41)
  walk(-3.45, -10.51)
  walk(-2.31, -8.25)
  walk(-2.31, -5)
  walk(0, -5)
  walk(0, 2.079)
  walk(-3.59, 2.079)
  walk(0, 2.079)
  walk(0, 5.63)
  walk(2.79, 5.63)
  walk(2.997, 6.664)
  move(p, -0.04, 0, walls)
  assert.ok(p.x < 2.997)
  const page = await browser.newPage({
    viewport: { width: 390, height: 712 },
    reducedMotion: 'reduce',
    hasTouch: true,
  })
  page.setDefaultTimeout(60000)
  try {
    await open(page, 'northworks/')
    await page.waitForSelector('body[data-ready]')
    assert.equal(await page.title(), 'Northworks — Hall 03')
    assert.ok(await page.isVisible('#stick'))
    // A stationary reduced-motion player should not trigger fresh GL draws.
    const draws = await page.evaluate(async () => {
      const proto = WebGL2RenderingContext.prototype,
        draw = proto.drawElements
      let count = 0
      proto.drawElements = function (...args) {
        count++
        return draw.apply(this, args)
      }
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      proto.drawElements = draw
      return count
    })
    assert.equal(draws, 0, 'Unexpected rendering while stationary')
    const shot = await page.screenshot({ clip: { x: 50, y: 203, width: 290, height: 280 }, type: 'jpeg' })
    assert.ok(shot.length > 4400, 'Empty fabrication hall')
    await page.tap('#sound')
    await page.waitForSelector('#sound[aria-label="Mute sound"]')
    await page.tap('#torch')
    assert.equal(await page.getAttribute('#torch', 'aria-pressed'), 'true')
    await page.tap('#torch')
    for (const [index, station] of stops.entries()) {
      assert.equal(await page.textContent('#objective'), station.title)
      await page.tap('#radar')
      await page.tap('#travel' + (index + 1))
      await page.waitForSelector('#use')
      await page.tap('#use')
      assert.equal(await page.textContent('#heading'), station.action)
      if (index) {
        await page.tap('#other')
        assert.ok((await page.textContent('#feedback')).length > 10)
      }
      await page.tap('#match')
    }
    assert.equal(await page.textContent('#objective'), 'Inspection complete')
    await page.tap('#return')
    const download = page.waitForEvent('download')
    await page.tap('#photo')
    const image = await download
    assert.match(image.suggestedFilename(), /Northworks-.*\.png$/)
    assert.ok((await (await image.createReadStream()).toArray()).reduce((n, b) => n + b.length, 0) > 5000)
    await page.setViewportSize({ width: 740, height: 430 })
    await page.reload()
    await page.waitForSelector('body[data-ready]')
    assert.equal(await page.textContent('#objective'), 'Inspection complete')
    await page.keyboard.press('b')
    await page.click('#again')
    await page.waitForSelector('#objective')
    assert.equal(await page.textContent('#objective'), stops[0].title)
    await page.keyboard.press('Escape')
    await page.waitForSelector('#resume')
    await page.click('#showcase')
    await page.waitForSelector('#exit')
    await page.keyboard.press('Escape')
    await page.waitForSelector('#hud')
    await page.keyboard.press('h')
    assert.ok(await page.isHidden('#hud'))
    await page.keyboard.press('h')
    assert.ok(await page.isVisible('#hud'))
    const error = await page.locator('#world').evaluate((el) => el.getContext('webgl2').getError())
    assert.equal(error, 0)
    console.log('Northworks route, mobile inspection, saved entries and photo capture passed.')
  } finally {
    await page.close()
  }
}
