import * as T from 'three'
import { random } from './world.js'

// Three nested volumes, recycled in world space. Project both ends of a
// shutter interval for each drop. Moving forward, banking and looking back
// naturally change the orientation and apparent length of every streak.
const cap = [10000, 16400, 24300, 33100]
const vertex = /* glsl */ `
  attribute vec4 seed;
  uniform vec2 pixels;
  uniform float t,amount,flash,district;
  uniform vec3 velocity;
  uniform vec4 sources[8];
  uniform vec3 flux[8];
  varying vec2 shape;
  varying float soft;
  varying vec3 energy;
  void main(){
    float key=seed.w;
    float layer=fract(key*133.4);
    float span=layer<.176?14.:(layer<.61?36.:87.);
    float gust=sin(t*.72)*.51+sin(t*.176)*.65;
    vec3 fall=vec3(-1.24-.84*amount,-(7.46+3.1*key),.75-.91*key);
    vec3 pos=seed.xyz*span+fall*t+vec3(gust,0.,.16*gust);
    vec3 relative=mod(pos-cameraPosition,span)-.5*span;
    vec3 view=mat3(viewMatrix)*relative;
    if(view.z>-.67){
      gl_Position=vec4(0.,0.,2.,1.);
      energy=vec3(0.);shape=vec2(0.);soft=0.;return;
    }
    vec3 movement=mat3(viewMatrix)*(fall-velocity);
    float exposure=.019+.019*fract(key*49.);
    vec4 head=projectionMatrix*vec4(view,1.);
    vec4 tail=projectionMatrix*vec4(view-movement*exposure,1.);
    vec2 path=(tail.xy/max(.44,tail.w)-head.xy/head.w)*.5*pixels;
    float len=clamp(length(path),1.,pixels.y*.119);
    vec2 dir=normalize(path+vec2(.0001));
    float distance=length(relative);
    float height=pixels.y*.001;
    soft=(1.-smoothstep(.97,6.1,distance))*.97;
    float radius=(.86+key*.57+4.4*soft*soft)*max(.81,height);
    vec2 shift=dir*len*position.y+vec2(dir.y,-dir.x)*position.x*radius;
    head.xy+=shift*head.w*2./pixels;
    // Keep out-of-focus drops between the lens and the near plane.
    head.z=max(head.z,-head.w);
    gl_Position=head;
    shape=position.xy;
    vec3 local=vec3(.11,.216,.317);
    local+=district==2.?vec3(.21,.02,.13):vec3(0.);
    if(district==3.)local=vec3(.32,.23,.17);
    for(int i=0;i<8;i++){
      vec3 delta=sources[i].xyz-cameraPosition-relative;
      float radius2=sources[i].w*sources[i].w;
      float falloff=radius2/(radius2+dot(delta,delta)+.01);
      local+=flux[i]*flux[i]*falloff*falloff*2.7;
    }
    local+=vec3(.42,.52,.73)*flash;
    float fade=smoothstep(.72,2.,distance)*(1.-smoothstep(.36,.5,distance/span));
    float gain=(.154+.37*key*key+.77*pow(key,31.))*(.68+.32*amount);
    float glint=1.+.21*sin(1254.*key+t*11.+relative.x);
    energy=local*fade*gain*glint*(1.-soft*.61);
  }
`
const fragment = /* glsl */ `
 varying vec2 shape;
 varying float soft;
 varying vec3 energy;
 void main(){
   float x=shape.x,y=shape.y;
   float taper=1.-.53*y;
   float body=exp(-x*x*mix(3.2,2.,soft)/(taper*taper));
   float sparkle=exp(-148.*(y-.14)*(y-.14));
   float drop=smoothstep(.0,.13,y)*(1.-smoothstep(.15,1.,y));
   gl_FragColor=vec4(energy*body*drop*(.7+sparkle*.86),1.);
 }
`

export class Rain extends T.Mesh {
  constructor(district, lighting = {}) {
    const geo = new T.InstancedBufferGeometry()
    const seeds = new Float32Array(4 * cap.at(-1)),
      r = random(1903)
    for (let j = 0; j < seeds.length; j++) seeds[j] = r()
    geo.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3))
    geo.setAttribute('seed', new T.InstancedBufferAttribute(seeds, 4))
    geo.setIndex([0, 1, 2, 2, 3, 0])
    super(
      geo,
      new T.ShaderMaterial({
        uniforms: {
          t: { value: 0 },
          amount: { value: 1 },
          flash: { value: 0 },
          district: { value: district },
          velocity: { value: new T.Vector3() },
          pixels: { value: new T.Vector2() },
          sources: lighting.sources ?? {
            value: Array.from({ length: 8 }, () => new T.Vector4(0, 0, 0, 0)),
          },
          flux: lighting.flux ?? { value: Array.from({ length: 8 }, () => new T.Vector3()) },
        },
        vertexShader: vertex,
        fragmentShader: fragment,
        side: T.DoubleSide,
        forceSinglePass: true,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
        depthTest: true,
      }),
    )
    this.renderOrder = 19
    this.frustumCulled = false
  }
  update(state, road, s) {
    const { w, h, t, flash, rainfall, tier = 2, thrust = 1 } = state
    this.visible = rainfall > 0
    if (!this.visible) return
    this.geometry.instanceCount = Math.floor(cap[tier] * rainfall)
    const u = this.material.uniforms
    u.pixels.value.set(w, h)
    u.t.value = t
    u.amount.value = rainfall
    u.flash.value = flash
    if (road)
      u.velocity.value
        .set(road.x(s + 1) - road.x(s - 1), road.height(s + 1) - road.height(s - 1), -2)
        .multiplyScalar(thrust * 16)
    else {
      // Cyan spill from the near billboard and the reflected pink sign.
      const neon = u.district.value === 0
      for (const side of [-1, 1]) {
        const i = (side + 1) / 2
        u.sources.value[i].set(side * 16, -1, -25, 12)
        u.flux.value[i]
          .set(...(side < 0 ? [0.8, 0.066, 0.148] : [0.077, 0.54, 1]))
          .multiplyScalar(neon ? 1 : 0.52)
      }
    }
  }
}
