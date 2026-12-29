import { sceneLights } from './scene-lights.js'
import { worldDepth } from './world-depth.js'
import { frameBudget } from './frame-budget.js'

// On phones the entire painting fits in the same canvas. Cache the two
// gradients at the exact output size, using the CSS stops of the static
// fallback. Their percentages refer to the full slide, including its text.
function makeWash(canvas,style,aspect) {
  const mask = document.createElement('canvas')
  const w = mask.width = canvas.width, h = mask.height = canvas.height
  const brush = mask.getContext('2d')
  if (!brush) return
  for (const axis of ['x','y']) {
    const fill = brush.createLinearGradient(0,0,axis==='x' ? w : 0,axis==='y' ? h/aspect : 0)
    const stops = style.getPropertyValue('--wash-'+axis)
    if (!stops) return
    for (const stop of stops.split(',')) {
      const [color,position] = stop.trim().split(/\s+/)
      fill.addColorStop(parseFloat(position)/100,color)
    }
    brush.fillStyle = fill
    brush.fillRect(0,0,w,h)
  }
  return mask
}

// Move one layer between paintings at zero opacity, inside the parallax
// wrapper but outside the slowly zooming surface.
export function mountClimate(rail, motion) {
  const canvas = document.createElement('canvas')
  canvas.className = 'weather'
  canvas.setAttribute('aria-hidden','true')
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const lights = sceneLights(ctx)
  const depth = worldDepth(rail,ctx)
  const budget = frameBudget()
  canvas.dataset.quality = '0'

  const { cos, sin, PI } = Math
  const clamp = n => Math.min(1, Math.max(0, n))
  const particles = Array.from({ length: 180 }, () => ({
    x: Math.random(), y: Math.random(), depth: Math.random(), phase: Math.random(),
  }))
  const sigils = [
    'M0 -9V9M-4 -1L0 -6L4 -1L0 4Z',
    'M-4 -6L0 0L4 -6M0 -9V9M-3 6L0 3L3 6',
    'M0 9V-8L5 -2L-5 5M-4 -5L4 6',
    'M-5 5L0 -9L5 5ZM0 1V9M-4 -4H4',
  ].map(path => new Path2D(path))
  const petal = new Path2D('M-8 2Q-8 -8 0 -5C4 -8 12 -5 7 3Q4 7 -8 2')
  const fold = new Path2D('M-8 2Q3 4 8 -2Q8 9 -8 2')
  function gradient(center, edge, hot = false) {
    const fill = ctx.createRadialGradient(0,0,0,0,0,1)
    fill.addColorStop(0,center)
    if (hot) {
      fill.addColorStop(.09,center)
      fill.addColorStop(.23,edge + 'aa')
      fill.addColorStop(.45,edge + '40')
    }
    fill.addColorStop(1,edge + '00')
    return fill
  }
  const gold = gradient('#fff8cb','#ffa326',true)
  const green = gradient('#f1ffbd','#37ffbd',true)
  const mist = gradient('#d0e6fc','#528db1')
  const smoke = gradient('#db324e','#60051c')
  const flame = gradient('#fff3bc','#ff7014',true)

  let w, h, ratio, small, aspect, view, time = 0, fade = 1
  let level = 0, density = 1
  // Keep the eye line clear even when the wind blows particles over a face.
  function distanceFromFace(x,y) {
    const dx = (x-(small ? .54 : .72))*(small ? 5 : 10)
    const dy = (y-.28)*5
    return .1+.9*clamp(dx*dx+dy*dy)
  }
  function locate(x,y,sx,sy,angle,alpha,z = 0) {
    const c = cos(angle)*ratio, s = sin(angle)*ratio
    ctx.setTransform(c*sx,s*sx,-s*sy,c*sy,
      x*w*ratio+view.nearX*scale*z,y*h*ratio+view.nearY*scale*z)
    ctx.globalAlpha = clamp(alpha)*fade
  }
  function glow(fill,x,y,rx,ry,angle,alpha,z) {
    if (alpha*fade<.003) return
    locate(x,y,rx,ry,angle,alpha,z)
    ctx.fillStyle = fill
    ctx.fillRect(-1,-1,2,2)
  }

  // Slow horizontal eddies at different depths, beneath the sharp foreground.
  function haze(fill,alpha) {
    const count = 12*density
    for (let i=0;i<count;i++) {
      const {x,y,depth} = particles[i]
      const u = (x + time*(.016+.015*depth))%1
      glow(fill,1-u,.47+.29*y+.035*sin(8*u+i),w*(.16+.2*depth),
        h*(.028+.052*y),.13*sin(time*.29+i),alpha*sin(PI*u)*clamp(count-i)/density)
    }
  }

  function dnd() {
    const count = (small ? 42 : 86)*density
    for (let i=0;i<count;i++) {
      const {x,y,depth,phase} = particles[i]
      const u = (phase+time*(.05+.066*depth))%1
      const px = x+.034*sin(9*u+i)
      const py = .88-.84*u+.038*cos(11*u+7*y)
      const size = 3+depth**3*9
      const shine = sin(PI*u)*(.68+.32*sin(4*time+i))*(small || x>.45 ? 1 : .45)
      glow(gold,px,py,size,size*(1+depth*.7),.7,shine*distanceFromFace(px,py)*clamp(count-i),depth*depth)
    }
    ctx.strokeStyle = '#ffdf91'
    ctx.lineWidth = 1.15
    for (let i=0;i<8;i++) {
      const u = (time*.102+i/8)%1
      const side = i%2 ? 1 : -1
      const x = (small ? .54 : .725) + side*(small ? .35 : .187) + .038*sin(7*u+i)
      const y = .77-.66*u
      const size = (small ? .72 : 1.02)+.21*sin(i)
      const light = sin(PI*u)**3*(.62+.23*cos(i+time*2))
      glow(gold,x,y,21,30,0,light*.4)
      locate(x,y,size,size,.24*sin(i+time),light)
      ctx.stroke(sigils[i%sigils.length])
    }
  }

  function vampire() {
    haze(smoke,.10)
    for (let i=0;i<(small ? 11 : 23);i++) {
      const { x,depth,phase } = particles[i]
      const u = (phase + time*(.055+.065*depth))%1
      const turn = time*(1.15+depth*1.6)+i
      const size = .32+1.15*depth*depth
      const left = .03+x*1.14-u*.23+.042*sin(turn)
      const top = .03+.86*u+.026*sin(turn*1.4)
      // Foreshortening and a darker reverse side as each petal tumbles.
      locate(left,top,size,size*cos(turn),turn*.64,
        sin(PI*u)*distanceFromFace(left,top)*(small || left>.44 ? .95 : .35),depth*depth)
      ctx.fillStyle = cos(turn)>0 ? '#cf1339' : '#810c29'
      ctx.fill(petal)
      ctx.fillStyle = '#ff555d'
      ctx.fill(fold)
    }
  }

  function dishonored() {
    haze(mist,.075)
    ctx.fillStyle = '#0c1820'
    for (let i=0;i<6;i++) {
      const u = ((time+14-i*.48)%14)/9
      if (u>1) continue
      const phase = i+time*(16+i*.62)
      const wing = sin(phase)*(.55+.35*sin(time*2+i))
      const x = (small ? .49 : .65) - u*(small ? .55 : .32)
      const y = .46-.27*u-.11*sin(PI*u)+.054*sin(i*1.69)+.008*sin(phase*.23)
      const span = (small ? 4 : 6) + 4*u + sin(i*29)
      locate(x,y,span,span,.34+.21*sin(time+i),.86*clamp(6*u)*clamp(6*(1-u)),u*.38)
      ctx.beginPath()
      ctx.moveTo(-1,-wing)
      ctx.quadraticCurveTo(-.56,-.56-.34*wing,0,-.12)
      ctx.quadraticCurveTo(.47,-.43-.45*wing,1,-wing)
      ctx.quadraticCurveTo(.5,-.21-.34*wing,.05,.22)
      ctx.lineTo(-.12,.34)
      ctx.quadraticCurveTo(-.44,-.31-.33*wing,-1,-wing)
      ctx.fill()
    }
  }

  function cyberpunk() {
    // Group rain by depth so each layer costs just one stroke.
    ctx.setTransform(ratio,0,0,ratio,0,0)
    const count = (small ? 84 : particles.length)*density
    for (let layer=0;layer<3;layer++) {
      ctx.strokeStyle = layer===1 ? '#ff8ac6' : '#a9efff'
      ctx.globalAlpha = (.36-layer*.055)*fade
      ctx.lineWidth = .75+.27*layer
      ctx.beginPath()
      const length = 9+layer*11
      for (let i=layer;i<count;i+=3) {
        const {x,phase,depth} = particles[i]
        const u = (phase + time*(.52+layer*.37+depth*.23))%1
        const left = x*(w+h*.123)-u*h*.123+view.nearX*layer*.43
        const top = u*(h*.89+length)-length
        ctx.moveTo(left,top)
        const streak = length*clamp(count-i)
        ctx.lineTo(left-.123*streak,top+streak)
      }
      ctx.stroke()
    }
    const pulse = (time%6)/.38
    if (pulse>1) return
    ctx.globalAlpha = .24*sin(PI*pulse)*fade
    for (let i=0;i<8;i++) {
      ctx.fillStyle = i%2 ? '#f472b2' : '#68edff'
      const x = (i<4 ? .88 : .43)+.028*sin(i*6.9+pulse*5)
      ctx.fillRect(w*x,h*(i<4 ? .42 : .58)+3*i,w*.08*sin(i*7.5),i%3+1)
    }
  }

  function werewolf() {
    haze(mist,.044)
    const count = (small ? 19 : 41)*density
    for (let i=0;i<count;i++) {
      const {x,y,depth,phase} = particles[i]
      const t = time*(.45+depth*.6)+phase*21
      const size = 6+13*depth**3
      const pulse = .07+.93*(.5+.5*cos(t*2.7))**3
      const px = x+.043*sin(t), py = .27+y*.47+.07*sin(1.6*t)
      glow(green,px,py,size,size,0,pulse*distanceFromFace(px,py)*clamp(count-i),depth*depth)
    }
  }

  function hunter() {
    const light = .61+.10*sin(time*13)+.14*sin(time*7)
    const origin = small ? .18 : .54
    glow(flame,origin,.53,w*.21,h*.27,-.1,light*.39)
    glow(gold,origin-.08,.8,w*.17,h*.076,-.26,light*.38)
    const count = (small ? 39 : 74)*density
    for (let i=0;i<count;i++) {
      const {x,depth,phase} = particles[i]
      const u = (phase + time*(.089+.22*depth))%1
      const px = origin+.37*(x-.5)-.14*u+.023*sin(14*u+i)
      const y = .88-.66*u
      const size = 5+depth*6
      const heat = clamp(1.5-u*2.5)
      glow(flame,px,y,size*.68,size*(1+1.6*heat),-.48+.55*sin(11*u+i),
        sin(PI*u)*(.58+heat*light)*clamp((1-u)*2)*clamp(count-i),depth*depth)
    }
  }

  const worlds = { dnd, vampire, dishonored, cyberpunk, werewolf, hunter }
  let current, target, painting, art, scale, left, top, wash, scene
  let frame = 0, last = 0, visible = false, shaded = false
  function shade(active) {
    if (shaded === active) return
    shaded = active
    scene.classList.toggle('shaded',active)
  }
  function clear() {
    shade(false)
    ctx.resetTransform()
    ctx.clearRect(0,0,canvas.width,canvas.height)
  }
  function activate() {
    current = target
    shade(false)
    scene = painting.parentElement
    painting.append(canvas)
    const layer = painting.querySelector('.world-art')
    art = getComputedStyle(layer)
    depth.select(current,layer,art)
    time = 0
  }
  function render(now) {
    frame = requestAnimationFrame(render)
    const load = budget.sample(now)
    if (load!==level) {
      level = load
      canvas.dataset.quality = String(level)
    }
    // Let a slightly early 60 Hz callback through. A hard 14 ms cutoff
    // turns a 13/20 ms pair into a single 33 ms step on a busy display.
    if (last && now-last < 11) return
    const dt = last ? Math.min(48,now-last)/1000 : 1/60
    last = now
    time += dt
    // Keep trajectories and clocks intact. Gradually fade the outer part
    // of each particle pool instead of reseeding the scene on quality changes.
    density += (1-.19*level-density)*(1-Math.exp(-dt*5))
    if (small && wash===undefined) wash = makeWash(canvas,art,aspect) ?? null
    if (target!==current) {
      fade = Math.max(0,fade-dt*6)
      if (!fade) activate()
    } else fade = Math.min(1,fade+dt*4)
    if (!fade) return clear()
    // In portrait the opaque landscape replaces every pixel of the last
    // frame. Keep the transparent overlay clear while loading or rotated.
    if (!small || !view?.image) clear()
    // Zoom only the registered details around the same 72% 20% origin as
    // the CSS artwork. Resampling the whole canvas each frame stalls Chromium.
    const zoom = parseFloat(art.scale) || 1
    const x = left*zoom+canvas.width*.72*(1-zoom)
    const y = top*zoom+canvas.height*.2*(1-zoom)
    view = depth.project(time,dt,fade,level,x,y,scale*zoom)
    lights(current,time,fade,view)
    worlds[current]()
    // During a swipe the painting translates independently of its caption.
    // Let CSS keep the shadow fixed behind the text until it settles.
    if (wash && view.image && !canvas.parentElement.style.transform) {
      ctx.resetTransform()
      ctx.globalAlpha = 1
      ctx.drawImage(wash,0,0)
      shade(true)
    } else shade(false)
  }
  function sync() {
    if (!visible || !w || !h || motion.matches || document.hidden || document.querySelector('dialog[open]')) {
      cancelAnimationFrame(frame)
      frame = last = 0
      budget.reset()
      // The outgoing painting can slide off the rail before its fade
      // finishes. Move the canvas so the observer can see the new one.
      if (current!==target) {
        clear()
        activate()
        fade = 0
      }
      if (motion.matches) {
        depth.reset()
        clear()
      }
    } else if (!frame) {
      frame = requestAnimationFrame(render)
    }
  }
  new ResizeObserver(([entry]) => {
    const { width, height } = entry.contentRect
    w = width
    h = height
    budget.reset()
    small = h < rail.clientHeight - 1
    aspect = h/rail.clientHeight
    // Keep portrait detail at native CSS resolution through 1440 × 830.
    ratio = Math.min(devicePixelRatio,1.35,Math.sqrt((w<=760 ? 420000 : 1200000)/Math.max(1,w*h)))
    canvas.width = Math.round(w*ratio)
    canvas.height = Math.round(h*ratio)
    shade(false)
    wash = undefined
    // Match CSS background-size: cover at its actual background-position.
    // All six paintings are 1672 × 941, traced at a width of 860 units.
    const artHeight = 860*941/1672
    scale = Math.max(canvas.width/860,canvas.height/artHeight)
    left = (canvas.width-860*scale)*parseFloat(art.backgroundPositionX)/100
    top = (canvas.height-artHeight*scale)*parseFloat(art.backgroundPositionY)/100
    if (w && h) depth.fit(aspect,scale,left)
    sync()
  }).observe(canvas)
  // On phones the painting ends well before the controls. Stop as soon
  // as the art leaves the viewport, before the book starts animating.
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    sync()
  }).observe(canvas)
  motion.addEventListener('change',sync)
  document.addEventListener('visibilitychange',sync)
  const dialogs = new MutationObserver(sync)
  for (const modal of document.querySelectorAll('dialog')) dialogs.observe(modal,{ attributeFilter:['open'] })
  return (id, paint) => {
    target = id
    painting = paint
    if (!frame) {
      clear()
      activate()
    }
  }
}
