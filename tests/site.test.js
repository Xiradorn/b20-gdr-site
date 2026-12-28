import { tales } from '../src/tales.js'
import { series } from '../src/catalog.js'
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

test('Parole, fuoco e portale seguono la preferenza di movimento anche a pagina aperta', async t => {
  const p = await open(t, 390, 844)
  const title = p.getByRole('heading', { name: 'Tira il dado. Scrivi la storia.' })
  assert.equal(await title.locator('.ink').count(), 6)
  // Failed shader compilation must not silently fall back on WebGL-capable devices.
  await p.waitForFunction(() => {
    const gl = document.querySelector('#embers').getContext('webgl2')
    const program = gl?.getParameter(gl.CURRENT_PROGRAM)
    return program && gl.getUniformLocation(program, 'pulse') !== null
  })
  await p.evaluate(() => scrollTo({top: innerHeight*.56,behavior:'instant'}))
  await p.locator('.threshold').waitFor({state:'visible'})
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.locator('#embers').waitFor({state:'hidden'})
  await p.locator('.threshold').waitFor({state:'hidden'})
  await p.locator('.inn-frame canvas').waitFor({state:'hidden'})
  assert.equal(await p.locator('.opening.portal').count(), 0)
  assert.equal(await p.locator('.tavern').evaluate(el => el.style.clipPath), '')
  assert.ok(await p.evaluate(() => !document.getAnimations().some(a => a.playState === 'running')))
  await p.emulateMedia({reducedMotion:'no-preference'})
  await p.locator('.threshold').waitFor({state:'visible'})
  await p.locator('#embers').waitFor({state:'visible'})
})

test('L’archivio anima i risultati visibili mantenendo le posizioni dei filtri', async t => {
  const p = await open(t, 1280, 800)
  await p.evaluate(() => document.querySelector('#giocate').scrollIntoView({behavior:'instant'}))
  await p.locator('.browse').click()
  const gameplay = p.locator('[data-kind=gameplay]')
  await p.locator('#library').evaluate(node => Promise.all(node.getAnimations().map(anim => anim.finished)))
  const before = await gameplay.boundingBox()
  assert.ok(await p.locator('.episode.revealed').count() > 0)
  await gameplay.click()
  assert.equal(await p.locator('.episode').count(), 6)
  const after = await gameplay.boundingBox()
  assert.ok(Math.abs(before.y-after.y)<1)
  await p.keyboard.press('Escape')
  await p.locator('#library').waitFor({state:'hidden'})
})

test('Menu mobile, raccolte e copertine singole con movimento ridotto', async t => {
  const p = await open(t, 390, 844, { reduced: true })
  assert.equal(await p.locator('#embers').isVisible(), false)
  await p.locator('.menu').click()
  await p.locator('nav a[href="#giocate"]').click()
  assert.equal(await p.locator('.menu').getAttribute('aria-expanded'), 'false')
  assert.equal(await p.locator('.cover').count(), series.length)
  await p.locator('.cover').first().click()
  assert.equal(await p.locator('#library-title').textContent(), series[0].title)
  assert.deepEqual(await p.locator('.episode').evaluateAll(rows => rows.map(r => r.dataset.video)),
    series[0].episodes.map(e => e.id))
  await p.locator('.view-all').click()
  assert.equal(await p.locator('.episode').count(), 47)
  await p.locator('#library .close').click()
  await p.locator('.turns .next').click()
  await p.waitForFunction(() => document.querySelector('.shelf-count').textContent === '2 / 16')
  const single = p.locator('.cover[data-series="grimvale"]')
  await single.click()
  assert.equal(await p.locator('#cinema a').getAttribute('href'), await single.getAttribute('href'))
  await p.locator('#cinema .close').click()
  await p.locator('iframe').waitFor({ state: 'detached' })
  for (const width of [320,360,760,820,961,1024,1440,1920]) {
    await p.setViewportSize({width,height:800})
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), width)
  }
})

test('Archivio completo, filtri, ricerca, ordinamento e ritorno dal lettore', async t => {
  const p = await open(t, 1366, 768, { reduced: true })
  await p.locator('.browse').click()
  const rows = p.locator('.episode')
  const ids = series.flatMap(story => story.episodes.map(episode => episode.id))
  assert.equal(new Set(ids).size, 47)
  assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(n => n.dataset.video).sort()), ids.sort())
  for (const [kind,count] of [['gdr',40],['gameplay',6],['film',1],['all',47]]) {
    await p.locator('[data-kind=' + kind + ']').click()
    assert.equal(await rows.count(), count)
  }
  await p.locator('.sort').click()
  const dates = await rows.locator('time').evaluateAll(items => items.map(el => el.dateTime))
  assert.deepEqual(dates, dates.toSorted())
  const search = p.getByRole('searchbox')
  await search.fill('eredita')
  assert.equal(await rows.count(), 3)
  await search.fill('QualcosaCheNonEsiste')
  await p.locator('.no-results').click()
  assert.equal(await rows.count(), 47)
  await search.fill('27 dic 2026 grimaldello')
  assert.equal(await rows.count(), 1)
  await rows.click()
  assert.match(await p.locator('iframe').getAttribute('src'), /embed\/XsunJrvQNzg/)
  assert.equal(await p.locator('#cinema a').getAttribute('href'), await rows.getAttribute('href'))
  await p.keyboard.press('Escape')
  await p.locator('iframe').waitFor({ state: 'detached' })
  assert.equal(await p.locator('#library').isVisible(), true)
  assert.equal(await rows.count(), 1)
  await p.keyboard.press('Escape')
  await p.locator('#library').waitFor({ state: 'hidden' })
})

test('Telegram e strumenti dedicati ai sei giochi di B20', async t => {
  const p = await open(t, 390, 844, { reduced: true })
  assert.equal(await p.locator('a[href*="discord"]').count(), 0)
  assert.equal(await p.locator('a[href="https://telegram.me/+_pBK8nBBIWlhOGRk"]').count(), 4)
  assert.equal(await p.getByRole('tab').count(), 6)
  const tools = { vampire: 'mappa', werewolf: 'gruppo', hunter: 'gruppo',
    dishonored: 'master', cyberpunk: 'master', dnd: 'point-buy' }
  for (const [game,special] of Object.entries(tools)) {
    const tab = p.locator('#game-' + game)
    await tab.click()
    assert.equal(await tab.getAttribute('aria-selected'), 'true')
    assert.equal(await p.locator('#game-tools').getAttribute('aria-labelledby'), 'game-' + game)
    const base = 'https://b20gdr.xiradorn.it/' + game + '/'
    assert.deepEqual(await p.locator('.tool-links a').evaluateAll(links => links.map(l => l.href)),
      [base + 'scheda/',base + special + '/',base + (game === 'dnd' ? 'dadi/' : '')])
    assert.ok(await p.locator('#game-tools').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight+1))
  }
  assert.equal(await p.locator('.realm span').textContent(), 'Dungeons & Dragons')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.locator('[role=tab]:focus').getAttribute('id'), 'game-vampire')
  await p.keyboard.press('ArrowDown')
  assert.equal(await p.locator('[role=tab]:focus').getAttribute('id'), 'game-dishonored')
})

test('Le scelte al tavolo cambiano la storia e il risultato del dado', async t => {
  const p = await open(t, 1366, 800, { reduced: true, webgl: false })
  for (const [id,tale] of Object.entries(tales)) {
    const tab = p.locator('#game-' + id)
    await tab.click()
    await p.locator('.ending-link').click()
    assert.equal(await p.locator('.realm span').textContent(), await tab.textContent().then(txt => txt.trim()))
    assert.equal(await p.locator('.outcome').innerText(), tale.opening)
    assert.equal(tale.endings.length, 5)
    await p.locator('.roll').click()
    await p.locator('.outcome strong').waitFor()
    const result = await p.locator('.outcome').textContent()
    assert.ok(tale.endings.some(ending => result.endsWith(ending)))
    await p.locator('.realm').click()
    assert.equal(new URL(p.url()).hash, '#giochi')
  }
})

test('Il menu da tastiera è raggiungibile anche in orizzontale', async t => {
  const p = await open(t, 812, 320, { reduced: true })
  await p.locator('.menu').press('Enter')
  assert.equal(await p.locator('nav :focus').getAttribute('href'), '#inizio')
  for (let i=0; i<4; i++) await p.keyboard.press('Tab')
  assert.equal(await p.locator('nav :focus').getAttribute('href'), '#destino')
  assert.ok(await p.locator('nav :focus').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight+1))
  await p.keyboard.press('Escape')
  assert.ok(await p.locator('.menu:focus').count())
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
