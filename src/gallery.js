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

function createArchive() {
  const library = by('#library')
  const rows = library.querySelector('.videos')
  const count = library.querySelector('.found')
  const input = library.querySelector('input')
  const tabs = [...library.querySelectorAll('[data-kind]')]
  const viewAll = library.querySelector('.view-all')
  const sort = library.querySelector('.sort')
  let selection, kind, newest

  function display() {
    const words = normalize(input.value).split(' ')
    const matches = videos.filter(episode => {
      if (selection) return selection === episode.story
      return (kind === 'all' || episode.story.type === kind) && words.every(word => episode.keywords.includes(word))
    })
    matches.sort((a,b) => (newest ? -1 : 1)*a.date.localeCompare(b.date))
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
    if (!library.open) library.showModal()
  }
  input.addEventListener('input', display)
  tabs.forEach(tab => tab.addEventListener('click', () => {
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
  const open = createArchive()
  const track = by('.covers')
  const cards = series.map(story => makeCover(story,open))
  track.replaceChildren(...cards)
  const meter = by('.shelf-line i')
  const label = by('.shelf-count')
  let first = 0, visible = 0, step = 0

  function measure() {
    step = cards[1].offsetLeft - cards[0].offsetLeft
    visible = Math.max(1, Math.round(track.clientWidth/step))
    first = Math.max(0, Math.min(cards.length-visible, Math.round(track.scrollLeft/step)))
    const range = visible === 1 ? first+1 : (first+1) + ' – ' + (first+visible)
    const value = range + ' / ' + cards.length
    if (label.textContent !== value) label.textContent = value
    meter.style.width = 100*visible/cards.length + '%'
    meter.style.left = 100*first/cards.length + '%'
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
  track.addEventListener('scroll', measure, { passive: true })
  new ResizeObserver(measure).observe(track)
  measure()
  const watcher = new IntersectionObserver(entries => {
    for (const entry of entries) entry.target.classList.toggle('onstage', entry.isIntersecting)
  }, { threshold: .12 })
  cards.forEach((card,i) => {
    card.style.setProperty('--delay',(i%3)*55+'ms')
    watcher.observe(card)
  })
}
