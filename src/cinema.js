const storageKey = 'b20:visione:v1'
const records = new Map()
try {
  for (const [id, point] of JSON.parse(localStorage.getItem(storageKey) || '[]')) {
    if (/^[\w-]{11}$/.test(id) && Number.isSafeInteger(point?.at) && point.at > 0 &&
        Number.isSafeInteger(point.duration) && point.at < point.duration) records.set(id, point)
  }
} catch { /* Private browsing can disable storage. */ }

export function progress(id) {
  return records.get(id)
}

export function timecode(seconds) {
  const part = n => String(n).padStart(2, '0')
  return [Math.floor(seconds / 3600) || null, part(Math.floor(seconds / 60) % 60), part(seconds % 60)]
    .filter(Boolean).join(':')
}

function save(id, point) {
  records.delete(id)
  if (point) records.set(id, point)
  if (records.size > 100) records.delete(records.keys().next().value)
  try {
    localStorage.setItem(storageKey, JSON.stringify([...records]))
  } catch { /* Keep the current session in memory. */ }
}

let pending
function playerApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!pending) pending = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    window.onYouTubeIframeAPIReady = () => resolve(window.YT)
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      pending = null
      script.remove()
      reject(new Error('API YouTube non disponibile'))
    }
    document.head.append(script)
  })
  return pending
}

export function youtubeFrame(id, title, preview = false) {
  const params = new URLSearchParams({ playsinline: 1, rel: 0, autoplay: 1, origin: location.origin })
  if (preview) params.set('mute', '1')
  else {
    params.set('enablejsapi', '1')
    if (progress(id)) params.set('start', progress(id).at)
  }
  const frame = document.createElement('iframe')
  frame.title = title
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?' + params
  return frame
}

export function mountCinema(dialog) {
  const screen = dialog.querySelector('.screen')
  const restart = dialog.querySelector('.restart')
  const external = dialog.querySelector('.external')
  let dispose = () => {}
  let trigger, resized
  window.addEventListener('resize', () => { if (dialog.open) resized = true })

  function visible(element) {
    const rect = element.getBoundingClientRect()
    return rect.bottom > 72 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth
  }

  function showPoster(link, local) {
    const poster = document.createElement('div')
    poster.className = 'film-poster'
    const note = document.createElement('p')
    note.textContent = local ? 'Nel file locale la riproduzione è disponibile su YouTube.'
      : 'Il lettore non è disponibile. Puoi aprire il video su YouTube.'
    const play = external.cloneNode(true)
    play.className = 'button gold'
    play.firstChild.textContent = 'Guarda su YouTube '
    const source = link.dataset.poster && document.querySelector('.cover[data-series="' + CSS.escape(link.dataset.poster) + '"]')
    const cover = (source || link).querySelector('.art-set')?.cloneNode()
    if (cover) poster.append(cover)
    poster.append(note,play)
    screen.replaceChildren(poster)
    restart.hidden = true
  }

  function play(link) {
    const { video, title, type } = link.dataset
    dispose()
    const origin = visible(link) ? link : document.activeElement
    trigger = origin !== document.body && visible(origin) ? origin : null
    resized = false
    dialog.querySelector('#film-title').textContent = title
    dialog.querySelector('.eyebrow').textContent = type
    external.href = link.href
    restart.hidden = true
    if (!dialog.open) dialog.showModal()
    if (location.protocol === 'file:') return showPoster(link, true)

    const frame = youtubeFrame(video, title)
    screen.replaceChildren(frame)
    let player, timer, playing = false, started = false
    const active = () => frame.isConnected && dialog.open
    function checkpoint() {
      if (!started || !player) return
      const at = Math.floor(player.getCurrentTime())
      const duration = Math.floor(player.getDuration())
      if (!(duration > 0 && at >= 0)) return
      save(video, at < 5 || duration-at < 6 ? null : { at, duration, updated: Date.now() })
    }
    function stop() {
      clearInterval(timer)
      if (playing) checkpoint()
      playing = false
    }
    function onStateChange({ data }) {
      if (!active()) return
      stop()
      if (data === 1) {
        started = playing = true
        timer = setInterval(checkpoint, 5000)
      } else if (data === 0) {
        started = false
        save(video, null)
      }
    }
    function flush() {
      if (document.hidden && playing) checkpoint()
    }
    document.addEventListener('visibilitychange', flush)
    window.addEventListener('pagehide', checkpoint)
    restart.onclick = () => {
      started = false
      save(video, null)
      restart.hidden = true
      player.seekTo(0, true)
      player.playVideo()
    }
    dispose = () => {
      stop()
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', checkpoint)
      restart.onclick = null
      player?.destroy()
      dispose = () => {}
    }
    // A blocked API must not prevent playback through the standard iframe.
    playerApi().then(YT => {
      if (!active()) return
      player = new YT.Player(frame, { events: {
        onReady() { if (active()) restart.hidden = !progress(video) },
        onStateChange,
        onError() {
          if (!active()) return
          dispose()
          showPoster(link, false)
        },
      } })
    }).catch(() => {})
  }

  document.addEventListener('click', event => {
    const link = event.target.closest('a[data-video]')
    if (!link || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || !dialog.showModal) return
    event.preventDefault()
    play(link)
  })
  dialog.addEventListener('close', () => {
    dispose()
    screen.replaceChildren()
    if (trigger && resized && !visible(trigger)) {
      trigger.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' })
    }
    trigger = null
  })
}
