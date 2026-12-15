import { vec, rad, rot, offset, solve, blend, between, mix, clamp, ease, track } from './math.js'

const { sin, cos, sqrt, atan2, PI, exp } = Math
const g=9.81, launch=4.5, travelSpeed=10, launchSpeed=2.3
export const firstRoof = 48
export const touchdown = 24.5
const fall = 6-launch
const entrySpeed = g*fall-launchSpeed
const entryAngle = atan2(entrySpeed,travelSpeed)
const incoming = Math.hypot(entrySpeed,travelSpeed)
const entryHeight = firstRoof+.94+launchSpeed*fall-.5*g*fall*fall

// Solve the length of a line whose energy-conserving swing takes six beats.
// Parameterizing the arc by elapsed time, not angle, puts peak speed at the bottom.
function pendulum() {
  const N=512
  const times = new Float64Array(N+1)
  let length
  function integrate(radius) {
    const da=2*entryAngle/N
    for (let i=1;i<=N;i++) {
      const angle=(i-.5)*da-entryAngle
      const speed=sqrt(incoming**2+2*g*radius*(cos(angle)-cos(entryAngle)))
      times[i]=times[i-1]+radius*da/speed
    }
    return times[N]
  }
  let lo=1, hi=90
  for (let i=0;i<32;i++) {
    length=(lo+hi)/2
    if (integrate(length)<3) lo=length
    else hi=length
  }
  function angle(t) {
    let a=0, b=N
    while (b>a+1) {
      const mid=(a+b)>>1
      if (times[mid]<t) a=mid
      else b=mid
    }
    return entryAngle*(2*(a+(t-times[a])/(times[b]-times[a]))/N-1)
  }
  return { length, angle, reach:length*sin(entryAngle) }
}
const arc=pendulum()
const startZ=travelSpeed*fall
const diveZ=startZ+2*arc.reach+3*travelSpeed
const nightZ=diveZ+138
const nightY=37
const lastFlight=2.94
const endY=nightY+entrySpeed*lastFlight-.5*g*lastFlight**2
export const lastRoof=endY-.74
export const landingZ=nightZ+arc.reach*2+lastFlight*travelSpeed
export const avenueZ=diveZ
export const lines=[
  {fire:5.5, catch:6, release:9, hand:1, anchor:vec(2.4,entryHeight+arc.length*cos(entryAngle),startZ+arc.reach)},
  {fire:11.5,catch:12,release:13.6, hand:-1,anchor:vec(-15,58,diveZ+33)},
  {fire:14,catch:14.27,release:14.65,hand:1,anchor:vec(8.13,6.42,158)},
  {fire:15.5,catch:15.89,release:16.65,hand:1,anchor:vec(15,35,diveZ+96)},
  {fire:17,catch:18,release:21,hand:-1,anchor:vec(-2.7,nightY+arc.length*cos(entryAngle),nightZ+arc.reach)}
]

// A shoulder-first windup, short ballistic leap, two swings and a slowing
// aerial turn. Position and velocity agree on both sides of each main catch.
function swing(start,y,z,side,t) {
  const u=t-start
  if (u<=3) {
    const a=arc.angle(u)
    return vec(side*.84*sin(PI*u/3)**2, y-arc.length*(cos(a)-cos(entryAngle)),
      z+arc.reach+arc.length*sin(a))
  }
  const elapsed=u-3
  const d=side>0 ? elapsed : elapsed-(3.5-lastFlight)*(elapsed/3.5)**3
  return vec(0,y+entrySpeed*d-.5*g*d*d,z+arc.reach*2+travelSpeed*d)
}
const roofPath=track([
  [0,-.12,.682,-.69],[1.1,-.09,.695,-.66],[1.39,-.05,.637,-.61],
  [2.4,.03,.87,-.57],[3.55,.09,.837,-.52],[4.12,-.06,.525,-.62],
  [4.27,-.03,.494,-.57],[4.43,.017,.787,-.45],[4.5,0,.94,0],[4.56,0,1.08,.68],
])
const street=track([
  [-.36,0,40.5],[0,0,34.65],[.75,-1.85,19],[1.61,-4.21,7.56],[2.12,-3.3,5.25],
  [2.69,.55,3.98],[3.42,5.45,4.14],[4.07,5.96,9.43],[4.94,1.58,28.27],
  [5.57,-1.4,39.82],[6,0,37.31],[6.36,0,32.96]
])
export function eyePath(seconds) {
  const [x,y]=street(seconds)
  const enter=seconds*(1-ease(0,.66,seconds))
  const exit=(6-seconds)*ease(5.28,6,seconds)
  return vec(x,y,diveZ+23*seconds+13*(exit-enter))
}
function rootAt(t) {
  if (t<launch) return vec(...roofPath(t))
  if (t<6) {
    const d=t-launch
    return vec(0, firstRoof+.94+launchSpeed*d-.5*g*d*d,travelSpeed*d)
  }
  if (t<12) return swing(6,entryHeight,startZ,1,t)
  if (t<18) return eyePath(t-12)
  if (t<touchdown) return swing(18,nightY,nightZ,-1,t)
  const d=t-touchdown
  const absorb=.335*(1-exp(-18*d))
  const rise=.476*ease(.29,1.95,d)-.02*ease(2.1,2.7,d)
  const breathe=.006*sin(4.5*d)*ease(1.7,2.4,d)
  return vec(-.104*sin(PI*ease(0,1.8,d)),endY-absorb+rise+breathe,
    landingZ+.76*(1-exp(-6.9*d))-.12*ease(.34,1.54,d))
}
export function center(t) {
  const p=rootAt(t)
  if (t<launch) p.y+=firstRoof
  return p
}

// Angles in degrees, in motion order. The chest has its own pitch, twist and
// lateral flex, independent of the pelvis. The eyes pick up each target first.
const torso=track([
// time   pelvis    yaw   roll   spine  twist  side
  [0,       20,    -23,    2,    19,    14,    -6],
  [1.1,     19,    -23,    3,    17,    11,    -5],
  [1.45,    24,    -18,   -6,    17,    32,     3],
  [2.49,     4,    -15,   -4,     6,    20,     1],
  [3.58,     7,    -14,    3,     6,    -3,    -2],
  [4.18,    33,    -10,    5,    26,    -8,    -7],
  [4.47,    25,      2,   -4,     7,    12,    -6],
  [4.86,    44,     11,  -10,     3,    -4,    -4],
  [5.26,    68,      5,   -5,     6,   -13,    -4],
  [5.56,    62,     -8,  -12,     6,   -23,    -8],
  [5.98,    51,    -12,  -14,     4,   -17,    -7],
  [6.16,    47,    -10,   -9,    -4,   -15,    -5],
  [6.85,    29,      6,    3,    -5,   -12,    -4],
  [7.6,     -1,      4,    9,     5,   -18,     2],
  [8.52,   -34,    -13,   17,     9,   -10,     5],
  [9.05,   -54,    -18,   12,    10,     7,     3],
  [9.62,   -17,      1,    4,    14,    25,    -3],
  [10.33,   43,     24,  -17,    12,    17,    -9],
  [11.16,   87,     11,  -13,    10,    12,     4],
  [11.51,   79,      3,   -2,     9,    23,    11],
  [12,      49,    -11,    6,     0,     6,     6],
  [18,      53,     16,   16,     5,    19,     8],
  [18.18,   49,     13,   10,    -5,    10,     5],
  [18.91,   22,     -5,  -11,    -4,    13,    -7],
  [19.67,   -9,    -17,  -14,     7,    26,    -8],
  [20.52,  -36,      0,   -8,    10,     4,     4],
  [21,     -59,     13,    2,    10,    -8,     7],
  [21.37,  -93,     19,   11,    18,   -19,     3],
  [22.12, -233,      1,   15,    31,    -4,    -6],
  [22.82, -323,    -21,   -8,    16,    20,    -3],
  [23.38, -349,    -14,  -15,     0,    21,    -9],
  [23.94, -339,    -32,   -8,     9,    14,    -4],
  [24.42, -342,    -27,    6,    16,   -11,    -3],
  [24.69, -325,    -12,    7,    30,    35,     2],
  [24.96, -327,     -7,    5,    27,    28,     3],
  [25.44, -333,     -8,    0,    19,    15,     0],
  [26.65, -358,    -20,   -2,     4,    17,     2],
  [27.4,  -361,    -19,    1,     2,    15,     1],
  [29.99, -360,    -22,    0,     1,     7,     0]
])
const gaze=track([
  [0, -31, -8, 1],[.81,-35,-5,2],[1.03,-36,-8,2],
  [1.26,-41,32,-4],[1.52,-37,21,-3],[2.22,-7,14,3],[2.93,0,4,0],
  [3.24,10,-10,-3],[3.86,-14,9,0],[4.28,-47,15,4],[4.88,-33,1,-1],
  [5.26,-42,6,-3],[5.49,-59,28,-1],[6.02,-40,24,7],[6.36,-26,14,5],
  [7.36,-9,4,2],[8,7,18,-6],[8.65,21,32,-3],[9.46,0,2,1],
  [10,-23,-10,2],[10.92,-37,-16,3],[11.52,-58,-36,3],[12,-21,-14,3],
  [18,-52,-28,-5],[18.53,-26,-10,-2],[19.12,-8,-14,5],[20.15,13,9,5],
  [20.72,7,-4,4],[21.21,10,7,1],[21.82,24,5,-4],[22.22,18,-2,-1],
  [22.97,-21,-16,8],[23.53,7,-23,10],[24.31,-8,36,0],[24.68,-18,8,7],
  [24.98,-24,-4,2],[25.17,-53,-31,-7],[25.41,-48,-15,-6],
  [26.45,-11,2,1],[26.98,-2,-3,1],[27.2,-4,-41,5],[27.54,-2,-31,2],
  [29,-5,-26,0],[30,-3,-23,3]
])


// Thigh lift, abduction, knee flexion and toe point on each side.
const stride=track([
  [4.42,  14,12,23,29,  -23,12,15,37],
  [4.81,  37,19,65,41,  -11, 6,22,47],
  [5.26,  73,33,98,25,   -3, 5,11,45],
  [5.84, 100,27,118,12,  15,13,35,34],
  [6.27,  82,23,102,17, -11,15,28,40],
  [7.05,  51,34, 96, 7, -13,22,56,36],
  [7.66, 100,26,104,10,   7,15,67,35],
  [8.52,  97,32, 71,14,  31, 8,72,16],
  [9.18,  69,19, 17,21,  91,31,96,11],
  [9.81,  18,16, 29,24, 114,39,109,14],
  [10.4,   6,23, 71,36,  96,42,119,15],
  [10.95, 29,17, 74,33,   3, 6,23,44],
  [11.77, 77,27,110,24,  12, 4,21,43],
  [18,     8,11, 28,37,  73,28,106,14],
  [18.66, -8,12, 19,41, 101,31,122,17],
  [19.42, -4,18, 44,30,  93,18,94,12],
  [20.27, 40,13, 69,15, 103,33,65,12],
  [20.91, 72,26, 74,11,  67,23,23,34],
  [21.37,110,37,128,20,  94,24,92,16],
  [21.86,124,39,135,12, 116,33,132,22],
  [22.25,119,36,133,18,  93,31,103,24],
  [22.77, 91,41,112,23,  11,13,19,37],
  [23.49, 66,26,103, 1,  -8,22,42,26],
  [23.92, 48,24, 53, 6,   6,23,43,12],
  [24.42, 57,23, 63, 3,  14,20,39,14]
])
function leg(side,hip,body,angles,t) {
  const [lift,out,bend,point] = angles
  const q = body.clone().multiply(rot(0,side*(out*.86),side*out*.65))
  const thigh = q.clone().multiply(rot(-lift))
  const shin = q.clone().multiply(rot(-lift+bend))
  const knee = offset(hip,thigh,0,-.45,0)
  const ankle = offset(knee,shin,0,-.448,0)
  const foot = shin.multiply(rot(point))
  if (t>=4.8 && t<24.04) return {bones:[hip,knee,ankle],foot}
  const landing=t>20
  const weight=landing ? ease(24.06,24.5+(side>0?.06:0),t)
    : 1-ease(side>0?4.26:4.375,side>0?4.55:4.585,t)
  const yaw=side*(landing?34:24)
  const skid=landing ? .73*(1-exp(-6.9*Math.max(0,t-touchdown))) : 0
  const planted=landing ?
    vec(side*.258,lastRoof+.085,landingZ+skid-side*.213) :
    vec(side*.224,firstRoof+.085,-.566-side*.224)
  // Bring the landing footprint along the last part of the flight path.
  // Reaching immediately for a distant roof would straighten the knees
  // against the joint limit and cause a visible pop on impact.
  if (landing && t<touchdown) planted.add(center(t)).sub(center(touchdown))
  // Drive off the ball of the foot before the toe leaves the coping.
  const heel=landing ? 0 : ease(4.21,4.49,t)*(side===1?.71:.37)
  planted.y+=sin(heel)*.181
  const target=between(ankle,planted,weight)
  const pole=between(offset(vec(),q,0,0,1),vec(side*(landing?1.13:.78),0,1),weight)
  const boot=blend(foot,rot(heel/rad,yaw),weight)
  if(!landing && t>4.21) {
    const toe=vec(0,-.077,.181).applyQuaternion(boot)
    target.y=Math.max(target.y,firstRoof-toe.y)
  }
  return {bones:solve(hip,target,pole,.45,.448),foot:boot}
}

// Hand direction in chest space, elbow bend, grip. A negative grip is the
// two-finger web gesture, zero a fist, one an open palm.
const reach=track([
  [0,   .35,-.73,.3,36,.25,  .55,-.77,.16,39,.36],
  [1.35,.49,-.71,.15,49,.33, .49,-.74,.35,58,.61],
  [2.4, .327,-.96,.14,17,.41,  .26,-.95,.11,19,.61],
  [3.7, .31,-.92,.1, 23,.33, .34,-.88,.27,44,.57],
  [4.105,.47,-.28,-.85,13,.83,.5,-.35,-.82,21,.78],
  [4.505,.66,-.3,.49,71,.55,  .42,.1,.79,74,.43],
  [4.9, .88,-.08,.15,21,1,   .84,.32,.5,20,1],
  [5.23,.9,-.21,.06,14,.91,  .7,.43,.45,75,.59],
  [5.51,.7,-.64,-.25,18,.91, .42,.72,.4,9,-1],
  [5.76,.81,-.6,-.2,25,.85,  .36,.77,.3,9,.03],
  [6.6, .86,-.52,.1,19,.61,  .3,.75,.3,18,0],
  [7.6, .58,-.88,.07,21,.37, .1,.9,.22,14,0],
  [8.5, .47,-.95,.28,51,.23, .42,.83,.5,27,0],
  [9,   .579,-.62,.68,54,.52,  .38,1,.28,29,.26],
  [9.29,.49,.21,.94,36,.79, .58,.84,.21,18,.96],
  [9.85,.89,.45,.29,14,1,   .79,.45,-.27,21,.9],
  [10.4,.74,.18,.52,27,.73, .68,-.46,-.43,29,.76],
  [11.21,.38,.27,.87,86,.65, .71,-.68,.22,31,.49],
  [11.5,.46,.85,.39,11,-1,  .82,-.5,-.29,12,1],
  [11.79,.16,.84,.4,14,.1,  .87,-.37,-.35,22,.86],
  [18,  .41,.81,.39,15,.07, .82,-.42,-.22,17,.9],
  [18.77,.26,.88,.42,8,0,   .65,-.62,.11,19,.53],
  [19.35,.25,.89,.11,11,0,  .36,-.9,.26,28,.46],
  [20.4, .39,.73,.42,25,0,  .56,-.52,.81,68,.22],
  [21,  .3,.96,.29,24,.21,  .55,-.11,.84,36,.6],
  [21.45,.43,.08,.91,51,.6, .73,-.22,.91,41,.63],
  [21.96,.49,-.71,.58,73,.34, .66,-.54,.64,83,.28],
  [22.45,.74,-.55,.65,48,.63, .66,-.65,.42,55,.6],
  [23.16,.93,.12,.02,22,.92,  .83,.54,.11,19,.9],
  [23.76,.78,-.31,.53,29,.75, .86,-.32,-.33,26,.76],
  [24.33,.24,-.58,.85,19,.78, .61,-.58,-.44,25,.81],
  [24.66,.25,-.61,.71,29,.9,  .94,-.39,-.52,20,.89],
  [25.32,.04,-.48,.91,28,.83, .78,-.52,-.47,28,.56],
  [25.72,.65,-.31,.91,37,.63, .49,-.74,-.31,38,.44],
  [26.41,.4,-.92,.13,23,.48,  .29,-.89,.32,35,.44],
  [27.18,.29,-.94,.18,21,.1,  .37,-.93,.11,27,.15],
  [30,  .34,-.92,.17,22,.16,  .3,-.93,.12,24,.1]
])
export function tetherAt(t,side) {
  return lines.find(w=>w.hand===side && t>w.fire-.36 && t<w.release+.46)
}
function arm(side,shoulder,chest,angles,t) {
  const [out,y,z,bend,grip] = angles
  const direction=vec(side*out,y,z).applyQuaternion(chest).normalize()
  const backReach=ease(.24,-.28,z)
  const pole=vec(side*mix(.9,.06,backReach),-.79,-.83).applyQuaternion(chest)
  const tether=tetherAt(t,side)
  let flex=bend
  if (tether) {
    const {fire,catch:catchTime,release,anchor}=tether
    const weight=ease(fire-.37,fire+.04,t)*(1-ease(release,release+.46,t))
    const pull=anchor.clone().sub(shoulder).normalize()
    direction.lerp(pull,weight*.945).normalize()
    const pulse=exp(-(((t-catchTime-.11)/.099)**2))
    flex=mix(flex,10+24*pulse+14*ease(release-.53,release,t),weight)
  }
  const length=sqrt(.309**2+.273**2+2*.309*.273*cos(flex*rad))
  const target=shoulder.clone().addScaledVector(direction,length)
  // The right hand passes inside the raised knee. Brace the palm, then
  // lift the heel of the hand and let the fingertips leave the roof last.
  const plant=side===-1?ease(24.25,24.61,t)*(1-ease(25.04,25.57,t)):0
  if (plant>0) {
    target.lerp(vec(-.095,lastRoof+.096,landingZ+1.106),plant)
    pole.lerp(vec(.19,.07,-.97),plant)
  }
  const bones=solve(shoulder,target,pole,.309,.273)
  const lock=tether ? ease(tether.fire-.32,tether.fire-.024,t)*
    (1-ease(tether.release+.009,tether.release+.51,t)) : 0
  // Supination to shoot, pronation to close the grip. A relaxed hand hangs
  // with the thumb forward. Do not let the arm's pole steer the wrist roll.
  const turn=mix(-58+10*grip,33,lock)
  return {bones,grip,plant,side,turn}
}
export function poseAt(t) {
  const p=center(t)
  const [pitch,yaw,roll,bow,twist,lean]=torso(t)
  const breathing=(1-ease(3.21,4.14,t)+ease(25.78,26.35,t))*sin(3.12*t)
  const hips=rot(pitch,yaw,roll)
  const chest=hips.clone().multiply(rot(bow+.72*breathing,twist,lean-.47*breathing))
  const spine=blend(hips,chest,.5)
  const waist=offset(p,hips,0,.131,0)
  const ribs=offset(waist,spine,0,.16,.003)
  const shoulders=offset(ribs,chest,0,.179+.003*breathing,0)
  const neck=offset(shoulders,chest,0,.086,.011)
  const head=chest.clone().multiply(rot(...gaze(t)))
  const skull=offset(neck,blend(chest,head,.74),0,.136,.024)
  const limbs=stride(t), hands=reach(t)
  const legs=[], arms=[]
  for (const [i,side] of [-1,1].entries()) {
    const hip=offset(p,hips,side*.091,0,0)
    legs.push(leg(side,hip,hips,limbs.slice(i*4,i*4+4),t))
    const shoulder=offset(shoulders,chest,.203*side,.028*hands[5*i+1],.023*hands[5*i+2])
    arms.push(arm(side,shoulder,chest,hands.slice(i*5,i*5+5),t))
  }
  const focus=ease(.85,1.08,t)*(1-ease(1.37,1.74,t)) + ease(24.77,25.05,t)*(1-ease(25.4,26,t))
  return {p,hips,waist,spine,ribs,chest,shoulders,neck,head,skull,legs,arms,focus}
}
