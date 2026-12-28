import { mountBrand } from './brand.js'

// Keep the original headings, emphasis, inter-word spaces and accessible
// names. Only the ink inside each mask moves, so line breaks stay stable.
function prepareTitle(title) {
  const parts = document.createTreeWalker(title, NodeFilter.SHOW_TEXT)
  const nodes = []
  while (parts.nextNode()) nodes.push(parts.currentNode)
  title.setAttribute('aria-label', title.textContent.trim())
  let index = 0
  for (const text of nodes) {
    const words = text.data.split(/(\s+)/).map(token => {
      if (!token.trim()) return token
      const mask = document.createElement('span')
      const ink = document.createElement('span')
      mask.className = 'word'
      ink.className = 'ink'
      ink.textContent = token
      ink.style.setProperty('--order',index++)
      mask.append(ink)
      return mask
    })
    text.replaceWith(...words)
  }
  title.classList.add('lettered')
}

function navigation(links) {
  const bar = links[0].parentNode
  const desktop = matchMedia('(min-width:961px)')
  let current = links[0], hover
  function move() {
    if (!desktop.matches) return
    const link = hover ?? current
    bar.style.setProperty('--marker',link.offsetLeft + link.offsetWidth/2 + 'px')
  }
  for (const link of links) {
    link.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse') { hover = link; move() }
    })
  }
  bar.addEventListener('pointerleave', () => { hover = null; move() })
  const observer = new ResizeObserver(move)
  for (const link of links) observer.observe(link)
  observer.observe(bar)
  desktop.addEventListener('change',move)
  bar.classList.add('guided')
  move()
  return link => {
    current = link
    move()
  }
}

// Response is proportional to the distance from the centre. A CSS spring
// returns the surface to rest as soon as the pointer leaves.
function surfaces(motion) {
  const keys = ['--x','--y','--light-x','--light-y','--pull-x','--pull-y']
  const targets = '.button, .play-link, .turns button, .cover, .worlds button'
  let current
  function reset() {
    if (!current) return
    for (const key of keys) current.style.removeProperty(key)
    current = null
  }
  document.addEventListener('pointermove', e => {
    const node = e.target.closest(targets)
    if (current !== node) reset()
    if (!node) return
    current = node
    const card = node.matches('.cover, .worlds button')
    if (motion.matches || e.pointerType !== 'mouse') return
    const rect = node.getBoundingClientRect()
    const x = (e.clientX-rect.left)/rect.width
    const y = (e.clientY-rect.top)/rect.height
    if (card) {
      node.style.setProperty('--x',(0.5-y)*10+'deg')
      node.style.setProperty('--y',(x-0.5)*14+'deg')
      node.style.setProperty('--light-x',x*100+'%')
      node.style.setProperty('--light-y',y*100+'%')
    } else {
      node.style.setProperty('--pull-x',(x-.5)*9+'px')
      node.style.setProperty('--pull-y',(y-.5)*6+'px')
    }
  })
  document.addEventListener('pointerout', e => {
    if (current && !current.contains(e.relatedTarget)) reset()
  })
  document.addEventListener('pointercancel', reset)
  motion.addEventListener('change', reset)
}

export function mountMotion(motion, links) {
  document.querySelectorAll('h1,h2:not(.world-caption h2)').forEach(prepareTitle)
  surfaces(motion)
  mountBrand(motion)
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue
      entry.target.classList.add('entered')
      observer.unobserve(entry.target)
    }
  }, { rootMargin: '55px 0px' })
  for (const node of document.querySelectorAll('.tools .chapter-copy, .archive-heading, .fate .chapter-copy, footer')) {
    observer.observe(node)
  }
  return navigation(links)
}
