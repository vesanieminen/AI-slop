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

export async function paintedView(index) {
  const image = new Image()
  image.src = './assets/' + districts[index].id + '.webp'
  await image.decode()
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
