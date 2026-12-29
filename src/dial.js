// Brass astrolabe engraved with 12 divisions and their subdivisions.
// The same construction repeats around the D20 in the final chapter.
export function makeDial() {
  const ring = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  ring.setAttribute('viewBox', '-320 -320 640 640')
  ring.setAttribute('aria-hidden', 'true')
  ring.classList.add('dial')
  // Rotate a single engraved path. Giving each tick its own transform
  // forces a whole SVG subtree to be restyled during a touch scroll.
  const marks = Array.from({length: 120}, (_, i) => {
    const major = i % 10 === 0
    const mid = i % 5 === 0
    const angle = i*Math.PI/60
    const c = Math.cos(angle), s = Math.sin(angle)
    const at = (x,r) => (c*x+s*r).toFixed(3)+' '+(s*x-c*r).toFixed(3)+' '
    const tick = 'M'+at(0,288)+at(0,major ? 264 : mid ? 272 : 281)
    if (!major) return tick
    return tick+'M'+at(0,316)+at(6,298)+at(0,292)+at(-6,298)+'Z'
      +'M'+at(0,245)+at(8,222)+at(0,179)+at(-8,222)+'Z'
  }).join('')
  ring.innerHTML = `<g stroke="currentColor" fill="none" stroke-width="1">
    ${[288,279,259,245,197,158,150,106].map(radius => '<circle r="' + radius + '"/>').join('')}
    <path class="gears" d="${marks}"/>
    <path d="M0 -197 171 99H-171Z M0 197 171 -99H-171Z"/>
    <path d="M0 -150 130 -75V75L0 150 -130 75V-75Z M0 -150 130 75H-130Z M0 150 130 -75H-130Z"/>
    <circle r="82" stroke-dasharray="2 7"/>
    <path d="m0 -66 12 54 54 12-54 12L0 66-12 12-66 0-12 -12Z"/>
  </g>`
  return ring
}

// A thin band of sparks marks the moving edge of the aperture. Its centre
// follows the visible part of the stage, including on short landscape screens.
export function makeHalo(stage) {
  const canvas = document.createElement('canvas')
  canvas.className = 'threshold'
  canvas.setAttribute('aria-hidden','true')
  const ctx = canvas.getContext('2d')
  if (!ctx) return { update() {}, draw() {} }
  stage.append(canvas)
  const tau = 2*Math.PI
  const dust = Array.from({length:132},() => ({
    phase: Math.random(), direction: Math.random()*tau,
    depth: Math.random(), speed: .32+Math.random()*.55,
  }))
  const spark = ctx.createRadialGradient(0,0,0,0,0,1)
  spark.addColorStop(0,'#fffada')
  spark.addColorStop(.21,'#ffc450')
  spark.addColorStop(.32,'#ffb34a80')
  spark.addColorStop(1,'#ff8b1500')
  let width, height, center, edge, progress, scale, live = false

  function update(w,h,view,radius,travel) {
    live = travel > .25 && travel < .91 && radius > 1
    canvas.hidden = !live
    if (!live) return
    if (w !== width || h !== height) {
      width = w
      height = h
      // The soft halo surrounds the sharp, separately rendered engraving.
      const phone = w<=760 || (h<=600 && matchMedia('(pointer:coarse)').matches)
      scale = Math.min(1.75,devicePixelRatio,Math.sqrt((phone ? 490000 : 1500000)/(w*h)))
      canvas.width = Math.round(width*scale)
      canvas.height = Math.round(height*scale)
    }
    center = height-view/2
    edge = radius
    progress = travel
  }

  function draw(time) {
    if (!live) return
    ctx.setTransform(scale,0,0,scale,0,0)
    ctx.clearRect(0,0,width,height)
    ctx.translate(width/2,center)
    ctx.globalCompositeOperation = 'lighter'
    const power = Math.min(1,edge/65,(.91-progress)*10)
    const spread = Math.max(12, Math.min(42,edge*.18))
    const gold = ctx.createRadialGradient(0,0,edge,0,0,edge+spread)
    gold.addColorStop(0,'#ffe7a9')
    gold.addColorStop(.08,'#fbb03f91')
    gold.addColorStop(.31,'#ff9b3530')
    gold.addColorStop(1,'#ff6c1100')
    ctx.globalAlpha = power
    ctx.strokeStyle = gold
    ctx.lineWidth = spread
    ctx.beginPath()
    ctx.arc(0,0,edge+spread/2,tau,2*tau)
    ctx.stroke()
    ctx.strokeStyle = '#fff4bd'
    ctx.lineWidth = 1.75
    ctx.beginPath()
    ctx.arc(0,0,edge+1,0,tau)
    ctx.stroke()
    ctx.fillStyle = spark
    for (const mote of dust) {
      const t = (time*mote.speed + mote.phase + progress*2)%1
      const angle = progress*3.8 + mote.direction + t*(.12+mote.depth*.4)
      const r = edge+1+t*t*spread*(1.4+3.3*mote.depth)
      const size = 1.6+4*mote.depth
      const x = Math.cos(angle)*r, y = Math.sin(angle)*r
      if (Math.abs(x)>width/2+size*2 || y < -center-size*2 || y>height-center+size*2) continue
      ctx.save()
      ctx.translate(x,y)
      ctx.rotate(angle-.75)
      ctx.scale(size,size*1.85)
      ctx.globalAlpha = power*Math.sin(t*Math.PI)
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
    }
    for (let i=0; i<3; i++) {
      const rot = (time*.88 + progress*6 + i*tau/3)
      ctx.save()
      ctx.rotate(rot)
      ctx.translate(edge+3,0)
      ctx.scale(18,45)
      ctx.globalAlpha = power*.88
      ctx.fillRect(-1,-1,2,2)
      ctx.restore()
    }
  }
  return { update, draw }
}
