import * as T from 'three'
import {vec,randomSeed,mix,ease} from '../math.js'
import {group,bake,metal,paint,lamp,box,ball,rod,shape,rainMap} from './materials.js'
import {finish} from './surfaces.js'
import {skyline} from './skyline.js'

const {PI,abs,floor,sin}=Math
function clad(m,id='steel',scale=3,bump=.55) {
  m.userData.metres=scale
  return finish(m,id,bump)
}
const black=clad(metal(0x181e29,.44,.69)),silver=clad(metal(0x798692,.32,.71))
const rail=clad(metal(0x465b68,.474,.63)), iron=clad(metal(0x283a45,.429,.7))
const copper=clad(metal(0x954335,.477,.44),'paint'),mustard=clad(paint(0xd38c1d),'paint')
const cream=clad(paint(0x899aa4),'concrete')
const tube=lamp(0xbbfaff,4.7),neon=lamp(0xff1958,5.29), amber=lamp(0xffab39,4.17)
const turquoise=lamp(0x00bcee,3.271), glass=metal(0x132941,.105,.63)

function poster(parent,text,x,y,z,w,h,color='#fdc163',route=''){
  const c=document.createElement('canvas')
  c.width=1024
  c.height=Math.round(1024*h/w)
  const p=c.getContext('2d')
  p.fillStyle='#090f1d'
  p.fillRect(0,0,c.width,c.height)
  p.fillStyle=color
  p.fillRect(0,0,c.width*.987,5)
  p.font='bold '+c.height*.57+'px Arial, sans-serif'
  p.textBaseline='middle'
  if(route){
    p.beginPath()
    p.arc(c.height*.5,c.height*.5,c.height*.348,0,PI*2)
    p.fill()
    p.fillStyle='#0a1120'
    p.textAlign='center'
    p.fillText(route,c.height*.5,c.height*.544,c.height*.628)
    p.textAlign='left'
  }
  p.fillStyle='#f9ffff'
  const start=route?c.height:31
  p.fillText(text,start,c.height*.533,1024-start-32)
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const screen=new T.MeshBasicMaterial({map,color:new T.Color(1.71,1.71,1.71)})
  box(parent,black,x,y,z,w+.14,h+.14,.12,.026)
  return shape(parent,new T.PlaneGeometry(w,h),screen,x,y,z+.065,false)
}

// A mirrored camera supplies real, view-dependent reflections of the cast,
// station and train. Use the same height field as the physical bump material
// to break up the reflected image in the puddles.
function pavement(scene,renderer){
  const map=rainMap()
  map.repeat.set(8,2)
  const reflection=new T.WebGLRenderTarget(640,360,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
  const reflected=new T.PerspectiveCamera()
  const lookup=new T.Matrix4()
  const surface=finish(metal(0x505664,.364,.103),'concrete',.515,[9,1.49])
  surface.roughness=1
  surface.roughnessMap=map
  surface.onBeforeCompile=shader=>{
    shader.uniforms.stationView={value:lookup}
    shader.uniforms.puddle={value:reflection.texture}
    shader.vertexShader='uniform mat4 stationView; varying vec4 projected;\n'+shader.vertexShader
      .replace('#include <project_vertex>','#include <project_vertex>\nprojected=stationView*modelMatrix*vec4(transformed,1.);')
    shader.fragmentShader='uniform sampler2D puddle;varying vec4 projected;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        vec2 st=(projected.xy/projected.w)*.5+.5;
        float slope=1.-abs(dot(normal,normalize(vViewPosition)));
        vec3 mirrors=textureLod(puddle,clamp(st+normal.xy*.012,.002,.998),1.+3.*roughnessFactor).rgb;
        float pool=(.18+.45*pow(slope,3.))*(1.-smoothstep(.24,.91,roughnessFactor));
        outgoingLight=outgoingLight*(1.-pool)+mirrors*pool;
        #include <opaque_fragment>
      `)
  }
  // Keep the PBR floor and environment specular on slower devices,
  // skipping the second camera and its draw calls.
  const simple=surface.clone()
  const floor=shape(scene,new T.PlaneGeometry(52,8.5),surface,0,0,0,false)
  floor.rotation.x=-PI/2
  floor.receiveShadow=true
  const dir=vec(),up=vec()
  return (view,width,playing,cheap)=>{
    const reflect=!cheap&&view.position.y>=.03
    floor.material=reflect?surface:simple
    if(!reflect)return
    const w=Math.min(playing?736:960,Math.max(240,Math.ceil(width*.5/16)*16))
    if(reflection.width!==w)reflection.setSize(w,w*9/16)
    reflected.copy(view)
    view.getWorldDirection(dir)
    up.set(0,1,0).applyQuaternion(view.quaternion)
    reflected.position.y=-view.position.y
    reflected.up.copy(up)
    reflected.up.y*=-1
    dir.y*=-1
    reflected.lookAt(dir.add(reflected.position))
    reflected.updateMatrixWorld()
    lookup.multiplyMatrices(reflected.projectionMatrix,reflected.matrixWorldInverse)
    floor.visible=false
    renderer.setRenderTarget(reflection)
    renderer.render(scene.parent,reflected)
    floor.visible=true
  }
}
function train(parent) {
  const car=group(parent)
  const roof=clad(metal(0x3e4f60,.532,.484),"steel",3.17,.77)
  const interior=[lamp(0xffc68b,1.07),lamp(0xc9f0ff,1.38)]
  box(car,silver,0,-1.736,0,17.4,3.406,4.44,.197)
  box(car,roof,0,-.021,0,17.19,.042,4.19)
  for(const s of [-1,1]){
    const z=2.236*s
    box(car,black,0,-1.326,z,17.12,1.533,.054)
    box(car,copper,0,-2.16,z,17.12,.28,.074)
    box(car,amber,0,-2.329,z,17.1,.048,.077)
    for(let i=0;i<5;i++)box(car,rail,0,-2.53-i*.144,z,17.07,.04,.119)
    for(let i=0;i<12;i++){
      const x=-7.706+1.4*i
      if(i%4===0){
        box(car,iron,x,-1.951,z,1.276,2.788,.132)
        box(car,black,x,-1.951,z,.044,2.753,.163)
        for(const a of [-1,1])box(car,interior[1],x+a*.315,-1.316,z,.427,.76,.174)
      } else {
        box(car,glass,x,-1.308,z,1.324,1.119,.12,.053)
        box(car,i%3?interior[0]:interior[1],x,-1.303,z,1.235,.843,.124)
        box(car,iron,x,-1.292,z,.04,.97,.149)
        if(i%3)box(car,black,x+.28,-1.54,z,.356,.401,.159,.057)
      }
    }
    for(let j=0;j<3;j++) box(car,black,0,.019,s*(1.6+j*.22),17,.039,.037)
    for(const x of [-7,-3.3,1.13,5.62]){
      box(car,silver,x,.041,s*1.713,.947,.05,.334)
      for(let j=0;j<8;j++)box(car,black,x-.35+j*.102,.079,s*1.73,.049,.036,.305)
    }
    box(car,black,s*8.679,-1.679,0,.17,2.966,3.857)
    for(const a of [-1,1])box(car,tube,s*8.81,-2.314,a*1.41,.148,.316,.436)
  }
  bake(car)
  return car
}
function truss(parent,x0,y0,z,x1,y1,r=.086,m=iron){
  const line=box(parent,m,(x0+x1)*.5,(y0+y1)*.5,z,Math.hypot(x1-x0,y1-y0),r,r*1.35)
  line.rotation.z=Math.atan2(y1-y0,x1-x0)
}
function platform(parent){
  const b=group(parent)
  const rand=randomSeed(3211)
  const wall=clad(metal(0x707486,.561,.08),"tiles",4.66)
  // Tile joints, raised edge strip and inset track lights.
  for(let i=-16;i<=16;i++)box(b,black,i*1.442,.001,0,.009,.002,8.5)
  for(let i=-4;i<=4;i++)box(b,black,0,.001,i*.91,48,.002,.008)
  for(const s of [-1,1]){
    box(b,black,0,-.27,s*4.226,48,.532,.097)
    box(b,mustard,0,.014,s*3.864,48,.021,.517)
    box(b,cream,0,.019,s*3.477,48,.028,.072)
    box(b,turquoise,0,-.113,s*4.28,48,.052,.054)
    for(let i=-45;i<=45;i++){
      box(b,black,i*.428,.027,s*3.866,.084,.013,.504).rotation.y=-.28
    }
  }
  // The hero can change direction against this solid maintenance shaft.
  box(b,wall,-6.966,3.3,-.127,1.07,6.6,6.69)
  for(let j=0;j<21;j++)box(b,iron,-6.421,.31*j,-.124,.043,.018,6.69)
  for(let i=-4;i<5;i++)box(b,black,-6.421,3.291,i*.75,.043,6.57,.013)
  for(let i=-1;i<=1;i++)box(b,i===0?cream:copper,-6.39,1.468+.23*i,0,.051,.23,6.66)
  box(b,neon,-6.364,4.439,0,.043,.076,6.66)
  for(let j=0;j<3;j++)box(b,neon,-6.328,2.34+j*.134,3.105,.056,.053,.27)
  for(const x of [-15,-10,5.77,11.02,16.18]){
    const z=.11
    box(b,iron,x,3.38,z,.41,6.75,.499)
    for(const s of [-1,1]) {
      box(b,rail,x,3.38,z+s*.224,.61,6.75,.093)
      box(b,black,x+s*.2,3.909,z+.278,.075,4.253,.083)
      box(b,tube,x+s*.19,2.719,z+.333,.036,2.312,.027)
      truss(b,x,5.419,z,x+s*1.26,6.94,.253)
    }
    box(b,rail,x,.216,z,.746,.42,.71)
    box(b,mustard,x,1.405,z,.574,.22,.585)
    for(let i=0;i<15;i++)box(b,silver,x-.164,.545+i*.357,z+.297,.046,.046,.039)
  }
  for(const z of [-3.61,.14,3.67]){
    box(b,iron,0,7.23,z,45,.573,.531)
    box(b,rail,0,6.936,z,45,.068,.784)
    box(b,z<0?neon:tube,0,6.88,z,45,.064,.125)
  }
  for(let x=-18;x<=18;x+=3.6)box(b,rail,x,7.59,0,.143,.249,8.4)
  // Back parapet, cables, stop markers and the opposite elevated line.
  for(const z of [-11.3,-3.99]){
    for(let x=-24;x<=24;x+=1.13)box(b,iron,x,.593,z,.067,1.166,.064)
    for(const y of [.362,.718,1.157])box(b,rail,0,y,z,52,.041,.046)
  }
  for(const x of [-15,-8.7,7.89,13.43]){
    for(const k of [-.5,.5]){
      const z=-3.174
      box(b,iron,x+k,.316,z,.066,.602,.482)
    }
    box(b,copper,x,.565,-3.174,3.56,.127,.533,.052)
    box(b,copper,x,.953,-3.459,3.56,.44,.156,.033)
  }
  for(const x of [-10.1,-3.34,3.75,10.64]){
    box(b,iron,x,3.172,-3.917,.171,6.347,.178)
    box(b,silver,x,5.688,-3.919,.364,.194,2.4)
    box(b,tube,x,5.544,-3.919,.247,.131,2.265)
    box(b,neon,x,1.666,-3.789,.089,1.212,.068)
  }
  box(b,iron,0,-1.23,-7.433,71,.296,5.08)
  for(const z of [-8.45,-6.32])box(b,silver,0,-1.04,z,71,.19,.156)
  for(let i=-6;i<=6;i++){
    box(b,black,i*3.444,2.513,-10.475,.147,8.44,.172)
    box(b,neon,i*3.444,4.618,-10.26,.056,3.563,.09)
    box(b,silver,i*3.444,6.526,-10.45,.228,.176,4.334)
  }
  for(let i=0;i<48;i++){
    const x=rand(-15,15),z=rand(-3.19,3.136)
    box(b,rand()>.42?cream:copper,x,.012,z,rand(.046,.109),.005,rand(.057,.199)).rotation.y=rand(-2,2)
  }
  bake(b)
  const signs=group(parent)
  poster(signs,'Fulton St',-.24,4.798,-3.813,5.91,1.02,'#ffa726','Q')
  poster(signs,'Downtown   →',8.62,3.925,-3.822,4.326,.752,'#52d7ff','A')
  poster(signs,'Manhattan    /    Express',-1.6,3.96,-10.34,7.71,.746,'#f42061')
  poster(signs,'NIGHT SERVICE',-8.37,5.277,3.28,3.35,.582,'#ff4964')
}



function span(parent){
  const girders=group(parent)
  for(const z of [-3.1,3.1]){
    for(const y of [-3.26,-4.571]){
      box(girders,iron,0,y,z,24.036,.346,.337)
      box(girders,y===-3.26?turquoise:amber,0,y+.213,z,23.93,.058,.103)
    }
    for(let i=0;i<12;i++){
      const left=-12+i*2
      truss(girders,left,i%2?-4.574:-3.33,z,left+2,i%2?-3.33:-4.574,.161)
    }
  }
  for(const x of [-10.83,10.83]){
    box(girders,rail,x,1.572,-3.15,.591,11.602,.643)
    box(girders,copper,x,7.36,0,.49,.39,8.885)
    box(girders,tube,x,7.129,0,.096,.07,6.21)
    box(girders,neon,x,2.822,-2.729,.121,6.81,.049)
    truss(girders,x,5.272,-3.142,x*.574,7.37,.346)
  }
  for(const z of [-3.1,-13.1]){
    box(girders,copper,0,7.332,z,24.01,.35,.524)
    box(girders,amber,0,7.603,z,24.01,.045,.086)
    box(girders,rail,0,8.861,z,24.01,.156,.316)
    for(let j=0;j<6;j++){
      truss(girders,-12+j*4,7.491,z,-10+j*4,8.882,.148)
      truss(girders,-10+j*4,8.882,z,-8+j*4,7.491,.148)
    }
    for(let j=0;j<16;j++)box(girders,tube,-12+j*1.5,9.031,z,.127,.097,.123)
  }
  box(girders,black,0,-3.63,0,24.013,.573,5.883)
  return bake(girders,false)
}
function river(parent) {
  const geo=new T.PlaneGeometry(610,460,1,1)
  const water=new T.ShaderMaterial({
    uniforms:{time:{value:0}},
    vertexShader:`
    varying vec3 v;
    void main(){
      v=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(v,1.);
    }`,
    fragmentShader:`
    varying vec3 v;
    uniform float time;
    float hash(float n){return fract(sin(n*94.52)*812.434);}
    void main(){
      vec2 p=v.xz;
      float w=sin(p.y*8.+sin(2.2*p.x+time)+time*2.)+.5*sin(p.x*11.+p.y*14.-time*2.7);
      float glitter=hash(floor(p.x*3.)+floor(p.y*17.)*12.);
      float stripe=sin(p.x*.68+w*.56)+sin(p.x*.21+1.);
      vec3 shore=mix(vec3(.027,.136,.273),vec3(.439,.041,.09),step(0.,stripe));
      vec3 color=vec3(.011,.026,.067)+shore*pow(abs(stripe*.5),3.)*glitter;
      color+=vec3(.103,.227,.4)*max(0.,w)*glitter*.252;
      gl_FragColor=vec4(color,1.);
    }`
  })
  const surface=shape(parent,geo,water,0,-28.3,0,false)
  surface.rotation.x=-PI/2
  return t=>water.uniforms.time.value=t
}
export function location(scene,renderer){
  const horizon=skyline(scene)
  const water=river(scene)
  const stop=group(scene),chase=group(scene),rescue=group(scene)
  const mirror=pavement(stop,renderer)
  platform(stop)
  const cars=group(stop,0,2.466,-7.471)
  const body=train(cars)
  body.castShadow=false
  for(const s of [-1,1]){
    const car=body.clone()
    car.position.x=s*17.82
    cars.add(car)
  }
  const trainTop=cars.clone()
  chase.add(trainTop)
  trainTop.position.set(0,0,0)
  const block=span(chase)
  const spans=[block]
  for(let i=1;i<7;i++){
    spans.push(block.clone())
    chase.add(spans[i])
  }
  const arch=group(chase)
  for(const s of [-1,1]){
    box(arch,copper,0,1.3,s*4.64,.21,10.08,.372)
    box(arch,tube,0,2.641,s*4.51,.075,4.77,.066)
  }
  box(arch,iron,0,3.35,0,.806,2.75,9.573)
  box(arch,neon,0,1.998,0,.871,.167,7.15)
  for(let j=-9;j<=9;j++){
    box(arch,mustard,0,2.326,j*.396,.831,.46,.188).rotation.x=.29
  }
  bake(arch)
  const base=group(rescue)
  // A continuous stone quay keeps the towers off the river. Recessed
  // openings, a rail and warm pools of light mark the promenade above it.
  const quay=clad(metal(0x45495b,.705,.044),'concrete',5.2,.92)
  box(base,quay,0,-27.14,-57,320,5.36,65)
  box(base,rail,0,-24.434,-24.55,320,.29,.45)
  box(base,rail,0,-23.53,-24.55,320,.095,.13)
  for(let j=-38;j<=38;j++){
    const x=3.76*j
    box(base,quay,x,-26.394,-24.211,.74,3.98,.83)
    box(base,iron,x,-24.077,-24.568,.133,1.321,.133)
    box(base,black,x+1.87,-27.043,-24.47,2.44,2.88,.124)
    box(base,j%3?amber:turquoise,x+1.87,-25.505,-24.26,1.981,.157,.35)
    if(j%3===0){
      box(base,iron,x,-22.511,-25.3,.142,4.118,.142)
      box(base,amber,x,-20.359,-25.3,.613,.369,.56)
    }
  }
  // Two piers extend down to the river. Cables and inspection outriggers
  // follow the descent so the audience can read the remaining distance.
  for(const x of [-7.3,9.71]){
    box(base,rail,x,-13.701,-2.99,1.781,29.24,2.312)
    box(base,black,x,-27.21,-2.991,3.79,4.12,4.93,.327)
    for(const y of [-4.02,-8.85,-13.51,-18.48,-23.28]){
      box(base,copper,x,y,-2.956,2.09,.371,2.79)
      box(base,amber,x,y,-1.428,2.033,.135,.147)
    }
    box(base,rail,x,-13.51,1.65,.447,.42,9.5)
    box(base,turquoise,x,-13.51,6.201,.472,.467,.093)
    rod(base,copper,vec(x,-17.743,-1.88),vec(x,-13.598,5.924),.192)
    rod(base,iron,vec(x,-13.41,6.2),vec(x,.011,-1.53),.063)
  }
  for(const y of [-.451,-2.47]){
    box(base,iron,0,y,-2.81,122,.763,5.39)
    box(base,turquoise,0,y+.223,-.094,122,.094,.084)
  }
  for(let i=0;i<32;i++){
    const x=-48+i*3
    truss(base,x,i%2?-.48:-2.47,-.389,x+3,i%2?-2.47:-.48,.317)
    box(base,rail,x,.884,-.657,.147,1.92,.17)
    box(base,amber,x,1.83,-.644,.182,.113,.181)
  }
  box(base,rail,0,1.556,-.634,115,.141,.196)
  box(base,iron,1.311,2.054,-.52,3.35,.49,2.017,.06)
  box(base,clad(metal(0x485763,.51,.51),"steel",2.08,.76),1.311,2.293,-.52,3.42,.046,2.031)
  box(base,amber,1.31,2.089,.509,3.41,.036,.027)
  for(const x of [-17,17]){
    box(base,copper,x,7.1,-2.02,.833,21.054,.926)
    box(base,rail,x,16.35,-4.03,1.63,.93,6.99)
    box(base,tube,x,17.332,-2.05,.44,.511,.428)
    for(const s of [-1,1]){
      const n=vec(x,16.65,-2.251)
      for(let j=0;j<=16;j++){
        const next=vec(x+s*j,3.5+13.15*(1-j/16)**2,-2.051)
        rod(base,iron,n,next,.12)
        rod(base,silver,next,vec(next.x,0,-2.06),.033)
        ball(base,tube,next.x,next.y,next.z,.076)
        n.copy(next)
      }
    }
  }
  bake(base)
  const lastTrain=cars.clone()
  rescue.add(lastTrain)
  return (t,camera,stage,width,playing,cheap)=>{
    stop.visible=stage===0
    chase.visible=stage===1
    rescue.visible=stage===2
    horizon(t,camera,stage)
    water(t)
    cars.position.x=16*(t-5.68)-16*17.9*ease(13,19,t)
    if(chase.visible){
      const offset=-(t-34)*15.9
      spans.forEach((s,i)=>s.position.x=offset%24+24*(i-2))
      arch.position.x=-1.173+(44.592-t)*16.48
    }
    if(rescue.visible)lastTrain.position.set((t-46)*16.4,3.61,-4.23)
    return stop.visible?()=>mirror(camera,width,playing,cheap):null
  }
}
