import * as T from 'three'
import { weatherField, weather, silhouette } from './atmosphere.js'
import { interiors } from './interior.js'
import { spirit } from './spirits.js'
import { cinematic, radiometry } from './optics.js'
import { portArrival } from './transit.js'
import { Rain } from './precipitation.js'
import { Lights, colors, districts, random, panel, texture, vertex, clamp, dispose } from './world.js'
import { makeSigns, hologram, shrineProjection } from './signage.js'
import { geometry } from './kestrel.js'
import { makeRoutes, stream } from './traffic.js'

// Camera survey in pixels of the reference gate. The third coordinate is range.
// Surveyed facades occlude air traffic and move in parallax against the skyline.
const W = 1672,
  H = 941
const project = (x, y, d = 1000) => new T.Vector3(((x - W / 2) * d) / 1000, ((H / 2 - y) * d) / 1000, -d)
const views = [
  {
    left: [
      [309, 0],
      [309, 42],
      [336, 47],
      [336, 145],
      [374, 178],
      [401, 201],
      [401, 214],
      [389, 216],
      [389, 244],
      [409, 249],
      [408, 577],
      [430, 586],
      [430, 941],
    ],
    right: [
      [1278, 0],
      [1278, 63],
      [1260, 70],
      [1262, 123],
      [1243, 159],
      [1244, 189],
      [1251, 194],
      [1248, 248],
      [1241, 268],
      [1240, 282],
      [1223, 291],
      [1223, 372],
      [1240, 372],
      [1240, 543],
      [1252, 554],
      [1250, 941],
    ],
    ad: [
      [1261, 607],
      [1464, 663],
      [1464, 734],
      [1261, 668],
    ],
    side: 1,
    lights: [
      [255, 16],
      [327, 16],
      [369, 89],
      [402, 204],
      [524, 300],
      [896, 204],
      [955, 91],
      [1052, 74],
      [1071, 28],
      [1169, 189],
      [1274, 63],
      [1382, 46],
      [1509, 121],
      [1147, 426],
      [1036, 368],
      [893, 367],
      [815, 219],
      [670, 747],
      [524, 526],
      [759, 474],
      [754, 582],
      [476, 651],
      [1211, 561],
      [1260, 557],
    ],
    routes: [
      [
        18,
        0.14,
        1.52,
        [200, 570, 74],
        [565, 546, 153],
        [811, 440, 341],
        [1031, 425, 580],
        [1301, 432, 930],
      ],
      [23, 0.39, 1.65, [1378, 379, 370], [1088, 345, 340], [705, 363, 269], [306, 281, 210]],
      [16, 0.68, 1.15, [738, 414, 926], [898, 449, 530], [1170, 571, 178], [1754, 659, 92]],
      [25, 0.37, 1.18, [355, 380, 498], [535, 361, 431], [1020, 296, 575], [1330, 310, 801]],
      [35, 0.66, 1.8, [367, 223, 494], [584, 249, 351], [922, 254, 589], [1240, 232, 595]],
    ],
    mist: [
      [538, 482, 215, 70],
      [713, 401, 263, 60],
      [1168, 464, 268, 125],
      [548, 712, 197, 143],
      [945, 366, 255, 92],
      [1180, 838, 365, 136],
    ],
    roads: [
      [
        [891, 941, 103],
        [822, 816, 152],
        [766, 734, 182],
        [759, 693, 203],
        [816, 650, 223],
        [921, 597, 270],
        [946, 573, 297],
        [920, 539, 366],
        [844, 500, 451],
        [885, 467, 522],
        [879, 447, 680],
      ],
      [
        [951, 941, 103],
        [856, 816, 152],
        [797, 734, 182],
        [784, 693, 203],
        [846, 650, 223],
        [936, 597, 270],
        [961, 573, 297],
        [935, 539, 366],
        [859, 500, 451],
        [895, 467, 522],
        [889, 447, 680],
      ],
    ],
  },
  {
    left: [
      [199, 0],
      [199, 117],
      [264, 121],
      [328, 151],
      [363, 171],
      [364, 198],
      [351, 217],
      [339, 268],
      [343, 290],
      [285, 308],
      [263, 345],
      [265, 586],
      [283, 593],
      [283, 636],
      [270, 648],
      [269, 710],
      [330, 747],
      [314, 783],
      [399, 827],
      [449, 878],
      [535, 916],
      [535, 941],
    ],
    right: [
      [1659, 0],
      [1659, 138],
      [1630, 146],
      [1630, 214],
      [1598, 243],
      [1598, 342],
      [1584, 366],
      [1577, 423],
      [1537, 433],
      [1537, 536],
      [1526, 557],
      [1551, 622],
      [1502, 689],
      [1480, 706],
      [1480, 785],
      [1459, 808],
      [1452, 843],
      [1432, 867],
      [1432, 919],
      [1369, 930],
      [1369, 941],
    ],
    ad: [
      [372, 340],
      [496, 351],
      [496, 396],
      [372, 386],
    ],
    lights: [
      [263, 37],
      [292, 70],
      [233, 310],
      [436, 151],
      [497, 419],
      [786, 313],
      [915, 328],
      [839, 263],
      [1592, 204],
      [1653, 47],
      [1474, 283],
      [1492, 704],
      [1543, 425],
      [575, 398],
      [692, 444],
      [629, 284],
      [1128, 373],
      [730, 397],
    ],
    routes: [
      [23, 0.32, 1.3, [1453, 456, 512], [1011, 494, 376], [767, 519, 236], [440, 561, 107], [85, 642, 62]],
      [34, 0.4, 1.6, [172, 260, 261], [613, 317, 348], [891, 343, 692], [1374, 419, 950]],
      [21, 0.49, 1, [1558, 311, 532], [1312, 354, 497], [814, 399, 600], [207, 357, 267]],
      [35, 0.82, 1.3, [100, 492, 126], [558, 415, 242], [996, 413, 553], [1566, 389, 832]],
    ],
    mist: [
      [349, 672, 284, 138],
      [1538, 677, 300, 123],
      [1067, 475, 491, 60],
      [829, 451, 544, 56],
      [553, 477, 298, 54],
    ],
  },
  {
    lights: [
      [522, 170],
      [734, 426],
      [839, 429],
      [984, 430],
      [1338, 324],
      [1594, 429],
      [887, 521],
      [653, 334],
      [650, 412],
      [969, 540],
      [600, 531],
      [1304, 547],
      [1165, 384],
    ],
    routes: [
      [
        19,
        0.32,
        1.32,
        [-72, 592, 72],
        [587, 481, 147],
        [863, 423, 411],
        [1299, 390, 694],
        [1802, 375, 921],
      ],
      [33, 0.76, 1.21, [441, 322, 522], [690, 393, 360], [1164, 480, 382], [1778, 526, 193]],
      [36, 0.62, 1.4, [1630, 467, 363], [1332, 452, 366], [915, 411, 474], [342, 416, 651]],
    ],
    mist: [
      [1440, 445, 386, 98],
      [1246, 505, 402, 83],
      [824, 458, 323, 75],
      [400, 484, 136, 54],
      [1410, 611, 278, 85],
    ],
  },
  {
    left: [
      [136, 0],
      [136, 163],
      [171, 157],
      [188, 181],
      [189, 274],
      [224, 297],
      [221, 331],
      [252, 371],
      [242, 383],
      [205, 393],
      [206, 669],
      [319, 678],
      [319, 722],
      [290, 740],
      [295, 777],
      [397, 793],
      [423, 813],
      [407, 855],
      [387, 941],
    ],
    right: [
      [1569, 0],
      [1569, 211],
      [1548, 231],
      [1542, 323],
      [1514, 352],
      [1499, 405],
      [1500, 497],
      [1425, 542],
      [1425, 566],
      [1476, 578],
      [1477, 694],
      [1460, 716],
      [1460, 810],
      [1409, 850],
      [1403, 941],
    ],
    lights: [
      [159, 12],
      [231, 168],
      [520, 365],
      [519, 454],
      [646, 410],
      [931, 71],
      [989, 18],
      [1052, 53],
      [1448, 720],
      [1556, 155],
      [1638, 142],
      [1657, 341],
      [1134, 730],
      [359, 642],
    ],
    routes: [
      [31, 0.4, 1.6, [171, 475, 142], [576, 427, 253], [922, 396, 571], [1440, 385, 881]],
      [19, 0.33, 1.55, [1299, 462, 790], [1116, 476, 442], [675, 504, 242], [82, 582, 102]],
      [30, 0.55, 1.8, [1633, 202, 496], [980, 253, 590], [609, 252, 455], [68, 267, 219]],
      [21, 0.07, 1.13, [1556, 642, 139], [1122, 549, 290], [899, 461, 476], [602, 440, 766]],
    ],
    mist: [
      [538, 780, 399, 228],
      [696, 538, 390, 104],
      [1289, 731, 629, 132],
      [1120, 440, 181, 64],
      [830, 709, 267, 108],
      [419, 466, 291, 80],
    ],
    roads: [
      [
        [1095, 611, 345],
        [1170, 619, 355],
        [1332, 644, 375],
      ],
      [
        [1212, 523, 385],
        [1331, 516, 395],
        [1463, 522, 412],
      ],
    ],
  },
]

function facade(edge, side, mat) {
  const pos = [],
    uv = [],
    idx = []
  for (const [x, y] of edge) {
    for (const u of [side === 1 ? W : 0, x]) {
      const p = project(u, y, near)
      pos.push(p.x, p.y, p.z)
      uv.push(u / W, 1 - y / H)
    }
    const n = uv.length / 2 - 2
    if (n > 0) idx.push(n - 2, n - 1, n, n - 1, n + 1, n)
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  return new T.Mesh(geo, mat)
}
const near = 55

const backdrop =
  radiometry +
  interiors +
  weather +
  /* glsl */ `
  uniform sampler2D city,roofMask;
  uniform float wet;
  uniform float t,district,mode,flash;
  varying vec2 vUv;
  float noise(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*4375.5);}
  // Surveyed window openings in the foreground layers. Preserve mullions
  // in the original plates by keying the interiors to the lit glass.
  vec3 windowView(vec3 col,vec2 p,vec4 rect,vec2 slopes,float id,vec3 tone) {
    vec2 pos=(p-rect.xy)/rect.zw;
    pos.y=1.-(p.y-rect.y-slopes.x*pos.x)/(rect.w+slopes.y*pos.x);
    if(any(lessThan(pos,vec2(0.)))||any(greaterThan(pos,vec2(1.))))return col;
    vec2 local=pos*2.-1.;
    vec2 ray=vec2(.31-cameraPosition.x*.26,cameraPosition.y*-.16);
    float seed=(id+.49)/16./29.18;
    vec3 life=room(local,ray,seed,.018,1.,t);
    vec3 inside=tone*life;
    float frame=max(abs(local.x),abs(local.y));
    float mask=smoothstep(.04,.177,hottest(col))*(1.-smoothstep(.85,1.,frame));
    return mix(col,inside+col*.31,mask*.71);
  }
  void main(){
    vec2 p=vec2(vUv.x,1.-vUv.y)*vec2(1672.,941.);
    vec3 col=texture2D(city,vUv).rgb;
    float bright=max(max(col.r,col.g),col.b);
    float lights=smoothstep(.57,.98,bright);
    float a=sin(t*1.6+noise(floor(p*.45))*150.);
    col*=1.+.047*a*lights*smoothstep(.43,.58,p.y/941.);
    if(district==0.){
      if(p.x<130.){
        col=windowView(col,p,vec4(-7.,238.,114.,72.),vec2(20.,-13.),4.,vec3(.75,.91,1.));
        col=windowView(col,p,vec4(-4.,387.,109.,61.),vec2(-1.,-5.),2.,vec3(1.,.79,.65));
        col=windowView(col,p,vec4(-6.,450.,110.,58.),vec2(-5.,-7.),6.,vec3(1.,.77,.67));
        col=windowView(col,p,vec4(-8.,764.,127.,56.),vec2(-49.,5.),13.,vec3(.88,.7,.56));
      }
      // Synchronise the sweep and glow of the two landmark installations.
      if(p.x>1250.&&p.x<1485.&&p.y<607.&&p.y>95.){
        float sweep=exp(-abs(fract(t*.11)-p.y/840.)*33.);
        float screen=smoothstep(1250.,1280.,p.x)*(1.-smoothstep(1455.,1485.,p.x))
          *smoothstep(95.,135.,p.y)*(1.-smoothstep(565.,607.,p.y));
        col+=vec3(.11,.7,1.)*screen*max(0.,col.b-col.r)*(.06*sin(t*2.7)+.26*sweep+.05*sin(p.y*2.+t*7.));
        // True to the original portrait, only the emitted light changes.
        float trace=smoothstep(1380.,1412.,p.x)*smoothstep(.59,.91,col.g);
        float traveling=abs(fract(t*.297+(p.x*.48+p.y)/407.)-.5);
        col+=vec3(.14,.57,.91)*trace*screen*exp(-traveling*43.);
        vec2 glint=(p-vec2(1338.1+sin(t*.72)*1.6,275.1))/2.2;
        col+=vec3(.38,.57,.61)*exp(-dot(glint,glint))*(.5+.5*cos(t*2.14));
      }
      if(p.x>210.&&p.x<395.&&p.y<726.&&p.y>190.){
        float blink=step(.987,sin(t*.72))*step(0.,sin(t*41.));
        col*=1.+max(0.,col.r-col.b)*(.18*sin(t*2.2)-blink*.62);
      }
    }
    if(district==1.){
      col=windowView(col,p,vec4(246.,176.,98.,75.),vec2(17.,-11.),3.,vec3(.54,1.,1.));
      float wet=smoothstep(445.,565.,p.y)*smoothstep(635.-.21*p.x,673.-.21*p.x,p.y)*(1.-smoothstep(1330.,1550.,p.x))*smoothstep(280.,530.,p.x);
      float ripples=sin(p.x*.06+sin(p.y*1.6+t*2.)*2.+t*1.7)+sin(p.y*.35+p.x*.018-t*2.);
      col+=wet*(.02+.27*lights)*ripples*col;
    }
    if(district==2.){
      col=windowView(col,p,vec4(12.,436.,144.,173.),vec2(24.,-16.),7.,vec3(1.25,1.02,.96));
      if(p.y>706.+p.x*.07) col+=.14*lights*sin(p.y*.83+t*4.+sin(p.x*.33))*col;
      col+=.095*col.r*vec3(1.,.3,.24)*sin(2.6*t+.009*p.x);
    }
    if(district==3.) col+=.04*vec3(1.,.63,.32)*(1.+sin(t*.72))*exp(-length(p-vec2(989.,258.))*.005);
    float roof=texture2D(roofMask,vec2(vUv.x,.5)).r*941.;
    float openSky=1.-smoothstep(roof-28.,roof,p.y);
    if(district==2.){
      // Protect the branch, curved temple eaves and torii crossbeam.
      openSky*=smoothstep(324.,487.,p.x)*smoothstep(160.,225.,p.y)*(1.-smoothstep(1080.,1130.,p.x));
    }
    if(openSky>.0){
      vec2 coord=vec2(p.x-836.,494.-p.y)*.001;
      vec3 tint=district==3.?vec3(1.,.68,.37):vec3(.6,.81,1.);
      float strike=district==2.?.01:-.258+.52*fract(eventId*.782);
      vec3 skyColor=highAir(coord,col,tint,t,flash,strike,wet);
      skyColor+=specks(coord,t)*(1.-smoothstep(.2,.72,bright))*.51;
      if(district==1.) {
        float mist=clouds(coord*1.32,t).r;
        skyColor*=1.-.24*smoothstep(.57,.84,mist);
      }
      col=mix(col,skyColor,openSky);
    }
    float sky=1.-smoothstep(.05,.7,p.y/941.);
    if(mode==1.||mode==2.){
      float evening=step(2.5,district);
      float gain=mix(1.,.32,evening);
      vec3 cold=vec3(dot(col,vec3(.3,.48,.22)))*vec3(.3,.55,.95);
      col=mix(col*vec3(.86,.95,1.),cold,gain*sky+.03+evening*.63);
      col*=mix(vec3(.59,.68,.85),vec3(.9,1.,1.),lights*(1.-evening));
    }
    if(mode==3.){
      col*=vec3(1.14,1.,.89);
      col+=vec3(.57,.19,.04)*sky*(.25+.75*bright);
    }
    col+=flash*vec3(.53,.69,.97)*(.2+bright*1.2)*(.21+sky);
    gl_FragColor=vec4(radiance(col),1.);
  }`

function mistField(view, index) {
  const group = new T.Group()
  const rand = random(480)
  const data = new Uint8Array(128 * 128)
  for (let i = 0; i < data.length; i++) data[i] = rand() * 255
  const noise = new T.DataTexture(data, 128, 128, T.RedFormat)
  noise.minFilter = noise.magFilter = T.LinearFilter
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.needsUpdate = true
  const shader = new T.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      field: { value: noise },
      tint: { value: new T.Color(districts[index].color).convertLinearToSRGB() },
    },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: vertex,
    fragmentShader: `
      varying vec2 vUv;
      uniform float t;
      uniform vec3 tint;
      uniform sampler2D field;
      void main(){
        vec2 st=(vUv*vec2(4.,2.)-vec2(t*.35,t*.12))*.008;
        float value=texture2D(field,st).r*.5+texture2D(field,st*2.3).r*.3+texture2D(field,st*6.2).r*.2;
        float falloff=max(0.,1.-length(vUv*2.-1.));
        gl_FragColor=vec4(tint,falloff*.068*smoothstep(.25,.78,value));
      }`,
  })
  shader.addEventListener('dispose', () => noise.dispose())
  for (const [x, y, w, h] of view.mist) {
    const d = rand() * 280 + 150
    const cloud = new T.Mesh(new T.PlaneGeometry(w * d * 0.0018, h * d * 0.0018), shader)
    cloud.position.copy(project(x, y, d))
    group.add(cloud)
  }
  group.tick = (t) => (shader.uniforms.t.value = t)
  return group
}

function petals() {
  const rand = random(443)
  const outline = new T.Shape()
  outline.moveTo(-0.5, 0)
  outline.bezierCurveTo(-0.1, 0.55, 0.49, 0.59, 0.5, 0.16)
  outline.lineTo(0.38, 0)
  outline.lineTo(0.5, -0.16)
  outline.bezierCurveTo(0.49, -0.59, -0.1, -0.55, -0.5, 0)
  const geo = new T.ShapeGeometry(outline, 6)
  const pos = geo.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setZ(i, pos.getY(i) ** 2 * 0.7)
  const mesh = new T.InstancedMesh(
    geo,
    new T.MeshBasicMaterial({ color: 0xffb3d2, side: T.DoubleSide, transparent: true, opacity: 0.83 }),
    94,
  )
  mesh.frustumCulled = false
  const obj = new T.Object3D()
  const seeds = Array.from({ length: mesh.count }, () => [
    rand() * 2200,
    rand() * 1170,
    rand() * 128 + 13,
    rand(),
  ])
  mesh.tick = (t) => {
    seeds.forEach(([x, y, d, s], i) => {
      const h = (y + t * (35 + s * 70)) % 1170
      obj.position.copy(project(((x + t * 17 + Math.sin(d + t) * 37 + 0.3 * h) % 2200) - 270, h - 116, d))
      obj.rotation.set(t * 1.6 + s * 13, d + t * 2.5, s + t)
      obj.scale.setScalar(0.125 + 0.175 * s)
      mesh.setColorAt(i, shade.setScalar(0.58 + 0.42 * Math.abs(Math.sin(t * 1.6 + s * 13))))
      obj.updateMatrix()
      mesh.setMatrixAt(i, obj.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor.needsUpdate = true
  }
  const shade = new T.Color()
  return mesh
}

export async function overview(index) {
  const view = views[index]
  const post = cinematic()
  const [city, atlas, geo, antlers, interiorMap] = await Promise.all([
    texture(index === 1 ? 'port' : districts[index].id),
    view.ad ? makeSigns() : null,
    geometry('courier'),
    index === 2 ? shrineProjection() : null,
    texture('interiors'),
  ])
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera((2 * Math.atan(H / 2000) * 180) / Math.PI, W / H, 0.1, 1500)
  const whale = index === 1 ? spirit(1) : null
  if (whale) scene.add(whale)
  const uniforms = {
    interiorMap: { value: interiorMap },
    vapor: { value: weatherField() },
    wet: { value: 0 },
    eventId: { value: 0 },
    roofMask: { value: silhouette(index) },
    city: { value: city },
    t: { value: 0 },
    district: { value: index },
    mode: { value: 0 },
    flash: { value: 0 },
  }
  const mat = new T.ShaderMaterial({
    uniforms,
    vertexShader: vertex,
    fragmentShader: backdrop,
    side: T.DoubleSide,
  })
  const base = new T.Mesh(new T.PlaneGeometry(W, H), mat)
  base.position.z = -1000
  scene.add(base)
  const hasWalls = !!view.left
  for (const [edge, side] of [
    [view.left, -1],
    [view.right, 1],
  ]) {
    if (!edge) continue
    const wall = facade(edge, side, mat)
    wall.scale.x = 1.09
    wall.position.x = -side * near * 0.063
    scene.add(wall)
  }
  if (antlers) {
    const tower = panel(
      [
        [784, 245],
        [958, 245],
        [958, 519],
        [784, 519],
      ].map(([x, y]) => project(x, y, 755)),
      antlers,
    )
    scene.add(tower)
  }
  const rotation = index === 1 ? [3, 2, 7, 0, 4, 6, 2, 5, 3, 7, 4, 2] : [5, 4, 2, 7, 6, 3]
  let sign
  if (view.ad) {
    sign = hologram(atlas, rotation[0], 0.9)
    const ad = panel(
      view.ad.map(([x, y]) => project(x, y, view.side ? near - 0.05 : 780)),
      sign,
    )
    if (view.side) {
      ad.scale.x = 1.09
      ad.position.x = -near * 0.063
    }
    scene.add(ad)
  }
  const rain = new Rain(index),
    lights = new Lights(1024)
  const sail = index === 1 ? portArrival(scene, city, uniforms) : null
  const mist = mistField(view, index)
  const blossoms = index === 2 ? petals() : null
  scene.add(lights, rain, mist)
  if (blossoms) scene.add(blossoms)
  const routes = makeRoutes(view.routes, project, scene, geo, city)
  const streams =
    view.roads?.map((path, i) =>
      stream(path, index === 0 ? 95 : 15, index === 0 ? 11 : 6, lights, project, !!i),
    ) || []
  const beacons = view.lights.map(([x, y]) => {
    const side = hasWalls
      ? x <= (index === 0 ? 402 : 198)
        ? -1
        : x >= (index === 0 ? 1259 : 1584)
          ? 1
          : 0
      : 0
    const p = project(x, y, side ? near - 0.2 : 998)
    if (side) p.x = p.x * 1.09 - side * near * 0.063
    return p
  })

  function render(renderer, state) {
    const { w, h, t, mode, flash, rainfall, reduced, look, passBy } = state
    const aspect = w / h
    const parallax = reduced ? 0 : 1
    const zoom = look.zoom
    const height = (Math.min(W / aspect, H) * 0.951) / zoom
    const width = height * aspect
    const wander = Math.sin(t * 0.16) * parallax
    const drift = Math.sin(t * 0.21) * parallax
    const rangeX = (W - width) / 2,
      rangeY = (H - height) / 2
    const focus = (districts[index].focus - W / 2) * clamp((1.44 - aspect) / 1, 0, 1)
    const panX = focus + (rangeX - Math.sign(look.x) * focus) * look.x * 0.944
    const panY = look.y * rangeY * 0.91
    camera.position.set(
      look.x * 0.55 + look.hoverX * 0.18 + 0.26 * wander,
      0.3 * look.y + 0.13 * drift + 0.08 * look.hoverY,
      0,
    )
    const cx = clamp(panX + 8 * wander + 9 * look.hoverX, -rangeX + 3, rangeX - 3)
    const cy = clamp(panY + 6 * drift + 6 * look.hoverY, -rangeY + 2, rangeY - 2)
    camera.setViewOffset(W, H, rangeX + cx, rangeY + cy, width, height)
    if (sign) {
      sign.uniforms.time.value = t
      sign.uniforms.id.value = rotation[Math.floor(t / 10) % rotation.length]
    }
    if (whale) {
      const d = 410 + 62 * Math.sin(t * 0.21)
      const x = 1206 + 59 * Math.cos(t * 0.32),
        y = 212 + 18 * Math.sin(t * 0.64)
      whale.position.copy(project(x, y, d))
      whale.scale.setScalar(100.6 + 0.95 * Math.sin(t * 0.55))
      whale.tick(t, 1, h * 0.61 * look.zoom)
      whale.rotation.y -= 0.53
      whale.rotation.x += 0.138
      whale.rotation.z -= 0.09
    }
    if (antlers) antlers.uniforms.time.value = t
    uniforms.t.value = t
    uniforms.mode.value = mode
    uniforms.flash.value = flash
    uniforms.eventId.value = state.eventId ?? 0
    uniforms.wet.value = rainfall
    rain.update(state)
    mist.tick(t)
    blossoms?.tick(t)
    sail?.(t, lights)
    for (const f of streams) f(t)
    for (const f of routes) f(t, lights, passBy)
    beacons.forEach((v, i) => {
      const pulse = Math.pow(Math.max(0, Math.sin(t * 3 + i * 1.7)), 6)
      const d = -v.z
      lights.addLight(v, d * (i % 4 ? 0.028 : 0.049), colors.red, 0.12 + 0.95 * pulse)
    })
    lights.flush(h)
    post.render(renderer, scene, camera, state)
  }
  return {
    render,
    dispose({ preserveScene = false } = {}) {
      post.dispose()
      uniforms.roofMask.value.dispose()
      if (preserveScene) {
        atlas?.dispose()
        uniforms.vapor.value.dispose()
      }
      dispose(scene, preserveScene)
    },
  }
}
