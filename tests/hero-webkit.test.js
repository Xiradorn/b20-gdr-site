import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { webkit } from 'playwright'
import { cast, parties } from '../src/season.js'

const skip = !existsSync(webkit.executablePath()) && 'Per provare WebKit esegui npx playwright install webkit'

const portrait = { width: 390, height: 844 }
async function mobilePage(t, fragment = '', { firstVisit = false, reduced = false, external = [] } = {}) {
  const browser = await webkit.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: portrait, deviceScaleFactor: 2, isMobile: true, hasTouch: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text())
  })
  page.setDefaultTimeout(12000)
  if (!firstVisit) await page.addInitScript(() => {
    if (window.top!==window || localStorage.getItem('b20:consent:v1')) return
    localStorage.setItem('b20:consent:v1',JSON.stringify({
      youtube:false,progress:false,updates:false,updatedAt:Date.now(),
    }))
  })
  await page.route(/^https?:/, route => {
    external.push(route.request().url())
    if (new URL(route.request().url()).origin === 'https://raw.githubusercontent.com') {
      return route.fulfill({ json: [], headers: { 'Access-Control-Allow-Origin': '*' } })
    }
    return route.abort()
  })
  await page.goto(pathToFileURL('preview/B20.html').href+fragment)
  t.after(() => assert.deepEqual(errors, []))
  return page
}

test('WebKit mobile, banner e preferenze sono utilizzabili al tocco con movimento ridotto', { skip }, async t => {
  const external = []
  const page = await mobilePage(t,'',{firstVisit:true,reduced:true,external})
  const banner = page.locator('#cookie-banner')
  const preferences = page.locator('#cookie-settings')
  await page.locator('#prologue').waitFor({state:'detached'})
  await banner.waitFor()
  const fits = el => {
    const box = el.getBoundingClientRect()
    return box.left >= -1 && box.top >= -1 && box.right <= innerWidth+1 && box.bottom <= innerHeight+1 &&
      el.scrollWidth <= el.clientWidth+1
  }
  for (const viewport of [portrait,{width:320,height:568},{width:844,height:390}]) {
    await page.setViewportSize(viewport)
    await page.waitForFunction(width => innerWidth===width,viewport.width)
    assert.ok(await banner.evaluate(fits))
    assert.equal(await banner.evaluate(el => el.getAnimations({subtree:true})
      .some(a => a.playState==='running' && a.effect.getTiming().duration > 1)),false)
    await banner.locator('[data-consent="settings"]').tap()
    await preferences.waitFor()
    assert.ok(await preferences.evaluate(fits))
    await page.keyboard.press('Escape')
    await preferences.waitFor({state:'hidden'})
  }
  await banner.locator('[data-consent="reject"]').tap()
  await banner.waitFor({state:'hidden'})
  await page.setViewportSize(portrait)
  await page.locator('footer [data-consent="settings"]').tap()
  await preferences.waitFor()
  assert.equal(await preferences.locator('input[name=youtube]').isChecked(),false)
  await preferences.locator('[data-consent="save"]').tap()
  await preferences.waitFor({state:'hidden'})
  assert.deepEqual(external,[])
})

test('WebKit mobile, la hero riparte dopo rotazione, movimento ridotto e ritorno dalla taverna', { skip }, async t => {
  const page = await mobilePage(t)
  await page.touchscreen.tap(195, 422)
  await page.locator('#prologue').waitFor({ state: 'detached' })
  const cast = page.locator('.hero-stage.casting')
  await cast.waitFor()
  const canvas = page.locator('#embers')
  const buffer = () => canvas.evaluate(el => [el.width,el.height])
  const initial = await buffer()
  const webgl = await canvas.evaluate(el => Boolean(el.getContext('webgl2')))
  if (webgl) await page.locator('.hero-stage.lit.painted').waitFor()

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
    await page.locator('.hero-stage.lit.painted').waitFor()
    assert.deepEqual(await buffer(), initial)
    assert.equal(await canvas.evaluate(el => el.getContext('webgl2').getError()),0)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('#embers').waitFor({ state: 'hidden' })
  await page.locator('.landscape .painting').waitFor({ state: 'visible' })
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
})

test('WebKit mobile mantiene il dipinto e i movimenti se manca memoria per il cielo', { skip }, async t => {
  const page = await mobilePage(t)
  if (!await page.evaluate(() => !!window.WebGL2RenderingContext)) return t.skip('WebGL 2 assente')
  await page.evaluate(() => {
    const proto = WebGL2RenderingContext.prototype
    const allocate = proto.createRenderbuffer
    const error = proto.getError
    let failed = false
    proto.createRenderbuffer = function() {
      if (this.canvas.id!=='embers') return allocate.call(this)
      failed = true
      return null
    }
    proto.getError = function() {
      if (failed && this.canvas.id==='embers') {
        failed = false
        window.recovered = true
        return this.OUT_OF_MEMORY
      }
      return error.call(this)
    }
  })
  await page.keyboard.press('Escape')
  await page.locator('.hero-stage.lit.painted').waitFor()
  assert.equal(await page.evaluate(() => window.recovered),true)
  assert.equal(await page.locator('#embers').evaluate(el => el.getContext('webgl2').getError()),0)
})

test('WebKit mobile, le gemme del portale restano visibili dopo la rotazione', { skip }, async t => {
  const page = await mobilePage(t)
  await page.keyboard.press('Escape')
  await page.locator('#prologue').waitFor({state:'detached'})
  if (!await page.locator('#embers').evaluate(c => !!c.getContext('webgl2'))) return t.skip('WebGL 2 assente')
  for (const viewport of [portrait,{width:844,height:390}]) {
    await page.setViewportSize(viewport)
    await page.evaluate(() => {
      const start = scrollY+document.querySelector('#community').getBoundingClientRect().top
      scrollTo({top:start-innerHeight*.55,behavior:'instant'})
    })
    await page.waitForFunction(() => {
      const c = document.querySelector('.armillary')
      return !c.hidden && c.getBoundingClientRect().width===innerWidth && Number(c.style.opacity)>.98
    })
    // Test the actual composite. A blank layer can still have a valid GL
    // buffer, so sampling the 3D context alone misses this WebKit failure.
    const png = await page.screenshot({scale:'css'})
    const turquoise = await page.evaluate(async src => {
      const image = new Image()
      image.src = src
      await image.decode()
      const c = document.createElement('canvas')
      c.width = image.width
      c.height = image.height
      const ctx = c.getContext('2d')
      ctx.drawImage(image,0,0)
      const pixels = ctx.getImageData(0,0,c.width,c.height).data
      let n = 0
      for (let i=0;i<pixels.length;i+=4) {
        if (pixels[i]<65 && pixels[i+1]>105 && pixels[i+2]>110) n++
      }
      return n
    },'data:image/png;base64,'+png.toString('base64'))
    assert.ok(turquoise>20,'Gemme assenti a '+viewport.width+' px')
  }
})

test('WebKit mobile, il link alla compagnia resta sotto il menu e il gesto laterale sfoglia i ritratti', { skip }, async t => {
  const page = await mobilePage(t,'#personaggi')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => {
    const top = document.querySelector('#personaggi').getBoundingClientRect().top
    return Math.abs(top-parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop))<2
  })
  const painting = page.locator('#personaggi .cast-art')
  const character = page.locator('#personaggi .cast-name')
  const before = await character.textContent()
  const box = await painting.boundingBox()
  async function swipe(x,y) {
    await page.mouse.move(box.x+box.width*.76,box.y+94)
    await page.mouse.down()
    await page.mouse.move(box.x+box.width*x,box.y+y,{steps:5})
    await page.mouse.up()
  }
  await swipe(.7,220)
  assert.equal(await character.textContent(),before)
  await swipe(.24,94)
  assert.notEqual(await character.textContent(),before)
  assert.equal(await page.locator('#special .cast-name').textContent(),'Orim')
})

test('WebKit mobile, l’indice dei Personaggi resta nello schermo e cambia avventura con un tocco', { skip }, async t => {
  const page = await mobilePage(t,'#personaggi')
  await page.evaluate(() => document.fonts.ready)
  const section = page.locator('#personaggi')
  const select = section.locator('.cast-select')
  const menu = page.locator('#cast-adventures[role=listbox]')
  for (const [width,height,index] of [[390,844,1],[320,568,3],[844,390,parties.length-1]]) {
    await page.setViewportSize({width,height})
    await section.evaluate(el => el.scrollIntoView({behavior:'instant'}))
    await select.tap()
    await menu.waitFor()
    await page.waitForFunction(() => {
      const box = document.querySelector('#cast-adventures').getBoundingClientRect()
      return box.width>0 && box.height>0 && box.left>=-1 && box.top>=-1 &&
        box.right<=innerWidth+1 && box.bottom<=innerHeight+1
    })
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),width)
    await menu.locator('[role=option]').nth(index).tap()
    await menu.waitFor({state:'hidden'})
    assert.equal(await select.getAttribute('aria-expanded'),'false')
    assert.equal(await select.getAttribute('data-index'),String(index))
    assert.equal(await section.locator('.cast-name').textContent(),cast[parties[index].members[0]][0])
  }
})

test('WebKit mobile, il link Special apre lo slider e le frecce cambiano il primo piano', { skip }, async t => {
  const page = await mobilePage(t,'#special')
  await page.evaluate(() => document.fonts.ready)
  await page.waitForFunction(() => {
    const top = document.querySelector('#special').getBoundingClientRect().top
    return Math.abs(top-parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop))<2
  })
  const slider = page.locator('#special')
  const character = page.locator('#personaggi .cast-name')
  const before = await character.textContent()
  assert.equal(await slider.locator('.cast-choice').count(),3)
  for (const [direction,id,name] of [[null,'orim','Orim'],['prev','gatto','Il Gatto'],['next','orim','Orim'],['next','cuorescuro','Cuorescuro']]) {
    if (direction) await slider.locator('.cast-'+direction).tap()
    await page.waitForFunction(({id,name}) => {
      const section = document.querySelector('#special')
      const active = section.querySelector('.cast-choice[aria-pressed=true]')
      const layer = section.querySelector('.cast-layer')
      const image = layer?.querySelector('img')
      return active?.getAttribute('aria-label')?.includes(name) &&
        section.querySelector('.cast-name').textContent.includes(name) &&
        layer?.dataset.id===id && layer.classList.contains('ready') &&
        image?.complete && image.naturalWidth>=1000 && active.querySelector('img').naturalWidth===240
    },{id,name})
    assert.equal(await character.textContent(),before)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth),portrait.width)
  }
  assert.equal(await page.evaluate(() => location.hash),'#special')
})

test('WebKit mobile, i sei mondi restano allineati dopo salti rapidi e rotazione', { skip }, async t => {
  const page = await mobilePage(t,'#strumenti')
  assert.equal(await page.locator('.fps-meter').count(),0)
  await page.evaluate(() => document.fonts.ready)
  const aligned = width => page.waitForFunction(w => {
    const rail = document.querySelector('.world-rail')
    const offset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
    return rail.clientWidth === w && Math.abs(rail.getBoundingClientRect().top-offset)<2
  },width)
  await aligned(portrait.width)
  await page.locator('.hero-stage.distant').waitFor({state:'attached'})
  await page.evaluate(() => {
    for (const id of ['hunter','vampire','werewolf','dishonored']) {
      document.querySelector('#game-'+id).click()
    }
  })
  await page.setViewportSize({width:667,height:375})
  await aligned(667)
  await page.locator('.world-scene.leaving').first().waitFor({state:'detached'})
  await page.waitForFunction(() => {
    const rail = document.querySelector('.world-rail')
    const canvas = rail.querySelector('.scene-dishonored .weather')
    return canvas && canvas.clientHeight === rail.clientHeight && rail.scrollLeft === 2*rail.clientWidth
  })
  assert.equal(await page.locator('.weather').count(),1)
  await page.setViewportSize(portrait)
  await aligned(portrait.width)
  await page.locator('.masthead .brand').tap()
  await page.waitForFunction(() => !scrollY && getComputedStyle(document.querySelector('.landscape')).visibility === 'visible')
})

test('WebKit mobile, la scena si ferma prima dei comandi e riparte col ritratto visibile', { skip }, async t => {
  const page = await mobilePage(t,'?fps=1#strumenti')
  const meter = page.locator('.fps-meter')
  await page.waitForFunction(() => /^[1-9]\d* FPS$/.test(document.querySelector('.fps-meter')?.textContent))
  assert.match(await meter.getAttribute('data-detail'),/^(Alta|Media|Leggera)$/)
  await meter.tap()
  await meter.waitFor({state:'detached'})
  const painting = page.locator('.world-rail .scene-dnd.shaded .weather')
  await painting.waitFor()
  await painting.evaluate(c => {
    const ctx = c.getContext('2d')
    const draw = ctx.drawImage
    window.landscapes = 0
    ctx.drawImage = function (source,...args) {
      // The adaptive renderer can reuse the previous opaque frame when
      // the camera has moved by less than a fraction of a pixel.
      if (source instanceof HTMLImageElement ||
          (source instanceof HTMLCanvasElement && source.width===c.width && source.height===c.height)) {
        window.landscapes++
      }
      return draw.call(this,source,...args)
    }
  })
  await page.waitForFunction(() => window.landscapes>=3)
  await painting.evaluate(c => scrollBy({top:c.getBoundingClientRect().bottom+12,behavior:'instant'}))
  await page.waitForFunction(() => document.querySelector('.weather').getBoundingClientRect().bottom<0)
  assert.ok((await page.locator('.world-rail').boundingBox()).y > -700)
  const frames = () => page.evaluate(async () => {
    for (let i=0;i<5;i++) await new Promise(requestAnimationFrame)
    return window.landscapes
  })
  const stopped = await frames()
  assert.equal(await frames(),stopped)
  await page.locator('#strumenti').evaluate(s => s.scrollIntoView({behavior:'instant'}))
  await page.waitForFunction(n => window.landscapes>n,stopped)
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.locator('.world-scene.shaded').waitFor({state:'detached'})
  await page.emulateMedia({reducedMotion:'no-preference'})
  await painting.waitFor()
})
