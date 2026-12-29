import { bindDrag } from './drag.js'
import { series, loadSeries } from './updates.js'
import { games } from './worlds.js'
import { progress, timecode } from './cinema.js'
import { youtubeFrame } from './youtube-player.js'
import { allowed, onConsentChange, openPreferences } from './consent.js'

const by = selector => document.querySelector(selector)
const formatDate = new Intl.DateTimeFormat('it-IT', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
const prints = {
  forgia: 'abisso crop-0', storia: 'abisso crop-1', riflesso: 'abisso crop-2',
  krein: 'misteri crop-0', fulmine: 'misteri crop-1', eldrin: 'misteri crop-2',
  cenere: 'terre crop-0', lune: 'terre crop-1', oblivion: 'terre crop-2',
  vampire: 'giochi crop-0', wwz: 'giochi crop-1',
}

const play = '<svg aria-hidden="true"><use href="#play"/></svg>'
function gameFor(story) {
  return games.find(game => game.id === story.world || (!story.world && story.tag.startsWith('D&D') && game.id === 'dnd'))
}

function setting(story) {
  return gameFor(story)?.name || (story.type === 'gameplay' ? story.title : story.type === 'film' ? 'Film di B20' : 'Altri titoli')
}

export function coverArt(story) {
  const portrait = story.auto ? gameFor(story)?.portrait || 'sheet-radici' : 'sheet-' + (prints[story.slug] || story.slug)
  return '<span aria-hidden="true" class="art-set ' + portrait + '"></span>'
}

const url = id => 'https://www.youtube.com/watch?v=' + id
const normalize = text => text.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, ' ').trim()

function indexVideos(stories) {
  return stories.flatMap(story => story.episodes.map((episode, index) => ({
    ...episode, story, number: index + 1,
    keywords: normalize([story.title, episode.title, story.tag, setting(story), episode.date, formatDate.format(new Date(episode.date))].join(' ')),
  })))
}

function lastViewed(videos) {
  return videos.filter(video => progress(video.id)).sort((a,b) => progress(b.id).updated - progress(a.id).updated)[0]
}

function videoLink(episode, story) {
  const link = document.createElement('a')
  link.href = url(episode.id)
  link.target = '_blank'
  link.rel = 'noopener noreferrer'
  link.setAttribute('aria-haspopup','dialog')
  link.dataset.video = episode.id
  link.dataset.title = story.title
  link.dataset.poster = story.slug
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
  card.draggable = false
  card.dataset.series = story.slug
  card.dataset.preview = story.episodes[0].id
  const cta = single ? { gdr: 'Rivedi la giocata', gameplay: 'Guarda il gameplay', film: 'Guarda il film', other: 'Guarda il video' }[story.type]
    : 'Scegli fra ' + story.episodes.length + ' video'
  // Markup is static. Insert titles from the channel exclusively as text.
  card.innerHTML = coverArt(story) + `
    <span class="story">
      <span class="eyebrow"></span>
      <span class="story-title"></span>
      <span class="synopsis"></span>
      <span class="watch">${play}${cta}</span>
    </span>`
  card.querySelector('.eyebrow').textContent = story.tag
  card.querySelector('.story-title').textContent = story.title
  card.querySelector('.synopsis').textContent = story.intro
  return card
}

function playAction(episode, story, label) {
  const link = videoLink(episode,story)
  link.className = 'button gold'
  link.innerHTML = play
  link.append(label)
  return link
}

function createArchive(motion) {
  let videos
  const settingSelect = by('.setting')
  const campaign = by('.campaign')
  const resume = by('.continue')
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

  function updateProgress() {
    const last = lastViewed(videos)
    resume.hidden = !last
    if (last) {
      const action = playAction(last, last.story, 'Riprendi da ' + timecode(progress(last.id).at))
      const name = document.createElement('span')
      name.textContent = last.story.title + ' · ' + last.title
      const focused = resume.contains(document.activeElement)
      resume.replaceChildren(name, action)
      if (focused) action.focus({preventScroll: true})
    } else resume.replaceChildren()
    if (!library.open && allowed('progress')) return
    for (const link of rows.querySelectorAll('.episode')) {
      const point = progress(link.dataset.video)
      const marker = link.querySelector('.saved')
      marker.hidden = !point
      marker.textContent = point ? 'Riprendi da ' + timecode(point.at) : ''
      link.style.setProperty('--watched', point ? 100*point.at/point.duration + '%' : '0%')
    }
    if (!selection) return
    const saved = lastViewed(selection.episodes)
    const cta = playAction(saved || selection.episodes[0], selection,
      saved ? 'Riprendi da ' + timecode(progress(saved.id).at) : 'Primo episodio')
    const focused = campaign.contains(document.activeElement)
    campaign.querySelector('.campaign-start').replaceChildren(cta)
    if (focused) cta.focus({preventScroll: true})
  }

  function display(typing = false) {
    const words = normalize(input.value).split(' ')
    const matches = selection ? indexVideos([selection]) : videos.filter(episode => {
      if (settingSelect.value && setting(episode.story) !== settingSelect.value) return false
      return (kind === 'all' || episode.story.type === kind) && words.every(word => episode.keywords.includes(word))
    })
    matches.sort((a,b) => (newest ? -1 : 1)*a.date.localeCompare(b.date))
    if (typing && matches.length === previous.length && matches.every((item,i) => item === previous[i])) return
    previous = matches
    count.textContent = matches.length + (selection ? ' episodi' : ' video')
    tabs.forEach(tab => tab.setAttribute('aria-pressed', tab.dataset.kind === kind))
    sort.textContent = newest ? 'Più recenti ↓' : 'Più vecchi ↑'
    sort.setAttribute('aria-label', newest ? 'Mostra prima i video più vecchi' : 'Mostra prima i video più recenti')
    const links = matches.map(episode => {
      const { story } = episode
      const link = videoLink(episode,story)
      link.className = 'episode'
      link.innerHTML = `
        <span class="still">${coverArt(story)}${play}</span>
        <span class="episode-info">
          <strong></strong>
          <span class="subtitle"></span>
          <span class="saved" hidden></span>
        </span>
        <span class="release"><time></time><span></span></span>`
      link.querySelector('strong').textContent = selection ? episode.title : story.title
      link.querySelector('.subtitle').textContent = selection ? 'Episodio ' + String(episode.number).padStart(2,'0') : episode.title
      const date = link.querySelector('time')
      date.dateTime = episode.date
      date.textContent = formatDate.format(new Date(episode.date))
      link.querySelector('.release span').textContent = episode.duration || 'YouTube'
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
    updateProgress()
    alignFilter()
    revealRows(typing)
  }

  function open(story = null) {
    selection = story
    kind = 'all'
    newest = !story
    input.value = ''
    settingSelect.value = ''
    library.classList.toggle('in-story', Boolean(story))
    library.querySelector('.filters').hidden = settingSelect.hidden = sort.hidden = Boolean(story)
    viewAll.hidden = campaign.hidden = !story
    by('#library-title').textContent = story?.title ?? 'Tutti i video'
    library.querySelector('.eyebrow').textContent = story?.tag ?? 'Archivio B20'
    if (story) {
      campaign.innerHTML = coverArt(story) + '<div><p></p><div class="campaign-start"></div></div>'
      campaign.querySelector('p').textContent = story.intro
    }
    display()
  }

  function populate(stories) {
    videos = indexVideos(stories)
    by('.total').textContent = videos.length
    const settings = [...new Set(stories.map(setting))]
    settingSelect.replaceChildren(new Option('Tutti i mondi',''), ...settings.map(name => new Option(name,name)))
    by('[data-kind=other]').hidden = !stories.some(story => story.type === 'other')
    updateProgress()
  }
  by('#cinema').addEventListener('close',updateProgress)
  onConsentChange(updateProgress)
  settingSelect.addEventListener('change', () => display())
  input.addEventListener('input', () => display(true))
  tabs.forEach(tab => tab.addEventListener('click', () => {
    if (kind === tab.dataset.kind) return
    kind = tab.dataset.kind
    display()
  }))
  sort.addEventListener('click', () => { newest = !newest; display() })
  viewAll.addEventListener('click', () => { open(); input.focus() })
  by('.browse').addEventListener('click', () => open())
  // One series can have different parties. Scope both the timeline and
  // the resume button to the selected part without altering the catalogue.
  function openPart(slug,part) {
    const story = videos.find(episode => episode.story.slug===slug)?.story
    if (!story) return
    const episodes = story.episodes.filter(episode => episode.title.startsWith('Parte '+part+' · '))
    open(episodes.length ? {...story, episodes, tag: story.tag+' · Parte '+part} : story)
  }
  return { open, populate, openPart }
}

// Previews are optional. A single player sits above the illustration, outside
// the link/button, leaving the title and episode picker interactive.
function mountPreviews(track, motion) {
  const button = by('.previews')
  const shelf = track.parentElement
  const desktop = matchMedia('(hover:hover) and (pointer:fine) and (min-width:1000px)')
  if (location.protocol === 'file:' || navigator.connection?.saveData) return
  let timer, card, frame, hoverLeft
  function stop() {
    clearTimeout(timer)
    frame?.remove()
    frame = card = null
  }
  function check() {
    stop()
    button.hidden = motion.matches || !desktop.matches
    if (button.hidden || !allowed('youtube')) button.setAttribute('aria-pressed', 'false')
    if (allowed('youtube')) button.removeAttribute('aria-haspopup')
    else button.setAttribute('aria-haspopup','dialog')
  }
  check()
  onConsentChange(check)
  desktop.addEventListener('change',check)
  motion.addEventListener('change',check)
  button.addEventListener('click', () => {
    stop()
    if (!allowed('youtube')) return openPreferences()
    button.setAttribute('aria-pressed', String(button.getAttribute('aria-pressed') !== 'true'))
  })
  function preview() {
    if (!allowed('youtube') || !card || document.hidden || by('dialog[open]') || track.matches('.dragging,.settling')) return
    const box = shelf.getBoundingClientRect()
    const width = card.clientWidth - 26
    const height = Math.max(200, Math.round(width * 9/16))
    const left = card.offsetLeft - track.scrollLeft + 13
    const top = card.offsetTop + 13
    if (width < 200 || left < 0 || left+width > box.width || box.top+top < 0 || box.top+top+height > innerHeight) return
    frame = youtubeFrame(card.dataset.preview, card.querySelector('.story-title').textContent, true)
    frame.className = 'preview-player'
    frame.tabIndex = -1
    frame.setAttribute('aria-hidden','true')
    Object.assign(frame.style, { top: top+'px', left: left+'px', width: width+'px', height: height+'px' })
    shelf.append(frame)
  }
  shelf.addEventListener('pointerover', event => {
    if (event.target === frame || event.pointerType !== 'mouse' || button.getAttribute('aria-pressed') !== 'true') return
    const next = event.target.closest('.cover')
    if (card === next) return
    stop()
    if (!next || event.buttons) return
    card = next
    hoverLeft = track.scrollLeft
    timer = setTimeout(preview,750)
  })
  shelf.addEventListener('pointerleave', stop)
  track.addEventListener('pointerdown',stop)
  // Tilting an edge card can move the native scroll container by a few pixels.
  track.addEventListener('scroll',() => {
    if (card && Math.abs(hoverLeft-track.scrollLeft) > 10) stop()
  },{ passive: true })
  window.addEventListener('resize',stop)
  window.addEventListener('scroll',stop,{ passive: true })
  document.addEventListener('visibilitychange',stop)
  document.addEventListener('click',stop,true)
}

// Native horizontal scrolling provides touch inertia and keyboard focus.
// Arrow controls advance by one visible group, preserving the last full row.
export function mountGallery(motion) {
  const { open, populate, openPart } = createArchive(motion)
  const track = by('.covers')
  populate(series)
  let cards = series.map(story => makeCover(story,open))
  track.replaceChildren(...cards)
  mountPreviews(track,motion)
  const meter = by('.shelf-line i')
  const label = by('.shelf-count')
  let first = 0, visible = 0, step = 0
  let onstage = false, presented = motion.matches
  let settleTimer = 0, destination = 0
  if (!presented) track.classList.add('primed')

  function restoreSnap() {
    if (!settleTimer) return
    clearTimeout(settleTimer)
    settleTimer = 0
    track.classList.remove('settling')
  }

  function measure() {
    restoreSnap()
    visible = Number(getComputedStyle(track).getPropertyValue('--tiles'))
    // Measure the whole rail to preserve fractional card widths at either end.
    step = (track.scrollWidth - track.clientWidth) / (cards.length - visible)
    meter.style.width = 100*visible/cards.length + '%'
    position()
  }

  function position() {
    if (!step) return
    const left = track.scrollLeft
    const progress = Math.max(0, Math.min(cards.length-visible, left/step))
    if (settleTimer && Math.abs(left-destination) < 1) restoreSnap()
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

  function snap(index) {
    track.scrollTo({ left: index*step, behavior: motion.matches ? 'instant' : 'smooth' })
  }

  function page(direction) {
    restoreSnap()
    const last = cards.length - visible
    let index = Math.max(0, Math.min(last,first + direction*visible))
    if (first === 0 && direction < 0) index = last
    if (first === last && direction > 0) index = 0
    snap(index)
  }

  for (const event of ['pointerdown','wheel','keydown']) {
    track.addEventListener(event,restoreSnap,{ passive:true })
  }
  bindDrag(track,(left,speed) => {
    // Let a quick flick carry at most one extra cover. Pausing before
    // releasing the mouse always settles on the nearest one.
    const coast = motion.matches ? 0 : Math.max(-.7,Math.min(.7,speed*135/step))
    const index = Math.max(0,Math.min(cards.length-visible, Math.round(left/step + coast)))
    destination = index*step
    // Restoring mandatory snap before smooth scrolling would teleport the
    // rail to its nearest slot first. Wait for arrival, with an interruption
    // fallback in case the browser cancels scrolling before it gets there.
    if (!motion.matches && Math.abs(left-destination) >= 1) {
      track.classList.add('settling')
      settleTimer = setTimeout(restoreSnap,700)
    }
    snap(index)
  })
  by('.previous').addEventListener('click', () => page(-1))
  by('.next').addEventListener('click', () => page(1))
  track.addEventListener('scroll', position, { passive: true })
  motion.addEventListener('change', () => {
    if (motion.matches) {
      restoreSnap()
      presented = true
      track.classList.remove('primed')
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
    if (!onstage || presented) return
    presented = true
    track.classList.remove('primed')
    cards.slice(first,first+visible).forEach((card,i) => {
      card.style.setProperty('--delay',i*75+'ms')
      card.classList.add('onstage')
    })
  }, { rootMargin: '0px 0px 56px' })
  watcher.observe(track)

  let updates
  function syncUpdates() {
    if (!allowed('updates')) {
      updates?.abort()
      updates = null
      return
    }
    if (updates) return
    updates = new AbortController()
    const { signal } = updates
    loadSeries(fetch,signal).then(stories => {
      if (stories !== series) apply(stories)
    })
    // Keep the current cover and catalogue stable while the visitor is using
    // a dialog, dragging the rail or reading it with keyboard focus.
    function apply(stories) {
      if (signal.aborted || !allowed('updates')) return
      if (by('dialog[open]')) {
        document.addEventListener('close',() => apply(stories),{ capture:true, once:true, signal })
        return
      }
      if (track.matches(':active,.dragging')) {
        setTimeout(() => apply(stories),300)
        return
      }
      if (track.matches(':focus-within')) {
        track.addEventListener('focusout',() => setTimeout(() => apply(stories)),{ once:true, signal })
        return
      }
      const current = onstage && cards[first].dataset.series
      populate(stories)
      cards = stories.map(story => makeCover(story,open))
      track.replaceChildren(...cards)
      measure()
      if (current) track.scrollLeft = Math.max(0,cards.findIndex(card => card.dataset.series === current))*step
      position()
    }
  }
  syncUpdates()
  onConsentChange(syncUpdates)

  return (slug,part) => {
    if (part) return openPart(slug,part)
    const card = cards.find(node => node.dataset.series === slug)
    card?.click()
  }
}
