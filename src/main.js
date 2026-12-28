import { mountVoyage } from './voyage.js'
import { tales } from './tales.js'
import { mountGallery } from './gallery.js'
import { mountWorlds } from './worlds.js'
import { makeRavens } from './ravens.js'
import { atmosphere } from './atmosphere.js'
import { makeDial, makeHalo } from './dial.js'
import { mountMotion } from './motion.js'
import { mountTavern } from './tavern.js'

const find = selector => document.querySelector(selector)
// Deliver one consistent preference to all painters for the entire frame.
const preference = matchMedia('(prefers-reduced-motion: reduce)')
const motion = new EventTarget()
motion.matches = preference.matches
preference.addEventListener('change', event => {
  motion.matches = event.matches
  motion.dispatchEvent(new Event('change'))
})
const header = find('.masthead')
const toggle = find('.menu')
const nav = [...document.querySelectorAll('nav a')]
const chapters = nav.map(a => find(a.hash))
const fate = find('#destino')
const tavernScene = find('.tavern')
const tavernCopy = find('.tavern .chapter-copy')

function showMenu(open) {
  header.classList.toggle('open', open)
  toggle.setAttribute('aria-expanded', open)
  toggle.setAttribute('aria-label', open ? 'Chiudi il menu' : 'Apri il menu')
}

toggle.addEventListener('click', event => {
  showMenu(!header.classList.contains('open'))
  if (!event.detail && header.classList.contains('open')) nav[0].focus({ preventScroll: true })
})
document.addEventListener('click', e => {
  if (!toggle.contains(e.target) && header.classList.contains('open')) showMenu(false)
})
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && header.classList.contains('open')) {
    showMenu(false)
    toggle.focus()
  }
})
header.addEventListener('focusout', e => {
  if (e.relatedTarget && !header.contains(e.relatedTarget)) showMenu(false)
})
matchMedia('(max-width: 960px)').addEventListener('change', () => showMenu(false))

// No third-party player or tracking request is made before a visitor picks a film.
const dialog = find('#cinema')
const screen = find('.screen')
const library = find('#library')
document.addEventListener('click', e => {
  const link = e.target.closest('a[data-video]')
  if (!link || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dialog.showModal || location.protocol === 'file:') return
  e.preventDefault()
  const { video, title, type } = link.dataset
  find('#film-title').textContent = title
  find('#cinema .eyebrow').textContent = type
  find('#cinema a').href = link.href
  const frame = document.createElement('iframe')
  frame.title = title
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.src = 'https://www.youtube-nocookie.com/embed/' + video + '?autoplay=1&rel=0'
  screen.replaceChildren(frame)
  dialog.showModal()
})
for (const modal of [dialog,library]) {
  modal.querySelector('.close').addEventListener('click', () => modal.close())
  modal.addEventListener('click', event => {
    if (event.target !== modal) return
    const { left, right, top, bottom } = modal.getBoundingClientRect()
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) modal.close()
  })
}
dialog.addEventListener('close', () => screen.replaceChildren())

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
mountGallery(motion)
const moveMarker = mountMotion(motion, nav)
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
const fly = makeRavens(landscape)
const embers = find('#embers')
const foot = find('.footline')
const tavern = find('.inn-frame')
const panTavern = mountTavern(tavern, motion)
const relic = find('.relic')
const dial = makeDial()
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
if ('requestIdleCallback' in window) requestIdleCallback(prepareRings, {timeout: 1400})
else setTimeout(prepareRings,500)
motion.addEventListener('change',prepareRings)
function portalMode() {
  find('.opening').classList.toggle('portal',!motion.matches)
}
portalMode()
motion.addEventListener('change', portalMode)
tavernScene.addEventListener('focusin', e => {
  if (e.target.matches(':focus-visible') && chapters[1].getBoundingClientRect().top > 0) {
    chapters[1].scrollIntoView({behavior: 'instant'})
  }
})
stage.addEventListener('focusin', e => {
  if (e.target.matches(':focus-visible') && travel > .2) scrollTo({top: 0, behavior:'instant'})
})

let active = -1, travel = 0, visible = false, draw, frame = 0
let target = 0, follow = 0, view = 0, stageHeight = 0, screenWidth = 0, offset = 0
let dirty = true, realign = true
let x = 0, y = 0, aimX = 0, aimY = 0, last = 0, age = 0
let nextBreath = 1.65, nearDragon = false
const bounds = new Float32Array(4)
function approach(e) {
  if (!visible || motion.matches || travel > .12) return
  const scene = landscape.getBoundingClientRect()
  const u = (e.clientX-scene.left)/scene.width
  const v = (e.clientY-scene.top)/scene.height
  const near = Math.hypot((u-.72)/.098, (v-.364)/.16) < 1
  if (near && !nearDragon && age > .7 && nextBreath > age) nextBreath = age
  nearDragon = near
}
stage.addEventListener('pointermove',approach,{ passive: true })
stage.addEventListener('pointerdown',approach,{ passive: true })
stage.addEventListener('pointerleave',() => {
  nearDragon = false
  aimX = aimY = 0
})

function animate(now) {
  // Read the latest scroll position before painting the rim and the camera.
  // Both layers must use the same radius even during a fast touch gesture.
  if (pending) measure()
  frame = 0
  if (motion.matches || !visible || document.hidden || dialog.open || library.open) return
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
  const ease = 1 - Math.exp(-dt/240)
  x += (aimX-x)*ease
  y += (aimY-y)*ease
  if (age > nextBreath+5) nextBreath = age+5
  const pulse = travel > .3 ? 0 : Math.max(0,age-nextBreath)
  if (pulse && draw) {
    const scene = landscape.getBoundingClientRect()
    const viewport = stage.getBoundingClientRect()
    bounds[0] = (scene.left-viewport.left)/viewport.width
    bounds[1] = (scene.top-viewport.top)/viewport.height
    bounds[2] = scene.width/viewport.width
    bounds[3] = scene.height/viewport.height
  }
  const push = .112*Math.max(0,1-age/2.6)**3
  const zoom = 1+push+travel*.32
  landscape.style.transform = 'translate3d('+x*14+'px,'+y*9+'px,0) scale('+zoom+')'
  draw?.(age, travel, x, -y, pulse, bounds)
  if (rings && !housing.hidden) rings.draw(age,x,y)
  halo.draw(age)
  fly(age, travel)
  frame = requestAnimationFrame(animate)
}
function resume() {
  if (!frame && visible && !motion.matches) frame = requestAnimationFrame(animate)
}
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' || !visible) return
  aimX = .5 - e.clientX/innerWidth
  aimY = .5 - e.clientY/innerHeight
}, { passive: true })
document.addEventListener('visibilitychange', resume)
dialog.addEventListener('close', resume)
library.addEventListener('close', resume)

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
    realign = true
    stageHeight = height
    screenWidth = width
    stage.closest('.opening').style.setProperty('--stage-height',height+'px')
  }
  view = Math.min(stageHeight,h)
  offset = rects[1].top
  target = reduce ? 0 : clamp(1-offset/view)
  if (realign || reduce || offset < -view*.2 || offset > view+1) {
    travel = follow = target
    realign = false
  }
  visible = !reduce && (offset > 0 || travel < 1)
  stage.parentElement.classList.toggle('in-view',visible)
  embers.hidden = reduce
  if (reduce) {
    landscape.style.transform = ''
    fly(0,1)
  }
  if (visible && draw === undefined) {
    try { draw = atmosphere(embers) } catch { draw = null }
  }
  dirty = true
  if (!visible || !frame) paintPortal()
  resume()
}

function paintPortal() {
  voyage.portal(travel)
  dirty = false
  const reduce = motion.matches
  const reveal = smooth((travel-.25)/.66)
  const fade = smooth(travel*2.35)
  lead.style.opacity = 1-fade
  lead.style.pointerEvents = fade > .8 ? 'none' : ''
  lead.style.transform = 'translate3d(0,' + (-92*travel) + 'px,0) scale(' + (1-.08*travel) + ')'
  foot.style.opacity = 1-smooth(travel*4.8)
  foot.style.pointerEvents = travel > .16 ? 'none' : ''
  landscape.style.opacity = 1-smooth(travel*1.6)*.68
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
  dial.style.setProperty('--gears', (-travel*310)+'deg')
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
  panTavern(inPortal ? radius : 0,view,zoom,drift)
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
