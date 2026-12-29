import {
  BufferGeometry, CanvasTexture, DoubleSide, Float32BufferAttribute, Group,
  Mesh, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, WebGLRenderer,
} from 'three'
import { flyingRunes, runeStrip, traceRunes } from './incantation.js'

const numerals = ['I','II','III','IV','V','VI']
const turn = Math.PI * 2
const gold = '#edc57d'
const ink = '#50280f'

// A single spread supplies both the curved leaves and the 2D edition.
// The paper stock and gilt cover are prepared once, then reused.
function surface(width=512, height=672) {
  const page = document.createElement('canvas')
  page.width = width
  page.height = height
  const ctx = page.getContext('2d')
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  return ctx
}

function vellum() {
  const ctx = surface()
  let seed = 41
  const rand = () => (seed = Math.imul(48271,seed) >>> 0) / 4294967296
  ctx.fillStyle = '#edd39f'
  ctx.fillRect(0,0,512,672)
  // Layered translucent noise at three scales, plus darker foxing at the edges.
  for (const size of [16,64,352]) {
    const grain = surface(size,size)
    const layer = grain.createImageData(size,size)
    for (let i=0; i<layer.data.length; i+=4) {
      const c = rand()> .5 ? 255 : 40
      layer.data[i]=layer.data[i+1]=layer.data[i+2]=c
      layer.data[i+3]=rand()*42
    }
    grain.putImageData(layer,0,0)
    ctx.drawImage(grain.canvas,0,0,512,672)
  }
  const shade = ctx.createRadialGradient(256,308,105,256,328,425)
  shade.addColorStop(0,'#ffecb100')
  shade.addColorStop(.65,'#ae570236')
  shade.addColorStop(1,'#602509aa')
  ctx.fillStyle = shade
  ctx.fillRect(0,0,512,672)
  for (let i=0;i<680;i++) {
    ctx.fillStyle = '#6e310819'
    ctx.beginPath()
    ctx.arc(rand()*512,rand()*672,rand()**8*7+.7,0,turn)
    ctx.fill()
  }
  return ctx.canvas
}

function border(c, color) {
  c.strokeStyle = c.fillStyle = color
  c.lineWidth = 2
  c.strokeRect(23,23,466,626)
  c.lineWidth = 1
  c.strokeRect(29,29,454,614)
  for (const x of [-1,1]) for (const y of [-1,1]) {
    c.save()
    c.translate(x<0 ? 512:0,y<0 ? 672:0)
    c.scale(x,y)
    c.fill(new Path2D('M8 8 L42 23 23 42Z M23 23H95L53 30 39 39 30 53 23 95Z M43 43H59L43 59Z'))
    c.stroke(new Path2D('M16 65L65 16 M16 79Q61 63 79 16'))
    c.restore()
  }
}

// Ornamental astrolabe and geometric inscriptions around the landing place
// for the travelling die. The small strokes are actual drawn paths, not fonts.
function seal(c,x,y,accent) {
  c.save()
  c.translate(x,y)
  c.strokeStyle = c.fillStyle = accent
  for (const r of [112,118,144,148]) {
    c.beginPath()
    c.arc(0,0,r,0,turn)
    c.lineWidth = r===148 ? 4:2
    c.stroke()
  }
  for (let i=0;i<24;i++) {
    c.save()
    c.rotate(turn*i/24)
    if (i%3===0) {
      c.fill(new Path2D('M0 92 L9 138 0 174 -9 138Z'))
      c.stroke(new Path2D('M0 148 L76 0 0 -148 -76 0Z'))
    } else {
      c.fillRect(-1,121,2,18)
      c.stroke(new Path2D(i%2 ? 'M-6 136L0 130 6 136':'M-6 127L0 133 6 127'))
    }
    c.restore()
  }
  c.beginPath()
  c.arc(0,0,77,0,turn)
  c.fillStyle='#322622'
  c.fill()
  c.strokeStyle=gold
  c.lineWidth=4
  c.stroke()
  c.scale(.83,.83)
  c.stroke(new Path2D('M0 -71L62 -35V35L0 71 -62 35V-35Z M0 -71L44 25H-44Z M44 25L62 -35 0 -24 -62 -35 -44 25 0 71Z M-62 35L-44 25 M62 35L44 25'))
  c.restore()
}

function binding(paper) {
  const c = surface()
  c.drawImage(paper,0,0)
  c.globalCompositeOperation = 'multiply'
  c.fillStyle = '#363042'
  c.fillRect(0,0,512,672)
  c.globalCompositeOperation = 'source-over'
  border(c,gold)
  seal(c,256,372,gold)
  c.fillStyle = gold
  c.font = '700 84px Cinzel,Georgia,serif'
  c.fillText('B20',256,135)
  return c.canvas
}

function spread(paper,blank,art,game,index) {
  const c = surface(1024)
  c.drawImage(paper,0,0)
  c.drawImage(blank,512,0)
  if (art) {
    const { image, x, width } = art
    c.drawImage(image,x,0,width,image.naturalHeight,13,13,486,646)
    const shade = c.createLinearGradient(0,0,0,672)
    shade.addColorStop(0,'#2010059e')
    shade.addColorStop(.4,'#40200500')
    shade.addColorStop(1,'#130a05ca')
    c.fillStyle = shade
    c.fillRect(13,13,486,646)
    border(c,gold)
  } else {
    border(c,ink)
    seal(c,256,336,ink)
  }
  c.translate(512,0)
  c.fillStyle=ink
  c.font = '700 28px Cinzel,Georgia,serif'
  c.fillText('·   ' + numerals[index] + '   ·',256,75)
  const lines = game.id === 'dnd' ? ['Dungeons','& Dragons'] : [game.name]
  c.font = '700 66px Cinzel,Georgia,serif'
  lines.forEach((text,i) => c.fillText(text,256,168+64*(i-(lines.length-1)/2),414))
  seal(c,256,419,ink)
  c.font = 'italic 600 40px "Cormorant Garamond",Georgia,serif'
  c.fillText(game.tool,256,610,384)
  return c.canvas
}

async function illustration(bookmark) {
  // Resolve the URL against the stylesheet even on a nested static host.
  const style = getComputedStyle(bookmark)
  const url = style.backgroundImage.match(/^url\(["']?(.*?)["']?\)$/)
  if (!url) return
  const image = new Image()
  image.src = url[1]
  try { await image.decode() } catch { return } // Use the engraved seal instead.
  const panel = bookmark.className.match(/crop-(\d)/)
  if (panel) {
    const w = image.naturalWidth / 3
    return { image, x: w * (Number(panel[1]) + .02), width: w * .96 }
  }
  // Use the same horizontal focal point as the portrait in the world selector.
  const focus = parseFloat(style.getPropertyValue('--column') || '50%') / 100
  const width = Math.min(image.naturalWidth, image.naturalHeight * 486 / 646)
  return { image, x: (image.naturalWidth - width) * focus, width }
}

// Each board is a single mesh. Negative v encodes the leather bevel,
// brass piping, and the exposed fore-edge of the stacked pages.
function boardGeometry(side) {
  const pos = [], uv = []
  function strip(a,b,c,d,layer) {
    for (const i of [0,1,2,2,3,0]) {
      const [x,y,z] = [a,b,c,d][i]
      pos.push(side*x,y,z)
      const depth = layer===-3 ? (i<2 ? 0:1) : z
      uv.push(layer ? depth : x/1.61,layer || y/2.1+.5)
    }
  }
  function slab(w,h,bottom,top,layer) {
    const p = [[0,-h],[w,-h],[w,h],[0,h]]
    p.forEach((start,i) => {
      const end = p[(i+1)%4]
      strip([...start,bottom],[...end,bottom],[...end,top],[...start,top],layer)
    })
    strip(...p.map(v=>[...v,top]),layer)
  }
  slab(1.61,1.05,-.265,-.19,-1)
  slab(1.616,1.053,-.235,-.221,-2)
  strip([0,-1.05,-.265],[1.61,-1.05,-.265],[1.61,1.05,-.265],[0,1.05,-.265],0)
  const point = (u,edge,z) => [u*1.52,edge,z+curve(u)]
  for (let i=0;i<42;i++) {
    const u=i/42, v=(i+1)/42
    for (const edge of [-1,1]) {
      strip(point(u,edge,0),point(v,edge,0),[v*1.52,edge,-.19],[u*1.52,edge,-.19],-3)
    }
  }
  strip(point(1,-1,0),point(1,1,0),[1.52,1,-.19],[1.52,-1,-.19],-3)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position',new Float32BufferAttribute(pos,3))
  geometry.setAttribute('uv',new Float32BufferAttribute(uv,2))
  return geometry
}

const curve = u => .32*(1-Math.exp(-u*14))*(1-u*.93)
function boardMaterial(cover) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: { cover: { value:cover } },
    vertexShader: `
      varying vec2 coord;
      void main() {
        coord=uv;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      uniform sampler2D cover;
      void main() {
        float layer=coord.y;
        vec3 col;
        if(layer>=0.) col=texture2D(cover,coord).rgb;
        else if(layer> -1.5) col=vec3(.21,.105,.05)*(.78+.36*cos((coord.x+.22)*90.));
        else if(layer> -2.5) col=vec3(.89,.64,.34);
        else {
          float depth=coord.x;
          float grain=.084*sin(65.*depth)+.06*sin(130.*depth)+.03*cos(163.*depth);
          col=vec3(.91,.70,.41)*(.87-.46*depth+grain);
        }
        gl_FragColor=vec4(col,1.);
      }`,
  })
}

function paperMaterial(side,blank) {
  return new ShaderMaterial({
    side: DoubleSide,
    uniforms: {
      side: { value:side }, amount: { value:0 }, shade: { value:0 },
      front: { value:null }, back: { value:null },
      vellum: { value:blank }, writing: { value:1 },
    },
    vertexShader: `
      varying vec2 coord;
      varying float light;
      uniform float side, amount, shade;
      void main() {
        coord=uv;
        float u=uv.x;
        float lift=sin(3.141593*amount);
        // The free corner trails the spine. It travels farther than the
        // inside edge, so a sheet bends into an arc rather than rotating flat.
        float angle=3.141593*amount+(.59-1.11*u+.20*uv.y)*lift;
        float arch=.32*(1.-exp(-u*14.))*(1.-u*.93);
        vec3 p=vec3(side*u*1.52*cos(angle),uv.y*2.-1.,
          arch+.002+u*1.52*sin(angle)+.006*lift);
        float gutter=1.-.66*exp(-u*10.);
        float edge=1.-.29*pow(u,7.);
        float castShadow=shade*(1.-smoothstep(.0,.85,u));
        float gloss=.09*exp(-45.*pow(abs(u-.24-.52*lift),2.));
        light=gutter*edge*(.98+gloss+.052*cos(5.*u-1.9)-.13*lift-.74*castShadow);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      varying vec2 coord;
      varying float light;
      uniform sampler2D front, back, vellum;
      uniform float side, writing;
      void main() {
        bool face=gl_FrontFacing==(side>0.);
        float s=face ? side : -side;
        vec2 st=vec2(.5+s*.5*coord.x,coord.y);
        vec3 color=face ? texture2D(front,st).rgb : texture2D(back,st).rgb;
        if(s>0. && writing<1.) {
          // Read the same material under the print. The advancing edge
          // follows the page fibres, so the letters take ink on the curl.
          vec3 stock=texture2D(vellum,coord).rgb;
          vec2 p=vec2(coord.x,1.-coord.y);
          float title=.065+.31*p.x+.13*p.y;
          float seal=.33+1.48*length((p-vec2(.5,.624))*vec2(.762,1.));
          float wait=mix(title,seal,smoothstep(.33,.37,p.y));
          wait=mix(wait,.66+.26*p.x,smoothstep(.835,.89,p.y));
          float edge=writing-clamp(wait+(stock.g-.76)*.18,.065,.93);
          float wet=1.-smoothstep(.0,.09,abs(edge));
          float deposit=smoothstep(-.06,.06,edge);
          vec3 gilt=vec3(1.,.72,.25)*wet*max(.0,stock.r-color.r);
          color=mix(stock,color,deposit)+gilt;
        }
        gl_FragColor=vec4(color*light,1.);
      }`,
  })
}

function book3D(canvas,context,cover,blank,runes) {
  const renderer = new WebGLRenderer({canvas,context,alpha:true})
  const scene = new Scene()
  const camera = new PerspectiveCamera(30,1,.1,15)
  const stacked = matchMedia('(max-width:760px)')
  camera.position.z = 5
  const volume = new Group()
  const boards = boardMaterial(new CanvasTexture(cover))
  const paper = new PlaneGeometry(1,1,44,6)
  const vellum = new CanvasTexture(blank)
  const cast = flyingRunes(volume,runes)
  scene.add(volume)
  function half(side) {
    const group = new Group()
    const leaf = new Mesh(paper,paperMaterial(side,vellum))
    leaf.frustumCulled = false
    group.add(new Mesh(boardGeometry(side),boards),leaf)
    volume.add(group)
    return {group, values:leaf.material.uniforms}
  }
  const left = half(-1), right = half(1)
  const loose = new Mesh(paper,paperMaterial(1,vellum))
  loose.frustumCulled = false
  volume.add(loose)
  const page = loose.material.uniforms
  // Warm up both shaders without filling the whole screen on first entry.
  renderer.setSize(2,2,false)
  renderer.render(scene,camera)
  return {
    texture: image => new CanvasTexture(image),
    resize(w,h) {
      // The canvas extends above the book so the sheet can swing upright.
      const margin = Math.round(.42*h)
      renderer.setSize(w,h+margin,false)
      camera.fov = 360/Math.PI*Math.atan(3.69*h/(10*w))
      camera.setViewOffset(w,h,0,-margin,w,h+margin)
    },
    draw(from,to,amount,side,opening,writing,flight) {
      if (context.isContextLost()) return
      const shadow = Math.sin(amount*Math.PI)
      // When the heading sits directly above the book, keep the top of
      // the turning leaf below it. The resting spread stays full size.
      volume.scale.z = stacked.matches ? 1-.52*shadow : 1
      left.values.shade.value = shadow*(.5+side*(amount-.5))
      right.values.shade.value = shadow-left.values.shade.value
      left.values.front.value = left.values.back.value = side>0 && amount<1 ? from : to
      right.values.front.value = right.values.back.value = side>0 || amount===1 ? to : from
      right.values.writing.value = side>0 || amount===1 ? writing : 1
      loose.visible = from!==to && amount<1
      page.writing.value = side<0 ? writing : 1
      page.side.value = side
      page.amount.value = amount
      page.front.value = from
      page.back.value = to
      const closed = 1-opening
      left.group.rotation.y = 2.98*closed
      volume.position.x = -.72*closed
      volume.position.y = .06
      volume.rotation.x = -.55-.08*closed
      cast(flight,side,stacked.matches)
      renderer.render(scene,camera)
    },
  }
}

// Lower-cost edition, also used when the browser has no WebGL context.
function book2D(canvas,blank,runes) {
  const c = canvas.getContext('2d')
  // Bake the bent contours once. Canvas 2D only moves a translucent wash
  // over the printed leaf during the reveal, not 512 separate paper strips.
  function leaf(ctx,image,sign,offset) {
    ctx.fillStyle='#886038'
    for (let i=0;i<256;i++) {
      const x = 2*i, y = -300-110*curve(i/256)
      ctx.fillRect(x,y+610,3,33)
      ctx.drawImage(image,sign<0 ? 510-x:offset+x,0,2,672,x,y,2,624)
    }
    const shade=ctx.createLinearGradient(0,0,512,0)
    shade.addColorStop(0,'#1b0803b0')
    shade.addColorStop(.24,'#1b080300')
    shade.addColorStop(1,'#1b08032c')
    ctx.fillStyle=shade
    ctx.fillRect(0,-323,512,656)
  }
  const clean=surface(512,650)
  clean.translate(0,330)
  leaf(clean,blank,1,0)
  const wash=surface(512,650)
  const place=(i,x,y,z,alpha) => {
    const size = 46+46*alpha
    c.globalAlpha=alpha
    c.drawImage(runes,i*128,0,128,128,600+325*x-size/2,379-277*(.85*y+.46*z)-size/2,size,size)
  }
  return {
    texture(image) {
      const spread=surface(1200,840)
      for (const sign of [-1,1]) {
        spread.setTransform(sign,0,0,1,600,377)
        spread.fillStyle='#482717'
        spread.strokeStyle='#c39855'
        spread.lineWidth=5
        spread.fillRect(0,-328,544,692)
        spread.strokeRect(0,-328,544,692)
        leaf(spread,image,sign,512)
      }
      return {image:spread.canvas}
    },
    resize(w,h) {
      canvas.width = w
      canvas.height = Math.round(h*1.42)
      c.setTransform(w/1200,0,0,h/840,0,.42*h)
    },
    draw(from,to,amount,side,opening,writing,flight) {
      c.clearRect(0,-354,1200,1194)
      c.drawImage(to.image,0,0)
      if (writing<1) {
        const y=writing*1540-130
        const fade=wash.createLinearGradient(0,y,93,y+74)
        fade.addColorStop(0,'#fff0')
        fade.addColorStop(.4,'#fff')
        wash.globalCompositeOperation='copy'
        wash.drawImage(clean.canvas,0,0)
        wash.globalCompositeOperation='destination-in'
        wash.fillStyle=fade
        wash.fillRect(0,0,512,650)
        c.drawImage(wash.canvas,600,47)
      }
      if (flight>0 && flight<1) {
        c.save()
        traceRunes(flight,side,place)
        c.restore()
      }
    },
  }
}

function makeHalo() {
  const halo = document.createElementNS('http://www.w3.org/2000/svg','svg')
  halo.setAttribute('class','book-halo')
  halo.setAttribute('aria-hidden','true')
  halo.setAttribute('viewBox','-300 -300 600 600')
  const glyphs = [
    'M-6 -275L0 -266 6 -275M0 -281V-255',
    'M0 -281L7 -267 0 -255 -7 -267Z',
    'M-6 -275V-257L6 -278V-260',
    'M0 -256V-280M-6 -271L0 -276 6 -271M-6 -264L0 -269 6 -264',
  ]
  halo.innerHTML = '<circle r="241"/><circle r="249"/><circle r="285"/><circle r="289"/>' +
    Array.from({length:48},(_,i) => {
      const rune = i%6 ? glyphs[i%4] : 'M0 -228L6 -271 0 -299 -6 -271Z M-18 -267H18'
      return '<path transform="rotate(' + i*7.5 + ')" d="' + rune + '"/>'
    }).join('')
  return halo
}

function bindPages(root,change) {
  let drag
  root.addEventListener('pointerdown', e => {
    if (!e.isPrimary || e.button!==0 || e.target.closest('button')) {
      drag = null
      return
    }
    drag = {id:e.pointerId,x:e.clientX,y:e.clientY}
    root.setPointerCapture(e.pointerId)
  })
  root.addEventListener('pointercancel', () => { drag=null })
  root.addEventListener('pointerup', e => {
    if (drag?.id!==e.pointerId) return
    const dx = drag.x-e.clientX, dy = Math.abs(e.clientY-drag.y)
    drag = null
    if (Math.abs(dx) >= Math.max(45,dy*1.6)) change(Math.sign(dx))
  })
}

export function mountGrimoire(root,games,motion,select) {
  const canvas = document.createElement('canvas')
  canvas.setAttribute('aria-hidden','true')
  const marks = document.createElement('div')
  marks.className='bookmarks'
  marks.setAttribute('role','group')
  marks.setAttribute('aria-label','Segnalibri del grimorio')
  const buttons = games.map((game,i) => {
    const button = document.createElement('button')
    button.type = 'button'
    button.className = game.portrait
    button.title = game.name
    button.setAttribute('aria-label',game.name)
    button.setAttribute('aria-controls','game-tools')
    button.style.setProperty('--tone',game.color)
    button.textContent = ['D&D','V5','2d20','RED','W5','H5'][i]
    button.addEventListener('click',()=>select(i))
    marks.append(button)
    return button
  })
  root.append(makeHalo(),canvas,marks)
  let current, next, desired, revision=0, loading=-1
  let near=false, visible=false, opened=false, frame=0, start=0
  let paper, blank, context, volume, width, height
  const wrapIndex = i => (i+games.length)%games.length
  bindPages(root,delta=>select(wrapIndex(desired+delta)))
  marks.addEventListener('keydown',event=>{
    if (event.altKey || event.ctrlKey || event.metaKey) return
    const i=buttons.indexOf(event.target)
    const index={
      ArrowLeft: wrapIndex(i-1), ArrowRight: wrapIndex(i+1),
      Home: 0, End: games.length-1,
    }[event.key]
    if (index===undefined) return
    event.preventDefault()
    select(index)
    buttons[index].focus({preventScroll:true})
  })

  // No render loop while the pages are at rest. If several choices are made
  // mid-turn, only the last one will require a new texture.
  function request() {
    if (!frame && visible && !document.hidden && next) frame=requestAnimationFrame(render)
  }
  function render(now) {
    frame=0
    if (!visible || document.hidden) return
    if (!current) current = next
    const skip = motion.matches || (opened && current===next)
    if (!start) start=now
    const delta = next.index-current.index
    const wrap = Math.abs(delta)===games.length-1
    const side = Math.sign(wrap ? -delta:delta)||1
    // Ink starts once the new parchment faces the reader. A reverse turn
    // must pass the spine before any of the new title can be seen.
    const delay = !context ? 0 : !opened ? 450 : side>0 ? 310 : 385
    const duration = delay + (context ? 765:690)
    const elapsed = skip ? duration:now-start
    const flight = Math.min(1,elapsed/duration)
    const writing = Math.max(0,(Math.min(duration,elapsed)-delay)/(duration-delay))
    const t = context ? Math.min(1,elapsed/(opened ? 740:1160)) : 1
    const value = t*t*(3-2*t)
    const done = flight===1
    if (done) {
      if (current!==next) current.texture.dispose?.()
      current=next
      opened=true
      start=0
      root.classList.add('opened')
    }
    root.classList.toggle('inscribing',!done)
    root.classList.toggle('unbound',done && current.index===desired)
    volume.draw(current.texture,next.texture,value,side,opened ? 1:value,writing,flight)
    if (!done) request()
    else loadPage()
  }

  async function loadPage() {
    // When the panorama is being swiped, its off-screen book needs only
    // the bookmark state. Defer decoding and drawing until the book is near.
    if (!near || !volume || loading===revision || desired===next?.index) return
    const token=loading=revision
    const index=desired
    const [art] = await Promise.all([illustration(buttons[index]),document.fonts.ready])
    if (token!==revision) return
    loading=-1
    if (!near) return
    if (next && next!==current) next.texture.dispose?.()
    if (current && !visible) {
      current.texture.dispose?.()
      current=null
    }
    next={index,texture:volume.texture(spread(paper,blank,art,games[index],index))}
    start=0
    request()
  }

  function update(index) {
    if (index===desired) return
    desired=index
    revision++
    buttons.forEach((b,i)=>b.setAttribute('aria-pressed',index===i))
    root.style.setProperty('--sigil',games[index].color)
    root.classList.toggle('unbound',opened && !start && current?.index===index)
    if (!start || !visible) loadPage()
  }

  function prepare() {
    if (!near || volume) return
    paper=vellum()
    const page=surface()
    page.drawImage(paper,0,0)
    border(page,'#884813')
    blank=page.canvas
    const runes=runeStrip()
    context=canvas.getContext('webgl2',{alpha:true,antialias:true,stencil:false})
    volume=context ? book3D(canvas,context,binding(paper),blank,runes) : book2D(canvas,blank,runes)
    if (width) volume.resize(width,height)
    loadPage()
  }
  const size = new ResizeObserver(([entry])=>{
    const {width:w,height:h}=entry.contentRect
    if (!w || !h) return
    const quality = Math.min(devicePixelRatio,2,1050/w)
    width=Math.round(w*quality)
    height=Math.round(h*quality)
    volume?.resize(width,height)
    request()
  })
  size.observe(root)
  const approach = new IntersectionObserver(([entry])=>{
    near=entry.isIntersecting
    if (volume) loadPage()
    else if (near && 'requestIdleCallback' in window) requestIdleCallback(prepare,{timeout:250})
    else if (near) prepare()
  },{rootMargin:'320px 0px'})
  approach.observe(root)
  const view = new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting && entry.intersectionRatio>=.18
    root.classList.toggle('reading',visible)
    request()
  },{threshold:.18})
  view.observe(root)
  document.addEventListener('visibilitychange',request)
  motion.addEventListener('change',request)
  canvas.addEventListener('webglcontextrestored',request)
  update(0)
  return update
}
