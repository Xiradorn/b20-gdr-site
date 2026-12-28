const games = [
  {
    id: 'dnd', name: 'Dungeons & Dragons', edition: '5.5e · Regole 2024',
    portrait: 'sheet-mondi crop-2',
    color: '#efd38e', tool: 'Point Buy', path: 'point-buy',
    text: 'Distribuisci 27 punti tra le caratteristiche, aggiungi i bonus del background ed esporta la scheda del tuo avventuriero in PDF.',
  },
  {
    id: 'vampire', name: 'Vampire', edition: 'The Masquerade · V5',
    portrait: 'sheet-notte crop-0',
    color: '#f5796f', tool: 'Mappa relazionale', path: 'mappa',
    text: 'Scegli Clan e Discipline, tira i dadi Fame e traccia i legami tra la tua Coterie, i suoi alleati e i suoi rivali.',
  },
  {
    id: 'dishonored', name: 'Dishonored', edition: 'Il gioco di ruolo · 2d20',
    portrait: 'sheet-mondi crop-0',
    color: '#94bde5', tool: 'Schermo del Master', path: 'master',
    text: 'Abbina abilità e stile, applica il Focus e gestisci Momentum e Caos mentre la missione si complica.',
  },
  {
    id: 'cyberpunk', name: 'Cyberpunk RED', edition: 'Interlock · d10',
    portrait: 'sheet-mondi crop-1',
    color: '#f58be1', tool: 'Schermo del Master', path: 'master',
    text: 'Prepara il cyberdeck prima di entrare nella Rete. Segui le azioni NET e conta i round che mancano all’arrivo dei rinforzi.',
  },
  {
    id: 'werewolf', name: 'Werewolf', edition: 'The Apocalypse · W5',
    portrait: 'sheet-notte crop-1',
    color: '#86d9ca', tool: 'Scheda del Branco', path: 'gruppo',
    text: 'Segui la Furia e le trasformazioni del tuo Garou. Nella scheda del Branco trovi il territorio e il Caern da proteggere.',
  },
  {
    id: 'hunter', name: 'Hunter', edition: 'The Reckoning · H5',
    portrait: 'sheet-notte crop-2',
    color: '#f1b067', tool: 'Scheda della Cellula', path: 'gruppo',
    text: 'Scegli il Credo del tuo cacciatore e tieni traccia di Disperazione e Pericolo per tutta la Cellula.',
  },
]

const base = 'https://b20gdr.xiradorn.it/'
const arrow = '<svg aria-hidden="true"><use href="#arrow"/></svg>'
const external = 'target="_blank" rel="noopener noreferrer"'

export function mountWorlds(motion, chooseWorld) {
  const tabs = document.querySelector('.worlds')
  const panel = document.querySelector('#game-tools')
  const section = document.querySelector('#strumenti')
  const atlas = document.querySelector('.atlas')
  let selected = -1
  const buttons = games.map((game, i) => {
    const button = document.createElement('button')
    button.id = 'game-' + game.id
    button.type = 'button'
    button.setAttribute('role','tab')
    button.setAttribute('aria-controls',panel.id)
    button.style.setProperty('--tone',game.color)
    button.style.setProperty('--position',i)
    button.innerHTML = `
      <span class="art-set ${game.portrait}" aria-hidden="true"></span>
      <span class="world-name">${game.name}</span>`
    button.addEventListener('click', () => activate(i))
    tabs.append(button)
    return button
  })

  function select(index) {
    if (selected === index) return
    const game = games[index]
    const path = base + game.id + '/'
    section.style.setProperty('--accent',game.color)
    buttons.forEach((button,i) => {
      button.setAttribute('aria-selected', i === index)
      button.tabIndex = i === index ? 0 : -1
    })
    panel.setAttribute('aria-labelledby', buttons[index].id)
    const dice = game.id === 'dnd' ? 'dadi/' : ''
    panel.innerHTML = `
      <div class="game-intro">
        <h3>${game.name} <span>${game.edition}</span></h3>
        <p>${game.text}</p>
        <a class="text-link ending-link" href="#destino">Scopri il tuo finale ${arrow}</a>
      </div>
      <div class="tool-links">
        <a href="${path}scheda/" ${external}>Scheda personaggio ${arrow}</a>
        <a href="${path}${game.path}/" ${external}>${game.tool} ${arrow}</a>
        <a href="${path}${dice}" ${external}>Tiradadi 3D ${arrow}</a>
      </div>`
    if (selected >= 0 && !motion.matches) {
      const dx = Math.sign(index-selected)*8
      for (const node of panel.children) {
        node.animate([
          { opacity: .8, transform: 'translateX('+dx+'px)' },
          { opacity: 1, transform: 'none' },
        ], { duration: 220, easing: 'ease-out' })
      }
    }
    selected = index
    chooseWorld(game)
  }

  function activate(index) {
    select(index)
    if (panel.getBoundingClientRect().bottom > innerHeight) {
      panel.scrollIntoView({ block: 'nearest', behavior: motion.matches ? 'instant' : 'smooth' })
    }
  }

  // Touch pointers are implicitly captured. Let the browser cancel a swipe
  // for vertical scrolling or pinch zoom, and leave all links untouched.
  let start
  panel.addEventListener('pointerdown', event => {
    start = event.pointerType === 'touch' && event.isPrimary && event.target.closest('.game-intro :is(h3,p)')
      ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null
  })
  panel.addEventListener('pointercancel', () => { start = null })
  panel.addEventListener('pointerup', event => {
    if (start?.id !== event.pointerId) return
    const dx = start.x-event.clientX
    const dy = start.y-event.clientY
    start = null
    if (Math.abs(dx) < Math.max(50,Math.abs(dy)*1.5)) return
    select((selected+Math.sign(dx)+games.length)%games.length)
  })

  tabs.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const wrapped = matchMedia('(max-width: 760px)').matches
    const target = {
      ArrowRight: selected + 1, ArrowLeft: selected - 1,
      ArrowDown: wrapped ? selected + 3 : undefined,
      ArrowUp: wrapped ? selected - 3 : undefined,
      Home: 0, End: games.length - 1,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    select((target+games.length)%games.length)
    buttons[selected].focus()
  })
  select(0)

  // Prepare the first frame before the observer fires. Once seen, the
  // portraits and book stay in place even when scrolling back up.
  if (!motion.matches) {
    tabs.classList.add('arriving')
    atlas.classList.add('arriving')
  }
  tabs.addEventListener('focusin', () => tabs.classList.remove('arriving'), { once: true })
  motion.addEventListener('change', () => {
    if (!motion.matches) return
    tabs.classList.remove('arriving')
    atlas.classList.remove('arriving')
    for (const animation of panel.getAnimations({ subtree: true })) animation.cancel()
  })

  const animateBook = illuminate(atlas.querySelector('canvas'), motion)
  const watch = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (target === atlas) animateBook(isIntersecting)
      if (!isIntersecting) continue
      target.classList.add('onstage')
      if (target === tabs) watch.unobserve(tabs)
    }
  })
  watch.observe(tabs)
  watch.observe(atlas)
}

// A pair of particle streams curls around the spires, in front of and behind
// the central tower. Depth controls speed, brightness and apparent scale.
function illuminate(canvas, motion) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  canvas.width = 1200
  canvas.height = 800
  const dust = Array.from({length: 135}, (_,i) => ({
    seed: Math.random(), direction: i%2 ? 1 : -1,
    period: 7+Math.random()*7, shift: Math.random()*.6, size: .6+Math.random()*1.7,
  }))
  const spark = ctx.createRadialGradient(0,0,0,0,0,1)
  spark.addColorStop(0, '#fffce6')
  spark.addColorStop(.14, '#ffe6ad')
  spark.addColorStop(.3, '#ffc86b85')
  spark.addColorStop(1, '#ffb75400')
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = spark
  let frame = 0, inView = false
  function render(now) {
    frame = 0
    if (!inView || document.hidden || motion.matches || document.querySelector('dialog[open]')) return
    ctx.clearRect(0,0,1200,800)
    for (const d of dust) {
      const t = (now/1000/d.period + d.seed)%1
      const angle = t*9 + d.shift + d.direction*Math.PI/2
      const z = Math.cos(angle)
      const r = (335 - 260*t)*(.8+d.shift*.65)
      const x = 600 + Math.sin(angle)*r
      const y = 520 - t*550 + z*r*.21
      if (z < 0 && Math.abs(600-x) < 225*(1-t)) continue
      const scale = d.size*(3.3+1.5*z)
      ctx.setTransform(scale,0,0,scale,x,y)
      ctx.globalAlpha = Math.sin(t*Math.PI)*(.58+.33*Math.sin(53*t+d.period))
      ctx.fillRect(-1,-1,2,2)
    }
    ctx.resetTransform()
    frame = requestAnimationFrame(render)
  }
  function resume() {
    if (!frame && inView && !motion.matches) frame = requestAnimationFrame(render)
  }
  motion.addEventListener('change',resume)
  document.addEventListener('visibilitychange',resume)
  document.addEventListener('close',resume,true)
  return visible => { inView = visible; resume() }
}
