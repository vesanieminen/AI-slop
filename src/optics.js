import * as T from 'three'
import { shafts } from './sun.js'
import { vertex } from './world.js'

// The matte paintings and hand-picked palette are display referred. Undo the
// display shoulder once, before lighting, so additive light and blur accumulate
// as energy instead of blowing out an 8-bit colour buffer.
export const radiometry = /* glsl */ `
  vec3 radiance(vec3 rgb) {
    vec3 base=clamp(rgb,0.,1.);
    base*=base;
    return base/(1.135-base)+max(rgb-1.,vec3(0.))*6.;
  }
  float hottest(vec3 c){return max(c.r,max(c.g,c.b));}
`

// Shared by the city and vehicle. GGX normal distribution, Schlick Fresnel,
// Smith masking, plus the split-sum approximation to the environment BRDF.
export const brdf = /* glsl */ `
  const float PI=3.14159265359;
  float fifth(float x){float x2=x*x;return x2*x2*x;}
  vec3 fresnel(vec3 f0,float d){return f0+(1.-f0)*fifth(1.-clamp(d,0.,1.));}
  vec3 envBRDF(vec3 f0,float rough,float NoV){
    vec4 r=rough*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);
    float a004=min(r.x*r.x,exp2(-9.28*NoV))*r.x+r.y;
    vec2 ab=vec2(-1.04,1.04)*a004+r.zw;
    return max(vec3(0.),f0*ab.x+ab.y);
  }
  vec3 highlight(vec3 n,vec3 v,vec3 l,vec3 f0,float rough){
    vec3 h=normalize(v+l);
    float nv=max(.002,dot(n,v)),nl=max(0.,dot(n,l));
    float nh=max(0.,dot(n,h));
    float a=rough*rough;
    float a2=a*a;
    float f=nh*nh*(a2-1.)+1.;
    float D=a2/(PI*f*f+.0000001);
    float k=(rough+1.)*(rough+1.)*.125;
    float Vis=.25/((nv*(1.-k)+k)*(nl*(1.-k)+k));
    return nl*D*Vis*fresnel(f0,dot(h,v));
  }
`

// A non-finite colour in a half-float scene must never propagate through
// the whole bloom pyramid or across the lens streaks. Keep valid highlights.
const sampleScene = /* glsl */ `
  vec3 sceneColor(vec2 uv) {
    vec3 c=texture2D(source,uv).rgb;
    return mix(vec3(0.),c,lessThanEqual(abs(c),vec3(65504.)));
  }`

const extract = /* glsl */ `
  uniform sampler2D source;
  uniform vec2 px;
  uniform float threshold;
  varying vec2 vUv;
  ${sampleScene}
  vec3 read(vec2 p) {
    vec3 c=max(vec3(0.),sceneColor(p));
    float power=max(c.r,max(c.g,c.b));
    float soft=clamp(power-threshold*.5,0.,threshold);
    float gain=max(power-threshold,soft*soft/(2.*threshold+.00001));
    return c*min(gain/(power+.0001),15./(power+.0001));
  }
  void main() {
    vec2 d=px*.62;
    vec3 a=read(vUv-d)+read(vUv+d);
    vec3 b=read(vUv+vec2(-d.x,d.y))+read(vUv+vec2(d.x,-d.y));
    gl_FragColor=vec4((a+b)*.25,1.);
  }`

const tent = /* glsl */ `
  uniform sampler2D source;
  uniform vec2 px;
  varying vec2 vUv;
  void main(){
    vec3 c=texture2D(source,vUv).rgb*4.;
    c+=texture2D(source,vUv+px).rgb+texture2D(source,vUv-px).rgb;
    c+=texture2D(source,vUv+vec2(px.x,-px.y)).rgb+texture2D(source,vUv+vec2(-px.x,px.y)).rgb;
    c+=2.*(texture2D(source,vUv+vec2(0.,px.y)).rgb+texture2D(source,vUv-vec2(0.,px.y)).rgb);
    c+=2.*(texture2D(source,vUv+vec2(px.x,0.)).rgb+texture2D(source,vUv-vec2(px.x,0.)).rgb);
    gl_FragColor=vec4(c*.0625,1.);
  }`

const lift = /* glsl */ `
  uniform sampler2D source,layer;
  uniform vec2 px;
  varying vec2 vUv;
  void main(){
    vec3 c=texture2D(source,vUv-px).rgb+texture2D(source,vUv+px).rgb;
    c+=texture2D(source,vUv+vec2(px.x,-px.y)).rgb+texture2D(source,vUv+vec2(-px.x,px.y)).rgb;
    gl_FragColor=vec4(c*.134+texture2D(layer,vUv).rgb*.52,1.);
  }`

// Dilate the hottest light sources along the cylindrical lens axis. Cascading
// exponentially spaced kernels gives long tapered streaks without a wide loop.
const flare = /* glsl */ `
  uniform sampler2D source;
  uniform vec2 px;
  uniform float first,sdr;
  varying vec2 vUv;
  vec3 pick(vec2 uv) {
    vec3 c=texture2D(source,uv).rgb;
    float b=max(c.r,max(c.g,c.b));
    return first>0. ? c*mix(smoothstep(1.6,6.,b),smoothstep(.32,.47,b),sdr) : c;
  }
  void main() {
    vec3 c=pick(vUv)*.2;
    for(int i=1;i<=4;i++) {
      vec2 d=px*float(i);
      c+=(pick(vUv-d)+pick(vUv+d))*(.175-.03*float(i));
    }
    gl_FragColor=vec4(c,1.);
  }`

const compose = /* glsl */ `
  varying vec2 vUv;
  uniform sampler2D source,bloom,streak,wide,low;
  uniform vec2 px;
  uniform float spread,time,detail,squeeze,flight,sdr,moisture;
  uniform sampler2D sceneZ,inscatter;
  uniform vec3 sunlightColor;
  uniform mat4 reproject;
  uniform vec2 projectionScale,clipRange;
  uniform float focus,exposureTime,aperture;

  ${sampleScene}
  float viewDistance(float z) {
    return clipRange.x*clipRange.y/(clipRange.y-(clipRange.y-clipRange.x)*z);
  }
  vec3 reconstruct(vec2 uv,float z) {
    return vec3((uv-.5)*projectionScale,-1.)*z;
  }
  vec3 photography(vec2 uv,vec3 sourceColor) {
    // Reproject static geometry into the last camera, shuttering only the
    // background. The moving subject is tracked by the chase camera.
    float ndc=texture2D(sceneZ,uv).r;
    float z=viewDistance(ndc);
    vec3 center=reconstruct(uv,z);
    vec3 normal=cross(dFdx(center),dFdy(center));
    normal*=inversesqrt(max(.00000000001,dot(normal,normal)));
    vec4 prev=reproject*vec4(vec3(uv,ndc)*2.-1.,1.);
    vec2 motion=(prev.xy/max(.01,prev.w)*.5+.5-uv)*exposureTime;
    motion*=min(1.,.017/max(.00001,length(motion)))*smoothstep(15.,29.,z);
    // A longer focus pull when inspecting the car. The elliptical aperture
    // makes background lamps bloom into vertical anamorphic bokeh.
    float coc=aperture*clamp(abs(1.-focus/z)-.19,0.,1.);
    if(focus>25.)coc*=.14;
    vec2 size=px*vec2(.73,1.27)*coc;
    vec3 color=sourceColor;
    float total=1.;
    float ao=0.;
    float rad=clamp(.05*z,.28,7.8);
    // Across a silhouette the neighbouring depth belongs to another object.
    // Its slope would otherwise draw a dark, flickering rim in the fog.
    float jump=max(abs(dFdx(z)),abs(dFdy(z)));
    float aoFade=(1.-smoothstep(.35,1.,jump/rad))*(1.-smoothstep(360.,520.,z));
    vec2 scale=rad/(projectionScale*z);
    vec2 blade=vec2(.893,.45);
    for(int i=0;i<9;i++){
      float stepNo=(float(i)+.5)/9.;
      vec2 disk=blade*sqrt(stepNo);
      if(z<520.){
        vec2 s=uv+blade*(.093+stepNo*.83)*scale;
        float sampleZ=viewDistance(texture2D(sceneZ,s).r);
        vec3 delta=reconstruct(s,sampleZ)-center;
        float length2=dot(delta,delta)+.000001;
        float cosine=max(0.,dot(delta,normal)*inversesqrt(length2)-.13);
        ao+=cosine*max(0.,1.-length2/(rad*rad));
      }
      if(coc>.36||dot(motion,motion)>px.x*px.x){
        vec2 sampleUv=uv+size*disk+motion*(stepNo-.5);
        float other=viewDistance(texture2D(sceneZ,sampleUv).r);
        float cap=smoothstep(.43,.88,other/max(min(z,24.),.01));
        color+=min(vec3(12.),sceneColor(sampleUv))*cap;
        total+=cap;
      }
      blade=mat2(-.73737,.67549,-.67549,-.73737)*blade;
    }
    return color/total*max(.42,1.-ao*.249*aoFade);
  }

  float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  // Rain on the front element. Use a square grid in physical pixels so
  // beads stay round across portrait, ultrawide and adaptive resolutions.
  vec3 glass(vec2 delta) {
    vec2 aspect=max(px.x,px.y)/px;
    vec2 grid=(delta+.5)*aspect*10.;
    vec2 cell=floor(grid);
    float seed=noise(cell);
    vec2 local=fract(grid)-.5;
    float phase=fract(time*(.124+.19*seed)+noise(cell+37.3));
    float size=.043+.081*noise(cell.yx+3.1);
    float roll=phase*phase*phase;
    float bend=sin(local.y*23.+6.*seed);
    vec2 shift=vec2((noise(cell+4.9)-.5)*.64+.008*bend,.15-.41*roll);
    vec2 q=(local-shift)/size;
    q.y*=.95-.17*roll;
    q.x*=1.+.21*q.y;
    float r=dot(q,q);
    float bead=step(.69,seed)*smoothstep(.03,.16,phase)*(1.-smoothstep(.77,1.,phase));
    bead*=smoothstep(.20,.43,length(delta))*moisture;
    float lens=bead*(1.-smoothstep(.25,1.25,r));
    float rim=max(0.,1.-abs(r-.73)*2.1)*max(0.,dot(q,vec2(.52,-.84)));
    // Residual film behind sliding drops and tiny separated beads in
    // their wake. Reduce refraction near the optical centre.
    float fall=local.y-shift.y;
    float trail=smoothstep(.018,.119,fall)*(1.-smoothstep(.15,.32,local.y));
    trail*=exp(-56.*abs(local.x-shift.x))*bead*roll;
    vec2 scattered=grid*2.71+.170;
    float k=noise(floor(scattered));
    vec2 offset=fract(scattered)-.5+.24*vec2(sin(k*51.),cos(37.*k));
    float tiny=(1.-smoothstep(.0,.083,length(offset)))*step(.878,k);
    tiny*=smoothstep(.24,.47,length(delta))*moisture*(.53+.47*sin(k*73.+time*.74));
    vec2 refraction=-q*.019*lens+.009*vec2(sin(4.*q.x),.16)*trail-offset*.17*tiny;
    return vec3(refraction/aspect,rim*rim*bead+trail*.27+.55*tiny);
  }
  vec3 film(vec3 x){
    x=max(vec3(0.),x);
    return sqrt(x*1.135/(x+1.));
  }
  void main(){
    vec2 delta=vUv-.5;
    float r2=dot(delta,delta);
    vec2 uv=delta*(.992+.016*r2)+.5;
    vec3 drop=vec3(0.);
    if(moisture>0.){
      drop=glass(delta);
      uv+=drop.xy;
    }
    vec2 fringe=delta*px*min(3.,r2*5.6)*detail;
    vec3 c=sceneColor(uv);
    vec2 dispersion=vec2(0.);
    if(detail>0.) {
      dispersion=vec2(sceneColor(uv+fringe).r,sceneColor(uv-fringe).b)-c.rb;
    }
    if(focus>0.){
      c=photography(uv,c);
      vec2 b=px*1.52;
      float air=texture2D(inscatter,uv-b).r+texture2D(inscatter,uv+b).r;
      air+=texture2D(inscatter,uv+vec2(b.x,-b.y)).r+texture2D(inscatter,uv+vec2(-b.x,b.y)).r;
      c+=sunlightColor*air*.25*smoothstep(12.,38.,viewDistance(texture2D(sceneZ,uv).r));
    }
    c.rb+=dispersion*(focus>0.?.45:1.);
    vec3 glow=texture2D(bloom,uv).rgb;
    vec3 shaft=texture2D(streak,uv).rgb*.58+texture2D(wide,uv).rgb*.86;
    // On devices restricted to 8-bit colour buffers, approximate the
    // energy discarded when the render target clipped bright emitters.
    if(sdr>0.) {
      float peak=clamp(max(c.r,max(c.g,c.b)),0.,1.);
      c*=1.+2.06*pow(peak,8.);
      glow*=3.2;
      shaft*=2.6;
    }
    c+=drop.z*(vec3(.18,.25,.36)+glow*.84);
    // Blue anti-reflection coating and pink halation in the dense highlights.
    vec3 coated=shaft*vec3(.54,.79,1.05)+vec3(.034,.12,.33)*dot(shaft,vec3(.44,.44,.12));
    vec3 ghosts=vec3(0.);
    if(detail>0.) {
      vec2 d=vec2(delta.x,delta.y*squeeze);
      vec2 p=.5-d*.69;
      vec3 g=texture2D(low,p).rgb;
      vec3 g2=texture2D(low,.5-d*1.18).gbr;
      float ring=smoothstep(.02,.19,length(d))*smoothstep(.0,.11,.5-length(d));
      ghosts=ring*(g*vec3(.014,.019,.035)+g2*vec3(.018,.012,.007));
    }
    vec3 core=film(c);
    // Keep luminous saturated fringes. The hot centre of an LED rolls off
    // towards white, while scattered light retains the emitter's hue.
    vec3 fog=spread*(glow*vec3(1.,.93,1.)*.275+ghosts);
    vec3 flares=spread*coated*.172;
    vec3 bloomColor=film(fog+flares);
    vec3 col=core+(1.-core*.74)*bloomColor*vec3(.68,.69,.74);
    float l=dot(col,vec3(.24,.67,.09));
    col=mix(vec3(l),col,1.09+.055*flight);
    col=(col-.17)*(1.02+.075*flight)+.17;
    col*=vec3(.998,1.008,1.012);
    col*=1.-r2*(.49+.15*flight);
    col+=.009*(noise(gl_FragCoord.xy+fract(time*13.4)*61.)-.5);
    gl_FragColor=vec4(col,1.);
  }`

export function hdrType(renderer) {
  return renderer.extensions.has('EXT_color_buffer_float') ||
    renderer.extensions.has('EXT_color_buffer_half_float')
    ? T.HalfFloatType
    : T.UnsignedByteType
}

export function cinematic(isFlight = false) {
  const screen = new T.Scene(),
    lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), null)
  screen.add(quad)
  const effects = []
  function effect(code, params = {}) {
    const uniforms = { source: { value: null }, px: { value: new T.Vector2() } }
    for (const [key, value] of Object.entries(params)) uniforms[key] = { value }
    const m = new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      uniforms,
      vertexShader: vertex,
      fragmentShader: code,
    })
    effects.push(m)
    return m
  }
  const highlights = effect(extract, { threshold: 0.9 })
  const down = effect(tent),
    up = effect(lift, { layer: null })
  const streak = effect(flare, { first: 1, sdr: 0 })
  const mist = effect(shafts, {
    sunDepth: null,
    lightEye: new T.Vector3(),
    fromClip: new T.Matrix4(),
    projectionScale: new T.Vector2(),
  })
  const output = effect(compose, {
    inscatter: null,
    sunlightColor: new T.Vector3(),
    bloom: null,
    wide: null,
    streak: null,
    low: null,
    detail: 1,
    time: 0,
    squeeze: 0.8,
    spread: 1,
    flight: +isFlight,
    clipRange: new T.Vector2(),
    projectionScale: new T.Vector2(),
    reproject: new T.Matrix4(),
    sceneZ: null,
    focus: 0,
    aperture: 0,
    exposureTime: 0,
    sdr: 0,
    moisture: 0,
  })
  const previousCamera = new T.Matrix4(),
    current = new T.Matrix4()
  const moonlight = new T.Vector3(0.012, 0.029, 0.063)
  let previousEye
  let frame, air, pyramid, combine, lines, signature
  const targets = []
  function free() {
    targets.forEach((target) => target.dispose())
    targets.length = 0
  }
  function allocate(renderer, w, h, tier) {
    const type = hdrType(renderer)
    const hdr = type === T.HalfFloatType
    const target = (x, y, depthBuffer = false, samples = 0) => {
      const rt = new T.WebGLRenderTarget(Math.ceil(x), Math.ceil(y), { depthBuffer, type, samples })
      targets.push(rt)
      return rt
    }
    free()
    const gl = renderer.getContext()
    const supported = gl.getInternalformatParameter(
      gl.RENDERBUFFER,
      hdr ? gl.RGBA16F : gl.RGBA8,
      gl.SAMPLES,
    )
    const samples =
      isFlight && tier >= 2 && w * h <= 4800000 ? (Array.from(supported ?? []).find((k) => k <= 4) ?? 0) : 0
    frame = target(w, h, true, samples)
    if (isFlight && tier >= 2) {
      frame.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType)
      air = target(w / 4, h / 4)
    } else air = null
    const levels = tier >= 2 ? 5 : 4
    const first = tier > 0 ? 2 : 4
    pyramid = Array.from({ length: levels }, (_, i) => target(w / first / 2 ** i, h / first / 2 ** i))
    combine = pyramid.slice(0, -1).map((rt) => target(rt.width, rt.height))
    lines = Array.from({ length: 3 }, () => target(w / 4, h / (tier > 0 ? 2 : 4)))
    highlights.uniforms.threshold.value = hdr ? 0.8 : 0.53
    output.uniforms.sdr.value = streak.uniforms.sdr.value = hdr ? 0 : 1
  }
  function render(renderer, world, camera, state, lighting) {
    const { w, h, t, tier = 2 } = state
    const key = w + '-' + h + '-' + tier
    if (signature !== key) {
      allocate(renderer, w, h, tier)
      signature = key
    }
    renderer.setRenderTarget(frame)
    renderer.render(world, camera)
    function pass(shader, src, dst, sx = 1, sy = sx) {
      quad.material = shader
      shader.uniforms.source.value = src.texture
      shader.uniforms.px.value.set(sx / src.width, sy / src.height)
      renderer.setRenderTarget(dst)
      renderer.render(screen, lens)
    }
    pass(highlights, frame, pyramid[0], tier > 0 ? 1 : 1.75)
    for (let i = 1; i < pyramid.length; i++) pass(down, pyramid[i - 1], pyramid[i], 1.18, 0.92)
    let prev = pyramid.at(-1)
    for (let i = combine.length - 1; i >= 0; i--) {
      up.uniforms.layer.value = pyramid[i].texture
      pass(up, prev, combine[i], 0.79, 0.65)
      prev = combine[i]
    }
    streak.uniforms.first.value = 1
    pass(streak, pyramid[0], lines[0], 1.5, 0)
    streak.uniforms.first.value = 0
    pass(streak, lines[0], lines[1], 3.27, 0)
    pass(streak, lines[1], lines[2], 13.1, 0)
    const u = output.uniforms
    if (frame.depthTexture) {
      u.sceneZ.value = frame.depthTexture
      u.clipRange.value.set(camera.near, camera.far)
      u.projectionScale.value.set(
        2 / camera.projectionMatrix.elements[0],
        2 / camera.projectionMatrix.elements[5],
      )
      u.focus.value = state.firstPerson ? 60 : (state.focusDistance ?? 9.68)
      u.aperture.value = Math.min(6.7, (tier === 3 ? 1.12 : 0.9) * Math.sqrt(h / 900) * camera.zoom ** 1.8)
      current.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
      u.reproject.value.copy(current).invert()
      const m = mist.uniforms
      m.fromClip.value.multiplyMatrices(lighting.sunClip.value, u.reproject.value)
      m.lightEye.value.copy(camera.position).applyMatrix4(lighting.sunClip.value)
      m.sunDepth.value = lighting.sunDepth.value
      m.projectionScale.value.copy(u.projectionScale.value)
      pass(mist, { texture: frame.depthTexture, width: w, height: h }, air)
      u.inscatter.value = air.texture
      const color = u.sunlightColor.value
      color.set(0.131, 0.053, 0.027).multiplyScalar(0.86 + lighting.day.value * 0.6)
      color.lerp(moonlight, lighting.night.value)
      u.reproject.value.premultiply(previousCamera)
      const moving = previousEye === !!state.firstPerson && !state.reduced && state.dt > 0 && state.dt < 0.1
      u.exposureTime.value = moving ? Math.min(0.58, 0.006 / state.dt) : 0
      if (!moving) u.reproject.value.identity()
      previousCamera.copy(current)
      previousEye = !!state.firstPerson
    } else {
      u.sceneZ.value = null
      u.inscatter.value = null
      u.focus.value = 0
      previousEye = undefined
    }
    u.moisture.value = state.reduced ? 0 : Math.min(1, (state.rainfall ?? 0) ** 1.39)
    u.time.value = t
    u.detail.value = tier >= 1 ? 1 : 0
    u.bloom.value = prev.texture
    u.low.value = pyramid.at(-1).texture
    u.streak.value = lines[1].texture
    u.wide.value = lines[2].texture
    u.spread.value = (isFlight ? 1.13 : 0.78) * (state.lens ?? 1)
    pass(output, frame, null)
  }
  return {
    render,
    dispose() {
      free()
      signature = undefined
      previousEye = undefined
      quad.geometry.dispose()
      effects.forEach((m) => m.dispose())
    },
  }
}
