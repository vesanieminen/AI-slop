import { Matrix4,Quaternion } from 'three'
import { vec, cross, rot, rad, ease, solve, track, mix, between } from './math.js'
import { eyePath, poseAt, tetherAt } from './motion.js'

// Camera dolly in cylindrical coordinates about the pelvis. Distances are
// metres. Each row specifies time, azimuth, radius, elevation, aim height,
// vertical field of view, roll, off-axis framing and head tracking weight.
const day=track([
  [0,    -23,.73,.583,.48,30,-3, .035,1],
  [.97,  -11,.645,.565,.48,27,-1,.092,1],
  [1.32,    1,.849,.628,.52,34, 2,-.05,.94],
  [2.41,   27,2.76,.46,.046,46, 0,-.04,.03],
  [3.65,   53,3.32,.42,.04,41, 5,-.106,0],
  [4.23,   68,3.01,.36,.065,40,4,-.14,0],
  [4.79,   74,3.57,.79,.087,48,-1,-.114,0],
  [5.51,   38,2.96,1.12,.124,44,-9,.027,0],
  [6.05,   24,3.42,.84,.16,48,-12,.064,0],
  [6.77,   -2,3.8,.34,.15,46,-7,.082,0],
  [7.6,   -39,3.09,-.52,.19,47,5,.018,0],
  [8.52,  -74,3.72,-.83,.08,44,12,.115,0],
  [9.07,  -88,5.17,-.76,.04,49,10,.149,0],
  [9.86,  -65,4.49,.78,.04,43,-5,.118,0],
  [10.8,  -22,3.85,2.86,.01,49,-16,-.062,0],
  [11.63, -49,2.35,1.82,.15,51,-19,-.068,.3],
  [12,    -73,1.18,.73,.02,59,-14,-.031,.54]
])
const night=track([
  [18,  151,3.52,1.34,.08,47,13,-.101,0],
  [18.8,124,3.61,.71,.22,46,9,-.145,0],
  [19.5, 85,4.17,.23,.145,45,-3,-.094,0],
  [20.4, 46,3.67,-.76,.16,44,-11,-.04,0],
  [21.21, 6,3.68,-1.25,0,45,-9,.023,0],
  [22.1,-40,2.68,-.58,-.06,42,2,.031,0],
  [23.06,-76,4.16,.98,.04,48,13,.104,0],
  [23.95,-51,4.33,1.57,.035,47,9,.087,0],
  [24.42,-27,3.08,.38,.085,43,0,.026,0],
  [24.68,-12,2.68,-.015,.139,41,-2,0,.03],
  [25.32,  1,2.72,.092,.146,41,-4,.04,.066],
  [26.47,  8,3.21,.28,.025,42,-2,.116,.018],
  [27.33, 17,3.34,.18,.05,41,-1,.186,0],
  [28.2,  18,3.23,.155,.048,42,-2,.215,0],
  [30,    14,3.13,.14,.039,42,-3,.217,0]
])
const bank=track([
  [0,5,0],[.71,12,0],[1.68,6,2],[2.65,-13,4],[3.32,-6,3],
  [3.88,11,0],[4.65,15,-2],[5.3,1,1],[6,-7,4]
])

function firstPerson(t,camera) {
  const u=t-12
  const p=eyePath(u)
  const [roll,bias]=bank(u)
  const look=eyePath(u+.32).sub(eyePath(u-.18))
  const extent=Math.max(.15,Math.min(6,u+.32)-Math.max(0,u-.18))
  look.y=look.y*.79+Math.tan(bias*rad)*extent*23
  look.x*=.76
  camera.position.copy(p)
  camera.lookAt(p.clone().add(look))
  camera.rotateZ(roll*rad)
  camera.fov=69+10*ease(.72,2.14,u)-11*ease(3.88,5.96,u)
  camera.updateProjectionMatrix()
  const arms=[]
  for(const side of [-1,1]){
    const tether=tetherAt(t,side)
    const s=-side
    let extension=0, shot=0, hold=0
    if(tether){
      const {fire,release}=tether
      extension=ease(fire-.26,fire-.015,t)*(1-ease(release,release+.32,t))
      shot=ease(fire-.15,fire+.018,t)*(1-ease(fire+.124,fire+.28,t))
      hold=ease(fire+.12,fire+.46,t)*(1-ease(release-.08,release+.14,t))
    }
    const bob=Math.sin(6.7*t+side)
    const shoulder=vec(s*.195,-.202,.113)
    const wrist=vec(s*(.407+.015*bob),-.404+.021*bob,-.252-.043*bob)
    const reach=vec(s*(.177+.094*hold),.033+.032*hold+.015*bob,-.392+.042*hold)
    wrist.lerp(reach,extension)
    // An outward elbow keeps both upper arms behind the eye point. The
    // thumbs turn out for the web shot and over as the line goes taut.
    const bones=solve(shoulder,wrist,vec(s*.76,-1,.031),.309,.273)
    const forearm=bones[2].clone().sub(bones[1]).normalize()
    const dorsal=vec(side*.42,-1,-.21)
    const thumb=cross(forearm,dorsal).normalize()
    const axes=new Matrix4().makeBasis(thumb.clone().negate(),forearm.clone().negate(),cross(thumb,forearm).normalize())
    const hand=camera.quaternion.clone().multiply(new Quaternion().setFromRotationMatrix(axes))
    hand.multiply(rot(-7-49*shot,-side*(39*(1-extension)+104*hold),side*5))
    for(const bone of bones) bone.applyQuaternion(camera.quaternion).add(p)
    const letGo=tether?ease(tether.release-.071,tether.release+.069,t):0
    const grip=mix(.85,letGo*.92-shot,extension)
    arms.push({side,bones,grip,hand,turn:0,plant:0})
  }
  return {arms}
}

export function direct(t,camera,poster) {
  camera.clearViewOffset()
  if(!poster && t>=12 && t<18) return firstPerson(t,camera)
  const pose=poseAt(t)
  const [angle,radius,dy,aim,fov,tilt,pan,face]=poster ?
    [9,2.94,-.65,.21,45,-16,.20,0] : t<12?day(t):night(t)

  const impact=t-24.5
  const recoil=impact>0 ? Math.sin(impact*43)*Math.exp(-impact*10)*.092 : 0
  const target=between(pose.p.clone().add(vec(0,aim,0)),pose.skull,face)
  // Follow the face across its small lateral arc in the close-up.
  const orbit=pose.p.clone().lerp(pose.skull,face)
  camera.position.set(orbit.x+Math.sin(rad*angle)*radius,pose.p.y+dy+recoil,
    orbit.z+Math.cos(rad*angle)*radius)
  camera.lookAt(target)
  camera.rotateZ((tilt+recoil*8)*rad)
  camera.fov=fov
  camera.setViewOffset(1600,900,-pan*1600,0,1600,900)
  return pose
}
