import * as T from 'three'
import { model, paint } from './vehicles.js'
import { weatherField } from './atmosphere.js'
import { colors, vertex } from './world.js'
const point = new T.Vector3()
const loop = T.MathUtils.euclideanModulo
const smoothstep = (low, high, x) => T.MathUtils.smoothstep(x, low, high)

function wake(clock, display) {
  const mesh = new T.Mesh(
    new T.PlaneGeometry(76, 132),
    new T.ShaderMaterial({
      uniforms: {
        clock,
        vapor: { value: weatherField() },
        gain: { value: 1 },
        display: { value: +display },
      },
      transparent: true,
      depthWrite: false,
      vertexShader: vertex,
      blending: T.AdditiveBlending,
      fragmentShader: /*glsl*/ `
  uniform float clock,gain,display;
  uniform sampler2D vapor;
  varying vec2 vUv;
  void main(){
    float x=(vUv.x-.5)*76.,z=(1.-vUv.y)*132.;
    vec2 uv=vec2(x,z-3.82*clock)*.023;
    float noise=texture2D(vapor,uv).r;
    float spray=texture2D(vapor,uv*2.9).g;
    float side=abs(x)-z*.282;
    float ridge=side+(noise-.5)*3.;
    float crest=exp(-abs(ridge)*.75);
    float waves=pow(max(0.,cos(side*2.2+z*.06+noise*5.-clock*1.1)),4.);
    float fan=exp(-abs(side)*.21)*waves;
    float screw=exp(-abs(x)*.29)*smoothstep(30.,45.,z)*(1.-smoothstep(53.,121.,z));
    float foam=(crest+.31*fan+screw*.81)*(.48+1.1*spray)*noise;
    float fade=smoothstep(.0,11.,z)*(1.-smoothstep(35.,132.,z));
    float lights=exp(-abs(x)*.21)*exp(-abs(z-50.)*.073)*display;
    gl_FragColor=vec4(vec3(.28,.65,.82)*foam+vec3(1.,.51,.19)*lights*spray*3.,gain*fade);
  }`,
    }),
  )
  mesh.rotation.x = -Math.PI * 0.5
  mesh.renderOrder = 2
  return mesh
}

function freighter(scene, material, u, display = false) {
  const craft = new T.Mesh(model('ship'), material)
  const water = wake(u.t, display)
  craft.layers.enable(2)
  scene.add(craft, water)
  return (t, lights, x, y, z, yaw, scale, opacity = 1) => {
    craft.visible = water.visible = opacity > 0.01
    if (!craft.visible) return
    const roll = 0.017 * Math.sin(t * 1.61 + z * 0.14)
    craft.position.set(x, y + 0.135 * Math.sin(t * 1.17), z)
    craft.rotation.set(roll * 0.43, yaw, roll, 'YXZ')
    craft.scale.setScalar(scale)
    craft.updateMatrixWorld()
    water.rotation.set(-Math.PI * 0.5, yaw, 0, 'YXZ')
    water.position.set(x + 44 * scale * Math.sin(yaw), y + 0.09, z + 44 * scale * Math.cos(yaw))
    water.scale.setScalar(scale)
    water.material.uniforms.gain.value = opacity
    const blink = 0.3 + 0.65 * Math.max(0, Math.sin(t * 4.12))
    lights.addLight(
      point.set(0, 17.64, 11).applyMatrix4(craft.matrixWorld),
      7.2 * scale,
      colors.red,
      blink * opacity,
    )
    for (const i of [-1, 1])
      lights.addLight(
        point.set(4.7 * i, 8.2, 16.3).applyMatrix4(craft.matrixWorld),
        8 * scale,
        colors.gold,
        0.98 * opacity,
      )
  }
}

export function portArrival(scene, city, u) {
  const material = paint(city, u, true)
  material.transparent = true
  const path = new T.CatmullRomCurve3(
    [
      [105, -29, -222],
      [62, -29, -252],
      [42, -29, -315],
      [67, -29, -404],
      [91, -29, -521],
    ].map((p) => new T.Vector3(...p)),
  )
  const pos = new T.Vector3(),
    dir = new T.Vector3()
  const sail = freighter(scene, material, u, true)
  return (t, lights) => {
    const moment = (t + 8) % 91
    path.getPointAt(moment / 91, pos)
    path.getTangentAt(moment / 91, dir)
    const { x, z } = pos
    const yaw = Math.atan2(-dir.x, -dir.z)
    const fade = smoothstep(0, 6, moment) * (1 - smoothstep(62, 90, moment))
    material.uniforms.fade.value = fade
    sail(t, lights, x, -29, z, yaw, 0.76, fade)
  }
}

function canal(scene, material, u, road) {
  const boats = Array.from({ length: 5 }, (_, i) => ({
    dir: i % 2 ? 1 : -1,
    move: freighter(scene, material, u),
  }))
  return (s, t, lights) => {
    boats.forEach(({ dir, move }, i) => {
      const offset = loop(167 + i * 288 + dir * t * 5 - s + 720, 1440) - 720
      const d = s + offset
      const yaw = Math.atan((road.x(d - 5) - road.x(d + 5)) * 0.1) + (dir < 0 ? Math.PI : 0)
      move(t, lights, road.x(d) + dir * 9.5, 26, -d, yaw, 0.871, 1 - smoothstep(446, 674, Math.abs(offset)))
    })
  }
}

function railway(scene, material, blocks) {
  const cars = new T.InstancedMesh(model('commuter'), material, 80)
  cars.frustumCulled = false
  cars.layers.enable(2)
  scene.add(cars)
  const obj = new T.Object3D()
  return (s, t, lights) => {
    let count = 0
    for (const part of blocks.values()) {
      for (const [x, y, z, offset, sign] of part.tracks) {
        const d = Math.abs(-z - s)
        if (d > 615) continue
        const track = z + sign * 2.37
        const at = loop(t * 21.7 + offset, 359) - 179.5
        obj.rotation.y = sign > 0 ? 0 : Math.PI
        for (let j = 0; j < 6; j++) {
          const delta = sign * (at + (2.5 - j) * 19.43)
          if (Math.abs(delta) > 109) continue
          obj.position.set(x + delta, y + 0.09, track)
          obj.updateMatrix()
          cars.setMatrixAt(count++, obj.matrix)
          if ((j === 0 || j === 5) && Math.abs(delta) < 89) {
            const r = sign * (j === 0 ? 9.76 : -9.75)
            lights.addLight(
              point.set(x + delta + r, y + 1.58, track + 1),
              8.4,
              j ? colors.red : colors.white,
              1,
            )
          }
        }
      }
    }
    cars.visible = count > 0
    cars.count = count
    cars.instanceMatrix.needsUpdate = true
  }
}

function zeppelins(scene, material, road) {
  // The liner seen to the left of the sun gate follows an east-west
  // crossing above the district. The others fly along the avenue.
  const crossing = new T.Mesh(model('liner'), material)
  crossing.layers.enable(2)
  crossing.scale.setScalar(0.54)
  scene.add(crossing)
  const airships = Array.from({ length: 3 }, () => {
    const vessel = new T.Mesh(model('liner'), material)
    vessel.layers.enable(2)
    scene.add(vessel)
    return vessel
  })
  return (s, t, lights) => {
    crossing.visible = s < 1050
    if (crossing.visible) {
      const theta = 0.036 * t - 0.77
      crossing.position.set(
        44 + 299 * Math.sin(theta),
        438 + 4 * Math.sin(0.31 * t),
        -413 + 37 * Math.cos(theta),
      )
      crossing.rotation.set(
        0.013 * Math.cos(t * 0.32),
        Math.atan2(-299 * Math.cos(theta), 37 * Math.sin(theta)),
        0.021 * Math.sin(t * 0.21),
        'YXZ',
      )
      crossing.updateMatrixWorld()
      lights.addLight(
        point.set(0, 12, 4).applyMatrix4(crossing.matrixWorld),
        11,
        colors.red,
        0.78 * Math.max(0, Math.sin(t * 5.31)),
      )
      lights.addLight(point.set(11, 0, 0).applyMatrix4(crossing.matrixWorld), 14, colors.gold, 0.67)
    }
    airships.forEach((v, i) => {
      const dir = i % 2 ? 1 : -1
      const delta = loop(497 + i * 472 + dir * t * 8.46 - s + 708, 1416) - 708
      const distance = s + delta
      const x = road.x(distance)
      const y = road.height(distance)
      // Clear the spire and upper ribs of every solar gate.
      const k = 1 - smoothstep(0, 550, distance)
      v.position.set(
        x + dir * (14 + 17 * k),
        Math.max(490, y + 197) + 18 * i + 3 * Math.sin(t * 0.38 + i),
        -distance,
      )
      v.rotation.set(
        0.012 * Math.sin(0.53 * t + i),
        Math.atan((road.x(distance - 20) - road.x(distance + 20)) / 40) + (dir < 0 ? Math.PI : 0),
        0.026 * Math.cos(t * 0.21 + i),
        'YXZ',
      )
      v.visible = Math.abs(delta) < 695
      if (!v.visible) return
      v.updateMatrixWorld()
      const a = 1 - smoothstep(478, 670, Math.abs(delta))
      for (const k of [-1, 1])
        lights.addLight(point.set(k * 11.8, 0, 0).applyMatrix4(v.matrixWorld), 18, colors.gold, a)
      lights.addLight(
        point.set(0, 12, 4).applyMatrix4(v.matrixWorld),
        16,
        colors.red,
        a * Math.pow(Math.max(0, Math.sin(4 * t + i)), 3),
      )
    })
  }
}

export function transitTraffic(scene, road, blocks, panorama, u, district) {
  const material = paint(panorama, u)
  const movement = district === 1 ? canal(scene, material, u, road) : railway(scene, material, blocks)
  const air = district === 3 ? zeppelins(scene, material, road) : null
  return (s, t, lights) => {
    movement(s, t, lights)
    air?.(s, t, lights)
  }
}
