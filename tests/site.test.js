import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { resolve, sep } from 'node:path'

const site = 'https://b20.test'
const root = resolve('dist')
let browser

before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
})
after(() => browser?.close())

async function open(t, width, height, { reduced = false, webgl = true } = {}) {
  const page = await browser.newPage({
    viewport: { width, height },
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  const errors = []
  page.setDefaultTimeout(7500)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  t.after(async () => {
    await page.close()
    assert.deepEqual(errors, [])
  })
  // Serve only the build. Video playback stays with the external provider.
  await page.route('**/*', route => {
    const { origin, pathname } = new URL(route.request().url())
    if (origin === 'https://www.youtube-nocookie.com') {
      return route.fulfill({ contentType: 'text/html', body: '<p>Player</p>' })
    }
    const file = resolve(root, pathname === '/' ? 'index.html' : pathname.slice(1))
    if (origin !== site || !file.startsWith(root + sep)) return route.abort()
    return route.fulfill({ path: file })
  })
  if (!webgl) {
    await page.addInitScript(() => {
      const get = HTMLCanvasElement.prototype.getContext
      HTMLCanvasElement.prototype.getContext = function(type, ...rest) {
        return type.startsWith('webgl') ? null : get.call(this, type, ...rest)
      }
    })
  }
  await page.goto(site)
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  return page
}

test('Il portale segue lo scorrimento. Il film si chiude con Esc', async t => {
  const p = await open(t, 1366, 768)
  const film = p.locator('.play-link')
  await film.click()
  assert.match(await p.locator('iframe').getAttribute('src'), /youtube-nocookie\.com\/embed\/QhzJJRPX9mc/)
  await p.keyboard.press('Escape')
  await p.locator('iframe').waitFor({ state: 'detached' })
  await p.evaluate(() => scrollTo({ top: innerHeight * .52, behavior: 'instant' }))
  await p.waitForFunction(() => getComputedStyle(document.querySelector('.dial')).visibility === 'visible')
  assert.match(await p.locator('.tavern').evaluate(el => el.style.clipPath), /^circle\([1-9]/)
  await p.locator('nav a[href="#community"]').click()
  await p.waitForFunction(() => !document.querySelector('.tavern').style.clipPath)
  await p.locator('nav a[href="#inizio"]').click()
  await p.waitForFunction(() => scrollY === 0)
})

test('Navigazione mobile e replay con movimento ridotto', async t => {
  const p = await open(t, 390, 844, { reduced: true })
  assert.equal(await p.locator('#embers').isVisible(), false)
  await p.locator('.menu').click()
  await p.locator('nav a[href="#giocate"]').click()
  assert.equal(await p.locator('.menu').getAttribute('aria-expanded'), 'false')
  for (const link of await p.locator('.cover').all()) {
    await link.click()
    assert.equal(await p.locator('#cinema a').getAttribute('href'), await link.getAttribute('href'))
    await p.locator('.close').click()
    await p.locator('iframe').waitFor({ state: 'detached' })
  }
  for (const width of [320,360,760,820,1024,1440,1920]) {
    await p.setViewportSize({width,height:800})
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
  }
})

for (const webgl of [true,false]) {
  test('D20 e risultato con ' + (webgl ? 'WebGL' : 'Canvas 2D'), async t => {
    const p = await open(t, 1280, 800, { reduced: !webgl, webgl })
    await p.locator('nav a[href="#destino"]').click()
    const canvas = p.locator('#die canvas')
    await canvas.waitFor()
    if (!webgl) assert.ok(await canvas.evaluate(node => Boolean(node.getContext('2d'))))
    else assert.ok(await canvas.evaluate(node => Boolean(node.getContext('webgl2'))))
    if (webgl) await p.locator('.roll').click()
    else await canvas.press('Enter')
    const label = await p.locator('.outcome strong').textContent()
    const n = Number(label.match(/\d+/)[0])
    assert.ok(n >= 1 && n <= 20)
    assert.equal(await canvas.getAttribute('aria-label'), 'Risultato ' + n + '. Tira di nuovo')
  })
}
