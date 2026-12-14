import * as T from 'three'

export function particles(scene, arcs, uniforms) {
  const data = []
  // Free-falling particles, arc haloes, airborne dust and a rotating beacon.
  arcs.forEach((v, i) => {
    data.push(...v, 1, i, 1)
    for (let j = 0; j < 68; j++) data.push(...v, 2, i, Math.random())
  })
  for (let i = 0; i < 1800; i++)
    data.push(22 * Math.random() - 11, Math.random() * 8, 34 * Math.random() - 17, 3, 0, Math.random())
  data.push(-5.357, 2.658, 5.34, 4, 0, 0)
  const g = new T.BufferGeometry(),
    a = new T.InterleavedBuffer(new Float32Array(data), 6)
  g.setAttribute('position', new T.InterleavedBufferAttribute(a, 3, 0))
  g.setAttribute('params', new T.InterleavedBufferAttribute(a, 3, 3))
  const m = new T.ShaderMaterial({
    depthWrite: false,
    transparent: true,
    blendSrc: T.SrcAlphaFactor,
    blendDst: T.OneFactor,
    blending: T.CustomBlending,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    uniforms: { ...uniforms, clock: { value: 0 } },
    vertexShader: `
  attribute vec3 params;
  varying vec3 energy;
  varying float type;
  varying vec2 motion;
  uniform vec3 flash;
  uniform float clock;
  uniform vec2 viewport;
  uniform sampler2D sunMap;
  void main(){
   vec3 p=position;
   type=params.x;
   motion=vec2(0.,1.);
   float f=flash[int(params.y)],r=params.z,s=.7;
   energy=vec3(.143,.573,.961)*f;
   if(type==2.){
    float t=fract(r*239.+clock*1.67)*.6;
    float a=59.*r;
    p+=vec3(cos(a),0.,sin(a))*t*(.9+fract(13.*r)*1.6);
    p.y+=t*(.47+2.35*fract(r*316.)-4.905*t);
    vec3 speed=vec3(cos(a)*(.9+fract(13.*r)*1.6),.47+2.35*fract(r*316.)-9.81*t,sin(a)*(.9+fract(13.*r)*1.6));
    motion=normalize((mat3(viewMatrix)*speed).xy)*vec2(1.,-1.);
    s=.064;
    energy=vec3(1.,.51,.107)*f*(1.-t);
   }else if(type==3.){
    p+=vec3(.26*sin(clock*.47+r*38.),.31*cos(clock*.39+r*49.),.27*sin(clock*.61+r*52.));
    vec2 uv=vec2((p.z-.68*p.x)/54.+.5,(p.y+.437*p.x+9.)/28.);
    s=.016;
    energy=vec3(1.,.76,.49)*(.04+.429*step(p.x,texture2D(sunMap,uv).r*26.-13.))*r;
   }else if(type==4.){
    s=1.1;
    energy=vec3(1.,.34,.033)*(.43+.846*pow(max(0.,cos(clock*5.)),8.));
   }
   vec4 v=viewMatrix*vec4(p,1.);
   if(type==1.)v.z+=.129;
   gl_Position=projectionMatrix*v;
   gl_PointSize=clamp(s*viewport.y*projectionMatrix[1][1]/(-2.*v.z),1.6,280.);
  }`,
    fragmentShader: `
  varying vec3 energy;
  varying float type;
  varying vec2 motion;
  void main(){
   vec2 st=(gl_PointCoord-.5)*2.;
   float r=length(st);
   float falloff=max(0.,1.-r);
   if(type==2.){
    vec2 side=vec2(-motion.y,motion.x);
    float thickness=max(.12,1.3*fwidth(st.x));
    falloff*=exp(-abs(dot(side,st))/thickness)*2.;
   }
   if(type==1.||type==4.) falloff=exp(-r*4.5)+.185*exp(-abs(st.y)*48.)*falloff;
   gl_FragColor=vec4(energy*falloff,1.);
  }`,
  })
  const points = new T.Points(g, m)
  points.frustumCulled = false
  scene.add(points)
  return points
}
