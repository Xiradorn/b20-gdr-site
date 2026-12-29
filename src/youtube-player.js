let pending, apiScript
function playerApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!pending) pending = new Promise((resolve, reject) => {
    const script = apiScript = document.createElement('script')
    window.onYouTubeIframeAPIReady = () => resolve(window.YT)
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = () => {
      if (apiScript !== script) return
      pending = null
      apiScript = null
      script.remove()
      reject(new Error('API YouTube non disponibile'))
    }
    document.head.append(script)
  })
  return pending
}

export function unloadPlayerApi() {
  // The iframe API inserts its own secondary script once loaded.
  if (!apiScript) return
  for (const script of document.querySelectorAll('script[src^="https://www.youtube.com/"]')) script.remove()
  apiScript = pending = null
  delete window.onYouTubeIframeAPIReady
}

export function playerFrame(title) {
  const frame = document.createElement('iframe')
  frame.title = title
  frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
  frame.referrerPolicy = 'strict-origin-when-cross-origin'
  return frame
}

export function youtubeFrame(id, title, preview = false, start = 0, remember = false) {
  const params = new URLSearchParams({ playsinline: 1, rel: 0, autoplay: 1, origin: location.origin })
  if (preview) params.set('mute', '1')
  else if (remember) {
    params.set('enablejsapi', '1')
    if (start > 0) params.set('start', start)
  }
  const frame = playerFrame(title)
  frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?' + params
  return frame
}

// Both the site and the HTTP player used by the local file share this code.
// Start with the standard iframe so playback also works if the API is blocked.
export function startPlayer(screen, { video, title, start, remember }, notify) {
  const frame = youtubeFrame(video, title, false, start, remember)
  screen.replaceChildren(frame)
  // The embed alone is enough for playback. Only load the parent-page API
  // and observe playback times when the visitor asked for resume points.
  if (!remember) return { dispose() { frame.remove() } }
  let player, timer, playing = false, started = false
  function checkpoint() {
    if (!started || !player) return
    const at = Math.floor(player.getCurrentTime())
    const duration = Math.floor(player.getDuration())
    if (duration > 0 && at >= 0) notify({ type:'progress', at, duration })
  }
  function stop() {
    clearInterval(timer)
    if (playing) checkpoint()
    playing = false
  }
  function onStateChange({ data }) {
    if (!frame.isConnected) return
    stop()
    if (data === 1) {
      started = playing = true
      timer = setInterval(checkpoint, 5000)
    } else if (data === 0) {
      started = false
      notify({ type:'ended' })
    }
  }
  function flush() {
    if (document.hidden && playing) checkpoint()
  }
  document.addEventListener('visibilitychange', flush)
  window.addEventListener('pagehide', checkpoint)
  playerApi().then(YT => {
    if (!frame.isConnected) return
    player = new YT.Player(frame, { events: {
      onReady() { if (frame.isConnected) notify({ type:'ready' }) },
      onStateChange,
      onError() { if (frame.isConnected) notify({ type:'error' }) },
    } })
  }).catch(() => {})
  return {
    restart() {
      started = false
      player.seekTo(0, true)
      player.playVideo()
    },
    dispose() {
      stop()
      document.removeEventListener('visibilitychange', flush)
      window.removeEventListener('pagehide', checkpoint)
      player?.destroy()
      frame.remove()
    },
  }
}
