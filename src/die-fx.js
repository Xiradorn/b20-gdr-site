// Project two inclined orbits onto planes either side of the solid die. Both
// painters use the die's frame clock, including when a roll finishes offscreen.
const span = 760 // The engraved brass ring has a diameter of 500 drawing units.
const tau = Math.PI * 2
const clamp = t => Math.max(0, Math.min(1, t))

export function makeDieFx(container) {
  const [back, front] = [0, 1].map(() => {
    const canvas = document.createElement('canvas')
    canvas.setAttribute('aria-hidden', 'true')
    canvas.style.cssText = 'position:absolute;inset:-26%;width:152%;height:152%;pointer-events:none;mix-blend-mode:screen'
    return canvas.getContext('2d')
  })
  if (!back || !front) return
  container.before(back.canvas)
  container.after(front.canvas)
  const layers = [back, front]
  const sparks = Array.from({ length: 108 }, (_, i) => ({
    angle: i * tau / 108 + Math.random() * .14,
    radius: 165 + Math.random() * 38,
    speed: 80 + Math.random() * 84,
    life: .42 + Math.random() * .48,
    depth: Math.random(),
  }))
  let start, accent, direction

  function clear() {
    for (const ctx of layers) ctx.clearRect(-span/2, -span/2, span, span)
  }
  function reset() {
    if (start === undefined) return
    clear()
    start = undefined
  }
  function begin(spin) {
    start = spin.start
    direction = spin.axis.y < 0 ? -1 : 1
    accent = getComputedStyle(container).getPropertyValue('--accent').trim() || '#ffa442'
    const pixels = Math.min(1024, Math.ceil(container.parentElement.clientWidth * 1.52 * devicePixelRatio))
    for (const ctx of layers) {
      if (ctx.canvas.width !== pixels) ctx.canvas.width = ctx.canvas.height = pixels
      ctx.setTransform(pixels/span, 0, 0, pixels/span, pixels/2, pixels/2)
      ctx.globalCompositeOperation = 'lighter'
      ctx.lineCap = 'round'
    }
  }

  function trail(t, plane, color) {
    const tilt = plane * (.38 + t * .24)
    const fade = clamp(t * 7) * clamp((1 - t) * 7)
    let prevX, prevY
    for (let i = 0; i <= 76; i++) {
      const age = 1 - i / 76
      const angle = plane * 1.58 + direction * (15*t - 4*t*t - age*4.8)
      const depth = Math.sin(angle)
      const r = (272 - 44*t + 8*Math.sin(age*6 + t*8)) / (1 - depth*.16)
      const u = r * Math.cos(angle)
      const v = r * depth * (.38 + t*.18)
      const x = u * Math.cos(tilt) - v * Math.sin(tilt)
      const y = u * Math.sin(tilt) + v * Math.cos(tilt)
      if (i) {
        const ctx = depth > 0 ? front : back
        const power = fade * (1-age)**2 * (.83 + depth*.17)
        ctx.beginPath()
        ctx.moveTo(prevX, prevY)
        ctx.lineTo(x, y)
        ctx.strokeStyle = color
        ctx.lineWidth = 12
        ctx.globalAlpha = power * .09
        ctx.stroke()
        ctx.lineWidth = 4
        ctx.globalAlpha = power * .38
        ctx.stroke()
        ctx.strokeStyle = '#fff6db'
        ctx.lineWidth = 1.6
        ctx.globalAlpha = power
        ctx.stroke()
        if (i === 76) {
          const light = ctx.createRadialGradient(x, y, 0, x, y, 28)
          light.addColorStop(0, '#fff')
          light.addColorStop(.14, color)
          light.addColorStop(1, 'transparent')
          ctx.fillStyle = light
          ctx.fillRect(x-28, y-28, 56, 56)
        }
      }
      prevX = x
      prevY = y
    }
  }

  function release(seconds) {
    const ring = clamp(seconds / .54)
    if (ring < 1) {
      const radius = 195 + 144 * (1 - (1-ring)**3)
      const glow = back.createRadialGradient(0,0,radius-90,0,0,radius+20)
      glow.addColorStop(0, 'transparent')
      glow.addColorStop(.82, accent)
      glow.addColorStop(1, 'transparent')
      back.globalAlpha = (1-ring)**3 * .58
      back.fillStyle = glow
      back.fillRect(-360,-360,720,720)
      back.lineWidth = 1.5
      back.strokeStyle = '#fff1cb'
      back.beginPath()
      back.arc(0, 0, radius, 0, tau)
      back.stroke()
    }
    for (const s of sparks) {
      const t = seconds / s.life
      if (t >= 1) continue
      const ctx = s.depth > .5 ? front : back
      // Radial velocity falls to zero while gravity bends the trajectory.
      const r = s.radius + s.speed*t*(2-t)
      const x = Math.cos(s.angle), y = Math.sin(s.angle)
      const length = (4 + 19*s.depth)*(1-t)
      const drop = 34 * seconds**2
      ctx.beginPath()
      ctx.moveTo(x * r, y * r + drop)
      ctx.lineTo(x * (r-length), y * (r-length) + drop)
      ctx.strokeStyle = s.depth > .7 ? accent : '#ffda8d'
      const power = (1-t)**1.35
      ctx.lineWidth = 5 + 6*s.depth
      ctx.globalAlpha = power * .14
      ctx.stroke()
      ctx.lineWidth = .65 + 1.3*s.depth
      ctx.globalAlpha = power
      ctx.stroke()
      ctx.fillStyle = '#fff6db'
      ctx.fillRect(x*r - 1, y*r + drop - 1, 2, 2)
    }
  }

  function draw(now, duration) {
    if (start === undefined) return
    const elapsed = now - start
    if (elapsed >= duration + 900) return reset()
    clear()
    const t = clamp(elapsed / duration)
    if (t < 1) {
      trail(t, 1, '#ffc364')
      trail(t, -1, accent)
    }
    if (elapsed >= duration) release((elapsed-duration)/1000)
  }
  return { begin, draw, reset, destroy: () => layers.forEach(ctx => ctx.canvas.remove()) }
}
