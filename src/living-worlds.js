// Coordinates in the same 860-unit artboard as scene-lights. Each joint
// describes a pivot, then the centre and radii of the painted detail it moves.
const portraits = {
  dnd: {
    shoulder: [675,245,565,247,108,84],
    wind: [727,81,816,100,92,102],
    cloak: [677,246,791,308,105,66],
    hair: '#ffe2ac',
    strands: [
      [662,54,671,79,668,107,681,136],
      [666,63,680,94,669,131,695,169],
      [730,54,792,64,803,-5,850,35],
      [741,126,768,153,821,135,853,158],
    ],
    lids: [
      [616,81.5,619,69,628,70.5,638,75.5,80,78,'#946144','#28100b'],
      [590,88,590,83,593,81,596,82,88,85,'#673724','#210f09'],
    ],
    blinks: [2.26,8.35,12.58],
  },
  vampire: {
    shoulder: [665,291,737,325,93,76],
    wind: [557,104,531,158,43,78],
    hair: '#d13644',
    strands: [
      [563,67,500,105,562,143,509,183],
      [548,113,506,167,582,183,545,223],
      [567,232,542,263,501,258,507,296],
      [746,60,780,90,830,47,859,104],
    ],
    lids: [
      [619,114,624,100,641,94,655,95,111,109,'#6f3a40','#160910'],
      [580,134,581,129,586,126,592,125,137,135,'#36191e','#0f070b'],
    ],
    // The red reflection in the nearer iris is dimmest at these moments.
    blinks: [2.86,10.48],
  },
  dishonored: {
    shoulder: [561,341,715,314,117,99],
    wind: [552,74,519,85,40,31],
    hair: '#161d24',
    strands: [
      [553,69,531,102,489,94,503,72],
      [541,72,525,118,488,119,477,99],
      [748,129,779,156,832,151,842,190],
    ],
  },
  cyberpunk: {
    shoulder: [626,311,750,317,100,83],
    wind: [575,55,532,125,50,111],
    hair: '#f14ba3',
    strands: [
      [593,47,526,51,507,118,517,148],
      [563,72,533,124,489,136,536,201],
      [557,85,517,126,506,169,556,232],
      [755,39,808,95,814,33,862,55],
    ],
    lids: [[602,119,607,99,623,106,635,106,114,110,'#574061','#130f1f']],
    blinks: [1.81,6.74,7.17,13.42],
  },
  werewolf: {
    shoulder: [675,319,761,229,118,99],
    wind: [663,41,776,50,110,57],
    hair: '#c4f7ff',
    strands: [
      [671,21,702,49,722,16,731,21],
      [684,41,738,25,744,64,776,26],
      [716,49,793,71,780,23,817,37],
      [610,232,586,250,577,232,548,258],
      [604,251,584,290,552,256,534,305],
    ],
  },
  hunter: {
    shoulder: [624,257,533,272,95,73],
    wind: [754,114,806,184,70,113],
    hair: '#9e5731',
    strands: [
      [746,75,799,106,773,133,819,165],
      [752,119,775,161,843,200,826,242],
      [758,155,802,218,778,213,801,253],
    ],
    lids: [
      [599,151,602,141,615,145,623,153,157,155,'#874125','#230f0c'],
      [649,151,654,139,663,136,680,145,151,152,'#723a26','#1f0e0b'],
    ],
    blinks: [2.48,7.92,12.11],
  },
}

// Keep only the active portrait's small feathered textures. Their periphery
// blends back into the static illustration, away from facial landmarks.
function detail(source,[px,py,x,y,rx,ry]) {
  const tile = document.createElement('canvas')
  const unit = source.naturalWidth/860
  tile.width = Math.ceil(2*rx*unit)
  tile.height = Math.ceil(2*ry*unit)
  const brush = tile.getContext('2d')
  if (!brush) return
  brush.setTransform(tile.width/2,0,0,tile.height/2,tile.width/2,tile.height/2)
  brush.drawImage(source,(x-rx)*unit,(y-ry)*unit,2*rx*unit,2*ry*unit,-1,-1,2,2)
  const mask = brush.createRadialGradient(0,0,.51,0,0,1)
  mask.addColorStop(0,'black')
  mask.addColorStop(1,'transparent')
  brush.globalCompositeOperation = 'destination-in'
  brush.fillStyle = mask
  brush.fillRect(-1,-1,2,2)
  return (ctx,angle) => {
    ctx.save()
    ctx.translate(px,py)
    ctx.rotate(angle)
    ctx.drawImage(tile,x-rx-px,y-ry-py,2*rx,2*ry)
    ctx.restore()
  }
}

// Inner and outer corners remain fixed. The upper lid sweeps over the
// globe faster than it reopens, meeting a small lift of the lower lid.
function blink(ctx,[x,y,a,b,c,d,end,bottom,lowA,lowB,skin,lash],closed) {
  const ay = b+(lowA-b)*closed*.91
  const cy = d+(lowB-d)*closed*.91
  const midX = (x+end)*.5
  const midY = (y+bottom)*.5
  const shade = ctx.createLinearGradient(midX-(y-bottom)*.24,midY-9,midX+(y-bottom)*.12,midY+4)
  shade.addColorStop(0,lash)
  shade.addColorStop(.64,skin)
  shade.addColorStop(1,lash)
  ctx.fillStyle = shade
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.bezierCurveTo(a,b,c,d,end,bottom)
  ctx.bezierCurveTo(c,cy,a,ay,x,y)
  ctx.fill()
  // The lower eyelid occludes the last strip of the iris on closure.
  ctx.fillStyle = lash
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.bezierCurveTo(a,lowA-(lowA-b)*closed*.09,c,lowB-(lowB-d)*closed*.09,end,bottom)
  ctx.bezierCurveTo(c,lowB+1,a,lowA+1,x,y)
  ctx.fill()
  ctx.strokeStyle = lash
  ctx.lineWidth = 1.3
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(x,y)
  ctx.bezierCurveTo(a,ay,c,cy,end,bottom)
  ctx.stroke()
}

export function livingWorlds(ctx) {
  const { sin, cos, PI } = Math
  let artwork, active, shoulder, hair, cloak
  return (id,time,fade,source) => {
    const pose = portraits[id]
    if (!pose || !source?.naturalWidth || !fade) return
    if (source !== artwork || pose !== active) {
      artwork = source
      active = pose
      shoulder = detail(source,pose.shoulder)
      hair = detail(source,pose.wind)
      cloak = pose.cloak && detail(source,pose.cloak)
    }

    ctx.save()
    ctx.globalAlpha = fade
    // The ribcage falls during the wolf's visible exhalation. The other
    // portraits inhale a little faster than they breathe out.
    const wolf = id==='werewolf'
    const cycle = time*2*PI/(wolf ? 4.9 : 4.23)
    const rise = wolf ? cos(cycle) : sin(cycle+.21*sin(cycle)+.24*sin(.68*time))
    shoulder?.(ctx,(pose.shoulder[2]<pose.shoulder[0] ? 1 : -1)*rise*(wolf ? .023 : .014))
    const gust = time*1.89+.31*sin(.91*time)
    const wind = sin(gust)+.3*sin(2.3*gust-.84)
    hair?.(ctx,wind*(wolf ? .015 : .024))
    cloak?.(ctx,.013*sin(gust-.73)+.006*sin(gust*2.7))

    // As the main lock turns, lighter flyaways travel farther. Delay the
    // bend progressively towards their free ends and taper each highlight.
    ctx.fillStyle = pose.hair
    for (let i=0;i<pose.strands.length;i++) {
      const [x,y,a,b,c,d,u,v] = pose.strands[i]
      const phase = gust+i*.71
      const dx = 3*sin(phase-.9)
      const dy = (wolf ? 3 : 6)*sin(phase-1.6)+1.4*cos(2.9*phase)
      ctx.globalAlpha = fade*(.42+.17*sin(phase))
      ctx.beginPath()
      ctx.moveTo(x,y)
      ctx.bezierCurveTo(a,b+wind,c+dx,d+.51*dy,u+dx,v+dy)
      ctx.bezierCurveTo(c+dx+.75,d+.51*dy+.8,a+.65,b+wind+.7,x,y)
      ctx.fill()
    }
    let closed = 0
    if (pose.blinks) {
      const t = time%16
      for (const centre of pose.blinks) {
        const phase = (t-centre)/(t<centre ? .096 : .18)
        if (Math.abs(phase)>=1) continue
        closed = .5+.5*cos(PI*phase)
        ctx.globalAlpha = Math.min(1,closed*4)*fade
        for (const lid of pose.lids) blink(ctx,lid,closed)
      }
    }
    ctx.restore()
    return closed
  }
}
