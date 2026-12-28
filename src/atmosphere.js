import { breath, cinders } from './dragon.js'

// The painting is static. A separate GPU pass adds turbulent mist and
// projects sparks through a moving camera, so the sky stays sharp on mobile.
const vaporVertex = `#version 300 es
out vec2 uv;
void main(){
  vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
  uv = p;
  gl_Position = vec4(p * 2. - 1., 0., 1.);
}`

const vaporFragment = `#version 300 es
precision highp float;
in vec2 uv;
uniform float time, travel, aspect;
out vec4 color;
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f*f*(3.-2.*f);
  vec4 a = vec4(i.x+i.y*157.) + vec4(0.,1.,157.,158.);
  a = fract(sin(a)*28927.21);
  return mix(mix(a.x,a.y,f.x),mix(a.z,a.w,f.x),f.y);
}
float fbm(vec2 p){
  mat2 r = mat2(1.63,1.27,-1.27,1.63);
  return .54*noise(p) + .27*noise(r*p) + .14*noise(r*r*p) + .05*noise(r*r*r*p);
}
${breath}
void main() {
  vec2 p = (uv - vec2(.68,.42))*vec2(aspect,1.);
  p *= 1. - .43*travel;
  float t = time*.078;
  vec2 field = p*vec2(4.,13.);
  float n = fbm(field*.86 + vec2(t,.1*t));
  float wisps = fbm(field + vec2(n-t*1.6,n*.8+t*.4));
  float bank = exp(-17.*pow(abs(p.y+.12-.14*(n-.5)),2.));
  float weight = smoothstep(.33,.85,wisps)*bank*(.145+.28*travel);
  color = vec4(mix(vec3(.32,.43,.46),vec3(.86,.76,.62),uv.x),weight);
  if (pulse > 0.) {
    vec4 flame = breathe(uv);
    flame.a *= 1.-smoothstep(.1,.30,travel);
    float base = weight*(1.-flame.a);
    color.a = base + flame.a;
    color.rgb = (color.rgb*base + flame.rgb*flame.a) / max(.001,color.a);
  }
}`

const particleVertex = `#version 300 es
precision highp float;
uniform float time, travel, aspect, scale;
uniform vec2 wind;
uniform vec4 landscape;
uniform float pulse;
out float shine;
out vec2 velocity;
float hash(float n){ return fract(sin(n)*43758.54); }
void main() {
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
  const vars = Object.fromEntries(['time','travel','aspect','wind','scale','landscape','pulse'].map(key => [key, lookup(key)]))
  return { program, ...vars }
}

export function atmosphere(canvas) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false })
  if (!gl) return null
  let fog, sparks, count, factor
  function resize() {
    // Limit fill rate regardless of high-DPI screens.
    const { clientWidth: w, clientHeight: h } = canvas
    const ratio = Math.min(w < 760 ? 1 : 1.25, devicePixelRatio, Math.sqrt(1400000 / Math.max(1,w*h)))
    const width = Math.round(w*ratio), height = Math.round(h*ratio)
    if (canvas.width !== width) canvas.width = width
    if (canvas.height !== height) canvas.height = height
    gl.viewport(0,0,canvas.width,canvas.height)
    count = Math.min(475,Math.round(w*.27))
    factor = Math.min(1.55,h/670)*ratio
  }
  function setup() {
    fog = compile(gl,vaporVertex,vaporFragment)
    sparks = compile(gl,particleVertex,particleFragment)
    gl.enable(gl.BLEND)
    resize()
  }
  setup()
  new ResizeObserver(resize).observe(canvas)
  canvas.addEventListener('webglcontextlost', e => e.preventDefault())
  canvas.addEventListener('webglcontextrestored',setup)
  return (time,travel,x,y,pulse,bounds) => {
    if (gl.isContextLost()) return
    gl.clear(gl.COLOR_BUFFER_BIT)
    for (const pass of [fog,sparks]) {
      gl.useProgram(pass.program)
      gl.uniform1f(pass.time,time)
      gl.uniform1f(pass.pulse,pulse)
      if (pulse > 0) gl.uniform4fv(pass.landscape,bounds)
      gl.uniform1f(pass.travel,travel)
      gl.uniform1f(pass.aspect,canvas.width/canvas.height)
      if (pass === fog) {
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA,gl.ONE,gl.ZERO)
        gl.drawArrays(gl.TRIANGLES,0,3)
      } else {
        gl.blendFuncSeparate(gl.SRC_ALPHA,gl.ONE,gl.ONE,gl.ONE)
        gl.uniform2f(pass.wind,x,y)
        gl.uniform1f(pass.scale,factor)
        gl.drawArrays(gl.POINTS,0,count)
        if (pulse > 0) gl.drawArrays(gl.POINTS,500,116)
      }
    }
  }
}
