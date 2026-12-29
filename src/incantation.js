import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, ShaderMaterial, Vector4 } from 'three'

// Six original marks engraved on one small strip. Both editions of the book
// use the same pen strokes, warm edge light and trajectories.
export function runeStrip() {
  const marks = [
    'M0 -32V32M-14 -14L0 -29 14 -14M-12 9L0 -5 12 9 0 23Z',
    'M0 -30L15 -4 0 22 -15 -4ZM0 -9V32M-17 20L0 32 17 20',
    'M-14 23V-26L14 0 -14 23M14 -27V26M0 -32V-12',
    'M0 -32V30M-15 -12L0 -24 15 -12M-15 2L0 14 15 2M-8 22L0 30 8 22',
    'M-16 -23L16 23M16 -23L-16 23M0 -33L9 -21 0 -9 -9 -21ZM0 2V31',
    'M-13 30V-26L13 -3 -13 14M13 -24V27M-4 23L4 30 13 23',
  ]
  const strip = document.createElement('canvas')
  strip.width = 128*marks.length
  strip.height = 128
  const c = strip.getContext('2d')
  c.lineJoin = c.lineCap = 'round'
  marks.forEach((path,i) => {
    c.setTransform(1,0,0,1,64+128*i,64)
    const glow = c.createRadialGradient(0,0,1,0,0,63)
    glow.addColorStop(0,'#ffd472db')
    glow.addColorStop(.48,'#ffb23a3d')
    glow.addColorStop(1,'#ff751300')
    c.fillStyle = glow
    c.fillRect(-64,-64,128,128)
    const rune = new Path2D(path)
    c.lineWidth = 10
    c.strokeStyle = '#6d360bc4'
    c.stroke(rune)
    c.lineWidth = 5
    c.strokeStyle = '#fff9d8'
    c.stroke(rune)
  })
  return strip
}

// Start at the gutter, fan out over the crown, then settle around the seal.
// The signed turn determines the order in which the inscriptions wake.
export function traceRunes(progress,side,place) {
  for (let i=0;i<6;i++) {
    const u = Math.min(1,Math.max(0,progress*1.22-.044*(side>0 ? i : 5-i)))
    const angle = (i-2.5)*.49
    const fan = Math.sin(Math.PI*u)
    const fall = u*u*(3-2*u)
    const ring = angle*2.14 + side*(1-u)*1.8
    const x = (1-fall)*.1 + fan*(1.12*Math.sin(angle)-.28) + fall*(.76+.35*Math.sin(ring))
    const y = .2-.45*fall + fan*(.60+.45*Math.cos(angle)) + .44*fall*Math.cos(ring)
    const z = .31+.41*fan
    place(i,x,y,z,Math.min(1,fan*1.45))
  }
}

// A single transparent draw. The depth buffer naturally hides marks that
// pass behind the curling leaf. The glyphs remain legible as the book tilts.
export function flyingRunes(volume,strip) {
  const spots = Array.from({length:6},()=>new Vector4())
  const geometry = new BufferGeometry()
  const vertices = []
  for (let i=0;i<6;i++) {
    vertices.push(-1,-1,i, 1,-1,i, 1,1,i, -1,-1,i, 1,1,i, -1,1,i)
  }
  geometry.setAttribute('position',new Float32BufferAttribute(vertices,3))
  const runes = new Mesh(geometry,new ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms: { strip:{ value:new CanvasTexture(strip) }, spots:{ value:spots } },
    vertexShader: `
      uniform vec4 spots[6];
      varying vec2 coord;
      varying float shine;
      void main() {
        vec4 spot=spots[int(position.z)];
        vec4 p=modelViewMatrix*vec4(spot.xyz,1.);
        p.xy+=position.xy*(.065+.075*spot.w);
        gl_Position=projectionMatrix*p;
        coord=(position.xy*.5+.5+vec2(position.z,0.))/vec2(6.,1.);
        shine=spot.w;
      }`,
    fragmentShader: `
      uniform sampler2D strip;
      varying vec2 coord;
      varying float shine;
      void main() {
        vec4 mark=texture2D(strip,coord);
        gl_FragColor=vec4(mark.rgb,mark.a*shine);
      }`,
  }))
  runes.frustumCulled = false
  volume.add(runes)
  const place = (i,x,y,z,alpha) => spots[i].set(x,y,z,alpha)
  const low = (i,x,y,z,alpha) => spots[i].set(x,y-.13*alpha,z,alpha)
  return (progress,side,stacked) => {
    runes.visible = progress>0 && progress<1
    if (runes.visible) traceRunes(progress,side,stacked ? low:place)
  }
}
