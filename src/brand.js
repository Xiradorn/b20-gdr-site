// A face-on icosahedron has four rings of three vertices. The projected
// silhouette fits the hexagon of sigil.svg in its original 64 × 72 viewBox.
const tau = 2 * Math.PI
const vertices = [1,-1,-1,1].flatMap((side, ring) => {
  const z = Math.sqrt((5 + side * 2 * Math.sqrt(5)) / 15) * (ring < 2 ? 1 : -1)
  const radius = Math.sqrt(1-z*z)
  return [0,1,2].map(i => {
    const angle = (i + ring%2 / 2) * tau / 3
    return [radius*Math.sin(angle), -radius*Math.cos(angle), z]
  })
})
const faces = [[0,1,2], [9,10,11]]
for (let i=0; i<3; i++) {
  const j = (i+1)%3
  faces.push([i,j,i+3], [i,i+3,i+6], [j,i+3,j+6],
    [i+3,i+6,i+9], [i+3,j+6,i+9], [j+6,i+9,j+9])
}

function smooth(a,b,t) {
  const u = Math.max(0, Math.min(1, (t-a)/(b-a)))
  return u*u*(3-2*u)
}

// Rasterize the numeral once per roll. During the spin only its projection changes.
function makeNumeral() {
  const numeral = document.createElement('canvas')
  numeral.width = 96
  numeral.height = 64
  const ink = numeral.getContext('2d')
  if (!ink) return null
  ink.scale(4,4)
  ink.fillStyle = '#fff2bd'
  ink.textAlign = 'center'
  ink.font = '700 13px Cinzel, Georgia, serif'
  ink.fillText('20',12,12)
  return numeral
}

function die(ctx, angle, edges, numeral) {
  const tilt = -.78 * Math.sin(angle/2)
  const c = Math.cos(angle), s = Math.sin(angle)
  const ct = Math.cos(tilt), st = Math.sin(tilt)
  const points = vertices.map(([x,y,z]) => {
    const depth = z*ct+y*st
    return [x*c+depth*s, y*ct-z*st, depth*c-x*s]
  })
  ctx.save()
  ctx.rotate(-.27*s)
  ctx.scale(31.6,31.6)
  ctx.strokeStyle = edges
  ctx.lineWidth = .054
  ctx.lineJoin = 'round'
  for (const [i,j,k] of faces) {
    const a=points[i], b=points[j], d=points[k]
    const z = a[2]+b[2]+d[2]
    if (z <= 0) continue
    // On a regular solid the sum of the vertices points along the normal.
    const light = Math.max(0, (.8*z-.36*(a[0]+b[0]+d[0])-.48*(a[1]+b[1]+d[1]))/2.384)
    const glint = 212 * light**19
    ctx.fillStyle = 'rgb('+(6+24*light+glint)+','+(15+38*light+glint*.72)+','+(21+29*light+glint*.28)+')'
    ctx.beginPath()
    ctx.moveTo(a[0],a[1])
    ctx.lineTo(b[0],b[1])
    ctx.lineTo(d[0],d[1])
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
  }
  // Project the gold numeral onto the landing face, including its tilt.
  const [a,b,d] = points
  const depth = (a[2]+b[2]+d[2])/3
  if (numeral && depth > .15) {
    ctx.transform((b[0]-d[0])/33, (b[1]-d[1])/33,
      (b[0]+d[0]-2*a[0])/57, (b[1]+d[1]-2*a[1])/57,
      (a[0]+b[0]+d[0])/3, (a[1]+b[1]+d[1])/3)
    ctx.globalAlpha *= smooth(.4, 1, ctx.globalAlpha)
    ctx.drawImage(numeral,-12,-6,24,16)
  }
  ctx.restore()
}

export function makeSealPainter(ctx) {
  const numeral = makeNumeral()
  const edges = ctx.createLinearGradient(-.52,-.88,.52,.88)
  edges.addColorStop(0,'#fff6bd')
  edges.addColorStop(.4,'#e2af55')
  edges.addColorStop(.68,'#ffe3a2')
  edges.addColorStop(1,'#b67e39')
  return angle => die(ctx,angle,edges,numeral)
}

function light(ctx, t) {
  const pulse = Math.sin(t*Math.PI)
  ctx.save()
  ctx.globalAlpha = pulse
  ctx.fillStyle = '#ffd582'
  for (let i=0;i<12;i++) {
    const angle = i*tau/12 + t*.35
    const radius = 30 + (13+i%3*6)*(1-(1-t)**2)
    ctx.beginPath()
    ctx.arc(Math.sin(angle)*radius,Math.cos(angle)*radius, (i%2 ? 1.3 : .8)*pulse,0,tau)
    ctx.fill()
  }
  ctx.translate(0,-29)
  ctx.scale(pulse,pulse)
  ctx.fillStyle = '#fff8cd'
  ctx.shadowColor = '#ffb234'
  ctx.shadowBlur = 14
  ctx.beginPath()
  ctx.moveTo(-21,0)
  ctx.quadraticCurveTo(-2,-1,0,-13)
  ctx.quadraticCurveTo(2,-1,21,0)
  ctx.quadraticCurveTo(2,1,0,13)
  ctx.quadraticCurveTo(-2,1,-21,0)
  ctx.fill()
  ctx.restore()
}

export function mountBrand(motion) {
  for (const link of document.querySelectorAll('.brand')) {
    const seal = link.querySelector('.brand-seal')
    const icon = seal.querySelector('img')
    let frame = 0, visible = false, presented = false

    function finish() {
      cancelAnimationFrame(frame)
      frame = 0
      icon.style.removeProperty('opacity')
      link.classList.remove('rolling')
      if (motion.matches) seal.querySelector('canvas')?.remove()
    }

    function roll() {
      if (frame || !visible || motion.matches || document.hidden || document.querySelector('dialog[open]')) return
      // Reuse the surface so the DOM does not reflow during the first fire burst.
      const canvas = seal.querySelector('canvas') ?? document.createElement('canvas')
      const ctx = canvas.getContext('2d')
      if (!ctx) return
      if (!canvas.isConnected) {
        canvas.width = 320
        canvas.height = 360
        seal.append(canvas)
        ctx.setTransform(2.5,0,0,2.5,160,180)
      }
      ctx.clearRect(-64,-72,128,144)
      const paintSeal = makeSealPainter(ctx)
      link.classList.add('rolling')
      const start = performance.now()
      function paint(now) {
        const t = now-start
        if (t >= 1800 || document.querySelector('dialog[open]')) return finish()
        ctx.clearRect(-64,-72,128,144)
        const mix = smooth(0,150,t)*(1-smooth(1190,1380,t))
        if (mix > 0) {
          ctx.save()
          const turn = smooth(50,1080,t)
          const lift = Math.sin(turn*Math.PI)
          ctx.translate(0, -6*lift)
          ctx.scale(1+lift*.13,1+lift*.13)
          ctx.globalAlpha = mix
          paintSeal(turn*tau)
          ctx.restore()
        }
        icon.style.opacity = 1-smooth(.25,1,mix)
        if (t > 1010) light(ctx,(t-1010)/790)
        frame = requestAnimationFrame(paint)
      }
      frame = requestAnimationFrame(paint)
    }

    new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      if (visible && !presented) {
        presented = true
        roll()
      } else if (!visible && frame) finish()
    }).observe(link)
    link.addEventListener('pointerenter', event => { if (event.pointerType === 'mouse') roll() })
    link.addEventListener('focus', () => { if (link.matches(':focus-visible')) roll() })
    link.addEventListener('click', roll)
    motion.addEventListener('change', finish)
    document.addEventListener('visibilitychange', finish)
  }
}
