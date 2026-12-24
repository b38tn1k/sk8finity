import * as T from 'three'
import { horizon, panoramaProjection } from './horizon'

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
export function wire() {
  const c = canvas(32, 32)
  c.lineWidth = 2.5
  c.strokeStyle = '#201e35'
  c.beginPath()
  c.moveTo(0, 0)
  c.lineTo(32, 32)
  c.moveTo(0, 32)
  c.lineTo(32, 0)
  c.stroke()
  return texture(c, true)
}
const moods = {
  Sunset: [
    '#372b79',
    '#86559e',
    '#ef8292',
    '#ffae73',
    '#ffe598',
    '#a75777',
    '#754570',
    '#443960',
    '#302e52',
    '#201f3a',
    '#ffcb89',
  ],
  Midnight: [
    '#090e30',
    '#19245a',
    '#324296',
    '#5664b5',
    '#db82da',
    '#473d88',
    '#322b68',
    '#252553',
    '#181a3e',
    '#11122c',
    '#60ffff',
  ],
  Daybreak: [
    '#1372be',
    '#42a5ec',
    '#7ec9f5',
    '#a8e3ff',
    '#ffeed4',
    '#93a9c4',
    '#737fa3',
    '#536687',
    '#3c4d69',
    '#2f4152',
    '#fffbeb',
  ],
}
// A seamless pixel panorama follows the camera heading. The low skyline leaves
// the horizon visible from the elevated editing camera as well as from the floor.
export function panorama(sky: keyof typeof moods) {
  const w = 4096,
    h = 1024,
    c = canvas(w, h),
    r = random(88),
    a = moods[sky],
    night = sky === 'Midnight'
  const gradient = c.createLinearGradient(0, 80, 0, 664)
  ;[0, 0.42, 0.67, 0.84, 1].forEach((p, i) => gradient.addColorStop(p, a[i]))
  c.fillStyle = gradient
  c.fillRect(0, 0, w, h)
  for (let i = 0; i < (night ? 1900 : 350); i++) {
    c.fillStyle = r() < 0.6 ? '#ffffffbb' : '#ffffff66'
    c.fillRect(Math.floor(r() * w), Math.floor(r() * 505), 1 + r() * 1.5, 1)
  }
  for (let i = 0; i < 240; i++) {
    const x = r() * w,
      y = 375 + r() * 210,
      sz = 15 + 115 * r()
    c.fillStyle = night ? '#c1a0ff17' : sky === 'Daybreak' ? '#ffffff55' : '#fec3a868'
    for (let j = 0; j < 4; j++) c.fillRect(x + r() * sz, y + r() * 10, sz * r(), 1 + 3 * r())
  }
  const sx = 2014,
    sy = 517
  const glow = c.createRadialGradient(sx, sy, 25, sx, sy, 180)
  glow.addColorStop(0, night ? '#97c6ff66' : '#ffef88bf')
  glow.addColorStop(1, '#ffffaf00')
  c.fillStyle = glow
  c.fillRect(sx - 182, sy - 182, 364, 364)
  c.fillStyle = night ? '#f9f7ff' : '#fff4b4'
  const rad = night ? 26 : 56
  for (let y = -rad; y <= rad; y++) {
    const l = Math.floor(Math.sqrt(rad * rad - y * y))
    if (night || y < 0 || y % 9 > 1) c.fillRect(sx - l, sy + y, 2 * l, 1)
  }
  // Four planes of skyline with stepped silhouettes, water towers and aerials.
  for (let layer = 0; layer < 4; layer++) {
    const base = 650 + layer * 54
    for (let x = -1; x < w;) {
      const bw = Math.floor(14 + r() * (32 + layer * 15))
      const y = base - Math.floor(23 + r() * (79 + layer * 8) + (r() > 0.84 ? 58 : 0))
      c.fillStyle = a[5 + layer]
      c.fillRect(x, y, bw, 950 - y)
      c.fillRect(x + bw * 0.12, y - 7, bw * 0.42, 8)
      if (r() < 0.2) {
        c.fillRect(x + 8, y - 34, 2, 34)
        c.fillRect(x + 5, y - 18, 9, 2)
        c.fillStyle = '#fff3a6'
        c.fillRect(x + 8, y - 35, 2, 2)
      } else if (r() < 0.15) {
        c.fillRect(x + bw * 0.3, y - 19, 15, 14)
        c.fillRect(x + bw * 0.3 + 3, y - 6, 2, 8)
        c.fillRect(x + bw * 0.3 + 11, y - 6, 2, 8)
        c.beginPath()
        c.moveTo(x + bw * 0.3 - 2, y - 19)
        c.lineTo(x + bw * 0.3 + 7, y - 25)
        c.lineTo(x + bw * 0.3 + 17, y - 19)
        c.fill()
      }
      c.fillStyle = '#211c462e'
      c.fillRect(x + bw * 0.7, y, bw * 0.3, 900 - y)
      c.fillStyle = '#ffbb9038'
      c.fillRect(x, y, 2, 900 - y)
      for (let j = y + 6; j < Math.min(846, base + 100); j += 6 + layer * 2)
        for (let i = x + 4; i < x + bw - 5; i += 5 + layer) {
          const light = r()
          if (light < 0.55) continue
          c.fillStyle = light > (night ? 0.7 : 0.91) ? a[10] + 'bb' : '#e7ddee23'
          c.fillRect(i, j, 2 + layer * 0.66, 2 + layer * 0.8)
        }
      x += bw - 1
    }
  }
  c.fillStyle = a[9]
  c.fillRect(0, 860, w, 164)
  return wrapPanorama(c)
}
export function wrapPanorama(c: CanvasRenderingContext2D) {
  const map = texture(c, true)
  map.wrapT = T.ClampToEdgeWrapping
  const { value, update } = horizon()
  const sky = { pano: { value: map }, skyRotation: { value } }
  const mat = new T.ShaderMaterial({
    uniforms: sky,
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      'varying vec3 dir;void main(){dir=position;vec4 pos=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=pos.xyww;}',
    fragmentShader: `varying vec3 dir;
    ${panoramaProjection}
    void main() {
      gl_FragColor = vec4(scenery(panoramaUV(dir)), 1.);
      #include <colorspace_fragment>
    }`,
  })
  const scene = new T.Mesh(new T.SphereGeometry(3500, 48, 24), mat)
  scene.frustumCulled = false
  scene.renderOrder = -100
  return { scene, sky, map, update }
}
