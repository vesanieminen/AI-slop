import * as T from 'three'
import { city } from './city.js'
import { footfall,shadow,webs } from './effects.js'
import { createHero } from './figure.js'
import { lines } from './motion.js'
import { direct } from './camera.js'
import { ease } from './math.js'

// Sample the city through a short shutter. Reproject each visible surface
// into the preceding camera using its depth, so nearby traffic streaks past
// while the skyline barely moves. Evaluate that camera from the timeline:
// replaying or scrubbing to a frame gives the same exposure.
function lens(target) {
  const uniforms={
    colorMap:{value:target.texture},depthMap:{value:target.depthTexture},
    lastView:{value:new T.Matrix4()},softness:{value:0},instant:{value:0}
  }
  const screen=new T.Scene()
  const shader=new T.ShaderMaterial({
    uniforms,depthTest:false,depthWrite:false,
    vertexShader:`
    varying vec2 coord;
    void main() {
      coord=uv;
      gl_Position=vec4(position.xy,0.,1.);
    }`,
    fragmentShader:`
    uniform sampler2D colorMap, depthMap;
    uniform mat4 lastView;
    uniform float softness, instant;
    varying vec2 coord;
    void main(){
      float z=texture2D(depthMap,coord).x;
      vec4 previous=lastView*vec4(vec3(coord,z)*2.-1.,1.);
      vec2 delta=(previous.xy/previous.w+1.)*.5-coord;
      delta*=min(1.,.049/(length(delta)+.0001));
      float dist=.055/(1.000044-z);
      float coc=softness*smoothstep(3.,17.,dist);
      vec3 color=vec3(0.);
      for(int i=0;i<9;i++){
        float f=float(i);
        float angle=f*2.39996;
        vec2 disk=vec2(cos(angle)*.5625,sin(angle))*sqrt(f*.125);
        vec3 c=texture2D(colorMap,coord+delta*(f*.125-.5)+disk*coc).rgb;
        color+=c*c;
      }
      color=sqrt(color/9.);
      vec2 v=(coord-.5)*vec2(1.,.78);
      float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.005837))+instant));
      color*=1.02-.525*dot(v,v);
      color+=.014*(grain-.5);
      gl_FragColor=vec4(color,1.);
    }`
  })
  const plane=new T.Mesh(new T.PlaneGeometry(2,2),shader)
  plane.frustumCulled=false
  screen.add(plane)
  return {screen,uniforms}
}
function camera(){
  return new T.PerspectiveCamera(45,16/9,.055,1250)
}

export function makeFilm(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:true,powerPreference:'high-performance'})
  renderer.autoClear=false
  const scene=new T.Scene(),hero=new T.Scene()
  const dusk={value:0}
  const cameraNow=camera(),previous=camera()
  const act=createHero(hero,dusk)
  const updateCity=city(scene,dusk)
  const cast=shadow(scene,hero,renderer)
  const dust=footfall(scene)
  const points=new Map()
  for (const w of lines) {
    const pose=direct(w.release,cameraNow,false)
    act(pose,w.release>12 && w.release<18)
    points.set(w,pose.arms[w.hand===1?1:0].lineOrigin)
  }
  const thread=webs(hero,points)
  const background=new T.WebGLRenderTarget(1,1)
  background.depthTexture=new T.DepthTexture(1,1)
  const {screen,uniforms}=lens(background)
  const view=new T.Matrix4()
  let width=0
  return (time,poster,w)=>{
    if(width!==w) {
      width=w
      const h=width*9/16
      renderer.setSize(width,h,false)
      // Keep the foreground crisp while saving fill rate on small GPUs.
      const size=w<=720?Math.ceil(w*.72/16)*16:w
      background.setSize(size,size*9/16)
    }
    const t=poster?7.46:time
    const pov=t>=12 && t<18
    const pose=direct(t,cameraNow,poster)
    dusk.value=poster?.035:ease(8.7,18.75,t)
    updateCity(cameraNow,t)
    act(pose,pov)
    thread(t,cameraNow,pose)
    cast(pose,t)
    dust(t,background.width)
    const from=Math.max(t>=18?18:pov?12:0,t-(poster?0:.012))
    direct(from,previous,poster)
    cameraNow.updateMatrixWorld()
    previous.updateMatrixWorld()
    view.multiplyMatrices(previous.projectionMatrix,previous.matrixWorldInverse)
    uniforms.lastView.value.copy(view).multiply(cameraNow.matrixWorld)
      .multiply(cameraNow.projectionMatrixInverse)
    uniforms.softness.value=poster?.0023:.0011+.011*(1-ease(1.37,2.52,t))+.0015*ease(24,25.22,t)
    uniforms.instant.value=t*.018
    renderer.setRenderTarget(background)
    renderer.clear()
    renderer.render(scene,cameraNow)
    renderer.setRenderTarget(null)
    renderer.clear()
    renderer.render(screen,cameraNow)
    renderer.render(hero,cameraNow)
  }
}
