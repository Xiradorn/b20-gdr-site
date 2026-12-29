import { windVertex, windFragment, windMesh } from './wind.js'
import { breath, cinders } from './dragon.js'

// Project light, mist and sparks over the detailed painting and animated meshes.
const vaporVertex = `#version 300 es
out vec2 uv;
uniform bool transposeView;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = transposeView ? 1.-p.yx : p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

const vaporFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform float time, travel, aspect;
out vec4 color;
uniform sampler2D grain, shade;
float noise(vec2 p) {
  vec2 f = fract(p);
  f = f*f*(3.-2.*f);
  return texture(grain,(floor(p)+f+.5)/256.).r;
}
float fbm(vec2 p){
  mat2 r = mat2(1.63,1.27,-1.27,1.63);
  return .54*noise(p) + .27*noise(r*p) + .14*noise(r*r*p) + .05*noise(r*r*r*p);
}
${breath}
// Two drifting strata in the openings between the wing, spires and jaw.
// The high bank scatters the sunlight. Lower streamers pass the waterfall.
float opening(vec2 p, vec2 radii) {
  vec2 q = p/radii;
  return max(0.,1.-dot(q,q));
}
vec4 clouds(vec2 p) {
  if (p.y < 115. || p.y > 690. || p.x < 390.) return vec4(0.);
  float high = max(opening(p-vec2(700.,293.),vec2(268.,125.)),
                   opening(p-vec2(994.,306.),vec2(130.,84.)));
  high = max(high, opening(p-vec2(1332.,421.),vec2(104.,60.)));
  float low = max(opening(p-vec2(747.,567.),vec2(327.,88.)),
                  opening(p-vec2(1468.,587.),vec2(231.,97.)));
  float mask = max(high,low);
  if (mask<=0.) return vec4(0.);
  bool nearBank = low > high;
  vec2 wind = nearBank ? vec2(19.,2.8) : vec2(8.5,1.1);
  vec2 q = (p+time*wind)/(nearBank ? vec2(93.,50.) : vec2(86.,71.));
  float turbulence = noise(q*.63+vec2(.036*time,0.));
  float mass = fbm(q+vec2(turbulence,1.3*turbulence-.047*time));
  float fluff = smoothstep(.34,.7,mass);
  float rim = smoothstep(.49,.69,mass) * (1.-smoothstep(.69,.85,mass));
  vec3 pearl = nearBank ? vec3(.79,.81,.78) : vec3(1.,.88,.64);
  vec3 shadow = nearBank ? vec3(.16,.22,.24) : vec3(.19,.21,.23);
  float backlight = smoothstep(634.,995.,p.x);
  float silver = (nearBank ? .83 : .42+.5*backlight)*fluff;
  vec3 light = mix(shadow,pearl,silver)+.14*rim;
  return vec4(light,mask*mask*(.07+.24*fluff+.05*rim));
}

// Shafts radiating from the break in the clouds, in painting coordinates.
// The bands drift through each other as the clouds move across the light.
float sunlight(vec2 q) {
  if (abs(q.x)>350. || q.y < -115. || q.y>370.) return 0.;
  float t = time*.34;
  float bloom = max(0.,1.-length(q*vec2(.006,.009)));
  float spread = -q.x/max(22.,q.y+22.)+.13*sin(t);
  float mask = smoothstep(0.,50.,q.y)*(1.-smoothstep(80.,355.,length(q)));
  float band = smoothstep(-.28,.05,spread)*(1.-smoothstep(.76,1.1,spread));
  float rays = noise(vec2(spread*13.,t))*.67 + noise(vec2(spread*43.,t*.74))*.33;
  return (.46*bloom + mask*band*smoothstep(.35,.91,rays)*.46)
    *(.59-.36*cos(time*.72))*(1.-.68*smoothstep(0.,.625,travel));
}
float mistDensity(vec2 p) {
  if (p.y > .46) return 0.;
  float t = time*.078;
  vec2 field = p*vec2(4.,13.);
  float n = fbm(field*.86 + vec2(t,.1*t));
  float wisps = fbm(field + vec2(n-t*1.6,n*.8+t*.4));
  float height = p.y+.12-.14*(n-.5);
  float bank = exp(-17.*height*height);
  return smoothstep(.33,.85,wisps)*bank*(.145+.28*travel);
}
void main() {
  vec2 p = (uv - vec2(.68,.42))*vec2(aspect,1.);
  float weight = mistDensity(p*(1. - .43*travel));
  vec2 point = vec2(uv.x,1.-uv.y);
  vec4 veil = texture(shade,point);
  veil.rgb *= veil.a;
  vec2 scene = (point-landscape.xy)/landscape.zw*vec2(1672.,941.);
  vec4 cloud = clouds(scene);
  float sun = sunlight(scene-vec2(961.4,255.95))*(1.-cloud.a);
  cloud.a *= 1.-.68*smoothstep(0.,.625,travel);
  // Compose in premultiplied alpha, writing each background pixel only once.
  color = vec4(cloud.rgb*cloud.a,cloud.a);
  color = mix(color,vec4(1.,.9,.63,1.),sun);
  color = veil + color*(1.-veil.a);
  vec3 mist = mix(vec3(.32,.43,.46),vec3(.86,.76,.62),uv.x);
  color = mix(color,vec4(mist,1.),weight);
  if (pulse > 0. && travel < .30) {
    vec4 flame = breathe(uv);
    color = mix(color,vec4(flame.rgb,1.),flame.a*(1.-smoothstep(.1,.30,travel)));
  }
}`

const particleVertex = `#version 300 es
precision highp float;
uniform float time, travel, aspect, scale;
uniform vec2 wind;
uniform bool transposeView;
uniform vec4 landscape;
uniform float pulse;
out float shine;
out vec2 velocity;
float hash(float n){ return fract(sin(n)*43758.54); }
void projectSpark() {
  float i = float(gl_VertexID)+1.;
  float phase = hash(i*3.1);
${cinders}
  float health = fract(time*(.035 + .038*hash(10.21*i)) + phase);
  float depth = mix(1.1,4.,hash(4.32*i));
  float z = max(.26,depth - travel*.91 - health*.24);
  float j = phase*24. + time*1.07;
  vec2 pos = vec2((hash(i*1.27)-.5)*2.5, (health-.52)*2.7);
  float angle = .62 + .5*sin(j*.64);
  pos.x += .112*sin(j) + .21*health + .07*cos(phase*11.+time*.69);
  pos.y += .034*cos(j);
  pos *= depth;
  pos += vec2(.22*.2, -.12)*travel + wind * .22;
  pos.x /= max(.75,aspect*.67);
  gl_Position = vec4(pos.x,pos.y,0.,z);
  velocity = vec2(cos(angle),sin(angle));
  gl_PointSize = min(95., (2.+pow(hash(i*17.82),5.)*19.)*scale / z);
  shine = smoothstep(.01,.27,health)*(1.-smoothstep(.76,1.,health))
    *(.72+.28*sin(j*3.4)) * min(1.,1.95/z);
}
void main() {
  projectSpark();
  if (transposeView) {
    gl_Position.xy = -gl_Position.yx;
    velocity = velocity.yx;
  }
}`

const particleFragment = `#version 300 es
precision highp float;
in float shine;
in vec2 velocity;
out vec4 color;
void main() {
  vec2 p = gl_PointCoord-vec2(.5);
  vec2 q = vec2(dot(p,velocity),dot(p,vec2(-velocity.y,velocity.x)));
  float d = length(q*vec2(2.35,.86));
  float core = 1.-smoothstep(.045,.33,d);
  float halo = .26*max(0.,1.-length(p)*2.);
  color = vec4(1.,.26+.32*core,.045+.17*core,(core+halo)*shine);
}`

function compile(gl, vertex, fragment, names = ['time','travel','aspect','wind','scale','landscape','pulse','grain','shade','transposeView']) {
  const program = gl.createProgram()
  for (const [type, source] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
    gl.deleteShader(shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program)
    gl.deleteProgram(program)
    throw Error(error)
  }
  const lookup = name => gl.getUniformLocation(program, name)
  const vars = Object.fromEntries(names.map(key => [key, lookup(key)]))
  return { program, ...vars }
}

// Both textures are immutable while the camera moves. LINEAR sampling gives
// each noise octave its four interpolated values in a single texture read.
function texture(gl, unit, wrap) {
  gl.activeTexture(unit)
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,wrap)
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,wrap)
}

function makeShade(gl,ctx,element) {
  ctx.clearRect(0,0,256,256)
  const style = getComputedStyle(element)
  for (const axis of ['x','y']) {
    const gradient = ctx.createLinearGradient(0,0,axis==='x' ? 256 : 0,axis==='y' ? 256 : 0)
    for (const stop of style.getPropertyValue('--shade-'+axis).split(',')) {
      const [color,position] = stop.trim().split(/\s+/)
      gradient.addColorStop(parseFloat(position)/100,color)
    }
    ctx.fillStyle = gradient
    ctx.fillRect(0,0,256,256)
  }
  gl.activeTexture(gl.TEXTURE1)
  // Copy the responsive gradient once per viewport change.
  const pixels = ctx.getImageData(0,0,256,256).data
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,256,256,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array(pixels.buffer))
}

export function atmosphere(canvas) {
  const stage = canvas.parentElement
  const shade = stage.querySelector('.shade')
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false })
  if (!gl) return null
  const tile = document.createElement('canvas')
  tile.width = tile.height = 256
  const ctx = tile.getContext('2d',{willReadFrequently:true})
  if (!ctx) return null
  const painting = stage.querySelector('.painting')
  let fog, sparks, wind, count, factor, ready = false
  let textured = false
  let width, height, transposed, feather
  function resize(w,h,initial = false) {
    // Resizing a live WebGL drawing buffer can leave a blank layer in WebKit.
    // Keep the allocation across rotation. CSS transposes the surface around
    // the top left and the shaders apply the inverse to the image and sparks.
    makeShade(gl,ctx,shade)
    feather = Number(getComputedStyle(shade).getPropertyValue('--feather-art'))
    if (initial) {
      // Bound the cost of the layered sky on large viewports. The artwork,
      // lettering and foreground stay at their native resolution.
      const ratio = Math.min(w < 760 ? 1 : 1.25,devicePixelRatio,Math.sqrt(1048576/(w*h)))
      canvas.width = Math.round(w*ratio)
      canvas.height = Math.round(h*ratio)
      gl.viewport(0,0,canvas.width,canvas.height)
    }
    width = w
    height = h
    transposed = (w > h) !== (canvas.width > canvas.height)
    canvas.style.width = (transposed ? h : w)+'px'
    canvas.style.height = (transposed ? w : h)+'px'
    canvas.style.transform = transposed ? 'matrix(0,1,1,0,0,0)' : ''
    count = Math.min(475,Math.round(w*.27))
    factor = Math.min(1.55,h/670)*Math.sqrt(canvas.width*canvas.height/(w*h))
  }
  function setupWind() {
    const shader = compile(gl,windVertex,windFragment,['time','pulse','landscape','transposeView','travel','painting','feather'])
    texture(gl,gl.TEXTURE2,gl.CLAMP_TO_EDGE)
    gl.useProgram(shader.program)
    gl.uniform1i(shader.painting,2)
    textured = false
    return { ...shader,...windMesh(gl) }
  }
  function drawWind(time,pulse,travel,bounds) {
    if (!wind || travel >= .43) return
    if (!textured) {
      if (!painting.complete || !painting.naturalWidth) return
      gl.activeTexture(gl.TEXTURE2)
      try {
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,painting)
        // A failed GPU allocation reports an error without throwing.
        textured = gl.getError() === gl.NO_ERROR
      } catch { textured = false }
      if (!textured) {
        wind = null
        return
      }
    }
    // Draw behind the premultiplied sky. Only the two meshes need blending.
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE_MINUS_DST_ALPHA,gl.ONE)
    gl.useProgram(wind.program)
    gl.uniform1f(wind.time,time)
    gl.uniform1f(wind.pulse,pulse)
    gl.uniform1f(wind.travel,travel)
    gl.uniform1i(wind.transposeView,transposed)
    gl.uniform1i(wind.feather,feather)
    gl.uniform4fv(wind.landscape,bounds)
    gl.bindVertexArray(wind.mesh)
    gl.drawElements(gl.TRIANGLES,wind.count,gl.UNSIGNED_SHORT,0)
    gl.bindVertexArray(null)
  }
  function setup() {
    fog = compile(gl,vaporVertex,vaporFragment)
    sparks = compile(gl,particleVertex,particleFragment)
    const grain = new Uint8Array(256*256)
    let seed = 2026
    for (let i=0; i<grain.length; i++) {
      seed = (Math.imul(seed,1664525) + 1013904223) >>> 0
      grain[i] = seed >>> 24
    }
    texture(gl,gl.TEXTURE0,gl.REPEAT)
    gl.texImage2D(gl.TEXTURE_2D,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,grain)
    texture(gl,gl.TEXTURE1,gl.CLAMP_TO_EDGE)
    gl.useProgram(fog.program)
    gl.uniform1i(fog.grain,0)
    gl.uniform1i(fog.shade,1)
    try { wind = setupWind() } catch { wind = null }
    resize(stage.clientWidth,stage.clientHeight,true)
    ready = true
  }
  setup()
  canvas.addEventListener('webglcontextlost',event => {
    event.preventDefault()
    ready = false
    stage.classList.remove('lit')
  })
  canvas.addEventListener('webglcontextrestored',() => {
    try { setup() } catch { ready = false }
  })
  return (time,travel,x,y,pulse,bounds,w,h) => {
    if (!ready || !w || !h || gl.isContextLost()) return false
    if (w !== width || h !== height) {
      try { resize(w,h) } catch {
        ready = false
        return false
      }
    }
    for (const pass of [fog,sparks]) {
      gl.useProgram(pass.program)
      gl.uniform1f(pass.time,time)
      gl.uniform1f(pass.pulse,pulse)
      gl.uniform4fv(pass.landscape,bounds)
      gl.uniform1f(pass.travel,travel)
      gl.uniform1f(pass.aspect,w/h)
      gl.uniform1i(pass.transposeView,transposed)
      if (pass === fog) {
        gl.disable(gl.BLEND)
        gl.drawArrays(gl.TRIANGLES,0,3)
        drawWind(time,pulse,travel,bounds)
      } else {
        gl.enable(gl.BLEND)
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE)
        gl.uniform2f(pass.wind,x,y)
        gl.uniform1f(pass.scale,factor)
        gl.drawArrays(gl.POINTS,0,count)
        if (pulse > 0) gl.drawArrays(gl.POINTS,500,116)
      }
    }
    return true
  }
}
