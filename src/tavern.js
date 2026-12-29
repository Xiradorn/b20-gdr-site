// Coordinates are in the 1672 × 941 painting. Only its illuminated left
// portion needs a canvas. The frame carries camera motion for both layers.
export function mountTavern(frame, motion) {
  const image = frame.querySelector('img')
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  canvas.setAttribute('aria-hidden','true')
  canvas.style.cssText = 'position:absolute;pointer-events:none;mix-blend-mode:screen'
  frame.append(canvas)

  const width = 892, height = 932
  let focusX, focusY, frameTop, frameHeight, frameWidth
  function align() {
    const w = image.clientWidth, h = image.clientHeight
    const [x,y] = getComputedStyle(image).objectPosition.split(' ').map(parseFloat)
    const scale = Math.max(w/1672,h/941)
    // The entrance camera tracks the die in the cropped painting.
    frameTop = frame.parentElement.offsetTop
    frameHeight = h
    frameWidth = w
    focusX = 421*scale + (w-1672*scale)*x/100 - w/2
    focusY = 365*scale + (h-941*scale)*y/100 - h/2
    const pixels = Math.min(1.1, scale*devicePixelRatio)
    canvas.width = Math.round(width*pixels)
    canvas.height = Math.round(height*pixels)
    canvas.style.width = width*scale+'px'
    canvas.style.height = height*scale+'px'
    canvas.style.left = (w-1672*scale)*x/100+'px'
    canvas.style.top = (h-941*scale)*y/100+'px'
    ctx.setTransform(canvas.width/width,0,0,canvas.height/height,0,0)
    ctx.globalCompositeOperation = 'lighter'
  }

  const light = ctx.createRadialGradient(0,0,0,0,0,1)
  light.addColorStop(0,'#fffada')
  light.addColorStop(.14,'#ffc471de')
  light.addColorStop(.4,'#ff8b3180')
  light.addColorStop(1,'#ff7c1600')
  function glow(x,y,rx,ry,alpha) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(rx,ry)
    ctx.globalAlpha = alpha
    ctx.fillStyle = light
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }

  // Occlude the far halves of the trails behind the illustrated die.
  const behind = new Path2D('M-100 -100H100V100H-100Z M-21 -10L-2 -24 18 -15 22 7 3 24 -21 11Z')
  function orbit(t, direction, radius) {
    const a = t*(1.55+direction*.29)+direction*2
    const b = radius*(.31+.095*Math.sin(.82*t+direction))
    const x = radius*Math.cos(a), y = b*Math.sin(a)
    ctx.save()
    ctx.translate(421,365)
    if (Math.sin(a-.8)<0) ctx.clip(behind,'evenodd')
    ctx.rotate(.17+direction*.44+.26*Math.sin(.65*t))
    ctx.scale(direction,1)
    const tail = ctx.createLinearGradient(radius*Math.cos(a-1.6),b*Math.sin(a-1.6),x,y)
    tail.addColorStop(0,'#ffa43500')
    tail.addColorStop(.68,'#ffb34198')
    tail.addColorStop(1,'#fff3ba')
    ctx.strokeStyle = tail
    ctx.lineWidth = 1.15+.45*Math.sin(a)
    ctx.beginPath()
    ctx.ellipse(0,0,radius,b,0,a-1.6,a)
    ctx.stroke()
    glow(x,y,15,15,.74)
    glow(x,y,8,2,1)
    glow(x,y,2,8,1)
    ctx.restore()
  }

  function spell(t) {
    const pulse = .5+.5*Math.sin(2.4*t)
    glow(421,365,90,90,.18+.21*pulse)
    glow(392,459,76,45,.11+.12*pulse)
    glow(419,345,15,10,.2+.6*pulse**6)
    orbit(t,1,55)
    orbit(t,-1,45)
    // Two counter-winding currents rise out of the palm.
    for (let i=0; i<42; i++) {
      const age = (i*.618+t*(.24+.07*Math.sin(i)))%1
      const theta = age*8*(i%2 ? 1 : -1)+i*2.7
      const z = Math.cos(theta)
      const x = 392+58*age+(17+age*38+11*Math.sin(i*42))*Math.sin(theta)
      const y = 461-194*age+z*9
      if (z<0 && Math.hypot(x-421,y-365)<23) continue
      const size = 4+2*z+Math.sin(i)
      const shine = .64+.36*Math.sin(6*t+i)
      glow(x,y,size,size,shine*Math.sin(Math.PI*age))
    }
  }

  function route(t) {
    const progress = t%10
    if (progress>7) return
    const end = Math.min(1,progress/4.5)
    const fade = Math.min(1,progress*3,7-progress)
    const pathY = u => 767+9*Math.sin(10*u-2)+5*Math.sin(17*u+1)
    for (let i=0; i<=32*end; i++) {
      const u = i/32
      const r = i%32 === 0 ? 10 : 4
      glow(516+289*u,pathY(u),1.65*r,r,fade*(.62+.35*Math.exp(-20*(end-u))))
    }
    glow(516+289*end,pathY(end),17,11,.95*fade)
    glow(516+289*end,pathY(end),3,18,.9*fade)
  }

  let visible = false, revealed = false, reduced = motion.matches, tick = 0, last = 0, time = 0
  function resume() {
    canvas.style.display = reduced ? 'none' : ''
    if (revealed && visible && image.naturalWidth && !reduced && !document.hidden && !tick) tick = requestAnimationFrame(render)
  }
  function render(now) {
    tick = 0
    if (!revealed || !visible || reduced || document.hidden || document.querySelector('dialog[open]')) return
    time += Math.min(60,now-last)/1000
    last = now
    ctx.clearRect(0,0,width,height)
    const flame = .66+.13*Math.sin(time*5)+.1*Math.sin(time*13)+.08*Math.sin(time*19)
    glow(181,699,115,128,flame*.63)
    glow(180+3*Math.sin(time*8),681,17,50,flame*.85)
    glow(326,733,34,113,flame*.3)
    glow(457,125,94,105,.25+.07*Math.sin(time*7)+.03*Math.sin(time*16))
    spell(time)
    route(time)
    tick = requestAnimationFrame(render)
  }
  new ResizeObserver(align).observe(image)
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    resume()
  }).observe(frame)
  motion.addEventListener('change',() => {
    reduced = motion.matches
    resume()
  })
  image.addEventListener('load',resume,{ once: true })
  document.addEventListener('visibilitychange',resume)
  document.addEventListener('close',resume,true)
  const visual = frame.parentElement
  function ease(ratio) {
    const t = Math.min(1, Math.max(0, (.5-ratio)/.44))
    return t*t*(3-2*t)
  }
  return (radius, view, zoom, drift, open) => {
    // The sticky scene can intersect the viewport behind a closed aperture.
    if (revealed !== open) {
      revealed = open
      if (open) resume()
    }
    if (!frameHeight || !radius || radius >= Math.max(innerWidth,view)/2) {
      visual.style.translate = ''
      return
    }
    const tx = (innerWidth-frameWidth)/2 - zoom*focusX
    const ty = (view-frameHeight)/2 - frameTop - zoom*(focusY+drift*frameHeight/100)
    visual.style.translate = tx*ease(radius/innerWidth)+'px '+ty*ease(radius/view)+'px'
  }
}
