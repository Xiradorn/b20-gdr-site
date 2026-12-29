import { mountCinema } from './cinema.js'
import { mountTavernRoom } from './common-room.js'
import { mountVoyage } from './voyage.js'
import { tales } from './tales.js'
import { mountGallery } from './gallery.js'
import { mountCast } from './cast.js'
import { mountWorlds } from './worlds.js'
import { makeWard } from './ward.js'
import { makeRavens } from './ravens.js'
import { atmosphere } from './atmosphere.js'
import { frameBudget } from './frame-budget.js'
import { makeDial, makeHalo } from './dial.js'
import { mountBrand } from './brand.js'
import { playIntro } from './intro.js'
import { mountMotion } from './motion.js'
import { mountTavern } from './tavern.js'

const find = selector => document.querySelector(selector)
// The OS preference always wins. The manual choice lasts only for this page.
const preference = matchMedia('(prefers-reduced-motion: reduce)')
const motionToggle = find('.motion-toggle')
const motion = new EventTarget()
let reducedByUser = false
function syncMotion() {
  const reduced = preference.matches || reducedByUser
  motionToggle.hidden = preference.matches
  motionToggle.setAttribute('aria-pressed', String(reduced))
  document.documentElement.classList.toggle('reduce-motion', reduced)
  if (motion.matches === reduced) return
  motion.matches = reduced
  motion.dispatchEvent(new Event('change'))
}
preference.addEventListener('change', syncMotion)
motionToggle.addEventListener('click', () => {
  reducedByUser = !reducedByUser
  syncMotion()
})
syncMotion()
const header = find('.masthead')
const toggle = find('.menu')
const navigation = find('#navigation')
const nav = [...navigation.querySelectorAll('a')]
const chapters = nav.map(a => find(a.hash))
const fate = find('#destino')
const tavernScene = find('.tavern')
const tavernCopy = find('.tavern .chapter-copy')

// Native fragment navigation now transfers focus past the fixed masthead.
for (const target of document.querySelectorAll('main section[id], #giochi, #grimorio, #film')) {
  target.tabIndex = -1
}

function showMenu(open) {
  header.classList.toggle('open', open)
  toggle.setAttribute('aria-expanded', open)
  toggle.setAttribute('aria-label', open ? 'Chiudi il menu' : 'Apri il menu')
}

toggle.addEventListener('click', () => {
  showMenu(!header.classList.contains('open'))
  if (header.classList.contains('open')) {
    navigation.scrollTop = 0
    nav[0].focus({ preventScroll: true })
  }
})
navigation.addEventListener('keydown', event => {
  if (!header.classList.contains('open') || event.altKey || event.ctrlKey || event.metaKey) return
  const index = nav.indexOf(event.target)
  const keys = { ArrowUp: index - 1, ArrowDown: index + 1, Home: 0, End: nav.length - 1 }
  if (!Object.hasOwn(keys, event.key)) return
  event.preventDefault()
  nav[(keys[event.key] + nav.length) % nav.length].focus()
})
document.addEventListener('click', e => {
  if (!toggle.contains(e.target) && header.classList.contains('open')) showMenu(false)
})
let tabbing = false
document.addEventListener('keydown', e => {
  tabbing = e.key === 'Tab'
  if (e.key === 'Escape' && header.classList.contains('open')) {
    showMenu(false)
    toggle.focus()
  }
})
document.addEventListener('keyup', () => { tabbing = false })
header.addEventListener('focusout', e => {
  if (e.relatedTarget && !header.contains(e.relatedTarget)) showMenu(false)
})
matchMedia('(max-width: 960px)').addEventListener('change', event => {
  showMenu(false)
  if (event.matches && navigation.contains(document.activeElement)) toggle.focus({preventScroll:true})
  if (!event.matches && document.activeElement === toggle) (navigation.querySelector('[aria-current]') ?? nav[0]).focus({preventScroll:true})
})

const dialog = find('#cinema')
const library = find('#library')
mountCinema(dialog)
for (const modal of [dialog,library]) {
  modal.querySelector('.close').addEventListener('click', () => modal.close())
  modal.addEventListener('click', event => {
    if (event.target !== modal) return
    const { left, right, top, bottom } = modal.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) modal.close()
  })
}
const openStory = mountGallery(motion)
mountTavernRoom(motion,openStory)
mountCast(openStory,motion)

const voyage = mountVoyage(motion)
let tale = tales.dnd
const roll = find('.roll')
const result = find('.outcome')
function chooseWorld(game) {
  voyage.world(game)
  fate.style.setProperty('--accent',game.color)
  find('.realm span').textContent = game.name
  if (tale === tales[game.id]) return
  tale = tales[game.id]
  const intro = document.createElement('p')
  intro.textContent = tale.opening
  result.replaceChildren(intro)
  roll.firstChild.textContent = 'Tira il dado '
  mount?.then(die => die.reset?.())
}

function showResult(number) {
  const title = document.createElement('strong')
  const description = document.createElement('p')
  title.textContent = number === 20 ? '20 naturale! ' : number === 1 ? '1 naturale! ' : 'Hai fatto ' + number + '. '
  const index = number === 1 ? 0 : number <= 7 ? 1 : number <= 13 ? 2 : number < 20 ? 3 : 4
  description.append(title, tale.endings[index])
  result.replaceChildren(description)
  roll.firstChild.textContent = 'Tira ancora '
  if (!motion.matches) {
    const ring = find('.orbit')
    ring.animate([
      { opacity: 1, scale: 1 }, { opacity: .8, scale: 1.09, filter: 'brightness(2)' },
      { opacity: 1, scale: 1 },
    ], { duration: 720, easing: 'ease-out' })
    description.animate([{ opacity: 0, transform: 'translateY(12px)' },{ opacity: 1, transform: 'none' }], { duration: 540, easing: 'ease-out' })
  }
}

let mount
mountWorlds(motion, chooseWorld)
const moveMarker = mountMotion(motion, nav)
let loading = true
playIntro().then(() => {
  loading = false
  mountBrand(motion)
  measure()
  scheduleRings()
  if (new URLSearchParams(location.search).get('fps')==='1') import('./fps.js')
})
// Build the die only when approaching the last chapter, or on an immediate roll.
const loadDie = () => mount ??= import('./die.js')
  .then(module => module.mountDie(find('#die'), showResult, motion))
  .catch(() => ({ roll: () => showResult(1 + Math.floor(Math.random() * 20)) }))
const observer = new IntersectionObserver(([entry]) => {
  if (entry.isIntersecting) {
    loadDie()
    observer.disconnect()
  }
}, { rootMargin: '600px' })
observer.observe(fate)
roll.addEventListener('click', async () => (await loadDie()).roll())

const clamp = t => Math.max(0, Math.min(1, t))
const smooth = t => clamp(t) ** 2 * (3 - 2 * clamp(t))
const stage = find('.hero-stage')
const lead = find('.lead')
const landscape = find('.landscape')
const foreground = find('.foreground')
const lantern = document.createElement('span')
lantern.className = 'lantern'
foreground.append(lantern)
const fly = makeRavens(foreground)
const cast = makeWard(foreground)
const embers = find('#embers')
const heroBudget = frameBudget()
let heroQuality
const foot = find('.footline')
const tavern = find('.inn-frame')
const panTavern = mountTavern(tavern, motion)
const relic = find('.relic')
const dial = makeDial()
const gears = dial.querySelector('.gears')
stage.append(dial)
const housing = document.createElement('canvas')
housing.className = 'armillary'
housing.setAttribute('aria-hidden','true')
housing.hidden = true
stage.append(housing)
const halo = makeHalo(stage)
let rings
function prepareRings() {
  if (motion.matches || rings || !window.WebGL2RenderingContext) return
  import('./armillary.js').then(module => {
    if (!motion.matches && !rings) {
      rings = module.createArmillary(housing)
      dirty = true
    }
  }).catch(() => { housing.hidden = true })
}
// Keep the engraved SVG as a complete fallback. Warm up the 3D layer outside
// the scroll callback so it never blocks the first wheel event.
function scheduleRings() {
  if ('requestIdleCallback' in window) requestIdleCallback(prepareRings, {timeout: 1400})
  else setTimeout(prepareRings,500)
}
motion.addEventListener('change',prepareRings)
const opening = find('.opening')
let keyboardNavigation = false
function portalMode() {
  opening.classList.toggle('portal',!motion.matches && !keyboardNavigation)
}
portalMode()
motion.addEventListener('change', portalMode)
// A pinned scene cannot scroll its buttons above a fixed banner. Use normal
// document flow while tabbing through the opening, preserving the artwork.
opening.addEventListener('focusin', event => {
  if (!tabbing || !event.target.matches('a:focus-visible,button:focus-visible')) return
  const obscured = stage.contains(event.target) ? travel > .15 : travel < .91
  const available = innerHeight - (document.getElementById('cookie-banner')?.offsetHeight || 0)
  if (!motion.matches && !keyboardNavigation && (obscured || stageHeight > available)) {
    keyboardNavigation = true
    portalMode()
    realign = true
    measure()
  }
  event.target.scrollIntoView({block:'nearest', behavior:'instant'})
})
opening.addEventListener('focusout', event => {
  if (!keyboardNavigation || opening.contains(event.relatedTarget)) return
  keyboardNavigation = false
  portalMode()
  realign = true
  requestUpdate()
})

let active = -1, travel = 0, visible = false, draw, frame = 0
let worldsAligned = false, navOffset = 0
let target = 0, follow = 0, view = 0, stageHeight = 0, screenWidth = 0, offset = 0
let dirty = true, realign = true
let x = 0, y = 0, aimX = 0, aimY = 0, last = 0, age = 0
let nextBreath = 1.54, nearDragon = false
const bounds = new Float32Array(4)
// Measure the unzoomed painting only when the responsive crop changes.
// Project into the same frame as the camera without layout reads in the draw loop.
let crop
function measureCrop() {
  const saved = landscape.style.transform
  landscape.style.transform = ''
  const rect = landscape.getBoundingClientRect()
  const viewport = stage.getBoundingClientRect()
  const style = getComputedStyle(landscape)
  const scale = parseFloat(style.scale) || 1
  const [ox,oy] = style.transformOrigin.split(' ').map(parseFloat)
  crop = {
    x:rect.left-viewport.left, y:rect.top-viewport.top,
    width:rect.width, height:rect.height, ox:ox*scale, oy:oy*scale, scale,
  }
  landscape.style.transform = saved
}

let lampX = 0, lampY = 0, lampU = 0, lampV = 0, lampUntil = 0
function approach(e) {
  if (e.type === 'pointermove' && e.pointerType === 'touch') return
  if (loading || !visible || motion.matches || travel > .12 || e.target.closest('a,button')) {
    lampUntil = 0
    return
  }
  const scene = landscape.getBoundingClientRect()
  const u = (e.clientX-scene.left)/scene.width
  const v = (e.clientY-scene.top)/scene.height
  lampU = u
  lampV = v
  if (lampUntil<=age) { lampX = u; lampY = v }
  lampUntil = age + (e.pointerType==='mouse' ? 1.8 : 1.1)
  const near = Math.hypot((u-.72)/.098, (v-.364)/.16) < 1 || Math.hypot((u-.77)/.055,(v-.74)/.1) < 1
  if (near && (!nearDragon || e.type === 'pointerdown') && age > .7 && nextBreath > age) nextBreath = age
  nearDragon = near
}
stage.addEventListener('pointermove',approach,{ passive: true })
stage.addEventListener('pointerdown',approach,{ passive: true })
stage.addEventListener('pointerleave',() => {
  nearDragon = false
  aimX = aimY = 0
})
stage.addEventListener('pointercancel',() => { lampUntil = 0 })

function animate(now) {
  // Read the latest scroll position before painting the rim and the camera.
  // Both layers must use the same radius even during a fast touch gesture.
  if (pending) measure()
  frame = 0
  if (motion.matches || !visible || document.hidden || dialog.open || library.open || document.getElementById('cookie-settings')?.open) {
    heroBudget.reset()
    return
  }
  const dt = last ? Math.min(64, now-last) : 16
  last = now
  age += dt / 1000
  // Two cascaded low-pass filters give wheel steps a gentle onset and no
  // overshoot. They affect only the effects, never scrollY, links or gestures.
  if (travel !== target || follow !== target) {
    const weight = 1-Math.exp(-Math.min(dt,40)/62)
    follow += (target-follow)*weight
    travel += (follow-travel)*weight
    if (Math.abs(target-travel)+Math.abs(target-follow) < .00018) travel = follow = target
    dirty = true
  }
  if (dirty) paintPortal()
  if (target === 1 && travel === 1) {
    stage.parentElement.classList.remove('in-view')
    visible = false
    return
  }
  // Once the aperture covers the viewport, only the scroll easing is needed.
  if (travel >= .91) {
    heroBudget.reset()
    if (travel !== target || follow !== target) frame = requestAnimationFrame(animate)
    return
  }
  const load = heroBudget.sample(now)
  if (load!==heroQuality) {
    heroQuality = load
    stage.dataset.quality = String(load)
  }
  const ease = 1 - Math.exp(-dt/240)
  x += (aimX-x)*ease
  y += (aimY-y)*ease
  const warm = age<lampUntil && travel<.12
  lantern.classList.toggle('warm',warm)
  if (warm) {
    const response = 1-Math.exp(-dt/125)
    lampX += (lampU-lampX)*response
    lampY += (lampV-lampY)*response
    lantern.style.transform = 'translate3d('+lampX*crop.width/crop.scale+'px,'+lampY*crop.height/crop.scale+'px,0)'
  }
  if (age > nextBreath+5) nextBreath = age+6.5
  const pulse = travel > .3 ? 0 : Math.max(0,age-nextBreath)
  const entrance = 1-smooth(age/3.6)
  const drift = (1-entrance)*(1-smooth(travel*3))
  const zoom = 1+.14*entrance+.014*(1+Math.sin(age*.69))*drift+travel*.32
  const pan = x*20 + 6*drift*Math.sin(age*.55)
  const lift = y*10 + 3*drift*Math.sin(age*.87)
  if (draw) {
    bounds[0] = (crop.x+(1-zoom)*crop.ox+pan*crop.scale)/screenWidth
    bounds[1] = (crop.y+(1-zoom)*crop.oy+lift*crop.scale)/stageHeight
    bounds[2] = crop.width*zoom/screenWidth
    bounds[3] = crop.height*zoom/stageHeight
  }
  foreground.style.transform = landscape.style.transform = 'translate3d('+pan+'px,'+lift+'px,0) scale('+zoom+')'
  stage.classList.toggle('casting',pulse>0 && pulse<4.4)
  const lit = draw?.(age,travel,x,-y,pulse,bounds,screenWidth,stageHeight,load) ?? false
  stage.classList.toggle('lit',lit)
  cast(pulse,travel,x,!lit,load)
  if (rings && !housing.hidden) rings.draw(age,x,y)
  halo.draw(age)
  fly(age, travel)
  frame = requestAnimationFrame(animate)
}
function resume() {
  if (!loading && !frame && visible && !motion.matches) frame = requestAnimationFrame(animate)
}
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !visible) return
  aimX = .5 - e.clientX/innerWidth
  aimY = .5 - e.clientY/innerHeight
}, { passive: true })
document.addEventListener('visibilitychange', resume)
document.addEventListener('close', resume, true)

function measure() {
  pending = false
  const h = innerHeight
  const rects = chapters.map(section => section.getBoundingClientRect())
  const height = stage.clientHeight
  const width = stage.clientWidth
  const current = Math.max(0, rects.findLastIndex(r => r.top < h*.48))
  const progress = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight-h))
  // Measure from the static chapter box. A transformed bounding box would
  // feed the previous animation frame back into the next one.
  const relicTop = rects.at(-1).top + relic.offsetTop
  const reduce = motion.matches
  // The text and artwork approach from opposite sides, then stay still
  // while the visitor uses the chapter's controls.
  for (const i of [2,3]) {
    const distance = reduce ? 0 : smooth((rects[i].top/h - .23)/.65)
    chapters[i].style.setProperty('--arrival', distance.toFixed(3))
  }
  const enter = reduce ? 1 : smooth((1.06-relicTop/h)/.55)
  relic.style.opacity = .24+.76*enter
  relic.classList.toggle('onstage',rects.at(-1).top < h)
  relic.style.setProperty('--angle', (reduce ? 0 : Math.min(1,rects.at(-1).top/h)*52)+'deg')
  header.classList.toggle('scrolled', scrollY > 50)
  header.style.setProperty('--read',progress)
  if (active !== current) {
    nav[active]?.removeAttribute('aria-current')
    active = current
    nav[current].setAttribute('aria-current','location')
    moveMarker(nav[current])
  }
  if (stageHeight !== height || screenWidth !== width) {
    heroBudget.reset()
    realign = true
    navOffset = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop)
    // Rotation reflows the tavern above the panorama. Keep a docked scene
    // under the menu without pulling readers back from a partial scroll.
    // A return to the top and a rotation can arrive in the same frame.
    // In that case the last measured alignment is already stale.
    if (worldsAligned && screenWidth !== width && scrollY>0) chapters[2].scrollIntoView({behavior:'instant'})
    stageHeight = height
    screenWidth = width
    measureCrop()
    stage.closest('.opening').style.setProperty('--stage-height',height+'px')
  }
  worldsAligned = Math.abs(rects[2].top-navOffset) < 3
  view = Math.min(stageHeight,h)
  offset = rects[1].top
  // The portal has reached its final pose one viewport past the tavern.
  // Continue tracking navigation and chapter reveals above, but avoid
  // invalidating the sticky layers on every scroll through the archive.
  const distant = offset < -view
  if (distant && !realign && stage.classList.contains('distant')) return
  target = reduce || keyboardNavigation ? 0 : clamp(1-offset/view)
  if (realign || reduce || offset < -view*.2 || offset > view+1) {
    travel = follow = target
    realign = false
  }
  visible = !reduce && (offset > 0 || (!keyboardNavigation && travel < 1))
  stage.parentElement.classList.toggle('in-view',visible)
  // WebKit can keep compositing the two wide sticky surfaces behind later
  // chapters. Restore them a full viewport before returning to the portal.
  stage.classList.toggle('distant',distant)
  embers.hidden = reduce
  if (reduce) foreground.style.transform = landscape.style.transform = ''
  if (!visible) {
    lampUntil = 0
    lantern.classList.remove('warm')
    cast(0,1,0,false)
    stage.classList.remove('casting','lit')
    fly(0,1)
  }
  if (!loading && visible && draw === undefined) {
    try { draw = atmosphere(embers) } catch { draw = null }
  }
  dirty = true
  if (!visible || !frame) paintPortal()
  resume()
}

function paintPortal() {
  voyage.portal(travel)
  dirty = false
  const reduce = motion.matches || keyboardNavigation
  const reveal = smooth((travel-.25)/.66)
  const fade = smooth(travel*2.35)
  lead.style.opacity = 1-fade
  lead.style.pointerEvents = fade > .8 ? 'none' : ''
  lead.style.transform = 'translate3d(0,' + (-92*travel) + 'px,0) scale(' + (1-.08*travel) + ')'
  foot.style.opacity = 1-smooth(travel*4.8)
  foot.style.pointerEvents = travel > .16 ? 'none' : ''
  foreground.style.opacity = landscape.style.opacity = 1-smooth(travel*1.6)*.68
  const radius = Math.hypot(screenWidth,view)*.51*reveal
  const gap = Math.min(screenWidth,view)*.28
  const size = 2.45*radius + gap*(1.9-.85*reveal)
  const strength = smooth((travel-.075)/.22)*(1-smooth((travel-.69)/.22))
  dial.style.opacity = strength*(rings ? .61 : .86)
  dial.style.top = (stageHeight-view/2)+'px'
  const baseSize = Math.min(1150,stageHeight*1.35)
  dial.style.width = baseSize+'px'
  dial.style.transform = 'translate(-50%,-50%) scale(' + (size/baseSize*(.15+smooth(travel*3.4)*.85)) + ') rotate(' + (travel*158) + 'deg)'
  dial.style.visibility = strength > 0 ? 'visible' : 'hidden'
  gears.style.transform = 'rotate('+(-travel*310)+'deg)'
  housing.hidden = !rings || !strength
  if (!housing.hidden) {
    rings.pose(screenWidth,stageHeight,view,travel,size,strength)
  }
  halo.update(screenWidth,stageHeight,view,radius,travel)
  const inPortal = !reduce && reveal < 1
  tavernScene.style.clipPath = inPortal ? 'circle(' + radius + 'px at 50% ' + view/2 + 'px)' : ''
  const zoom = 1.18-.13*reveal
  const drift = offset > 0 ? (travel-1)*3 : Math.min(3,-offset/view*4)
  tavern.style.transform = reduce ? '' : 'scale(' + zoom + ') translateY(' + drift + '%)'
  panTavern(inPortal ? radius : 0,view,zoom,drift,!inPortal || radius>0)
  tavernCopy.style.opacity = reduce ? 1 : smooth((travel-.54)/.25)
  if (reduce || travel > .55) tavernCopy.classList.add('entered')
}

let pending = false
function requestUpdate() {
  if (pending) return
  pending = true
  if (!frame) requestAnimationFrame(() => { if (pending) measure() })
}
addEventListener('scroll', requestUpdate, { passive: true })
addEventListener('resize', requestUpdate)
motion.addEventListener('change', () => { realign = true; requestUpdate() })
new ResizeObserver(requestUpdate).observe(document.body)
document.fonts.ready.then(requestUpdate)
measure()

// WebKit can resolve the initial fragment against fallback font metrics.
// Leave scroll restoration and any manual navigation alone.
if (['#strumenti','#giochi','#personaggi','#special'].includes(location.hash) && performance.getEntriesByType('navigation')[0]?.type === 'navigate') {
  const anchor = location.hash
  const destination = ['#strumenti','#giochi'].includes(anchor) ? chapters[2] : find(anchor)
  const input = new AbortController()
  for (const type of ['pointerdown','wheel','keydown','touchstart']) {
    addEventListener(type,() => input.abort(),{ passive:true,signal:input.signal })
  }
  document.fonts.ready.then(() => requestAnimationFrame(() => {
    if (!input.signal.aborted && location.hash === anchor) destination.scrollIntoView({behavior:'instant'})
    input.abort()
  }))
}
