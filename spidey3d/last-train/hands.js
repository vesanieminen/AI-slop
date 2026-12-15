import { Quaternion } from 'three'
import { wristRotation } from '../figure.js'
import { vec, rad, clamp } from '../math.js'
import { action } from './action.js'

// The IK elbow plane can roll rapidly during a guard change. Filter the hand
// frame separately from the wrist position, which must stay attached to the
// forearm. Precompute at a fixed rate so seeking and slow motion are identical.
const hz=60
export function prepareHands(){
  const raw=[[],[]],smooth=[[],[]]
  for(let f=0;f<=60*hz;f++){
    const {hero}=action(f/hz)
    for(const i of [0,1])raw[i].push(wristRotation(hero.arms[i]))
  }
  for(const i of [0,1]){
    for(let f=0;f<raw[i].length;f++){
      // Hemisphere-align neighboring samples before taking a weighted mean.
      // Reset the filter at each change of coordinates.
      const lo=f<34*hz?0:f<46*hz?34*hz:46*hz
      const hi=f<34*hz?34*hz-1:f<46*hz?46*hz-1:60*hz
      let x=0,y=0,z=0,w=0,sign=1,previous
      for(let j=-5;j<=5;j++){
        const q=raw[i][clamp(f+j,lo,hi)]
        if(previous && previous.dot(q)<0)sign=-sign
        const weight=sign*Math.exp(-j*j/9)
        x+=q.x*weight
        y+=q.y*weight
        z+=q.z*weight
        w+=q.w*weight
        previous=q
      }
      smooth[i].push(new Quaternion(x,y,z,w).normalize())
    }
  }
  return (t,hero)=>{
    const frame=t*hz,l=Math.floor(frame)
    const r=(l+1===34*hz || l+1===46*hz || l===60*hz)?l:l+1
    for(const [i,arm] of hero.arms.entries()){
      const q=smooth[i][l].clone().slerp(smooth[i][r],frame-l)
      const axis=vec(0,-1).applyQuaternion(q)
      const forearm=arm.bones[2].clone().sub(arm.bones[1]).normalize()
      const angle=forearm.angleTo(axis)
      const limit=58*rad
      if(angle>limit){
        const correction=new Quaternion().setFromUnitVectors(axis,forearm)
        q.premultiply(new Quaternion().slerp(correction,1-limit/angle))
      }
      arm.hand=q
    }
  }
}
