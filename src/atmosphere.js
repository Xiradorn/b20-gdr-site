import { breath, cinders } from './dragon.js'

// The painting is static. A separate GPU pass adds turbulent mist and
// projects sparks through a moving camera, so the sky stays sharp on mobile.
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
// Shafts radiating from the break in the clouds, in painting coordinates.
// The bands drift through each other as the clouds move across the light.
float sunlight(vec2 point) {
  vec2 q = ((point-landscape.xy)/landscape.zw - vec2(.575,.272))*vec2(1672.,941.);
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
void main() {
  vec2 p = (uv - vec2(.68,.42))*vec2(aspect,1.);
  p *= 1. - .43*travel;
  float t = time*.078;
  vec2 field = p*vec2(4.,13.);
  float n = fbm(field*.86 + vec2(t,.1*t));
  float wisps = fbm(field + vec2(n-t*1.6,n*.8+t*.4));
  float bank = exp(-17.*pow(abs(p.y+.12-.14*(n-.5)),2.));
  float weight = smoothstep(.33,.85,wisps)*bank*(.145+.28*travel);
  vec2 point = vec2(uv.x,1.-uv.y);
  vec4 veil = texture(shade,point);
  veil.rgb *= veil.a;
  float sun = sunlight(point)*(1.-veil.a);
  // Compose in premultiplied alpha, writing each background pixel only once.
  color = veil + vec4(vec3(1.,.9,.63)*sun,sun);
  vec3 mist = mix(vec3(.32,.43,.46),vec3(.86,.76,.62),uv.x);
  color = mix(color,vec4(mist,1.),weight);
  if (pulse > 0.) {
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

function compile(gl, vertex, fragment) {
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
  const vars = Object.fromEntries(['time','travel','aspect','wind','scale','landscape','pulse','grain','shade','transposeView'].map(key => [key, lookup(key)]))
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
  let fog, sparks, count, factor, ready = false
  let width, height, transposed
  function resize(w,h,initial = false) {
    // Resizing a live WebGL drawing buffer can leave a blank layer in WebKit.
    // Keep the allocation across rotation. CSS transposes the surface around
    // the top left and the shaders apply the inverse to the image and sparks.
    makeShade(gl,ctx,shade)
    if (initial) {
      const ratio = Math.min(w < 760 ? 1 : 1.25,devicePixelRatio,Math.sqrt(1400000/(w*h)))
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
    gl.viewport(0,0,canvas.width,canvas.height)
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
