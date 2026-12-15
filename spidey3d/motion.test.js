import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { direct } from './camera.js'
import { lines, lastRoof, poseAt, center } from './motion.js'
import { vec, rad } from './math.js'

test('both arms retain their lengths through the entire cut, including POV',()=>{
  const camera=new PerspectiveCamera(45,16/9,.055,1250)
  for(let f=0;f<=1800;f++){
    const t=f/60
    const pose=direct(t,camera,false)
    for(const arm of pose.arms){
      const [a,b,c]=arm.bones
      assert.ok(Math.abs(a.distanceTo(b)-.309)<1e-5,'upper arm at '+t)
      assert.ok(Math.abs(b.distanceTo(c)-.273)<1e-5,'forearm at '+t)
      if(arm.hand){
        const along=vec(0,-1).applyQuaternion(arm.hand)
        assert.ok(along.angleTo(c.clone().sub(b))<60*rad,'wrist flexion at '+t)
      }
    }
  }
})

test('the launch, swing catches, releases and impact follow continuous paths',()=>{
  for (const t of [4.5,6,9,21,24.5]){
    const a=center(t-.0001), b=center(t), c=center(t+.0001)
    assert.ok(a.distanceTo(b)<.003 && b.distanceTo(c)<.003,'trajectory at '+t)
  }
  for(const {fire,release,hand} of lines){
    const camera=new PerspectiveCamera(45,16/9,.055,1250)
    const grip=t=>direct(t,camera,false).arms.find(a=>a.side===hand).grip
    assert.ok(grip(fire+.024)<-.85,'web gesture at '+fire)
    assert.ok(Math.abs(grip(release-.16))<.32,'closed grip before '+release)
  }
})

test('bracing hand locks to the roof while both boots settle',()=>{
  const planted=poseAt(24.8).arms[0].bones[2]
  assert.ok(Math.abs(planted.y-lastRoof-.096)<.001)
  for(let frame=1481;frame<=1495;frame++){
    const pose=poseAt(frame/60)
    assert.ok(pose.arms[0].bones[2].distanceTo(planted)<.001)
    for(const leg of pose.legs) assert.ok(Math.abs(leg.bones[2].y-lastRoof-.085)<.002)
  }
})
