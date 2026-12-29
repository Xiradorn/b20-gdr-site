import { playerFrame, startPlayer, unloadPlayerApi } from './youtube-player.js'
import { allowed, onConsentChange, openPreferences } from './consent.js'

const storageKey = 'b20:visione:v1'
const retention = 180 * 24 * 60 * 60 * 1000
const records = new Map()

function restoreProgress() {
  records.clear()
  if (!allowed('progress')) return
  const now = Date.now()
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || '[]')
    for (const [id, point] of stored.slice(-100)) {
      if (/^[\w-]{11}$/.test(id) && Number.isSafeInteger(point?.at) && point.at > 0 &&
          Number.isSafeInteger(point.duration) && point.at < point.duration &&
          Number.isSafeInteger(point.updated) && point.updated > now-retention && point.updated <= now) {
        records.set(id, point)
      }
    }
    if (stored.length !== records.size) persist()
  } catch { /* Storage may be disabled or contain an unreadable record. */ }
}

function persist() {
  try {
    if (records.size) localStorage.setItem(storageKey, JSON.stringify([...records]))
    else localStorage.removeItem(storageKey)
  } catch { /* Keep the current session in memory only. */ }
}

export function progress(id) {
  if (!allowed('progress')) return
  const point = records.get(id)
  if (point && point.updated > Date.now()-retention) return point
}

export function timecode(seconds) {
  const part = n => String(n).padStart(2, '0')
  return [Math.floor(seconds / 3600) || null, part(Math.floor(seconds / 60) % 60), part(seconds % 60)]
    .filter(Boolean).join(':')
}

function save(id, point) {
  if (!allowed('progress') || !allowed('youtube')) return
  records.delete(id)
  if (point) records.set(id, point)
  if (records.size > 100) records.delete(records.keys().next().value)
  persist()
}

// A file: page sends no HTTP referrer to YouTube. Keep the dialog in place
// and let the local B20 preview host the same player with a real HTTP origin.
function startLocalPlayer(screen, video, notify) {
  const page = new URL('http://127.0.0.1:4173/b20-player.html')
  const frame = playerFrame(video.title)
  const { port1, port2 } = new MessageChannel()
  const loading = document.createElement('span')
  loading.setAttribute('role','status')
  loading.textContent = 'Caricamento del video…'
  const timeout = setTimeout(() => notify({ type:'offline' }), 3500)
  port1.onmessage = ({ data }) => {
    if (!frame.isConnected) return
    if (data.type === 'mounted') {
      clearTimeout(timeout)
      loading.remove()
      frame.style.visibility = ''
    } else notify(data)
  }
  frame.style.visibility = 'hidden'
  frame.addEventListener('load', () => {
    if (frame.isConnected && allowed('youtube')) {
      frame.contentWindow?.postMessage({ ...video, youtube:true }, page.origin, [port2])
    }
  }, { once: true })
  frame.src = page.href
  screen.replaceChildren(loading, frame)
  return {
    restart() { port1.postMessage('restart') },
    dispose() {
      clearTimeout(timeout)
      port1.close()
      frame.remove()
      loading.remove()
    },
  }
}

export function mountCinema(dialog) {
  const screen = dialog.querySelector('.screen')
  const restart = dialog.querySelector('.restart')
  const external = dialog.querySelector('.external')
  let player, activeLink
  let trigger, resized
  let youtubeEnabled = allowed('youtube'), progressEnabled = allowed('progress')
  restoreProgress()
  window.addEventListener('resize', () => { if (dialog.open) resized = true })

  function visible(element) {
    const rect = element.getBoundingClientRect()
    return rect.bottom > 72 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth
  }

  function showPoster(link, local, blocked = false) {
    const poster = document.createElement('div')
    poster.className = 'film-poster'
    const note = document.createElement('p')
    note.textContent = blocked ? 'Per guardare il video qui, autorizza YouTube nelle preferenze. Puoi anche aprirlo direttamente su YouTube.'
      : local ? 'Per vedere il video qui, avvia l’anteprima locale di B20 con npm run preview.'
      : 'Il lettore non è disponibile. Puoi aprire il video su YouTube.'
    const youtube = external.cloneNode(true)
    youtube.className = 'button gold'
    youtube.firstChild.textContent = 'Guarda su YouTube '
    youtube.setAttribute('aria-label','Guarda su YouTube (si apre in una nuova scheda)')
    const source = link.dataset.poster && document.querySelector('.cover[data-series="' + CSS.escape(link.dataset.poster) + '"]')
    const cover = (source || link).querySelector('.art-set')?.cloneNode()
    if (cover) poster.append(cover)
    poster.append(note)
    if (blocked) {
      poster.classList.add('film-consent')
      const settings = document.createElement('button')
      settings.type = 'button'
      settings.className = 'button gold film-preferences'
      settings.textContent = 'Gestisci preferenze'
      settings.setAttribute('aria-haspopup','dialog')
      settings.addEventListener('click',() => openPreferences())
      youtube.className = 'button outline'
      poster.append(settings,youtube)
    } else if (local) {
      const retry = document.createElement('button')
      retry.type = 'button'
      retry.className = 'button gold'
      retry.textContent = 'Riprova'
      retry.addEventListener('click', () => play(link))
      poster.append(retry)
    } else poster.append(youtube)
    screen.replaceChildren(poster)
    restart.hidden = true
  }

  function play(link) {
    const { title, type } = link.dataset
    activeLink = link
    const origin = visible(link) ? link : document.activeElement
    trigger = origin !== document.body && visible(origin) ? origin : null
    resized = false
    dialog.querySelector('#film-title').textContent = title
    dialog.querySelector('.eyebrow').textContent = type
    external.href = link.href
    restart.hidden = true
    if (!dialog.open) dialog.showModal()
    mountVideo(link)
  }

  function mountVideo(link) {
    player?.dispose()
    player = null
    restart.onclick = null
    restart.hidden = true
    if (!allowed('youtube')) {
      showPoster(link,false,true)
      return
    }
    const { video, title } = link.dataset
    const mount = location.protocol === 'file:' ? startLocalPlayer : startPlayer
    const start = progress(video)?.at || 0
    player = mount(screen, { video, title, start, remember:allowed('progress') }, ({ type, at, duration }) => {
      if (link !== activeLink || !allowed('youtube')) return
      if (type === 'progress' && Number.isSafeInteger(at) && Number.isSafeInteger(duration)) {
        save(video, at < 5 || duration-at < 6 ? null : { at, duration, updated: Date.now() })
      } else if (type === 'ended') {
        save(video, null)
      } else if (type === 'ready') {
        restart.hidden = !start || !allowed('progress')
      } else if (type === 'error' || type === 'offline') {
        player?.dispose()
        player = null
        showPoster(link, type === 'offline')
      }
    })
    restart.onclick = () => {
      save(video, null)
      restart.hidden = true
      player?.restart()
    }
  }

  onConsentChange(() => {
    const progressChanged = progressEnabled !== allowed('progress')
    const youtubeChanged = youtubeEnabled !== allowed('youtube')
    if (!progressChanged && !youtubeChanged) return
    if (progressChanged) {
      progressEnabled = allowed('progress')
      restoreProgress()
      if (!progressEnabled) restart.hidden = true
    }
    youtubeEnabled = allowed('youtube')
    if (dialog.open && activeLink && (youtubeChanged || player)) {
      mountVideo(activeLink)
      if (document.activeElement === document.body) dialog.querySelector('.close').focus({preventScroll:true})
    }
    if (!youtubeEnabled || !progressEnabled) unloadPlayerApi()
  })

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-video]')
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.showModal) return
    event.preventDefault()
    play(link)
  })
  dialog.addEventListener('close', () => {
    player?.dispose()
    activeLink = player = null
    restart.onclick = null
    screen.replaceChildren()
    if (trigger && resized && !visible(trigger)) {
      trigger.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    }
    trigger = null
  })
}
