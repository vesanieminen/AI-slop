varying vec3 ray;
uniform float dusk;
uniform sampler2D noiseMap;
uniform vec3 sun;

float haze(vec2 pos){
  return texture2D(noiseMap,pos*.007).r;
}
void main() {
  vec3 d=normalize(ray);
  float h=max(d.y,0.);
  float a=length(d-sun);
  float glow=exp(-a*3.1);
  vec3 twilight=mix(vec3(1.,.559,.454),vec3(.373,.405,.729),smoothstep(.0,.47,h));
  twilight=mix(twilight,vec3(.061,.144,.373),smoothstep(.4,.96,h));
  vec3 night=mix(vec3(.337,.262,.567),vec3(.048,.101,.26),smoothstep(0.,.44,h));
  night=mix(night,vec3(.009,.014,.089),smoothstep(.4,.89,h));
  vec3 sky=mix(twilight,night,dusk);
  sky+=mix(vec3(1.,.86,.42),vec3(.24,.45,.82),dusk)*glow*.92;
  // Thin cirrus banks. Project onto a high horizontal plane so they stay
  // stationary in the distance as the camera tilts through the horizon.
  vec2 p=d.xz/(h+.125)*vec2(1.7,4.2);
  float density=haze(p)*.49+haze(p*2.7)*.29+haze(p*6.8)*.16+haze(p*15.)*.06;
  float cloud=smoothstep(.467,.69,density)*smoothstep(0.,.13,h);
  vec3 copper=mix(vec3(1.,.62,.49),vec3(.52,.38,.627),smoothstep(.46,.79,density));
  sky=mix(sky,mix(copper+glow*vec3(1.5,1.3,1.),vec3(.254,.207,.403),dusk),cloud*.66);
  vec2 st=d.xz/(.12+h)*137.;
  float seed=fract(sin(dot(floor(st),vec2(61.5,11.413)))*4711.83);
  float star=smoothstep(.992,1.,seed)*(1.-smoothstep(.0,.28,length(fract(st)-.5)));
  sky+=star*dusk*smoothstep(.08,.38,h)*(1.-cloud);
  sky+=mix(vec3(1.,.68,.3),vec3(.5,.71,1.),dusk)*(.51*exp(-a*12.)+.25*exp(-a*36.));
  sky=mix(sky,mix(vec3(1.,1.,.87),vec3(.89,.954,1.),dusk),1.-smoothstep(.049,.051,a));
  gl_FragColor=vec4(sky,1.);
}
