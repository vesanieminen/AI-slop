import * as T from 'three'
import { random } from './world.js'

// Wayfinding lives on a separate texture so workshop doors, temple signs
// and dock numbers don't consume the ad slots or enter the ad rotation.
const vertical = ['サイバーパンク', '東京', '新宿', '渋谷', '六本木', '天空神社', '夜光', '雲上庭園']
const docks = ['05', '04', 'A-12', '17', 'C-3', '28', '09', '07']
let map
export async function wayfinding() {
  if (map) return map
  const font = new FontFace('District', 'url(./assets/ward.ttf)', { weight: '700' })
  await Promise.all([
    font.load(),
    document.fonts.load('800 32px Orbitron'),
    document.fonts.load('700 48px "Space Grotesk"'),
  ])
  document.fonts.add(font)
  const sheet = document.createElement('canvas')
  sheet.width = sheet.height = 2048
  const c = sheet.getContext('2d')
  const r = random(84131)
  for (let i = 0; i < 16; i++) {
    c.save()
    c.translate((i % 4) * 512, Math.floor(i / 4) * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    c.fillStyle = '#061123'
    c.fillRect(0, 0, 512, 512)
    c.textAlign = 'center'
    if (i < 8) {
      const letters = vertical[i]
      const color = [
        '#ff1a86',
        '#ff459b',
        '#5ce8ff',
        '#91c9ff',
        '#ff67c2',
        '#ff311e',
        '#9f6fff',
        '#ffbb60',
      ][i]
      c.fillStyle = color + '28'
      c.fillRect(22, 3, 468, 506)
      c.strokeStyle = color
      c.lineWidth = 3
      c.strokeRect(21, 3, 470, 506)
      c.shadowColor = color
      c.shadowBlur = 22
      c.textBaseline = 'middle'
      c.translate(256, 20)
      c.scale(1, 1 / letters.length)
      c.fillStyle = color
      c.font = '700 381px District'
      for (const letter of letters) {
        c.save()
        c.translate(0, 231)
        if (letter === 'ー') c.rotate(Math.PI / 2)
        c.fillText(letter, 0, 0)
        c.shadowBlur = 8
        c.fillStyle = '#fff0e4'
        c.fillText(letter, 0, 0)
        c.restore()
        c.translate(0, 470)
      }
    } else {
      c.fillStyle = '#374659'
      c.fillRect(0, 0, 512, 512)
      c.fillStyle = '#e7e5d7'
      c.font = '700 84px District'
      c.fillText(i < 10 ? '東京港' : i < 14 ? '新東京' : '中央駅', 256, 104)
      c.font = '700 45px "Space Grotesk"'
      c.fillText(i < 10 ? 'TOKYO PORT' : i < 14 ? 'NEO TOKYO' : 'CENTRAL', 256, 156)
      c.font = '800 245px Orbitron'
      c.fillText(docks[i - 8], 256, 401, 433)
      c.fillStyle = '#101922'
      c.fillRect(0, 453, 512, 40)
      c.fillStyle = '#f9b654'
      c.transform(1, 0, -0.55, 1, 266, 0)
      for (let k = -1; k < 11; k++) c.fillRect(k * 54, 453, 28, 40)
      c.globalAlpha = 0.38
      c.fillStyle = '#071422'
      for (let j = 0; j < 8000; j++) c.fillRect(r() * 780 - 260, r() * 512, r() * 5, 3 * r() ** 4)
    }
    c.restore()
  }
  map = new T.CanvasTexture(sheet)
  map.anisotropy = 4
  return map
}
