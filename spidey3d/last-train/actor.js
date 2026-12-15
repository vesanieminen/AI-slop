import {vec,rot,offset,blend,solve,track,ease,clamp,mix} from '../math.js'

const {sin,cos,PI}=Math
// All measurements are in metres before scaling the opponents. For each pose,
// author two reaches relative to the shoulders and two feet relative to the
// pelvis. Solve elbows and knees AFTER blending. The bones never interpolate
// through one another or change length to meet a target.
const guard=[.17,.01,.34,.12,.15,-.09,.46,.12]
const wide=[.26,-.69,.27,0,.24,-.69,-.27,0]
const tucked=[.26,.06,.22,14,.21,-.37,-.31,38]
const fly=[.59,-.06,-.12,.92,.57,.15,.13,.86]
const rest=[.145,-.537,.084,.32,.11,-.54,-.007,.39]
const brace=[.33,-.36,.32,.86,.27,-.28,-.35,.49]
const ready=[.253,-.16,.378,.42,.18,-.045,.324,.24]
const release=[.37,-.39,-.07,.82,.22,-.27,.41,.66]
const sprint=[.13,.14,.317,.26,.215,-.32,-.328,.37]
const fall=[.5,.288,-.071,.91,.35,.27,.39,.88]
function mirror(arr){return [...arr.slice(4),...arr.slice(0,4)]}
// Body keys are pitch, twist, side lean, head pitch and head yaw.
// Positive reach is outward on either side. Grip -1 is the web gesture.
const shapes={
  idle:[[4,-11,2,-3,6],rest,[.176,-.79,.16,0,.2,-.79,-.193,0]],
  watch:[[2,-9,3,-4,12],[.095,-.561,.052,.11,.086,-.548,.122,.15],
    [.24,-.834,.153,0,.196,-.834,-.174,0]],
  guard:[[13,-23,6,-9,21],guard,wide],
  boxer:[[19,23,-7,-13,-18],mirror(guard),mirror(wide)],
  ninja:[[21,26,-9,-18,-19],ready,[.33,-.53,.39,0,.31,-.53,-.42,0]],
  coil:[[51,-22,13,-37,16],brace,[.33,-.323,.48,0,.42,-.323,-.438,0]],
  land:[[77,12,11,-52,-8],[.17,-.55,.09,1,.48,-.028,-.319,.83],
    [.422,-.308,.345,0,.37,-.308,-.39,0]],
  perch:[[47,2,0,-36,-5],[.09,-.54,.12,.93,.1,-.53,.106,.91],
    [.246,-.266,.235,0,.251,-.266,.087,0]],
  hang:[[0,-8,0,9,13],[.06,-.44,.274,.54,.106,-.41,.295,.58],
    [.036,-.74,.048,26,.046,-.77,.057,19]],
  dive:[[62,-4,7,-46,-6],fly,[.27,-.395,.35,18,.17,-.8,-.25,44]],
  soar:[[25,10,6,-23,-14],fly,[.26,-.324,.29,39,.2,-.75,-.39,45]],
  flip:[[32,-6,-5,18,3],[.18,-.37,.23,.26,.22,-.4,.15,.38],tucked],
  tuck:[[19,22,-9,-21,-21],brace,mirror(tucked)],
  stretch:[[-19,7,9,2,2],fall,[.224,-.65,.311,17,.174,-.631,-.456,51]],
  leap:[[24,-22,-9,-27,23],[.38,-.3,-.24,.8,.21,.39,.32,.72],
    [.28,-.724,-.41,38,.22,-.11,.327,17]],
  run:[[23,-12,7,-15,13],sprint,wide],
  jab:[[29,-39,12,-18,32],[.103,.04,.5,.006,-.08,.063,.583,0],wide],
  cross:[[31,43,-6,-18,-33],[-.07,.064,.58,0,.11,-.11,.329,.1],mirror(wide)],
  smash:[[43,23,-15,-24,-13],[.035,-.47,.343,0,.42,.06,-.4,.24],
    [.233,-.43,.44,0,.216,-.43,-.533,7]],
  wind:[[-23,-28,3,18,19],[.156,.45,-.04,.02,.17,.46,-.14,.02],wide],
  block:[[-6,31,8,2,-25],[.03,.22,.33,.2,-.12,.295,.285,.28],wide],
  duck:[[55,13,-29,-24,-8],mirror(brace),[.39,-.326,.41,0,.31,-.326,-.51,0]],
  evade:[[-38,-9,-19,34,11],[.31,-.36,-.227,.8,.36,-.334,.28,.7],wide],
  hurt:[[-28,23,17,-16,-11],[.46,-.26,.22,.36,.4,-.17,-.14,.52],mirror(wide)],
  blown:[[-28,-11,12,-7,11],fly,[.19,-.461,.56,22,.31,-.585,.182,32]],
  pinned:[[-4,0,0,19,-6],[.51,.246,.07,.63,.534,.186,.06,.81],
    [.31,-.634,.08,17,.21,-.69,.05,12]],
  slump:[[43,11,-7,23,-9],rest,[.18,-.39,.46,0,.34,-.39,-.46,0]],
  sidekick:[[-33,23,25,26,-23],[.33,.17,.27,.32,.43,.06,-.25,.25],
    [.255,-.515,-.34,42,.059,.175,.94,-5]],
  highkick:[[-19,-23,-23,19,14],[.53,-.18,.15,.4,.19,.16,.37,.09],
    [.11,.43,.87,-12,.237,-.636,-.211,14]],
  recoil:[[-8,4,0,9,-7],ready,[.27,-.23,.482,13,.217,-.711,-.254,31]],
  vault:[[7,19,0,-17,-14],[.134,.58,.0,.98,.17,.39,.33,.92],
    [.2,-.33,.77,24,.208,-.641,-.39,28]],
  shot:[[15,-24,-9,-12,25],[.33,-.286,.177,.66,.057,.135,.58,-1],wide],
  shotL:[[9,30,9,-18,-20],[.057,.135,.58,-1,.316,-.273,.156,.68],mirror(wide)],
  drag:[[-17,-19,1,16,16],[.056,-.03,.463,.1,-.065,.07,.564,.08],wide],
  yank:[[-29,36,-9,25,-35],[.27,-.28,-.295,.31,.16,-.28,.092,0],mirror(wide)],
  twins:[[-7,-1,1,-17,0],[.44,.27,.29,-1,.44,.27,.29,-1],wide],
  pull:[[35,1,0,-24,3],[-.15,-.24,.35,.04,-.15,-.2,.39,.04],
    [.376,-.38,.13,0,.35,-.38,-.2,0]],
  swing:[[-5,-27,11,-11,15],[.468,-.318,-.096,.62,.074,.57,.12,.045],tucked],
  catch:[[9,1,2,-27,0],[.34,.473,.1,.05,.33,.45,.2,.04],tucked],
  diveShot:[[1,-4,-1,-21,3],[.36,.43,.1,-1,.36,.43,.1,-1],tucked],
  recover:[[-10,9,6,6,-7],[.19,-.36,.293,.8,.43,-.035,-.27,.8],
    [.297,-.535,.254,0,.238,-.535,-.46,8]]
}

export const scales={hero:1,bolt:1.028,atlas:1.166,wisp:.98,ash:.992,pine:1.049}
export function actor(id,keys) {
  const size=scales[id]
  // [time,x,hip height,z,heading,pose,whole-body somersault,bank,look]
  const at=track(keys.map(([t,x,y,z,yaw,style,pitch=0,roll=0,gaze=0])=>{
    const stance=shapes[style]
    if(!stance) throw Error(style)
    return [t,x,y,z,yaw,pitch,roll,gaze,...stance.flat(),style==='run'?1:0,
      style==='land'||style==='perch'?1:0,style==='perch'?1:0]
  }))
  // Integrate distance in the body's travel direction. Forward is vertical
  // on the maintenance shaft. Lateral steps still have a walking cadence.
  const start=keys[0][0],rate=24
  const path=[0]
  let last=at(start)
  for(let i=1;i<=Math.ceil((keys.at(-1)[0]-start)*rate);i++){
    const row=at(start+i/rate)
    const delta=vec(row[0]-last[0],row[1]-last[1],row[2]-last[2])
    const dir=vec(0,0,1).applyQuaternion(rot(row[4],row[3],row[5]))
    const stride=id==='atlas'&&start+i/rate<20.39?.654:1.101
    path.push(path[i-1]+Math.max(Math.abs(delta.dot(dir)),.6*delta.length())*PI/(stride*size))
    last=row
  }
  const marks=keys.filter((k,i)=>k[5]==='land'&&keys[i-1]?.[5]!=='land')
  return function sample(t,options={}){
    const values=at(t)
    const [x,y,z,yaw,pitch,roll,gaze,bow,twist,lean,nod,turn]=values
    const p=vec(x,y,z),run=values[28]
    const breath=.004*sin(t*4.6+.7*y)
    const stepIndex=clamp((t-start)*rate,0,path.length-1)
    const k=Math.min(path.length-2,Math.floor(stepIndex))
    const phase=mix(path[k],path[k+1],stepIndex-k)
    const walk=options.walk||0, stride=clamp(run+walk)
    const sway=sin(phase)*(19*run+7*walk)
    if(id==='atlas')p.y-=(1.318-size)*Math.min(.83,y/1.318)
    p.y-=run*.046*cos(phase*2)+walk*(.026*cos(phase*2)+.052)
    const grounded=ease(.17,.95,cos(pitch*PI/180))*(1-(options.wall||0))
    const bracing=clamp(values[29])*grounded
    const anchor=bracing&&marks.length?marks.reduce((a,b)=>Math.abs(a[0]-t)<Math.abs(b[0]-t)?a:b):null
    if(bracing>0&&options.floor!=null){
      p.y=mix(p.y,options.floor+.369+.003*sin(t*7),bracing)
    }
    const forward=rot(pitch,yaw,roll)
    const hips=forward.clone().multiply(rot(.39*bow,-twist*.18-.42*sway,lean*.37))
    const chest=forward.clone().multiply(rot(bow+110*breath,twist*.85+sway,lean))
    const spine=blend(hips,chest,.5)
    const from=(v,q,a,b,c)=>offset(v,q,a*size,b*size,c*size)
    const waist=from(p,hips,0,.131,0)
    const ribs=from(waist,spine,0,.16,.003)
    const shoulders=from(ribs,chest,0,.179+breath,0)
    const neck=from(shoulders,chest,0,.086,.011)
    const head=chest.clone().multiply(rot(nod+2*sin(6*t),turn+gaze,-lean*.37))
    const skull=from(neck,blend(chest,head,.74),0,.136,.024)
    const legs=[],arms=[]
    for(const [i,s] of [-1,1].entries()){
      const step=phase+(i?PI:0)
      const [a,b,c,heel]=values.slice(20+i*4,24+i*4)
      const hip=from(p,hips,s*.091,0,0)
      const ankle=from(p,forward,s*a,b,c)
      const swing=ease(.17,-.87,cos(step))
      const trail=sin(step)
      if(stride>0){
        const z=-(.212+.156*run)*trail*(1+.18*trail*trail)
        const height=options.wall?-.652+.275*swing
          :options.floor!=null?(options.floor-p.y)/size+.085+swing*(.104+.219*run):-.741+.332*swing
        ankle.lerp(from(p,forward,s*(.133+walk*.018),height,z),stride)
      }
      const lift=swing*(11+24*run)+trail*(7+11*run)
      const foot=forward.clone().multiply(rot(mix(heel,lift,stride),s*(17-stride*12)))
      if(anchor&&options.floor!=null){
        const planted=from(vec(anchor[1],options.floor+.085,anchor[3]),rot(0,anchor[4]),s*(i?.37:.422),0,i?-.39:.345)
        ankle.lerp(planted,bracing)
        foot.slerp(rot(0,anchor[4]+s*17),bracing)
      }
      if(options.floor!=null){
        const alignment=cos(roll*PI/180)*cos(pitch*PI/180)
        const bottom=Math.min(...[-.05,.178].map(n=>from(ankle,foot,0,-.082,n).y))
        ankle.y+=Math.max(0,options.floor-bottom)*ease(.071,.782,alignment)
      }
      if(options.wall){
        const contact=.5+.5*cos(step)
        const drive=mix(1,contact,run)
        ankle.x=mix(ankle.x,-6.304,options.wall*(.23+.77*drive))
      }
      // Keep the knee on the same side of the shin through overhead kicks.
      // A fixed forward pole would flip at the horizontal extension.
      const hinge=vec(1,0,-s*(.55+.57*values[29])).applyQuaternion(forward)
      const front=ankle.clone().sub(hip).cross(hinge).normalize()
      legs.push({bones:solve(hip,ankle,front,.45*size,.448*size),foot})
      const [out,h,f,grip]=values.slice(12+i*4,16+i*4)
      const shoulder=from(shoulders,chest,s*(id==='atlas'?.263:.203),.034*h,.04*f)
      const vector=vec(s*out,h,f)
      if(run>0) vector.lerp(vec(s*.178,-.125+.234*trail,.065+.414*trail),run)
      if(walk>0) vector.z+=.194*walk*trail
      const wrist=from(shoulder,forward,vector.x,vector.y,vector.z)
      const pole=vec(s*mix(.97,.084,ease(.086,-.27,f)),-.57,-1.03).applyQuaternion(forward)
      const plant=clamp(i?values[30]:values[29])*grounded
      let facing=yaw
      if(plant>0 && options.floor!=null){
        // Take the palm position from the point of impact, letting the
        // shoulder travel over the planted wrist as the body settles.
        const origin=anchor?vec(anchor[1],0,anchor[3]):p
        facing=anchor?anchor[4]:yaw
        const floor=from(origin,rot(0,facing),s*.092,0,.52)
        floor.y=options.floor+.096
        wrist.lerp(floor,plant)
        pole.lerp(vec(s*.236,0,-.83).applyQuaternion(forward),plant)
      }
      const aim=options[i]
      if(aim && aim.weight>0){
        const release=aim.target.clone().sub(shoulder).normalize()
        wrist.lerp(shoulder.clone().addScaledVector(release,(aim.reach||.575)*size),aim.weight)
      }
      // Keep the elbow outside the rib cage while changing guard.
      const distance=wrist.distanceTo(shoulder)/size
      if(distance<.343){
        const outward=vec(s*.16,-.297,.14).applyQuaternion(forward)
        wrist.addScaledVector(outward,(1-ease(.073,.343,distance))*size)
      }
      const bones=solve(shoulder,wrist,pole,.309*size,.273*size)
      const fingers=aim?.flick ? mix(grip,-1,aim.flick):grip
      const arm={bones,side:s,grip:fingers,plant:0,turn:mix(-47,39,clamp(-fingers*1.25+(aim?.weight||0)))}
      if(plant>0) {
        arm.plant=plant
        arm.ground=rot(-63,facing+s*9,0)
      }
      arms.push(arm)
    }
    return {p,hips,waist,spine,ribs,chest,shoulders,neck,head,skull,legs,arms,focus:options.focus||0,forward}
  }
}
