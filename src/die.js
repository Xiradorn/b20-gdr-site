import {
  CanvasTexture, Color, Float32BufferAttribute, IcosahedronGeometry, Matrix4, Mesh,
  PerspectiveCamera, Quaternion, Scene, ShaderMaterial, Vector3, WebGLRenderer,
} from 'three'
import { makeDieFx } from './die-fx.js'

const rollDuration = 1450
// The face order follows IcosahedronGeometry. Opposite faces add up to 21.
const values = [20, 2, 12, 10, 8, 18, 14, 16, 17, 15, 11, 9, 19, 1, 13, 4, 6, 3, 7, 5]
const tile = 384
const side = tile - 16
const height = side * Math.sqrt(3) / 2
const top = (tile - height) / 2
const center = top + height * 2 / 3
const corners = [[tile / 2, top], [8, top + height], [tile - 8, top + height]]

// Seeded mineral grain. All twenty faces share a single texture and draw call.
function makeStone(size) {
  const stone = document.createElement('canvas')
  stone.width = stone.height = size
  const ctx = stone.getContext('2d')
  const image = ctx.createImageData(size, size)
  let seed = 113
  const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const table = Float32Array.from({ length: 256 * 256 }, random)
  function noise(x, y) {
    const index = Math.floor(y) * 256 + Math.floor(x)
    const u = x % 1, v = y % 1
    return (table[index] * (1 - u) + table[index + 1] * u) * (1 - v)
      + (table[index + 256] * (1 - u) + table[index + 257] * u) * v
  }
  const unit = tile / (80 * size)
  for (let i = 0; i < image.data.length; i += 4) {
    const x = (i / 4 % size) * unit, y = Math.floor(i / 4 / size) * unit
    const n = .56 * noise(x, y) + .25 * noise(3 * x, 3 * y)
      + .13 * noise(8 * x, 8 * y) + .06 * noise(27 * x, 27 * y)
    const vein = Math.max(0, 1 - 38 * Math.abs(n - .43))
    const tint = n * n * 82 + 10 * random() + 17 * vein ** 2
    image.data[i] = 5 + tint * .42
    image.data[i + 1] = 13 + tint
    image.data[i + 2] = 17 + tint * .95
    image.data[i + 3] = 255
  }
  ctx.putImageData(image, 0, 0)
  return stone
}

function makeAtlas(size = tile) {
  const atlas = document.createElement('canvas')
  atlas.width = size * 5
  atlas.height = size * 4
  const ctx = atlas.getContext('2d')
  ctx.scale(size / tile, size / tile)
  const stone = makeStone(size)
  const gold = ctx.createLinearGradient(-75, -100, 25, 115)
  const stops = ['#b88551', '#ffe6ad', '#b48a51', '#fae2ad', '#ab723d']
  stops.forEach((color, i) => gold.addColorStop(i / 4, color))

  values.forEach((value, i) => {
    ctx.save()
    ctx.translate(i % 5 * tile, Math.floor(i / 5) * tile)
    ctx.save()
    ctx.translate(tile / 2, tile / 2)
    ctx.rotate(i * Math.PI / 2)
    ctx.drawImage(stone, -tile / 2, -tile / 2, tile, tile)
    ctx.restore()
    ctx.translate(tile / 2, center)
    function border(inset, width, color) {
      ctx.beginPath()
      ctx.moveTo(0, -height * 2 / 3 + inset * 2)
      ctx.lineTo(-side / 2 + Math.sqrt(3) * inset, height / 3 - inset)
      ctx.lineTo(side / 2 - Math.sqrt(3) * inset, height / 3 - inset)
      ctx.closePath()
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.stroke()
    }
    border(0, 22, '#100f0e')
    border(0, 14, gold)
    border(0, 3, '#fff0bd')
    border(15, 2, gold)
    border(20, 1, '#927444')

    ctx.fillStyle = ctx.strokeStyle = gold
    ctx.save()
    for (let j = 0; j < 3; j++) {
      const tip = -height * 2 / 3 + 30
      ctx.beginPath()
      ctx.moveTo(0, tip)
      ctx.lineTo(10, tip + 27)
      ctx.lineTo(0, tip + 52)
      ctx.lineTo(-10, tip + 27)
      ctx.closePath()
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, tip + 14)
      ctx.lineTo(5, tip + 27)
      ctx.lineTo(0, tip + 40)
      ctx.lineTo(-5, tip + 27)
      ctx.fill()
      ctx.beginPath()
      ctx.arc(0, tip + 60, 2.5, 0, 2 * Math.PI)
      ctx.fill()
      ctx.rotate(2 * Math.PI / 3)
    }
    ctx.restore()
    ctx.font = 'bold ' + (value < 10 ? 144 : 121) + 'px Georgia, "Times New Roman", serif'
    ctx.textAlign = 'center'
    const label = String(value)
    const baseline = ctx.measureText(label).actualBoundingBoxAscent / 2 + 5
    ctx.shadowColor = '#000'
    ctx.shadowBlur = 7
    ctx.shadowOffsetY = 4
    ctx.fillText(label, 0, baseline)
    if (value === 6 || value === 9) ctx.fillRect(-18, baseline + 12, 36, 3)
    ctx.restore()
  })
  return atlas
}

function makeFaces(geometry) {
  const { position, normal, uv } = geometry.attributes
  const tangent = [], barycentric = []
  const faces = values.map((value, i) => {
    const z = new Vector3().fromBufferAttribute(normal, 3 * i).normalize()
    const points = [0, 1, 2].map(j => {
      // Point the neighbours of 20 outwards.
      const k = 3 * i + (j + (i === 1 || i === 6 ? 1 : 0)) % 3
      const [x, y] = corners[j]
      uv.setXY(k, (i % 5 + x / tile) / 5, (Math.floor(i / 5) + y / tile) / 4)
      barycentric[3 * k] = Number(j === 0)
      barycentric[3 * k + 1] = Number(j === 1)
      barycentric[3 * k + 2] = Number(j === 2)
      return new Vector3().fromBufferAttribute(position, k)
    })
    const x = points[2].clone().sub(points[1]).normalize()
    const y = z.clone().cross(x).normalize()
    for (let j = 0; j < 3; j++) tangent.push(...x.toArray())
    // The inverse of the printed face's basis places that number upright towards the camera.
    const pose = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, z)).invert()
    return { value, pose, points, normal: z }
  })
  geometry.setAttribute('edgeAxis', new Float32BufferAttribute(tangent, 3))
  geometry.setAttribute('barycentric', new Float32BufferAttribute(barycentric, 3))
  return faces
}

function webglPainter(canvas, context, camera, geometry, atlas) {
  const renderer = new WebGLRenderer({ canvas, context, alpha: true, antialias: true })
  const scene = new Scene()
  const map = new CanvasTexture(atlas)
  map.flipY = false
  map.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy())
  const material = new ShaderMaterial({
    uniforms: { atlas: { value: map }, time: { value: 0 }, accent: { value: new Color() } },
    vertexShader: `
      attribute vec3 edgeAxis, barycentric;
      varying vec3 vNormal, vAxis, vEdge, vView;
      varying vec2 vUV;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.);
        vView = -p.xyz;
        vAxis = normalMatrix * edgeAxis;
        vNormal = normalMatrix * normal;
        vEdge = barycentric;
        vUV = uv;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      uniform sampler2D atlas;
      uniform float time;
      uniform vec3 accent;
      varying vec3 vNormal, vAxis, vEdge, vView;
      varying vec2 vUV;
      void main() {
        vec3 base = texture2D(atlas, vUV).rgb;
        float metal = smoothstep(.18, .49, base.r);
        float d = min(vEdge.x, min(vEdge.y, vEdge.z));
        // The closest edge determines the direction of the rounded gold bevel.
        vec2 side = d == vEdge.x ? vec2(0., -1.) : vec2(d == vEdge.y ? .866 : -.866, .5);
        vec3 outwards = side.x * vAxis + side.y * cross(vNormal, vAxis);
        float bevel = .5 * (1. - smoothstep(.0, .016, d))
          - .55 * smoothstep(.012, .023, d) * (1. - smoothstep(.023, .034, d))
          + .28 * smoothstep(.028, .035, d) * (1. - smoothstep(.035, .05, d));
        vec3 n = normalize(vNormal + bevel * outwards);
        vec3 v = normalize(vView);
        vec3 key = normalize(vec3(sin(time * .65), .88, .75));
        vec3 reflected = reflect(-v, n);
        float facing = clamp(dot(n, v), 0., 1.);
        float fresnel = pow(1. - facing, 3.);
        float diffuse = max(dot(n, key), 0.);
        float shine = pow(max(dot(reflected, key), 0.), 46.);
        float streak = pow(max(1. - abs(reflected.x + .26 * reflected.y - .56 * sin(time * .38)), 0.), 10.);
        vec3 warm = vec3(1., .8, .51);
        vec3 mineral = mix(base, accent * (.02 + base.g * 1.12), .56);
        vec3 stone = mineral * (.53 + .82 * diffuse) + accent * (.14 * fresnel + .056 * streak)
          + warm * (.16 * shine);
        vec3 gold = base * (.43 + .42 * diffuse + .42 * facing)
          + warm * (.7 * shine + .3 * streak + .36 * fresnel);
        gl_FragColor = vec4(mix(stone, gold, metal), 1.);
      }`,
  })
  const mesh = new Mesh(geometry, material)
  scene.add(mesh)
  return {
    tint(color) { material.uniforms.accent.value.setStyle(color).convertLinearToSRGB() },
    resize: size => renderer.setSize(size, size, false),
    draw(pose, lift, time) {
      mesh.quaternion.copy(pose)
      mesh.position.y = lift
      material.uniforms.time.value = time
      renderer.render(scene, camera)
    },
    dispose() {
      material.dispose()
      map.dispose()
      renderer.dispose()
    },
  }
}

// Without WebGL, project the same triangles and affine-map their artwork onto Canvas 2D.
function canvasPainter(canvas, camera, faces, atlas) {
  const ctx = canvas.getContext('2d')
  const size = atlas.width / 5
  const projected = [new Vector3(),new Vector3(),new Vector3()]
  const n = new Vector3(), light = new Vector3(-.28,.45,.85).normalize()
  let accent
  camera.updateMatrixWorld()
  return {
    tint(color) { accent = color },
    resize(size) { canvas.width = canvas.height = size },
    draw(pose, lift) {
      const r = canvas.width / 2
      ctx.clearRect(0, 0, 2 * r, 2 * r)
      faces.forEach(({ points,normal }, i) => {
        n.copy(normal).applyQuaternion(pose)
        if (n.z <= 0) return
        for (let j=0; j<3; j++) {
          const p = projected[j].copy(points[j]).applyQuaternion(pose)
          p.y += lift
          p.project(camera)
          p.x = (1 + p.x) * r
          p.y = (1 - p.y) * r
        }
        const [a,b,c] = projected
        const ux = (c.x - b.x) / side, uy = (c.y - b.y) / side
        const vx = ((b.x + c.x) / 2 - a.x) / height, vy = ((b.y + c.y) / 2 - a.y) / height
        const area = ux * vy - uy * vx
        if (area <= 0) return
        ctx.save()
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.lineTo(c.x, c.y)
        ctx.closePath()
        ctx.strokeStyle = '#ad884e'
        ctx.stroke()
        ctx.clip()
        ctx.transform(ux, uy, vx, vy, a.x - ux * tile / 2 - vx * top, a.y - uy * tile / 2 - vy * top)
        ctx.drawImage(atlas, i % 5 * size, Math.floor(i / 5) * size, size, size, 0, 0, tile, tile)
        const diffuse = Math.max(0,n.dot(light))
        ctx.fillStyle = '#00070d'
        ctx.globalAlpha = Math.max(0, .55 - .5 * diffuse - .13*n.z)
        ctx.fill()
        if (accent) {
          ctx.fillStyle = accent
          ctx.globalAlpha = .08 + .32 * diffuse ** 14
          ctx.fill()
        }
        ctx.restore()
      })
    },
    dispose() {},
  }
}

// Project the same twenty textured triangles onto a small surface while the
// die travels. This avoids holding another WebGL context on mobile devices.
export function makeTraveller(canvas) {
  const camera = new PerspectiveCamera(29, 1, .1, 12)
  camera.position.z = 4.32
  const geometry = new IcosahedronGeometry(1)
  const faces = makeFaces(geometry)
  const painter = canvasPainter(canvas, camera, faces, makeAtlas(128))
  geometry.dispose()
  painter.resize(196)
  const axis = new Vector3(.74, 1, .28).normalize()
  const bank = new Vector3(0,0,1)
  const pose = new Quaternion(), turn = new Quaternion()
  return (angle, color) => {
    painter.tint(color)
    pose.setFromAxisAngle(axis,angle).multiply(faces[0].pose)
    pose.premultiply(turn.setFromAxisAngle(bank,.31*Math.sin(angle)))
    painter.draw(pose,0)
  }
}

export async function mountDie(container, onResult, motion) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('role', 'button')
  canvas.setAttribute('aria-label', 'Tira il dado a venti facce')
  canvas.tabIndex = 0
  canvas.style.cssText = 'display:block;width:100%;height:100%;touch-action:pan-y;cursor:grab'
  const camera = new PerspectiveCamera(29, 1, .1, 12)
  camera.position.z = 4.32
  const geometry = new IcosahedronGeometry(1)
  const faces = makeFaces(geometry)
  // The handheld die needs about 250 pixels per face at 2x density.
  const atlas = makeAtlas(innerWidth <= 760 ? 256 : tile)
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true })
  const painter = gl ? webglPainter(canvas, gl, camera, geometry, atlas) : canvasPainter(canvas, camera, faces, atlas)
  function tint() {
    const accent = getComputedStyle(container).getPropertyValue('--accent').trim()
    painter.tint(accent || '#83c7c8')
  }
  tint()
  container.append(canvas)

  const events = new AbortController()
  const listen = (target, type, fn) => target.addEventListener(type, fn, { signal: events.signal })
  let visible = false, destroyed = false, frame = 0, drag, spin, result, fx
  let entrance, goal = 0, velocity = 0, last = 0, measure = true
  const pose = faces[0].pose.clone()
  const axis = new Vector3(), turn = new Quaternion(), target = new Quaternion()

  function requestFrame() {
    if ((visible || spin) && !document.hidden && !destroyed && !frame) frame = requestAnimationFrame(render)
  }

  // Sample layout once per changed frame. A critically damped spring keeps
  // angular velocity continuous when a wheel step reverses the direction.
  function entranceAngle(now) {
    if (measure) {
      const top = container.getBoundingClientRect().top / innerHeight
      goal = Math.max(0, Math.min(1, (top - .55) / .45))
      entrance ??= goal
      measure = false
    }
    const dt = last ? Math.min(.04, (now - last) / 1000) : 0
    last = now
    const rate = 18, decay = Math.exp(-rate * dt)
    const offset = entrance - goal
    const slope = velocity + rate * offset
    entrance = goal + (offset + slope * dt) * decay
    velocity = (velocity - rate * slope * dt) * decay
    return entrance * Math.PI * .8
  }

  function render(now) {
    frame = 0
    if ((!visible && !spin) || document.hidden || destroyed || document.querySelector('dialog[open]')) return
    // The canvas may intersect the gallery before the traveller hands off.
    if (!spin && !drag && container.classList.contains('in-flight') && document.activeElement !== canvas) return
    const time = motion.matches ? 0 : now / 1000
    let lift = .025 * Math.sin(time * 1.5)
    if (!drag) {
      const angle = result || spin || motion.matches ? 0 : entranceAngle(now)
      axis.set(.7, 1, .15).normalize()
      target.copy((spin?.face || result || faces[0]).pose)
      target.premultiply(turn.setFromAxisAngle(axis, angle + .095 * Math.sin(time * .84)))
      target.premultiply(turn.setFromAxisAngle(axis.set(0, 0, 1), .048 * Math.sin(time * .6)))
    }
    if (spin) {
      const t = motion.matches ? 1 : Math.min(1, Math.max(0, (now - spin.start) / rollDuration))
      const ease = 1 - (1 - t) ** 3
      pose.slerpQuaternions(spin.from, target, ease)
      pose.premultiply(turn.setFromAxisAngle(spin.axis, 4 * Math.PI * ease))
      lift += .055 * Math.sin(t * Math.PI)
      if (t === 1) {
        result = spin.face
        spin = null
        canvas.setAttribute('aria-label', 'Risultato ' + result.value + '. Tira di nuovo')
        canvas.style.cursor = 'grab'
        onResult?.(result.value)
      }
    } else if (!drag) {
      pose.copy(target)
    }
    if (destroyed) return
    // Let an active roll report its result even if the die has just left the viewport.
    if (visible) {
      painter.draw(pose, lift, time)
      if (motion.matches) fx?.reset()
      else fx?.draw(now, rollDuration)
    }
    if ((!motion.matches && !drag) || spin) requestFrame()
  }

  function roll() {
    if (spin || destroyed) return false
    const direction = drag?.moved ? drag.axis : new Vector3(Math.random() - .5, 1, Math.random() - .5)
    spin = {
      axis: direction.normalize(), from: pose.clone(), start: performance.now(),
      face: faces[Math.floor(Math.random() * faces.length)],
    }
    if (visible && !motion.matches) {
      fx ??= makeDieFx(container)
      fx?.begin(spin)
    }
    drag = null
    canvas.style.cursor = 'progress'
    requestFrame()
    return true
  }

  listen(canvas, 'pointerdown', e => {
    if (spin || drag || e.button !== 0) return
    fx?.reset()
    canvas.setPointerCapture(e.pointerId)
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pose: pose.clone(), axis: new Vector3() }
    canvas.style.cursor = 'grabbing'
  })
  listen(canvas, 'pointermove', e => {
    if (drag?.id !== e.pointerId) return
    const dx = e.clientX - drag.x, dy = e.clientY - drag.y
    const distance = Math.hypot(dx, dy)
    if (distance < 4) return
    drag.moved = true
    drag.axis.set(dy, dx, 0).normalize()
    pose.copy(drag.pose).premultiply(turn.setFromAxisAngle(drag.axis, distance * 5 / canvas.clientWidth))
    requestFrame()
  })
  listen(canvas, 'pointerup', e => { if (drag?.id === e.pointerId) roll() })
  listen(canvas, 'lostpointercapture', e => {
    if (drag?.id !== e.pointerId) return
    drag = null
    canvas.style.cursor = 'grab'
    requestFrame()
  })
  listen(canvas, 'keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault()
      if (!e.repeat) roll()
    }
  })
  listen(canvas, 'click', e => { if (e.detail === 0) roll() })
  function markEntrance() { measure = true }
  const sizeObserver = new ResizeObserver(() => {
    const pixels = Math.min(1024, Math.round(container.clientWidth * Math.min(devicePixelRatio, 2)))
    if (pixels > 0 && (pixels !== canvas.width || pixels !== canvas.height)) painter.resize(pixels)
    markEntrance()
    requestFrame()
  })
  const viewObserver = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting
    if (!visible) {
      last = velocity = 0
      fx?.reset()
    }
    markEntrance()
    requestFrame()
  })
  sizeObserver.observe(container)
  viewObserver.observe(container)
  const arrivalObserver = new MutationObserver(requestFrame)
  arrivalObserver.observe(container, { attributeFilter: ['class'] })
  listen(canvas, 'focus', requestFrame)
  listen(window, 'scroll', markEntrance)
  listen(window, 'resize', markEntrance)
  listen(document, 'visibilitychange', requestFrame)
  // Dialog close doesn't bubble. Each close retries, including nested players.
  document.addEventListener('close', requestFrame, { capture: true, signal: events.signal })
  listen(motion, 'change', () => {
    entrance = velocity = last = 0
    markEntrance()
    requestFrame()
  })
  return {
    roll,
    reset() {
      tint()
      spin = drag = result = null
      fx?.reset()
      canvas.setAttribute('aria-label', 'Tira il dado a venti facce')
      canvas.style.cursor = 'grab'
      entrance = undefined
      last = velocity = 0
      markEntrance()
      requestFrame()
    },
    destroy() {
      if (destroyed) return
      destroyed = true
      cancelAnimationFrame(frame)
      events.abort()
      sizeObserver.disconnect()
      viewObserver.disconnect()
      arrivalObserver.disconnect()
      fx?.destroy()
      painter.dispose()
      geometry.dispose()
      canvas.remove()
    },
  }
}
