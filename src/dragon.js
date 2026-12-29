// Coordinates are in the original 1672 × 941 illustration. Using the same
// viewport as the mist keeps the effect aligned through camera movement and
// the very different crops on phones and wide displays.
export const breath = `
uniform vec4 landscape;
uniform float pulse;

vec4 breathe(vec2 point) {
  vec2 p = (vec2(point.x, 1.-point.y) - landscape.xy) / landscape.zw;
  p *= vec2(1672.,941.);
  if (p.x < 750. || p.x > 1350. || p.y < 190. || p.y > 690.) return vec4(0.);

  // The head of the plume descends, slows and rises. Retarded time makes
  // its tip cool after the throat has closed.
  float x = 1162.-p.x;
  float u = max(0.,x);
  float t = pulse - u*.0046;
  float heat = smoothstep(.16,.76,t)*(1.-smoothstep(1.38,2.4,t));
  float ash = smoothstep(.28,1.12,t)*(1.-smoothstep(1.95,3.8,t));
  // The sparks and eye have their own light. Outside the plume there
  // is no need to evaluate the four layers of turbulent noise.
  float beyond = x+.45*(p.y-520.)-172.;
  float barrier = 1.-smoothstep(-15.,12.,beyond);
  float envelope = smoothstep(-8.,7.,x)*(1.-smoothstep(120.,410.,u))*barrier;
  float impact = smoothstep(1.02,1.53,pulse)*(1.-smoothstep(2.46,3.37,pulse));
  vec2 eye = p-vec2(1215.,315.);
  vec2 jaw = p-vec2(1183.,427.);
  float ember = exp(-.029*length(jaw*vec2(.8,1.)));
  float pupil = exp(-.047*length(eye));
  float radiance = (.8*ember + .52*pupil)*smoothstep(.0,.48,pulse)*(1.-smoothstep(1.68,2.7,pulse));
  if (impact==0. && envelope*(heat+ash)==0.) {
    float opacity = .6*radiance;
    return vec4(vec3(1.,.37,.045)*radiance/max(.001,opacity),opacity);
  }
  float y = p.y-444.-.75*x+.0018*u*u;
  float gust = u / 360.;
  vec2 field = vec2(x,y) * vec2(.020,.034);
  float curl = fbm(field*.62 - vec2(pulse*2.7,-pulse*.79));
  field.y += (curl-.5)*gust*5.;
  float n = fbm(field - vec2(pulse*5.7,pulse*.4) + 2.8*curl);
  float flicker = fbm(field*1.93 - vec2(pulse*8.6,pulse*1.1) - 2.4*n);
  float turbulence = mix(n,flicker,.46);
  float axis = y + (curl-.5)*gust*129. + (turbulence-.5)*gust*61.;
  float width = 8. + (.19+.058*heat)*u;
  float distanceToAxis = abs(axis)/width;
  float density = 1.-distanceToAxis + (turbulence-.52)*2.64;
  // Since fbm is bounded by 1, the last octave group adds at most .89.
  if (density>-.89 && envelope>0.) {
    float eddy = fbm(field*vec2(1.7,3.8) - vec2(pulse*8.6,pulse*1.1) + vec2(curl, n)*3.);
    density = max(0.,density+(eddy-.5)*1.78);
  } else density = 0.;
  float fuel = heat * envelope * density * (1.-.52*gust)*(.45+.53*flicker);
  vec3 flame = mix(vec3(.77,.21,.048), vec3(1.,.56,.155),smoothstep(.06,.46,fuel));
  flame = mix(flame, vec3(1.,.95,.68),smoothstep(.35,1.08,fuel));
  float fire = smoothstep(.01,.53,fuel);
  float smoke = smoothstep(.03,.61,density)*envelope*ash*min(1.,gust*2.4);
  vec3 soot = mix(vec3(.12,.10,.10),vec3(.69,.46,.28),n);
  vec3 light = mix(soot, flame, fire);
  float alpha = max(.63*smoke,fire*.89);
  radiance += .46*envelope*exp(-1.2*distanceToAxis)*heat;
  float strike = length((p-vec2(990.,520.))*vec2(1.2,1.));
  radiance += (.26+flicker*.32)*exp(-strike*.015)*impact;
  vec3 glow = vec3(1.,.37,.045)*radiance;
  // Source-over blend with the mist pass. Only the bright core is opaque.
  float opacity = min(1.,alpha+.6*radiance);
  return vec4((alpha*light+glow) / max(.001,opacity),opacity);
}
`

// The projected cinders leave the tongue of fire and rise into the wind.
export const cinders = `
  if (gl_VertexID >= 500) {
    float visibility = 1.-smoothstep(.1,.30,travel);
    // Rain of sparks escaping the point of impact, with drag and gravity.
    if (gl_VertexID >= 548) {
      float t = clamp((pulse-1.11-phase*1.54)/(1.1+hash(i)*.83),0.,1.);
      float a = hash(i*5.29)*6.283185;
      float r = (71.+116.*hash(i*1.85))*t*(2.-t);
      vec2 dir = vec2(cos(a)*.69,sin(a));
      vec2 p = vec2(990.,520.)+dir*r+vec2(-47.,94.)*t*t;
      p = landscape.xy + p/vec2(1672.,941.)*landscape.zw;
      gl_Position = vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
      gl_PointSize = (5.+10.*hash(i*3.))*scale;
      shine = visibility*smoothstep(0.,.04,t)*(1.-smoothstep(.42,.95,t));
      velocity = normalize(dir*(1.-t)+vec2(-.26,.51)*t);
      return;
    }
    float life = (pulse - .56 - 1.36*phase) / (1.45+hash(i)*1.25);
    float t = clamp(life,0.,1.);
    float a = hash(i*5.29);
    float speed = 121. + 136.*hash(i*1.85);
    float s = speed*t*(2.-t);
    vec2 p = vec2(1162.-s,443.+s*(.32+.5*a)-t*t*(190.+146.*a));
    p.y += 15.*t*sin(23.*t+i);
    p = landscape.xy + p/vec2(1672.,941.)*landscape.zw;
    gl_Position = vec4(p.x*2.-1.,1.-p.y*2.,0.,1.);
    gl_PointSize = (4.+9.*a*a)*scale;
    shine = visibility*smoothstep(0.,.09,t)*(1.-smoothstep(.5,1.,t))*(.7+.3*sin(24.*t+i));
    velocity = normalize(vec2(.73-2.2*t,1.));
    return;
  }
`
