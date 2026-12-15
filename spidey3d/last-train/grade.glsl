uniform sampler2D light, depth;
uniform float time,focus,iris;
uniform vec2 inverseSize;
uniform mat4 previous;
uniform bool cheap;
varying vec2 st;

vec3 grade(vec3 x){
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}
void main(){
  float z=texture2D(depth,st).x;
  float distanceToLens=.066/(1.000089-z);
  vec4 p=previous*vec4(vec3(st,z)*2.-1.,1.);
  vec2 speed=.5*(p.xy/p.w+1.)-st;
  speed*=min(1.,.026/(.0001+length(speed)));
  float blur=clamp(iris*abs(1./focus-1./distanceToLens),0.,.019);
  blur*=smoothstep(.18,.84,abs(distanceToLens-focus));
  vec3 c=texture2D(light,st).rgb;
  if(!cheap){
    float size=clamp(log2(blur/inverseSize.y+.01)-1.44,.0,3.9);
    for(int i=1;i<=10;i++){
      float k=float(i);
      vec2 samplePt=st+(fract(k*.39)-.5)*speed;
      samplePt+=vec2(.562*sqrt(k*.092)*cos(k*2.39),sqrt(k*.092)*sin(k*2.39))*blur;
      c+=textureLod(light,samplePt,size).rgb;
    }
    c/=11.;
  }
  vec3 glint=max(vec3(0.),textureLod(light,st,3.52).rgb-.54);
  vec3 radiance=textureLod(light,st,5.25).rgb;
  c+=glint*.251+max(vec3(0.),radiance-.115)*.195;
  vec2 v=(st-.5)*vec2(1.,.84);
  c*=1.061-.85*dot(v,v);
  c=grade(max(vec3(.0),c*vec3(.954,.925,1.042)-.005));
  float l=dot(c,vec3(.21,.72,.07));
  c=mix(vec3(l),c,1.069);
  float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))+time*.006));
  gl_FragColor=vec4(pow(max(vec3(.0),c),vec3(.4545))+.014*(grain-.5),1.);
}
