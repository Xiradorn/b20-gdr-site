import { livingWorlds } from './living-worlds.js'

// Positions are in artwork space (860 units wide), before the viewport crop.
// Reuse the weather clock and drawing buffer, including the fade between worlds.
export function sceneLights(ctx) {
  const { sin, cos, PI } = Math
  const glows = new Map()
  function glow(color,x,y,rx,ry,alpha,angle = 0) {
    if (alpha < .003) return
    if (!glows.has(color)) {
      const g = ctx.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0,color)
      g.addColorStop(.24,color+'a0')
      g.addColorStop(.61,color+'32')
      g.addColorStop(1,color+'00')
      glows.set(color,g)
    }
    ctx.save()
    ctx.translate(x,y)
    if (angle) ctx.rotate(angle)
    ctx.scale(rx,ry)
    ctx.globalAlpha = Math.min(1,alpha)
    ctx.fillStyle = glows.get(color)
    ctx.fillRect(-1,-1,2,2)
    ctx.restore()
  }

  // Build soft, irregular vapour sprites only when first needed.
  const fog = new Map()
  function vapour(color,x,y,radius,aspect,alpha,angle) {
    if (alpha < .003) return
    if (!fog.has(color)) {
      const tile = document.createElement('canvas')
      tile.width = tile.height = 96
      const brush = tile.getContext('2d')
      const g = brush.createRadialGradient(0,0,0,0,0,1)
      g.addColorStop(0,color+'c0')
      g.addColorStop(1,color+'00')
      brush.fillStyle = g
      for (let i=0;i<64;i++) {
        const a = i*2.4, r = Math.sqrt(i)*3.9
        const size = 6+12*(.5+.5*cos(i*3.1))
        brush.setTransform(size,0,0,size,48+r*cos(a),48+r*sin(a))
        brush.fillRect(-1,-1,2,2)
      }
      fog.set(color,tile)
    }
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(angle)
    ctx.globalAlpha = alpha
    ctx.drawImage(fog.get(color),-radius,-radius*aspect,radius*2,radius*aspect*2)
    ctx.restore()
  }

  const ivory = '#fff9dd', amber = '#ffaa38', ice = '#a4edff'
  function glint(x,y,r,alpha,angle,color) {
    glow(color,x,y,r,r,alpha*.64)
    glow(ivory,x,y,r*1.35,r*.046,alpha,angle)
    glow(ivory,x,y,r*.54,r*.06,alpha,angle+PI/2)
    glow(ivory,x,y,r*.14,r*.14,alpha)
  }
  function citadel(t,fade) {
    glow(amber,516,92,96,98,fade*(.13+.08*sin(t*1.4)))
  }
  function dnd(t,fade) {
    // Follow the sun-facing edge of the sword up to its tip.
    const u = (t%6.8)/2.9
    if (u<1) {
      const x = 413-95*u, y = 222-214*u
      // The tip is off frame in portrait. Catch the hilt first as well.
      const shine = fade*Math.max(sin(PI*u)**2,.71*sin(PI*Math.min(1,u*3.4))**2)
      glow(amber,x,y,63,8,shine*.57,1.153)
      glint(x,y,36,shine,-.17,amber)
    }
    const gleam = (.5+.5*cos(t*1.64-2.8))**5
    glint(674,245,21,fade*(.17+.77*gleam),.28*t,amber)
    const rim = 31*sin(.93*t)
    glow(ivory,575+rim,183+.005*rim*rim,26,2,fade*(.3+.23*sin(1.7*t)),.01*rim)
  }

  function moon(t,fade) {
    // A passing cloud dims the blood moon. The two rubies catch its return.
    const phase = t*.97
    glow('#fa1639',497,98,128,124,fade*(.13+.09*sin(phase)))
    for (let i=0;i<4;i++) {
      const u = (t*.075+i/4)%1
      vapour('#1a1021',550-143*u,117+28*sin(5*u+i),65,.44,
        fade*.28*sin(PI*u),-.13+.17*sin(phase+i))
    }
    glow(amber,424,187,14,17,fade*(.32+.14*sin(2*t)))
  }
  function vampire(t,fade,closed) {
    const phase = t*.97
    const pulse = (.5+.5*sin(phase*1.7))**4
    glow('#ff082c',724,181,9,13,fade*(.22+.6*pulse))
    glint(726,176,12,fade*pulse,-.64,'#ff4960')
    glow('#f80828',653,300,10,19,fade*(.17+.61*(.5+.5*sin(phase*1.7-1))**4),.56)
    glow('#ff2538',637,104,5,2.4,fade*(1-closed)*(.12+.55*pulse),-.2)
  }

  function harbour(t,fade) {
    for (let i=0;i<9;i++) {
      const u = (t*.23+i/9)%1
      vapour('#071621',350+55*u*u+5*sin(u*7+i)*u,112-101*u,
        6+29*u,1.45,fade*.53*sin(PI*u)**.6,.24+u*.88)
    }
    glow('#fff279',272,313,28,34,fade*(.5+.12*sin(5*t)+.06*cos(13*t)))
    ripples(t,fade,499,367,ice)
  }
  function dishonored(t,fade) {
    // A strip of cold sky reflected in two convex lenses of different widths.
    for (const [x,y,rx,ry,lag] of [[535,140,8,17,0],[587,125,19,21,.29]]) {
      const u = (t%5.8-lag)/2.25
      if (u<=0 || u>=1) continue
      ctx.save()
      ctx.beginPath()
      ctx.ellipse(x,y,rx,ry,.25,0,2*PI)
      ctx.clip()
      const light = fade*sin(u*PI)
      glow(ice,x,y,rx*1.5,ry*1.6,.28*light)
      glow('#eaffff',x+rx*(2.9*u-1.45),y,rx*.44,ry*2.3,.73*light,.4)
      ctx.restore()
    }
  }

  function ripples(t,fade,x,y,color) {
    for (let i=0;i<14;i++) {
      const u = (i/14+t*.22)%1
      const width = 8+6*cos(i*7+t*2)
      glow(color,x+6*sin(8*u+i),y+u*24,width,.9,
        fade*.6*sin(PI*u)*(.58+.42*cos(24*u+i)))
    }
  }

  function city(t,fade) {
    // Tail lights trace the elevated road, then reflect in the canal.
    for (let i=0;i<13;i++) {
      const u = ((t+4.4-i*.023)%4.4)/2.65
      if (u>1) continue
      const x = 305+74*u+158*u*u, y = 299-102*u+25*u*u
      const a = Math.atan2(-102+50*u,74+316*u)
      const shine = fade*sin(PI*u)**.6*(1-i/13)
      glow('#ff17c3',x,y,23,10,shine*.53,a)
      glow(i<3 ? '#ffecfa' : '#ff58be',x,y,8,1.7,shine,a)
    }
    glow('#ff21c5',484,94,29,157,fade*(.21+.17*cos(3*t)))
    ripples(t,fade,445,354,'#ff65d6')
  }
  function cyberpunk(t,fade) {
    const pulse = .5+.5*sin(t*2.3)
    glow('#0adfff',683,271,46,16,fade*(.13+.47*pulse),-.67)
    // Power travels from temple to cheek along the two existing inlays.
    const u = (t%4.4)/2.1
    if (u<1) {
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(646,70)
      ctx.lineTo(672,95)
      ctx.lineTo(673,115)
      ctx.bezierCurveTo(668,125,635,126,622,150)
      ctx.setLineDash([12,160])
      ctx.lineDashOffset = 12-135*u
      ctx.lineWidth = 1.15
      ctx.strokeStyle = '#fff2b0'
      ctx.globalAlpha = fade*sin(PI*u)
      ctx.stroke()
      ctx.restore()
    }
  }

  function valley(t,fade) {
    glow(ice,510,112,86,99,fade*(.07+.09*sin(t*.83+.4)**2))
  }
  function werewolf(t,fade) {
    // A compact exhalation expands into cold air, trails left and dissipates.
    const phase = t%4.9
    const breath = (.5+.5*sin(1.28*t))**2
    for (let i=0;i<10;i++) {
      const u = (phase-.095*i)/3.35
      if (u<=0 || u>=1) continue
      vapour('#cce8ec',578-118*u,205+25*sin(u*3.35)+9*u*sin(i),
        5+41*u,.64+.12*cos(i),fade*.21*sin(PI*u)**1.4,1.8*u+.3*i)
    }
    glow(amber,613,124,10,6,fade*(.13+.55*breath),-.55)
    glow(amber,569,136,3,5,fade*(.13+.47*breath),-.43)
  }

  function ruins(t,fade) {
    // Flames catch through the individual arches behind the hunter.
    for (const [x,y,r] of [[484,232,18],[466,163,6],[478,159,6],[490,157,6],[502,154,6],[549,203,19]]) {
      const heat = .58+.18*sin(6*t+x)+.13*sin(11*t+y)+.07*cos(t*17+x)
      glow('#ff6917',x,y,r*2.1,42,fade*.52*heat)
      glow('#ffdf74',x,y-8*heat,r,31*heat,fade*.8*heat)
    }
  }
  function hunter(t,fade) {
    const aim = -.18+.037*sin(t*1.63)+.012*sin(t*3)
    glow(ivory,498,379,22,24,fade*(.54+.12*cos(t*3)))
    glow('#ffb344',393,379-105*aim,135,27,fade*.32,aim)
    for (let i=0;i<27;i++) {
      const d = 35+((i*71+t*17)%193)
      const y = 379+d*(-aim+.17*sin(4*i+t*.48))
      const dust = (.5+.5*cos(i+t*2))**2
      glow(ivory,498-d,y,2,1.5,fade*.91*dust*sin(PI*(d-35)/193))
    }
  }
  // The key light is broad. Only actual reflective details on the portrait
  // return a sharp highlight as the source passes them.
  const surfaces = {
    dnd:[amber, [399,193,-.41], [674,245,.28], [573,212,-.55]],
    vampire:['#ff4660', [724,181,.83], [653,300,-.8]],
    dishonored:[ice, [587,125,.52], [535,140,.52], [611,261,-.2]],
    cyberpunk:['#37d8ff', [672,114,-.59], [699,269,-.55], [705,168,.67]],
    werewolf:['#9eeeda', [613,124,-.56], [569,136,.7], [555,184,-.2]],
    hunter:[amber, [498,379,-.25], [742,369,.3], [732,192,-.8]],
  }
  function illuminate(id,view,fade) {
    const strength = view.light*fade
    if (strength<.01) return
    const x = (view.lampX-view.x)/view.size
    const y = (view.lampY-view.y)/view.size
    const material = surfaces[id]
    glow(material[0],x,y,119,154,strength*.16,-.26)
    for (let i=1;i<material.length;i++) {
      const [cx,cy,a] = material[i]
      const dx = x-cx, dy = y-cy
      const shine = Math.max(0,1-(dx*dx+dy*dy)/17600)**3
      if (shine>.012) glint(cx+dx*.059,cy+dy*.059,18,shine*strength*.85,a+.004*dx,material[0])
    }
  }
  const animate = livingWorlds(ctx)
  const setting = { dnd:citadel, vampire:moon, dishonored:harbour, cyberpunk:city, werewolf:valley, hunter:ruins }
  const character = { dnd, vampire, dishonored, cyberpunk, werewolf, hunter }
  return (id,time,fade,view) => {
    setting[id](time,fade)
    ctx.save()
    ctx.transform(view.size,0,0,view.size,view.x,view.y)
    const closed = animate(id,time,fade,view.image) || 0
    character[id](time,fade,closed)
    illuminate(id,view,fade)
    ctx.restore()
  }
}
