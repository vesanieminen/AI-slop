import * as T from 'three'
import { colors, random, clamp } from './world.js'

import { craft } from './kestrel.js'
const point = new T.Vector3()
export function engineLights(ship, lights, t, brightness = 1) {
  const size = ship.scale.x
  ship.updateMatrixWorld()
  for (const s of [-1, 1]) {
    lights.addLight(
      point.set(s * 1.746, 0.04, 3.14).applyMatrix4(ship.matrixWorld),
      4.1 * size,
      colors.blue,
      brightness,
    )
    lights.addLight(
      point.set(s * 1.11, 0.069, -3.49).applyMatrix4(ship.matrixWorld),
      4.6 * size,
      colors.white,
      0.85 * brightness,
    )
  }
  if (Math.sin(t * 5) > 0.955)
    lights.addLight(
      point.set(0, 1.26, 0.9).applyMatrix4(ship.matrixWorld),
      5 * size,
      colors.red,
      brightness,
    )
}

export function makeRoutes(data, project, group, geo, panorama) {
  const ships = []
  const routes = data.map(([duration, phase, size, ...coords], i) => {
    const ship = craft(geo, panorama, i % 3)
    const curve = new T.CatmullRomCurve3(coords.map((p) => project(...p)))
    const dir = new T.Vector3()
    group.add(ship)
    ships.push(ship)
    return (t, lights) => {
      const u = (t / duration + phase) % 1
      curve.getPoint(u, ship.position)
      curve.getTangent(u, dir)
      ship.rotation.order = 'YXZ'
      ship.rotation.set(Math.asin(dir.y), Math.atan2(-dir.x, -dir.z), 0.14 * Math.sin(u * 6 + i))
      ship.scale.setScalar(size * clamp(Math.min(u, 1 - u) * 7, 0, 1))
      ship.material.uniforms.time.value = t
      ship.material.uniforms.mileage.value = t * 38
      ship.material.uniforms.fog.value = clamp((-ship.position.z - 170) / 900, 0, 0.9)
      engineLights(ship, lights, t + i)
    }
  })
  return (t, lights, passBy, camera) => {
    for (const route of routes) route(t, lights)
    passBy(ships, camera, t)
  }
}

export function stream(points, count, duration, lights, project, reverse = false) {
  const rand = random(52 + count)
  const curve = new T.CatmullRomCurve3(points.map((p) => project(...p)))
  const cars = Array.from({ length: count }, () => [rand(), rand(), rand()])
  const v = new T.Vector3()
  return (t) => {
    for (const [u, x, w] of cars) {
      const k = (u + t / duration) % 1
      curve.getPoint(reverse ? 1 - k : k, v)
      v.x += (x - 0.5) * 8
      const gain = Math.min(1, k * 14, (1 - k) * 14) * (0.4 + w * 0.56)
      lights.addLight(v, 6 + w * 4, reverse ? colors.white : colors.red, gain)
    }
  }
}

// Street traffic uses a single instanced draw per body style. The instanced
// matrix supplies road camber and pitch. Lamp masks share the body geometry.
function streetBody(tall) {
  const pos = [],
    norm = [],
    ids = []
  const a = new T.Vector3(),
    b = new T.Vector3(),
    c = new T.Vector3()
  function quad(p, q, r, s, id) {
    a.fromArray(q).sub(c.fromArray(p))
    b.fromArray(r).sub(c)
    a.cross(b).normalize()
    for (const v of [p, q, r, p, r, s]) {
      pos.push(...v)
      norm.push(...a)
      ids.push(id)
    }
  }
  function shell(rows, id) {
    let last
    for (const [z, y, w, h, top = 1] of rows) {
      const o = [
        [-w, y, z],
        [-w * top, y + h, z],
        [w * top, y + h, z],
        [w, y, z],
      ]
      if (last)
        for (let k = 0; k < 4; k++) {
          const j = (k + 1) % 4
          quad(last[k], o[k], o[j], last[j], id)
        }
      else quad(...o, id)
      last = o
    }
    quad(...last.reverse(), id)
  }
  function box(x, y, z, w, h, d, id) {
    const l = x - w * 0.5,
      r = x + w * 0.5
    const front = z - d * 0.5,
      back = z + d * 0.5
    const q = [
      [l, y, front],
      [l, y + h, front],
      [r, y + h, front],
      [r, y, front],
    ]
    const p = q.map(([a, b]) => [a, b, back])
    quad(...q, id)
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4
      quad(q[i], p[i], p[j], q[j], id)
    }
    quad(...p.reverse(), id)
  }
  shell(
    [
      [-2.27, 0.23, 0.84, 0.44, 0.918],
      [-2.04, 0.18, 0.98, 0.564, 0.932],
      [-0.81, 0.16, 1.02, 0.721, 0.91],
      [1.71, 0.19, 1.01, 0.687, 0.91],
      [2.25, 0.25, 0.877, 0.513, 0.97],
    ],
    0,
  )
  shell(
    [
      [-1.42, 0.689, 0.879, 0.11, 0.95],
      [-0.64, 0.77, 0.926, tall ? 0.969 : 0.628, 0.78],
      [tall ? 1.83 : 1.04, 0.79, 0.927, tall ? 0.95 : 0.596, 0.78],
      [tall ? 2.124 : 1.865, 0.742, 0.907, tall ? 0.91 : 0.171, 0.81],
    ],
    1,
  )
  box(0, tall ? 1.7 : 1.342, tall ? 0.593 : 0.18, 1.51, 0.091, tall ? 2.571 : 1.764, 0)
  for (const s of [-1, 1]) {
    box(s * 0.622, 0.548, -2.267, 0.448, 0.075, 0.05, 2)
    box(s * 0.596, 0.605, 2.25, 0.459, 0.093, 0.037, 3)
    box(s * 0.865, 0.771, -0.05, 0.076, tall ? 0.95 : 0.56, 0.123, 0)
    if (tall) box(s * 0.869, 0.75, 1.033, 0.072, 0.881, 1.809, 0)
    for (const z of [-1.468, 1.457]) {
      for (let j = 0; j < 8; j++) {
        const v = (i, x, d) => [
          x * s,
          0.329 + Math.sin((i * Math.PI) / 4) * d,
          z + Math.cos((i * Math.PI) / 4) * d,
        ]
        quad(v(j, 0.824, 0.337), v(j + 1, 0.824, 0.337), v(j + 1, 1.013, 0.337), v(j, 1.013, 0.337), 4)
        quad(v(j, 1.013, 0.337), v(j + 1, 1.013, 0.337), v(j + 1, 1.017, 0.19), v(j, 1.017, 0.19), 4)
        quad(v(j, 1.017, 0.19), v(j + 1, 1.017, 0.19), v(j + 1, 1.017, 0.0), v(j, 1.017, 0.0), 5)
      }
    }
  }
  box(0, 0.468, 2.258, 0.37, 0.11, 0.018, 5)
  box(0, 0.326, -2.252, 1.24, 0.148, 0.037, 4)
  box(0, 0.704, 2.245, 1.56, 0.034, 0.035, 3)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(norm, 3))
  geo.setAttribute('part', new T.Float32BufferAttribute(ids, 1))
  return geo
}

export function streetTraffic(scene, road, lights, seed, uniforms) {
  const rand = random(seed * 19)
  const cars = []
  for (let i = 0; i < 8; i++) {
    const total = i < 4 ? 39 : 31
    for (let k = 0; k < total; k++) {
      const type = rand() < 0.26 ? 1 : 0
      cars.push({
        start: ((k + rand() * 0.56) * 1100) / total,
        lane: (2.1 + 4.3 * (i % 4)) * (i < 4 ? -1 : 1),
        speed: (24 - (i % 4) * 3) * (i < 4 ? 1 : -1),
        color: new T.Color(
          [0x596a76, 0x899aa4, 0x292f33, 0x973021, 0xc3781a, 0x334369, 0xaaa9b6][Math.floor(rand() * 7)],
        ),
        type,
      })
    }
  }
  const material = new T.ShaderMaterial({
    uniforms,
    side: T.DoubleSide,
    vertexShader: `
      attribute float part;
      varying vec3 vPaint,n,world;
      varying float surface;
      void main(){
        surface=part;
        vPaint=instanceColor;
        n=mat3(instanceMatrix)*normal;
        world=(instanceMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader: `
      varying vec3 vPaint,n,world;
      varying float surface;
      uniform samplerCube probe;
      uniform float probeLod;
      uniform vec3 haze;
      void main(){
        vec3 v=normalize(cameraPosition-world);
        vec3 r=reflect(-v,n);
        float rim=1.-abs(dot(n,v));
        float part=floor(surface+.5);
        vec3 env=probeLod>0.?textureLod(probe,r,probeLod*.31).rgb:vec3(.11,.18,.28)*max(0.,r.y);
        vec3 color=vPaint*(.18+.45*max(n.y,0.))+.18*env+rim*rim*.065;
        if(part==1.)color=vec3(.003,.011,.022)+env*(.042+.27*rim*rim);
        if(part==2.)color=vec3(3.9,6.1,9.3);
        if(part==3.)color=vec3(8.7,.013,.028);
        if(part==4.)color=vec3(.004);
        if(part==5.)color=vec3(.39,.421,.49);
        float fog=smoothstep(82.,546.,distance(world,cameraPosition));
        gl_FragColor=vec4(mix(color,haze*haze,fog),1.);
      }`,
  })
  const groups = [false, true].map((tall) => {
    const mesh = new T.InstancedMesh(streetBody(tall), material, cars.length)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    mesh.layers.enable(2)
    scene.add(mesh)
    return mesh
  })
  const node = new T.Object3D()
  const p = new T.Vector3()
  const view = new T.Vector3()
  return (distance, t, camera, tier) => {
    camera.getWorldDirection(view)
    const limit = [135, 235, 312, 395][tier]
    for (const group of groups) group.count = 0
    for (const car of cars) {
      const offset = car.start + t * car.speed - distance + 397
      const d = (((offset % 1100) + 1100) % 1100) - 397
      const s = d + distance
      const intensity = clamp(1.34 - Math.abs(d) * 0.002, 0, 1)
      const facing = car.speed > 0 ? 1 : -1
      const head = d < 0 ? -1 : 1
      const color = car.speed * head > 0 ? colors.red : colors.white
      const x = road.x(s) + car.lane,
        y = road.y(s)
      const behind = view.dot(p.set(x, y, -s).sub(camera.position)) < -8
      if (behind) continue
      if (Math.abs(d) < limit) {
        node.position.set(x, y + 0.06, -s)
        const yaw = Math.atan((road.x(s - 2) - road.x(s + 2)) * 0.25)
        const pitch = Math.atan((road.y(s + 2) - road.y(s - 2)) * 0.25 * Math.cos(yaw))
        node.rotation.set(pitch * facing, yaw + (facing < 0 ? Math.PI : 0), 0, 'YXZ')
        node.updateMatrix()
        const group = groups[car.type]
        group.setMatrixAt(group.count, node.matrix)
        group.setColorAt(group.count++, car.color)
        for (const side of [-0.61, 0.61]) {
          lights.addLight(
            p.set(side, 0.59, 2.31 * head * facing).applyMatrix4(node.matrix),
            3.7,
            color,
            0.92 * intensity,
          )
        }
      } else lights.addLight(p.set(x, y + 1, -s), 6.4, color, intensity)
      lights.addLight(p.set(x, y + 0.28, -s + 3.46 * head), 10, color, 0.23 * intensity)
    }
    for (const group of groups) {
      group.instanceMatrix.needsUpdate = true
      if (group.instanceColor) group.instanceColor.needsUpdate = true
    }
  }
}
