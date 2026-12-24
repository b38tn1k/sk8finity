import * as T from 'three'
import { skyDome } from './horizon'

export function random(seed = 3) {
  return () => ((seed = (Math.imul(1664525, seed) + 1013904223) | 0) >>> 0) / 4294967296
}
export function canvas(w: number, h: number) {
  const el = document.createElement('canvas')
  el.width = w
  el.height = h
  return el.getContext('2d')!
}
export function texture(c: CanvasRenderingContext2D, pixel = false) {
  const t = new T.CanvasTexture(c.canvas)
  t.colorSpace = T.SRGBColorSpace
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.magFilter = pixel ? T.NearestFilter : T.LinearFilter
  t.anisotropy = 4
  return t
}
export function concrete() {
  const c = canvas(256, 256),
    rand = random(9)
  c.fillStyle = '#e2dfdc'
  c.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 55000; i++) {
    c.fillStyle = rand() > 0.43 ? '#70697718' : '#ffffff55'
    c.fillRect(Math.floor(rand() * 256), Math.floor(rand() * 256), 1, 1)
  }
  for (let i = 0; i < 850; i++) {
    c.fillStyle = rand() > 0.4 ? '#51425913' : '#ffffff66'
    c.fillRect(rand() * 256, rand() * 256, rand() * 5, rand() * 1.6)
  }
  for (let i = 0; i < 10; i++) {
    const x = rand() * 256,
      y = rand() * 256
    c.strokeStyle = '#55485419'
    c.lineWidth = rand() * 2
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + 10, y + 6, x + 13, y + 35)
    c.stroke()
  }
  return texture(c, true)
}
export function checkers() {
  const c = canvas(32, 32)
  c.fillStyle = '#fbf5da'
  c.fillRect(0, 0, 32, 32)
  c.fillStyle = '#171929'
  c.fillRect(0, 0, 16, 16)
  c.fillRect(16, 16, 16, 16)
  return texture(c, true)
}
export function decal(type: 'logo' | 'arrows' | 'warning') {
  const c = canvas(512, 128)
  if (type === 'logo') {
    c.fillStyle = '#121221'
    c.fillRect(0, 0, 512, 128)
    c.save()
    c.transform(1, 0, -0.19, 1, 19, 0)
    c.font = 'italic 1000 94px "Arial Black", Arial, sans-serif'
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillStyle = '#dbff34'
    c.fillText('SK8FINITY', 248, 72, 466)
    c.restore()
    for (let j = 0; j < 2; j++) for (let i = 0; i < 64; i += 2) c.fillRect((i + j) * 8, 119, 8, 9)
  } else if (type === 'arrows') {
    for (let i = 0; i < 3; i++) {
      const x = 66 + i * 132
      c.fillStyle = '#fffbeb'
      c.beginPath()
      c.moveTo(x, 8)
      c.lineTo(x + 74, 8)
      c.lineTo(x + 128, 64)
      c.lineTo(x + 74, 120)
      c.lineTo(x, 120)
      c.lineTo(x + 54, 64)
      c.fill()
    }
  } else {
    c.fillStyle = '#212037'
    c.fillRect(0, 0, 512, 128)
    c.fillStyle = '#f9b947'
    for (let i = -1; i < 9; i++) {
      c.beginPath()
      c.moveTo(64 * i, 0)
      c.lineTo(64 * i + 35, 0)
      c.lineTo(64 * i - 23, 128)
      c.lineTo(64 * i - 58, 128)
      c.fill()
    }
  }
  return texture(c, true)
}
export function wrapPanorama(c: CanvasRenderingContext2D) {
  return skyDome(texture(c, true))
}
