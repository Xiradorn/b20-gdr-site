import {
  Group, InstancedMesh, Matrix4, Mesh, OctahedronGeometry, PerspectiveCamera,
  Scene, ShaderMaterial, TorusGeometry, WebGLRenderer,
} from 'three'

// Moving bands of light reflected in the brass and the facets of the stones.
// One batched draw per set of twelve settings, with no lights or shadow maps.
function finish(stone = false) {
  return new ShaderMaterial({
    uniforms: { gem: { value: stone }, phase: { value: 0 } },
    vertexShader: `
      varying vec3 normalView, eye;
      void main() {
        vec4 p = vec4(position,1.);
        vec3 n = normal;
        #ifdef USE_INSTANCING
          p = instanceMatrix*p;
          n = mat3(instanceMatrix)*n;
        #endif
        vec4 v = modelViewMatrix*p;
        eye = -v.xyz;
        normalView = normalMatrix*n;
        gl_Position = projectionMatrix*v;
      }`,
    fragmentShader: `
      uniform bool gem;
      uniform float phase;
      varying vec3 normalView, eye;
      void main(){
        vec3 n = normalize(normalView);
        vec3 v = normalize(eye);
        vec3 r = reflect(-v,n);
        float edge = pow(1.-max(0.,dot(n,v)),2.);
        vec3 sun = normalize(vec3(sin(phase*.6),.84,.61));
        float highlight = pow(max(dot(sun,r),0.),14.);
        float gleam = pow(max(0.,1.-abs(r.y+r.x*.27+.15*sin(phase))),9.);
        float shade = .42+.36*r.y+.14*r.x;
        vec3 tint = gem ? vec3(.06,.68,.71) : vec3(1.,.68,.29);
        vec3 reflected = gem ? vec3(.84,1.,1.) : vec3(1.,.95,.72);
        vec3 metal = tint*(shade+.18+edge*.46) + reflected*(highlight+.84*gleam);
        if (gem) metal += tint*(.4+.34*sin(phase+r.x*4.));
        gl_FragColor = vec4(metal,1.);
      }`,
  })
}

export function createArmillary(canvas) {
  const context = canvas.getContext('webgl2', { alpha: true, antialias: true, stencil: false })
  if (!context) return null
  const renderer = new WebGLRenderer({ canvas, context, alpha: true })
  const camera = new PerspectiveCamera(38,1,.1,24)
  camera.position.z = 6
  const scene = new Scene()
  const instrument = new Group()
  const meridian = new Group()
  const equator = new Group()
  const gold = finish(), crystal = finish(true)
  scene.add(instrument)
  instrument.add(meridian,equator)

  function band(parent,radius,tube) {
    parent.add(new Mesh(new TorusGeometry(radius,tube,10,160), gold))
  }

  function settings(parent, material, width, length, z) {
    const cut = new OctahedronGeometry().scale(width,length,width*.75)
    const row = new InstancedMesh(cut, material, 12)
    for (let i=0; i<12; i++) {
      const matrix = new Matrix4().makeRotationZ(i*Math.PI/6)
      matrix.multiply(new Matrix4().makeTranslation(0,1,z))
      if (i%3 === 0) matrix.multiply(new Matrix4().makeScale(1.38,1.38,1.38))
      row.setMatrixAt(i,matrix)
    }
    parent.add(row)
  }

  band(meridian,1,.011)
  band(meridian,.973,.004)
  settings(meridian,gold,.036,.088,0)
  settings(meridian,crystal,.021,.054,.018)
  band(equator,.86,.008)
  band(equator,.83,.003)
  // Compile at idle without drawing a 2 px placeholder. On WebKit a live
  // buffer resized after its first render can disappear from the compositor
  // even when readPixels still returns a complete image.
  renderer.compile(scene,camera)
  const quarterTurn = new Matrix4().makeRotationZ(Math.PI/2)
  canvas.style.transformOrigin = '0 0'
  let width, height, position
  return {
    pose(w,h,view,travel,diameter,opacity) {
      if (w !== width || h !== height) {
        if (!width) {
          const quality = Math.min(devicePixelRatio,1.35,Math.sqrt(1250000/(w*h)))
          renderer.setSize(Math.round(w*quality),Math.round(h*quality),false)
        }
        width = w
        height = h
        // Rotate the projection and undo the rotation in CSS, keeping
        // the drawing buffer and the direction of the reflections intact.
        const turned = (w>h) !== (canvas.width>canvas.height)
        canvas.style.width = (turned ? h : w)+'px'
        canvas.style.height = (turned ? w : h)+'px'
        canvas.style.transform = turned ? 'translateX('+w+'px) rotate(90deg)' : ''
        camera.aspect = w/h
        camera.updateProjectionMatrix()
        if (turned) {
          camera.projectionMatrix.premultiply(quarterTurn)
          camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
        }
      }
      const unit = 2*camera.position.z*Math.tan(camera.fov*Math.PI/360)/h
      const open = Math.min(1,travel/.47)
      instrument.scale.setScalar(unit*diameter*(.14+.29*open*(2-open)))
      instrument.position.y = (view-h)*.5*unit
      position = travel
      canvas.style.opacity = opacity
    },
    draw(time,x,y) {
      if (context.isContextLost()) return
      const fold = Math.max(0,1-position/.76)
      const spin = position*2.7 + .13*time
      meridian.rotation.set(1.35*fold + .12*y, -.38*fold + .12*x, -spin)
      equator.rotation.set(-.42*fold-.13*y, -1.67*fold+.13*x, spin)
      instrument.rotation.z = Math.sin(time*.23)*.13 + position*1.67
      gold.uniforms.phase.value = crystal.uniforms.phase.value = time + position*6
      renderer.render(scene,camera)
    },
  }
}
