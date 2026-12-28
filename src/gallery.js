import { series } from './catalog.js'

const by = selector => document.querySelector(selector)
const formatDate = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const prints = {
  forgia: 'abisso crop-0', storia: 'abisso crop-1', riflesso: 'abisso crop-2',
  krein: 'misteri crop-0', fulmine: 'misteri crop-1', eldrin: 'misteri crop-2',
  cenere: 'terre crop-0', lune: 'terre crop-1', oblivion: 'terre crop-2',
  vampire: 'giochi crop-0', wwz: 'giochi crop-1', rotta: 'giochi crop-2',
}

const play = '<svg aria-hidden="true"><use href="#play"/></svg>'
const art = slug => '<span aria-hidden="true" class="art-set sheet-' + (prints[slug] || slug) + '"></span>'
const url = id => 'https://www.youtube.com/watch?v=' + id
const normalize = text => text.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

const videos = series.flatMap(story => story.episodes.map(episode => ({
  ...episode, story,
  keywords: normalize([story.title, episode.title, story.tag, episode.date, formatDate.format(new Date(episode.date))].join(' ')),
})))

function videoLink(episode, story) {
  const link = document.createElement('a')
  link.href = url(episode.id)
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.dataset.video = episode.id
  link.dataset.title = story.title
  link.dataset.type = story.episodes.length > 1 ? episode.title : story.tag
  return link
}

function makeCover(story, open) {
  const single = story.episodes.length === 1
  const card = single ? videoLink(story.episodes[0], story) : document.createElement('button')
  if (!single) {
    card.type = 'button'
    card.setAttribute('aria-haspopup','dialog')
    card.addEventListener('click', () => open(story))
  }
  card.className = 'cover'
  card.dataset.series = story.slug
  const cta = single ? (story.type === 'gdr' ? 'Rivedi la giocata' : 'Guarda il ' + story.type) : 'Scegli fra ' + story.episodes.length + ' video'
  card.innerHTML = `
    ${art(story.slug)}
    <span class="story">
      <span class="eyebrow">${story.tag}</span>
      <span class="story-title">${story.title}</span>
      <span class="synopsis">${story.intro}</span>
      <span class="watch">${play}${cta}</span>
    </span>`
  return card
}

function createArchive(motion) {
  const library = by('#library')
  const rows = library.querySelector('.videos')
  const count = library.querySelector('.found')
  const input = library.querySelector('input')
  const tabs = [...library.querySelectorAll('[data-kind]')]
  const kinds = library.querySelector('.kinds')
  const viewAll = library.querySelector('.view-all')
  const sort = library.querySelector('.sort')
  let selection, kind, newest, previous = []

  function alignFilter() {
    if (!library.open || selection) return
    const active = tabs.find(tab => tab.dataset.kind === kind)
    kinds.style.setProperty('--tab-x',active.offsetLeft + 'px')
    kinds.style.setProperty('--tab-w',active.offsetWidth + 'px')
  }
  new ResizeObserver(alignFilter).observe(kinds)

  // Reveal only the first screen of results. Leave rows reached by scrolling
  // immediately readable and never replay the entrance on each keystroke.
  function revealRows(typing) {
    if (motion.matches) return
    const limit = rows.clientHeight
    const visible = []
    for (const row of rows.children) {
      if (row.offsetTop >= limit) break
      visible.push(row)
    }
    visible.forEach((row,i) => {
      row.style.setProperty('--wait',typing ? '0ms' : Math.min(i,8)*32 + 'ms')
      row.classList.add(typing ? 'refined' : 'revealed')
    })
  }

  function display(typing = false) {
    const words = normalize(input.value).split(' ')
    const matches = videos.filter(episode => {
      if (selection) return selection === episode.story
      return (kind === 'all' || episode.story.type === kind) && words.every(word => episode.keywords.includes(word))
    })
    matches.sort((a,b) => (newest ? -1 : 1)*a.date.localeCompare(b.date))
    if (typing && matches.length === previous.length && matches.every((item,i) => item === previous[i])) return
    previous = matches
    count.textContent = matches.length + ' video'
    tabs.forEach(tab => tab.setAttribute('aria-pressed', tab.dataset.kind === kind))
    sort.textContent = newest ? 'Più recenti ↓' : 'Più vecchi ↑'
    sort.setAttribute('aria-label', newest ? 'Mostra prima i video più vecchi' : 'Mostra prima i video più recenti')
    const links = matches.map(episode => {
      const { story } = episode
      const link = videoLink(episode,story)
      link.className = 'episode'
      const name = selection ? episode.title : story.title
      const sub = selection ? story.tag : episode.title
      link.innerHTML = `
        <span class="still">${art(story.slug)}${play}</span>
        <span class="episode-info">
          <strong>${name}</strong>
          <span>${sub}</span>
        </span>
        <span class="release"><time datetime="${episode.date}">${formatDate.format(new Date(episode.date))}</time>
        <span>${episode.duration}</span></span>`
      return link
    })
    rows.replaceChildren(...links)
    if (!matches.length) {
      const reset = document.createElement('button')
      reset.type = 'button'
      reset.className = 'no-results'
      reset.textContent = 'Nessun video trovato. Azzera la ricerca e i filtri'
      reset.addEventListener('click', () => { open(); input.focus() })
      rows.append(reset)
    }
    rows.scrollTop = 0
    if (!library.open) library.showModal()
    alignFilter()
    revealRows(typing)
  }

  function open(story = null) {
    selection = story
    kind = 'all'
    newest = !story
    input.value = ''
    library.querySelector('.filters').hidden = Boolean(story)
    viewAll.hidden = !story
    sort.hidden = Boolean(story)
    by('#library-title').textContent = story?.title ?? 'Tutti i video'
    library.querySelector('.eyebrow').textContent = story?.tag ?? 'Archivio B20'
    display()
  }
  input.addEventListener('input', () => display(true))
  tabs.forEach(tab => tab.addEventListener('click', () => {
    if (kind === tab.dataset.kind) return
    kind = tab.dataset.kind
    display()
  }))
  sort.addEventListener('click', () => { newest = !newest; display() })
  viewAll.addEventListener('click', () => { open(); input.focus() })
  by('.total').textContent = videos.length
  by('.browse').addEventListener('click', () => open())
  return open
}

// Native horizontal scrolling provides touch inertia and keyboard focus.
// Arrow controls advance by one visible group, preserving the last full row.
export function mountGallery(motion) {
  const open = createArchive(motion)
  const track = by('.covers')
  const cards = series.map(story => makeCover(story,open))
  track.replaceChildren(...cards)
  const meter = by('.shelf-line i')
  const label = by('.shelf-count')
  let first = 0, visible = 0, step = 0
  let onstage = false

  function measure() {
    visible = Number(getComputedStyle(track).getPropertyValue('--tiles'))
    // Measure the whole rail to preserve fractional card widths at either end.
    step = (track.scrollWidth - track.clientWidth) / (cards.length - visible)
    meter.style.width = 100*visible/cards.length + '%'
    position()
  }

  function position() {
    if (!step) return
    const progress = Math.max(0, Math.min(cards.length-visible, track.scrollLeft/step))
    first = Math.round(progress)
    const range = visible === 1 ? first+1 : (first+1) + ' – ' + (first+visible)
    const value = range + ' / ' + cards.length
    if (label.textContent !== value) label.textContent = value
    meter.style.transform = 'translateX(' + 100*progress/visible + '%)'

    // Slide the painting under its frame near either edge. The snap targets
    // and pointer tilt remain independent of the depth of the painted layer.
    if (!onstage || motion.matches) return
    for (let i=Math.floor(progress); i<Math.ceil(progress)+visible; i++) {
      const offset = i-progress
      const edge = Math.min(0,offset) + Math.max(0,offset-visible+1)
      cards[i].style.setProperty('--edge-pan',-edge*11 + '%')
      cards[i].style.setProperty('--edge-zoom',1+Math.abs(edge)*.24)
    }
  }

  function page(direction) {
    const last = cards.length - visible
    let index = Math.max(0, Math.min(last,first + direction*visible))
    if (first === 0 && direction < 0) index = last
    if (first === last && direction > 0) index = 0
    track.scrollTo({ left: index*step, behavior: motion.matches ? 'instant' : 'smooth' })
  }

  by('.previous').addEventListener('click', () => page(-1))
  by('.next').addEventListener('click', () => page(1))
  track.addEventListener('scroll', position, { passive: true })
  motion.addEventListener('change', () => {
    if (motion.matches) {
      cards.forEach(card => card.classList.remove('onstage'))
      track.scrollTo({ left: first*step, behavior: 'instant' })
    }
    position()
  })
  new ResizeObserver(measure).observe(track)
  measure()
  // Deal the visible set once on vertical entry. Swipes are driven exclusively
  // by scroll position, so reversing mid-gesture never restarts a fade.
  const watcher = new IntersectionObserver(([entry]) => {
    onstage = entry.isIntersecting
    position()
    cards.forEach((card,i) => {
      const entering = onstage && !motion.matches && i >= first && i < first+visible
      if (entering) card.style.setProperty('--delay',(i-first)*75+'ms')
      card.classList.toggle('onstage',entering)
    })
  })
  watcher.observe(track)
}
