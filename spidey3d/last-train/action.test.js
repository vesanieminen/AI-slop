import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { action } from './action.js'
import { scales } from './actor.js'
import { direct } from './direction.js'
import { prepareHands } from './hands.js'
import { rad,vec } from '../math.js'

const orient=prepareHands()
const near=(x,y,note)=>assert.ok(Math.abs(x-y)<1e-5,note)

test('all six performers keep their proportions throughout the minute',()=>{
  const camera=new PerspectiveCamera(38,16/9,.066,740)
  const inserts=new Set([11.274,19.736,52.61])
  const cast=new Set()
  let previous
  for(let f=0;f<=3600;f++){
    const t=f/60,a=action(t),h=a.hero
    const shot=direct(camera,t,a,false)
    const head=h.skull.clone().project(camera)
    if(!inserts.has(shot.cut)){
      assert.ok(Math.abs(head.x)<.9 && Math.abs(head.y)<.9 && Math.abs(head.z)<1,'framing at '+t)
    }
    for(const [name,size] of Object.entries(scales)){
      const pose=a[name]
      if(!pose)continue
      cast.add(name)
      for(const {bones:[s,m,w]} of pose.arms){
        near(s.distanceTo(m),.309*size,name+' upper arm at '+t)
        near(m.distanceTo(w),.273*size,name+' forearm at '+t)
      }
      for(const {bones:[p,k,b]} of pose.legs){
        near(p.distanceTo(k),.45*size,name+' thigh at '+t)
        near(k.distanceTo(b),.448*size,name+' shin at '+t)
      }
    }
    orient(t,h)
    previous=h.arms.map((arm,i)=>{
      const {hand,bones:[,m,w],plant,ground}=arm
      if(plant>0)hand.slerp(ground,plant)
      const flexion=vec(0,-1).applyQuaternion(hand).angleTo(w.clone().sub(m))
      assert.ok(flexion<60*rad,'wrist flexion at '+t)
      if(previous&&t!==34&&t!==46){
        assert.ok(previous[i].angleTo(hand)<31*rad,'sudden wrist roll at '+t)
      }
      return hand
    })
  }
  assert.equal(cast.size,6)
})

test('palms and boots stay planted as the torso absorbs the landing',()=>{
  for(const [start,end] of [[3,3.39],[9.87,9.87],[16.36,16.36],[22.58,22.58],
      [29.93,29.93],[34.51,34.51],[41.38,41.38],[57,57.54]]){
    const floor=start===57?2.316:0
    const landing=action(start).hero
    for(let i=0;i<=(end-start)*120;i++){
      const pose=action(start+i/120).hero
      const arm=pose.arms[0]
      near(arm.plant,1,'contact')
      near(arm.bones[2].y,floor+.096,'palm height')
      near(arm.bones[2].distanceTo(landing.arms[0].bones[2]),0,'palm slip')
      for(const [j,l] of pose.legs.entries()){
        near(l.bones[2].y,floor+.085,'boot height')
        near(l.bones[2].distanceTo(landing.legs[j].bones[2]),0,'boot slip')
      }
    }
  }
})

test('parries meet the other hand and kicks reach their marks',()=>{
  for(const [t,name] of [[6.01,'bolt'],[23.546,'atlas']]){
    const a=action(t)
    assert.ok(a.hero.arms[1].bones[2].distanceTo(a[name].arms[0].bones[2])<.06)
  }
  for(const [t,i,name,target] of [[7.535,0,'bolt','skull'],[9.546,1,'bolt','skull'],
      [29.194,1,'atlas','skull'],[38.145,0,'wisp','shoulders']]){
    const a=action(t)
    assert.ok(a.hero.legs[i].bones[2].distanceTo(a[name][target])<.17)
  }
})

test('all web launches match the finger gesture, with paired catches and a rescue',()=>{
  const casts=new Set()
  for(let f=0;f<=3600;f++){
    const t=f/60,a=action(t)
    for(const {start,i,amount} of a.ropes){
      if(t<start+.032){
        assert.ok(a.hero.arms[i].grip<-.98,'cast at '+start)
        casts.add(start)
      }
      assert.ok(amount>=0&&amount<=1)
    }
    if(t>=46)assert.ok(a.wisp.p.y>-22,'rescue clears the water')
  }
  assert.equal(casts.size,15)
  for(const t of [17.36,30.77,49.51,52.02]){
    const {ropes}=action(t)
    assert.equal(new Set(ropes.map(line=>line.i)).size,2)
  }
})
