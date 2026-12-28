import { makeSealPainter } from './brand.js'

// The small canvas shares the logo's icosahedron. Only the rings keep moving
// after the die has landed, even on a slow connection.
function castDie(holder, orbit, landing) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 384
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const paint = makeSealPainter(ctx)
  ctx.setTransform(5,0,0,5,192,192)
  holder.replaceChildren(canvas)
  let frame
  function spin() {
    // Use the same timeline as the first visible frame of the compass.
    const t = Math.min(1, (orbit.currentTime || 0)/landing)
    const turn = t*t*(3-2*t)
    ctx.clearRect(-38.4,-38.4,76.8,76.8)
    paint(turn*Math.PI*2)
    if (t < 1) frame = requestAnimationFrame(spin)
  }
  spin()
  return () => cancelAnimationFrame(frame)
}

function kindle(sky) {
  const sparks = document.createDocumentFragment()
  for (let i=0; i<(innerWidth < 600 ? 32 : 68); i++) {
    const spark = document.createElement('i')
    spark.style.left = Math.random()*100+'%'
    spark.style.top = Math.random()*112+'%'
    spark.style.animationDelay = -Math.random()*4+'s'
    sparks.append(spark)
  }
  sky.append(sparks)
}

export async function playIntro() {
  const intro = document.querySelector('#prologue')
  if (!intro || intro.hidden) {
    intro?.remove()
    return
  }
  const { signal } = intro.playback
  let stop
  try {
    const orbit = intro.querySelector('.orbit-spark').getAnimations()[0]
    const last = intro.querySelector('.insignia > g:last-child').getAnimations()[0]
    // Land on 20 as the sixth emblem lights up.
    stop = castDie(intro.querySelector('.omen'), orbit, last.effect.getTiming().delay)
    kindle(intro.querySelector('.constellation'))

    // Let the six emblems light up while the first scene decodes. The inline
    // guard also handles cancellation before this module has downloaded.
    const scene = Promise.allSettled([
      last.finished,
      document.querySelector('.painting').decode(),
      document.fonts.load('600 64px "Cormorant Garamond"'),
      document.fonts.load('700 36px Cinzel'),
      document.fonts.load('500 16px Manrope'),
    ])
    await Promise.race([scene, new Promise(resolve => signal.addEventListener('abort', resolve))])
    if (!signal.aborted) {
      intro.classList.add('leaving')
      setTimeout(() => intro.remove(), 680)
    }
  } catch {
    // A browser missing one of the animation APIs can enter immediately.
    intro.remove()
  } finally {
    stop?.()
    intro.playback.abort()
  }
}
