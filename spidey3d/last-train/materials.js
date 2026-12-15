import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { vec, randomSeed, clamp } from '../math.js'
import { finish } from './surfaces.js'
import { createHero } from '../figure.js'

export const metal=(color,roughness=.32,metalness=.81,params={})=>
  new T.MeshStandardMaterial({color,roughness,metalness,...params})
export const paint=(color,roughness=.497)=>metal(color,roughness,.19)
export const lamp=(color,energy=3)=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(energy)})
export function shape(parent,geo,material,x=0,y=0,z=0,shadow=true) {
  const mesh=new T.Mesh(geo,material)
  mesh.position.set(x,y,z)
  mesh.castShadow=shadow
  mesh.receiveShadow=shadow
  parent.add(mesh)
  return mesh
}
const cube=new T.BoxGeometry()
const orb=new T.SphereGeometry(1,20,14)
const detail=new T.SphereGeometry(1,10,8)
export function box(parent,m,x,y,z,w,h,d,r=0,shadow=true){
  if(r>0) return shape(parent,new RoundedBoxGeometry(w,h,d,r>.09?2:1,Math.min(w/2,h/2,d/2,r)),m,x,y,z,shadow)
  const mesh=shape(parent,cube,m,x,y,z,shadow)
  mesh.scale.set(w,h,d)
  return mesh
}
export function ball(parent,m,x,y,z,w,h=w,d=w){
  const mesh=shape(parent,Math.max(w,h,d)<.07?detail:orb,m,x,y,z)
  mesh.scale.set(w,h,d)
  return mesh
}
export function rod(parent,m,a,b,r,end=r,segments=12) {
  const p=a.clone().lerp(b,.5)
  const tube=new T.CylinderGeometry(end,r,a.distanceTo(b),segments)
  const mesh=shape(parent,tube,m,p.x,p.y,p.z)
  mesh.quaternion.setFromUnitVectors(vec(0,1,0),b.clone().sub(a).normalize())
  return mesh
}
export function group(parent,x=0,y=0,z=0){
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
// Batch repeated architecture and each moving section of clothing independently.
function projectUV(geo,metres){
  const {position:p,normal:n,uv}=geo.attributes
  for(let i=0;i<p.count;i++){
    const top=Math.abs(n.getY(i))>.62
    const a=top||Math.abs(n.getZ(i))>.68?p.getX(i):p.getZ(i)
    uv.setXY(i,a/metres,(top?p.getZ(i):p.getY(i))/metres)
  }
}
export function bake(root,cast=true){
  const sets=new Map()
  for (const mesh of root.children.slice()) {
    if(!mesh.isMesh)continue
    mesh.updateMatrix()
    const geo=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry.clone()
    geo.applyMatrix4(mesh.matrix)
    if(mesh.material.userData.metres) projectUV(geo,mesh.material.userData.metres)
    if(!sets.has(mesh.material))sets.set(mesh.material,[])
    sets.get(mesh.material).push(geo)
    root.remove(mesh)
  }
  for(const [mat,geometries] of sets){
    const geometry=mergeGeometries(geometries)
    const mesh=shape(root,geometry,mat,0,0,0,cast && !mat.isMeshBasicMaterial)
    mesh.matrixAutoUpdate=false
    mesh.receiveShadow=true
  }
  return root
}

// A floating point environment map carries colored sky light, the warm station
// canopy and the two long banks of cool advertising panels into the specular
// integration. PMREM convolves a separate reflection lobe at each roughness.
export function environment(renderer,scene) {
  const w=512,h=256,data=new Uint16Array(w*h*4)
  const rand=randomSeed(505)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,i=(y*w+x)*4
    const l=v>.52?.54+.93*(v-.5):.21
    let r=.103*l,g=.178*l,b=.38*l
    if(v>.41&&v<.673){
      const windows=rand()<.33&&x%3&&y%4
      if(windows){r+=.28;g+=.37;b+=.55}
    }
    const card=(a,c,s,t)=>Math.abs(u-a)<s&&Math.abs(v-c)<t
    if(card(.25,.68,.059,.022)||card(.18,.76,.019,.064)){r=3;g=7;b=12}
    if(card(.87,.64,.04,.08)){r=7;g=.42;b=1.36}
    if(card(.69,.71,.077,.014)||card(.53,.57,.03,.032)){r=9;g=5;b=2.2}
    for(const [j,value] of [r,g,b,1].entries()) data[i+j]=T.DataUtils.toHalfFloat(value)
  }
  const sky=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
  sky.mapping=T.EquirectangularReflectionMapping
  sky.needsUpdate=true
  const filter=new T.PMREMGenerator(renderer)
  const cubeMap=filter.fromEquirectangular(sky)
  scene.environment=cubeMap.texture
  scene.environmentIntensity=.61
  filter.dispose()
  sky.dispose()
}

function mapped(data,n,srgb=false){
  const texture=new T.DataTexture(data,n,n,T.RGBAFormat)
  if(srgb)texture.colorSpace=T.SRGBColorSpace
  texture.wrapS=texture.wrapT=T.RepeatWrapping
  texture.magFilter=T.LinearFilter
  texture.minFilter=T.LinearMipmapLinearFilter
  texture.generateMipmaps=true
  texture.anisotropy=4
  texture.needsUpdate=true
  return texture
}
function woven(mask,index) {
  const canvas=mask.image,w=canvas.width
  const pixels=canvas.getContext('2d').getImageData(0,0,w,w).data
  const albedo=new Uint8Array(w*w*4),relief=new Uint8Array(w*w*4),normal=new Uint8Array(w*w*4)
  const rand=randomSeed(738+index)
  const f=index===1?88:144
  const lines=Array.from({length:w},(_,i)=>Math.sin(i*f*Math.PI*2/w))
  for(let i=0;i<pixels.length;i+=4){
    const x=(i/4)%w,y=Math.floor(i/(4*w)),a=pixels[i]/255
    const thread=pixels[i+1]/255,emblem=pixels[i+2]/255
    const weave=lines[x]*lines[y]
    const gain=(.953+.123*weave+.053*rand())*(1-.937*thread)*(1-.993*emblem)
    albedo[i]=(15+176*a)*gain
    albedo[i+1]=(55-44*a)*gain
    albedo[i+2]=(123-92*a)*gain
    albedo[i+3]=255
    relief[i]=Math.min(255,73+weave*18+125*thread+53*emblem+rand(0,13))
    relief[i+1]=Math.min(255,165-63*thread-74*emblem+weave*12+rand(0,15))
    relief[i+2]=Math.min(255,14+109*thread+92*emblem)
    relief[i+3]=255
  }
  for(let y=0;y<w;y++)for(let x=0;x<w;x++) {
    const i=4*(x+y*w)
    const gx=(relief[i-4]||73)-(relief[i+4]||73)
    const gy=(relief[i-4*w]||73)-(relief[i+4*w]||73)
    const inv=127.45/Math.hypot(gx,gy,208)
    normal[i]=128+gx*inv;normal[i+1]=128+gy*inv;normal[i+2]=128+208*inv;normal[i+3]=255
  }
  const fabric=mapped(relief,w)
  const mat=metal(0xffffff,1,1,{
    map:mapped(albedo,w,true),normalMap:mapped(normal,w),normalScale:new T.Vector2(1.14,1.14),
    roughnessMap:fabric,metalnessMap:fabric,side:T.DoubleSide
  })
  // Preserve the artist-authored occlusion mask at the collar and joints.
  mat.onBeforeCompile=shader=>{
    shader.vertexShader='attribute float occlusion; varying float contact;\n'+shader.vertexShader
      .replace('#include <begin_vertex>','#include <begin_vertex>\ncontact=occlusion;')
    shader.fragmentShader='varying float contact;\n'+shader.fragmentShader
      .replace('#include <opaque_fragment>','outgoingLight*=contact*contact;\n#include <opaque_fragment>')
  }
  return mat
}

export function stitchedHero(scene){
  const holder=group(scene)
  const update=createHero(holder,{value:1})
  const translated=new Map()
  holder.traverse(object=>{
    if(!object.isMesh)return
    const shader=object.material
    if(!translated.has(shader)){
      const kind=shader.uniforms.kind.value
      const surface=kind===2 ? new T.MeshPhysicalMaterial({
        color:0xf3faff,roughness:.18,metalness:.093,emissive:0x9ec4de,emissiveIntensity:.59,
        clearcoat:1,clearcoatRoughness:.085,side:T.DoubleSide
      }) : kind===1?finish(metal(0x080916,.246,.54,{side:T.DoubleSide}),"hide",.137):woven(shader.uniforms.fabric.value,translated.size)
      translated.set(shader,surface)
    }
    object.material=translated.get(shader)
    object.castShadow=object.receiveShadow=true
    // Dynamic vertices stay in world space. Do not reuse stale bounds in a
    // secondary reflection or shadow camera.
    object.frustumCulled=false
  })
  return pose=>update(pose,false)
}

// Microfacet breakup in the rain. Red is height, green roughness, blue the
// fraction of exposed metal. The same ripples perturb planar reflections.
export function rainMap(){
  const n=512,rand=randomSeed(21897)
  const data=new Uint8Array(n*n*4)
  const tiles=Array.from({length:64*64},()=>rand())
  function noise(x,y,f){
    const p=x*f/n,q=y*f/n,i=Math.floor(p),j=Math.floor(q)
    const r=(a,b)=>tiles[(a%f)+64*(b%f)]
    const u=p-i,v=q-j
    return (1-v)*((1-u)*r(i,j)+u*r(i+1,j))+v*((1-u)*r(i,j+1)+u*r(i+1,j+1))
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=(x+n*y)*4
    const wet=clamp((noise(x,y,4)+noise(x,y,16)*.4+noise(x,y,32)*.11-.36)*1.47)
    const grit=rand()
    data[i]=70+51*wet+(1-wet)*grit*105
    data[i+1]=55+120*(1-wet)+29*grit
    data[i+2]=31+17*grit
    data[i+3]=255
  }
  return mapped(data,n)
}
