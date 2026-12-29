// Silhouettes in the same 860-unit coordinate system as the painted lights.
// Retain a soft margin along fine hair and fur, and the gap under the D&D sword.
const profiles = {
  dnd: 'M302 -5L399 238L397 254Q352 266 361 296Q375 278 407 279L410 302L402 334Q398 371 373 432L348 493H875V-6H675Q595 -2 590 74L585 89L589 101L584 119L591 145Q597 160 629 157L623 182Q550 165 518 208L488 255L482 293L479 279L467 268L484 241L453 246L318 -5Z',
  vampire: 'M281 493Q409 458 430 422Q425 350 475 329Q469 297 502 287Q500 250 548 229Q484 179 521 114Q546 34 606 18Q663 -17 725 5L875 -12V493Z',
  dishonored: 'M420 493L463 451L494 405L554 353L508 280L562 254L551 206L555 186L537 173L543 162Q507 158 528 108L512 89L521 57Q550 5 690 -3H875V493Z',
  cyberpunk: 'M397 493L472 401L523 357L500 306L630 239L618 224L559 229L549 188Q465 125 595 20L644 -5H875V493Z',
  werewolf: 'M353 493L389 447Q459 403 478 334Q484 273 577 225L544 197L552 165L543 121L551 87L544 20L574 45L618 -4H875V493Z',
  hunter: 'M342 493Q379 406 448 361Q464 283 519 264L564 206L604 201L596 149Q588 59 667 -4H875V493Z',
}
const width = 860, height = width*941/1672
const lens = 860, subjectZ = 215
const clamp = n => Math.min(1,Math.max(0,n))

// Only the selected character needs a transparent plate. Rasterise the
// outline once, at native resolution, and reuse it during the shot.
function expose(plate,id,source,start,end) {
  const scale = source.naturalWidth/width
  plate.width = Math.ceil((end-start)*scale)
  plate.height = source.naturalHeight
  const ctx = plate.getContext('2d')
  if (!ctx) return false
  const path = new Path2D(profiles[id])
  ctx.setTransform(scale,0,0,scale,-start*scale,0)
  ctx.lineJoin = 'round'
  ctx.fill(path)
  for (let i=6;i>0;i--) {
    ctx.globalAlpha = .038*(7-i)
    ctx.lineWidth = i*4
    ctx.stroke(path)
  }
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-in'
  ctx.drawImage(source,0,0,width,height)
  return true
}

export function worldDepth(rail,ctx) {
  const plate = document.createElement('canvas')
  const view = { x:0, y:0, size:1, nearX:0, nearY:0, light:0, u:.5, v:.5, image:null }
  const pose = { x:0, y:0, size:1, left:0, top:0, scale:1 }
  const saved = { ...pose }
  let base, paintedAt = -1
  let id, art, backdrop, source, reveal = 0, touch = 0
  let start, end, edge
  let u = .5, v = .5, active = false, aspect = 1
  const aim = e => {
    if (!e.isPrimary || (e.type==='pointermove' && e.buttons)) return
    const box = rail.getBoundingClientRect()
    u = clamp((e.clientX-box.left)/box.width)
    v = clamp((e.clientY-box.top)/box.height/aspect)
    if (view.light<.01) { view.u = u; view.v = v }
    touch = e.pointerType==='mouse' ? 0 : .95
    active = !touch
  }
  function release() { active = false }
  rail.addEventListener('pointermove',aim,{passive:true})
  rail.addEventListener('pointerdown',aim,{passive:true})
  rail.addEventListener('pointerleave',release)
  rail.addEventListener('pointercancel',() => { release(); touch = 0 })
  rail.addEventListener('scroll',() => { release(); touch = 0 },{passive:true})

  function reset() {
    paintedAt = -1
    backdrop?.classList.remove('composed')
    if (source) source.onload = null
    source = view.image = null
    active = false
    touch = reveal = view.light = view.x = view.y = view.nearX = view.nearY = 0
    view.size = 1
  }
  function select(game,layer,style) {
    reset()
    id = game
    backdrop = layer
    art = style
  }
  function fit(fraction,scale,left) {
    paintedAt = -1
    backdrop.classList.remove('composed')
    aspect = fraction
    // At rest the camera sees the widest crop. Leave room for the
    // nearest shoulder to drift past either side in response to touch.
    start = Math.max(0,Math.floor(-left/scale)-16)
    end = Math.min(width,Math.ceil((ctx.canvas.width-left)/scale)+16)
    edge = Math.max(270,start)
    if (view.image && !expose(plate,id,view.image,edge,end)) reset()
  }
  function load() {
    const url = art.backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)?.[1]
    if (!url) return
    const image = source = new Image()
    image.decoding = 'async'
    image.onload = () => {
      if (source!==image || !expose(plate,id,image,edge,end)) return
      view.image = image
    }
    image.src = url
  }
  function draw(brush,alpha) {
    brush.setTransform(pose.scale,0,0,pose.scale,pose.left,pose.top)
    if (aspect<.99) {
      brush.globalAlpha = 1
      const unit = view.image.naturalWidth/width
      brush.drawImage(view.image,start*unit,0,(end-start)*unit,view.image.naturalHeight,
        start,0,end-start,height)
      if (!backdrop.classList.contains('composed')) backdrop.classList.add('composed')
    }
    brush.save()
    brush.globalAlpha = alpha
    brush.transform(pose.size,0,0,pose.size,pose.x,pose.y)
    brush.drawImage(plate,edge,0,plate.width*width/view.image.naturalWidth,height)
    brush.restore()
  }

  // Measure displacement at the extremes of the visible crop. The camera
  // and portrait are independent; either one can invalidate the saved shot.
  function shift(dx,dy,ds) {
    return Math.max(Math.abs(dx+ds*start),Math.abs(dx+ds*end),Math.abs(dy),Math.abs(dy+ds*height))
  }
  function compose(t,level) {
    if (!base) base = document.createElement('canvas').getContext('2d',{alpha:false})
    if (!base) return draw(ctx,1)
    if (base.canvas.width!==ctx.canvas.width) base.canvas.width = ctx.canvas.width
    if (base.canvas.height!==ctx.canvas.height) base.canvas.height = ctx.canvas.height
    const dx = pose.left-saved.left, dy = pose.top-saved.top
    const limit = level===1 ? .21 : .39
    if (t-paintedAt>.12 || shift(dx,dy,pose.scale-saved.scale)>limit ||
        shift(dx+pose.x*pose.scale-saved.x*saved.scale,dy+pose.y*pose.scale-saved.y*saved.scale,
          pose.scale*pose.size-saved.scale*saved.size)>limit) {
      draw(base,1)
      Object.assign(saved,pose)
      paintedAt = t
    }
    // A one-to-one copy preserves eyes and lettering. Project glints and
    // curved details from this exact pose, even on a reused background.
    ctx.resetTransform()
    ctx.globalAlpha = 1
    ctx.drawImage(base.canvas,0,0)
    Object.assign(pose,saved)
    ctx.setTransform(pose.scale,0,0,pose.scale,pose.left,pose.top)
  }
  function project(t,dt,fade,level,left,top,scale) {
    if (!source) load()
    touch = Math.max(0,touch-dt)
    const ease = 1-Math.exp(-dt*8)
    view.light += ((active || touch ? 1 : 0)-view.light)*ease
    view.u += (u-view.u)*ease
    view.v += (v-view.v)*ease
    // A pinhole camera focused on the landscape. Closer points travel
    // farther across the focal plane for the same motion of the viewer.
    const tx = 5*Math.sin(.53*t)+17*(view.u-.5)*view.light
    const ty = 2.4*Math.sin(.72*t)+8*(view.v-.5)*view.light
    const z = 24+5*Math.sin(.43*t)
    const offset = depth => depth/(lens-depth-z)
    view.nearX = tx*offset(510)
    view.nearY = ty*offset(510)
    pose.left = left
    pose.top = top
    pose.scale = scale
    if (view.image) {
      reveal = Math.min(1,reveal+dt*1.6)
      const amount = fade*reveal*reveal*(3-2*reveal)
      const travel = offset(subjectZ)*amount
      const zoom = travel*z/lens
      pose.size = 1+zoom
      pose.x = tx*travel-540*zoom
      pose.y = ty*travel-206*zoom
      if (level && aspect<.99 && amount===1 && !active && !touch && view.light<.01) compose(t,level)
      else draw(ctx,Math.min(1,amount*3))
      view.x = pose.x
      view.y = pose.y
      view.size = pose.size
    } else ctx.setTransform(scale,0,0,scale,left,top)
    view.lampX = (view.u*ctx.canvas.width-pose.left)/pose.scale
    view.lampY = (view.v*ctx.canvas.height-pose.top)/pose.scale
    return view
  }
  return { select, fit, project, reset }
}
