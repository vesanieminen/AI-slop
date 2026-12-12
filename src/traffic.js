import * as T from 'three'
import { colors, random, clamp } from './world.js'

// Swept cross-sections, in vehicle space. The nose points down -Z.
function body(style) {
  const pos = [],
    metal = [],
    normal = []
  const a = new T.Vector3(),
    b = new T.Vector3()
  function quad(p, q, r, s, c) {
    const n = a.subVectors(q, p).cross(b.subVectors(r, p)).normalize()
    for (const v of [p, q, r, p, r, s]) {
      pos.push(v.x, v.y, v.z)
      metal.push(...c)
      normal.push(n.x, n.y, n.z)
    }
  }
  function hull(x, y, rings, c) {
    let last
    for (const [z, w, h, dy = 0] of rings) {
      const current = [
        [w, h * 0.5],
        [w * 0.73, h],
        [-w * 0.73, h],
        [-w, h * 0.5],
        [-w, -h * 0.5],
        [-w * 0.8, -h],
        [w * 0.8, -h],
        [w, -h * 0.5],
      ].map(([u, v]) => new T.Vector3(x + u, y + dy + v, z))
      if (last)
        for (let j = 0; j < 8; j++) quad(last[j], last[(j + 1) % 8], current[(j + 1) % 8], current[j], c)
      last = current
    }
    for (let i = 1; i < 7; i++) quad(last[0], last[i], last[i + 1], last[0], c)
  }
  const paint = [
    [0.17, 0.23, 0.3],
    [0.58, 0.36, 0.15],
    [0.4, 0.46, 0.54],
  ][style]
  const dark = [0.035, 0.051, 0.08],
    glass = [0.055, 0.16, 0.22],
    lamp = [0.92, 0.023, 0.04],
    front = [0.7, 0.92, 1]
  hull(
    0,
    0,
    [
      [-4, 0, 0],
      [-3.8, 1.08, 0.24],
      [-1.3, 1.8, 0.56],
      [1.9, 1.84, 0.6],
      [3.6, 1.62, 0.45],
    ],
    paint,
  )
  hull(
    0,
    0.4,
    [
      [-2.8, 1.1, 0.01],
      [-0.65, 1.35, 0.67],
      [1.05, 1.29, 0.72],
      [2.6, 0.9, 0.13],
    ],
    glass,
  )
  hull(
    0,
    1.03,
    [
      [-0.63, 1, 0.04],
      [0.7, 1.1, 0.15],
      [1.2, 0.92, 0.07],
    ],
    paint,
  )
  hull(
    0,
    -0.26,
    [
      [-3.25, 0.84, 0.15],
      [0.5, 1.59, 0.48],
      [3.4, 1.25, 0.32],
    ],
    dark,
  )
  hull(
    0,
    0.16,
    [
      [3.6, 1.55, 0.18],
      [3.7, 1.55, 0.18],
    ],
    dark,
  )
  hull(
    0,
    0.19,
    [
      [3.7, 1.47, 0.07],
      [3.74, 1.47, 0.07],
    ],
    lamp,
  )
  for (const s of [-1, 1]) {
    hull(
      s * 1.65,
      0.17,
      [
        [-2.93, 0, 0],
        [-2.66, 0.35, 0.27],
        [0.9, 0.45, 0.42],
        [3.86, 0.52, 0.45, 0.22],
      ],
      dark,
    )
    hull(
      s * 1.72,
      0.29,
      [
        [-2.66, 0.32, 0.14],
        [0.9, 0.48, 0.29],
        [3.5, 0.57, 0.36, 0.22],
      ],
      paint,
    )
    hull(
      s * 1.72,
      0.4,
      [
        [3.86, 0.41, 0.19],
        [3.92, 0.41, 0.19],
      ],
      lamp,
    )
    hull(
      s * 0.9,
      0.02,
      [
        [-4, 0.36, 0.09],
        [-3.79, 0.36, 0.09],
      ],
      front,
    )
    hull(
      s * 1.1,
      0.68,
      [
        [-1.62, 0.1, 0.16],
        [1.76, 0.11, 0.21],
      ],
      paint,
    )
    hull(
      s * 1.78,
      0.78,
      [
        [1.54, 0.08, 0],
        [3.9, 0.07, 0.45, 0.26],
        [4.18, 0.06, 0.37, 0.31],
      ],
      paint,
    )
    hull(
      s * 2.15,
      0.22,
      [
        [0.4, 0.04, 0.05],
        [3.4, 0.1, 0.04, 0.17],
      ],
      style === 1 ? front : lamp,
    )
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setAttribute('paint', new T.Float32BufferAttribute(metal, 3))
  geo.setAttribute('normal', new T.Float32BufferAttribute(normal, 3))
  return geo
}

export function flyer(style = 0) {
  const ship = new T.Mesh(
    body(style),
    new T.ShaderMaterial({
      uniforms: { fog: { value: 0 }, evening: { value: 0 } },
      side: T.DoubleSide,
      vertexShader: `
      attribute vec3 paint;
      varying vec3 vColor;
      uniform float fog,evening;
      void main(){
        vec3 n=mat3(modelMatrix)*normal;
        n=normalize(n);
        vec3 col=paint;
        if(paint.r<.9 && paint.b<1.){
          col*=.24+.52*max(0.,n.y)+.08*n.z;
          col+=max(n.x,0.)*vec3(.02,.17,.24)+max(-n.x,0.)*vec3(.22,.04,.082);
          col+=vec3(.49,.65,.82)*pow(max(0.,dot(n,normalize(vec3(.32,.85,.33)))),12.);
          col+=evening*vec3(.42,.28,.09)*max(0.,n.y);
        }
        vColor=mix(col,vec3(.25,.36,.48),fog);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: 'varying vec3 vColor; void main(){gl_FragColor=vec4(vColor,1.);}',
    }),
  )
  return ship
}

const point = new T.Vector3()
export function engineLights(ship, lights, t, brightness = 1) {
  const size = ship.scale.x
  ship.updateMatrixWorld()
  for (const s of [-1, 1]) {
    lights.addLight(
      point.set(s * 1.72, 0.4, 4.04).applyMatrix4(ship.matrixWorld),
      6.2 * size,
      colors.red,
      brightness,
    )
    lights.addLight(
      point.set(s * 0.93, 0.04, -4.15).applyMatrix4(ship.matrixWorld),
      6 * size,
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

export function makeRoutes(data, project, group) {
  return data.map(([duration, phase, size, ...coords], i) => {
    const ship = flyer(i % 3)
    const curve = new T.CatmullRomCurve3(coords.map((p) => project(...p)))
    const dir = new T.Vector3()
    group.add(ship)
    return (t, lights, passBy) => {
      const u = (t / duration + phase) % 1
      curve.getPoint(u, ship.position)
      curve.getTangent(u, dir)
      ship.rotation.order = 'YXZ'
      ship.rotation.set(Math.asin(dir.y), Math.atan2(-dir.x, -dir.z), 0.14 * Math.sin(u * 6 + i))
      ship.scale.setScalar(size * clamp(Math.min(u, 1 - u) * 7, 0, 1))
      ship.material.uniforms.fog.value = clamp((-ship.position.z - 170) / 900, 0, 0.9)
      engineLights(ship, lights, t + i)
      if (i === 0 && u > 0.12 && u < 0.88) passBy(ship.position.x / -ship.position.z, -ship.position.z)
    }
  })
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
