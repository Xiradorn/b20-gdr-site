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
function trail(ctx,t,steps) {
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
  // Two filaments wind around the same Bezier as the core of the spell.
  const braid = new Path2D()
  const echo = new Path2D()
  for (let i=0; i<=steps; i++) {
    const f = i/steps
    const a = tail+(u-tail)*f
    const b = 1-a
    const x = 1317*b**3 + 3*1076*a*b*b + 3*810*a*a*b + 990*a**3
    const y = 749*b**3 + 3*859*a*b*b + 3*679*a*a*b + 520*a**3
    const strength = f*(1-tail)
    if (!i) { ctx.beginPath(); ctx.moveTo(x,y) }
    else ctx.lineTo(x,y)
    const spin = a*tau*2.7-t*7
    const radius = Math.sin(Math.PI*f)*(12+13*f)
    const dx = radius*Math.sin(spin)*a
    const dy = radius*Math.cos(spin)
    braid.lineTo(x+dx,y+dy)
    echo.lineTo(x-dx,y-dy)
    if (i%4 === 0) glow(ctx,x+dx,y+dy,6+f*4,strength)
    glow(ctx,x,y,18,strength*.16*48/steps)
    if (i===steps) {
      glow(ctx,x,y,54,1-tail)
      glow(ctx,x,y,22,1-tail)
    }
  }
  ctx.globalAlpha = 1-tail
  ctx.strokeStyle = '#fff2ac'
  ctx.lineWidth = 1.8
  ctx.stroke()
  ctx.strokeStyle = '#ffc66b'
  ctx.lineWidth = 1.15
  ctx.globalAlpha *= .8
  ctx.stroke(braid)
  ctx.stroke(echo)
}

// Two lights race along the inclined rim. The trail is drawn in sections
// so the tail thins out, and the far side catches less light.
function orbit(ctx,spin,depth,face,radius,strength) {
  for (let i=0; i<2; i++) {
    const start = spin+i*Math.PI
    ctx.strokeStyle = '#ffdb87'
    for (let j=0; j<5; j++) {
      const u = (j+1)/5
      ctx.beginPath()
      for (let k=0; k<=6; k++) {
        const a = start - 2.26*(1-(j+k/6)/5)
        const x = Math.cos(a)*radius
        const perspective = 580/(580+x*depth)
        ctx.lineTo(x*face*perspective,Math.sin(a)*radius*perspective)
      }
      ctx.lineWidth = .4+1.6*u
      ctx.globalAlpha = strength*u*u
      ctx.stroke()
    }
    const p = 580/(580+Math.cos(start)*radius*depth)
    const x = Math.cos(start)*radius*face*p
    const y = Math.sin(start)*radius*p
    const shine = strength*p*p
    glow(ctx,x,y,31*p,shine)
    glow(ctx,x,y,46*p,shine,.044)
    glow(ctx,x,y,2*p,shine,11)
  }
}

// The engraving breaks into facets. Each has a separate launch time,
// a tangent to the disc, and a crosswind carrying it towards the clouds.
function scatter(ctx,t) {
  for (let i=0; i<42; i++) {
    const a = i*tau/42
    const u = (t-2.85-.73*((i*.618)%1))/1.32
    if (u<=0 || u>=1) continue
    const r = 104+54*u
    const x = 983+Math.cos(a+u)*r*.69+u*u*95
    const y = 520+Math.sin(a+u-.27)*r-145*u*u
    const alpha = smooth(312,366,y)*Math.sin(Math.PI*u)
    const size = 4+7*(.5+.5*Math.cos(t*9+i))
    glow(ctx,x,y,size,alpha)
    if (i%3) continue
    glow(ctx,x,y,1.4,alpha,10)
    glow(ctx,x,y,10,alpha,.14)
  }
}

// Rotate the engraving in the plane of the shield, incline that plane towards
// the dragon and project it from a finite camera distance. The far edge contracts.
function ward(ctx,t,aim,halo,steps) {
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
  function point(angle,r,move=false) {
    const x = Math.cos(angle)*r*size
    const y = Math.sin(angle)*r*size
    const perspective = 580 / (580 + x*depth)
    if (move) ctx.moveTo(x*face*perspective,y*perspective)
    else ctx.lineTo(x*face*perspective,y*perspective)
  }
  function ring(radius,start,arc=1) {
    for (let i=0; i<=steps; i++) point(start+i*tau/steps*arc,radius)
  }
  // The translucent disc catches the firelight before the engraving appears.
  ctx.globalAlpha = enter*fade
  ctx.beginPath()
  ring(117,0)
  ctx.fillStyle = '#261a1852'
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
  // Batch all 36 marks into two paths while preserving the fine engraving.
  for (let major=0;major<=1;major++) {
    ctx.beginPath()
    for (let i=0;i<36;i++) {
      if (major !== Number(i%3===0)) continue
      const a = i*tau/36 + spin
      point(a-.04,102,true)
      point(a,major ? 122 : 110)
      point(a+.04,102)
      if (major) { point(a,91); ctx.closePath() }
    }
    ctx.strokeStyle = major ? '#fff3c6' : '#eec37b'
    ctx.lineWidth = major ? 1.9 : 1.3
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
  glow(ctx,0,0,115,impact*.59,.95)
  glow(ctx,0,0,48,impact*.74)
  glow(ctx,0,0,140,impact*.8,.036)
  for (let i=0; i<6; i++) {
    const a = spin + i*tau/6
    const x = 117*size*Math.cos(a)
    const p = 580/(580+x*depth)
    glow(ctx,x*face*p,117*size*Math.sin(a)*p,24,fade*enter)
  }
  const energy = smooth(.75,1.48,t)*(1-smooth(2.5,3.8,t))
  if (energy) orbit(ctx,spin+t*2.46+impact*.61,depth,face,(139+7*impact)*size,energy)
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

export function makeWard(foreground) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  const left=776, top=296, width=648, height=560
  canvas.className = 'ward'
  canvas.setAttribute('aria-hidden','true')
  canvas.style.cssText = `position:absolute;pointer-events:none;left:${left/1672*100}%;top:${top/941*100}%;width:${width/1672*100}%;height:${height/941*100}%`
  foreground.append(canvas)
  const halo = ctx.createRadialGradient(0,0,0,0,0,1)
  halo.addColorStop(0,'#fffada')
  halo.addColorStop(.14,'#ffd77c')
  halo.addColorStop(.46,'#ff942969')
  halo.addColorStop(1,'#ff610000')
  let visible = false, opacity, level
  return (time,travel,aim,fallback,load=0) => {
    const active = time>0 && time<4.9 && travel<.3
    const entering = active && !visible
    if (visible !== active) {
      visible = active
      canvas.style.visibility = active ? 'visible' : 'hidden'
    }
    if (!active) return
    // Choose once per cast to avoid changing the line weight mid-stroke.
    if (entering) {
      level = load
      const scale = Math.min(innerWidth < 760 ? 1 : 1.5,devicePixelRatio)*(1-.125*level)
      if (canvas.width!==Math.round(width*scale)) {
        canvas.width = Math.round(width*scale)
        canvas.height = Math.round(height*scale)
      }
      ctx.setTransform(scale,0,0,scale,-left*scale,-top*scale)
    }
    ctx.clearRect(left,top,width,height)
    const light = (fallback ? 1 : .86)*(1-smooth(.1,.30,travel))
    if (light !== opacity) canvas.style.opacity = opacity = light
    ctx.fillStyle = halo
    ctx.globalCompositeOperation = 'lighter'
    if (time<1.8) trail(ctx,time,48-8*level)
    ctx.globalCompositeOperation = 'source-over'
    ward(ctx,time,aim,halo,80-16*level)
    ctx.globalCompositeOperation = 'lighter'
    if (fallback) flame(ctx,time)
    if (time>2.85) scatter(ctx,time)
  }
}
