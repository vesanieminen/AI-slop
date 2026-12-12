import { districts, random, clamp } from './world.js'

// Browsers without WebGL can still visit the overlooks and play the score.
export function canvasRenderer() {
  const domElement = document.createElement('canvas')
  const ctx = domElement.getContext('2d', { alpha: false })
  function setSize(w, h) {
    domElement.width = w
    domElement.height = h
  }
  return { domElement, ctx, setSize }
}

async function load(file) {
  const image = new Image()
  image.src = './assets/' + file
  await image.decode()
  return image
}

// Pre-composite the two layers of the shrine projection once. The rest of
// the canvas can then pan and scale without running a blur on every frame.
async function projection() {
  const [ink, mark] = await Promise.all([load('reindeer.webp'), load('vaadin-symbol.svg')])
  const layer = document.createElement('canvas')
  layer.width = 696
  layer.height = 1096
  const p = layer.getContext('2d')
  p.scale(4, 4)
  p.globalCompositeOperation = 'lighter'
  p.drawImage(ink, 16, 9, 142, 206)
  p.drawImage(mark, 70, 234, 34, 29)
  p.filter = 'blur(3px) brightness(2)'
  p.drawImage(layer, 0, 0, 174, 274)
  p.filter = 'blur(16px)'
  p.drawImage(layer, 0, 0, 174, 274)
  return layer
}

export async function paintedView(index) {
  const [image, shrine] = await Promise.all([
    load(districts[index].id + '.webp'),
    index === 2 ? projection() : null,
  ])
  const rand = random(328)
  const drops = Array.from({ length: 750 }, () => [rand(), rand(), rand()])
  function render({ ctx }, { w, h, t, look, mode, flash, rainfall }) {
    const ratio = Math.max(w / image.width, h / image.height) * look.zoom
    const width = w / ratio,
      height = h / ratio
    const range = (image.width - width) * 0.5
    const focus = (districts[index].focus - image.width * 0.5) * clamp(1.44 - w / h, 0, 1)
    const x = clamp(range + focus + (range - Math.sign(look.x) * focus) * look.x, 0, range * 2)
    const y = (image.height - height) * 0.5 * (1 + look.y)
    ctx.drawImage(image, x, y, width, height, 0, 0, w, h)
    if (mode) {
      ctx.fillStyle = ['', '#00083377', '#09173888', '#ff80182e'][mode]
      ctx.fillRect(0, 0, w, h)
    }
    if (shrine) {
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.91 + 0.06 * Math.sin(t * 5)
      ctx.drawImage(shrine, (784 - x) * ratio, (245 - y) * ratio, 174 * ratio, 274 * ratio)
      ctx.restore()
    }
    if (flash) {
      ctx.fillStyle = 'rgba(180,202,255,' + flash + ')'
      ctx.fillRect(0, 0, w, h)
    }
    ctx.lineWidth = 0.85
    ctx.strokeStyle = '#b9defa35'
    ctx.beginPath()
    for (let i = 0; i < rainfall * drops.length; i++) {
      const [u, v, z] = drops[i]
      const a = ((((u - t * z * 0.06) % 1) + 1) % 1) * w
      const b = ((v + t * z) % 1) * h
      ctx.moveTo(a, b)
      ctx.lineTo(a - z * 1.6, b + z * 14)
    }
    ctx.stroke()
  }
  return { render, dispose() {} }
}
