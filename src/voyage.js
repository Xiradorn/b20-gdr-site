const turn = Math.PI * 2
const limit = x => Math.max(0, Math.min(1, x))
const lerp = (a,b,t) => a+(b-a)*t
function ease(a,b,x) {
  const t = limit((x-a)/(b-a))
  return t*t*(3-2*t)
}

function move(from,to,t) {
  return {
    x: lerp(from.x,to.x,t), y: lerp(from.y,to.y,t),
    size: lerp(from.size,to.size,t), angle: lerp(from.angle,to.angle,t),
    alpha: lerp(from.alpha,to.alpha,t),
  }
}

// The tail lives in a small tile following the stone. Its lifetime is in
// milliseconds, so screen refresh rate and the direction of travel don't matter.
function makeTail(canvas) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return () => false
  canvas.width = canvas.height = 352
  ctx.translate(176,176)
  ctx.lineCap = 'round'
  ctx.globalCompositeOperation = 'lighter'
  const path = []
  canvas.hidden = true
  return (pose,color,time) => {
    while (path.length && time - path[0].time > 260) path.shift()
    const previous = path.at(-1)
    if (previous && Math.hypot(previous.x-pose.x, previous.y-pose.y) > 160) path.length = 0
    if (!previous || Math.abs(previous.x-pose.x)+Math.abs(previous.y-pose.y) > 1) {
      path.push({x:pose.x,y:pose.y,time})
    }
    // A stationary die still spins when changing worlds. Keep the much
    // larger, transparent trail off the compositor until it moves again.
    if (path.length<2) {
      if (!canvas.hidden) canvas.hidden = true
      return false
    }
    if (canvas.hidden) canvas.hidden = false
    ctx.clearRect(-176,-176,352,352)
    for (let i=1;i<path.length;i++) {
      const a = path[i-1], b = path[i]
      const f = (time-b.time)/260
      const power = (1-f)**2
      const x = b.x-pose.x, y = b.y-pose.y
      ctx.beginPath()
      ctx.moveTo(a.x-pose.x,a.y-pose.y)
      ctx.lineTo(x,y)
      ctx.lineWidth = Math.max(.5,pose.size*.13*power)
      ctx.globalAlpha = power*.21
      ctx.strokeStyle = color
      ctx.stroke()
      ctx.lineWidth = Math.max(.45,pose.size*.027*power)
      ctx.globalAlpha = .8*power
      ctx.strokeStyle = '#fff2bf'
      ctx.stroke()
      const dx = x+Math.sin(b.time*1.72)*30*f
      const dy = y+Math.sin(b.time*.93)*26*f
      ctx.fillStyle = color
      ctx.fillRect(dx,dy,2.1,2.1)
    }
    return true
  }
}

export function mountVoyage(motion) {
  const find = name => document.querySelector(name)
  const image = find('.inn-frame img')
  const room = find('#community')
  const worlds = find('#strumenti')
  const die = find('#die')
  const layer = document.createElement('div')
  layer.className = 'voyage'
  layer.setAttribute('aria-hidden','true')
  layer.innerHTML = '<canvas class="comet"></canvas><canvas class="traveller"></canvas>'
  const light = document.createElement('i')
  light.className = 'palm-star'
  light.setAttribute('aria-hidden','true')
  layer.hidden = light.hidden = true
  image.parentElement.append(light)
  document.body.append(layer)

  const gold = '#ffbd62'
  let gem = gold, pigment, book, draw, tail, loading
  let frame = 0, last = 0, dirty = true, portal = 0, scroll, follow, seal = 0
  let w,h,view,mobile,roomY,roomHeight,worldY,copyBottom,copyLeft,bookY,bookX,bookSize,dieY,dieX,dieSize
  let scale,left,top,rendered,previous,flip = 0
  const screenY = node => node.getBoundingClientRect().top + scrollY
  function measure() {
    dirty = false
    w = document.documentElement.clientWidth
    h = innerHeight
    view = Math.min(h,find('.hero-stage').offsetHeight)
    mobile = w <= 760
    roomY = screenY(room)
    // The roll ends with the painting, even when more chapters follow it.
    roomHeight = room.offsetHeight
    worldY = screenY(worlds)
    const text = room.querySelector('.chapter-copy')
    copyBottom = roomY+text.offsetTop+text.offsetHeight
    copyLeft = text.offsetLeft
    const page = book.getBoundingClientRect()
    bookX = page.left+page.width*.7145
    bookY = page.top+scrollY+page.height*.53
    bookSize = page.width*.10
    const target = die.getBoundingClientRect()
    dieX = target.left+target.width/2
    dieY = target.top+scrollY
    dieSize = target.width

    // Object-fit: cover puts the hand and map in different places on a phone.
    const [u,v] = getComputedStyle(image).objectPosition.split(' ').map(parseFloat)
    scale = Math.max(image.clientWidth/1672,image.clientHeight/941)
    left = (image.clientWidth-1672*scale)*u/100
    top = (image.clientHeight-941*scale)*v/100
    light.style.left = left+421*scale+'px'
    light.style.top = top+365*scale+'px'
    light.style.width = light.style.height = 166*scale+'px'
  }

  function throughPortal() {
    const t = portal
    const centre = Math.min(w,view)
    const size = Math.min(144,centre*.2)
    const emerge = ease(.015,.23,t)
    const glow = ease(.015,.14,t)
    const key = {
      x: w*lerp(mobile ? .36 : .63,.5,emerge),
      y: view*lerp(mobile ? .31 : .55,.5,emerge) - .075*view*Math.sin(Math.PI*emerge),
      size: size*(.16+.84*glow), angle: turn*(emerge-1), alpha:glow,
    }
    if (t <= .33) return key

    // Read the same camera as the inn. The coordinates stay registered to
    // the painting as it is magnified, cropped and finally released.
    const roomImage = image.getBoundingClientRect()
    const zoom = roomImage.width/image.clientWidth
    const descent = ease(.65,.92,t)
    const roll = ease(.89,1,t) + ease(0,.22,(scroll-roomY)/roomHeight)
    const dieScale = zoom*scale
    const token = Math.max(39, Math.min(102,dieScale*104))
    const fall = Math.sin(Math.PI*descent)
    const bounce = Math.sin(Math.PI*ease(.92,.99,t))
    const table = {
      x: roomImage.left + zoom*left + dieScale*(lerp(421,516,descent) + 128*roll + 66*fall),
      y: roomImage.top + zoom*top + dieScale*lerp(365,763,descent) - token*(.39*descent+.18*bounce)
        + Math.max(0,scrollY-roomY)-Math.max(0,scroll-roomY),
      size: token*(1+.34*fall),
      angle: turn*(descent+.5*roll), alpha:1,
    }
    if (!mobile && descent>0) table.x = Math.min(table.x,copyLeft-table.size*.64)
    return move(key,table,ease(.33,.56,t))
  }

  function flight() {
    const exit = (scroll-roomY)/roomHeight
    const lift = ease(mobile ? .02 : .16, mobile ? .21 : .84, exit)
    const horizon = (worldY-scroll)/h
    const sky = ease(.15,-.26,horizon)
    // Stay in the outside margin at text height. Arc briefly into the
    // portrait when the next world comes into view.
    const margin = {
      x: w*(mobile ? .967 : .958),
      y: h*(mobile ? .31 : .39),
      size: Math.min(63,w*(mobile ? .045 : .048)),
      angle: 3*turn, alpha:.84,
    }
    if (portal < 1 || lift < 1) {
      const table = throughPortal()
      const p = move(table,margin,lift)
      // In landscape the table can be below the fold. Hold at the near
      // edge until there is room to pass under the last line of text.
      const edge = h-p.size*.62
      if (!mobile) {
        const clearance = copyBottom-scroll+p.size*.77
        p.y = lerp(p.y,Math.max(p.y,clearance),ease(.16,.27,exit))
        if (exit > 0) {
          const cross = ease(0,h*.64,edge-clearance)
          p.x = Math.min(p.x,lerp(copyLeft-p.size*.64,margin.x,cross))
        }
      }
      p.y = Math.min(p.y,edge)
      return p
    }
    const crest = Math.sin(sky*Math.PI)
    margin.x -= crest*w*(mobile ? .068 : .063)
    margin.y -= crest*h*.06
    // At the portrait crop the jewellery touches the right edge. Fly above
    // it while the panorama is docked, then rejoin the path to the book.
    if (mobile && h>w) {
      const rise = ease(.44,.15,horizon)*(1-ease(.02,-.25,horizon))
      margin.y = lerp(margin.y,Math.max(98,h*.14),rise)
    }
    margin.size *= 1+.46*crest
    margin.angle += turn*sky

    const relative = (bookY-scroll)/h
    const open = ease(1.14,.62,relative)
    const leave = ease(.30,.02,relative)
    if (open>0 && leave<1) {
      const mark = {
        x: bookX, y: bookY-scroll, angle:5*turn, size:bookSize*(.18+.82*seal), alpha:seal,
      }
      margin.angle = leave ? 6*turn : 4*turn
      const amount = open*(1-leave)
      const p = move(margin,mark,amount)
      // Move down beside the controls before crossing the edge of the page.
      p.x = lerp(margin.x,mark.x,ease(mobile ? .48 : .22,1,amount))
      p.y = lerp(margin.y,mark.y,ease(0,.82,amount))
      return p
    }

    // Converge on the actual interactive canvas before the chapter comes
    // into view. From here on its normal camera, gestures and roll take over.
    if (leave) margin.angle = 6*turn
    const relativeDie = (dieY-scroll)/h
    // Drop through the gutter first to avoid crossing the gallery controls.
    margin.y = lerp(margin.y,.92*h,ease(1.43,1,relativeDie))
    const arrive = ease(1.01,.8,relativeDie)
    if (arrive>0) {
      const join = ease(.82,.68,relativeDie)
      const landing = .13+.87*ease(.82,.37,relativeDie)
      const p = move(margin,{
        x:dieX, y:dieY-scroll+dieSize*landing*.5,
        angle:7*turn, size:dieSize*landing, alpha:1-join,
      },arrive)
      p.y -= h*.04*Math.sin(arrive*Math.PI)
      return p
    }
    return margin
  }

  function request() {
    if (!frame && draw && !motion.matches && !document.hidden) frame = requestAnimationFrame(render)
  }
  function resize() {
    dirty = true
    previous = undefined
    request()
  }
  function render(now) {
    frame = 0
    if (document.hidden || motion.matches || find('dialog[open]')) return
    if (dirty) measure()
    // A scroll after a long pause still starts with one normal frame.
    const dt = last && now-last < 64 ? Math.min(28,now-last) : 16
    last = now
    const destination = Math.max(roomY,scrollY)
    if (scroll === undefined || Math.abs(destination-scroll)>h*1.1) {
      follow = scroll = destination
      previous = undefined
    } else {
      const weight = 1-Math.exp(-dt/64)
      follow += (destination-follow)*weight
      scroll += (follow-scroll)*weight
      if (Math.abs(destination-scroll)+Math.abs(destination-follow)<.12) follow = scroll = destination
    }
    const open = Number(book.classList.contains('unbound'))
    seal += (open-seal)*(1-Math.exp(-dt/75))
    if (Math.abs(open-seal)<.002) seal = open
    if (scroll !== destination || seal !== open) request()

    const relative = (dieY-scroll)/h
    const p = portal && relative>=.68 ? flight() : null
    die.classList.toggle('arriving',relative>.37)
    die.classList.toggle('in-flight',relative>=.82)
    if (relative>.37 && (relative<1.1 || die.style.getPropertyValue('--join') !== '0')) {
      die.style.setProperty('--landing',.13+.87*ease(.82,.37,relative))
      die.style.setProperty('--join',ease(.82,.68,relative))
      die.style.setProperty('--lag', (destination-scroll)*ease(.37,.6,relative)+'px')
    }
    const star = ease(.65,.71,portal)
    light.hidden = !star
    if (star) light.style.opacity = star
    layer.hidden = !p || p.alpha < .005
    if (layer.hidden) {
      previous = rendered = undefined
      flip = 0
      return
    }
    // On a short screen one wheel step can span an entire arc. Limit
    // the speed in screen space, allowing fast flicks to catch up quickly.
    if (previous) {
      const dx = p.x-previous.x, dy = p.y-previous.y
      const distance = Math.hypot(dx,dy)
      const stride = Math.max(dt*2,distance*(1-Math.exp(-dt/52)))
      if (distance > stride) {
        p.x = previous.x + dx*stride/distance
        p.y = previous.y + dy*stride/distance
        request()
      }
    }
    previous = p
    if (flip) {
      p.angle -= turn*ease(0,1,flip)
      flip = Math.max(0,flip-dt/850)
      request()
    }
    // Let the spin catch up even when a short landscape screen compresses
    // a whole leg of the journey into a single wheel step.
    const delta = p.angle-(rendered ?? p.angle)
    if (Math.abs(delta)>.004 && Math.abs(delta)<turn) {
      const step = delta*(1-Math.exp(-dt/45))
      p.angle = rendered+Math.max(-dt*.015,Math.min(dt*.015,step))
      request()
    }
    const color = scroll > roomY+h*.31 ? gem : gold
    if (rendered !== p.angle || pigment !== color) {
      draw(p.angle,color)
      rendered = p.angle
      pigment = color
      layer.style.setProperty('--light',color)
    }
    layer.style.transform = 'translate3d('+p.x+'px,'+p.y+'px,0)'
    layer.style.opacity = p.alpha
    layer.style.setProperty('--size',p.size/100)
    layer.style.setProperty('--contact',ease(.82,.94,portal)*ease(.24,.09,(scroll-roomY)/h))
    if (tail(p,color,now)) request()
  }

  function start() {
    if (motion.matches || draw || loading) return
    loading = true
    import('./die.js').then(module => {
      loading = false
      if (motion.matches) return
      book = find('.grimoire')
      if (!book) return
      draw = module.makeTraveller(layer.querySelector('.traveller'))
      tail = makeTail(layer.querySelector('.comet'))
      const observer = new ResizeObserver(resize)
      for (const element of [document.body, room, image, worlds, book, die]) observer.observe(element)
      new MutationObserver(request).observe(book,{attributes:true,attributeFilter:['class']})
      addEventListener('resize',resize)
      addEventListener('scroll',request,{passive:true})
      document.addEventListener('close',request,true)
      document.addEventListener('visibilitychange',request)
      resize()
    }).catch(() => { layer.hidden = true })
  }
  function defer() {
    if ('requestIdleCallback' in window) requestIdleCallback(start,{timeout:1300})
    else setTimeout(start,350)
  }
  if (!motion.matches) defer()
  motion.addEventListener('change',() => {
    layer.hidden = light.hidden = true
    die.classList.remove('arriving','in-flight')
    scroll = undefined
    if (!motion.matches) {
      if (draw) resize()
      else defer()
    }
  })
  return {
    portal(value) {
      if (portal === value) return
      portal = value
      request()
    },
    world(game) {
      if (draw && !motion.matches && Math.abs(worldY-scroll)<h*.5) flip = 1
      gem = game.color
      request()
    },
  }
}
