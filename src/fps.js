// Opt-in check on a physical phone. Count the browser's animation callbacks,
// not the display refresh rate. Nothing is stored or sent elsewhere.
const meter = document.createElement('button')
meter.type = 'button'
meter.setAttribute('aria-label','Chiudi il contatore dei fotogrammi')
meter.textContent = '… FPS'
meter.className = 'fps-meter'
document.body.append(meter)

const profiles = ['Alta','Media','Leggera']
function quality() {
  const hero = document.querySelector('.hero.in-view .hero-stage')
  const art = hero || document.querySelector('.world-rail.in-view .weather')
  if (!art || document.querySelector('dialog[open]') ||
      matchMedia('(prefers-reduced-motion: reduce)').matches) return ''
  const box = art.getBoundingClientRect()
  return box.bottom>0 && box.top<innerHeight ? profiles[art.dataset.quality] || '' : ''
}

let frame, start, count
function sample(now) {
  if (start===undefined) {
    start = now
    count = 0
  } else {
    count++
    if (now-start>=1000) {
      meter.textContent = Math.round(count*1000/(now-start))+' FPS'
      meter.dataset.detail = quality()
      start = now
      count = 0
    }
  }
  frame = requestAnimationFrame(sample)
}
function sync() {
  cancelAnimationFrame(frame)
  start = undefined
  if (!document.hidden) frame = requestAnimationFrame(sample)
}
meter.addEventListener('click',() => {
  cancelAnimationFrame(frame)
  document.removeEventListener('visibilitychange',sync)
  meter.remove()
},{once:true})
document.addEventListener('visibilitychange',sync)
sync()
