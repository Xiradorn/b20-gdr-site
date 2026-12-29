import { bindDrag } from './drag.js'
import { mountClimate } from './climate.js'
import { mountCrossing } from './world-transitions.js'

export const games = [
  {
    genre: 'Fantasy epico',
    opening: 'Oltre il ponte spezzato ti aspetta un drago. Hai una spada, una promessa da mantenere e un solo tentativo.',
    id: 'dnd', name: 'Dungeons & Dragons', edition: '5.5e · Regole 2024',
    portrait: 'sheet-mondi crop-2',
    color: '#efd38e', tool: 'Point Buy', path: 'point-buy',
    text: 'Distribuisci 27 punti tra le caratteristiche, aggiungi i bonus del background ed esporta la scheda del tuo avventuriero in PDF.',
  },
  {
    genre: 'Orrore gotico',
    opening: 'Nella corte del Principe ogni favore ha un prezzo. Prima dell’alba dovrai scoprire chi ha venduto il tuo nome.',
    id: 'vampire', name: 'Vampire', edition: 'The Masquerade · V5',
    portrait: 'sheet-vampire',
    color: '#f5796f', tool: 'Mappa relazionale', path: 'mappa',
    text: 'Scegli Clan e Discipline, tira i dadi Fame e traccia i legami tra la tua Coterie, i suoi alleati e i suoi rivali.',
  },
  {
    genre: 'Intrigo e vapore',
    opening: 'Le campane suonano. Tra i tetti e i canali della città, hai un’ora per rubare al duca la lista dei condannati.',
    id: 'dishonored', name: 'Dishonored', edition: 'Il gioco di ruolo · 2d20',
    portrait: 'sheet-mondi crop-0',
    color: '#94bde5', tool: 'Schermo del Master', path: 'master',
    text: 'Abbina abilità e stile, applica il Focus e gestisci Momentum e Caos mentre la missione si complica.',
  },
  {
    genre: 'Futuro distopico',
    opening: 'A Night City una clinica sparita dalle mappe trasmette ancora. Colleghi il cyberdeck. Qualcuno è già in linea.',
    id: 'cyberpunk', name: 'Cyberpunk RED', edition: 'Interlock · d10',
    portrait: 'sheet-mondi crop-1',
    color: '#f58be1', tool: 'Schermo del Master', path: 'master',
    text: 'Prepara il cyberdeck prima di entrare nella Rete. Segui le azioni NET e conta i round che mancano all’arrivo dei rinforzi.',
  },
  {
    genre: 'Orrore selvaggio',
    opening: 'La luna è alta, ma il fiume ha smesso di cantare. Il branco segue le tue orme fino al vecchio ponte.',
    id: 'werewolf', name: 'Werewolf', edition: 'The Apocalypse · W5',
    portrait: 'sheet-notte crop-1',
    color: '#86d9ca', tool: 'Scheda del Branco', path: 'gruppo',
    text: 'Segui la Furia e le trasformazioni del tuo Garou. Nella scheda del Branco trovi il territorio e il Caern da proteggere.',
  },
  {
    genre: 'Indagine occulta',
    opening: 'Una voce alla radio, dodici persone scomparse. La tua Cellula entra nell’ospedale quando le luci si spengono.',
    id: 'hunter', name: 'Hunter', edition: 'The Reckoning · H5',
    portrait: 'sheet-notte crop-2',
    color: '#f1b067', tool: 'Scheda della Cellula', path: 'gruppo',
    text: 'Scegli il Credo del tuo cacciatore e tieni traccia di Disperazione e Pericolo per tutta la Cellula.',
  },
]

const base = 'https://b20gdr.xiradorn.it/'
const arrow = '<svg aria-hidden="true"><use href="#arrow"/></svg>'
const external = 'target="_blank" rel="noopener noreferrer"'

// The panorama has a native horizontal scroll axis. Touch, trackpad and
// vertical scroll remain with the browser, including during momentum.
function mountPanorama(section, motion, onSelection) {
  const rail = section.querySelector('.world-rail')
  const count = section.querySelector('.world-number b')
  const status = section.querySelector('.world-status')
  const climate = mountClimate(rail,motion)
  const scenes = games.map((game,index) => {
    const scene = document.createElement('div')
    scene.className = 'world-scene scene-' + game.id
    scene.setAttribute('role','group')
    scene.setAttribute('aria-roledescription','diapositiva')
    scene.setAttribute('aria-label',(index+1)+' di '+games.length)
    scene.style.setProperty('--tone',game.color)
    const title = game.id === 'dnd' ? 'Dungeons <em>&amp; Dragons</em>'
      : game.id === 'cyberpunk' ? 'Cyberpunk <em>RED</em>' : game.name
    scene.innerHTML = `
      <div class="world-paint"><div class="world-art"></div></div>
      <div class="world-caption">
        <div class="eyebrow"><i class="flourish"></i>I sei mondi &nbsp; / &nbsp; ${game.genre}</div>
        <h2>${title}</h2>
        <p>${game.opening}</p>
      </div>`
    rail.append(scene)
    return scene
  })
  const crossing = mountCrossing(rail)
  // Wait until the tavern is near before downloading the six paintings.
  const approach = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    rail.classList.add('prepared')
    approach.disconnect()
  }, {rootMargin:'100% 0px'})
  approach.observe(rail)
  new IntersectionObserver(([entry]) => {
    rail.classList.toggle('in-view',entry.isIntersecting)
  }).observe(rail)

  const last = scenes.length-1
  let current = -1, width = rail.clientWidth, destination = null
  let settleTimer, frame, ghost
  function removeGhost() {
    if (!ghost) return
    ghost.exit.cancel()
    ghost.node.remove()
    ghost = null
    crossing()
  }
  const closest = () => Math.min(last,Math.max(0,Math.round(rail.scrollLeft/width)))
  function announce(index) {
    if (current === index) return
    current = index
    scenes.forEach((scene,i) => scene.setAttribute('aria-hidden',i !== index))
    count.textContent = String(index+1).padStart(2,'0')
    status.textContent = 'Mondo '+(index+1)+' di '+games.length+'. '+games[index].name
    climate(games[index].id,scenes[index].firstElementChild)
    onSelection(index)
  }

  function paint() {
    frame = 0
    // Rotation may trigger a scroll event before ResizeObserver runs.
    // Never divide a new pixel offset by the old landscape width.
    if (rail.clientWidth !== width) return
    const position = rail.scrollLeft/width
    if (destination === null && !rail.classList.contains('dragging')) announce(closest())
    if (motion.matches || !rail.classList.contains('in-view')) crossing()
    else if (ghost) {
      const {from,to,exit,direction} = ghost
      crossing(from,to,exit.effect.getComputedTiming().progress ?? 0,direction)
      if (exit.playState === 'running') frame = requestAnimationFrame(paint)
    } else {
      const left = Math.floor(position)
      crossing(games[left]?.id,games[left+1]?.id,position-left,1)
    }
    // Only the two paintings straddling the viewport need a parallax offset.
    for (let i=0;i<scenes.length;i++) {
      const phase = i-position
      const style = scenes[i].firstElementChild.style
      if (motion.matches || Math.abs(phase) >= 1 || Math.abs(phase) < .001) {
        if (style.transform) {
          style.transform = ''
          scenes[i].style.removeProperty('--shade')
        }
      } else {
        style.transform = 'translate3d('+(-phase*22)+'%,0,0)'
        scenes[i].style.setProperty('--shade',Math.min(1,Math.abs(phase)*6))
      }
    }
  }

  function settled() {
    if (rail.clientWidth !== width) return
    clearTimeout(settleTimer)
    destination = null
    rail.classList.remove('settling')
    if (!rail.classList.contains('dragging')) announce(closest())
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(paint)
    // Older WebKit versions don't fire scrollend. Keep the timer alive
    // while moving so the snap points cannot pull a drag back too early.
    if (destination !== null) {
      clearTimeout(settleTimer)
      settleTimer = setTimeout(settled,170)
    }
  }
  rail.addEventListener('scroll',schedule,{passive:true})
  rail.addEventListener('scrollend',() => {
    if (destination === null || Math.abs(rail.scrollLeft-destination*width) < 1) settled()
  })
  for (const event of ['pointerdown','wheel']) {
    rail.addEventListener(event,() => {
      removeGhost()
      if (destination !== null) settled()
    }, {passive:true})
  }

  function go(index, drag = false) {
    const left = index*width
    const distance = left-rail.scrollLeft
    // Repeated taps early in a wipe should carry the still-visible portrait
    // forward, not flash the intermediate destination for a single frame.
    const previous = ghost && ghost.exit.effect.getComputedTiming().progress < .15 ? ghost.previous : closest()
    const far = Math.abs(distance) > width*1.1
    removeGhost()
    const visible = rail.classList.contains('in-view')
    if (visible && far && previous!==index && !motion.matches && !drag) {
      // Jump directly between distant chapters without flashing four
      // intervening worlds. Slide the previous scene out over the new one.
      const copy = scenes[previous].cloneNode(true)
      copy.querySelectorAll('canvas').forEach(layer => layer.remove())
      copy.firstElementChild.style.transform = ''
      copy.style.removeProperty('--shade')
      copy.querySelector('.world-art').style.scale = getComputedStyle(scenes[previous].querySelector('.world-art')).scale
      copy.classList.add('leaving')
      copy.setAttribute('aria-hidden','true')
      rail.after(copy)
      const direction = Math.abs(index-previous)===last ? -Math.sign(index-previous) : Math.sign(index-previous)
      const exit = copy.animate([
        {clipPath:'inset(0% 0% 0% 0%)'},
        {clipPath:direction>0 ? 'inset(0% 100% 0% 0%)' : 'inset(0% 0% 0% 100%)'},
      ],{duration:640,easing:'cubic-bezier(.42,0,.24,1)',fill:'forwards'})
      ghost = { node:copy, exit, direction, previous, from:games[previous].id, to:games[index].id }
      exit.onfinish = () => { if (ghost?.exit === exit) removeGhost() }
    }
    announce(index)
    if (!visible || motion.matches || far || Math.abs(distance)<1) {
      rail.scrollTo({left,behavior:'instant'})
      settled()
    } else {
      rail.classList.add('settling')
      destination = index
      rail.scrollTo({left,behavior:'smooth'})
    }
    schedule()
  }

  bindDrag(rail,(left,speed) => {
    const momentum = motion.matches ? 0 : Math.max(-.55,Math.min(.55,speed*190/width))
    go(Math.max(0,Math.min(last,Math.round(left/width+momentum))),true)
  })
  section.querySelector('.world-prev').addEventListener('click',() => go(current === 0 ? last : current-1))
  section.querySelector('.world-next').addEventListener('click',() => go(current === last ? 0 : current+1))
  motion.addEventListener('change',() => {
    removeGhost()
    crossing()
    rail.scrollTo({left:current*width,behavior:'instant'})
    settled()
    schedule()
  })
  new ResizeObserver(() => {
    if (rail.clientWidth === width) return
    removeGhost()
    width = rail.clientWidth
    rail.scrollTo({left:current*width,behavior:'instant'})
    settled()
    schedule()
  }).observe(rail)
  return go
}

export function mountWorlds(motion, chooseWorld) {
  const section = document.querySelector('#strumenti')
  const tabs = section.querySelector('.worlds')
  const panel = section.querySelector('#game-tools')
  const book = section.querySelector('.grimoire')
  let selected = -1, turnPage
  let reading = false
  new IntersectionObserver(([entry]) => { reading = entry.isIntersecting }).observe(panel)
  motion.addEventListener('change',() => {
    if (motion.matches) for (const effect of panel.getAnimations({subtree:true})) effect.cancel()
  })
  const buttons = games.map((game, i) => {
    const button = document.createElement('button')
    button.id = 'game-' + game.id
    button.type = 'button'
    button.setAttribute('role','tab')
    button.setAttribute('aria-controls',panel.id)
    button.style.setProperty('--tone',game.color)
    button.innerHTML = `
      <span class="art-set ${game.portrait}" aria-hidden="true"></span>
      <span class="world-name">${game.name}</span>`
    button.addEventListener('click', () => go(i))
    tabs.append(button)
    return button
  })

  function select(index) {
    if (selected === index) return
    const game = games[index]
    const path = base + game.id + '/'
    section.style.setProperty('--accent',game.color)
    document.querySelector('.masthead').style.setProperty('--chapter-color',game.color)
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
      </div>
      <div class="tool-links">
        <a href="${path}scheda/" ${external}>Scheda personaggio ${arrow}</a>
        <a href="${path}${game.path}/" ${external}>${game.tool} ${arrow}</a>
        <a href="${path}${dice}" ${external}>Tiradadi 3D ${arrow}</a>
      </div>
      <a class="text-link ending-link" href="#destino">Scopri il tuo finale ${arrow}</a>`
    if (selected >= 0 && !motion.matches && reading) {
      const from = matchMedia('(max-width:760px)').matches ? 'translateY(-8px)' : 'translateX(19px)'
      panel.querySelectorAll('.game-intro,.tool-links a').forEach((item,i) => {
        item.animate([
          { opacity: .68, transform: from },
          { opacity: 1, transform: 'none' },
        ], { duration: 390, delay: i*58, easing: 'cubic-bezier(.15,.7,.25,1)', fill: 'backwards' })
      })
    }
    selected = index
    turnPage?.(index)
    chooseWorld(game)
  }

  const go = mountPanorama(section,motion,select)
  go(0)
  tabs.classList.add('onstage')
  const near = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return
    near.disconnect()
    import('./grimoire.js').then(({ mountGrimoire }) => {
      turnPage = mountGrimoire(book,games,motion,go)
      turnPage(selected)
    }).catch(() => book.classList.add('unavailable'))
  }, {rootMargin:'950px 0px'})
  near.observe(book)

  // Swiping on the description also turns the book. Its links and the
  // browser's vertical pan and pinch gestures remain independent.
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
    go((selected+Math.sign(dx)+games.length)%games.length)
  })

  function navigate(event) {
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const target = {
      ArrowRight: selected + 1, ArrowLeft: selected - 1,
      Home: 0, End: games.length - 1,
    }[event.key]
    if (target === undefined) return
    event.preventDefault()
    go((target+games.length)%games.length)
    if (event.currentTarget === tabs) buttons[selected].focus({preventScroll:true})
  }
  tabs.addEventListener('keydown',navigate)
  section.querySelector('.world-rail').addEventListener('keydown',navigate)
}
