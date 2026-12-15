import * as T from 'three'
import { vec } from '../math.js'
import { stitchedHero,environment } from './materials.js'
import { location } from './station.js'
import { rival } from './opposition.js'
import { action } from './action.js'
import { prepareHands } from './hands.js'
import { direct } from './direction.js'
import { effects } from './effects.js'
import { texturesReady } from './surfaces.js'
import grade from './grade.glsl?raw'

const {sin}=Math
function lighting(scene) {
  const hemi=new T.HemisphereLight(0xb6cbff,0xa284c7,.504)
  const key=new T.DirectionalLight(0xfff0de,3.86)
  const blue=new T.DirectionalLight(0x56bfff,3.09)
  const coral=new T.PointLight(0xff2856,49,17,1.88)
  const cool=new T.PointLight(0x47d8ff,43,15,1.8)
  const moving=new T.PointLight(0xffbf60,41,12,1.9)
  scene.add(hemi,key,key.target,blue,coral,cool,moving)
  key.castShadow=true
  key.shadow.mapSize.set(1536,1536)
  key.shadow.normalBias=.014
  key.shadow.bias=-.00013
  key.shadow.radius=2
  blue.position.set(-5.92,4.9,-9.41)
  const view=key.shadow.camera
  view.near=.15
  view.far=57
  function radius(r){
    view.left=view.bottom=-r
    view.top=view.right=r
    view.updateProjectionMatrix()
  }
  radius(9)
  return (a,t,focus,cheap)=>{
    const {stage}=a
    const resolution=cheap?512:1536
    if(key.shadow.mapSize.x!==resolution){
      key.shadow.mapSize.setScalar(resolution)
      key.shadow.map?.setSize(resolution,resolution)
      key.shadow.normalBias=cheap?.033:.014
    }
    const lightTarget=key.target.position
    if(stage===0){
      lightTarget.set(0,1.83,.1)
      coral.position.set(-3.166,2.961,-2.698)
      cool.position.set(3.022,3.349,2.78)
      moving.position.set(6.6-((t*4.32)%16),2.896,-4.32)
    }else if(stage===1){
      lightTarget.set(0,1.36,0)
      coral.position.set(2.42,3.14,-2.145)
      cool.position.set(-4.191,3.271,2.148)
      moving.position.set(7.5-((t*15.9)%15),3.12,.4)
    } else {
      lightTarget.copy(focus.target)
      coral.position.copy(lightTarget).add(vec(3.34,1.019,-2.279))
      cool.position.copy(lightTarget).add(vec(-4.78,1.97,.672))
      moving.position.set(1.37,3.17,-2.088)
    }
    const size=stage===2&&t<54?13:stage===1?7:9
    if(view.top!==size)radius(size)
    key.position.copy(lightTarget).add(vec(-7.52,10.421,7.49))
    key.intensity=stage===2?3.29:3.86
    moving.intensity=(stage===0?23:stage===1?32:16)*(1+.13*sin(t*16.72))
    key.target.updateMatrixWorld()
    scene.fog.density=stage===0?.0133:.009
  }
}

function lens(buffer) {
  const u={light:{value:buffer.texture},depth:{value:buffer.depthTexture},
    inverseSize:{value:new T.Vector2()},focus:{value:2},iris:{value:.024},time:{value:0},
    previous:{value:new T.Matrix4()},cheap:{value:false}}
  const shader=new T.ShaderMaterial({
    uniforms:u,vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    depthWrite:false,depthTest:false,fragmentShader:grade
  })
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),shader)
  plane.frustumCulled=false
  const screen=new T.Scene()
  screen.add(plane)
  return {screen,u}
}
const camera=()=>new T.PerspectiveCamera(38,16/9,.066,740)
export async function makeFilm(canvas) {
  await texturesReady
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'})
  const scene=new T.Scene()
  scene.fog=new T.FogExp2(0x435587,.013)
  const view=camera(),last=camera()
  environment(renderer,scene)
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  renderer.shadowMap.autoUpdate=false
  const lights=lighting(scene),city=location(scene,renderer)
  const spidey=stitchedHero(scene)
  const orient=prepareHands()
  const crew=['bolt','atlas','wisp','ash','pine'].map(k=>[k,rival(scene,k)])
  const fx=effects(scene)
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const buffer=new T.WebGLRenderTarget(1,1,{
    type:hdr?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true,
    depthTexture:new T.DepthTexture(1,1)
  })
  const {screen,u}=lens(buffer)
  let width=0,msaa=-1
  return (time,poster,w,playing=false,quality='auto')=>{
    const t=poster?17.698:time
    const live=playing&&quality!=='cinema'
    const cheap=live&&(quality==='lite'||w<=720)
    const samples=live?0:4
    if(width!==w||msaa!==samples){
      width=w
      msaa=samples
      const h=w*9/16
      renderer.setSize(w,h,false)
      buffer.samples=samples
      buffer.setSize(w,h)
      buffer.dispose()
      u.inverseSize.value.set(1/w,1/h)
    }
    const a=action(t)
    const shot=direct(view,t,a,poster)
    orient(t,a.hero)
    spidey(a.hero)
    for(const [name,update] of crew)update(a[name],t)
    const reflect=city(t,view,a.stage,width,live,cheap)
    lights(a,t,shot,cheap)
    fx(a,t,view,w,poster)
    const before=Math.max(shot.cut,t-(poster?0:.008))
    direct(last,before,action(before),poster)
    u.previous.value.multiplyMatrices(last.projectionMatrix,last.matrixWorldInverse)
      .multiply(view.matrixWorld).multiply(view.projectionMatrixInverse)
    u.focus.value=shot.focus
    u.iris.value=shot.close?.026:poster?.034:.02
    u.time.value=t
    u.cheap.value=cheap
    renderer.shadowMap.needsUpdate=true
    if(reflect)reflect()
    renderer.setRenderTarget(buffer)
    renderer.render(scene,view)
    renderer.setRenderTarget(null)
    renderer.render(screen,view)
  }
}
