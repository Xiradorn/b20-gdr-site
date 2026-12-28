// Coordinates are in the 1672 × 941 painting, shared with the dragon shader.
// Only the part between the sword and the battlements needs a drawing surface.
const tau = 2*Math.PI
const clamp = t => Math.max(0, Math.min(1,t))
function smooth(a,b,t) {
  const x = clamp((t-a)/(b-a))
  return x*x*(3-2*x)
}

function glow(ctx,x,y,radius,alpha,stretch=1) {
  ctx.save()
  ctx.globalAlpha = clamp(alpha)
  ctx.translate(x,y)
  ctx.scale(radius,radius*stretch)
  ctx.fillRect(-1,-1,2,2)
  ctx.restore()
}

// A cast starts at the tip of the sword and passes in front of the rock.
function trail(ctx,t) {
  const u = smooth(.03,1.05,t)
  const tail = smooth(.27,1.49,t)
  const light = smooth(0,.29,t)*(1-smooth(.62,1.8,t))
  glow(ctx,1317,749,84,light*.65)
  glow(ctx,1317,749,103,light,.045)
  ctx.beginPath()
  ctx.moveTo(1254,648)
  ctx.lineTo(1317,749)
  ctx.strokeStyle = '#fff4bd'
  ctx.lineWidth = 3
  ctx.globalAlpha = light
  ctx.stroke()
  if (u <= tail) return
  // The head and tail advance independently along a cubic Bezier.
  for (let i=0; i<=48; i++) {
    const f = i/48
    const a = tail+(u-tail)*f
    const b = 1-a
    const x = 1317*b**3 + 3*1076*a*b*b + 3*810*a*a*b + 990*a**3
    const y = 749*b**3 + 3*859*a*b*b + 3*679*a*a*b + 520*a**3
    const strength = f*(1-tail)
    if (!i) { ctx.beginPath(); ctx.moveTo(x,y) }
    else ctx.lineTo(x,y)
    glow(ctx,x,y,18,strength*.16)
    if (i===48) {
      glow(ctx,x,y,54,1-tail)
      glow(ctx,x,y,22,1-tail)
    }
  }
  ctx.globalAlpha = 1-tail
  ctx.strokeStyle = '#fff2ac'
  ctx.lineWidth = 1.8
  ctx.stroke()
}

// Rotate the engraving in the plane of the shield, incline that plane towards
// the dragon and project it from a finite camera distance. The far edge contracts.
function ward(ctx,t,aim,halo) {
  const impact = smooth(1.05,1.48,t)*(1-smooth(2.55,3.55,t))
  const enter = smooth(.55,1.37,t)
  const fade = 1-smooth(2.94,4.35,t)
  const size = enter*(1+.09*Math.sin((t-1.28)*9)*impact*Math.exp(-2*Math.max(0,t-1.28)))
  if (!size || !fade) return
  ctx.save()
  ctx.translate(990-10*impact,520+4*impact)
  ctx.rotate(-.43+.06*Math.sin(t*2))
  const tilt = .88+.13*Math.cos(t*2.7)+aim*.24
  const depth = Math.sin(tilt), face = Math.cos(tilt)
  const spin = t*.34 + enter*.8
  function point(angle,r) {
    const x = Math.cos(angle)*r*size
    const y = Math.sin(angle)*r*size
    const perspective = 580 / (580 + x*depth)
    ctx.lineTo(x*face*perspective,y*perspective)
  }
  function ring(radius,start,arc=1) {
    for (let i=0; i<=80; i++) point(start+i*tau/80*arc,radius)
  }
  // The translucent disc catches the firelight before the engraving appears.
  ctx.globalAlpha = enter*fade
  ctx.beginPath()
  ring(117,0)
  ctx.fillStyle = '#261a1880'
  ctx.fill()
  ctx.strokeStyle = '#fff2b0'
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.beginPath()
  ring(125,spin,enter)
  ctx.strokeStyle = '#f6ac4a'
  ctx.lineWidth = 1
  ctx.stroke()
  ctx.beginPath()
  ring(96,-spin,enter)
  ctx.stroke()
  ctx.beginPath()
  ring(89,spin,enter)
  ctx.stroke()
  for (let i=0;i<36;i++) {
    const a = i*tau/36 + spin
    ctx.beginPath()
    point(a-.04,102)
    point(a, i%3 ? 110 : 122)
    point(a+.04,102)
    if (!(i%3)) { point(a,91); ctx.closePath() }
    ctx.strokeStyle = i%3 ? '#eec37b' : '#fff3c6'
    ctx.lineWidth = i%3 ? 1.3 : 1.9
    ctx.stroke()
  }
  ctx.globalAlpha = fade*smooth(.87,1.35,t)
  // The face and outer facets echo the D20 in the masthead.
  const north = -tau/4 + .44 - .18*(t-2)
  ctx.strokeStyle = '#ffd88d'
  ctx.lineWidth = 1.7
  ctx.beginPath()
  for (let i=0; i<=6; i++) point(north+i*tau/6,84)
  ctx.stroke()
  for (let i=0; i<3; i++) {
    const a = north+i*tau/3
    ctx.beginPath()
    point(a,84)
    point(a,52)
    point(a+tau/6,84)
    point(a+tau/3,52)
    point(a,52)
    ctx.stroke()
  }
  // Energy runs out from the impact point to the rim in successive waves.
  for (let i=0;i<3;i++) {
    const wave = clamp((t-1.12-.49*i)/.77)
    if (wave<=0 || wave>=1) continue
    ctx.globalAlpha = (1-wave)*.92
    ctx.beginPath()
    ring(22+128*wave,0)
    ctx.lineWidth = 4-3*wave
    ctx.stroke()
  }
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = halo
  glow(ctx,0,0,115,impact*.78,.95)
  glow(ctx,0,0,48,impact)
  glow(ctx,0,0,140,impact*.8,.036)
  for (let i=0; i<6; i++) {
    const a = spin + i*tau/6
    const x = 117*size*Math.cos(a)
    const p = 580/(580+x*depth)
    glow(ctx,x*face*p,117*size*Math.sin(a)*p,24,fade*enter)
  }
  ctx.restore()
}

// A short, tapered jet for devices without a WebGL context.
function flame(ctx,t) {
  for (let i=0; i<57; i++) {
    const f = i/56
    const heat = smooth(.13,.7,t-f*.8)*(1-smooth(1.4,2.4,t-f*.8))
    if (!heat) continue
    const curl = 10*Math.sin(13*f-10*t)+6*Math.sin(21*f-19*t)
    glow(ctx,1162-172*f,444+124*f-48*f*f+f*curl,13+41*f,heat*.22)
  }
}

export function makeWard(landscape) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const left=776, top=296, width=648, height=560
  const scale = Math.min(innerWidth < 760 ? 1 : 1.5,devicePixelRatio)
  canvas.width = width*scale
  canvas.height = height*scale
  canvas.className = 'ward'
  canvas.setAttribute('aria-hidden','true')
  canvas.style.cssText = `position:absolute;pointer-events:none;left:${left/1672*100}%;top:${top/941*100}%;width:${width/1672*100}%;height:${height/941*100}%`
  landscape.append(canvas)
  ctx.setTransform(scale,0,0,scale,-left*scale,-top*scale)
  const halo = ctx.createRadialGradient(0,0,0,0,0,1)
  halo.addColorStop(0,'#fffada')
  halo.addColorStop(.14,'#ffd77c')
  halo.addColorStop(.46,'#ff942969')
  halo.addColorStop(1,'#ff610000')
  let visible = false
  return (time,travel,aim,fallback) => {
    const active = time>0 && time<4.4 && travel<.3
    if (visible !== active) {
      visible = active
      canvas.style.visibility = active ? 'visible' : 'hidden'
    }
    if (!active) return
    ctx.clearRect(left,top,width,height)
    canvas.style.opacity = 1-smooth(.1,.30,travel)
    ctx.fillStyle = halo
    ctx.globalCompositeOperation = 'lighter'
    if (time<1.8) trail(ctx,time)
    ctx.globalCompositeOperation = 'source-over'
    ward(ctx,time,aim,halo)
    if (fallback) {
      ctx.globalCompositeOperation = 'lighter'
      flame(ctx,time)
    }
  }
}
