import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { webkit } from 'playwright'

const skip = !existsSync(webkit.executablePath()) && 'Per provare WebKit esegui npx playwright install webkit'

test('WebKit mobile, la hero riparte dopo rotazione, movimento ridotto e ritorno dalla taverna', { skip }, async t => {
  const browser = await webkit.launch()
  t.after(() => browser.close())
  const portrait = { width: 390, height: 844 }
  const page = await browser.newPage({
    viewport: portrait, deviceScaleFactor: 2, isMobile: true, hasTouch: true, reducedMotion: 'no-preference',
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.setDefaultTimeout(12000)
  await page.route(/^https?:/, route => {
    if (new URL(route.request().url()).origin === 'https://raw.githubusercontent.com') {
      return route.fulfill({ json: [], headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    return route.abort()
  })
  await page.goto(pathToFileURL('preview/B20.html').href)
  await page.touchscreen.tap(195, 422)
  await page.locator('#prologue').waitFor({ state: 'detached' })
  const cast = page.locator('.hero-stage.casting')
  await cast.waitFor()
  const canvas = page.locator('#embers')
  const buffer = () => canvas.evaluate(el => [el.width,el.height])
  const initial = await buffer()
  const webgl = await canvas.evaluate(el => Boolean(el.getContext('webgl2')))
  if (webgl) await page.locator('.hero-stage.lit').waitFor()

  await page.setViewportSize({ width: 844, height: 390 })
  await page.waitForFunction(() => document.querySelector('.hero-stage').clientWidth === 844)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 844)
  if (webgl) {
    // The projected flame must still meet the painting without replacing
    // the drawing buffer. A valid GL program alone can leave WebKit blank.
    await page.waitForFunction(() => {
      const canvas = document.querySelector('#embers')
      const gl = canvas.getContext('webgl2')
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      const rect = canvas.getBoundingClientRect()
      const scene = document.querySelector('.landscape').getBoundingClientRect()
      const expected = [scene.x-rect.x,scene.y-rect.y,scene.width,scene.height]
      const bounds = gl.getUniform(program,gl.getUniformLocation(program,'landscape'))
      return rect.width === 844 && gl.getUniform(program,gl.getUniformLocation(program,'transposeView')) &&
        bounds.every((value,i) => Math.abs(value*(i%2 ? rect.height : rect.width)-expected[i]) < 1)
    })
    assert.deepEqual(await buffer(), initial)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('#embers').waitFor({ state: 'hidden' })
  await cast.waitFor({ state: 'detached' })
  const running = await page.locator('.hero').evaluate(el =>
    el.getAnimations({ subtree: true }).some(animation => animation.playState === 'running'))
  assert.equal(running, false)

  await page.setViewportSize(portrait)
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await cast.waitFor()
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), portrait.width)
  await page.locator('.scroll-hint').tap()
  await page.waitForFunction(() => location.hash === '#community' && !document.querySelector('.hero.in-view'))
  assert.equal(await cast.count(), 0)
  await page.locator('.masthead .brand').tap()
  await page.waitForFunction(() => location.hash === '#inizio' && scrollY === 0)
  await page.locator('#headline').waitFor()
  const camera = await page.locator('.landscape').evaluate(el => el.style.transform)
  await page.waitForFunction(before => document.querySelector('.landscape').style.transform !== before, camera)
  assert.deepEqual(errors, [])
})
