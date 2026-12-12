import * as T from 'three'
import { sunlight } from './sun.js'
import { brdf, radiometry } from './optics.js'

// Each vertex carries a quantised position, a split normal, the material
// number and a short-range hemisphere visibility baked in tools/kestrel.py.
const meshes = new Map()
async function unpack(name) {
  const response = await fetch('./assets/' + name + '.bin')
  if (!response.ok) throw new Error('Could not load ' + name)
  let buffer = await response.arrayBuffer()
  if (new Uint8Array(buffer)[0] === 31) {
    if (typeof DecompressionStream === 'function') {
      const stream = new Blob([buffer]).stream().pipeThrough(new DecompressionStream('gzip'))
      buffer = await new Response(stream).arrayBuffer()
    } else {
      // Some WebGL 2 phones predate Compression Streams. Fetch the decoder
      // only there, so other devices can use the native streaming path.
      const { gunzipSync } = await import('three/addons/libs/fflate.module.js')
      buffer = gunzipSync(new Uint8Array(buffer)).buffer
    }
  }
  const header = new DataView(buffer)
  if (header.getUint32(0) !== 0x4b535431) throw new Error('Invalid Kestrel geometry')
  const count = header.getUint32(4, true)
  const indices = header.getUint32(8, true)
  const pos = new Float32Array(count * 3),
    normal = new Int8Array(count * 3)
  const parts = new Uint8Array(count),
    ao = new Uint8Array(count)
  for (let i = 0; i < count; i++) {
    const off = 12 + i * 12
    for (let j = 0; j < 3; j++) {
      pos[i * 3 + j] = header.getInt16(off + j * 2, true) / 8000
      normal[i * 3 + j] = header.getInt8(off + 6 + j)
    }
    parts[i] = header.getUint8(off + 9)
    ao[i] = header.getUint8(off + 10)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.BufferAttribute(pos, 3))
  geo.setAttribute('normal', new T.BufferAttribute(normal, 3, true))
  geo.setAttribute('finish', new T.BufferAttribute(parts, 1))
  geo.setAttribute('visibility', new T.BufferAttribute(ao, 1, true))
  const Index = count < 65536 ? Uint16Array : Uint32Array
  const triangles = new Index(buffer, 12 + 12 * count, indices)
  if (name === 'kestrel') {
    // Keep the glass in a separate draw after the interior and opaque shell.
    // Attribute buffers are shared, only the indices need splitting.
    const solid = [],
      glass = []
    for (const i of triangles) (parts[i] === 4 ? glass : solid).push(i)
    const canopy = new T.BufferGeometry()
    for (const [key, value] of Object.entries(geo.attributes)) canopy.setAttribute(key, value)
    canopy.setIndex(glass)
    geo.setIndex(solid)
    geo.userData.canopy = canopy
  } else geo.setIndex(new T.BufferAttribute(triangles, 1))
  return geo
}
export function geometry(name) {
  if (!meshes.has(name)) {
    const task = unpack(name)
    task.catch(() => meshes.delete(name))
    meshes.set(name, task)
  }
  return meshes.get(name)
}

function stencil() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 384
  const p = c.getContext('2d')
  p.fillStyle = 'black'
  p.fillRect(0, 0, c.width, c.height)
  p.fillStyle = 'white'
  p.textAlign = 'center'
  p.textBaseline = 'middle'
  p.font = 'bold 106px Orbitron, sans-serif'
  p.fillText('KSTRL', 256, 72, 416)
  p.transform(1, 0, -0.28, 1, 71, 0)
  p.font = '900 225px Orbitron, sans-serif'
  p.fillText('09', 256, 270, 480)
  const atlas = new T.CanvasTexture(c)
  atlas.anisotropy = 4
  return atlas
}

const assembly = /* glsl */ `
  attribute float finish,visibility;
  varying vec3 vLocal,vPos,vNormal;
  varying float slot,ao;
  uniform float time,spin;
  void main(){
    vec3 p=position;
    vec3 n=normal;
    #ifdef HERO
    // The intake vanes turn independently of the polished outer collars.
    if(finish==19.){
      float a=sign(p.x)*mod(spin,6.283185);
      vec2 hub=vec2(sign(p.x)*1.746,.04);
      mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
      p.xy=rot*(p.xy-hub)+hub;
      n.xy=rot*n.xy;
    }else if(finish==22.){
      float a=sign(p.x*p.z)*mod(spin*1.41,6.283185);
      vec2 hub=vec2(sign(p.x)*1.173,p.z>0.?1.713:-2.217);
      mat2 rot=mat2(cos(a),sin(a),-sin(a),cos(a));
      p.xz=rot*(p.xz-hub)+hub;
      n.xz=rot*n.xz;
    }
    #endif
    vLocal=p;
    vPos=(modelMatrix*vec4(p,1.)).xyz;
    vNormal=mat3(modelMatrix)*n;
    slot=finish;
    ao=visibility;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
  }`

// Pre-exposed linear scene lighting. All paints and lenses share the same
// metallic-roughness model, with a second, smoother lobe for clear lacquer.
const surfaces =
  radiometry +
  brdf +
  /* glsl */ `
  #ifdef HERO
  ${sunlight}
  uniform vec3 flux[8];
  uniform vec4 sources[8];
  uniform float night;
  #endif
  varying vec3 vLocal,vPos,vNormal;
  varying float slot,ao;
  uniform sampler2D districtMap,decals;
  uniform samplerCube probe;
  uniform float time,evening,wet,fog,storm,probeLod,mileage,thrust;
  uniform vec3 paint;
  float grain(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  vec3 scenery(vec3 d,float r) {
    // Reflections outside the live capture volume come from the corresponding
    // district panorama. Clamp the poles to suppress seams in polished glass.
    float u=atan(d.x,-d.z)*(.5/PI);
    vec2 uv=vec2(.5+.47*sin(u*6.283+sin(mileage*.012)*.51),.52+.47*d.y);
    vec3 img=textureLod(districtMap,uv,r*6.+.42).rgb;
    vec3 src=radiance(img)*(.61+1.5*img);
    #ifdef HERO
    if(probeLod>0.){
      vec3 live=textureLod(probe,d,r*probeLod).rgb;
      src=live*1.14+.15*src;
    }
    #endif
    return src;
  }
  vec3 keyLight(vec3 n,vec3 v,vec3 l,vec3 f0,vec3 albedo,float rough,float coat){
    vec3 spec=highlight(n,v,l,f0,max(.16,rough));
    if(coat>0.) spec+=highlight(n,v,l,vec3(.042),.17)*coat;
    return spec+albedo*max(dot(l,n),0.)/PI;
  }
  void main(){
    vec3 p=vLocal;
    vec3 n=vNormal*inversesqrt(max(.00001,dot(vNormal,vNormal)));
    vec3 v=normalize(cameraPosition-vPos);
    int id=int(floor(slot+.5));
    float vis=ao;
    vec3 base=vec3(.026,.034,.048);
    float metal=.75,rough=.32,coat=0.;
    vec3 emission=vec3(0.);
    if(id==0){base=paint;metal=.78;rough=.235;coat=.84;}
    if(id==1){base=vec3(.036,.041,.054);rough=.25;coat=.61;}
    if(id==2){base=vec3(.009,.011,.014);metal=.01;rough=.65;}
    if(id==3){base=vec3(.62,.67,.73);metal=1.;rough=.15;}
    if(id==4){
      base=vec3(.003,.008,.014);
      metal=.028;rough=.078;coat=.63;
    }
    if(id==5){base=vec3(.96,.155,.018);metal=.42;rough=.28;coat=.84;}
    if(id==6){
      float node=.86+.14*cos(p.x*436.);
      emission=vec3(13.5,.008,.017)*node;
      emission+=vec3(3.,.43,.28)*smoothstep(0.,.01,.012-abs(p.y-.323));
    }
    if(id==7){
      vec2 uv=p.xy-vec2(sign(p.x)*1.746,.04);
      float pulse=.9+.1*sin(time*6.+atan(uv.y,uv.x)*3.);
      emission=vec3(.009,1.94,6.82)*pulse*(.75+thrust*.25);
    }
    if(id==8) emission=vec3(7.,11.,16.)*(p.z<0.?1.:.22);
    if(id==9){base=vec3(.12,.002,.003);metal=.075;rough=.12;coat=1.;emission=vec3(.56,.001,.005);}
    if(id==11){
      vec2 grid=vec2(abs(p.x)>1.79?p.z:p.x,p.y)*vec2(34.,39.);
      grid.x+=mod(floor(grid.y),2.)*.5;
      float cell=length(fract(grid)-.5);
      base=vec3(.012,.017,.024)*(.17+smoothstep(.26,.46,cell));
      rough=.52;vis*=.59;
      emission=vec3(.022,.032,.046)*smoothstep(.31,.43,cell);
    }
    if(id==12){base=vec3(.132,.157,.18);rough=.315;metal=.94;}
    if(id==13) emission=vec3(5.,.66,.018);
    if(id==14){base=vec3(.61,.2,.04);metal=.94;rough=.21;}
    if(id==15) emission=vec3(.012,.31,1.52);
    if(id==19||id==22){base=vec3(.055,.107,.166);metal=.91;rough=.21;}
    if(id==20){base=vec3(.063,.043,.039);metal=.053;rough=.62;}
    if(id==21)emission=vec3(.05,1.23,1.69);
    #ifdef HERO
    if(id==16){
      vec2 uv=vec2(p.x/.677,(p.y-.034)/.174)+.5;
      float text=texture2D(decals,vec2(uv.x,.6667+uv.y*.3333)).r;
      base=vec3(.012,.015,.022)+text*.63;
      metal=.25; rough=.44; emission=vec3(.62,.76,.98)*text;
    }
    if(id==17){
      vec2 uv=vec2((p.x-sign(p.x)*1.746)/.316,-(p.z-1.782)/.174)+.5;
      base+=.61*texture2D(decals,uv*vec2(1.,.666)).r;
      metal=.28;rough=.39;
    }
    // The thin paint breaks at the service covers catch passing light.
    if(id==0){
      vec2 f=abs(p.xz);
      float slit=min(abs(p.z-1.11-.28*p.y),abs(p.z-2.67-.18*p.y));
      float sidePanel=smoothstep(1.43,1.47,f.x)*(1.-smoothstep(.003,.011,slit));
      float nose=step(p.z,-2.16)*(1.-smoothstep(.003,.012,abs(f.x-.89+.09*(f.y-2.11))));
      float stripe=step(p.z,-2.45)*step(f.x,.076)*step(.118,p.y)*smoothstep(.016,.03,abs(f.y-3.056))*step(2.943,f.y);
      base*=1.-.91*max(nose,sidePanel);
      base=mix(base,vec3(.033,.035,.043),stripe*.89);
    }
    // A clear, roughness-varying coat with individual rain beads. Preserve
    // geometric normals when the finish would project to subpixel size.
    vec2 st=p.xz+vec2(.52,1.21)*p.y;
    float foot=max(length(dFdx(st)),length(dFdy(st)));
    float close=1.-smoothstep(.008,.045,foot);
    float fleck=grain(floor(st*562.))-.5;
    float satin=grain(floor(st*vec2(212.,8.)))-.5;
    rough+=close*(.052*fleck+.041*satin);
    if(coat>0.){
      vec2 q=st*44.;
      float seed=grain(floor(q));
      vec2 drop=fract(q)-.5+.34*vec2(seed-.5,fract(seed*87.)-.5);
      float field=(1.-smoothstep(.012,.092,dot(drop,drop)))*step(.71,seed);
      n=normalize(n+close*(vec3(fleck,satin,fleck)*.009+
        wet*field*vec3(drop.x,0.,drop.y)*2.1));
      rough*=1.-.19*wet;
    }
    #endif
    float nv=clamp(dot(n,v),.001,1.);
    vec3 r=reflect(-v,n);
    vec3 f0=mix(vec3(.045),base,metal);
    vec3 diff=base*(1.-metal);
    vec3 env=scenery(r,rough);
    vec3 light=mix(vec3(.13,.16,.29),vec3(.61,.73,.96),.5+.5*n.y);
    vec3 spec=env*envBRDF(f0,rough,nv);
    if(coat>0.){
      vec3 coatF=envBRDF(vec3(.043),.092,nv)*coat;
      spec=spec*(1.-coatF)+coatF*scenery(r,.092);
    }
    vec3 direct=vec3(0.);
    vec3 key=normalize(vec3(-.44,.82,-.51));
    direct+=keyLight(n,v,key,f0,diff,rough,coat)*mix(vec3(2.1,2.52,3.8),vec3(5.,2.2,.64),evening);
    #ifdef HERO
    float lit=sunVisibility(vPos,n);
    float warmth=mix(.28,1.,evening)*(1.-night);
    direct*=mix(1.-warmth*.65,1.,lit);
    light*=mix(.85,1.,lit);
    direct+=keyLight(n,v,sunDirection,f0,diff,rough,coat)*vec3(3.92,1.35,.67)*lit*warmth;
    float moving=sin(mileage*.047);
    vec3 left=normalize(vec3(-1.,.23,.32+.33*moving));
    vec3 right=normalize(vec3(1.,.19,.25-.37*moving));
    direct+=keyLight(n,v,left,f0,diff,rough,coat)*vec3(3.1,.048,.29);
    direct+=keyLight(n,v,right,f0,diff,rough,coat)*vec3(.06,1.6,3.15);
    // Resolve the nearest billboard lights even when they are smaller than
    // the footprint of a filtered cubemap sample. As a panel approaches it
    // covers a larger solid angle and its reflection gets broader.
    if(probeLod>0.){
      for(int i=0;i<8;i++){
        vec3 delta=sources[i].xyz-vPos;
        float radius=sources[i].w;
        float d2=dot(delta,delta)+.01;
        float coverage=radius*radius/(radius*radius+d2);
        vec3 direction=delta*inversesqrt(d2);
        float beam=max(0.,dot(r,direction));
        float blur=coverage+rough*rough*.81;
        float reflection=pow(beam,2./max(.012,blur))*coverage/blur;
        vec3 received=flux[i]*flux[i]*max(0.,dot(n,direction));
        direct+=received*(diff*coverage*2.35+reflection*(f0+.048*coat)*1.12);
      }
    }
    // Tall strips of light from the passing towers reflect across curved panels.
    float fres=.15+.85*pow(1.-nv,3.);
    vec3 lines=vec3(.015,.66,1.6)*smoothstep(.74,.98,r.x);
    lines+=vec3(1.43,.023,.255)*smoothstep(.74,.98,-r.x);
    lines*=.32+1.55*exp(-abs(r.z-moving*.21)*14.);
    lines+=vec3(1.95,2.07,2.55)*exp(-abs(r.x+.31)*31.)*max(0.,r.y);
    spec+=lines*(fres+f0)*(.9-rough);
    // Bounce from the red lens and both ion collars. Work in body space so
    // the spill stays anchored during banking, braking and inspection.
    float glow=exp(-24.*abs(p.y-.323)-14.*abs(p.z-3.094))*step(abs(p.x),1.42);
    float rad=length(p.xy-vec2(sign(p.x)*1.746,.04));
    float plume=exp(-12.*abs(rad-.296)-7.*abs(p.z-3.085));
    direct+=glow*vec3(2.,.008,.021)+plume*vec3(.001,.072,.227);
    direct+=vec3(.068,.086,.117)*max(n.z,0.)*(.29+base);
    #endif
    vec3 result=(diff*light+direct)*vis+spec*vis*(.32+.68*vis);
    result+=emission+storm*vec3(.45,.65,1.)*(.22+base);
    float opacity=1.;
    #ifdef CANOPY
    opacity=.53+.42*pow(1.-nv,1.8);
    result=(result+vec3(.002,.008,.013))/opacity;
    #endif
    gl_FragColor=vec4(mix(result,vec3(.069,.129,.232),fog),opacity);
  }`

export function craft(geo, districtMap, style = 0, hero = false) {
  const atlas = hero ? stencil() : null
  const uniforms = {
    time: { value: 0 },
    evening: { value: 0 },
    wet: { value: 0 },
    fog: { value: 0 },
    storm: { value: 0 },
    spin: { value: 0 },
    thrust: { value: 1 },
    mileage: { value: 0 },
    probe: { value: null },
    probeLod: { value: 0 },
    districtMap: { value: districtMap },
    decals: { value: atlas },
    paint: {
      value: new T.Vector3(
        ...[
          [0.54, 0.59, 0.65],
          [0.42, 0.155, 0.04],
          [0.047, 0.082, 0.135],
        ][style],
      ),
    },
  }
  const material = new T.ShaderMaterial({
    uniforms,
    defines: hero ? { HERO: 1 } : {},
    vertexShader: assembly,
    fragmentShader: surfaces,
  })
  if (atlas) material.addEventListener('dispose', () => atlas.dispose())
  const hull = new T.Mesh(geo, material)
  if (hero) {
    const glass = new T.ShaderMaterial({
      uniforms,
      defines: { HERO: 1, CANOPY: 1 },
      vertexShader: assembly,
      fragmentShader: surfaces,
      transparent: true,
      depthWrite: true,
    })
    const canopy = new T.Mesh(geo.userData.canopy, glass)
    canopy.renderOrder = 1
    hull.add(canopy, exhaust(uniforms))
  }
  return hull
}

// Integrate a short volume directly in nozzle space. The bounding boxes
// restrict the ray march to the handful of pixels occupied by the jets.
function exhaust(uniforms) {
  const mat = new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float thrust;
      varying vec3 entry,eye;
      varying float span;
      void main(){
        float side=gl_InstanceID==0?-1.:1.;
        span=2.1+min(thrust,2.)*1.52;
        vec3 center=vec3(1.746*side,.04,3.126);
        entry=(position+vec3(0.,0.,.5))*vec3(1.22,1.22,span);
        eye=(cameraPosition-modelMatrix[3].xyz)*mat3(modelMatrix)-center;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(center+entry,1.);
      }`,
    fragmentShader: `
      uniform float thrust,spin;
      varying vec3 entry,eye;
      varying float span;
      void main(){
        vec3 ray=normalize(entry-eye);
        vec3 end=mix(vec3(-.61,-.61,0.),vec3(.61,.61,span),step(0.,ray));
        vec3 far=abs(end-entry)/max(abs(ray),vec3(.00001));
        float distanceInside=min(min(far.x,far.y),far.z);
        float stepSize=distanceInside/13.;
        vec3 energy=vec3(0.);
        for(int i=0;i<13;i++){
          vec3 q=entry+ray*((float(i)+.5)*stepSize);
          float z=q.z/span;
          float shift=q.z*6.92-spin*1.63;
          vec2 ripple=vec2(sin(shift*.66),cos(shift*.85))*z*.08;
          vec2 p=q.xy+ripple;
          float r=length(p);
          float angle=atan(p.y,p.x+.000001);
          float eddy=.5+.5*sin(angle*11.+q.z*3.+spin*.53);
          float diameter=.284-.19*z+.014*sin(shift*1.45)+.012*eddy;
          float shell=(r-diameter)/(.041+z*.156);
          float falloff=(1.-z)*(1.-z);
          float density=exp(-shell*shell)*(.41+eddy*eddy*.68)*falloff;
          float flame=exp(-r*r*14.-z*4.7)*(.68+.32*cos(shift));
          float edge=1.-smoothstep(.41,.598,r);
          vec3 band=mix(vec3(.006,.535,1.45),vec3(.051,.095,1.08),smoothstep(.0,.51,z));
          energy+=edge*(band*density+vec3(.008,.088,.39)*flame);
        }
        gl_FragColor=vec4(energy*stepSize*thrust,1.);
      }`,
  })
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), mat, 2)
  mesh.frustumCulled = false
  mesh.renderOrder = 5
  return mesh
}
