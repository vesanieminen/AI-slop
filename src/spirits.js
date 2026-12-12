import * as T from 'three'
import { random } from './world.js'
const tau = 2 * Math.PI

// Parameterised cross sections, swept fins and ornaments all share the same
// deforming skeleton. Join them into a single indexed mesh per species.
class Sculpt {
  pos = []
  tri = []
  info = []
  patch(part, w, h, point) {
    const base = this.pos.length / 3
    for (let j = 0; j <= h; j++)
      for (let i = 0; i <= w; i++) {
        const u = i / w,
          v = j / h
        this.pos.push(...point(u, v))
        this.info.push(part, u, v)
        if (i === w || j === h) continue
        const a = base + (w + 1) * j + i,
          b = a + w + 1
        this.tri.push(a, a + 1, b, a + 1, b + 1, b)
      }
  }
  oval(part, cx, cy, cz, rx, ry, rz, w = 12, h = 8) {
    this.patch(part, w, h, (u, v) => {
      const a = u * tau,
        b = (v - 0.5) * Math.PI
      return [
        cx + rx * Math.sin(a) * Math.cos(b),
        cy + ry * Math.sin(b),
        cz + rz * Math.cos(a) * Math.cos(b),
      ]
    })
  }
  geometry() {
    const geo = new T.BufferGeometry()
    geo.setIndex(this.tri)
    geo.setAttribute('position', new T.Float32BufferAttribute(this.pos, 3))
    geo.setAttribute('info', new T.Float32BufferAttribute(this.info, 3))
    geo.computeVertexNormals()
    return geo
  }
}

// Catmull-Rom interpolation of a sequence of transverse sections. Keep the
// irregular sample spacing so the mouth, tail and leading edges stay sharp.
function profile(rows) {
  return (u) => {
    const f = u * (rows.length - 1)
    const i = Math.min(Math.floor(f), rows.length - 2)
    const a = rows[Math.max(i - 1, 0)],
      b = rows[i],
      c = rows[i + 1],
      d = rows[Math.min(rows.length - 1, i + 2)]
    const t = f - i
    return b.map(
      (val, k) =>
        val +
        0.5 *
          t *
          (c[k] - a[k] + t * (2 * a[k] - 5 * val + 4 * c[k] - d[k] + t * (3 * (val - c[k]) + d[k] - a[k]))),
    )
  }
}

function humpback(g) {
  // Nose, arched rostrum, expansive ventral pouch, stock and caudal peduncle.
  const body = profile([
    [-1, 0.098, 0.006, 0.02],
    [-0.985, 0.095, 0.032, 0.066],
    [-0.947, 0.087, 0.058, 0.099],
    [-0.846, 0.066, 0.104, 0.136],
    [-0.694, 0.041, 0.148, 0.165],
    [-0.555, 0.024, 0.185, 0.187],
    [-0.413, 0.011, 0.205, 0.204],
    [-0.223, 0.001, 0.207, 0.198],
    [-0.031, -0.018, 0.183, 0.16],
    [0.215, -0.04, 0.136, 0.112],
    [0.406, -0.054, 0.097, 0.072],
    [0.582, -0.058, 0.061, 0.041],
    [0.749, -0.051, 0.042, 0.026],
    [0.825, -0.046, 0.03, 0.046],
    [0.882, -0.041, 0.014, 0.078],
    [0.916, -0.039, 0.002, 0.095],
  ])
  function hull(u, v) {
    const [x, y, h, r] = body(u),
      a = v * tau
    const belly = Math.max(0, -Math.sin(a))
    const ribs = 1 - 0.009 * belly * Math.cos(a * 42)
    return [x, y + h * Math.sin(a) * ribs, r * Math.cos(a) * ribs]
  }
  g.patch(0, 94, 96, hull)
  const rand = random(991)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 27; i++) {
      const u = 0.042 + 0.232 * rand(),
        v = 0.03 + rand() * 0.16
      const [x, y, z] = hull(u, v)
      const r = 0.004 + rand() * 0.006
      g.oval(5, x, y, z * s, r * 1.25, r, r, 6, 4)
    }
    const ex = -0.493,
      ey = 0.047,
      ez = s * 0.196
    g.oval(6, ex, ey, ez, 0.038, 0.026, 0.014, 16, 10)
    g.oval(7, ex, ey, ez + s * 0.007, 0.016, 0.014, 0.011)
    g.oval(5, ex - 0.003, ey + 0.003, ez + s * 0.018, 0.006, 0.006, 0.005)
    // Tapered, scalloped pectorals. The long leading edge of a humpback
    // flipper carries a visible sequence of small bumps.
    const fin = profile([
      [-0.418, 0.003, 0.121, 0.083, 0.045],
      [-0.354, -0.046, 0.21, 0.091, 0.032],
      [-0.32, -0.099, 0.296, 0.071, 0.024],
      [-0.254, -0.156, 0.375, 0.067, 0.018],
      [-0.146, -0.226, 0.466, 0.051, 0.014],
      [-0.026, -0.289, 0.56, 0.035, 0.01],
      [0.05, -0.319, 0.619, 0.017, 0.007],
      [0.097, -0.331, 0.642, 0.003, 0.002],
    ])
    g.patch(1, 63, 14, (u, v) => {
      const [x, y, z, w, h] = fin(u),
        a = v * tau
      const scallop = 0.007 * Math.pow(Math.max(0, Math.sin(u * 59.4)), 3) * (1 - u * 0.57)
      return [
        x + (w + scallop) * Math.cos(a),
        y + h * Math.sin(a) + w * 0.27 * Math.cos(a),
        s * (z + h * 0.89 * Math.sin(a)),
      ]
    })
    // Notch and swept flukes with a separately controlled angle of attack.
    g.patch(2, 34, 14, (u, v) => {
      const a = v * tau
      const front = 0.721 + 0.277 * u ** 1.67
      const back =
        0.916 + 0.089 * u + 0.034 * Math.sin(u * Math.PI) - 0.012 * Math.sin(u * 14) ** 2 * (1 - u)
      const x = front + (back - front) * (0.5 + 0.5 * Math.cos(a))
      return [
        x,
        -0.049 + 0.026 * Math.sin(a) * (1 - u ** 1.7) + 0.106 * u ** 3 + 0.09 * (x - 0.77),
        s * 0.324 * u,
      ]
    })
  }
  g.patch(3, 28, 8, (u, v) => {
    const a = v * tau
    return [
      0.293 + 0.174 * u,
      0.076 - 0.035 * u + (0.055 + 0.055 * Math.cos(a)) * Math.pow(Math.sin(Math.PI * u), 1.6) * u,
      0.014 * Math.sin(a),
    ]
  })
}

// A longfin koi. The outer rays of each fin extend into separate streamers.
function koi(g) {
  const body = profile([
    [-0.976, 0.021, 0.022, 0.038],
    [-0.926, 0.039, 0.096, 0.088],
    [-0.802, 0.047, 0.165, 0.138],
    [-0.677, 0.029, 0.211, 0.167],
    [-0.487, 0.023, 0.24, 0.18],
    [-0.25, 0.006, 0.219, 0.164],
    [-0.022, -0.022, 0.17, 0.117],
    [0.232, -0.026, 0.108, 0.068],
    [0.41, -0.021, 0.067, 0.039],
    [0.54, -0.007, 0.043, 0.023],
  ])
  g.patch(0, 66, 52, (u, v) => {
    const [x, y, h, r] = body(u),
      a = v * tau
    return [x, y + h * Math.sin(a), r * Math.cos(a)]
  })
  for (const s of [-1, 1]) {
    g.oval(6, -0.811, 0.071, s * 0.127, 0.046, 0.046, 0.026)
    g.oval(7, -0.819, 0.071, s * 0.149, 0.029, 0.031, 0.011)
    g.oval(5, -0.83, 0.082, s * 0.159, 0.007, 0.007, 0.009)
    g.patch(4, 26, 6, (u, v) => [
      -0.92 - 0.136 * Math.sin(u * 3.1),
      -0.031 - 0.22 * u + 0.004 * Math.cos(tau * v),
      s * (0.057 + 0.156 * u) + 0.004 * Math.sin(tau * v),
    ])
    for (const k of [0, 1]) {
      g.patch(1, 38, 19, (u, v) => {
        const x = k ? 0.012 : -0.572
        const reach = k ? 0.71 : 1
        const r = u * (1 - 0.39 * v + 0.029 * Math.cos(v * 37)) * reach
        return [
          x + 0.454 * r + 0.07 * v,
          -0.056 - 0.421 * r * (1 - v * 0.59) + 0.027 * v,
          s * ((k ? 0.086 : 0.146) + 0.31 * Math.sin(r * 2) + 0.118 * r * v),
        ]
      })
    }
    g.patch(2, 46, 26, (u, v) => {
      const reach = 1 - 0.48 * v + 0.027 * Math.sin(v * 41)
      return [
        0.382 + 0.697 * u * reach + 0.032 * Math.sin(u * 6 + v * 3),
        s * (0.037 * (1 - v) + u * (0.594 - 0.636 * v) + 0.048 * Math.sin(u * 5) * v),
        0.017 * v + 0.06 * Math.sin(u * 6.79 + v * 1.3) * u,
      ]
    })
  }
  g.patch(3, 34, 14, (u, v) => [
    -0.501 + 0.774 * u + 0.208 * v,
    0.245 - 0.154 * u * u + v * (0.254 - 0.235 * u) * Math.pow(Math.sin(Math.PI * u), 0.38),
    0.052 * Math.sin(5.1 * u) * v,
  ])
}

// Curved porcelain with pointed ears, a raised muzzle and recessed eye
// sockets. The old illustration is the painted decoration on the shell.
function kitsune(g) {
  g.patch(0, 83, 60, (u, v) => {
    const y = 2 * v - 1,
      x = u * 2 - 1
    const center = Math.exp(-2 * y * y - 2.7 * x * x)
    const nose = Math.exp(-29 * x * x - 5.8 * (y + 0.45) ** 2)
    const hollow = Math.exp(-37 * (Math.abs(x) - 0.27) ** 2 - 52 * (y + 0.108) ** 2)
    const ears = Math.exp(-19 * (Math.abs(x) - 0.54) ** 2 - 30 * (y - 0.5) ** 2)
    return [x, y, center * 0.52 + nose * 0.392 - hollow * 0.138 + ears * 0.14 - 0.133 * x * x]
  })
  for (const s of [-1, 1]) {
    g.oval(1, s * 0.695, -0.16, 0.116, 0.067, 0.067, 0.067, 20, 14)
    g.oval(1, s * 0.696, -0.314, 0.116, 0.036, 0.034, 0.036)
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * tau
      g.patch(2, 16, 5, (u, v) => {
        const r = (0.014 + 0.019 * u) * Math.cos(a) + 0.0023 * Math.cos(v * tau)
        return [
          s * (0.697 + r),
          -0.206 - 0.451 * u,
          0.113 + 0.015 * Math.sin(a) + 0.0023 * Math.sin(v * tau),
        ]
      })
    }
  }
}

const vertex = /* glsl */ `
  uniform float t;
  attribute vec3 info;
  centroid varying vec3 local,n,toEye,id;
  mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
  void main(){
    vec3 p=position;
    vec3 N=normal;
    id=info;
    local=p;
    #ifdef WHALE
    float cycle=t*1.53-2.14;
    float wave=cycle-3.1*p.x;
    float influence=smoothstep(-.46,1.05,p.x);
    float waveHeight=.221*influence*influence;
    p.y+=waveHeight*sin(wave);
    p.z+=.054*influence*sin(.72*wave);
    N.xy=rotate(-waveHeight*3.1*cos(wave))*N.xy;
    if(info.x==1.){
      // Each flipper rotates around its shoulder, never about the origin.
      float angle=sign(p.z)*(.41+.41*sin(cycle*.61+sign(p.z)*.36+.97));
      vec2 hinge=vec2(-.015,.145*sign(p.z));
      p.yz=rotate(angle)*(p.yz-hinge)+hinge;
      N.yz=rotate(angle)*N.yz;
    }
    if(info.x==2.){
      float a=.34*sin(cycle-1.6);
      p.y+=a*(p.x-.841)*info.y;
      N.xy=rotate(a*info.y)*N.xy;
    }
    #endif
    #ifdef KOI
    float wave=t*2.7-5.4*p.x;
    float strength=smoothstep(-.71,1.3,p.x);
    float bend=.245*strength*sin(wave);
    p.z+=bend;
    N.xz=rotate(-1.32*strength*cos(wave))*N.xz;
    float curve=1.1+.23*sin(t*.812);
    float a=curve*(p.x+.12);
    float radial=1./curve+p.y;
    p.xy=vec2(sin(a)*radial-.08,cos(a)*radial-1./curve+.242);
    N.xy=rotate(-a)*N.xy;
    if(info.x==1.){
      p.z+=sign(p.z)*.096*sin(3.41*t+info.y*4.)*info.y;
      p.y+=.084*sin(2.71*t+info.z)*info.y;
    }
    if(info.x==2.)p.z+=.14*sin(wave+info.z*2.)*info.y;
    #endif
    #ifdef FOX
    if(info.x==2.){
      p.x+=.107*sin(t*2.7+info.y*1.41)*info.y;
      p.z+=.045*sin(t*3.6+info.y*1.14)*info.y;
    }
    #endif
    n=mat3(modelMatrix)*N;
    vec4 view=modelViewMatrix*vec4(p,1.);
    toEye=-view.xyz*mat3(viewMatrix);
    gl_Position=projectionMatrix*view;
  }`

const glints = /* glsl */ `
  vec3 unit(vec3 v){return v*inversesqrt(max(dot(v,v),1.e-12));}
  float hash(vec2 p){
    vec3 a=fract(vec3(p.xyx)*vec3(.1031,.11369,.13787));
    a+=dot(a,a.yzx+19.19);
    return fract((a.x+a.y)*a.z);
  }
  float points(vec2 uv,float density){
    vec2 grid=uv*density;
    float seed=hash(floor(grid));
    vec2 q=fract(grid)-.5;
    float spot=exp(-19.*dot(q,q));
    return step(.946,seed)*spot*(.6+.4*sin(seed*719.+t*3.));
  }
`
const whale = /* glsl */ `
  uniform float t,opacity;
  centroid varying vec3 local,n,toEye,id;
  ${glints}
  void main(){
    vec3 N=unit(n),eye=unit(toEye);
    float y=local.y,x=local.x;
    float side=abs(local.z);
    float rim=pow(clamp(1.-abs(dot(N,eye)),0.,1.),2.);
    float lit=pow(abs(dot(N,normalize(vec3(-.25,.84,.38)))),3.);
    vec3 blue=vec3(.023,.66,1.33);
    vec3 fire=vec3(.29,1.58,2.1);
    float flare=0.;
    float detail=0.;
    float fill=.09+.11*lit;
    int part=int(id.x+.5);
    if(part==0){
      float seam=.008+.101*pow(max(0.,(-x-.489)*1.95),1.7);
      float slit=abs(y-seam);
      float jaw=1.-smoothstep(-.561,-.443,x);
      float a=atan(seam-y,side+.018);
      float throat=smoothstep(.03,.086,seam-y)*(1.-smoothstep(-.39,.14,x));
      float rib=pow(.5+.5*cos(a*49.+.74*x+sin(x*4.3)*.65),4.);
      detail+=rib*throat*1.59;
      fill+=throat*.032;
      detail+=jaw*exp(-abs(slit-.012)*254.)*1.65;
      fill*=1.-jaw*exp(-slit*310.);
      detail+=.087*pow(max(0.,cos(id.z*370.+sin(id.y*12.))),5.);
      // A faint wavy lateral field, like caustics reflecting beneath ice.
      float caustic=cos(137.*local.z+8.*sin(x*8.3+t*.83)+5.*local.y);
      detail+=.14*pow(max(0.,caustic),5.);
    }
    if(part==1||part==2){
      detail+=.4*pow(max(0.,cos(id.z*84.)),7.)+.64*exp(-abs(sin(id.z*6.28))*8.);
      fill+=.173;
    }
    if(part==5)flare=1.64;
    if(part==6||part==7){
      fill=.006;
      rim*=.03;
      if(part==6)detail=2.15*pow(abs(N.y),4.);
      if(part==7)detail=.016;
    }
    float grain=hash(floor((local.xy+local.z*.772)*411.));
    float sweep=exp(-32.*abs(fract(t*.179)-.5-x*.5));
    float led=.82+.18*cos(local.y*941.+t*2.);
    float dots=points(local.xy+local.z*.249,155.)*2.1;
    dots+=points(local.xy+local.z*.44,81.)*3.1;
    if(part>=6)dots=0.;
    vec3 color=blue*(fill+detail)*(.42+grain*.53)*led+fire*(flare+dots);
    color+=fire*rim*(1.13+grain*.46);
    color+=vec3(.085,.04,.48)*smoothstep(.06,.83,x)*(.4+lit+rim);
    color*=1.08+.73*sweep;
    float alpha=opacity*clamp(.65+.58*rim+.17*detail,.0,.93);
    gl_FragColor=vec4(color,alpha);
  }`

const ornament = /* glsl */ `
  uniform float t,opacity;
  uniform sampler2D motif;
  centroid varying vec3 local,n,toEye,id;
  ${glints}
  void main(){
    vec3 N=unit(n),eye=unit(toEye);
    float rim=pow(clamp(1.-abs(dot(N,eye)),0.,1.),1.84);
    int part=int(id.x+.5);
    float pulse=sin(t*3.+local.y*5.);
    float a=1.;
    vec3 color=vec3(0.);
    #ifdef KOI
    vec3 tangerine=vec3(1.35,.131,.011),amber=vec3(2.26,.86,.066);
    vec3 gold=vec3(3.1,1.96,.29);
    float x=local.x;
    float y=local.y;
    float glow=abs(dot(N,normalize(vec3(-.84,.61,.38))));
    if(part==0){
      float scales=smoothstep(-.735,-.553,x);
      vec2 uv=vec2(23.*x,32.*id.z);
      uv.x+=.5*mod(floor(uv.y),2.);
      vec2 offset=fract(uv)-.5;
      float ring=length(vec2(offset.x+.284,offset.y));
      float scale=1.-smoothstep(.033,.122,abs(ring-.538));
      float mottled=sin(x*15.+y*4.76)+sin(x*6.-y*19.)*.7+sin(local.z*20.);
      vec3 patchColor=mix(tangerine,vec3(1.52,1.12,.64),smoothstep(.413,.71,mottled));
      color=patchColor*(.41+glow*.52)+scale*scales*amber*.64+gold*rim;
      color+=gold*points(local.xy+local.z,71.)*.67;
      if(x<-.923)color*=.2+.8*smoothstep(.002,.013,abs(y-.019));
    }else if(part==6)color=amber;
    else if(part==7)color=vec3(.014,.007,.004);
    else if(part>=4)color=gold;
    else{
      // A subpixel fin may cover one MSAA sample but miss the pixel centre.
      // Bound the edge distance before exponentiation, even at grazing angles.
      vec2 fin=clamp(id.yz,0.,1.);
      float line=pow(max(0.,cos(fin.y*86.+fin.x*.92)),5.);
      color=mix(tangerine,amber,fin.x)*(.24+.62*glow+line*1.6)+gold*rim;
      float edge=min(min(fin.y,1.-fin.y),1.-fin.x);
      color+=gold*.63*exp(-48.*edge);
      a=.46+line*.33;
    }
    #else
    if(part==0){
      vec2 uv=id.yz*.5;
      vec3 ink=texture2D(motif,clamp(uv,.001,.499)).rgb;
      float hot=max(ink.r,max(ink.b,ink.g));
      if(hot<.088)discard;
      vec3 linear=ink*ink;
      color=linear/(1.14-linear)*.86+vec3(1.,.092,.036)*rim*.65;
      a=smoothstep(.089,.236,hot);
      float eyes=exp(-92.*abs(id.z-.477-.44*abs(id.y-.5)+.055))*step(.053,abs(id.y-.5))*step(abs(id.y-.5),.251);
      color+=eyes*vec3(3.21,.45,.06)*smoothstep(.2,.8,sin(t*1.83));
    }else if(part==1)color=vec3(1.47,.24,.036)*(.51+rim*3.);
    else color=vec3(1.91,.083,.012)*(.41+rim+id.y*.31);
    #endif
    color*=.98+.083*pulse+.088*sin(local.y*542.+t*7.);
    gl_FragColor=vec4(color,opacity*.914*a);
  }`

function wake(id, clock, opacity) {
  const count = id === 1 ? 2300 : 1280
  const p = []
  const rand = random(721 + id)
  for (let i = 0; i < count; i++) p.push(rand(), rand(), rand())
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  const material = new T.ShaderMaterial({
    uniforms: {
      t: clock,
      opacity,
      scale: { value: 1 },
      tint: {
        value:
          id === 1
            ? new T.Vector3(0.08, 0.98, 1.68)
            : id === 2
              ? new T.Vector3(1.48, 0.088, 0.134)
              : new T.Vector3(1.48, 0.648, 0.058),
      },
    },
    defines: id === 1 ? {} : { ORBIT: 1 },
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
    vertexShader: /* glsl */ `
      varying float glow;
      uniform float t,scale,opacity;
      void main(){
        float q=position.x;
        float age=fract(position.z+t*(.15+.116*q));
        float a=position.y*6.283+age*2.08;
        float x=-.94+2.01*q+.51*age;
        float radius=.035+.17*sin(q*3.14)+age*(.048+.34*q);
        float y=.051-.128*q+cos(a)*radius+.237*age*age;
        vec3 p=vec3(x,y,sin(a)*radius);
        #ifdef ORBIT
        a=position.y*6.283+t*.68;
        p=vec3(cos(a),0.,sin(a))*(.48+.38*q);
        p.y=age*1.94-.94;
        #endif
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(scale*(.86+.84*position.z)/max(1.,-mv.z),1.13,5.);
        glow=opacity*pow(max(.0,sin(age*3.14159)),.84)*(.075+.85*position.x*position.x)*(.32+.68*position.y);
      }`,
    fragmentShader: /* glsl */ `
      varying float glow;
      uniform vec3 tint;
      void main(){
        vec2 xy=gl_PointCoord*2.-1.;
        float q=max(0.,1.-dot(xy,xy));
        gl_FragColor=vec4(tint*(.27+4.*q*q),glow*q);
      }`,
  })
  const dust = new T.Points(geo, material)
  dust.frustumCulled = false
  dust.renderOrder = 4
  return dust
}

const prototypes = new Map()
export function spirit(id, atlas) {
  const t = { value: 0 },
    opacity = { value: 1 }
  if (!prototypes.has(id)) {
    const g = new Sculpt()
    ;[null, humpback, kitsune, koi][id](g)
    prototypes.set(id, g.geometry())
  }
  const material = new T.ShaderMaterial({
    uniforms: { t, opacity, motif: { value: atlas ?? null } },
    defines: id === 1 ? { WHALE: 1 } : id === 2 ? { FOX: 1 } : { KOI: 1 },
    vertexShader: vertex,
    fragmentShader: id === 1 ? whale : ornament,
    side: T.DoubleSide,
    transparent: true,
    forceSinglePass: true,
  })
  const model = new T.Mesh(prototypes.get(id), material)
  const motes = wake(id, t, opacity)
  model.add(motes)
  model.renderOrder = 3
  model.tick = (time, fade = 1, size = 12) => {
    t.value = time
    opacity.value = fade
    motes.material.uniforms.scale.value = size
    if (id === 2)
      model.rotation.set(
        -0.085 + 0.15 * Math.sin(0.82 * time),
        0.51 * Math.sin(time * 0.963),
        0.13 * Math.cos(time * 0.91),
        'YXZ',
      )
    if (id === 3)
      model.rotation.set(
        0.28 * Math.sin(time),
        0.54 * Math.sin(0.77 * time),
        -0.54 + 0.35 * Math.sin(time * 0.88),
        'ZXY',
      )
    if (id === 1)
      model.rotation.set(
        -0.44 - 0.19 * Math.cos(time * 0.76),
        0.28 + 0.32 * Math.sin(time * 0.49),
        -0.15 + 0.145 * Math.sin(time * 0.82),
        'ZXY',
      )
  }
  return model
}
