// Flight coordinates follow the 1672 × 941 landscape, including its mobile crop.
// Each lane has its own departure, altitude, wingspan and wing beats per second.
const flock = [
  [0, -6, 25, 2.85],
  [.54, 18, 18, 3.15],
  [1.01, -24, 21, 3.03],
  [1.56, 2, 24, 2.94],
  [2.26, 22, 17, 3.28],
]

const ease = t => Math.max(0, Math.min(1, t))

function silhouette(ctx, phase, effort, yaw) {
  // The wrist follows the shoulder with a delay, folding in on the upstroke.
  const lift = .19 + effort * .71 * Math.sin(phase)
  const tip = -.1 + effort * .98 * Math.sin(phase - .86)
  const wristX = .47 * Math.cos(lift)
  const wristY = -.47 * Math.sin(lift)
  const reach = .55 - .13 * effort * Math.max(0, Math.cos(phase))
  const tipX = wristX + reach * Math.cos(tip)
  const tipY = wristY - reach * Math.sin(tip)
  const turn = Math.sin(yaw)

  ctx.beginPath()
  for (const side of [-1, 1]) {
    const span = side * Math.cos(yaw)
    const x = wristX * span
    const y = wristY + .08 * side * turn
    const end = tipX * span
    const up = tipY + .17 * side * turn
    ctx.moveTo(0, -.085)
    ctx.quadraticCurveTo(x * .5, y * .65 - .15, x, y - .1)
    ctx.quadraticCurveTo(x * .45 + end * .55, (y + up) / 2 - .18, end, up - .09)
    // Stagger the outer flight feathers along the trailing edge.
    ctx.lineTo(end - .18 * span, up)
    ctx.lineTo(end - .04 * span, up + .035)
    ctx.lineTo(end - .23 * span, up + .04)
    ctx.lineTo(end - .13 * span, up + .13)
    ctx.quadraticCurveTo(x, y + .14, 0, .13)
    ctx.closePath()
  }
  ctx.fill()
  ctx.save()
  ctx.transform(1, 0, -.86 * turn, 1, 0, 0)
  ctx.beginPath()
  ctx.ellipse(0, .01, .104, .225, 0, 0, 2 * Math.PI)
  ctx.moveTo(0, -.31)
  ctx.lineTo(.085, -.13)
  ctx.lineTo(-.085, -.13)
  ctx.closePath()
  ctx.moveTo(0, .07)
  ctx.lineTo(.13, .33)
  ctx.lineTo(0, .41)
  ctx.lineTo(-.13, .33)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

export function makeRavens(foreground) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => {}
  // Rasterize just the strip of bright sky between the spires and the dragon.
  const left = 728, top = 160, width = 392, height = 276
  canvas.style.cssText = `position:absolute;pointer-events:none;left:${left/1672*100}%;top:${top/941*100}%;width:${width/1672*100}%;height:${height/941*100}%`
  canvas.setAttribute('aria-hidden', 'true')
  foreground.append(canvas)
  function resize(w) {
    const scale = Math.min(2,Math.max(1,w/1672*devicePixelRatio*1.2))
    if (canvas.width===Math.ceil(width*scale)) return
    canvas.width = Math.ceil(width*scale)
    canvas.height = Math.ceil(height*scale)
    ctx.setTransform(scale, 0, 0, scale, -left * scale, -top * scale)
    ctx.fillStyle = '#191717'
  }
  new ResizeObserver(([entry]) => resize(entry.contentRect.width)).observe(foreground)
  resize(foreground.clientWidth)
  let painted = false

  return function render(age, travel) {
    const clock = (age + .64) % 17
    const active = clock <= 9.1 && travel <= .55
    if (!active) {
      if (canvas.style.visibility!=='hidden') canvas.style.visibility = 'hidden'
      return
    }
    if (canvas.style.visibility==='hidden') canvas.style.visibility = ''
    if (painted) ctx.clearRect(left, top, width, height)
    painted = false
    for (const [delay, lane, span, rate] of flock) {
      const t = clock - delay
      const u = t / 6.8
      if (u <= 0 || u >= 1) continue
      const phase = 2 * Math.PI * rate * t + lane
      const effort = ease(.94 - Math.cos(t * 2.4 + delay * 4) * 1.15)
      const depth = 1.56 - .94 * u - travel * .22
      const yaw = .89 * Math.tanh(6 * (.31 - u))
      const x = 983 + 122 * Math.sin(Math.PI * u) - 224 * u ** 1.55 + lane * .38
      const y = 390 - 156 * u - 53 * Math.sin(Math.PI * u) + lane / depth
        + 4 * Math.sin(t * 1.8 + delay) + effort * Math.sin(phase) * .68
      const size = span / (2 * depth)
      ctx.save()
      ctx.globalAlpha = .82 * ease(u * 7) * ease((1 - u) * 5) * ease(1 - travel / .55)
      ctx.translate(x, y)
      ctx.rotate(-.43 * Math.exp(-65 * (.32 - u) ** 2) + .17 * Math.sin(t * 2 + delay))
      ctx.scale(size, size)
      silhouette(ctx, phase, effort, yaw)
      ctx.restore()
      painted = true
    }
  }
}
