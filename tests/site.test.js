import { tales } from '../src/tales.js'
import { series } from '../src/updates.js'
import { cast, parties } from '../src/season.js'
import { after, before, test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'
import { pathToFileURL } from 'node:url'
import { resolve, sep } from 'node:path'

const site = 'https://b20.test'
const preview = 'http://127.0.0.1:4173'
const root = resolve('dist')
const consentKey = 'b20:consent:v1'
const publicSite = 'https://b20-gdr.xiradorn.chatgpt.site/'
const countVideos = (kind = 'all') => series.filter(s => kind === 'all' || s.type === kind).flatMap(s => s.episodes).length
let browser

before(async () => {
  browser = await chromium.launch({
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
})
after(() => browser?.close())

async function open(t, width, height, {
  reduced = false, webgl = true, hasTouch = false, uploads = [], local = false, duringIntro = false,
  grants = [], external = [],
} = {}) {
  const context = await browser.newContext({
    viewport: { width, height }, hasTouch,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  const page = await context.newPage()
  const errors = []
  page.setDefaultTimeout(7500)
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  t.after(async () => {
    await context.close()
    assert.deepEqual(errors, [])
  })
  // A returning visitor has declined all optional services unless a test
  // explicitly enables them. Use grants:null to start with untouched storage.
  if (grants !== null) await page.addInitScript(({key,grants}) => {
    if (window.top!==window || localStorage.getItem(key)) return
    localStorage.setItem(key,JSON.stringify({
      youtube:grants.includes('youtube'), progress:grants.includes('progress'),
      updates:grants.includes('updates'), updatedAt:Date.now(),
    }))
  }, {key:consentKey,grants})
  // Record requests before mocking the response, including attempts at startup.
  await context.route('**/*', route => {
    const { origin, pathname, protocol } = new URL(route.request().url())
    if (local && protocol === 'file:') return route.continue()
    if (origin!==site && origin!==preview && /^https?:$/.test(protocol)) external.push(route.request().url())
    if (origin === 'https://raw.githubusercontent.com') return route.fulfill({ json: uploads })
    if (origin === 'https://www.youtube.com') return route.fulfill({ contentType: 'application/javascript', body: '' })
    if (origin === 'https://www.youtube-nocookie.com') {
      return route.fulfill({ contentType: 'text/html', body: '<p>Player</p>' })
    }
    const file = resolve(root, pathname === '/' ? 'index.html' : pathname.slice(1))
    if (origin !== (local ? preview : site) || !file.startsWith(root + sep)) return route.abort()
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
  await page.goto(local ? pathToFileURL(resolve('preview/B20.html')).href : site)
  if (!duringIntro) await page.locator('#prologue').waitFor({state:'detached'})
  await page.evaluate(() => document.fonts.ready)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  return page
}

async function readDecision(page) {
  return page.evaluate(key => JSON.parse(localStorage.getItem(key)),consentKey)
}

test('Privacy e cookie, prima visita e rifiuto non contattano servizi esterni', async t => {
  const external = []
  const p = await open(t,1280,800,{reduced:true,grants:null,external})
  const banner = p.locator('#cookie-banner')
  const settings = p.locator('#cookie-settings')
  await banner.waitFor()
  assert.equal(await banner.evaluate(el => getComputedStyle(el).position),'fixed')
  assert.equal(await readDecision(p),null)
  await banner.locator('[data-consent="settings"]').click()
  await settings.waitFor()
  assert.ok(await settings.evaluate(el => el.matches(':modal') && el.contains(document.activeElement)))
  for (const name of ['youtube','progress','updates']) {
    assert.equal(await settings.locator('input[name="'+name+'"]').isChecked(),false)
  }
  await p.keyboard.press('Escape')
  await settings.waitFor({state:'hidden'})
  assert.ok(await banner.locator('[data-consent="settings"]').evaluate(el => el === document.activeElement))
  assert.equal(await readDecision(p),null)
  await banner.locator('[data-consent="reject"]').click()
  await banner.waitFor({state:'hidden'})
  const refusal = await readDecision(p)
  assert.deepEqual([refusal.youtube,refusal.progress,refusal.updates],[false,false,false])
  assert.ok(Number.isFinite(refusal.updatedAt))
  await p.reload()
  await p.locator('.play-link').click()
  await p.locator('#cinema .film-consent a[href*="youtube"]').waitFor()
  assert.equal(await banner.isVisible(),false)
  assert.equal(await p.locator('iframe').count(),0)
  await p.keyboard.press('Escape')
  await p.locator('.browse').click()
  assert.equal(await p.locator('#library .episode').count(),countVideos())
  assert.equal(await p.evaluate(() => localStorage.getItem('b20:visione:v1')),null)
  assert.deepEqual(external,[])
})

test('Privacy, consenso selettivo dal film e revoca delle preferenze dal footer', async t => {
  const external = []
  const p = await open(t,1280,800,{reduced:true,grants:null,external})
  const settings = p.locator('#cookie-settings')
  await p.locator('#cookie-banner [data-consent="reject"]').click()
  await p.locator('.play-link').click()
  await p.locator('#cinema .film-preferences').click()
  await settings.locator('input[name=youtube]').check()
  assert.deepEqual(external,[])
  const embed = p.waitForRequest('https://www.youtube-nocookie.com/embed/QhzJJRPX9mc?*')
  await settings.locator('[data-consent="save"]').click()
  assert.equal(new URL((await embed).url()).searchParams.has('enablejsapi'),false)
  await p.locator('#cinema iframe').waitFor()
  const allowed = await readDecision(p)
  assert.deepEqual([allowed.youtube,allowed.progress,allowed.updates],[true,false,false])
  await p.locator('#cinema .close').click()
  await p.locator('#cinema iframe').waitFor({state:'detached'})
  assert.ok(external.every(url => new URL(url).hostname==='www.youtube-nocookie.com'))
  assert.equal(await p.evaluate(() => localStorage.getItem('b20:visione:v1')),null)
  await p.locator('footer [data-consent="settings"]').click()
  await settings.locator('input[name=youtube]').uncheck()
  await settings.locator('[data-consent="save"]').click()
  assert.equal((await readDecision(p)).youtube,false)
  assert.equal(await p.locator('script[src*="youtube.com/iframe_api"]').count(),0)
  external.length = 0
  await p.locator('.play-link').click()
  await p.locator('#cinema .film-preferences').waitFor()
  assert.equal(await p.locator('iframe').count(),0)
  assert.deepEqual(external,[])
})

test('Cookie, accettazione, revoca della ripresa e scadenza della scelta', async t => {
  const external = []
  const p = await open(t,1280,800,{reduced:true,grants:null,external})
  const banner = p.locator('#cookie-banner')
  const settings = p.locator('#cookie-settings')
  const updates = p.waitForRequest('https://raw.githubusercontent.com/**/youtube.json')
  await banner.locator('[data-consent="accept"]').click()
  await updates
  const accepted = await readDecision(p)
  assert.deepEqual([accepted.youtube,accepted.progress,accepted.updates],[true,true,true])
  assert.ok(external.every(url => new URL(url).hostname==='raw.githubusercontent.com'))
  await p.evaluate(() => {
    localStorage.setItem('b20:visione:v1',JSON.stringify([
      ['QhzJJRPX9mc',{at:125,duration:900,updated:Date.now()}],
    ]))
  })
  await p.reload()
  await p.locator('.play-link').click()
  const src = new URL(await p.locator('#cinema iframe').getAttribute('src'))
  assert.equal(src.searchParams.get('start'),'125')
  assert.equal(src.searchParams.get('enablejsapi'),'1')
  await p.locator('#cinema .close').click()
  await p.locator('footer [data-consent="settings"]').click()
  await settings.locator('input[name=progress]').uncheck()
  await settings.locator('[data-consent="save"]').click()
  assert.equal(await p.evaluate(() => localStorage.getItem('b20:visione:v1')),null)
  await p.evaluate(key => {
    const saved = JSON.parse(localStorage.getItem(key))
    const expired = new Date()
    expired.setMonth(expired.getMonth()-7)
    saved.updatedAt = expired.getTime()
    localStorage.setItem(key,JSON.stringify(saved))
  },consentKey)
  external.length = 0
  await p.reload()
  await banner.waitFor()
  assert.deepEqual(external,[])
})

test('Privacy e SEO, pagina dedicata raggiungibile, URL canonici e preferenze condivise', async t => {
  const external = []
  const p = await open(t,390,844,{reduced:true,grants:null,external})
  async function checkMetadata(url) {
    assert.equal(await p.locator('link[rel=canonical]').getAttribute('href'),url)
    assert.equal(await p.locator('meta[property="og:url"]').getAttribute('content'),url)
    assert.ok(await p.locator('meta[property="og:title"]').getAttribute('content'))
    assert.ok(await p.locator('meta[name=description]').getAttribute('content'))
    assert.equal(await p.locator('h1').count(),1)
  }
  await checkMetadata(publicSite)
  const homeTitle = await p.title()
  await p.locator('#cookie-banner [data-consent="reject"]').click()
  const link = p.locator('footer a[href$="privacy.html"]')
  assert.ok(await link.isVisible())
  await p.goto(await link.evaluate(el => el.href))
  // The static FTP file stays addressable by name. Sites redirects it to /privacy.
  const canonical = publicSite + 'privacy'
  await checkMetadata(canonical)
  const schema = JSON.parse(await p.locator('script[type="application/ld+json"]').textContent())
  assert.equal(schema.url,canonical)
  const urls = await p.evaluate(async () => {
    const xml = await (await fetch('./sitemap.xml')).text()
    const sitemap = new DOMParser().parseFromString(xml,'application/xml')
    return [...sitemap.querySelectorAll('loc')].map(node => node.textContent)
  })
  assert.deepEqual(urls,[publicSite,canonical])
  assert.notEqual(await p.title(),homeTitle)
  assert.match(await p.locator('h1').innerText(),/privacy/i)
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),390)
  assert.equal(await p.locator('#cookie-banner').isVisible(),false)
  await p.locator('main [data-consent="settings"],footer [data-consent="settings"]').first().click()
  const settings = p.locator('#cookie-settings')
  await settings.locator('input[name=youtube]').check()
  await settings.locator('[data-consent="save"]').click()
  assert.deepEqual(external,[])
  await p.goto(site)
  await p.locator('.play-link').click()
  await p.locator('#cinema iframe').waitFor()
})

test('La X rifiuta i servizi e una revoca da un’altra scheda ferma anche il video aperto', async t => {
  const external = []
  const p = await open(t,390,844,{reduced:true,grants:null,external})
  await p.locator('#cookie-banner [data-consent="close"]').click()
  const denied = await readDecision(p)
  assert.deepEqual([denied.youtube,denied.progress,denied.updates],[false,false,false])
  await p.locator('.play-link').click()
  await p.locator('#cinema .film-preferences').waitFor()
  assert.deepEqual(external,[])
  const policy = await p.context().newPage()
  await policy.goto(site + '/privacy.html')
  const manage = policy.locator('.privacy-hero [data-consent="settings"]')
  await manage.click()
  await policy.locator('input[name=youtube]').check()
  await policy.locator('[data-consent="save"]').click()
  await p.locator('#cinema iframe').waitFor()
  await manage.click()
  await policy.locator('[data-consent="necessary"]').click()
  await p.locator('#cinema .film-preferences').waitFor()
  assert.equal(await p.locator('iframe').count(),0)
  assert.equal((await readDecision(p)).youtube,false)
  await policy.close()
})

test('La hero adatta il cielo in due passaggi senza ridimensionare la scena', async t => {
  const page = await open(t, 390, 844, {duringIntro:true, hasTouch:true})
  await page.evaluate(() => {
    // Simulate sustained 30 Hz without depending on the test computer’s GPU.
    const raf = window.requestAnimationFrame.bind(window)
    let time = performance.now(), previous
    window.requestAnimationFrame = callback => raf(now => {
      if (previous!==now) {
        previous = now
        time += 34
      }
      callback(time)
    })
    const proto = WebGL2RenderingContext.prototype
    const blit = proto.blitFramebuffer
    window.passes = []
    proto.blitFramebuffer = function(...args) {
      if (this.canvas.id==='embers') window.passes.push([args[2],args[3],args[6],args[7]])
      return blit.apply(this,args)
    }
  })
  await page.keyboard.press('Escape')
  await page.locator('.hero-stage.lit').waitFor()
  const buffer = await page.locator('#embers').evaluate(el => [el.width,el.height])
  await page.locator('.hero-stage.lit[data-quality="2"]').waitFor()
  const { passes, error } = await page.evaluate(() => ({
    passes: window.passes,
    error: document.querySelector('#embers').getContext('webgl2').getError(),
  }))
  assert.equal(error,0)
  for (const scale of [.74,.52]) {
    assert.ok(passes.some(([w,h]) => w===Math.round(buffer[0]*scale) && h===Math.round(buffer[1]*scale)))
  }
  assert.ok(passes.every(([,,w,h]) => w===buffer[0] && h===buffer[1]))
})

test('L’astrolabio accende i sei mondi e riparte a ogni ricarica', async t => {
  const page = await open(t, 1366, 768, { webgl:false, duringIntro:true })
  const intro = page.locator('#prologue')
  await intro.locator('.omen canvas').waitFor({state:'visible'})
  assert.equal(await intro.locator('.insignia > g').count(), 6)
  assert.equal(await page.locator('.masthead').isVisible(), false)
  assert.equal(await page.locator('.masthead .brand canvas').count(), 0)
  const timing = await intro.locator('.insignia > g:last-child').evaluate(el =>
    el.getAnimations()[0].effect.getComputedTiming())
  assert.equal(timing.endTime, 2800)
  await page.locator('#prologue.leaving').waitFor({state:'visible'})
  await intro.waitFor({state:'detached'})
  assert.equal(await page.locator('.masthead').isVisible(), true)
  assert.equal(await page.locator('#headline').isVisible(), true)
  await page.reload()
  await intro.locator('.omen canvas').waitFor({state:'visible'})
  await page.keyboard.press('Escape')
  await intro.waitFor({state:'detached'})
})

test('Anteprima locale, un tocco salta il prologo senza attivare i link sottostanti', async t => {
  const page = await open(t, 320, 568, { local:true, hasTouch:true, webgl:false, duringIntro:true })
  const intro = page.locator('#prologue')
  await intro.locator('.omen canvas').waitFor({state:'visible'})
  const motto = await intro.locator('.prologue-motto').boundingBox()
  assert.ok(motto.x >= 0 && motto.x + motto.width <= 320 && motto.y + motto.height <= 568)
  await page.touchscreen.tap(160,280)
  await intro.waitFor({state:'detached'})
  assert.equal(await page.locator('dialog[open]').count(), 0)
  assert.equal(page.context().pages().length, 1)
  await page.evaluate(() => scrollTo({top:innerHeight*3,behavior:'instant'}))
  await page.reload()
  await intro.locator('.omen canvas').waitFor({state:'visible'})
  await page.waitForFunction(() => scrollY > innerHeight)
  await intro.waitFor({state:'visible'})
  await page.touchscreen.tap(160,280)
  await intro.waitFor({state:'detached'})
  assert.ok(await page.evaluate(() => scrollY > innerHeight))
})

test('Il prologo rispetta la riduzione del movimento e i link ai capitoli', async t => {
  const page = await open(t, 390, 844, { webgl:false, duringIntro:true })
  const intro = page.locator('#prologue')
  await intro.locator('.omen canvas').waitFor({state:'visible'})
  await page.emulateMedia({reducedMotion:'reduce'})
  await intro.waitFor({state:'detached'})
  assert.equal(await page.locator('.brand canvas').count(), 0)
  await page.reload()
  assert.equal(await intro.count(), 0)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.goto(site + '/?chapter=1#giocate')
  assert.equal(await intro.count(), 0)
  await page.waitForFunction(() => scrollY > innerHeight)
  await page.reload()
  await intro.locator('.omen canvas').waitFor({state:'visible'})
  await page.mouse.wheel(0, 100)
  await intro.waitFor({state:'detached'})
  assert.equal(new URL(page.url()).hash, '#giocate')
})

test('Il portale segue lo scorrimento. Il film si chiude con Esc', async t => {
  const p = await open(t, 1366, 768, { grants:['youtube'] })
  const film = p.locator('.play-link')
  await film.click()
  assert.match(await p.locator('iframe').getAttribute('src'), /youtube-nocookie\.com\/embed\/QhzJJRPX9mc/)
  await p.keyboard.press('Escape')
  await p.locator('iframe').waitFor({ state: 'detached' })
  await p.evaluate(() => scrollTo({ top: innerHeight * .52, behavior: 'instant' }))
  await p.waitForFunction(() => getComputedStyle(document.querySelector('.dial')).visibility === 'visible')
  await p.waitForFunction(() => /^circle\([1-9]/.test(document.querySelector('.tavern').style.clipPath))
  assert.equal(await p.locator('.tavern').evaluate(el => el.getBoundingClientRect().top), 0)
  await p.locator('.armillary').waitFor({state:'visible'})
  assert.ok(await p.locator('.armillary').evaluate(el => el.width > 100 && !!el.getContext('webgl2')))
  await p.locator('nav a[href="#community"]').click()
  await p.waitForFunction(() => !document.querySelector('.tavern').style.clipPath)
  await p.locator('nav a[href="#inizio"]').click()
  await p.waitForFunction(() => scrollY === 0)
})

test('Dal file locale il film resta nella modale e il lettore riceve il referente HTTP', async t => {
  const page = await open(t, 390, 844, { local:true, reduced:true, hasTouch:true, grants:['youtube'] })
  const film = page.locator('#film .button')
  assert.equal(page.frames().length, 1)
  const embed = page.waitForRequest('https://www.youtube-nocookie.com/embed/QhzJJRPX9mc?*')
  await film.tap()
  const request = await embed
  assert.equal(request.headers().referer, preview + '/')
  assert.equal(new URL(request.url()).searchParams.get('origin'), preview)
  const inner = page.frameLocator('#cinema .screen iframe').locator('iframe')
  await inner.waitFor({state:'visible'})
  for (const [width, height] of [[390,844],[844,390]]) {
    await page.setViewportSize({width,height})
    const outer = await page.locator('#cinema .screen').boundingBox()
    const player = await inner.boundingBox()
    assert.ok(Math.abs(outer.width-player.width) < 1 && Math.abs(outer.height-player.height) < 1)
  }
  assert.ok(page.url().startsWith('file:'))
  assert.equal(page.context().pages().length, 1)
  await page.keyboard.press('Escape')
  await page.locator('#cinema iframe').waitFor({state:'detached'})
  assert.equal(page.frames().length, 1)
})

test('Anteprima locale spenta, riprova e chiusura prima del caricamento', async t => {
  const page = await open(t, 1366, 768, { local:true, reduced:true, grants:['youtube'] })
  const address = preview + '/b20-player.html'
  await page.route(address, route => route.fulfill({ contentType:'text/html', body:'' }))
  await page.locator('.play-link').click()
  await page.locator('#cinema .close').click()
  await page.locator('#cinema iframe').waitFor({state:'detached'})
  await page.locator('.play-link').click()
  const retry = page.getByRole('button', { name:'Riprova' })
  await retry.waitFor()
  assert.match(await page.locator('#cinema .external').getAttribute('href'), /QhzJJRPX9mc/)
  await page.unroute(address)
  await retry.click()
  await page.frameLocator('#cinema .screen iframe').locator('iframe').waitFor()
  await page.locator('#cinema .close').click()
  await page.locator('#cinema iframe').waitFor({state:'detached'})
})

test('Il logo B20 ripete il lancio al passaggio del mouse e con Tab senza spostare il link', async t => {
  const page = await open(t, 1366, 768, { webgl: false })
  const logo = page.locator('.masthead .brand')
  const die = logo.locator('canvas')
  const start = await logo.boundingBox()
  await die.waitFor({state:'hidden'})
  await logo.hover()
  await page.waitForFunction(() => {
    const seal = document.querySelector('.masthead .brand-seal')
    const canvas = seal.querySelector('canvas')
    return canvas && seal.querySelector('img').style.opacity === '0'
      && canvas.getContext('2d').getImageData(160,180,1,1).data[3] > 0
  })
  assert.deepEqual(await logo.boundingBox(), start)
  assert.equal(await logo.locator('.brand-name').evaluate(el => getComputedStyle(el).animationName), 'seal-light')
  await page.emulateMedia({reducedMotion:'reduce'})
  await die.waitFor({state:'hidden'})
  assert.equal(await logo.locator('img').evaluate(el => getComputedStyle(el).opacity), '1')
  await page.mouse.move(0,0)
  await logo.hover()
  assert.equal(await die.count(), 0)
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.locator('.skip').focus()
  await page.keyboard.press('Tab')
  await die.waitFor({state:'visible'})
  await die.waitFor({state:'hidden'})
  assert.deepEqual(await logo.boundingBox(), start)
})

test('Un tocco sul logo rilancia il D20 anche dal file locale e il footer riporta all’inizio', async t => {
  const page = await open(t, 320, 640, { local:true, hasTouch:true, webgl:false })
  const logo = page.locator('.masthead .brand')
  await logo.locator('canvas').waitFor({state:'hidden'})
  await logo.tap()
  await logo.locator('canvas').waitFor({state:'visible'})
  await page.evaluate(() => scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
  const footer = page.locator('footer .brand')
  await footer.locator('canvas').waitFor({state:'visible'})
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 320)
  await footer.tap()
  await page.waitForFunction(() => location.hash === '#inizio' && scrollY === 0)
  await footer.locator('canvas').waitFor({state:'hidden'})
})

test('La fiamma segue lo scudo durante lo zoom e si spegne entrando nel portale', async t => {
  const page = await open(t, 1366, 820, {duringIntro:true})
  await page.keyboard.press('Escape')
  const ward = page.locator('.ward')
  await page.mouse.move(1100, 340)
  await ward.waitFor({state:'visible'})
  await page.waitForFunction(() => {
    const gl = document.querySelector('#embers').getContext('webgl2')
    const program = gl.getParameter(gl.CURRENT_PROGRAM)
    return gl.getUniform(program,gl.getUniformLocation(program,'pulse')) > 1.4
  })
  // Both renderers must use the current frame's crop, including CSS scale.
  const error = await page.evaluate(() => {
    const gl = document.querySelector('#embers').getContext('webgl2')
    const program = gl.getParameter(gl.CURRENT_PROGRAM)
    const bounds = gl.getUniform(program,gl.getUniformLocation(program,'landscape'))
    const rect = document.querySelector('.landscape').getBoundingClientRect()
    const stage = document.querySelector('.hero-stage').getBoundingClientRect()
    const expected = [rect.left-stage.left,rect.top-stage.top,rect.width,rect.height]
    return Math.max(...bounds.map((n,i) => Math.abs(n*(i%2 ? stage.height : stage.width)-expected[i])))
  })
  assert.ok(error < 1, 'Fuoco e illustrazione devono coincidere entro un pixel')
  assert.equal(await page.locator('.hero-stage.casting').count(),1)
  await page.evaluate(() => scrollTo({top:innerHeight*.45,behavior:'instant'}))
  await ward.waitFor({state:'hidden'})
  await page.locator('.threshold').waitFor({state:'visible'})
})

test('Il vento muove ala e mantello senza coprire la torre o il muso del drago', async t => {
  const page = await open(t,1366,820,{duringIntro:true})
  await page.keyboard.press('Escape')
  await page.locator('.hero-stage.lit').waitFor()
  // Compare the framebuffer immediately before and after the two mesh draws.
  const pixels = await page.evaluate(() => new Promise(resolve => {
    const gl = document.querySelector('#embers').getContext('webgl2')
    const draw = gl.drawElements
    const frames = []
    let first
    gl.drawElements = function (...args) {
      const program = gl.getParameter(gl.CURRENT_PROGRAM)
      const get = key => gl.getUniform(program,gl.getUniformLocation(program,key))
      const time = get('time')
      first ??= time
      if (frames.length && time-first < .65) return draw.apply(gl,args)
      const [x,y,w,h] = get('landscape')
      function patch(u,v) {
        const left = Math.floor((x+w*u/1672)*gl.drawingBufferWidth)
        const bottom = Math.floor((1-y-h*v/941)*gl.drawingBufferHeight)
        const rgba = new Uint8Array(8*8*4)
        gl.readPixels(left,bottom,8,8,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
        return Array.from(rgba)
      }
      const sample = () => [patch(955,154),patch(1050,665),patch(953,345),patch(1148,425)]
      const sky = sample()
      draw.apply(gl,args)
      frames.push(sample().map((region,i) => region.map((value,j) => value-sky[i][j])))
      if (frames.length === 2) {
        gl.drawElements = draw
        resolve(frames)
      }
    }
    setTimeout(() => resolve(frames),3500)
  }))
  assert.equal(pixels.length,2)
  for (const [wing,cloak,tower,jaw] of pixels) {
    assert.ok(wing.some(Boolean) && cloak.some(Boolean))
    assert.ok(!tower.some(Boolean) && !jaw.some(Boolean))
  }
  assert.notDeepEqual(pixels[0][0],pixels[1][0])
  assert.notDeepEqual(pixels[0][1],pixels[1][1])
  const aligned = await page.evaluate(() => {
    const planes = [...document.querySelectorAll('.hero-plane')].map(el => el.getBoundingClientRect())
    return planes.length === 2 && ['x','y','width','height'].every(key => planes[0][key] === planes[1][key])
  })
  assert.ok(aligned)
})

test('La hero mantiene la luce di riserva mentre WebGL si riavvia', async t => {
  const page = await open(t, 390, 844, {duringIntro:true,hasTouch:true})
  await page.keyboard.press('Escape')
  const stage = page.locator('.hero-stage.lit')
  const shade = page.locator('.shade')
  await stage.waitFor()
  await shade.waitFor({state:'hidden'})
  await page.evaluate(() => {
    const canvas = document.querySelector('#embers')
    const gl = canvas.getContext('webgl2')
    const extension = gl.getExtension('WEBGL_lose_context')
    window.restoreHero = () => extension.restoreContext()
    extension.loseContext()
  })
  await shade.waitFor({state:'visible'})
  await page.locator('.ward').waitFor({state:'visible'})
  await page.setViewportSize({width:844,height:390})
  await page.evaluate(() => window.restoreHero())
  await stage.waitFor()
  await shade.waitFor({state:'hidden'})
  assert.equal(await page.locator('#embers').evaluate(canvas => canvas.getContext('webgl2').getError()),0)
})

test('Lo scudo funziona anche senza WebGL e si ferma con il movimento ridotto', async t => {
  const page = await open(t, 390, 844, {webgl:false,hasTouch:true,duringIntro:true})
  await page.keyboard.press('Escape')
  const ward = page.locator('.ward')
  await ward.waitFor({state:'visible'})
  await page.waitForFunction(() => {
    const canvas = document.querySelector('.ward')
    const x = Math.round(canvas.width*(990-776)/648)
    const y = Math.round(canvas.height*(520-296)/560)
    return canvas.getContext('2d').getImageData(x,y,1,1).data[3] > 0
  })
  await page.touchscreen.tap(188,174)
  await page.locator('.lantern.warm').waitFor()
  await page.emulateMedia({reducedMotion:'reduce'})
  await ward.waitFor({state:'hidden'})
  await page.locator('.lantern').waitFor({state:'hidden'})
  assert.equal(await page.locator('.hero-stage.casting').count(),0)
  assert.equal(await page.locator('.landscape').evaluate(node => node.style.transform),'')
  await page.locator('.play-link').tap()
  await page.locator('#cinema').waitFor({state:'visible'})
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
  assert.equal(await p.locator('.episode').count(), countVideos('gameplay'))
  const after = await gameplay.boundingBox()
  assert.ok(Math.abs(before.y-after.y)<1)
  await p.keyboard.press('Escape')
  await p.locator('#library').waitFor({state:'hidden'})
})

test('Menu mobile, raccolte e copertine singole con movimento ridotto', async t => {
  const p = await open(t, 390, 844, { reduced: true, grants:['youtube'] })
  assert.equal(await p.locator('#embers').isVisible(), false)
  await p.locator('.menu').click()
  await p.locator('nav a[href="#giocate"]').click()
  assert.equal(await p.locator('.menu').getAttribute('aria-expanded'), 'false')
  assert.equal(await p.locator('.cover').count(), series.length)
  const campaign = series.find(story => story.slug === 'furto')
  await p.locator('[data-series=furto]').click()
  assert.equal(await p.locator('#library-title').textContent(), campaign.title)
  assert.deepEqual(await p.locator('.episode').evaluateAll(rows => rows.map(r => r.dataset.video)),
    campaign.episodes.map(e => e.id))
  await p.locator('.view-all').click()
  assert.equal(await p.locator('.episode').count(), countVideos())
  await p.locator('#library .close').click()
  await p.locator('.covers').evaluate(el => { el.scrollLeft = 0 })
  await p.locator('.turns .next').click()
  await p.waitForFunction(n => document.querySelector('.shelf-count').textContent === '2 / ' + n, series.length)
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

test('Il trascinamento sfoglia le copertine senza aprire un video e lascia libera la rotella verticale', async t => {
  const p = await open(t, 1366, 800)
  await p.evaluate(() => document.querySelector('#giocate').scrollIntoView({behavior:'instant'}))
  const track = p.locator('.covers')
  const box = await track.boundingBox()
  const x = box.x + box.width*.56, y = box.y + box.height*.45
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x-box.width*.29,y+2,{steps:10})
  await p.mouse.up()
  await p.waitForFunction(() => {
    const rail = document.querySelector('.covers')
    return rail.scrollLeft > rail.clientWidth*.3 && !rail.matches('.dragging,.settling')
  })
  assert.equal(await p.locator('dialog[open]').count(), 0)
  const before = await p.evaluate(() => window.scrollY)
  await p.mouse.wheel(0,120)
  await p.waitForFunction(top => window.scrollY > top, before)
  await p.evaluate(() => scrollTo({top:document.body.scrollHeight,behavior:'instant'}))
  await p.evaluate(() => document.querySelector('#giocate').scrollIntoView({behavior:'instant'}))
  assert.equal(await p.locator('dialog[open]').count(), 0)
})

test('Un passo di rotellina attraversa il portale con più fotogrammi e senza spostare la taverna', async t => {
  const p = await open(t, 1366, 768, { webgl: false })
  const values = await p.evaluate(async () => {
    const room = document.querySelector('.tavern')
    const radius = () => parseFloat(room.style.clipPath.split('(')[1])
    const frame = () => new Promise(resolve => requestAnimationFrame(resolve))
    scrollTo({top:360,behavior:'instant'})
    for (let i=0;i<48;i++) await frame()
    const samples = []
    for (const top of [480,360]) {
      const row = [radius()]
      scrollTo({top,behavior:'instant'})
      for (let i=0;i<44;i++) {
        await frame()
        if (Math.abs(room.getBoundingClientRect().top) > .5) throw Error('Taverna disallineata')
        row.push(radius())
      }
      samples.push(row)
    }
    return samples
  })
  for (const path of values) {
    const span = Math.abs(path.at(-1)-path[0])
    assert.ok(span>150)
    const direction = Math.sign(path.at(-1)-path[0])
    const steps = path.slice(1).map((position,i)=>(position-path[i])*direction)
    assert.ok(Math.max(...steps) < span*.3)
    assert.ok(Math.min(...steps) >= -.1)
  }
  assert.equal(await p.locator('.armillary').isVisible(), false)
})

test('Archivio completo, filtri, ricerca, ordinamento e ritorno dal lettore', async t => {
  const p = await open(t, 1366, 768, { reduced: true, grants:['youtube'] })
  await p.locator('.browse').click()
  const rows = p.locator('.episode')
  const ids = series.flatMap(story => story.episodes.map(episode => episode.id))
  assert.equal(new Set(ids).size, countVideos())
  assert.deepEqual(await rows.evaluateAll(nodes => nodes.map(n => n.dataset.video).sort()), ids.sort())
  for (const kind of ['gdr','gameplay','film','all']) {
    const count = countVideos(kind)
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
  assert.equal(await rows.count(), countVideos())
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

async function dragFinger(page, selector, dx, dy) {
  const cdp = await page.context().newCDPSession(page)
  const box = await page.locator(selector).boundingBox()
  const x = box.x+box.width/2-dx/2, y = box.y+box.height/2
  const send = (type,t) => cdp.send('Input.dispatchTouchEvent',{
    type, touchPoints: type === 'touchEnd' ? [] : [{x:x+dx*t,y:y+dy*t}],
  })
  // Dispatch a deliberate one-panel drag, independent of how fast CDP can
  // deliver events on this machine. A burst can fling across several panels.
  const frame = () => page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)))
  await frame()
  await send('touchStart',0)
  for (let i=1;i<=12;i++) {
    await frame()
    await send('touchMove',1-(1-i/12)**2)
  }
  await frame()
  await send('touchEnd',1)
  await cdp.detach()
}

async function reach(page,selector) {
  await page.locator(selector).evaluate(node => node.scrollIntoView({behavior:'instant'}))
}

test('I mondi scorrono col dito, snap laterale e scorrimento verticale indipendenti', async t => {
  const p = await open(t,390,844,{hasTouch:true,webgl:false})
  await reach(p,'#strumenti')
  const y = await p.evaluate(() => scrollY)
  await dragFinger(p,'.world-rail',-278,2)
  await p.waitForFunction(() => {
    const rail = document.querySelector('.world-rail')
    return rail.scrollLeft === rail.clientWidth
  })
  assert.equal(await p.locator('.worlds [aria-selected=true]').getAttribute('id'),'game-vampire')
  assert.equal(await p.locator('.realm span').textContent(),'Vampire')
  assert.equal(await p.evaluate(() => scrollY),y)
  await dragFinger(p,'.world-rail',-4,-184)
  await p.waitForFunction(start => scrollY>start+40,y)
  assert.equal(await p.locator('.world-rail').evaluate(el => el.scrollLeft),390)
})

test('I riflessi seguono i sei dipinti, si fermano e ripartono sul mondo scelto', async t => {
  const page = await open(t,1366,800,{webgl:false,duringIntro:true})
  await page.keyboard.press('Escape')
  await reach(page,'#strumenti')
  // Sample the clasp, ruby, lantern, collar, eye and torch on the artwork,
  // independently of the weather layer's projection and its pixel budget.
  const points = { dnd:[674,245], vampire:[724,181], dishonored:[272,313],
    cyberpunk:[683,271], werewolf:[613,124], hunter:[498,379] }
  for (const [id,point] of Object.entries(points)) {
    await page.locator('#game-'+id).click()
    await page.waitForFunction(({id,point:[x,y]}) => {
      const scene = document.querySelector('.scene-'+id+'[aria-hidden=false]')
      const canvas = scene?.querySelector('.weather')
      if (!canvas || document.querySelector('.world-scene.leaving')) return false
      const box = canvas.getBoundingClientRect()
      const art = scene.querySelector('.world-art').getBoundingClientRect()
      const u = (art.left-box.left + x*art.width/860)/box.width
      const v = (art.top-box.top + y*art.width/860 + .08*(art.height-art.width*941/1672))/box.height
      const patch = canvas.getContext('2d').getImageData(u*canvas.width-2,v*canvas.height-2,5,5)
      return patch.data.some((value,i) => i%4===3 && value>22)
    },{id,point})
  }
  const layer = page.locator('.weather')
  assert.equal(await layer.count(),1)
  const before = await layer.evaluate(c => c.toDataURL())
  await page.waitForFunction(old => document.querySelector('.weather').toDataURL()!==old,before)
  const ink = expected => {
    const c = document.querySelector('.weather')
    return c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(Boolean) === expected
  }
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForFunction(ink,false)
  await page.locator('#game-vampire').click()
  assert.ok(await page.evaluate(ink,false))
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.waitForFunction(ink,true)
  await page.locator('.scene-vampire .weather').waitFor()
})

test('La luce segue il tocco e la transizione ripercorre il gesto senza avanzare da sola', async t => {
  const p = await open(t,390,844,{hasTouch:true,webgl:false,duringIntro:true})
  await p.keyboard.press('Escape')
  await reach(p,'#strumenti')
  const rail = p.locator('.world-rail')
  await p.locator('.world-rail.prepared.in-view').waitFor()
  const zone = await p.locator('.weather').boundingBox()
  const top = await p.evaluate(() => scrollY)
  await p.locator('.world-rail .scene-dnd .world-art.composed').waitFor({state:'attached'})
  await p.locator('.weather').evaluate(c => {
    const ctx = c.getContext('2d')
    const draw = ctx.fillRect
    // Measure the glow at the actual touch point, excluding the ambient
    // particles and the underlying opaque portrait.
    ctx.fillRect = function (...args) {
      const {a,e,f} = ctx.getTransform()
      if (a>100 && Math.abs(e/c.width-.26)<.01 && Math.abs(f/c.height-.34)<.01 && ctx.globalAlpha>.1) {
        c.dataset.lit = 'true'
        ctx.fillRect = draw
      }
      return draw.apply(ctx,args)
    }
  })
  await p.touchscreen.tap(zone.x+zone.width*.26,zone.y+zone.height*.34)
  await p.locator('.weather[data-lit=true]').waitFor()
  assert.equal(await p.evaluate(() => scrollY),top)
  // Hold a finger between two snap points, reverse and retrace.
  const sample = async fraction => {
    await rail.evaluate((el,f) => {
      el.classList.add('dragging')
      el.scrollLeft = el.clientWidth*f
    },fraction)
    return p.evaluate(async () => {
      for (let i=0;i<3;i++) await new Promise(requestAnimationFrame)
      const layer = document.querySelector('.world-crossing')
      return layer.hidden ? '' : layer.toDataURL()
    })
  }
  const mid = await sample(.4)
  assert.ok(mid.length>1000)
  assert.notEqual(await sample(.7),mid)
  assert.equal(await sample(.4),mid)
  assert.equal(await sample(0),'')
  await rail.evaluate(el => el.classList.remove('dragging'))
  await p.locator('#game-hunter').click()
  await p.locator('.world-crossing').waitFor()
  await p.emulateMedia({reducedMotion:'reduce'})
  await p.locator('.world-crossing').waitFor({state:'hidden'})
  assert.equal(await p.locator('.world-scene.leaving').count(),0)
  assert.equal(await p.locator('.world-art.composed').count(),0)
  assert.equal(await rail.evaluate(el => el.scrollLeft),5*390)
})

test('Il mouse sfoglia i mondi, i salti diretti conservano la selezione al ridimensionamento', async t => {
  const p = await open(t,1366,800,{webgl:false})
  await reach(p,'#strumenti')
  await p.mouse.move(1120,360)
  await p.mouse.down()
  await p.mouse.move(265,358,{steps:16})
  await p.mouse.up()
  const waitIndex = i => p.waitForFunction(index => {
    const rail = document.querySelector('.world-rail')
    return Math.abs(rail.scrollLeft - index*rail.clientWidth)<1 && !rail.matches('.dragging,.settling')
  },i)
  await waitIndex(1)
  await p.locator('#game-hunter').click()
  await waitIndex(5)
  await p.setViewportSize({width:390,height:844})
  await waitIndex(5)
  assert.equal(await p.locator('.realm span').textContent(),'Hunter')
  await p.locator('.world-next').click()
  await waitIndex(0)
  assert.equal(await p.locator('.realm span').textContent(),'Dungeons & Dragons')
  await p.locator('.world-rail').press('ArrowRight')
  await waitIndex(1)
  assert.equal(await p.locator('.world-status').textContent(),'Mondo 2 di 6. Vampire')
  await p.locator('.world-rail').evaluate(rail => {
    for (let i=0;i<2;i++) rail.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}))
  })
  await waitIndex(3)
  assert.equal(await p.locator('.realm span').textContent(),'Cyberpunk RED')
})

for (const webgl of [true,false]) {
  test('Il grimorio si apre, si sfoglia e aggiorna la storia con '+(webgl?'WebGL':'Canvas 2D'),async t => {
    const p = await open(t,390,844,{hasTouch:true,webgl,reduced:!webgl})
    await reach(p,'#grimorio')
    if (webgl) await p.locator('.grimoire.inscribing').waitFor()
    await p.locator('.grimoire.unbound:not(.inscribing)').waitFor()
    const book = p.locator('.grimoire')
    assert.ok(await book.locator('canvas').evaluate((node,ctx) => !!node.getContext(ctx),webgl?'webgl2':'2d'))
    const top = await p.evaluate(() => scrollY)
    await dragFinger(p,'.grimoire',-179,3)
    const active = p.locator('.bookmarks [aria-pressed=true]')
    assert.equal(await active.getAttribute('aria-label'),'Vampire')
    await p.locator('.grimoire.unbound').waitFor()
    const portrait = await active.evaluate(node => getComputedStyle(node).backgroundImage)
    assert.match(portrait, /world-vampire\.webp/)
    assert.equal(await p.locator('#game-vampire .art-set').evaluate(node => getComputedStyle(node,'::before').backgroundImage),portrait)
    assert.equal(await p.locator('.worlds [aria-selected=true]').getAttribute('id'),'game-vampire')
    await p.locator('.bookmarks button').nth(3).click()
    if (webgl) await p.locator('.grimoire.inscribing').waitFor()
    await p.locator('.grimoire.unbound:not(.inscribing)').waitFor()
    assert.equal(await active.getAttribute('aria-label'),'Cyberpunk RED')
    assert.equal(await p.locator('.realm span').textContent(),'Cyberpunk RED')
    assert.equal(await p.locator('.outcome').innerText(),tales.cyberpunk.opening)
    assert.equal(await p.evaluate(() => scrollY),top)
    assert.ok(await p.locator('.tool-links a').first().getAttribute('href').then(url => url.includes('/cyberpunk/')))
    await dragFinger(p,'.grimoire',2,-115)
    await p.waitForFunction(y => scrollY>y+40,top)
    assert.equal(await active.getAttribute('aria-label'),'Cyberpunk RED')
    await p.locator('.bookmarks button').nth(3).press('ArrowRight')
    assert.equal(await active.getAttribute('aria-label'),'Werewolf')
  })
}

test('Il D20 attraversa il portale, raggiunge lo stemma e lascia il posto al dado interattivo',async t => {
  const p = await open(t,390,844,{webgl:false})
  const die = p.locator('.voyage .traveller')
  await p.evaluate(() => scrollTo({top:innerHeight*.32,behavior:'instant'}))
  await die.waitFor()
  await p.waitForFunction(() => {
    const d = document.querySelector('.traveller').getBoundingClientRect()
    return Math.abs(d.x+d.width/2-innerWidth/2)<3 && Math.abs(d.y+d.height/2-innerHeight/2)<3
  })
  await reach(p,'#community')
  await p.waitForFunction(() => document.querySelector('.traveller').getBoundingClientRect().width<60)
  await reach(p,'#grimorio')
  await p.waitForFunction(() => {
    const d = document.querySelector('.traveller').getBoundingClientRect()
    const b = document.querySelector('.grimoire').getBoundingClientRect()
    return d.width>15 && Math.abs(d.x+d.width/2-b.x-b.width*.715)<6 && Math.abs(d.y+d.height/2-b.y-b.height*.53)<6
  })
  await reach(p,'#destino')
  await p.locator('#die canvas').waitFor()
  await die.waitFor({state:'hidden'})
  await p.emulateMedia({reducedMotion:'reduce'})
  await reach(p,'#grimorio')
  assert.ok(await die.isHidden())
  assert.equal(await p.locator('.bookmarks button').count(),6)
})

test('Un gesto laterale sulla descrizione cambia mondo, quello verticale scorre la pagina', async t => {
  const p = await open(t, 390, 844, { hasTouch: true, webgl: false })
  await p.locator('#game-tools').evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}))
  const swipe = (dx,dy) => dragFinger(p,'.game-intro p',dx,dy)
  const top = await p.evaluate(() => scrollY)
  const active = p.locator('.worlds [aria-selected=true]')
  await swipe(-118,3)
  assert.equal(await active.getAttribute('id'),'game-vampire')
  assert.equal(await p.locator('.realm span').textContent(),'Vampire')
  await swipe(118,2)
  assert.equal(await active.getAttribute('id'),'game-dnd')
  assert.equal(await p.evaluate(() => scrollY),top)
  await swipe(-5,-123)
  await p.waitForFunction(y => scrollY > y+10,top)
  assert.equal(await active.getAttribute('id'),'game-dnd')
})

test('Telegram e strumenti dedicati ai sei giochi di B20', async t => {
  const p = await open(t, 390, 844, { reduced: true })
  assert.equal(await p.locator('a[href*="discord"]').count(), 0)
  assert.equal(await p.locator('a[href="https://telegram.me/+_pBK8nBBIWlhOGRk"]').count(), 5)
  assert.equal(await p.getByRole('tab').count(), 6)
  assert.deepEqual(await p.locator('[role=tab]').evaluateAll(tabs => tabs.map(tab => tab.id)),
    ['game-dnd','game-vampire','game-dishonored','game-cyberpunk','game-werewolf','game-hunter'])
  assert.equal(await p.locator('[role=tab][aria-selected=true]').getAttribute('id'), 'game-dnd')
  assert.equal(await p.locator('.realm span').textContent(), 'Dungeons & Dragons')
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
    // Selecting a world must keep the panorama stationary until the user
    // deliberately opens the book.
    assert.equal(await p.locator('.world-rail [aria-hidden=false]').count(),1)
    assert.equal(await p.locator('.scene-'+game).getAttribute('aria-hidden'),'false')
    assert.ok(await p.locator('.to-book').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight+1))
  }
  assert.equal(await p.locator('.realm span').textContent(), 'Dungeons & Dragons')
  await p.keyboard.press('ArrowRight')
  assert.equal(await p.locator('[role=tab]:focus').getAttribute('id'), 'game-vampire')
  await p.keyboard.press('End')
  assert.equal(await p.locator('[role=tab]:focus').getAttribute('id'), 'game-hunter')
  await p.keyboard.press('Home')
  assert.equal(await p.locator('[role=tab]:focus').getAttribute('id'), 'game-dnd')
  await p.locator('.to-book').click()
  assert.equal(new URL(p.url()).hash,'#grimorio')
  await p.locator('.grimoire.unbound').waitFor()
  assert.ok(await p.locator('.tool-links').evaluate(el => el.getBoundingClientRect().bottom <= innerHeight+1))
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

test('Film quasi a tutto schermo, anche in orizzontale, dalla taverna e dalla locandina', async t => {
  const p = await open(t, 390, 844, { reduced: true, hasTouch: true, grants:['youtube'] })
  const portraits = p.locator('.inn-portrait')
  await portraits.last().tap()
  const profile = p.locator('.inn-bio[aria-hidden=false]')
  assert.match(await profile.locator('h3').textContent(), /^BohemyCake/)
  await profile.locator('[data-story=grimvale]').tap()
  assert.match(await p.locator('#film-title').textContent(), /Grimvale/)
  await p.locator('#cinema .close').tap()
  await portraits.first().tap()
  await profile.locator('[data-story=furto]').tap()
  assert.equal(await p.locator('#library-title').textContent(), 'Furto al Museo')
  await p.keyboard.press('Escape')
  const film = profile.locator('[data-story=origini]')
  await film.tap()
  assert.match(await p.locator('#cinema iframe').getAttribute('src'), /embed\/QhzJJRPX9mc/)
  for (const [width,height] of [[390,844],[320,568],[812,320],[1440,900]]) {
    await p.setViewportSize({width,height})
    const modal = await p.locator('#cinema').boundingBox()
    const frame = await p.locator('#cinema iframe').boundingBox()
    const close = await p.locator('#cinema .close').boundingBox()
    assert.ok(modal.width > width*.94 && modal.height > height*.93)
    assert.ok(frame.width > width*.94 && frame.height > 200)
    assert.ok(close.x + close.width <= width && close.y >= 0 && close.y+close.height <= frame.y)
  }
  await p.keyboard.press('Escape')
  await p.locator('#cinema iframe').waitFor({state:'detached'})
  assert.ok(await film.evaluate(el => document.activeElement === el))
  await p.locator('.feature .button').click()
  assert.equal(await p.locator('#film-title').textContent(), 'Le origini del male')
  await p.locator('#cinema .close').click()
  assert.equal(await p.locator('.inn-board a[href*="icalendar"]').count(), 1)
})

test('Personaggi, la tastiera esplora l’indice e cambia avventura solo alla conferma', async t => {
  const p = await open(t,1366,820,{reduced:true})
  const section = p.locator('#personaggi')
  const select = section.locator('button.cast-select[role=combobox]')
  const menu = p.locator('#cast-adventures[role=listbox]')
  const options = menu.locator('[role=option]')
  await p.locator('.feature a[href="#personaggi"]').click()
  assert.equal(await select.getAttribute('aria-controls'),'cast-adventures')
  assert.equal(await select.getAttribute('aria-expanded'),'false')
  const original = await section.locator('.cast-name').textContent()
  await select.focus()
  async function move(key,index) {
    await p.keyboard.press(key)
    assert.equal(await select.getAttribute('aria-expanded'),'true')
    const id = await options.nth(index).getAttribute('id')
    assert.ok(id)
    assert.equal(await select.getAttribute('aria-activedescendant'),id)
  }
  await move('ArrowDown',0)
  await menu.waitFor()
  await move('End',parties.length-1)
  await move('ArrowUp',parties.length-2)
  await p.keyboard.press('Escape')
  await menu.waitFor({state:'hidden'})
  assert.ok(await select.evaluate(el => el===document.activeElement))
  assert.equal(await select.getAttribute('data-index'),'0')
  assert.equal(await section.locator('.cast-name').textContent(),original)
  await move('ArrowDown',0)
  await move('End',parties.length-1)
  await move('Home',0)
  await move('ArrowDown',1)
  assert.equal(await section.locator('.cast-name').textContent(),original)
  await p.keyboard.press('Enter')
  await menu.waitFor({state:'hidden'})
  assert.equal(await select.getAttribute('aria-expanded'),'false')
  assert.equal(await select.getAttribute('data-index'),'1')
  assert.equal(await menu.locator('[aria-selected=true]').count(),1)
  assert.equal(await options.nth(1).getAttribute('aria-selected'),'true')
  assert.equal(await section.locator('.cast-name').textContent(),cast[parties[1].members[0]][0])
  await select.click()
  await menu.waitFor()
  await p.mouse.click(100,300)
  await menu.waitFor({state:'hidden'})
  assert.equal(await select.getAttribute('data-index'),'1')
})

test('Personaggi della prima stagione, tastiera e riapertura delle giocate del gruppo attivo', async t => {
  const p = await open(t, 1366, 820, {duringIntro:true})
  await p.keyboard.press('Escape')
  await p.locator('#prologue').waitFor({state:'detached'})
  const section = p.locator('#giocate #personaggi')
  await p.locator('.feature a[href="#personaggi"]').click()
  await p.waitForFunction(() => location.hash === '#personaggi')
  const backdrop = await section.locator('.cast-horizon').evaluate(el => getComputedStyle(el).backgroundImage)
  assert.doesNotMatch(backdrop,/world-dnd/)
  assert.notEqual(backdrop,'none')
  const choices = section.locator('.cast-choice')
  const select = section.locator('.cast-select')
  assert.equal(await select.getAttribute('data-index'),'0')
  await choices.first().focus()
  for (const [key,index] of [['ArrowRight',1],['ArrowLeft',0],['End',parties[0].members.length-1],['Home',0]]) {
    await p.keyboard.press(key)
    const name = cast[parties[0].members[index]][0]
    await p.waitForFunction(value => document.querySelector('#personaggi .cast-name').textContent.includes(value),name)
    assert.ok(await choices.nth(index).evaluate(el => el===document.activeElement))
    assert.equal(await section.locator('.cast-choice[aria-pressed=true]').count(),1)
    assert.equal(await choices.nth(index).getAttribute('aria-pressed'),'true')
  }
  for (const index of [0,6,7,parties.length-1]) {
    await select.click()
    await p.locator('#cast-adventures [role=option]').nth(index).click()
    const story = series.find(s => s.slug===parties[index].slug)
    assert.ok((await select.locator('.cast-adventure').textContent()).includes(story.title))
    await section.locator('.cast-watch').click()
    await p.locator('#library[open]').waitFor()
    assert.equal(await p.locator('#library-title').textContent(),story.title)
    const { part } = parties[index]
    const expected = story.episodes.filter(ep => !part || ep.title.startsWith('Parte '+part+' · '))
    assert.ok(expected.length)
    assert.deepEqual(await p.locator('#library .episode').evaluateAll(rows => rows.map(row => row.dataset.video)),
      expected.map(ep => ep.id))
    assert.equal(await p.locator('.campaign-start [data-video]').getAttribute('data-video'),expected[0].id)
    await p.keyboard.press('Escape')
    await p.locator('#library').waitFor({state:'hidden'})
    assert.equal(await select.getAttribute('data-index'),String(index))
  }
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),1366)
})

// The outgoing portrait may still be fading. Check the incoming layer in
// the requested slider and verify that the preview embeds both image sizes.
function waitForLocalPortrait(page,selector,id) {
  return page.waitForFunction(({selector,id}) => {
    const section = document.querySelector(selector)
    const layer = section.querySelector('.cast-layer')
    const art = layer?.querySelector('img')
    const thumbnail = section.querySelector('.cast-choice[aria-pressed=true] img')
    return layer?.dataset.id===id && layer.classList.contains('ready') &&
      art?.naturalWidth>=1000 && thumbnail?.naturalWidth===240 &&
      [art,thumbnail].every(img => img.complete && img.currentSrc.startsWith('data:image/webp;'))
  },{selector,id})
}

test('Personaggi su telefono, ritratti incorporati nella copia locale e selezione dopo la rotazione', async t => {
  const p = await open(t, 390, 844, {local:true, hasTouch:true, reduced:true})
  const section = p.locator('#giocate #personaggi')
  await p.locator('.feature a[href="#personaggi"]').tap()
  const select = section.locator('.cast-select')
  const choices = section.locator('.cast-choice')
  const options = p.locator('#cast-adventures [role=option]')
  assert.equal(await options.count(),parties.length)
  const seen = new Set()
  for (const [index,party] of parties.entries()) {
    await select.tap()
    await options.nth(index).tap()
    assert.equal(await select.getAttribute('data-index'),String(index))
    assert.equal(await choices.count(),party.members.length)
    for (const [i,id] of party.members.entries()) {
      const name = cast[id][0]
      assert.ok((await choices.nth(i).getAttribute('aria-label')).includes(name),name)
      if (seen.has(id)) continue
      await choices.nth(i).tap()
      assert.ok((await section.locator('.cast-name').textContent()).includes(name),name)
      assert.equal(await choices.nth(i).getAttribute('aria-pressed'),'true')
      await waitForLocalPortrait(p,'#personaggi',id)
      seen.add(id)
    }
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),390)
  }
  assert.deepEqual(seen,new Set(Object.keys(cast)))
  await choices.first().tap()
  await section.locator('.cast-prev').tap()
  assert.equal(await choices.last().getAttribute('aria-pressed'),'true')
  for (const [width,height] of [[844,390],[320,568]]) {
    await p.setViewportSize({width,height})
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),width)
    assert.equal(await choices.last().getAttribute('aria-pressed'),'true')
    assert.equal(await select.getAttribute('data-index'),String(parties.length-1))
  }
  await section.locator('.cast-next').tap()
  assert.equal(await choices.first().getAttribute('aria-pressed'),'true')
  assert.ok(await section.evaluate(el => !el.getAnimations({subtree:true}).some(a => a.playState==='running')))
})

test('Special su telefono, due hero indipendenti e ritorno al PG scelto con movimento ridotto', async t => {
  const p = await open(t, 390, 844, {local:true, hasTouch:true, reduced:true})
  const party = p.locator('#personaggi')
  const special = p.locator('section#special.cast.is-special')
  const select = party.locator('.cast-select')
  const choices = special.locator('.cast-choice')
  await p.locator('.feature a[href="#personaggi"]').tap()
  // Both scenes must already be in the scroll flow before visiting #special.
  const first = await party.boundingBox()
  const second = await special.boundingBox()
  assert.ok(second.y>=first.y+first.height-1 && second.height>500 && Math.abs(second.width-390)<1)
  assert.equal(await special.locator('.cast-select,.cast-watch').count(),0)
  await select.tap()
  await p.locator('#cast-adventures [role=option]').nth(1).tap()
  await party.locator('.cast-choice').nth(1).tap()
  const original = await party.locator('.cast-name').textContent()
  await party.locator('a[href="#special"]').tap()
  await p.waitForFunction(() => location.hash==='#special')
  const names = [['orim','Orim'],['cuorescuro','Cuorescuro'],['gatto','Il Gatto']]
  assert.equal(await choices.count(),names.length)
  for (const [i,[id,name]] of names.entries()) {
    const choice = choices.nth(i)
    assert.ok((await choice.getAttribute('aria-label')).includes(name),name)
    await choice.tap()
    assert.equal(await special.locator('.cast-choice[aria-pressed=true]').count(),1)
    assert.equal(await choice.getAttribute('aria-pressed'),'true')
    assert.ok((await special.locator('.cast-name').textContent()).includes(name),name)
    const bio = special.locator('.cast-line')
    await bio.waitFor({state:'visible'})
    assert.ok((await bio.innerText()).trim(),name)
    await waitForLocalPortrait(p,'#special',id)
    assert.equal(await party.locator('.cast-name').textContent(),original)
    assert.equal(await p.evaluate(() => document.documentElement.scrollWidth),390)
  }
  assert.equal(await choices.evaluateAll(nodes => new Set(nodes.map(el => el.querySelector('img').src)).size),3)
  assert.ok(await special.evaluate(el => !el.getAnimations({subtree:true}).some(a => a.playState==='running')))
  await special.locator('.cast-film').tap()
  await p.locator('#cinema[open]').waitFor()
  assert.equal(await p.locator('#film-title').textContent(),'Le origini del male')
  await p.locator('#cinema .close').tap()
  await special.locator('a[href="#personaggi"]').tap()
  await p.waitForFunction(() => location.hash==='#personaggi')
  await select.waitFor({state:'visible'})
  await party.locator('.cast-watch').waitFor({state:'visible'})
  assert.equal(await select.getAttribute('data-index'),'1')
  assert.equal(await party.locator('.cast-choice').nth(1).getAttribute('aria-pressed'),'true')
  assert.equal(await party.locator('.cast-name').textContent(),original)
  await waitForLocalPortrait(p,'#personaggi',parties[1].members[1])
  await party.locator('.cast-next').tap()
  assert.equal(await special.locator('.cast-name').textContent(),'Il Gatto')
  assert.equal(await choices.last().getAttribute('aria-pressed'),'true')
})

test('Un nuovo mondo dal feed, ricerca sicura, filtro e protezione dai duplicati', async t => {
  const fresh = { id: 'B20Test1234', title: 'Dishonored | Sessione 1 – <img src=x> ⚔', date: '2027-01-03' }
  const p = await open(t, 390, 844, { reduced:true, grants:['updates','youtube'], uploads:[
    fresh, fresh,
    { ...fresh, id: '5ObOwvuTau4', title:'Video rimosso' },
    { ...fresh, id: 'B20Test5678', title:'Retro Gaming | Parte 1' },
  ] })
  await p.locator('[data-series=yt-B20Test1234]').waitFor({state:'attached'})
  assert.equal(await p.locator('.total').textContent(), String(countVideos()+1))
  assert.equal(await p.locator('a[data-video="5ObOwvuTau4"]').count(), 0)
  await p.locator('.browse').click()
  await p.locator('.setting').selectOption({label:'Dishonored'})
  const result = p.locator('.episode[data-video=B20Test1234]')
  assert.equal(await result.count(), 1)
  assert.equal(await result.locator('img').count(), 0)
  assert.match(await result.textContent(), /img src=x/)
  await result.click()
  assert.match(await p.locator('#cinema iframe').getAttribute('src'), /embed\/B20Test1234/)
  await p.keyboard.press('Escape')
  assert.equal(await p.locator('.setting').inputValue(), 'Dishonored')
})

test('Ripresa locale, ritorno agli episodi, riavvio e indisponibilità del player', async t => {
  const p = await open(t, 1280, 800, { reduced:true, grants:['youtube','progress'] })
  await p.evaluate(() => {
    window.YT = { Player: class {
      constructor(frame, { events }) {
        window.events = events
        this.frame = frame
        this.at = 130
        events.onReady()
        events.onStateChange({ data: 1 })
      }
      getDuration() { return 800 }
      getCurrentTime() { return this.at }
      seekTo(seconds) { this.at = seconds }
      playVideo() { window.events.onStateChange({ data: 1 }) }
      destroy() { this.frame.remove() }
    } }
  })
  await p.locator('[data-series=furto]').click()
  const first = p.locator('.episode').first()
  await first.click()
  await p.waitForFunction(() => window.events)
  await p.keyboard.press('Escape')
  await first.locator('.saved').waitFor({state:'visible'})
  assert.equal(await first.locator('.saved').textContent(), 'Riprendi da 02:10')
  await p.locator('.campaign-start a').click()
  assert.match(await p.locator('#cinema iframe').getAttribute('src'), /start=130/)
  await p.locator('.restart').click()
  await p.keyboard.press('Escape')
  await first.locator('.saved').waitFor({state:'hidden'})
  await first.click()
  assert.doesNotMatch(await p.locator('#cinema iframe').getAttribute('src'), /start=/)
  await p.evaluate(() => window.events.onError({ data: 153 }))
  await p.locator('#cinema .film-poster a').waitFor({state:'visible'})
  assert.equal(await p.locator('#cinema .film-poster a').getAttribute('href'), await first.getAttribute('href'))
  assert.equal(await p.locator('#cinema .film-poster .sheet-furto').count(), 1)
})

test('Anteprima desktop su consenso, una per volta, sospesa aprendo la galleria', async t => {
  const external = []
  const p = await open(t, 1366, 860, { external })
  await p.evaluate(() => document.querySelector('#giocate').scrollIntoView({behavior:'instant'}))
  // Wait for the intersection observer to start the deal before measuring the card.
  const card = p.locator('.cover.onstage').first()
  await card.evaluate(node => Promise.all(node.getAnimations().map(anim => anim.finished)))
  const box = await card.boundingBox()
  await p.mouse.move(box.x + 80, box.y + 250)
  assert.equal(await p.locator('iframe').count(), 0)
  await p.locator('.previews').click()
  const settings = p.locator('#cookie-settings')
  await settings.waitFor()
  assert.equal(await p.locator('.previews').getAttribute('aria-pressed'),'false')
  assert.deepEqual(external,[])
  await settings.locator('input[name=youtube]').check()
  await settings.locator('[data-consent="save"]').click()
  assert.equal(await p.locator('.previews').getAttribute('aria-pressed'),'false')
  assert.deepEqual(external,[])
  await p.locator('.previews').click()
  await p.mouse.move(box.x + 80, box.y + 250)
  await p.locator('.preview-player').waitFor()
  assert.match(await p.locator('.preview-player').getAttribute('src'), /mute=1/)
  await p.locator('.browse').click()
  assert.equal(await p.locator('iframe').count(), 0)
  await p.keyboard.press('Escape')
  await p.emulateMedia({ reducedMotion:'reduce' })
  await p.locator('.previews').waitFor({ state: 'hidden' })
})
