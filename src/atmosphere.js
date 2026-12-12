import * as T from 'three'
import { random, mix, clamp } from './world.js'
import { ridgeAt } from './plan.js'

let field
export function weatherField() {
  if (field) return field
  const size = 256
  const r = random(236127)
  const data = new Uint8Array(size * size * 4)
  const grid = Float32Array.from({ length: size * size }, () => r())
  const smooth = (x) => x * x * (3 - 2 * x)
  const byte = (x) => clamp(Math.round(x * 255), 0, 255)
  // Tileable value noise. Cache the low-frequency octaves so the illuminated
  // edge and shadow samples can be taken from exactly the same cloud field.
  const cell = (x, y, n) => grid[(Math.floor(x) % n) + (Math.floor(y) % n) * size]
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let red = 0,
        green = 0,
        amp = 0.48
      for (let n = 8; n <= 256; n *= 2) {
        const u = (x * n) / size,
          v = (y * n) / size
        const a = smooth(u % 1),
          b = smooth(v % 1)
        const value = mix(
          mix(cell(u, v, n), cell(u + 1, v, n), a),
          mix(cell(u, v + 1, n), cell(u + 1, v + 1, n), a),
          b,
        )
        red += amp * value
        green += amp * Math.abs(2 * value - 1)
        amp *= 0.548
      }
      const i = (y * size + x) * 4
      data[i] = byte(red)
      data[i + 1] = byte(green)
      data[i + 2] = byte(grid[i / 4])
      data[i + 3] = 255
    }
  field = new T.DataTexture(data, size, size, T.RGBAFormat)
  field.wrapS = field.wrapT = T.RepeatWrapping
  field.generateMipmaps = true
  field.minFilter = T.LinearMipmapLinearFilter
  field.magFilter = T.LinearFilter
  field.needsUpdate = true
  return field
}

export function silhouette(district) {
  const edge = new Uint8Array(1672)
  for (let x = 0; x < edge.length; x++) edge[x] = Math.round((ridgeAt(district, x) * 255) / 941)
  const mask = new T.DataTexture(edge, edge.length, 1, T.RedFormat)
  mask.minFilter = mask.magFilter = T.LinearFilter
  mask.needsUpdate = true
  return mask
}

export const weather = /* glsl */ `
  uniform sampler2D vapor;
  uniform float eventId;
  // Two decks moving at different altitudes. Subtracting cloud heights
  // along the direction of light picks out their sunlit edges.
  vec3 clouds(vec2 coord,float time) {
    vec2 weatherUV=coord*vec2(.738,1.12);
    vec2 a=weatherUV-vec2(.0097,.0013)*time;
    vec2 displacement=textureLod(vapor,weatherUV*.52+.002*time,0.).rg;
    a+=.093*displacement;
    vec2 layer=textureLod(vapor,a,0.).rg;
    vec2 b=weatherUV*2.7+displacement*.116-vec2(.023,-.0031)*time;
    vec2 scud=textureLod(vapor,b,.3).rg;
    float cover=.68*layer.r+.32*scud.r+.08*(layer.g-.5);
    float lit=textureLod(vapor,a+vec2(.0038,-.012),.6).r;
    float edge=max(0.,layer.x-lit)*.83;
    float tendrils=textureLod(vapor,weatherUV*4.4-vec2(.037,.003)*time,0.).g;
    return vec3(cover,edge*(.5+.91*scud.g),tendrils);
  }
  float zigzag(float h,float seed){
    vec2 a=vec2(seed,h);
    return dot(vec4(.139,.052,.022,.008),vec4(
      textureLod(vapor,a*vec2(1.,.017),0.).b,
      textureLod(vapor,a*vec2(.52,.087),0.).b,
      textureLod(vapor,a*vec2(.14,.267),0.).b,
      textureLod(vapor,a*vec2(.31,1.76),0.).b)-.5);
  }
  vec3 lightning(vec2 plane,float flash,float center){
    if(flash<.021||abs(plane.x-center)>.4)return vec3(0.);
    float y=plane.y;
    float key=eventId*.12898+.267;
    float x=plane.x-center-zigzag(y,key)+y*.17;
    float e=abs(x);
    float bolt=exp(-1160.*e)*2.7+exp(-e*72.)*.4;
    for(int j=0;j<3;j++){
      float k=float(j);
      float fork=.19+.12*k;
      float dir=j==1?-1.:1.;
      float delta=fork-y;
      if(delta>.0&&delta<.168){
        float join=zigzag(fork,key)-zigzag(y,key);
        float twist=zigzag(y,key+k+.2)-zigzag(fork,key+k+.2);
        float branch=abs(x-join-dir*(delta*.49+twist*.42));
        bolt+=exp(-branch*1705.)*.94*(1.-smoothstep(.0,.168,delta));
      }
    }
    float sheath=exp(-length(vec2(x,y-.477))*5.);
    return vec3(.51,.68,1.)*flash*(bolt*3.1+sheath)*smoothstep(-.05,.17,y)*(1.-smoothstep(.36,.56,y));
  }
  vec3 highAir(vec2 coord,vec3 color,vec3 sunTint,float time,float flash,float center,float wet) {
    vec3 cloud=clouds(coord,time);
    float coverage=smoothstep(.33,.66,cloud.r+.051*cloud.b);
    float shadow=mix(.925,1.09,coverage);
    color*=(2.-shadow);
    color+=sunTint*(.137*cloud.g+.037*(.37-cloud.b))*(.5+coverage);
    color+=vec3(.074,.131,.214)*(1.-smoothstep(.12,.52,cloud.r))*wet*.58;
    color+=lightning(coord,flash,center);
    return color;
  }
  vec3 specks(vec2 st,float time){
    vec2 cell=floor(st*vec2(177.,102.));
    vec2 p=fract(st*vec2(177.,102.))-.5;
    vec3 key=textureLod(vapor,(cell+.5)/256.,0.).rgb;
    float flicker=.57+.44*cos(time*(1.+3.*key.y)+key.z*49.);
    float star=smoothstep(.958,.998,key.z)*flicker*exp(-190.*dot(p,p));
    // Short, occasional trails in the high atmosphere.
    float phase=mod(time+6.,19.);
    float y=.391+.069*sin(floor((time+6.)/19.)*143.2);
    vec2 delta=st-vec2(.41-phase*.41,y-phase*.17);
    float streak=abs(delta.y-delta.x*.415);
    float shooting=exp(-streak*1367.)*exp(-9.*abs(delta.x))*smoothstep(-.007,.0,delta.x);
    shooting*=smoothstep(.0,.2,phase)*(1.-smoothstep(.41,.72,phase));
    return vec3(.63,.78,1.)*(star*.51+shooting*1.25);
  }
`
