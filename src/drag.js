// Mouse only. Leave wheel, trackpad, touch and keyboard scrolling to the
// browser, including its axis lock and normal vertical page scrolling.
export function bindDrag(track, settle) {
  let drag, skipClick = false
  track.addEventListener('pointerdown', event => {
    skipClick = false
    if (event.pointerType !== 'mouse' || event.button !== 0 || !event.isPrimary
      || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
    drag = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      left: track.scrollLeft, lastX: event.clientX, time: event.timeStamp,
      speed: 0, active: false,
    }
  })

  track.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return
    const dx = drag.x - event.clientX
    if (!drag.active) {
      const dy = Math.abs(event.clientY - drag.y)
      if (Math.max(Math.abs(dx),dy) < 7) return
      if (Math.abs(dx) < dy*1.25 || !(event.buttons & 1)) {
        drag = null
        return
      }
      track.setPointerCapture(event.pointerId)
      drag.active = skipClick = true
      track.classList.add('dragging')
    }
    const dt = Math.max(1,event.timeStamp - drag.time)
    const velocity = (drag.lastX - event.clientX) / dt
    drag.speed += (velocity - drag.speed) * (1-Math.exp(-dt/45))
    drag.lastX = event.clientX
    drag.time = event.timeStamp
    track.scrollLeft = drag.left + dx
  })

  function release(event) {
    if (drag?.id !== event.pointerId) return
    if (drag.active) {
      const speed = event.type === 'pointerup' ? drag.speed * Math.exp((drag.time-event.timeStamp)/50) : 0
      const left = track.scrollLeft
      track.classList.remove('dragging')
      settle(left,speed)
    }
    drag = null
  }
  track.addEventListener('pointerleave', () => { if (!drag?.active) drag = null })
  track.addEventListener('pointerup', release)
  track.addEventListener('pointercancel', release)
  track.addEventListener('lostpointercapture', release)
  track.addEventListener('click', event => {
    if (!skipClick || event.detail === 0) return
    skipClick = false
    event.preventDefault()
    event.stopPropagation()
  }, true)
}
