// Coordinates are percentages in each original portrait. Attach glints and
// the engraved arc to the painting so they track the camera at every size.
// eye x, eye y, light x, light y, highlight
const cues = {
  lioran: [50,19,43,47,'#ffca64'],
  karnival: [44,16,16,26,'#acf85d'],
  vaelith: [49,21,84,54,'#cf88ff'],
  oleg: [55,18,59.5,18.7,'#ff693b'],
  marlek: [44,22,42,32,'#91ffcc'],
  orim: [49,41,12,38,'#61c4ff'],
  cuorescuro: [52,13,85,29,'#c183ff'],
  gatto: [50,17,27,61,'#ffe7a9'],
}
const shades = {
  dravon:'#91afff', kaelvyr:'#9863ff', varkhazul:'#ff723a', velira:'#df88ff',
  kaelyth:'#cf8aff', glasya:'#ff6066', rokhan:'#83ceff', alakrhyl:'#ce87ff',
  smaug:'#b4e085', valenya:'#a2d8e6', yurash:'#84cfff', john:'#c78dff',
}

export function portraitStage(section,move) {
  const art = section.querySelector('.cast-art')
  const paint = art.querySelector('.cast-paint')
  const dust = art.querySelector('.cast-dust')
  const identity = section.querySelector('.cast-identity')
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  let visible = false, active = false, frame = 0, touch, shown, requested
  // A small fixed pool, animated by the compositor only while on screen.
  for (let i=0;i<20;i++) {
    const spark = document.createElement('i')
    spark.style.cssText = 'left:'+(i*37%100)+'%;top:'+(20+i*53%88)+'%;animation-delay:-'+i*1.71+'s;animation-duration:'+(5+i%6)+'s'
    dust.append(spark)
  }

  function fit(layer) {
    const { naturalWidth, naturalHeight } = layer.firstElementChild
    const w = art.clientWidth, h = art.clientHeight
    if (!naturalWidth || !w || !h) return
    const [eyeX,eyeY] = cues[layer.dataset.id] || [50,naturalWidth/naturalHeight>.73 ? 14 : 18]
    const owl = layer.dataset.id==='orim'
    const mobile = getComputedStyle(section).getPropertyValue('--stack-portrait').trim()==='1'
    const wide = owl ? Math.min(w*.55,h*.94) : Math.min(w*.635,h*1.24)
    const narrow = owl ? Math.min(w*1.08,h*.92) : w*1.08
    // Keep the illustration at native resolution on wide displays. Only
    // exceptionally short, square portraits need extra height to fill the stage.
    const width = Math.round(Math.max(mobile ? narrow : Math.min(wide,naturalWidth),h*naturalWidth/naturalHeight*1.05))
    const height = width*naturalHeight/naturalWidth
    const inset = mobile ? width<w : width<w*.45
    const left = mobile
      ? (inset ? (w-width)/2 : Math.min(-3,Math.max(w-width+3,w/2-width*eyeX/100)))
      : (inset ? w*.74-width*eyeX/100 : Math.max(w-width*.96,w*.70-width*eyeX/100))
    // Leave room above the wizard for the owl and above every face for the
    // mobile controls. The feathered top edge blends into the backdrop.
    const top = owl ? h*(mobile ? .055 : -.02) :
      Math.min(h*(mobile ? .1 : .13),Math.max(h*1.02-height,h*.35-height*eyeY/100))
    layer.classList.toggle('feather',top>0)
    layer.classList.toggle('inset',inset)
    layer.style.width = width+'px'
    layer.style.height = height+'px'
    layer.style.left = Math.round(left)+'px'
    layer.style.top = Math.round(top)+'px'
  }

  function followScroll() {
    frame = 0
    const box = section.getBoundingClientRect()
    const offset = (box.top+box.height/2-innerHeight/2)/(box.height+innerHeight)
    paint.style.transform = 'translate3d(0,'+(-offset*52).toFixed(2)+'px,0)'
  }
  function queue() {
    if (active && !frame) frame = requestAnimationFrame(followScroll)
  }
  function sync() {
    active = visible && !reduce.matches && !document.hidden && !document.querySelector('dialog[open]')
    section.classList.toggle('playing',active)
    if (active) queue()
    else {
      cancelAnimationFrame(frame)
      frame = 0
      if (reduce.matches) {
        paint.style.transform = art.style.transform = ''
        identity.getAnimations({subtree:true}).forEach(animation => animation.cancel())
      }
    }
  }
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (visible) section.classList.add('arrived')
    sync()
  })
  visibility.observe(section)
  const modals = new MutationObserver(sync)
  for (const modal of document.querySelectorAll('dialog')) modals.observe(modal,{attributes:true,attributeFilter:['open']})
  new ResizeObserver(() => {
    for (const layer of paint.children) fit(layer)
    queue()
  }).observe(art)
  addEventListener('scroll',queue,{passive:true})
  reduce.addEventListener('change',sync)
  document.addEventListener('visibilitychange',sync)

  function show(id,src,direction) {
    if (requested?.dataset.id===id) return
    const cue = cues[id]
    const layer = document.createElement('div')
    layer.className = 'cast-layer'
    layer.dataset.id = id
    layer.style.setProperty('--shift',direction*3+'%')
    layer.style.setProperty('--eye-x',(cue?.[0] ?? 50)+'%')
    layer.style.setProperty('--eye-y',(cue?.[1] ?? 18)+'%')
    layer.style.setProperty('--glow',cue?.[4] ?? shades[id] ?? '#efc080')
    const picture = new Image()
    picture.alt = ''
    picture.loading = visible ? 'eager' : 'lazy'
    picture.decoding = 'async'
    layer.append(picture)
    if (cue) {
      const spark = document.createElement('i')
      spark.className = 'cast-glint'
      spark.style.left = cue[2]+'%'
      spark.style.top = cue[3]+'%'
      layer.append(spark)
    }
    const halo = document.createElement('div')
    halo.className = 'cast-halo'
    halo.innerHTML = '<svg aria-hidden="true"><use href="#cast-orbit"/></svg>'
    layer.append(halo)

    // Keep the last complete painting behind the incoming layer. A late
    // image decode must never replace a more recent swipe.
    for (const prior of [...paint.children]) if (prior!==shown) prior.remove()
    requested = layer
    paint.prepend(layer)
    picture.addEventListener('load',async () => {
      try { await picture.decode() } catch { if (!picture.naturalWidth) return }
      if (requested!==layer) return
      fit(layer)
      section.style.setProperty('--glow',layer.style.getPropertyValue('--glow'))
      const previous = shown
      shown = layer
      layer.classList.add('ready')
      if (previous && active) {
        // A second swipe may arrive while the first portrait is still fading in.
        // Fade from its current opacity without restarting the camera movement.
        const fade = previous.animate([{opacity:getComputedStyle(previous).opacity},{opacity:0}],
          {duration:420,easing:'ease-out',fill:'forwards'})
        fade.finished.then(() => previous.remove(),() => previous.remove())
      } else previous?.remove()
    },{once:true})
    picture.src = src
    if (active) {
      identity.getAnimations({subtree:true}).forEach(animation => animation.cancel())
      Array.from(identity.children).forEach((el,i) => el.animate([
        {opacity:.16,transform:'translate3d('+direction*14+'px,8px,0)'},
        {opacity:1,transform:'none'},
      ],{duration:420,delay:i*40,fill:'backwards',easing:'cubic-bezier(.16,.76,.22,1)'}))
    }
  }

  art.addEventListener('pointermove',event => {
    if (!active || event.pointerType!=='mouse' || touch) return
    const x = event.clientX/innerWidth-.5, y = event.clientY/innerHeight-.5
    art.style.transform = 'translate3d('+x*14+'px,'+y*10+'px,0)'
  })
  art.addEventListener('pointerleave',() => { art.style.transform = '' })
  art.addEventListener('pointerdown',event => {
    if (!event.isPrimary || event.button!==0) { touch = null; return }
    art.setPointerCapture(event.pointerId)
    touch = event
  })
  art.addEventListener('pointercancel',() => { touch = null })
  art.addEventListener('pointerup',event => {
    if (event.pointerId!==touch?.pointerId) return
    const dx = event.clientX-touch.clientX, dy = event.clientY-touch.clientY
    touch = null
    if (Math.abs(dx)>40 && Math.abs(dx)>1.4*Math.abs(dy)) move(dx<0 ? 1 : -1)
  })
  return { show }
}
