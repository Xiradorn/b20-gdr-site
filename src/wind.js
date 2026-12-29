// At rest the two meshes project onto these sections of the 1672 × 941
// painting. Extra fabric around a torn edge covers the old silhouette as
// the edge lifts. Keep the spire at (954,283) outside the last two ribs.
const wing = [
  [612,171,234], [651,164,242], [701,115,197], [775,57,150],
  [807,54,164], [830,46,282], [847,40,267], [880,22,207],
  [912,9,204], [924,-2,315], [938,-4,324], [945,-6,286],
  [964,-9,270], [1010,-15,247], [1050,-16,249], [1078,-16,306],
  [1102,-16,280], [1137,-16,320], [1160,-16,161], [1180,-16,82],
]
const cloak = [
  [902,615,765], [928,608,765], [951,591,764], [981,576,747],
  [1015,576,716], [1032,576,753], [1075,574,742], [1100,579,746],
  [1130,579,737], [1154,578,721], [1171,574,688], [1196,573,609],
]

export const windVertex = `#version 300 es
precision highp float;
layout(location=0) in vec4 section;
uniform float time, pulse, travel;
uniform vec4 landscape;
uniform bool transposeView;
out vec2 uv;
out vec3 rest, posed;
out float opacity;
const float lens = 1100.;

mat2 rotate(float a) {
  float c = cos(a), s = sin(a);
  return mat2(c,s,-s,c);
}

void main() {
  vec2 p = section.xy;
  bool cloth = section.w > .5;
  vec2 joint = cloth ? vec2(1196.,578.) : vec2(1180.,0.);
  float d = joint.x-p.x;
  float span = clamp(d/(cloth ? 266. : 532.),0.,1.);
  float loose = smoothstep(0.,cloth ? 83. : 155.,d);
  float load = smoothstep(.15,1.36,pulse)*(1.-smoothstep(1.38,3.8,pulse));
  float gust = sin(time*.74-.003*d);
  float depth;

  // Reconstruct the resting folds and the vaulted membrane in camera space.
  float fold = .137*(p.y+.26*p.x);
  float fan = atan(p.y,max(d,.1));
  float rib = cos(17.*fan+.6);
  if (cloth) depth = loose*(10.*sin(fold)+17.*span);
  else depth = loose*(-178.*span+11.*rib-31.*sin(3.14*span));
  rest = vec3((p-joint)*(1.-depth/lens),depth);
  posed = rest;

  if (cloth) {
    // Travelling transverse waves, pinned at the gorget. The upper and
    // lower tatters separate slightly as a gust rolls out along the folds.
    float phase = time*2.35-d*.027+.012*(p.y-621.);
    float lift = sin(phase)+.36*sin(phase*1.83+fold*.61);
    float billow = cos(phase-.58)+.31*cos(phase*1.41+fold);
    float free = loose*span*(.88+.12*gust+.14*load);
    posed.z += free*15.*billow;
    posed.y += free*(7.2*lift-3.1*load);
    posed.x += free*(1.7*sin(phase+.42*fold)+1.2*billow);
  } else {
    // A slow shoulder rotation, then a smaller bend beyond the wrist.
    // The spars follow the shoulder before the leather between them fills.
    float cycle = .78*time-.87*span-.31*fan;
    float stroke = sin(cycle)+.18*sin(1.69*cycle+.7)+.21*load;
    posed.yz = rotate(.033*stroke*loose)*posed.yz;
    posed.xy = rotate(-.008*stroke*loose)*posed.xy;
    float wrist = smoothstep(.44,.97,span);
    posed.yz = rotate(.016*wrist*sin(cycle-.55))*posed.yz;
    posed.z += 4.*loose*(1.-rib)*sin(cycle-.95);
  }

  float strength = 1.-smoothstep(.06,.43,travel);
  posed = mix(rest,posed,strength);
  float w = 1.-posed.z/lens;
  vec2 pixel = joint + posed.xy/w;
  vec2 screen = landscape.xy+pixel/vec2(1672.,941.)*landscape.zw;
  vec2 clip = vec2(2.*screen.x-1.,1.-2.*screen.y);
  if (transposeView) clip = -clip.yx;
  gl_Position = vec4(clip*w,0.,w);
  uv = p/vec2(1672.,941.);
  opacity = strength*section.z*loose*smoothstep(0.,14.,p.y);
}`

export const windFragment = `#version 300 es
precision highp float;
uniform sampler2D painting;
uniform bool feather;
uniform float travel;
in vec2 uv;
in vec3 rest, posed;
in float opacity;
out vec4 color;

vec3 normal(vec3 p) {
  vec3 n = normalize(cross(dFdy(p),dFdx(p)));
  return n.z < 0. ? -n : n;
}
void main() {
  // Relight only the change in surface normal. The illustration already
  // contains the full directional light at rest.
  vec3 sun = vec3(-.69,-.55,.47);
  float light = clamp(dot(normal(posed)-normal(rest),sun)*.32,-.085,.085);
  vec3 albedo = texture(painting,uv).rgb;
  float material = uv.y > .5 ? smoothstep(.02,.13,albedo.r-albedo.g)
                             : 1.-smoothstep(.19,.42,albedo.g);
  vec3 lit = albedo*(1.+light*material);
  vec3 ink = vec3(8.,14.,16.)/255.;
  float gain = 1.-.68*smoothstep(0.,.625,travel);
  // Match the top and bottom fade on tablets in portrait orientation.
  if (feather) gain *= clamp(min(uv.y/.14,(1.-uv.y)/.30),0.,1.);
  color = vec4(mix(ink,lit,gain),1.)*opacity;
}`

export function windMesh(gl) {
  const mesh = gl.createVertexArray()
  gl.bindVertexArray(mesh)
  const vertices = [], indices = []
  function surface(columns,rows,part) {
    const start = vertices.length/4
    for (let i=0;i<columns.length;i++) {
      const [x,top,bottom] = columns[i]
      for (let j=0;j<=rows;j++) {
        const y = top+(bottom-top)*j/rows
        const edge = Math.min(x-columns[0][0],y-top,bottom-y)
        vertices.push(x,y,Math.min(1,edge/14),part)
        if (!i || !j) continue
        const b = start+i*(rows+1)+j
        const a = b-rows-1
        indices.push(a-1,b-1,b,a-1,b,a)
      }
    }
  }
  surface(wing,34,0)
  surface(cloak,26,1)
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW)
  gl.vertexAttribPointer(0,4,gl.FLOAT,false,0,0)
  gl.enableVertexAttribArray(0)
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer())
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW)
  gl.bindVertexArray(null)
  return { mesh, count: indices.length }
}
