import * as T from 'three'
import hallVertex from './hall.vert?raw'
import hallFragment from './hall.frag?raw'
import shafts from './shafts.frag?raw'
import finish from './finish.frag?raw'
import { particles } from './sparks.js'

async function request(name) {
  const response = await fetch('./' + name)
  if (!response.ok) throw Error('Missing asset ' + name)
  return response
}
async function load(name, repeat = true) {
  const image = await createImageBitmap(await (await request(name)).blob(), {
    premultiplyAlpha: 'none',
    colorSpaceConversion: 'none',
  })
  const tx = new T.Texture(image)
  tx.flipY = false
  if (repeat) tx.wrapS = tx.wrapT = T.RepeatWrapping
  tx.anisotropy = repeat ? 2 : 1
  tx.needsUpdate = true
  return tx
}
async function mesh() {
  let data = await (await request('hall.bin')).arrayBuffer()
  if (new Uint8Array(data)[0] === 31 && new Uint8Array(data)[1] === 139) {
    if (typeof DecompressionStream === 'function') {
      const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))
      data = await new Response(stream).arrayBuffer()
    } else {
      const { gunzipSync } = await import('three/addons/libs/fflate.module.js')
      data = gunzipSync(new Uint8Array(data)).buffer
    }
  }
  const [n, count] = new Uint32Array(data, 0, 2)
  if (data.byteLength !== 16 + n * 32 + count * 4) throw Error('Incomplete hall geometry')
  const g = new T.BufferGeometry()
  function streamAttribute(name, type, k, offset) {
    const buffer = new type(data, 16, (n * 32) / type.BYTES_PER_ELEMENT)
    const step = 32 / type.BYTES_PER_ELEMENT
    const dest = new type(n * k)
    for (let i = 0; i < n; i++)
      for (let j = 0; j < k; j++) dest[k * i + j] = buffer[i * step + offset / type.BYTES_PER_ELEMENT + j]
    g.setAttribute(name, new T.BufferAttribute(dest, k, type !== Float32Array))
  }
  streamAttribute('position', Float32Array, 3, 0)
  streamAttribute('normal', Int8Array, 3, 12)
  streamAttribute('paint', Uint8Array, 3, 15)
  streamAttribute('finish', Uint8Array, 4, 18)
  streamAttribute('uv', Uint16Array, 2, 22)
  streamAttribute('chart', Uint16Array, 2, 26)
  streamAttribute('baked', Uint8Array, 3, 26)
  streamAttribute('mapped', Uint8Array, 1, 30)
  g.setIndex(new T.BufferAttribute(new Uint32Array(data, 16 + n * 32, count), 1))
  return g
}
async function signs(g, labels) {
  await document.fonts.load('700 64px Barlow')
  const canvas = document.createElement('canvas'),
    W = 2048
  canvas.width = canvas.height = W
  const ctx = canvas.getContext('2d')
  ctx.textAlign = 'center'
  let x = 0,
    y = 0,
    h = 0
  const uv = g.attributes.uv
  for (const item of labels.sort((a, b) => b.h - a.h)) {
    const w = Math.min(504, Math.max(120, Math.round(item.w * 155)))
    const height = Math.min(370, Math.max(42, Math.round((w * item.h) / item.w)))
    if (x + w > W) {
      y += h + 6
      x = 0
      h = 0
    }
    if (y + height > W) throw Error('Sign atlas overflow')
    if (item.style === 'sign') {
      ctx.fillStyle = '#' + item.bg
      ctx.fillRect(x, y, w, height)
    }
    ctx.fillStyle = '#' + item.color
    ctx.font = '700 ' + Math.round(height * (item.style === 'ink' ? 1.23 : 0.955)) + 'px Barlow'
    const metrics = ctx.measureText(item.text)
    ctx.fillText(item.text, x + w / 2, y + (height + metrics.actualBoundingBoxAscent) / 2, w * 0.887)
    for (let i = 0; i < 4; i++)
      uv.setXY(item.offset + i, (x + 1 + (i % 2) * (w - 2)) / W, (y + 1 + (i >> 1) * (height - 2)) / W)
    x += w + 6
    h = Math.max(h, height)
  }
  const tx = new T.CanvasTexture(canvas)
  tx.flipY = false
  tx.anisotropy = 4
  return tx
}
function buffer() {
  return new T.WebGLRenderTarget(1, 1, { minFilter: T.LinearMipmapLinearFilter, generateMipmaps: true })
}
export async function createRenderer(canvas) {
  const renderer = new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: false,
    preserveDrawingBuffer: true,
    depth: false,
    powerPreference: 'high-performance',
  })
  const [g, layout, slab, steel, indirect, environment, sunMap] = await Promise.all([
    mesh(),
    request('layout.json').then((r) => r.json()),
    load('floor.webp'),
    load('steel.webp'),
    load('light.webp', false),
    load('reflections.webp'),
    load('sun.png', false),
  ])
  // Never let neighbouring lightmap charts bleed into one another at distance.
  indirect.generateMipmaps = false
  indirect.minFilter = T.LinearFilter
  const signage = await signs(g, layout.labels)
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(62, 1, 0.046, 76)
  const hdr = buffer(),
    reflection = buffer(),
    mist = buffer()
  const rayMatrix = new T.Matrix4()
  hdr.samples = 4
  const arcs = [
    [-4.29, 1.051, -0.32],
    [-8.88, 1.051, -0.32],
    [5.56, 1.051, -4.51],
  ].map((p) => new T.Vector3(...p))
  const flash = new T.Vector3(),
    viewport = new T.Vector2(),
    beam = new T.Vector3()
  const uniforms = {}
  for (const [name, value] of Object.entries({
    slab,
    steel,
    indirect,
    environment,
    sunMap,
    signage,
    arcs,
    flash,
    viewport,
    beam,
    rayMatrix,
    origin: camera.position,
    mist: null,
    mirror: 1,
    torch: 0,
    reflected: null,
    quality: 1,
    hdr: null,
  }))
    uniforms[name] = { value }
  const material = new T.ShaderMaterial({ uniforms, vertexShader: hallVertex, fragmentShader: hallFragment })
  // Cut-out lettering gets a separate short draw range. Opaque geometry can
  // use early depth rejection without any discards in its fragment shader.
  const signsMaterial = new T.ShaderMaterial({
    uniforms,
    vertexShader: hallVertex,
    fragmentShader: hallFragment,
    defines: { LETTERING: 1 },
  })
  const ids = g.index.array,
    finishData = g.attributes.finish.array
  const decals = [],
    opaque = []
  for (let i = 0; i < ids.length; i += 3) {
    const dst = finishData[4 * ids[i] + 2] === 5 ? decals : opaque
    dst.push(ids[i], ids[i + 1], ids[i + 2])
  }
  ids.set(opaque)
  ids.set(decals, opaque.length)
  g.addGroup(0, opaque.length, 0)
  g.addGroup(opaque.length, decals.length, 1)
  scene.add(new T.Mesh(g, [material, signsMaterial]))
  const effects = particles(scene, arcs, uniforms)
  const post = new T.Scene()
  const screen = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: 'varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader: finish,
    }),
  )
  const finalMaterial = screen.material
  const volume = new T.ShaderMaterial({
    uniforms,
    depthTest: false,
    depthWrite: false,
    vertexShader: finalMaterial.vertexShader,
    fragmentShader: shafts,
  })
  screen.frustumCulled = false
  post.add(screen)
  function resize(scale, aa = true) {
    if (hdr.samples !== (aa ? 4 : 0)) {
      hdr.dispose()
      hdr.samples = aa ? 4 : 0
    }
    const width = Math.round(innerWidth * scale),
      height = Math.round(innerHeight * scale)
    renderer.setSize(width, height, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
    viewport.set(width, height)
    hdr.setSize(width, height)
    mist.setSize(Math.ceil(width * 0.385), Math.ceil(height * 0.385))
    reflection.setSize(Math.ceil(width * 0.38), Math.ceil(height * 0.38))
  }
  function draw(time, torch, quality = 1) {
    uniforms.torch.value = +torch
    uniforms.quality.value = quality
    camera.getWorldDirection(beam)
    for (let i = 0; i < 3; i++) {
      const t = time + i * 2.7
      flash.setComponent(
        i,
        Math.sin(t * 1.89 + i) > -0.6 ? 1.53 + 0.47 * Math.sin(t * 35) + 0.17 * Math.sin(t * 53) : 0.018,
      )
    }
    effects.material.uniforms.clock.value = time
    if (quality) {
      effects.visible = false
      uniforms.reflected.value = null
      uniforms.mirror.value = -1
      material.side = signsMaterial.side = T.BackSide
      renderer.setRenderTarget(reflection)
      renderer.render(scene, camera)
      uniforms.reflected.value = reflection.texture
      uniforms.mirror.value = 1
      material.side = signsMaterial.side = T.FrontSide
    }
    effects.visible = true
    renderer.setRenderTarget(hdr)
    renderer.render(scene, camera)
    uniforms.hdr.value = hdr.texture
    rayMatrix.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
    renderer.setRenderTarget(mist)
    screen.material = volume
    renderer.render(post, camera)
    renderer.setRenderTarget(null)
    screen.material = finalMaterial
    uniforms.mist.value = mist.texture
    renderer.render(post, camera)
  }
  return { resize, draw, camera, walls: layout.walls, arcs, flash }
}
