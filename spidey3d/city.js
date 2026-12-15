import * as T from 'three'
import { vec, randomSeed } from './math.js'
import { lines, landingZ, firstRoof, lastRoof } from './motion.js'
import cityShader from './city.glsl?raw'
import skyShader from './sky.glsl?raw'

const { round, floor, sin, cos, PI, hypot }=Math
const paint = hex => [hex>>16,(hex>>8)&255,hex&255].map(n=>n/255)
const repeat=texture=>{
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.generateMipmaps=true
  texture.minFilter=T.LinearMipmapLinearFilter
  return texture
}

function textures() {
  const rand=randomSeed(320)
  const data=new Uint8Array(256*256)
  for(let i=0;i<data.length;i++) data[i]=floor(rand(0,256))
  const noise=repeat(new T.DataTexture(data,256,256,T.RedFormat))
  noise.magFilter=T.LinearFilter
  noise.needsUpdate=true
  const grid=new Uint8Array(1024*1024*4)
  for(let row=0;row<16;row++) {
    for(let col=0;col<16;col++) {
      const gain=rand()>.63 ? rand(.43,1) : rand(0,.044)
      const tone=rand(.08,.99)
      const blind=round(rand(47,69))
      const split=rand()>.66
      for(let y=0;y<64;y++) {
        for(let x=0;x<64;x++) {
          const index=((row*64+y)*1024+col*64+x)*4
          const r=x>9 && x<54 && y>8 && y<55
          const g=x>1 && x<63 && y>4 && y<60
          const divider=(x===31 || x===32 || y===41 || y===42)
          const strength=divider?.285:1
          const office=(y>blind?.24:y>43?1.18:.82)*(split && x<30?.071:1)
          grid[index]=r?255*strength:y===6?110:0
          grid[index+1]=g?255*strength:0
          grid[index+2]=Math.min(255,gain*(office+(y>49 && y<53 && x>13 && x<47?.33:0))*255)
          grid[index+3]=255*tone
        }
      }
    }
  }
  const facade=repeat(new T.DataTexture(grid,1024,1024))
  facade.magFilter=T.LinearFilter
  facade.anisotropy=4
  facade.needsUpdate=true
  return {facade:{value:facade},noiseMap:{value:noise}}
}

// Consolidate fixed architecture into spatially grouped meshes. The material
// selector rides in a vertex attribute, so each group takes one draw call.
function block(scene,material) {
  const xyz=[], uv=[], normal=[], paintType=[], indices=[]
  function quad(a,b,c,d,hex,m=0,u=1,v=1,s=0,t=0) {
    const i=xyz.length/3, color=paint(hex)
    const n=vec(...b).sub(vec(...a)).cross(vec(...d).sub(vec(...a))).normalize()
    xyz.push(...a,...b,...c,...d)
    for(let j=0;j<4;j++) {
      normal.push(n.x,n.y,n.z)
      paintType.push(...color,m)
    }
    uv.push(s,t,s+u,t,s+u,t+v,s,t+v)
    indices.push(i,i+1,i+2,i,i+2,i+3)
  }
  function box(x,y,z,w,h,d,color,mode=0,above=color,below=false,spacing=2.2) {
    const a=x-w/2,b=x+w/2,p=z-d/2,q=z+d/2,top=y+h
    const u=round(w/spacing),v=round(h/3.3),r=round(d/spacing)
    const s=floor(x*2.7),t=floor(z*2.23)
    quad([a,y,q],[b,y,q],[b,top,q],[a,top,q],color,mode,u,v,s,t)
    quad([b,y,p],[a,y,p],[a,top,p],[b,top,p],color,mode,u,v,t,s)
    quad([a,y,p],[a,y,q],[a,top,q],[a,top,p],color,mode,r,v,t,t)
    quad([b,y,q],[b,y,p],[b,top,p],[b,top,q],color,mode,r,v,s,s)
    quad([a,top,p],[a,top,q],[b,top,q],[b,top,p],above,mode>2?mode:0)
    if(below) quad([a,y,p],[b,y,p],[b,y,q],[a,y,q],color,mode>2?mode:0)
  }
  function deck(x,y,z,w,d,color,mode=0) {
    const a=x-w/2,b=x+w/2,p=z-d/2,q=z+d/2
    quad([a,y,p],[a,y,q],[b,y,q],[b,y,p],color,mode)
  }
  function beam(x0,y0,x1,y1,z,size,width,color) {
    const dx=x1-x0,dy=y1-y0
    const k=size/(2*hypot(dx,dy))
    const p=z-width*.5,q=z+width*.5
    const points=[[x0+dy*k,y0-dx*k],[x1+dy*k,y1-dx*k],
      [x1-dy*k,y1+dx*k],[x0-dy*k,y0+dx*k]]
    const back=points.map(a=>[...a,p]),front=points.map(a=>[...a,q])
    quad(...front,color)
    quad(...back.reverse(),color)
    back.reverse()
    for(let i=0;i<4;i++) {
      const j=(i+1)%4
      quad(front[i],back[i],back[j],front[j],color)
    }
  }
  function finish() {
    const geo=new T.BufferGeometry()
    geo.setIndex(indices)
    for(const [name,arr,size] of [['position',xyz,3],['normal',normal,3],['uv',uv,2],['paint',paintType,4]]) {
      geo.setAttribute(name,new T.Float32BufferAttribute(arr,size))
    }
    const mesh=new T.Mesh(geo,material)
    scene.add(mesh)
    return mesh
  }
  return {box,deck,beam,quad,finish}
}

const slate=0x38344b, steel=0x6a6279, pale=0xa89794, iron=0x24243a
function waterTank(group,x,y,z) {
  for(const a of [-1,1]) for(const b of [-1,1])
    group.box(x+1.1*a,y,z+1.1*b,.16,2.1,.16,iron)
  const count=14
  for(let i=0;i<count;i++) {
    const ring=(j,h,r)=>[x+sin(2*PI*j/count)*r,y+h,z+cos(2*PI*j/count)*r]
    function strip(lo,hi,rad,top,color) {
      group.quad(ring(i,lo,rad),ring(i+1,lo,rad),ring(i+1,hi,top),ring(i,hi,top),color)
    }
    strip(2,5.32,1.81,1.81,i%3?0x854d4c:0x93574a)
    for(const h of [2.12,3,4,5.14]) strip(h,h+.083,1.85,1.85,iron)
    strip(5.25,6.43,2,.05,slate)
  }
}

function buildings(scene,mat) {
  const rng=randomSeed(680)
  const palette=[0xac8174,0x806579,0x615773,0x605872,0x4f5970,0x838094,
    0x966566,0x9d8b8b,0x70485b,0xae6c5a,0xc18972,0x6d5764]
  function tower(group,x,z,w,d,h,close,spire) {
    const color=palette[floor(rng(0,palette.length))]
    const mode=h>68||rng()>.7?2:1
    group.box(x,-1,z,w,h+1,d,color,mode,steel,false,mode===2?1.78:2.55)
    if(!close && !spire) return
    group.box(x,h,z,w+.45,.41,d+.45,slate,0,steel)
    if(spire) {
      for(let j=0;j<4;j++) {
        w*=.77
        d*=.77
        const rise=15-j*2.25
        group.box(x,h,z,w,rise,d,color,1,slate)
        for(const side of [-1,1]) {
          group.box(x+side*w*.385,h,z,1.04,rise+.47,d+.25,pale)
          group.box(x,h,z+side*d*.385,w+.36,rise+.47,1.05,pale)
        }
        h+=rise
        group.box(x,h-.41,z,w+.31,.28,d+.31,j>1?0xffbe73:0xffe6c1,3)
      }
      group.box(x,h,z,2.6,6,2.6,pale)
      group.box(x,h+6,z,.6,13,.6,steel)
      group.box(x,h+19,z,.55,.77,.55,0xff4733,3)
      return
    }
    if(mode===1) {
      for(let y=5;y<h-2;y+=13.15) group.box(x,y,z,w+.49,.36,d+.49,steel,0,pale)
      // Cornices and stone piers on the street facades.
      for(const sign of [-1,1]){
        for(let i=0;i<=3;i++)
          group.box(x+sign*(w*.5+.03),0,z+(i/3-.5)*(d-.48),.43,h,.5,color)
        group.box(x,0,z+sign*(d*.5-.18),.84,h,.42,color)
      }
    } else {
      for(const sign of [-1,1]) {
        group.box(x+.5*w*sign,0,z,.46,h,.81,pale)
        group.box(x,0,z+.5*d*sign,.6,h,.12,pale)
      }
    }
    if(rng()<.41) waterTank(group,x+w*.24,h+.3,z)
    group.box(x-w*.17,h+.41,z,w*.27,rng(1,3),d*.39,steel,0,pale)
    if(rng()<.44) {
      const size=rng(4,11)
      group.box(x,h,z-1,.125,size,.125,iron)
      group.box(x,h+size,z-1,.29,.41,.29,0xff382e,3)
    }
  }
  // An open avenue flanked by side streets. Leave pools of sky between
  // near towers for the leap, the rotating camera and the final close-up.
  for(const side of [-1,1]) {
    for (let lane=0;lane<7;lane++) {
      const spacing=lane<2?32:44
      const x=side*([26,59,103,158,214,278,352][lane])
      for(let segment=-2;segment<5;segment++) {
        const group=block(scene,mat)
        for(let i=0;i<4;i++) {
          const z=(4*segment+i)*spacing+13+rng(-2,2)
          const d=spacing-rng(5,11),w=lane===0?22:lane<2?26:rng(27,39)
          let h=lane===0?rng(18,57):lane===1?rng(25,75):rng(22,116)
          if(lane===0 && (z<12 || z>277)) h=rng(14,32)
          const spire=(lane===2 && ((side<0 && (z<0 && z>-45 || z>210 && z<244)) ||
            (side>0 && z>100 && z<118))) || (lane>2 && rng()<.045)
          if(spire) h=lane<3?89:rng(75,125)
          if(lane===0 && ((side<0 && Math.abs(z-lines[1].anchor.z)<16) ||
            (side>0 && Math.abs(z-lines[3].anchor.z)<16))) h=72
          tower(group,x,z,w,d,h,lane<2,spire)
          if (lane===0) {
            for(let j=0;j<3;j++) {
              const dz=z+(j-1)*d*.3
              group.box(side*14.77,.16,dz,.53,3.8,d*.28,iron,2)
              group.box(side*14.32,3.1,dz,1.35,.76,d*.28,slate,0,steel,true)
              const neon=[0xff5448,0x6fddff,0xffb638,0x3b86db][floor(rng(0,4))]
              group.box(side*13.61,3.47,dz,.12,.17,d*.269,neon,3)
            }
          }
        }
        group.finish()
      }
    }
  }
  // Recessed masonry at both street-level catches leaves a solid surface
  // on the exact line of the web, even along the edge of a cross street.
  const ledges=block(scene,mat)
  for(const key of [1,3]){
    const {x,y,z}=lines[key].anchor
    ledges.box(x+Math.sign(x)*2.1,0,z,4.17,y+2,4.58,steel,1)
    ledges.box(x+Math.sign(x)*2.1,y-.4,z,4.4,.4,4.8,pale,0,steel,true)
  }
  ledges.finish()
  // Fill the ends of the canyon without placing a tower on the flight line.
  for(const side of [-1,1]){
    const end=block(scene,mat)
    for(let i=0;i<5;i++){
      tower(end,rng(-11,11),side<0?-78-39*i:411+45*i,24,28,rng(32,101),true,i===4)
    }
    end.finish()
  }
}

function rooftops(scene,mat) {
  const b=block(scene,mat)
  for(const [z,y,dir] of [[.06,firstRoof,-1],[landingZ-1.42,lastRoof,1]]){
    const c=z+dir*11
    b.box(0,-.5,c,15,y+.18,22,0x80626a,1)
    b.box(0,y-.36,c,15.28,.348,22.17,0x52445d)
    b.deck(0,y,c,15.28,22.17,0xbcb2ae,5)
    b.box(0,y-.012,z,.001+15.3,.018,.54,pale)
    for(const s of [-1,1]){
      b.box(s*7.33,y,c,.48,.54,22,steel)
      b.box(s*7.33,y+.54,c,.55,.13,22,pale)
      for(let j=0;j<3;j++){
        const x=s*5,at=z+(6+3*j)*dir
        b.box(x,y,at,2.4,1.56,2,steel,0,pale)
        for(let i=0;i<8;i++) b.box(x,y+.24+i*.14,at-dir*1.03,1.88,.072,.077,iron)
      }
    }
    b.box(-2.2,y,z+dir*18,5,3.8,5,0x806067,0,pale)
    b.box(-2.2,y+3.8,z+dir*18,5.45,.14,5.45,slate)
    waterTank(b,3.78,y,z+dir*18)
  }
  b.finish()
}

function viaducts(scene,mat) {
  for (const [height,z,street] of [[lines[0].anchor.y,lines[0].anchor.z,false],
    [6.43,161.3,true],[lines.at(-1).anchor.y,lines.at(-1).anchor.z,false]]) {
    const b=block(scene,mat)
    const span=street?14.4:20
    const width=street?6.7:2.7
    const y=height+.12
    b.box(0,y-.12,z,span*2,.4,width,0x2d3042,0,steel,true)
    for(const sign of [-1,1]) {
      const rail=z+sign*width*.5
      b.box(0,y+.04,rail,span*2,.36,.33,iron,0,slate,true)
      b.box(0,y+3.42,rail,span*2,.24,.31,slate,0,steel,true)
      b.box(0,y+.42,rail,span*2,.073,.36,street?0xfc9741:0xffe6bd,3)
      b.box(span*sign-.15*sign,0,z,street?.67:1.55,y+4.4,width,steel)
      if(!street) b.box((span-3.1)*sign,y+.34,z,.85,8.35,1.57,iron)
      const sections=10
      const length=span*2/sections
      for(let i=0;i<sections;i++) {
        const x=i*length-span
        b.box(x,y+.4,rail,.16,3.08,.14,iron)
        b.beam(x,i%2?y+3.45:y+.38,x+length,i%2?y+.38:y+3.45,rail,.24,.25,steel)
        if(sign>0) b.box(x,y-.22,z,.23,.145,width,iron,0,iron,true)
      }
    }
    if(street) {
      // Black and yellow low-clearance chevrons above the rider's line.
      for(let j=-13;j<=13;j++){
        const x=j*.94, p=z-width*.5-.19
        b.quad([x+.47,y-.114,p],[x,y-.114,p],[x+.33,y+.378,p],[x+.8,y+.378,p],0xffb837,3)
      }
      for(const sign of [-1,1]){
        b.box(sign*9,0,z,1.3,y,width*.86,slate)
        b.box(sign*9,2.1,z,1.39,.38,width*.88,0xff6531,3)
      }
    }
    b.finish()
  }
}
// Soft light pools around small, bright sources. Generate one batch per
// traffic lane and translate it with the corresponding car bodies.
function lights(scene) {
  const pos=[],values=[],radii=[]
  function add(x,y,z,radius,hex) {
    pos.push(x,y,z)
    values.push(...paint(hex))
    radii.push(radius)
  }
  function finish() {
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setAttribute('tone',new T.Float32BufferAttribute(values,3))
    geo.setAttribute('radius',new T.Float32BufferAttribute(radii,1))
    const material=new T.ShaderMaterial({
      depthWrite:false,transparent:true,blending:T.AdditiveBlending,
      uniforms:{size:{value:1}},
      vertexShader:`
      attribute vec3 tone;
      attribute float radius;
      uniform float size;
      varying vec3 glow;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*p;
        gl_PointSize=clamp(radius*size*projectionMatrix[1][1]/max(.1,-p.z),1.,202.);
        glow=tone*(1.-smoothstep(62.,217.,-p.z));
      }`,
      fragmentShader:`
      varying vec3 glow;
      void main(){
        vec2 st=gl_PointCoord-.5;
        float r=length(st);
        float beam=exp(-abs(st.y)*54.)*(1.-smoothstep(.0,.41,r));
        gl_FragColor=vec4(glow,.59*exp(-r*9.5)+.37*beam);
      }`
    })
    const cloud=new T.Points(geo,material)
    cloud.onBeforeRender=(renderer)=>{
      material.uniforms.size.value=renderer.getRenderTarget().height
    }
    scene.add(cloud)
    return cloud
  }
  return {add,finish}
}
function avenue(scene,mat) {
  const lamps=lights(scene)
  const b=block(scene,mat)
  b.deck(0,-.021,142,760,1400,0x383344,4)
  for (const s of [-1,1]) {
    b.box(s*13.4,0,165,5.21,.17,530,0x81748b)
    b.deck(.13*s,0,165,.13,530,0xffbf39)
    b.deck(10.34*s,.005,165,.165,530,0xd3c7c7)
    for(let i=-6;i<60;i++) {
      for(let j=1;j<=2;j++) b.deck(j*3.48*s,0,8*i,.167,3.8,0xe7dada)
    }
    for(let i=-1;i<15;i++) {
      const z=24*i+6
      b.box(11.45*s,.15,z,.14,6,.17,iron)
      b.box(11.45*s,.16,z,.38,1.24,.39,iron)
      b.beam(11.45*s,5.94,9.3*s,6.41,z,.15,.15,slate)
      b.box(9.23*s,6.37,z,1.28,.23,.51,iron,0,steel,true)
      b.box(9.23*s,6.33,z,1.1,.043,.47,0xffedb2,3,steel,true)
      lamps.add(9.23*s,6.26,z,1.94,0xffac54)
    }
  }
  for(const z of [29,90,122,185,246,278]) {
    for(let x=-10;x<=10;x+=1.24) b.deck(x,.01,z,.65,3.54,0xc0adad)
    const side=z%2?1:-1
    b.box(11.28*side,.02,z,.22,6.62,.24,iron)
    b.box(7.46*side,6.52,z,7.63,.18,.17,steel)
    for(const x of [3.8,8.04]) {
      b.box(x*side,5.18,z,.54,1.47,.5,0xe6a026)
      for(let j=0;j<3;j++) b.box(x*side,5.29+j*.44,z,.32,.32,.58,j===0?0x37edb7:iron,j===0?3:0)
    }
  }
  b.finish()
  lamps.finish()
  const rng=randomSeed(32167)
  const traffic=[]
  const palette=[0xffad00,0x342f49,0x8c374f,0xdddee4,0xfdbc19,0x5577a2]
  for(let lane=0;lane<6;lane++){
    const g=block(scene,mat)
    const bulbs=lights(scene)
    const x=(lane-2.5)*3.49
    const sign=Math.sign(x)
    const speed=rng(5,12)*sign
    for(let i=-7;i<8;i++) {
      const at=166+32*i+rng(-9,9)
      const cab=palette[floor(rng(0,palette.length))]
      g.box(x,.18,at,1.83,.77,4.36,cab,0,cab,true)
      g.deck(x,.019,at,2.08,4.76,0x0b0c1a)
      const glass=0x1b2c4a
      g.box(x,.95,at-.14*sign,1.59,.52,2.04,glass,0,cab)
      g.box(x,1.47,at-.14*sign,1.61,.086,2.13,cab)
      for(const end of [-1,1]){
        const base=at-.14*sign+end*1.72,top=at-.14*sign+end*1.02
        const edge=end*.797
        g.quad([x-edge,.95,base],[x+edge,.95,base],[x+edge,1.47,top],[x-edge,1.47,top],0x52627d)
        for(const s of [-1,1]) {
          const wall=x+s*.797
          const v=[[wall,.95,base],[wall,.95,top],[wall,1.47,top]]
          if(s===end)v.reverse()
          g.quad(...v,v[2],glass)
        }
      }
      if(cab===palette[0] || cab===palette[4]) g.box(x,1.56,at,.77,.265,.36,0xffe9ad,3)
      for(const s of [-1,1]) {
        g.box(x+s*.794,.95,at-.14*sign,.051,.56,.117,cab)
        g.box(x+s*.62,.6,at+sign*2.19,.47,.21,.057,0xffeece,3)
        bulbs.add(x+s*.62,.66,at+sign*2.28,1.82,0xffe6ae)
        bulbs.add(x+s*.62,.61,at-sign*2.28,.97,0xff180a)
        g.box(x+s*.63,.58,at-sign*2.19,.45,.26,.055,0xff231b,3)
        for(const axle of [-1.43,1.43]) g.box(x+s*.87,.01,at+axle,.21,.54,.67,0x131221)
      }
    }
    traffic.push([g.finish(),speed],[bulbs.finish(),speed])
  }
  return time=>{for(const [mesh,v] of traffic) mesh.position.z=(time-15)*v}
}

export function city(scene,dusk) {
  const uniforms={dusk,sun:{value:vec(-.53,.252,-.815).normalize()},...textures()}
  const backdrop=new T.Mesh(new T.SphereGeometry(930,40,22),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms,
    vertexShader:`
    varying vec3 ray;
    void main() {
      ray=position;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:skyShader
  }))
  scene.add(backdrop)
  backdrop.renderOrder=10
  const mat=new T.ShaderMaterial({
    uniforms,
    vertexShader:`
    varying vec3 w,n;
    varying vec4 coating;
    varying vec2 tile;
    attribute vec4 paint;
    void main() {
      w=(modelMatrix*vec4(position,1.)).xyz;
      n=normal;
      coating=paint;
      tile=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
    }`,
    fragmentShader:cityShader
  })
  rooftops(scene,mat)
  buildings(scene,mat)
  viaducts(scene,mat)
  const drive=avenue(scene,mat)
  return function update(camera,t) {
    backdrop.position.copy(camera.position)
    drive(t)
  }
}
