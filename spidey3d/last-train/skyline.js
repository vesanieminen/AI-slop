import * as T from 'three'
import {randomSeed,vec,clamp} from '../math.js'
import {group,box,bake,shape,metal,lamp,ball,rod} from './materials.js'

const {sin,cos,PI,floor}=Math

function windows(seed,brick){
  const n=1024,rand=randomSeed(seed)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const c=canvas.getContext('2d')
  c.fillStyle=brick?'#322737':'#243049'
  c.fillRect(0,0,n,n)
  const colors=['#ffc478','#7aaad6','#ffdeb1','#e6c594','#ffab60','#5dcfea','#b7cfff']
  for(let i=0;i<32;i++){
    const warm=colors[floor(rand(0,7))]
    const density=rand(.14,.66)
    for(let j=0;j<32;j++){
      const glow=rand()<density
      const x=j*32,y=i*32
      c.fillStyle='#0c1525'
      c.fillRect(x+1,y+1,31,31)
      c.fillStyle=glow?(rand()<.75?warm:colors[floor(rand(0,7))]):'#193149'
      const w=brick?18:28,h=brick?23:27
      c.globalAlpha=glow?rand(.19,.97):rand(.47,1)
      c.fillRect(x+16-w*.5,y+4,w,h)
      c.globalAlpha=1
      c.fillStyle='#071327aa'
      c.fillRect(x+15,y+4,2,h)
      c.fillRect(x+1,y+12,31,2)
      if(rand()<.7)c.fillRect(x+4,y+2,24,rand(1,16))
      if(rand()<.37)c.fillRect(x+rand(4,17),y+18,rand(4,11),10)
      if(glow&&rand()<.34){
        c.fillStyle='#fff7e6'
        c.fillRect(x+7,y+6,15,2)
      }
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function skylineStrip(seed){
  const w=1024,h=256,rand=randomSeed(seed)
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  const c=canvas.getContext('2d')
  c.fillStyle='#080d27'
  c.fillRect(0,0,w,h)
  for(let i=0;i<5100;i++) {
    c.fillStyle=rand()<.35?'#172142':'#1d2241'
    c.fillRect(rand(0,w),rand(0,h),rand(1,30),rand(1,5))
  }
  const tex=new T.CanvasTexture(canvas)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  return tex
}

export function skyline(scene) {
  const rand=randomSeed(482103)
  const sky=new T.Mesh(new T.SphereGeometry(564,40,22),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{cloud:{value:skylineStrip(2301)},clock:{value:0}},
    vertexShader:`
    varying vec3 v;
    void main(){v=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
    uniform sampler2D cloud;
    uniform float clock;
    varying vec3 v;
    void main(){
      vec3 d=normalize(v);
      float y=max(.0,d.y);
      vec3 light=normalize(vec3(-.351,.366,-.81));
      float a=length(d-light);
      vec2 uv=vec2(d.x,d.z)*.083/(y+.07)+vec2(.00067*clock,.0);
      float m=texture2D(cloud,uv).r+texture2D(cloud,uv*2.7).g*.38;
      vec3 fog=mix(vec3(.051,.125,.246),vec3(.012,.012,.057),smoothstep(.0,.48,y));
      fog+=vec3(.095,.023,.081)*pow(max(.0,d.x),2.)*(1.-smoothstep(.0,.46,y));
      fog+=vec3(.061,.144,.329)*exp(-a*3.7);
      fog*=.67+2.55*m;
      fog+=vec3(.25,.48,.9)*exp(-a*11.);
      fog+=vec3(1.43,1.82,2.4)*(1.-smoothstep(.065,.067,a))*(1.-m);
      gl_FragColor=vec4(fog,1.);
    }`
  }))
  sky.renderOrder=8
  scene.add(sky)
  const urban=group(scene)
  const facade=[0,1,2,3].map(i=>{
    const texture=windows(91*i+192,i%2)
    return new T.ShaderMaterial({
      uniforms:{map:{value:texture},hue:{value:new T.Color([0x203759,0x443356,0x22334b,0x463d47][i])}},
      vertexShader:`
        varying vec3 world,n;
        void main(){
          world=(modelMatrix*vec4(position,1.)).xyz;n=normal;
          gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        }`,
      fragmentShader:`
        varying vec3 world,n;
        uniform sampler2D map;
        uniform vec3 hue;
        void main(){
          vec3 ray=world-cameraPosition;
          float span=length(ray);
          vec2 coords=vec2(world.x*n.z-world.z*n.x,world.y)/vec2(68.,105.);
          vec3 lit=texture2D(map,coords).rgb;
          float face=.295+max(.0,dot(n,vec3(-.53,.6,.51)));
          float level=smoothstep(-43.,30.,world.y);
          vec3 color=hue*face*(.11+level*.38)+lit*1.72;
          color+=vec3(.017,.044,.08)*pow(max(.0,1.-abs(dot(normalize(ray),n))),3.);
          if(n.y>.5)color=hue*.36;
          float f=1.-exp(-.0058*span);
          vec3 fog=mix(vec3(.042,.083,.162),vec3(.114,.042,.138),smoothstep(.0,1.,normalize(ray).x));
          gl_FragColor=vec4(mix(color,fog,f*.87),1.);
        }`
    })
  })
  const edge=metal(0x2d3e50,.34,.58)
  const beacons=[lamp(0x3ca6ff,2.99),lamp(0xe71f5b,3.8),lamp(0xffbe56,3.21)]
  for(let i=0;i<4;i++){
    const row=group(urban)
    for(const s of [-1,1]){
      for(let j=-13;j<=13;j++){
        const w=rand(11,26),d=rand(12,21)
        const x=27*j+rand(-4,4),z=s*(52+i*56+rand(-6,7))
        let h=rand(-6,21)+i*rand(5,32)
        if((j+3*i)%7===0)h+=rand(14,32)
        const b=facade[floor(rand(0,4))]
        const light=beacons[floor(rand(0,3))]
        box(row,b,x,-20+.5*h,z,w,h+40,d)
        if(i>1 && rand()>.26)continue
        box(row,edge,x,h,z,w+.67,.54,d+.4)
        box(row,b,x-.17*w,h+1.128,z,w*.54,1.79,d*.62)
        if(rand()<.42){
          const h2=rand(4,14)
          box(row,edge,x,h+h2*.5,z,.18,h2,.19)
          box(row,beacons[1],x,h+h2,z,.513,.484,.527)
        }
        if(rand()<.31){
          box(row,light,x,h-.55,z,w+.074,.16,d+.214)
          box(row,light,x-.42*w,h*.5-11,z,w*.007,h+22,d+.214)
        }
      }
    }
    bake(row,false)
  }
  // Lit setbacks, crown, spire and aviation lights in the cross-river view.
  for(const [x,z,height] of [[-36,-103,34],[89,97,46],[102,-163,68]]){
    const tower=group(urban)
    for(let j=0;j<7;j++){
      const d=23-3.23*j,h=j?4.7:height+30
      const y=j?height+(j-1)*4.7:height-h
      box(tower,facade[0],x,y+h*.5,z,d,h,d)
      for(const s of [-1,1])box(tower,edge,x+d*s*.397,y+h*.5,z,.59,h+.34,d+.39)
      box(tower,beacons[j<4?0:2],x,y+h,z,d+.2,.191,d+.2)
    }
    box(tower,edge,x,height+35,z,.647,17,.641)
    box(tower,beacons[1],x,height+43.5,z,.686,1.16,.671)
    bake(tower,false)
  }
  return (t,camera,stage)=>{
    sky.position.copy(camera.position)
    sky.material.uniforms.clock.value=t
    urban.position.x=stage===0?0:stage===1?-(t-34)*3.9:-46.8
  }
}
