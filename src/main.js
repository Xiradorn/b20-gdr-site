import { tales } from './tales.js'
import { mountGallery } from './gallery.js'
import { mountWorlds } from './worlds.js'
import { makeRavens } from './ravens.js'
import { atmosphere } from './atmosphere.js'
import { makeDial, makeHalo } from './dial.js'
import { mountMotion } from './motion.js'
import { mountTavern } from './tavern.js'

const find = selector => document.querySelector(selector)
const motion = matchMedia('(prefers-reduced-motion: reduce)')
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
mountWorlds(motion, chooseWorld)
mountGallery(motion)
const moveMarker = mountMotion(motion, nav)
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

let tale = tales.dnd
const roll = find('.roll')
const result = find('.outcome')
function chooseWorld(game) {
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

// Load Three only when approaching the last chapter, or on an immediate roll.
let mount
const loadDie = () => mount ??= import('./die.js')
  .then(module => module.mountDie(find('#die'), showResult))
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
const halo = makeHalo(stage)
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
  if (pending) update()
  frame = 0
  if (motion.matches || !visible || document.hidden || dialog.open || library.open) return
  const dt = last ? Math.min(100, now-last) : 0
  last = now
  age += dt / 1000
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

function update() {
  pending = false
  const h = innerHeight
  const rects = chapters.map(section => section.getBoundingClientRect())
  const stageHeight = stage.clientHeight
  const current = Math.max(0, rects.findLastIndex(r => r.top < h*.48))
  const progress = clamp(scrollY / Math.max(1, document.documentElement.scrollHeight-h))
  const relicTop = relic.getBoundingClientRect().top
  header.classList.toggle('scrolled', scrollY > 50)
  header.style.setProperty('--read',progress)
  if (active !== current) {
    nav[active]?.removeAttribute('aria-current')
    active = current
    nav[current].setAttribute('aria-current','location')
    moveMarker(nav[current])
  }
  visible = rects[1].top > 0
  stage.parentElement.classList.toggle('in-view',visible)
  const reduce = motion.matches
  // The hero stays pinned while the real next chapter moves through
  // the aperture. Its outer section still participates in native scrolling.
  const view = Math.min(stageHeight, h)
  const remaining = Math.max(0, rects[1].top)
  travel = reduce ? 0 : clamp(1 - remaining/view)
  const reveal = smooth((travel-.29)/.68)
  const fade = smooth(travel*2.35)
  lead.style.opacity = 1-fade
  lead.style.pointerEvents = fade > .8 ? 'none' : ''
  lead.style.transform = 'translate3d(0,' + (-92*travel) + 'px,0) scale(' + (1-.08*travel) + ')'
  foot.style.opacity = 1-smooth(travel*4.8)
  foot.style.pointerEvents = travel > .16 ? 'none' : ''
  landscape.style.opacity = 1-smooth(travel*1.6)*.68
  embers.hidden = reduce
  if (reduce) {
    landscape.style.transform = ''
    fly(0, 1)
  }
  if (visible && !reduce && draw === undefined) {
    try { draw = atmosphere(embers) } catch { draw = null }
  }
  const radius = Math.hypot(innerWidth,view)*.51*reveal
  const gap = Math.min(innerWidth,view)*.28
  const size = 2.45*radius + gap*(1.9-.85*reveal)
  dial.style.opacity = smooth(travel*5-.26)*.96
  dial.style.top = (stageHeight-view/2)+'px'
  const baseSize = Math.min(1150,stageHeight*1.35)
  dial.style.width = baseSize+'px'
  dial.style.transform = 'translate(-50%,-50%) scale(' + (size/baseSize*(.15+smooth(travel*3.4)*.85)) + ') rotate(' + (travel*158) + 'deg)'
  dial.style.visibility = travel > 0 && travel < 1 ? 'visible' : 'hidden'
  dial.style.setProperty('--gears', (-travel*310)+'deg')
  halo.update(innerWidth,stageHeight,view,radius,travel)
  const inPortal = !reduce && remaining > 0
  tavernScene.style.transform = inPortal ? 'translate3d(0,' + (-remaining) + 'px,0)' : ''
  tavernScene.style.clipPath = inPortal ? 'circle(' + radius + 'px at 50% ' + view/2 + 'px)' : ''
  const zoom = 1.21-.16*reveal
  const drift = Math.max(-4,Math.min(4,-rects[1].top/h*7))
  tavern.style.transform = reduce ? '' : 'scale(' + zoom + ') translateY(' + drift + '%)'
  panTavern(inPortal ? radius : 0,view,zoom,drift)
  tavernCopy.style.opacity = reduce ? 1 : smooth((travel-.54)/.25)
  tavernCopy.classList.toggle('entered',reduce || travel > .55)
  const enter = reduce ? 1 : smooth((1.05-relicTop/h)/.44)
  relic.style.opacity = .12+.88*enter
  relic.style.translate = enter < 1 ? '0 '+42*(1-enter)+'px' : ''
  relic.classList.toggle('onstage',rects.at(-1).top < h)
  relic.style.setProperty('--angle', (reduce ? 0 : rects.at(-1).top/h*78)+'deg')
  resume()
}

let pending = false
function requestUpdate() {
  if (pending) return
  pending = true
  if (!frame) requestAnimationFrame(() => { if (pending) update() })
}
addEventListener('scroll', requestUpdate, { passive: true })
addEventListener('resize', requestUpdate)
motion.addEventListener('change', requestUpdate)
new ResizeObserver(requestUpdate).observe(document.body)
document.fonts.ready.then(requestUpdate)
update()
