import * as T from 'three'
import { vec, rot, offset, right, forward, up, cross, blend, between, mix, clamp, ease } from './math.js'

const { sin, cos, exp, PI, abs } = Math
const tau=2*PI
const gaussian=x=>exp(-x*x)

// Each cloth map carries three masks: red panels, raised webbing and the
// emblems. They live in body coordinates and travel with the skin.
function fabricMap(part) {
  const canvas=document.createElement('canvas')
  canvas.width=1024
  canvas.height=1024
  const c=canvas.getContext('2d')
  c.scale(1.024,1.024)
  c.fillStyle='#000'
  c.fillRect(0,0,1000,1000)
  c.lineCap=c.lineJoin='round'
  c.fillStyle='#f00'
  const panel=new Path2D()
  let cols=16, rows=16, lineWidth=3.1
  if (part==='mask') {
    c.fillRect(0,0,1000,1000)
    c.strokeStyle='#ff0'
    const rays=16
    function point(i,r) {
      const t=i*tau/rays
      const x=sin(t), y=cos(t)
      return [500+175*x*r*(1+.19*r*abs(y)),541-y*r*279]
    }
    for (let i=0;i<rays;i++) {
      c.lineWidth=3.45
      c.beginPath()
      for (let j=0;j<=32;j++) c.lineTo(...point(i,.155+j*.1))
      c.stroke()
      for (let j=0;j<12;j++) {
        const r=.155+j*.272
        const a=point(i,r), b=point(i+1,r), mid=point(i+.5,r*.906)
        c.beginPath()
        c.moveTo(...a)
        c.quadraticCurveTo(...mid,...b)
        c.lineWidth=3.3
        c.stroke()
      }
    }
  } else {
    if (part==='trunk') {
      panel.addPath(new Path2D('M0 0 H1000 V243 L855 206 L776 245 L720 272 L680 377 L601 447 L578 710 L731 655 L1000 632 V761 L727 787 L500 868 L273 787 L0 761 V632 L269 655 L422 710 L399 447 L320 377 L280 272 L224 245 L145 206 L0 243Z'))
      cols=22
      rows=16
    } else if (part==='arm') {
      panel.addPath(new Path2D('M0 0 H1000 V1000 H0 V655 Q250 582 415 611 L391 151 Q202 81 0 170Z M1000 170 Q798 81 609 151 L585 611 Q750 582 1000 655Z'))
      rows=14
      cols=10
      lineWidth=5
    } else if (part==='leg') {
      panel.rect(0,693,1000,310)
      rows=18
      cols=11
      lineWidth=4.9
    } else {
      panel.rect(0,0,1000,1000)
      cols=part==='shoe' ? 13 : 10
      rows=part==='shoe' ? 6 : 5
      lineWidth=7
    }
    c.fill(panel,'evenodd')
    c.save()
    c.clip(panel,'evenodd')
    c.strokeStyle='#ff0'
    for (let i=0;i<cols;i++) {
      const x=i*1000/cols
      c.lineWidth=lineWidth
      c.beginPath()
      c.moveTo(x,0)
      c.lineTo(x,1000)
      c.stroke()
    }
    for (let j=0;j<=rows;j++) {
      const y=j*1000/rows
      const dip = x => part==='trunk' ? 44*gaussian((x-500)/165) : 0
      c.lineWidth=lineWidth*(part==='arm'||part==='leg'?.44:1.04)
      c.beginPath()
      c.moveTo(0,y+dip(0))
      for (let i=0;i<cols;i++) {
        const x=i*1000/cols, next=x+1000/cols, mid=(next+x)/2
        c.quadraticCurveTo(mid,y+dip(mid)+(part==='trunk'?16:10),next,y+dip(next))
      }
      c.stroke()
    }
    c.restore()
    c.strokeStyle='#00f'
    c.lineWidth=lineWidth*.92
    c.stroke(panel)
    if (part==='trunk') {
      c.fillStyle='#00f'
      c.save()
      c.translate(500,326)
      c.scale(1,1.46)
      c.beginPath()
      c.ellipse(0,7,10.5,17,0,0,tau)
      c.ellipse(0,-8,8,7.5,0,0,tau)
      c.fill()
      for (const sign of [-1,1]) {
        c.save()
        c.scale(sign,1)
        c.fill(new Path2D('M2 -9 L15 -18 L20 -37 L20 -15 L6 -5 M5 -6 L25 -10 L33 -25 L29 -7 L8 -1 M8 0 L28 5 L34 25 L24 9 L7 4 M7 5 L20 14 L18 33 L16 18 L5 11Z'))
        c.restore()
      }
      c.restore()
      // The scarlet back marking straddles the UV seam.
      for (const x of [0,1000]) {
        c.save()
        c.translate(x,366)
        c.scale(.92,1.24)
        c.fillStyle='#f00'
        c.beginPath()
        c.ellipse(0,0,44,69,0,0,tau)
        c.fill()
        for (const side of [-1,1]) {
          c.save()
          c.scale(side,1)
          c.fill(new Path2D('M19 -41 L52 -59 L51 -89 L63 -53 L28 -24 M30 -22 L71 -36 L70 -64 L82 -29 L36 -4 M32 0 L83 11 L68 52 L71 20 L36 17 M25 22 L63 50 L45 88 L51 55 L14 35Z'))
          c.restore()
        }
        c.restore()
      }
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.flipY=false
  map.anisotropy=4
  return map
}

const vertexShader = `
varying vec3 world, nrm;
varying vec2 tex;
varying float ao;
attribute float occlusion;
void main(){
  world=(modelMatrix*vec4(position,1.)).xyz;
  nrm=normalize(mat3(modelMatrix)*normal);
  tex=uv;
  ao=occlusion;
  gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
}
`
const fragmentShader = `
varying vec3 world,nrm;
varying vec2 tex;
varying float ao;
uniform float dusk;
uniform sampler2D fabric;
uniform vec2 weave;
uniform float kind;
void main(){
  vec3 n=normalize(nrm);
  vec3 v=normalize(cameraPosition-world);
  vec3 key=normalize(vec3(.58,.8,.49));
  vec3 sun=normalize(vec3(-.69,.32,-.61));
  vec3 side=normalize(vec3(.83,.27,-.8));
  if(dot(n,v)<0.) n=-n;
  float rim=pow(1.-clamp(dot(n,v),0.,1.),2.6);
  float light=dot(n,key)*.5+.5;
  float edge=max(0.,dot(n,sun));
  float cool=max(0.,dot(n,side));
  vec3 warm=mix(vec3(1.,.51,.24),vec3(.46,.69,1.),dusk);
  vec3 bounce=mix(vec3(.52,.63,1.),vec3(.23,.49,.93),dusk);
  vec3 reflection=reflect(-v,n);
  float spec=pow(max(0.,dot(n,normalize(v+key))),25.);
  float kicker=pow(max(0.,dot(n,normalize(v+sun))),16.);
  vec3 albedo;
  float glint=.13;
  if (kind<.5) {
    vec3 mask=texture2D(fabric,tex).rgb;
    float web=smoothstep(.15,.83,mask.g);
    vec3 red=vec3(.88,.057,.118);
    vec3 blue=vec3(.05,.241,.552);
    albedo=mix(blue,red,mask.r);
    albedo=mix(albedo,vec3(.046,.025,.048),web*.95);
    albedo=mix(albedo,vec3(.012,.014,.025),mask.b);
    vec2 grid=tex*weave;
    float level=1.-smoothstep(.15,.8,max(fwidth(grid.x),fwidth(grid.y)));
    float thread=sin(grid.x*6.283+sin(grid.y*3.141))*sin(grid.y*6.283);
    float seam=clamp(-dFdy(mask.g)*1.3-dFdx(mask.g)*.55,-.4,.48);
    albedo*=1.+thread*.124*level+seam*.67;
    glint=mix(.13+.05*level*thread,.29,web);
    glint*=1.-mask.b*.62;
  } else {
    albedo=kind<1.5?vec3(.027,.025,.046):vec3(.78,.89,1.);
    glint=kind<1.5?.24:.5;
  }
  vec3 fill=vec3(.31,.28,.36)+vec3(.54,.56,.63)*light;
  fill+=max(0.,dot(n,vec3(-.4,.5,.75)))*bounce*.34;
  vec3 color=albedo*(fill+edge*warm*.43+cool*bounce*.35);
  color+=glint*(spec*vec3(1.,.93,.89)+warm*kicker*1.6);
  color+=(.24+rim)*rim*(warm*edge*.96+bounce*cool+.17);
  color+=pow(edge,5.)*warm*.21;
  color+=rim*rim*max(0.,dot(n,sun))*warm*.41;
  color=1.071*color-.032;
  color+=vec3(.019,.011,.029);
  if(kind>1.5) {
    float panel=pow(max(0.,1.-abs(reflection.y-.25)),10.);
    vec2 dotCell=tex*vec2(80.,38.);
    float shade=1.-smoothstep(.2,.8,max(fwidth(dotCell.x),fwidth(dotCell.y)));
    float mesh=sin(dotCell.x*6.28)*sin(dotCell.y*6.28)*shade;
    color=mix(vec3(.66,.79,.96),vec3(.96,.985,1.),light)+vec3(.18,.115,.065)*panel;
    color+=spec*.6+edge*.17+mesh*.031;
    color*=1.-.22*smoothstep(.79,.99,tex.y);
  }
  gl_FragColor=vec4(clamp(color*ao,0.,1.),1.);
}
`


// Loft a surface through a series of elliptical cross sections. On movable
// sections we update one position buffer, then weld the seam normals.
function surface(parent,material,rows,cols,occlusion=()=>1) {
  const geo=new T.BufferGeometry()
  const stride=cols+1, count=(rows+1)*stride
  const p=new T.BufferAttribute(new Float32Array(count*3),3)
  const uv=new T.BufferAttribute(new Float32Array(count*2),2)
  const ao=new T.BufferAttribute(new Float32Array(count),1)
  const index=[]
  const circle=[]
  for(let i=0;i<=cols;i++){
    const angle=(i/cols-.5)*tau
    circle.push([sin(angle),cos(angle)])
  }
  for(let j=0;j<=rows;j++) {
    for(let i=0;i<=cols;i++){
      const n=j*stride+i
      uv.setXY(n,i/cols,j/rows)
      ao.setX(n,occlusion(i/cols,j/rows))
      if (j<rows && i<cols) index.push(n,n+stride,n+1,n+1,n+stride,n+stride+1)
    }
  }
  geo.setIndex(index)
  geo.setAttribute('position',p)
  geo.setAttribute('uv',uv)
  geo.setAttribute('occlusion',ao)
  const mesh=new T.Mesh(geo,material)
  mesh.frustumCulled=false
  parent.add(mesh)
  function ring(j,center,ax,az,width,depth,sculpt) {
    for (let i=0;i<=cols;i++) {
      const [x,z]=circle[i]
      const a=width*x, b=depth*z+(sculpt?sculpt(x,z):0)
      p.setXYZ(j*stride+i,
        center.x+ax.x*a+az.x*b,
        center.y+ax.y*a+az.y*b,
        center.z+ax.z*a+az.z*b)
    }
  }
  function finish() {
    p.needsUpdate=true
    geo.computeVertexNormals()
    const n=geo.attributes.normal
    for (let i=0;i<count;i+=stride) {
      const x=n.getX(i)+n.getX(i+cols)
      const y=n.getY(i)+n.getY(i+cols)
      const z=n.getZ(i)+n.getZ(i+cols)
      n.setXYZ(i,x*.5,y*.5,z*.5)
      n.setXYZ(i+cols,x*.5,y*.5,z*.5)
    }
  }
  return {mesh,p,ring,finish}
}

// Smooth cross-section interpolation. The first coordinate is distance along
// the body part, followed by its two radii and an optional front / back offset.
function profile(rows) {
  return v => {
    let i=0
    while(i<rows.length-2 && v>rows[i+1][0]) i++
    const a=rows[i], b=rows[i+1], c=rows[Math.max(i-1,0)], d=rows[Math.min(i+2,rows.length-1)]
    const length=b[0]-a[0], k=clamp((v-a[0])/length)
    const result=[]
    for(let j=1;j<a.length;j++){
      const m=(b[j]-c[j])/(b[0]-c[0]), n=(d[j]-a[j])/(d[0]-a[0])
      result.push(mix(a[j],b[j],k*k*(3-2*k)) + k*(1-k)*length*((1-k)*m-k*n))
    }
    return result
  }
}
function solid(parent,material,shape,occlusion=()=>1,segments=32,steps=22) {
  const shell=surface(parent,material,steps,segments,occlusion)
  for(let j=0;j<=steps;j++) {
    const [y,rx,rz,z]=shape(j/steps)
    shell.ring(j,vec(0,y,z),right,forward,rx,rz)
  }
  shell.finish()
  return shell.mesh
}
const faceSize=profile([
  [0,.0001,.00012,-.009],[.019,.0305,.037,-.009],[.046,.047,.056,-.009],[.11,.067,.078,-.009],
  [.24,.0845,.101,-.006],[.38,.089,.111,-.003],[.51,.086,.108,.002],
  [.62,.081,.099,.009],[.72,.073,.086,.015],[.81,.062,.07,.022],
  [.91,.045,.05,.033],[.97,.027,.031,.04],[1,.001,.001,.046]
])
function facePoint(a,h,pad=0) {
  const [rx,rz,z]=faceSize((.133-h)/.26)
  const nose=.013*gaussian(a/.26)*gaussian((h+.03)/.035)
  return vec((rx+pad)*sin(a),h,z+(rz+pad)*cos(a)+nose)
}
function makeHead(parent,mats) {
  const head=new T.Group()
  parent.add(head)
  const h=surface(head,mats.mask,54,76,(u,v)=>1-.21*ease(.78,.99,v))
  for(let j=0;j<=54;j++) {
    for(let i=0;i<=76;i++){
      const p=facePoint((i/76-.5)*tau,.133-.26*j/54)
      h.p.setXYZ(j*77+i,p.x,p.y,p.z)
    }
  }
  h.finish()
  // Lens and bevel share the curvature of the face. The inner points pinch in
  // near the nose, while the outside corners wrap back towards the temples.
  const lenses=[]
  for (const side of [-1,1]) {
    const frame=surface(head,mats.rubber,7,48)
    const glass=surface(head,mats.lens,10,48)
    lenses.push({side,frame,glass})
  }
  let lastFocus=-1
  function eyes(focus) {
    if (focus===lastFocus) return
    lastFocus=focus
    for (const {side,frame,glass} of lenses) {
      for (let i=0;i<=48;i++) {
        const u=(side>0?i:48-i)/48
        const top=u<.5
        const f=top?u*2:2-2*u
        // Inside to temple along the top, then along a rounded lower contour.
        const yaw=top? .068+1.246*f : .068+1.246*(1-(1-f)**1.51)
        const height=top ? -.022+f*(.032-.013*focus)+.05*f*f
          : -.022-.164*f+.246*f*f
        for (const [shell,n,isFrame] of [[frame,7,true],[glass,10,false]]) {
          for (let j=0;j<=n;j++) {
            const t=j/n
            const s=isFrame ? .742+t*.258 : .001+.764*t
            const pad=isFrame ? .002+.008*sin(PI*t)**.48+.005*(1-t) : .014-.005*t*t
            const a=(.679+(yaw-.679)*s)*side
            const y=-.015+(height+.015)*s*(1-.18*focus)
            const p=facePoint(a,y,pad)
            shell.p.setXYZ(j*49+i,p.x,p.y,p.z)
          }
        }
      }
      frame.finish()
      glass.finish()
    }
  }
  return pose => {
    head.position.copy(pose.skull)
    head.quaternion.copy(pose.head)
    eyes(pose.focus)
  }
}
const trunkShape=profile([
  [0,.044,.052],[.036,.061,.064],[.066,.067,.069],[.108,.096,.083],[.151,.173,.103],
  [.205,.214,.128],[.271,.218,.139],[.34,.208,.136],[.422,.183,.124],
  [.532,.153,.11],[.62,.133,.097],[.705,.127,.097],[.8,.151,.117],
  [.875,.163,.115],[.932,.142,.094],[1,.044,.043]
])
function makeTorso(parent,material) {
  const rows=53
  const skin=surface(parent,material,rows,64,(u,v)=>
    1-.42*gaussian((v-.09)/.077)*gaussian((u-.5)/.18)
     -.17*gaussian((v-.32)/.16)*gaussian((abs(u-.5)-.24)/.059))
  const levels=Array.from({length:rows+1},(_,i)=>{
    const f=i/rows, h=.618-.726*f
    const [x,z]=trunkShape(f)
    function muscle(lateral,front) {
      const a=abs(lateral)
      if(front<0) return -.011*gaussian((a-.53)/.32)*gaussian((h-.395)/.116)
      const pec=.032*gaussian((a-.48)/.42)*gaussian((h-.38)/.078)
      const sternum=-.009*gaussian(a/.088)*gaussian((h-.342)/.151)
      const abdomen=.013*gaussian((a-.29)/.244)*
        (gaussian((h-.269)/.034)+gaussian((h-.202)/.038)+gaussian((h-.135)/.041))
      const oblique=.007*gaussian((a-.71)/.142)*gaussian((h-.217)/.115)
      return (pec+sternum+abdomen+oblique)*front
    }
    return {h,x,z,muscle}
  })
  return pose=>{
    const {p,hips,waist,spine,ribs,chest,neck,head}=pose
    levels.forEach(({h,x,z,muscle},i)=>{
      const center=h<.13 ? offset(p,hips,0,h,0)
        : h<.29 ? offset(waist,spine,0,h-.13,0) : offset(ribs,chest,0,h-.29,0)
      const tilt=ease(.495,.636,h)
      if(tilt>0) center.lerp(offset(neck,blend(chest,head,.74),0,h-.556,.013),tilt)
      const rotation=blend(blend(hips,chest,ease(.04,.365,h)),head,tilt*.61)
      const ax=right.clone().applyQuaternion(rotation)
      const az=forward.clone().applyQuaternion(rotation)
      skin.ring(i,center,ax,az,x,z,muscle)
    })
    skin.finish()
  }
}

const armShape=profile([
  [0,.001,.002],[.042,.064,.061],[.106,.087,.088],[.17,.086,.084],
  [.243,.069,.073],[.333,.064,.073],[.424,.057,.061],[.514,.043,.046],
  [.57,.043,.043],[.634,.05,.058],[.694,.051,.056],[.79,.042,.044],
  [.937,.029,.03],[1,.032,.027]
])
const legShape=profile([
  [0,.013,.024],[.054,.077,.099],[.14,.095,.114],[.205,.103,.112],
  [.306,.095,.099],[.416,.077,.076],[.493,.064,.072],[.531,.056,.066],
  [.584,.053,.057],[.698,.063,.078],[.759,.06,.073],[.86,.043,.048],
  [.957,.034,.04],[1,.036,.043]
])

// A continuous sleeve or leg follows both bones. Interpolate the ring bases
// across the joint, leaving a round outside and a shorter inside on flexion.
function limb(parent,material,isLeg) {
  const count=38
  const mesh=surface(parent,material,count,26,(u,v)=>1-.2*gaussian((v-.008)/.13))
  const profileAt=isLeg ? legShape : armShape
  const radii=Array.from({length:count+1},(_,i)=>profileAt(i/count))
  const top=isLeg?-.11:-.088
  return bones=>{
    const [start,joint,end]=bones
    const a=joint.clone().sub(start), b=end.clone().sub(joint)
    const upper=a.length(), lower=b.length()
    a.normalize()
    b.normalize()
    const axis=cross(a,b).normalize()
    const frontA=cross(a,axis).normalize(), frontB=cross(b,axis).normalize()
    for(let i=0;i<=count;i++) {
      const along=mix(top,upper+lower,i/count)-upper
      const t=ease(-.071,.071,along)
      const normal=between(frontA,frontB,t).normalize()
      const center=joint.clone().addScaledVector(along<0?a:b,along)
      const [rx,rz]=radii[i]
      if(isLeg) center.addScaledVector(normal,-.016*gaussian((along-.143)/.096))
      const outside=gaussian(along/.067)
      const shaped=rz*(1+.055*outside)
      mesh.ring(i,center,axis,normal,rx,shaped)
    }
    mesh.finish()
    return {axis,normal:frontB,direction:b}
  }
}
function makeFoot(parent,mats) {
  const root=new T.Group()
  parent.add(root)
  const boot=profile([
    [0,.068,.015,.021,.005],[.15,.039,.037,.046,.006],[.35,.007,.041,.067,.023],
    [.54,-.026,.046,.111,.056],[.65,-.04,.05,.131,.068],[.79,-.062,.051,.133,.067],
    [.93,-.079,.047,.128,.065],[1,-.08,.002,.003,.065]
  ])
  solid(root,mats.shoe,boot,(u,v)=>1-.24*ease(.62,1,v))
  solid(root,mats.rubber,profile([[0,-.061,.048,.125,.064],[.4,-.067,.051,.132,.068],
    [.88,-.083,.048,.13,.067],[1,-.086,.002,.005,.067]]),undefined,28,8)
  return ({bones,foot})=>{
    root.position.copy(bones[2])
    root.quaternion.copy(foot)
  }
}
const wristMatrix=new T.Matrix4()
export function wristRotation({bones,grip,turn,side},basis) {
  if(!basis){
    const upper=bones[1].clone().sub(bones[0]).normalize()
    const direction=bones[2].clone().sub(bones[1]).normalize()
    const axis=cross(upper,direction).normalize()
    basis={axis,direction,normal:cross(direction,axis).normalize()}
  }
  const low=Math.max(-grip,0)
  const down=basis.direction.clone().negate()
  wristMatrix.makeBasis(basis.axis,down,basis.normal)
  return new T.Quaternion().setFromRotationMatrix(wristMatrix)
    .multiply(rot(-4-52*low,side*(turn+39*low),-side*4))
}
function makeHand(parent,mats,side) {
  const hand=new T.Group()
  parent.add(hand)
  solid(hand,mats.palm,profile([
    [0,.025,.023,.02,0],[.29,-.014,.033,.027,0],[.65,-.06,.044,.024,-.003],
    [.85,-.087,.041,.019,-.008],[1,-.096,.008,.009,-.008]
  ]),undefined,20,11)
  // The muscle at the base of the thumb joins the palm on its inner face.
  const pad=solid(hand,mats.palm,profile([
    [0,.013,.004,.004,0],[.39,-.009,.02,.018,0],[.68,-.031,.02,.018,0],
    [1,-.047,.008,.009,-.006]
  ]),undefined,14,9)
  pad.position.set(-side*.015,-.012,-.014)
  pad.rotation.z=-side*.43
  function withKnuckle(curl,i) { return .018+curl*1.418+.026*i }
  const fingers=[]
  for(let i=0;i<5;i++){
    const isThumb=i===4
    const size=[.084,.092,.087,.07,.068][i]
    const radius=[.0114,.0117,.0107,.0098,.0133][i]
    const base=new T.Group()
    hand.add(base)
    base.position.set(side*(isThumb?-.031:(i-1.5)*.021),isThumb?-.038:-.084+abs(1-i)*.003,isThumb?-.023:-.009)
    const joints=[]
    let previous=base
    const parts=isThumb ? [.52,.48] : [.46,.31,.23]
    for(const [j,proportion] of parts.entries()) {
      const length=proportion*size
      const r=radius*(1-.09*j)
      const bone=solid(previous,mats.finger,profile([
        [0,r*.91,r*.52,r*.52,0],[.21,0,r,r,0],[.68,-length*.76,r*.91,r*.94,0],
        [.86,-length,r*.84,r*.83,0],[1,-length-.006,.002,.002,0]
      ]),undefined,9,7)
      if(j>0) bone.position.y=-parts[j-1]*size
      joints.push(bone)
      previous=bone
    }
    fingers.push({base,joints})
  }
  return (pose,basis)=>{
    const {bones,grip,plant}=pose
    const low=Math.max(-grip,0)
    hand.position.copy(bones[2])
    hand.quaternion.copy(pose.hand||wristRotation(pose,basis))
    if (plant>0) hand.quaternion.slerp(pose.ground||rot(-63,-14,0),plant)
    // Attachment on the palm side of the wrist moves into the crook between
    // thumb and index finger on closing. This also anchors the web in POV.
    pose.lineOrigin=offset(hand.position,hand.quaternion,
      -side*.031*(1-low),-.075+.077*low,-.039+.012*low)
    const open=clamp(grip)
    for (let i=0;i<4;i++) {
      const {base,joints}=fingers[i]
      const middle=i===1 || i===2
      const extended=middle?open:Math.max(open,low)
      const curl=1-Math.pow(extended,1.24-.107*(3-i))
      const spread=.006+.088*extended+.136*low+.066*plant
      base.rotation.z=side*(i-1.52)*spread
      joints[0].rotation.x=mix(withKnuckle(curl,i)-(middle?0:.157*low),-.103,plant)
      joints[1].rotation.x=mix(.117+1.501*curl,.18,plant)
      joints[2].rotation.x=mix(.069+.967*curl,.24,plant)
    }
    const thumb=fingers[4]
    // Oppose the thumb across the front of a closed fist. For a spread
    // hand, unfold it away from the index without twisting the fingertip.
    const release=Math.max(open,low,plant)
    const proximal=vec(side*mix(-.17,-.83,release),mix(-.57,-.56,release),
      mix(-.836,-.145,release)+.22*plant).normalize()
    const distal=vec(side*mix(.8,-.52,release),mix(-.49,-.8,release),
      mix(-.33,-.28,release)+.31*plant).normalize()
    thumb.joints[0].quaternion.setFromUnitVectors(vec(0,-1,0),proximal)
    thumb.joints[1].quaternion.copy(thumb.joints[0].quaternion).invert()
      .multiply(new T.Quaternion().setFromUnitVectors(vec(0,-1,0),distal))
  }
}

export function createHero(scene,dusk) {
  const root=new T.Group()
  scene.add(root)
  const mats={}
  function make(name,x,y,kind=0) {
    const fabric=kind?null:fabricMap(name)
    mats[name]=new T.ShaderMaterial({
      vertexShader,fragmentShader,side:T.DoubleSide,
      uniforms:{kind:{value:kind},dusk,fabric:{value:fabric},weave:{value:new T.Vector2(x,y)}}
    })
  }
  make('trunk',330,204)
  make('mask',206,127)
  make('arm',110,205)
  make('leg',138,288)
  make('shoe',124,55)
  make('palm',62,44)
  make('rubber',1,1,1)
  make('lens',1,1,2)
  mats.finger=mats.palm
  const head=makeHead(root,mats)
  const torso=makeTorso(root,mats.trunk)
  const legs=[0,1].map(()=>limb(root,mats.leg,true))
  const feet=[0,1].map(()=>makeFoot(root,mats))
  const arms=[0,1].map(()=>limb(root,mats.arm,false))
  const hands=[-1,1].map(side=>makeHand(root,mats,side))
  const forelimbs=new Set()
  root.children.slice(-4).forEach(obj=>forelimbs.add(obj))
  let pov=false
  return function update(pose,firstPerson) {
    if(pov!==firstPerson) {
      pov=firstPerson
      for(const obj of root.children) obj.visible=!pov || forelimbs.has(obj)
    }
    if(!pov) {
      torso(pose)
      head(pose)
    }
    for (let i=0;i<2;i++) {
      if(!pov) {
        legs[i](pose.legs[i].bones)
        feet[i](pose.legs[i])
      }
      const basis=arms[i](pose.arms[i].bones)
      hands[i](pose.arms[i],basis)
    }
  }
}
