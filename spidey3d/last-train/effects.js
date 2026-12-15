import * as T from 'three'
import {vec,randomSeed,offset,between,cross,ease,mix,clamp} from '../math.js'
import {bridge} from './action.js'
import {group} from './materials.js'
const {abs,PI,floor,sin,cos,exp,sqrt}=Math
const TAU=2*PI

// One dynamic ribbon buffer for every strand in the shot. Use a constant
// minimum projected thickness for long lines deep in the frame.
function loom(scene){
  const n=7000,geo=new T.BufferGeometry()
  const p=new T.BufferAttribute(new Float32Array(n*12),3).setUsage(T.DynamicDrawUsage)
  const data=new T.BufferAttribute(new Float32Array(n*8),2).setUsage(T.DynamicDrawUsage)
  const indices=[]
  for(let i=0;i<n;i++){
    const j=i*4
    indices.push(j,j+1,j+2,j+2,j+1,j+3)
  }
  geo.setIndex(indices)
  geo.setAttribute('position',p)
  geo.setAttribute('uv',data)
  const surface=new T.ShaderMaterial({
    transparent:true,depthWrite:false,side:T.DoubleSide,
    vertexShader:`
    varying vec2 info;
    void main(){
      info=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`
    varying vec2 info;
    void main(){
      float r=abs(info.x);
      float alpha=(1.-smoothstep(.59,1.,r))*abs(info.y);
      vec3 silk=mix(vec3(.88,1.029,1.269),vec3(.11,.185,.3),r*r);
      if(info.y<0.)silk=vec3(.051,.061,.075);
      gl_FragColor=vec4(silk,alpha);
    }`
  })
  const mesh=new T.Mesh(geo,surface)
  mesh.frustumCulled=false
  mesh.renderOrder=4
  scene.add(mesh)
  let count,eye
  const side=vec(),dir=vec(),view=vec()
  function strand(a,b,r=.012,alpha=.91){
    const j=count*4
    view.subVectors(eye,a)
    dir.subVectors(b,a)
    side.crossVectors(view,dir).normalize()
    const size=Math.max(r,view.length()*.00104)
    for(let i=0;i<4;i++){
      const c=i<2?a:b,k=i%2?1:-1
      p.setXYZ(j+i,c.x+side.x*size*k,c.y+side.y*size*k,c.z+side.z*size*k)
      data.setXY(j+i,k,alpha)
    }
    count++
  }
  function path(fn,steps,r,opacity) {
    let a=fn(0)
    for(let i=1;i<=steps;i++){
      const b=fn(i/steps)
      strand(a,b,r,opacity)
      a=b
    }
  }
  function coil(a,b,t,amplitude) {
    const axis=b.clone().sub(a).normalize()
    const x=cross(axis,vec(.83,-.27,.85)).normalize()
    const y=cross(axis,x)
    for(let i=0;i<3;i++){
      path(f=>{
        const w=TAU*f*(i?5:3)+t*18+i*2
        const size=(amplitude+(i?.035:0))*sin(PI*f)
        return between(a,b,f).addScaledVector(x,cos(w)*size).addScaledVector(y,sin(w)*size)
      },32,i?.0036:.0129,i?.48:1)
    }
  }
  function wrap(pose,amount,turns,start=-.33,end=.624,width=.35){
    if(!amount)return
    for(const dir of [-1,1]) {
      path(u=>{
        const f=u*amount
        const a=dir*(TAU*turns*f+2.35*sin(11*f))+.18
        const h=mix(start,end,f)
        const r=(width+.014*sin(16*f))*(.73+.27*sin(f*PI))
        return offset(pose.p,pose.forward,r*cos(a),h,r*.58*sin(a))
      },turns*13,.0076,.699)
    }
  }
  function net(center,u,v,amount,sag=0,rays=16){
    if(amount<=.005)return
    function point(angle,f){
      const size=f*amount
      return center.clone().addScaledVector(u,size*cos(angle)).addScaledVector(v,size*sin(angle))
        .addScaledVector(vec(0,1,0),sag*size**1.54)
    }
    for(let i=0;i<rays;i++){
      const angle=i*TAU/rays
      path(f=>point(angle,f),sag?10:1,sag?.021:.012,.84)
      for(let j=1;j<=7;j++){
        const f=(j/7)**1.39
        path(s=>point(angle+TAU*s/rays,f*(1-.076*sin(s*PI))),3,sag?.011:.007,.739)
      }
    }
  }
  return (a,t,camera,poster)=>{
    count=0
    eye=camera.position
    if(t<2.39){
      const feet=between(...a.hero.legs.map(l=>l.bones[2]),.5)
      coil(between(feet,vec(-1.91,6.99,.1),ease(2.07,2.39,t)),vec(-1.91,6.99,.1),t,.01)
    }
    for(const {i,target,amount,pull,start} of a.ropes){
      const arm=a.hero.arms[i]
      const end=between(arm.lineOrigin,target,amount)
      const origin=between(arm.lineOrigin,end,pull)
      coil(origin,end,t,.156*(1-ease(start+.057,start+.26,t))+.089*sin(PI*pull))
    }
    if(t>=10.29 && a.bolt){
      const center=vec(5.371,1.442,.101)
      const amount=ease(10.49,11.31,t)
      net(center,vec(0,1.19,0),vec(0,0,.369),amount)
      wrap(a.bolt,amount,14,-.459,.599,.474)
      for(let s of [-1,1]){
        strand(a.bolt.arms[(s+1)/2].bones[2],vec(5.54,2.42,s*.164),.019,.83*amount)
      }
    }
    if(a.ash){
      for(const [i,person] of [a.ash,a.pine].entries()){
        const s=i*2-1
        const grip=person.arms[1].bones[2]
        const anchor=vec(s*(i?2.871:1.817),6.94,.17)
        if(t<19.37) {
          strand(person.waist,anchor,.017,-.86*(1-ease(18.87,19.37,t)))
          if(t<17.01)strand(grip,anchor,.008,-.46)
        }
        if(t>18.8) {
          const join=ease(18.8,19.72,t)
          wrap(person,join,10,-.3,.57,.327)
          const web=between(person.ribs,vec(.17,6.94,.25),join)
          coil(person.ribs,web,t,.061*(1-join))
        }
      }
      if(t>19)net(between(a.ash.ribs,a.pine.ribs,.5).add(vec(0,0,-.17)),vec(1.42,0,0),vec(0,1.08,-.28),ease(19,19.533,t))
    }
    if(a.atlas && t>30.28){
      const legs=a.atlas.legs
      const top=vec(-4.711,6.936,.2)
      const mid=between(legs[0].bones[2],legs[1].bones[2],.5)
      const knot=ease(30.355,30.871,t)
      if(knot>0){
        coil(mid,between(mid,top,knot),t,.359*(1-knot))
        for(const leg of legs)strand(leg.bones[2],mid,.036)
        wrap(a.atlas,ease(30.412,31.87,t),20,-.77,.5,.518)
      }
    }
    if(t>51.1){
      const f=ease(51.1,52.26,t)
      const center=a.wisp.p.clone().add(vec(0,-.272,.014))
      const half=bridge[1].x-center.x
      net(center,vec(half,0,0),vec(0,0,4.52),f,-13.51-center.y,22)
      for(const pin of bridge)strand(center,pin,.037,f)
      wrap(a.wisp,ease(52.027,53.285,t),9,-.15,.473,.389)
    }
    p.needsUpdate=data.needsUpdate=true
    geo.setDrawRange(0,count*6)
  }
}

// Local ambient occlusion under moving shoes, palms and the centre of mass.
// The directional light separately projects the full animated silhouette.
function grounding(scene) {
  const geo=new T.PlaneGeometry(1,1)
  const mask=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      attribute float strength;
      varying vec2 q;
      varying float shade;
      void main(){
        q=uv-.5;
        shade=strength;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 q;
      varying float shade;
      void main(){
        gl_FragColor=vec4(.001,.002,.006,exp(-dot(q,q)*22.)*shade);
      }`
  })
  const stroke=new T.Object3D(),amount=new T.InstancedBufferAttribute(new Float32Array(32),1)
  geo.setAttribute('strength',amount)
  const mesh=new T.InstancedMesh(geo,mask,32)
  mesh.frustumCulled=false
  mesh.renderOrder=2
  scene.add(mesh)
  let y=0
  function spot(p,w,d,strength) {
    if(strength<.008)return
    stroke.position.set(p.x,y+.023,p.z)
    stroke.rotation.set(-PI/2,0,0)
    stroke.scale.set(w,d,1)
    stroke.updateMatrix()
    mesh.setMatrixAt(mesh.count,stroke.matrix)
    amount.setX(mesh.count++,strength)
  }
  return (a,t)=>{
    y=a.stage===2?2.316:0
    mesh.count=0
    for(const actor of [a.hero,a.bolt,a.atlas,a.ash,a.pine,a.wisp]){
      if(!actor || actor.p.y<y)continue
      const altitude=actor.p.y-y
      spot(actor.p,2.86,1.396,.653*(1-ease(.4,2.07,altitude)))
      for(const {bones} of actor.legs) {
        const p=bones[2]
        spot(p,.81,.76,.874*(1-ease(.085,.379,p.y-y)))
      }
      for(const {bones} of actor.arms){
        const p=bones[2]
        spot(p,.564,.45,.83*(1-ease(.097,.255,p.y-y)))
      }
    }
    mesh.instanceMatrix.needsUpdate=amount.needsUpdate=true
  }
}

function rain(scene) {
  const rand=randomSeed(249)
  const geo=new T.BufferGeometry()
  const v=[],rig=[]
  for(let i=0;i<3090;i++) {
    const x=rand(-15,15),y=rand(0,15),z=rand(-10,14)
    const length=rand(.066,.226)
    v.push(x,y,z,x,y,z)
    rig.push(length,0,length,1)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(rig,2))
  const u={clock:{value:0},wind:{value:0},low:{value:0}}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:u,blending:T.AdditiveBlending,
    vertexShader:`
      uniform float clock,wind,low;
      varying float alpha;
      void main(){
        vec3 p=position;
        p.y=mod(p.y-clock*(11.+uv.x*21.),15.)+low;
        p.x=mod(p.x+15.-clock*(wind+2.),30.)-15.;
        p+=vec3(-(wind*.067+.137),-1.,.04)*uv.x*uv.y;
        vec4 v=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*v;
        alpha=(1.-uv.y*.73)*smoothstep(1.,4.,-v.z)*(1.-smoothstep(8.,21.,-v.z))*.197;
      }`,
    fragmentShader:`
      varying float alpha;
      void main(){gl_FragColor=vec4(.32,.61,.94,alpha);}
    `
  })
  const lines=new T.LineSegments(geo,mat)
  lines.frustumCulled=false
  lines.renderOrder=6
  scene.add(lines)
  return (a,t)=>{
    u.clock.value=t
    u.wind.value=a.stage===1?14:0
    u.low.value=a.stage===2?a.hero.p.y-6:0
  }
}

// Rain spray at footfalls, flecks off the train and short-lived sparks at the
// steelwork. Each particle has a birth time, direction and ballistic fall.
const bursts=[
 [3,-1.61,.043,.416,0],[6.01,-1.013,1.346,.234,0],[6.557,-.131,1.21,.2,0],
 [7.535,.158,1.468,.213,0],[9.546,2.184,1.565,.014,0],[10.204,5.471,1.54,.401,1],
 [16.366,.969,.047,.663,0],[19,.05,3.264,.948,0],[22.17,-1.239,.031,.311,2],
 [23.56,-1.623,1.492,.193,0],[24.604,-6.343,1.801,.157,0],[27.46,-6.362,1.341,.371,1],
 [29.194,-5.093,1.632,.247,0],[31.493,-4.731,3.527,.19,0],
 [34.536,-4.378,.04,.554,0],[36.16,.144,1.31,.073,0],[37.185,.311,1.24,.177,0],
 [38.145,1.467,1.432,.011,0],[41.4,1.627,.048,.048,0],
 [42.92,-1.293,1.43,.123,0],[43.435,-.13,1.299,.009,0],[44.615,-1.5,2.03,1.497,1],
 [49.12,-2.14,-13.38,4.876,0],[51.92,1.423,-19.35,6.42,0],[57,1.266,2.368,-.276,0]
]
function spray(scene) {
  const rand=randomSeed(18542)
  const geo=new T.BufferGeometry(),pts=[],props=[]
  for(const [when,x,y,z,type] of bursts){
    const floor=y<.075||when===57
    const strength=type?2.45:floor?1.31:.646
    for(let i=0;i<(type?109:floor?71:32);i++){
      pts.push(x+rand(-.09,.09),y,z+rand(-.085,.085))
      const a=rand(0,TAU),v=rand(.77,3.36)*strength
      props.push(when+rand(0,.06),cos(a)*v,(floor?rand(.296,1.43):rand(-.876,1))*v,sin(a)*v,
        type,rand(.16,.39)*strength,rand(.005,.032))
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  const extra=new T.InterleavedBuffer(new Float32Array(props),7)
  geo.setAttribute('motion',new T.InterleavedBufferAttribute(extra,4,0))
  geo.setAttribute('particle',new T.InterleavedBufferAttribute(extra,3,4))
  const u={clock:{value:0},scale:{value:1}}
  const shader=new T.ShaderMaterial({
    uniforms:u,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    vertexShader:`
    attribute vec4 motion;
    attribute vec3 particle;
    varying float gain,hot;
    uniform float clock,scale;
    void main(){
      float t=clock-motion.x;
      float age=clamp(t/particle.y,.0,1.);
      vec3 p=position+motion.yzw*t;
      p.y-=4.905*t*t;
      gain=step(.0,t)*(1.-age);
      hot=particle.x;
      vec4 v=viewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      if(gain<.01)gl_Position=vec4(-2.,-2.,1.,1.);
      gl_PointSize=clamp(scale*particle.z/max(.1,-v.z),1.,21.);
    }`,
    fragmentShader:`
    varying float gain,hot;
    void main(){
      vec2 p=gl_PointCoord-.5;
      float emit=1.-smoothstep(.0,.5,length(p));
      vec3 color=hot>.5?vec3(7.,2.46,.267):vec3(1.,1.424,1.934);
      gl_FragColor=vec4(color,gain*emit);
    }`
  })
  const bits=new T.Points(geo,shader)
  bits.frustumCulled=false
  bits.renderOrder=5
  scene.add(bits)
  return (t,w)=>{u.clock.value=t;u.scale.value=w}
}
function warning(scene) {
  const root=group(scene)
  const material=new T.MeshBasicMaterial({color:new T.Color(2.46,2.5,2.09),transparent:true,depthWrite:false})
  const nodes=[]
  for(const s of [-1,1]) for(let i=0;i<5;i++){
    const angle=(i-2)*.434
    const points=[]
    for(let k=0;k<8;k++){
      const radius=.116+k*.009
      points.push(vec(s*radius*cos(angle),radius*sin(angle)+.006*sin(k*2.33),.023))
    }
    const ripple=new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),14,.0019,4),material)
    root.add(ripple)
    nodes.push(ripple)
  }
  return (a,t,camera)=>{
    const pulses=[1.961,4.83,12.473,20.351,43.745]
    const age=t-pulses.find(x=>t>=x-.179&&t<=x+.19)
    root.visible=Number.isFinite(age)
    if(!root.visible)return
    root.position.copy(a.hero.skull)
    root.quaternion.copy(camera.quaternion)
    const p=(age+.179)/.369
    root.scale.setScalar(1.02+.27*p)
    material.opacity=sin(PI*p)
    nodes.forEach((v,i)=>v.scale.setScalar(1+.081*sin(t*53+i*.93)))
  }
}
export function effects(scene) {
  const silk=loom(scene),ao=grounding(scene),weather=rain(scene),sprayAt=spray(scene),sense=warning(scene)
  return (a,t,cam,w,poster)=>{
    silk(a,t,cam,poster)
    ao(a,t)
    weather(a,t)
    sprayAt(t,w)
    sense(a,t,cam)
  }
}
