import * as T from 'three'
import { ball, box, shape, rod, group, metal, paint, bake } from './materials.js'
import { vec,between,randomSeed } from '../math.js'
import { finish } from './surfaces.js'
import { scales } from './actor.js'

const {sin,cos,PI}=Math
const alloy=metal(0x9ca5ab,.36,.83)
const dark=finish(metal(0x232332,.58,.066),'hide',.49)
const sole=finish(paint(0x918989),'hide',.377)
const eye=paint(0xaea49a,.31),iris=paint(0x201818,.18)
const brow=paint(0x191319,.79)
const down=vec(0,-1)
const outfits={
  bolt:  [0x11858c,0x29354a,0xd1936c,0x102630,0x8dd9bc],
  atlas: [0xb96818,0x282731,0x834326,0x4d3025,0xe9aa38],
  wisp:  [0xae2053,0x281e34,0x9d5537,0x2a1325,0xe0b7a3],
  ash:   [0x725390,0x1e243d,0xc28b6a,0x181829,0xb5a6eb],
  pine:  [0x57784d,0x2b3135,0x7d442f,0x22211b,0xcae493]
}

// Tailor each garment as elliptical cross-sections. Different radii at the
// bicep, cuff, knee and calf hold the silhouette while the fabric folds.
function loft(parent,mat,rows,wrinkle=.003,n=18){
  const pos=[],uv=[],index=[]
  const start=rows[0][0],height=rows[rows.length-1][0]-start
  for(const [j,[y,rx,rz,z=0,x=0]] of rows.entries()){
    for(let i=0;i<=n;i++){
      const a=i*PI*2/n-PI
      const r=wrinkle*(.44*sin(5*a+11*y)+.67*cos(7*a-3*y)+.61*sin(j*3.49+2*a))
      pos.push(x+sin(a)*(rx+r),y+wrinkle*sin(3*a+j),z+cos(a)*(rz+r))
      uv.push(i/n,(y-start)/height)
      const k=j*(n+1)+i
      if(i<n&&j>0)index.push(k-n-1,k-n,k,k-n,k+1,k)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(index)
  geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.computeVertexNormals()
  return shape(parent,geo,mat)
}
// Skin shares a small set of linear pore and oil maps. Low-frequency red
// variation is carried by the albedo, never baked into the light or shadows.
let pores
function complexion(color) {
  if(!pores){
    const n=128,rand=randomSeed(2738)
    const dye=[],micro=[],gloss=[]
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const flush=sin(x*PI*.046875)*cos(y*PI*.078125)*.6+.4*sin((x+y)*PI*.125)
      const t=rand(0,11)
      dye.push(245-t+flush*5,238-t-flush*10,240-t-flush*8,255)
      micro.push(128+rand(-19,19),128+rand(-19,19),253,255)
      gloss.push(0,rand(111,166)-flush*14,0,255)
    }
    function map(data){
      const texture=new T.DataTexture(new Uint8Array(data),n,n)
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.magFilter=T.LinearFilter
      texture.minFilter=T.LinearMipmapLinearFilter
      texture.generateMipmaps=true
      texture.needsUpdate=true
      return texture
    }
    pores={map:map(dye),normalMap:map(micro),roughnessMap:map(gloss)}
  }
  return metal(color,1,0,pores)
}
function face(parent,id,skin,hat,cloth,accent) {
  const bulky=id==='atlas'
  const f=group(parent)
  loft(f,skin,[
    [-.124,.016,.024,.041],[-.105,.056,.059,.045],[-.083,.065,.083,.027],
    [-.052,.078,.093,.017],[-.031,.083,.103,.007],[-.016,.087,.104,.001],
    [.006,.086,.099,-.001],[.018,.087,.107,.002],[.051,.086,.106],
    [.086,.081,.098,-.009],[.117,.054,.064,-.018],[.131,.002,.003,-.018]
  ],0,28)
  for(const s of [-1,1]){
    ball(f,skin,s*.085,-.008,-.008,.013,.028,.017)
    const socket=ball(f,brow,s*.034,.001,.096,.026,.0087,.0049)
    socket.rotation.y=s*.37
    socket.rotation.z=s*.091
    const lens=ball(f,eye,s*.034,.001,.0978,.022,.0057,.0047)
    lens.rotation.y=s*.37
    ball(f,iris,s*.031,.001,.1032,.0061,.0058,.0027)
    const arch=ball(f,brow,s*.036,.0134,.102,.03,.0058,.004)
    arch.rotation.y=s*.429
    arch.rotation.z=s*.157
    ball(f,skin,s*.012,-.028,.116,.01,.008,.01)
    if(id==='bolt'||bulky)box(f,accent,s*.086,-.013,.003,.008,.018,.036,.003)
  }
  ball(f,skin,0,-.013,.109,.012,.026,.016).rotation.x=-.5
  ball(f,skin,0,-.025,.123,.012,.009,.011)
  if(id!=='atlas'){
    // A cloth face covering sits below the eyes. Two folds meet at the bridge.
    loft(f,hat,[[-.156,.067,.071,.011],[-.131,.074,.08,.019],
      [-.102,.071,.084,.035],[-.077,.08,.097,.025],[-.066,.084,.109,.017],
      [-.058,.083,.104,.015],[-.047,.086,.101,.017],[-.033,.087,.112,.017],
      [-.019,.087,.116,.009],[-.015,.082,.105,.009]],.0012,24)
    for(const s of [-1,1]) rod(f,hat,vec(s*.066,-.025,.089),vec(s*.084,.019,-.017),.006)
  }else{
    const beard=finish(paint(0x241817),'cloth',.82)
    loft(f,beard,[[-.145,.037,.044,.035],[-.128,.056,.071,.039],[-.1,.068,.084,.036],
      [-.081,.072,.089,.027],[-.062,.076,.092,.02],[-.049,.079,.087,.012]],.0018)
    for(const s of [-1,1]){
      ball(f,beard,s*.067,-.058,.053,.015,.048,.021)
      ball(f,beard,s*.023,-.044,.109,.027,.009,.013).rotation.z=-s*.18
    }
    ball(f,paint(0x4e2723),0,-.059,.118,.026,.004,.004)
  }
  if(id==='wisp'||id==='pine'){
    const hair=finish(metal(id==='pine'?0x584036:0x24121b,.72,0),'cloth',.93,[1.5,.4])
    ball(f,hair,0,.068,-.024,.096,.093,.116)
    const rand=randomSeed(5052)
    for(let i=0;i<20;i++) {
      const a=i*PI/10
      const strand=ball(f,hair,.076*sin(a),.059+.026*cos(a),-.023+.085*cos(a),.024,rand(.041,.084),.029)
      strand.rotation.z=.35*sin(a)
      strand.rotation.x=-.408
    }
    ball(f,hair,0,.071,-.142,.067,.082,.07)
    if(id==='wisp')ball(f,hair,0,.127,-.157,.056,.073,.054)
  }else{
    const cap=id==='ash'?cloth:hat
    ball(f,cap,0,.053,-.013,.096,.096,.119)
    loft(f,cap,[[.021,.096,.115,-.009],[.028,.103,.121,-.011],[.061,.102,.121,-.013],[.069,.093,.117,-.014]],.0018)
    if(id==='bolt')ball(f,hat,0,.035,.109,.093,.009,.066)
    box(f,accent,-.021,.051,.108,.028,.018,.004)
  }
  return bake(f)
}
function jacket(parent,id,cloth,hat,accent){
  const bulky=id==='atlas',slim=id==='wisp'
  const f=group(parent)
  loft(f,cloth,[
    [-.268,.141,.129],[-.234,.169,.134],[-.203,.163,.126],
    [-.189,.17,.13],[-.166,.164,.126],[-.13,.168,.123],
    [-.092,.182,.142],[-.045,.203,.152],[.007,.218,.153],
    [.046,.229,.146],[.087,.232,.137],[.134,.194,.114],
    [.172,.122,.103],[.19,.079,.084],[.196,.036,.041]
  ],.0049,24)
  loft(f,hat,[[-.258,.155,.13],[-.252,.165,.141],[-.219,.168,.134]],.0021)
  box(f,dark,0,-.051,.143,.017,.336,.009).rotation.x=.062
  box(f,alloy,0,.064,.155,.013,.03,.007)
  // Metal zipper teeth, folded pocket flaps and snap fasteners.
  for(let j=0;j<20;j++){
    const y=.09-.011*j,z=.156-.018*(y/.15)**2
    box(f,alloy,j%2?.002:-.002,y,z,.009,.003,.006)
  }
  const hood=ball(f,hat,0,.104,-.098,.177,.109,.122)
  hood.rotation.x=.3
  const strap=finish(paint(id==='atlas'?0x3e3739:0x192331),'denim',.54)
  for(const s of [-1,1]){
    rod(f,accent,vec(s*.09,.158,.068),vec(s*.1,.032,.144),.0029)
    if(!slim) {
      const pocket=box(f,cloth,s*.103,-.126,.111,.084,.082,.031,.011)
      pocket.rotation.y=s*.43
      pocket.rotation.z=-s*.185
      const flap=box(f,hat,s*.108,-.106,.126,.088,.024,.009,.003)
      flap.quaternion.copy(pocket.quaternion)
      ball(f,alloy,s*.108,-.106,.132,.0045)
    }
    if(id!=='bolt'){
      const band=box(f,strap,s*.14,.072,.098,.047,.237,.04,.011)
      band.rotation.x=-.418
      band.rotation.z=s*.171
      box(f,alloy,s*.122,.015,.139,.034,.033,.011)
    }
    if(bulky)box(f,hat,s*.072,.044,.133,.097,.069,.032,.008)
    rod(f,accent,vec(s*.033,.09,.143),vec(s*.172,.083,.099),.007)
  }
  if(slim) {
    box(f,strap,.075,.016,.153,.045,.367,.027,.011).rotation.z=.62
    box(f,dark,.124,-.054,-.138,.129,.19,.073,.027)
  }
  return bake(f)
}
function limb(parent,idx,s,id,cloth,denim,accent){
  const g=group(parent)
  if(idx===0){
    loft(g,denim,[[-.49,.051,.045],[-.456,.077,.075],[-.394,.078,.08],
      [-.372,.081,.082],[-.353,.079,.075],[-.271,.096,.101],[-.186,.108,.114],
      [-.097,.108,.127],[0,.092,.113],[.051,.074,.092],[.093,.01,.012]],.0033)
    box(g,denim,s*.098,-.217,.007,.034,.137,.138,.015)
    box(g,dark,s*.117,-.171,.007,.009,.032,.132)
  }else if(idx===1) {
    loft(g,denim,[[-.47,.05,.052],[-.39,.056,.057],[-.378,.063,.065],
      [-.354,.056,.063],[-.33,.061,.061],[-.324,.056,.058],[-.23,.069,.071],
      [-.142,.077,.086],[-.081,.073,.077],[-.051,.077,.076],[0,.079,.082],[.031,.051,.056],[.073,.003,.003]],.0035)
    loft(g,dark,[[-.442,.052,.054],[-.387,.055,.057]],.001)
  }else if(idx===2){
    loft(g,cloth,[[-.367,.029,.03],[-.326,.068,.069],[-.297,.071,.069],
      [-.268,.066,.071],[-.24,.074,.075],[-.184,.078,.081],[-.082,.091,.092],
      [-.024,.1,.104],[.036,.084,.094],[.068,.068,.072],[.091,.011,.014]],.0035)
    loft(g,accent,[[-.133,.091,.094],[-.109,.092,.096]],.0012)
  }else{
    loft(g,cloth,[[-.257,.042,.041],[-.224,.049,.051],[-.185,.06,.056],
      [-.177,.065,.061],[-.152,.061,.061],[-.14,.067,.076],[-.095,.071,.071],
      [-.063,.068,.072],[-.051,.071,.067],[0,.073,.074],[.024,.063,.053],[.068,.002,.001]],.0031)
    loft(g,dark,[[-.284,.036,.035],[-.241,.047,.045],[-.213,.049,.046]],.0018)
  }
  return bake(g)
}
function glove(parent,s){
  const g=group(parent)
  ball(g,dark,0,-.039,0,.044,.065,.051)
  for(let i=0;i<4;i++){
    const a=ball(g,dark,-s*.013,-.089,(i-1.5)*.021,.038,.024,.013)
    a.rotation.z=-s*.237
  }
  ball(g,dark,-s*.043,-.055,.019,.016,.037,.02).rotation.x=-.51
  return bake(g)
}
function trainer(parent,accent){
  const f=group(parent)
  ball(f,dark,0,-.012,.052,.065,.065,.147)
  box(f,sole,0,-.065,.064,.127,.039,.266,.018)
  for(let i=0;i<4;i++) box(f,accent,0,.048-i*.006,.071+i*.02,.062,.007,.006)
  for(const s of [-1,1])box(f,accent,s*.059,-.012,.047,.01,.022,.103).rotation.x=.29
  return bake(f)
}
function follow(group,a,b){
  group.position.copy(a)
  group.quaternion.setFromUnitVectors(down,b.clone().sub(a).normalize())
}
export function rival(scene,id){
  const holder=group(scene)
  const [dye,jean,skinColor,beanie,trim]=outfits[id]
  const size=scales[id]
  const cloth=finish(paint(dye,.693),'cloth',1.081)
  const denim=finish(paint(jean,.745),'denim',.427)
  const hat=finish(paint(beanie,.798),'cloth',1.49)
  const accent=finish(paint(trim,.549),'cloth',.63)
  const skin=complexion(skinColor)
  const head=face(holder,id,skin,hat,cloth,accent)
  const torso=jacket(holder,id,cloth,hat,accent)
  const pelvis=ball(holder,denim,0,0,0,.179,.157,.142)
  const waist=ball(holder,cloth,0,0,0,.167,.17,.123)
  const neck=ball(holder,skin,0,0,0,.066,.144,.069)
  const limbs=[-1,1].map(s=>({
    parts:[0,1,2,3].map(idx=>limb(holder,idx,s,id,cloth,denim,accent)),
    hand:glove(holder,s),boot:trainer(holder,accent)
  }))
  for(const part of holder.children)part.scale.multiplyScalar(size)
  const bulk=id==='atlas'?1.26:id==='wisp'?.94:1
  torso.scale.x*=bulk
  torso.scale.z*=bulk
  return pose=>{
    holder.visible=!!pose
    if(!pose)return
    const {skull,hips,ribs,p,arms,legs,shoulders}=pose
    head.position.copy(skull);head.quaternion.copy(pose.head)
    torso.position.copy(between(ribs,shoulders,.288))
    torso.quaternion.copy(pose.chest)
    waist.position.copy(pose.waist);waist.quaternion.copy(pose.spine)
    pelvis.position.copy(p);pelvis.quaternion.copy(hips)
    neck.position.copy(pose.neck);neck.quaternion.copy(pose.head)
    for(const [i,{parts,boot,hand}] of limbs.entries()){
      const leg=legs[i].bones,arm=arms[i].bones
      follow(parts[0],leg[0],leg[1]);follow(parts[1],leg[1],leg[2])
      follow(parts[2],arm[0],arm[1]);follow(parts[3],arm[1],arm[2])
      boot.position.copy(leg[2]);boot.quaternion.copy(legs[i].foot)
      follow(hand,arm[1],arm[2]);hand.position.copy(arm[2])
    }
  }
}
