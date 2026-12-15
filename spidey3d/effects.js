import * as T from 'three'
import { vec, between, ease, up, cross, right, randomSeed } from './math.js'
import { lines, landingZ, lastRoof, firstRoof, touchdown } from './motion.js'
const {cos,sin,PI}=Math

// Camera-facing filament with a white core, a cool penumbra and two loose
// strands. A travelling wave disappears when the line takes the rider's weight.
export function webs(scene,releasePoints) {
  function ribbon(w,extra){
    const steps=64
    const geo=new T.BufferGeometry()
    const vertices=new T.BufferAttribute(new Float32Array((steps+1)*6),3)
    const uv=[],idx=[]
    for(let i=0;i<=steps;i++){
      const n=i*2
      uv.push(0,i/steps,1,i/steps)
      if(i<steps) idx.push(n,n+1,n+2,n+2,n+1,n+3)
    }
    geo.setIndex(idx)
    geo.setAttribute('position',vertices)
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    const material=new T.ShaderMaterial({
      side:T.DoubleSide,transparent:true,depthWrite:false,
      uniforms:{faint:{value:extra?.53:1}},
      vertexShader:`
      varying vec2 st;
      void main(){
        st=uv;
        gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
      }`,
      fragmentShader:`
      varying vec2 st;
      uniform float faint;
      void main(){
        float core=1.-abs(st.x*2.-1.);
        gl_FragColor=vec4(mix(vec3(.29,.466,.72),vec3(.98,.995,1.),smoothstep(.0,.63,core)),
          smoothstep(.01,.38,core)*faint);
      }`
    })
    const mesh=new T.Mesh(geo,material)
    mesh.frustumCulled=false
    scene.add(mesh)
    const released=releasePoints.get(w)
    return (t,camera,pose)=>{
      mesh.visible=t>w.fire && t<w.release+.38
      if(!mesh.visible)return
      const wrist=pose.arms[w.hand===1?1:0].lineOrigin
      const off=ease(w.release,w.release+.38,t)
      const start=t<w.release?wrist:between(released,w.anchor,off)
      const length=w.anchor.distanceTo(start)
      const dir=w.anchor.clone().sub(start).normalize()
      const a=cross(dir,Math.abs(dir.y)>.96?right:up).normalize()
      const b=cross(dir,a)
      const slack=1-ease(w.fire+.062,w.catch,t)+sin(PI*off)*1.8
      const progress=ease(w.fire,w.fire+.177,t)
      const thick=extra?.0021:.0073
      for(let i=0;i<=steps;i++){
        const f=i/steps,u=f*f*progress
        const phase=u*(extra?48:19)+(extra*2.7)-t*18
        const curl=(.56*slack+(extra?.04:0))*sin(u*PI)
        const center=start.clone().addScaledVector(dir,length*u)
          .addScaledVector(a,cos(phase)*curl)
          .addScaledVector(b,sin(phase)*curl)
        const eye=camera.position.clone().sub(center)
        const size=Math.max(thick,eye.length()*(extra?.001:.00205))
        const wing=cross(eye,dir).normalize().multiplyScalar(size)
        vertices.setXYZ(2*i,center.x-wing.x,center.y-wing.y,center.z-wing.z)
        vertices.setXYZ(2*i+1,center.x+wing.x,center.y+wing.y,center.z+wing.z)
      }
      vertices.needsUpdate=true
    }
  }
  const ropes=lines.flatMap(w=>[ribbon(w,0),ribbon(w,-1),ribbon(w,1)])
  return (...args)=>{for(const update of ropes) update(...args)}
}

// Render the deforming figure from the key light. Filtering the silhouette
// in light space keeps the cast shadow stable at ground contact.
export function shadow(scene,figure,renderer){
  const sunlight=new T.OrthographicCamera(-3.7,3.7,3.7,-3.7,.1,18)
  const target=new T.WebGLRenderTarget(512,512,{depthBuffer:false})
  const solid=new T.MeshBasicMaterial({side:T.DoubleSide})
  const uniforms={
    lightSpace:{value:new T.Matrix4()},silhouette:{value:target.texture},
    left:{value:vec()},right:{value:vec()},hand:{value:vec()}
  }
  const shader=new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      uniform mat4 lightSpace;
      varying vec2 projected;
      varying vec3 world;
      void main() {
        vec4 pos=modelMatrix*vec4(position,1.);
        world=pos.xyz;
        projected=(lightSpace*pos).xy*.5+.5;
        gl_Position=projectionMatrix*viewMatrix*pos;
      }`,
    fragmentShader:`
      uniform sampler2D silhouette;
      uniform vec3 left, right, hand;
      varying vec2 projected;
      varying vec3 world;
      float contact(vec3 p,vec3 scale) {
        vec3 delta=(world-p)*scale;
        return exp(-dot(delta,delta));
      }
      void main(){
        float d=0.;
        for(int i=-2;i<=2;i++) for(int j=-2;j<=2;j++){
          d+=texture2D(silhouette,projected+vec2(float(i),float(j))*.0023).r;
        }
        float shade=d*.019;
        vec3 sole=vec3(7.,5.8,4.27);
        shade+=.69*(contact(left,sole)+contact(right,sole))+.59*contact(hand,vec3(7.,6.,6.));
        gl_FragColor=vec4(.023,.014,.078,clamp(shade,0.,.86));
      }`
  })
  const floor=new T.Mesh(new T.PlaneGeometry(10,8),shader)
  floor.rotation.x=-PI/2
  scene.add(floor)
  return (pose,t)=>{
    floor.visible=t<4.64||t>24.21
    if(!floor.visible)return
    const start=t<5
    const y=start?firstRoof:lastRoof
    floor.position.set(0,y+.0068,start?-3.943:landingZ+2.581)
    const targetPos=vec(0,y,start?-.5:landingZ+.5)
    sunlight.position.copy(targetPos).add(vec(-4.3,4,-5.15))
    sunlight.lookAt(targetPos)
    sunlight.updateMatrixWorld()
    uniforms.lightSpace.value.multiplyMatrices(sunlight.projectionMatrix,sunlight.matrixWorldInverse)
    uniforms.left.value.copy(pose.legs[0].bones[2])
    uniforms.right.value.copy(pose.legs[1].bones[2])
    uniforms.hand.value.copy(pose.arms[0].bones[2])
    figure.overrideMaterial=solid
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(figure,sunlight)
    renderer.setRenderTarget(null)
    figure.overrideMaterial=null
  }
}

// A few chips and a fine dust plume move away from the boot contact patches.
// Use the analytic trajectory for each chip so a paused seek stays repeatable.
export function footfall(scene) {
  const rand=randomSeed(864)
  const count=114
  const path=[]
  const positions=new T.BufferAttribute(new Float32Array(count*3),3)
  const size=new T.BufferAttribute(new Float32Array(count),1)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',positions)
  geo.setAttribute('diameter',size)
  for(let i=0;i<count;i++) {
    const s=i%2===0?1:-1
    const birth=rand(0,.193)
    path.push({
      birth,x:s*.26+rand(-.049,.049),z:landingZ-s*.205+.73*(1-Math.exp(-birth*6.9)),
      dx:s*rand(-.86,3.8),dz:rand(-2.41,1.26),dy:rand(.46,2.2),radius:rand(.003,.018)
    })
  }
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{scale:{value:1}},
    vertexShader:`
    uniform float scale;
    attribute float diameter;
    varying float bright;
    void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(scale*diameter/max(.1,-p.z),1.,21.);
      bright=step(.0001,diameter);
    }`,
    fragmentShader:`
    varying float bright;
    void main(){
      float dist=length(gl_PointCoord-.5);
      gl_FragColor=vec4(.743,.798,1.,bright*.69*(1.-smoothstep(.15,.5,dist)));
    }`
  })
  const bits=new T.Points(geo,material)
  bits.frustumCulled=false
  scene.add(bits)
  return (t,w)=>{
    bits.visible=t>touchdown && t<touchdown+.74
    if(!bits.visible)return
    material.uniforms.scale.value=w*.68
    path.forEach(({birth,x,z,dx,dy,dz,radius},i)=>{
      const s=t-touchdown-birth
      const elevation=s*(dy-4.9*s)
      positions.setXYZ(i,x+dx*s,lastRoof+elevation,z+dz*s)
      size.setX(i,elevation>0?radius:0)
    })
    positions.needsUpdate=size.needsUpdate=true
  }
}
