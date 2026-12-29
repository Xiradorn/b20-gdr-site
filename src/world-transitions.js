// The join spans two slides. Keep it outside the clipped rail and under the
// controls. No dedicated clock: native scroll or the outgoing scene drives it.
export function mountCrossing(rail) {
  const layer = document.createElement('canvas')
  layer.className = 'world-crossing'
  layer.setAttribute('aria-hidden','true')
  layer.hidden = true
  rail.parentElement.insertBefore(layer,rail.parentElement.querySelector('.world-console'))
  const ctx = layer.getContext('2d')
  if (!ctx) return () => {}
  const paint = worldTransitions(ctx)
  let w, h
  new ResizeObserver(([entry]) => {
    w = entry.contentRect.width
    h = entry.contentRect.height
    layer.hidden = true
    layer.style.height = h+'px'
  }).observe(rail.querySelector('.world-paint'))
  return (from,to,progress,direction) => {
    if (!w || !h || !from || !to || progress<=.001 || progress>=.999) {
      layer.hidden = true
      return
    }
    const ratio = Math.min(devicePixelRatio,1.22,Math.sqrt(540000/(w*h)))
    if (layer.width!==Math.round(w*ratio)) layer.width = Math.round(w*ratio)
    if (layer.height!==Math.round(h*ratio)) layer.height = Math.round(h*ratio)
    layer.hidden = false
    ctx.setTransform(layer.width/w,0,0,layer.height/h,0,0)
    ctx.clearRect(0,0,w,h)
    paint(from,to,progress,direction,w,h)
  }
}

// A travelling current along the join of two paintings. Both its position and
// the age of each particle come from the rail, so dragging back retraces it.
export function worldTransitions(ctx) {
  const { sin, cos, PI } = Math
  const clamp = value => Math.max(0,Math.min(1,value))
  const petal = new Path2D('M-10 2Q-8 -8 -2 -5C5 -10 12 -5 8 2Q3 9 -10 2')
  const curl = new Path2D('M-10 2Q2 5 8 -2Q7 9 -10 2')
  const star = new Path2D('M0 -12L.85 -.93L7 0L.85 .93L0 12L-.85 .93L-7 0L-.85 -.93Z')
  function glow(color,core = color) {
    const fill = ctx.createRadialGradient(0,0,0,0,0,1)
    fill.addColorStop(0,core)
    fill.addColorStop(.24,color+'93')
    fill.addColorStop(.6,color+'30')
    fill.addColorStop(1,color+'00')
    return fill
  }
  const sparks = glow('#ff9d31','#fff9c9')
  const neon = glow('#36deff','#ebffff')
  const tones = {
    dnd: glow('#fcbf48'), vampire: glow('#b71639'), dishonored: glow('#bad6ec'),
    cyberpunk: glow('#fa33c2','#ffe1fa'), werewolf: glow('#25e4b7','#eeffca'), hunter: glow('#fb5217'),
  }
  // Vertical drift per crossing. Steam rises as petals cool, condenses into
  // rain, gathers into fireflies and lifts again as embers over the ruins.
  const drift = { dnd:-.18, vampire:.32, dishonored:-.12, cyberpunk:.65, werewolf:.03, hunter:-.5 }
  function halo(fill,rx,ry,angle,alpha) {
    ctx.save()
    ctx.rotate(angle)
    ctx.scale(rx,ry)
    ctx.globalAlpha *= alpha
    ctx.fillStyle = fill
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }
  function draw(id,spin,i,alpha) {
    if (alpha<.004) return
    ctx.save()
    ctx.globalAlpha *= alpha
    const tone = tones[id]
    if (id==='dnd') {
      halo(sparks,11,11,0,.77)
      ctx.rotate(.26*sin(spin))
      ctx.fillStyle = '#fff5c3'
      ctx.fill(star)
    } else if (id==='vampire') {
      // The lit curl and the darker reverse trade places as the petal turns.
      ctx.rotate(spin*.76)
      ctx.scale(1,cos(spin))
      ctx.fillStyle = cos(spin)>0 ? '#de193e' : '#9d0b32'
      ctx.fill(petal)
      ctx.fillStyle = '#ff6168'
      ctx.fill(curl)
    } else if (id==='dishonored') {
      halo(tone,46,22,.55*sin(spin),.22)
      ctx.translate(12*cos(spin),11*sin(spin))
      halo(tone,29,14,.62*cos(spin),.18)
    } else if (id==='cyberpunk') {
      const length = 20+8*cos(spin)
      ctx.rotate(.125)
      halo(i%2 ? neon : tone,6,length,0,.68)
      ctx.fillStyle = i%2 ? '#c1faff' : '#ff99da'
      ctx.fillRect(-.65,-length*.85,1.3,length)
    } else if (id==='werewolf') {
      halo(tone,15,15,0,.72+.26*cos(spin*2))
      halo(tone,3,3,0,1)
    } else {
      halo(tone,7,24,-.44+.25*sin(spin),.86)
      halo(sparks,2.4,8,-.52,.98)
    }
    ctx.restore()
  }

  return (from,to,progress,direction,width,height) => {
    if (progress<=0 || progress>=1 || from===to || !tones[from] || !tones[to]) return
    const left = direction<0 ? to : from
    const right = direction<0 ? from : to
    const t = direction<0 ? 1-progress : progress
    const strength = sin(PI*t)
    const seam = (1-t)*width
    const spread = Math.min(width*.16,height*.22)
    const size = Math.min(1.45,Math.max(.66,height/650))
    const count = width<=760 ? 24 : 42
    // Integrate the changing vertical velocity around the middle of the
    // crossing. Falling rain slows to a hover before its droplets glow.
    const v = t-.5
    const travel = .5*v*((1-v)*drift[left]+(1+v)*drift[right])
    ctx.save()
    ctx.globalAlpha *= strength
    for (let i=0;i<count;i++) {
      // Fixed, decorrelated phases keep individual paths stable when resized.
      const depth = i*.618034%1
      const spin = 13.9*i+t*(4+depth*3)
      const y = .04+.82*(i*.414214%1)+travel*(.62+depth)+.041*sin(spin)
      if (y<=0 || y>=.88) continue
      const edge = clamp(Math.min(y,.88-y)*8)
      const offset = .52*sin(i*7.7+v*1.6)+.28*cos(spin)
      const bend = .27*sin(10*y+3*t)+.18*cos(5*y-4*t)
      const x = seam+spread*(bend+offset+v*(.95-depth))
      const blend = clamp(.5+2.35*v+offset*.79)
      const change = blend*blend*(3-2*blend)
      const zoom = size*(.32+depth*depth*1.18)
      ctx.save()
      ctx.translate(x,y*height)
      ctx.globalAlpha *= edge*(.55+.45*depth)
      // Soft backlight at the centre of the current, behind the sharper motes.
      if (i%5===0) {
        halo(i%2 ? tones[left] : tones[right],spread*.44,height*.12,.25*sin(spin),.15)
      }
      ctx.scale(zoom,zoom)
      draw(left,spin,i,1-change)
      draw(right,spin,i,change)
      ctx.restore()
    }
    ctx.restore()
  }
}
