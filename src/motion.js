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
  const interactive = document.querySelectorAll('.button, .play-link, .turns button, .cover, .worlds button')
  for (const node of interactive) {
    const card = node.matches('.cover, .worlds button')
    function reset() {
      for (const key of keys) node.style.removeProperty(key)
    }
    node.addEventListener('pointermove', e => {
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
    node.addEventListener('pointerleave',reset)
    node.addEventListener('pointercancel',reset)
    node.addEventListener('blur',reset)
  }
  motion.addEventListener('change', () => {
    if (motion.matches) for (const node of interactive) {
      for (const key of keys) node.style.removeProperty(key)
    }
  })
}

export function mountMotion(motion, links) {
  document.querySelectorAll('h1,h2').forEach(prepareTitle)
  surfaces(motion)
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting, boundingClientRect} of entries) {
      // Reset only below the fold. Scrolling up never hides readable text.
      if (isIntersecting || boundingClientRect.top > 0) {
        target.classList.toggle('entered', isIntersecting)
      }
    }
  })
  for (const node of document.querySelectorAll('.tools .chapter-copy, .archive-heading, .fate .chapter-copy, footer')) {
    observer.observe(node)
  }
  return navigation(links)
}
