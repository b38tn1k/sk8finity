import * as T from 'three'
import { canvas, random, texture, wrapPanorama } from './art'
import { surround } from './surround'
import { warehouse } from './warehouse'
import { hangar } from './hangar'
import { terrainScale, groundRows, skyDome } from './horizon'
import { airTemple } from './skylines'
import { extinction, lavaDeck } from './extinction'
import type { Park, Sky } from './model'
type Outdoor = keyof typeof groundRows
type Pixel = [number, number]

// Only this sky uses a pre-rendered panorama. Keep the dome and the ground
// on the same texture uniform, including while the image is decoding.
function dreamSky(invalidate: () => void) {
  const swatch = canvas(1, 1)
  swatch.fillStyle = '#47325e'
  swatch.fillRect(0, 0, 1, 1)
  const dome = skyDome(texture(swatch))
  const image = new Image()
  image.onload = () => {
    const map = new T.Texture(image)
    map.colorSpace = T.SRGBColorSpace
    map.wrapS = T.RepeatWrapping
    map.anisotropy = 4
    map.needsUpdate = true
    dome.map.dispose()
    dome.map = dome.sky.pano.value = map
    invalidate()
  }
  // Leaving the scene (or resizing the park) also disposes the placeholder.
  dome.map.addEventListener('dispose', () => (image.onload = null))
  image.src = new URL('./assets/sloppy-puppy-slugs.webp', import.meta.url).href
  return dome
}

function outdoors(sky: Outdoor, invalidate: () => void) {
  if (sky === 'Sloppy Puppy Slugs') return dreamSky(invalidate)
  if (sky === 'Air Temple') return airTemple()
  if (sky === 'Extinction Event') return extinction()
  const w = 4096,
    c = canvas(w, 1024),
    r = random(824)
  const beach = sky === 'Boardwalk',
    desert = sky === 'Red Rock'
  function rect(col: string, x: number, y: number, a: number, b: number) {
    c.fillStyle = col
    c.fillRect(x, y, a, b)
  }
  function polygon(color: string, pts: Pixel[]) {
    c.fillStyle = color
    c.beginPath()
    for (const [x, y] of pts) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  function line(color: string, stroke: number, ...pts: Pixel[]) {
    c.strokeStyle = color
    c.lineWidth = stroke
    c.beginPath()
    for (const [x, y] of pts) c.lineTo(x, y)
    c.stroke()
  }
  function disc(col: string, x: number, y: number, rad: number) {
    c.beginPath()
    c.arc(x, y, rad, 0, Math.PI * 2)
    c.fillStyle = col
    c.fill()
  }
  function gradient(y: number, end: number, colors: string[]) {
    const g = c.createLinearGradient(0, y, 0, end)
    colors.forEach((col, i) => g.addColorStop(i / (colors.length - 1), col))
    c.fillStyle = g
    c.fillRect(0, y, w, end - y)
  }
  gradient(
    0,
    620,
    desert
      ? ['#272550', '#aa4467', '#f88444', '#ffd572']
      : beach
        ? ['#2047b6', '#328dd5', '#50c9e6', '#fff1b0']
        : ['#233f92', '#638ce3', '#83cbee', '#fff5dc'],
  )
  rect('#d4b792', 0, 620, w, 405)
  const sun = desert ? 2010 : 1590
  disc('#fff9cc', sun, 502, desert ? 49 : 31)
  for (let i = 0; i < 143; i++) {
    const x = r() * w,
      y = 373 + 156 * r(),
      l = 28 + r() * 100
    for (let j = 0; j < 5; j++)
      rect(desert ? '#ffddb548' : '#fffdf67c', x + r() * 31, y + j * 3, l * (1 - r() * 0.7), 2 + r() * 5)
  }
  for (let n = 0; n < 3; n++) {
    const offset = desert ? 90 : 40
    const pts: Pixel[] = [[0, 640]]
    for (let i = 0; i <= 128; i++) {
      const x = i * 32
      const up = (Math.sin((i * Math.PI) / 8) + Math.cos((i * Math.PI) / 16)) * 0.21 + 0.53
      pts.push([x, 582 + n * 20 - up * offset - (i % 128 === 0 ? 0 : r() * 16)])
    }
    polygon(
      (desert
        ? ['#ba5463', '#9a4155', '#763651']
        : beach
          ? ['#7197bb', '#527cac', '#477c99']
          : ['#84adc4', '#687fa1', '#5b8891'])[n],
      [...pts, [w, 640]],
    )
  }
  const palm = (x: number, base: number, h: number) => {
    c.save()
    c.translate(x, base)
    c.scale(h / 165, h / 165)
    polygon('#473145', [
      [-6, 0],
      [-5, -60],
      [7, -155],
      [13, -155],
      [5, -60],
      [6, 0],
    ])
    line('#8e5853', 2, [5, 0], [3, -60], [12, -151])
    for (let j = 0; j < 12; j++) {
      const a = (j * Math.PI) / 6
      c.save()
      c.translate(10, -150)
      c.scale(Math.cos(a) < 0 ? -1 : 1, 1)
      c.rotate(-0.28 + Math.sin(a) * 0.9)
      const n = 37 + r() * 44
      polygon(j % 2 ? '#155356' : '#173d4b', [
        [0, 0],
        [n * 0.39, -16],
        [n * 0.76, -14],
        [n, 5],
        [n * 0.76, -5],
        [n * 0.76, 1],
        [n * 0.6, -9],
        [n * 0.59, -2],
        [n * 0.44, -10],
        [n * 0.32, -3],
        [n * 0.3, -7],
      ])
      line('#548260', 1.7, [0, 0], [n * 0.39, -16], [n * 0.76, -14])
      c.restore()
    }
    c.restore()
  }
  if (beach) {
    gradient(558, 897, ['#84e3da', '#35abae', '#206e97', '#154965'])
    rect('#154965', 0, 895, w, 150)
    for (let j = 0; j < 1700; j++) {
      const x = r() * w,
        y = 558 + r() ** 2 * 295
      rect(Math.abs(x - sun) < 70 ? '#fff6b0cc' : '#c3faff63', x, y, r() * 45, 1 + r() * 2)
    }
    for (const x of [208, 786, 1344, 1748, 2676, 3510]) {
      polygon('#fff8d2', [
        [x, 559],
        [x + 16, 524],
        [x + 16, 559],
      ])
      polygon('#f16064', [
        [x + 18, 532],
        [x + 18, 559],
        [x + 29, 559],
      ])
      polygon('#323551', [
        [x - 5, 561],
        [x + 34, 561],
        [x + 29, 567],
        [x, 567],
      ])
    }
    for (const x of [720, 2025, 3230]) {
      const dark = '#573c55'
      for (let i = -200; i <= 200; i += 21) {
        rect(dark, x + i, 581, 7, 74)
        line('#795464', 3, [x + i, 589], [x + i + 22, 624])
      }
      rect('#a75b55', x - 200, 573, 410, 11)
      rect('#ffdc81', x - 201, 570, 412, 4)
      for (let j = 0; j < 5; j++) {
        const u = x - 190 + j * 37
        rect(j % 2 ? '#de5042' : '#fb9654', u, 545, 35, 25)
        rect('#493855', u + 7, 550, 22, 13)
        polygon('#ffdf91', [
          [u - 4, 545],
          [u + 17, 531],
          [u + 38, 545],
        ])
      }
      const u = x + 18,
        v = 501
      for (const d of [-31, 31]) line(dark, 6, [u + d, 571], [u, v])
      for (const rad of [70, 63, 26]) {
        c.strokeStyle = '#b8465d'
        c.lineWidth = 3
        c.beginPath()
        c.arc(u, v, rad, 0, Math.PI * 2)
        c.stroke()
      }
      for (let j = 0; j < 18; j++) {
        const t = (j * Math.PI) / 9,
          dx = u + 70 * Math.cos(t),
          dy = v + 70 * Math.sin(t)
        line('#faefe1', 1.7, [u, v], [dx, dy])
        rect(dark, dx - 7, dy - 1, 14, 10)
        rect(['#f35c38', '#ffb235', '#40dcd9'][j % 3], dx - 6, dy, 12, 7)
      }
      disc('#ef405b', u, v, 11)
      disc('#ffca56', u, v, 6)
    }
    for (const x of [130, 435, 1124, 1440, 1497, 2276, 2494, 2736, 3618, 3844]) {
      for (const [dy, color] of [
        [5, '#165570'],
        [2, '#fff4cf'],
        [0, '#eebf78'],
      ] as const) {
        c.beginPath()
        c.ellipse(x, 670 + dy, 64, 9, 0, 0, Math.PI * 2)
        c.fillStyle = color
        c.fill()
      }
      palm(x, 670, 105 + r() * 150)
    }
    // Draw the surf in the same panorama as the islands. The sand continues
    // into the textured foreground after the last wave, at every zoom level.
    gradient(686, 764, ['#43c8c800', '#70d9cc', '#b8e2c5', '#dfb880'])
    rect('#dfb880', 0, 764, w, 260)
    for (let x = 0; x < w; x += 2) {
      const a = (2 * Math.PI * x) / w
      const surf = 726 + Math.cos(a * 17) * 4 + Math.sin(a * 31) * 2 + Math.sin(a * 93)
      rect('#d4a975', x, surf, 2, 22)
      rect('#dfb880', x, surf + 10, 2, 40)
      rect('#fffbea', x, surf - 3, 2, 3 + r() * 2)
      if (r() < 0.6) rect('#f8ffebbb', x, surf - 4 - 8 * r(), 6, 1)
    }
  } else if (desert) {
    gradient(598, 1024, ['#e77f49', '#aa5549', '#452f48'])
    for (let i = 0; i < 33; i++) {
      const x = i * 126 + 45,
        h = 45 + r() * 126,
        b = 17 + r() * 60,
        y = 591 - h
      if (x > 1920 && x < 2110) continue
      polygon('#873741', [
        [x - 51, 599],
        [x - 12, y + 57],
        [x, y],
        [x + b, y],
        [x + b + 12, y + 62],
        [x + b + 36, 599],
      ])
      polygon('#d3663e', [
        [x - 48, 594],
        [x - 11, y + 55],
        [x, y],
        [x + b * 0.51, y],
        [x + b * 0.6, y + 37],
        [x + b * 0.46, y + 62],
        [x + b * 0.8, 592],
      ])
      rect('#fd9955', x, y, b, 4)
      for (let j = 0; j < 8; j++) rect('#68293a42', x - 4 + r() * b, y + 7, r() * 6, r() * (h - 7))
    }
    for (let x = 0; x < w; x += 215) {
      const y = 523 + 14 * Math.sin((2 * Math.PI * x) / w)
      rect('#402638', x, y, 7, 146)
      rect('#402638', x - 27, y + 10, 61, 6)
      for (const d of [-18, 16]) {
        c.beginPath()
        c.strokeStyle = '#402638'
        c.lineWidth = 1.7
        c.moveTo(x + d, y + 9)
        c.quadraticCurveTo(
          x + 90 + d,
          y + 55,
          x + 215 + d,
          532 + 14 * Math.sin((2 * Math.PI * (x + 215)) / w),
        )
        c.stroke()
      }
    }
    for (let j = 0; j < 37; j++) {
      const x = j * 110,
        y = 627 + r() * 68,
        h = 47 + r() * 78
      line('#37313b', 12, [x, y], [x, y - h])
      line('#37313b', 9, [x, y - h * 0.38], [x - 21, y - h * 0.53], [x - 21, y - h * 0.82])
      line('#37313b', 9, [x, y - h * 0.23], [x + 15, y - h * 0.33], [x + 15, y - h * 0.61])
    }
    for (const x of [446, 1605, 2980, 3667]) {
      rect('#312c43', x - 6, 512, 12, 150)
      rect('#452039', x - 51, 468, 102, 78)
      rect('#ffba54', x - 48, 471, 96, 72)
      rect('#912941', x - 44, 475, 88, 64)
      c.textAlign = 'center'
      c.fillStyle = '#fff1b1'
      c.font = '900 18px monospace'
      c.fillText('MOTEL', x, 494)
      c.font = 'italic 900 48px Arial'
      c.fillText('42', x, 534)
      polygon('#54dfc9', [
        [x - 70, 556],
        [x + 36, 556],
        [x + 36, 546],
        [x + 71, 565],
        [x + 36, 582],
        [x + 36, 572],
        [x - 70, 572],
      ])
    }
  } else {
    gradient(600, 1024, ['#95b072', '#52795f', '#2e3c52'])
    for (let i = 0; i < 120; i++) disc('#426e60', r() * w, 592, 22 + r() * 34)
    for (let i = 0; i < 8; i++) {
      const x = i * 512
      rect('#af6350', x, 506, 512, 100)
      rect('#844b47', x, 591, 512, 19)
      rect('#563e50', x, 498, 512, 10)
      rect('#ffda96', x, 495, 512, 4)
      for (let j = 0; j < 17; j++) {
        const u = x + j * 30 + 5
        for (const y of [518, 559]) {
          rect('#573b45', u, y, 24, 28)
          rect('#b2d4da', u + 2, y + 2, 20, 23)
          rect('#557691', u + 2, y + 6, 18, 19)
          rect('#d0b59f', u + 10, y, 2, 27)
          rect('#d0b59f', u - 1, y + 26, 27, 3)
        }
      }
      if (i % 2 === 0) continue
      const a = x + 223
      rect('#e3af84', a - 89, 463, 178, 148)
      polygon('#b95346', [
        [a - 103, 464],
        [a, 426],
        [a + 103, 464],
      ])
      rect('#254c6c', a - 91, 471, 182, 29)
      c.fillStyle = '#ffeeaa'
      c.font = '900 20px Arial'
      c.textAlign = 'center'
      c.fillText(['GYMNASIUM', 'WESTSIDE HIGH', 'LIBRARY', 'SCIENCE'][Math.floor(i / 2)], a, 493)
      for (let k = -1; k <= 1; k++) {
        rect('#54464c', a + k * 49 - 19, 521, 39, 90)
        rect('#91c2d7', a + k * 49 - 16, 525, 33, 40)
      }
      for (let k = 0; k < 4; k++)
        rect(k % 2 ? '#60546a' : '#c4b0a8', a - 94 - k * 4, 605 + k * 5, 188 + k * 8, 5)
      disc('#fff6d1', a, 447, 12)
      line('#27324c', 2, [a, 438], [a, 447], [a + 6, 449])
      palm(x + 77, 624, 167 + r() * 50)
      palm(x + 422, 621, 124 + r() * 57)
    }
    for (let j = 0; j < 65; j++) {
      const x = j * 64
      rect('#375565', x, 580, 3, 104)
      for (let k = 0; k < 8; k++) line('#42587199', 1, [x + k * 8, 580], [x + k * 8 - 80, 660])
    }
    rect('#364c61', 0, 581, w, 4)
  }
  return wrapPanorama(c)
}

function court(park: Park, sky: Outdoor) {
  const root = new T.Group(),
    w = park.cols * 21 + 96,
    d = park.rows * 21 + 90
  const c = canvas(1024, 768),
    r = random(17)
  const beach = sky === 'Boardwalk',
    school = sky === 'Schoolyard',
    temple = sky === 'Air Temple',
    jungle = sky === 'Extinction Event',
    dream = sky === 'Sloppy Puppy Slugs'
  c.fillStyle = beach ? '#b07c5d' : school ? '#407f7a' : temple ? '#dfad74' : dream ? '#382854' : '#65505a'
  c.fillRect(0, 0, 1024, 768)
  if (jungle) lavaDeck(c)
  if (dream) {
    for (const [index, color] of ['#ff7cb5', '#ffa984', '#e8fc79', '#66ffdb', '#88acff'].entries()) {
      const margin = 14 + index * 7
      c.strokeStyle = color
      c.lineWidth = 4
      c.strokeRect(margin, margin, 1024 - 2 * margin, 768 - 2 * margin)
    }
  }
  if (temple) {
    for (let x = 0; x < 1024; x += 64)
      for (let y = 0; y < 768; y += 64) {
        c.fillStyle = r() < 0.55 ? '#f4cf97' : '#efd0a2'
        c.fillRect(x + 1, y + 1, 62, 62)
      }
    c.strokeStyle = '#a44635'
    c.lineWidth = 7
    for (const d of [15, 36]) c.strokeRect(d, d, 1024 - 2 * d, 768 - 2 * d)
    c.strokeStyle = '#cf7132'
    c.lineWidth = 3
    for (const x of [62, 962])
      for (const y of [62, 706]) {
        for (const radius of [16, 21]) {
          c.beginPath()
          c.arc(x, y, radius, 0, Math.PI * 2)
          c.stroke()
        }
      }
  }
  if (beach)
    for (let i = 0; i < 64; i++) {
      c.fillStyle = i % 2 ? '#bd8b66' : '#c89576'
      c.fillRect(i * 16, 0, 14, 768)
      for (let j = 0; j < 6; j++) {
        c.fillStyle = '#5d4950'
        c.fillRect(i * 16 + 3, 124 * j + 5, 2, 2)
      }
    }
  if (school) {
    c.strokeStyle = '#f8e9bc'
    c.lineWidth = 5
    c.strokeRect(28, 27, 968, 714)
    for (const x of [28, 996]) {
      c.beginPath()
      c.arc(x, 384, 218, 0, Math.PI * 2)
      c.stroke()
    }
    c.fillStyle = '#fff0c0'
    c.fillRect(510, 27, 4, 714)
  }
  if (sky === 'Red Rock') {
    c.fillStyle = '#e5a648'
    for (const y of [41, 719]) {
      c.fillRect(0, y, 1024, 4)
      c.fillRect(0, y + 9, 1024, 4)
    }
    c.fillStyle = '#eee0c8'
    for (let j = 0; j < 13; j++) {
      c.fillRect(0, j * 63, 55, 5)
      c.fillRect(969, j * 63, 55, 5)
    }
  }
  for (let j = 0; j < 29000; j++) {
    c.fillStyle = r() < 0.4 ? '#12122628' : '#fffedb18'
    c.fillRect(r() * 1024, r() * 768, r() * 6, 2)
  }
  const top = new T.MeshStandardMaterial({ map: texture(c, true) })
  const edge = new T.MeshStandardMaterial({
    color: beach ? '#855443' : school ? '#39414e' : dream ? '#30213d' : jungle ? '#241d33' : '#964e3d',
  })
  const slab = new T.Mesh(new T.BoxGeometry(w * 2, d * 2, 54), [edge, edge, edge, edge, top, edge])
  slab.position.z = -43
  slab.receiveShadow = true
  root.add(slab)
  function box(
    g: T.Group,
    x: number,
    y: number,
    z: number,
    a: number,
    b: number,
    h: number,
    color: string,
  ) {
    const o = new T.Mesh(new T.BoxGeometry(a, b, h), new T.MeshStandardMaterial({ color }))
    o.position.set(x, y, z)
    g.add(o)
  }
  const sides: T.Group[] = []
  for (let i = 0; i < 4; i++) {
    const group = new T.Group(),
      ext = i % 2 ? d : w,
      off = i % 2 ? w : d
    group.rotation.z = (Math.PI / 2) * i
    group.position.set(-Math.sin(group.rotation.z) * off, Math.cos(group.rotation.z) * off, 0)
    if (school && i % 2) {
      box(group, 0, -14, 50, 6, 6, 132, '#292e44')
      box(group, 0, -22, 103, 81, 5, 50, '#fff6dc')
      for (const x of [-15, 15]) box(group, x, -25, 99, 2, 1, 20, '#b33c1c')
      for (const z of [89, 109]) box(group, 0, -25, z, 32, 1, 2, '#b33c1c')
      const rim = new T.Mesh(
        new T.TorusGeometry(14, 1.8, 6, 18),
        new T.MeshBasicMaterial({ color: '#f76029' }),
      )
      rim.position.set(0, -40, 89)
      group.add(rim)
      const net = new T.Mesh(
        new T.CylinderGeometry(13, 7, 19, 10, 2, true),
        new T.MeshBasicMaterial({ color: '#fff', wireframe: true }),
      )
      net.rotation.x = Math.PI / 2
      net.position.set(0, -40, 79)
      group.add(net)
    } else if (school) {
      for (let j = 0; j < 4; j++)
        box(group, 0, -18 - j * 14, 39 - j * 15, ext * 1.48, 14, 14, j % 2 ? '#ffae39' : '#254975')
    } else if (jungle) {
      box(group, 0, 0, -11, ext * 2, 8, 10, '#321f33')
      box(group, 0, 0, -5, ext * 2, 8, 3, '#ff8732')
      for (let j = -1; j <= 1; j++)
        box(group, j * (ext - 14), 0, -4, 22, 12, 7, '#483440')
    } else if (dream) {
      // A low edge keeps the whole panorama visible from deck height.
      box(group, 0, 0, -10, ext * 2, 6, 12, '#241737')
      box(group, 0, 0, -3, ext * 2, 7, 2, '#8dffe5')
    } else if (temple) {
      const count = Math.ceil(ext / 67)
      for (let j = 0; j <= count; j++) {
        const x = -ext + (2 * ext * j) / count
        box(group, x, 0, 8, 10, 10, 48, '#bd4024')
        box(group, x, 0, 32, 13, 13, 5, '#6c332b')
        box(group, x, 0, 36, 9, 9, 5, '#ffbf31')
      }
      box(group, 0, 0, 19, ext * 2, 8, 7, '#a43827')
      box(group, 0, 0, 23, ext * 2, 8, 2, '#ffbd57')
      box(group, 0, 0, 0, ext * 2, 6, 4, '#a43827')
    } else if (beach) {
      const count = Math.ceil(ext / 43)
      for (let j = 0; j <= count; j++)
        box(group, -ext + (2 * ext * j) / count, 0, 16, 9, 9, 64, '#805143')
      for (const z of [12, 40]) box(group, 0, 0, z, ext * 2, 6, 5, '#f9e2af')
    } else {
      for (let j = -2; j <= 2; j++) {
        box(group, j * ext * 0.37, 0, 1, ext * 0.33, 17, 34, '#d8bd97')
        for (let k = -1; k <= 1; k++)
          box(group, (j * 0.37 + k * 0.1) * ext, -9, 3, ext * 0.045, 2, 16, '#e34e1c')
      }
    }
    root.add(group)
    sides.push(group)
  }
  return {
    root,
    update(camera: T.PerspectiveCamera, fly: boolean) {
      sides.forEach(
        (group) =>
          (group.visible = fly || group.position.dot(camera.position) < group.position.lengthSq()),
      )
    },
  }
}
const lighting: Record<Sky, [string, string, number, string]> = {
  Warehouse: ['#d8e5ff', '#ffe0a4', 2.05, '#ffcd96'],
  Boardwalk: ['#dfffff', '#fff3d7', 2.3, '#ffe6d0'],
  Schoolyard: ['#f0f4ff', '#ffe1ac', 2.14, '#ffe8d9'],
  'Red Rock': ['#ffded5', '#ffb265', 2.25, '#ffa7a0'],
  'Area 51': ['#c1eeff', '#ecfbeb', 1.85, '#83ffdb'],
  'Air Temple': ['#edfbff', '#ffebba', 2.22, '#ffd2c1'],
  'Extinction Event': ['#c1edf1', '#ffda9b', 2.28, '#ffa496'],
  'Sloppy Puppy Slugs': ['#dbe4ff', '#ffe2fb', 1.92, '#96fff1'],
}
export function spot(park: Park, invalidate: () => void) {
  const sky = park.sky,
    root = new T.Group()
  const [fill, key, intensity, front] = lighting[sky]
  const lights = { fill, key, intensity, front }
  if (sky === 'Warehouse') return { ...warehouse(park, invalidate), lights }
  if (sky === 'Area 51') return { ...hangar(park), lights }
  const bg = outdoors(sky, invalidate)
  const set = court(park, sky)
  const w = park.cols * 21 + 96
  const d = park.rows * 21 + 90
  const floor = surround(sky, w, d, bg.sky)
  const radius = Math.hypot(w, d)
  root.add(bg.scene, floor, set.root)
  root.addEventListener('removed', () => bg.map.dispose())
  return {
    root,
    lights,
    update(camera: T.PerspectiveCamera, fly: boolean) {
      set.update(camera, fly)
      bg.update(camera)
      // Keep clouds and animals spanning the horizon at their original
      // proportions, even when flying just above the deck.
      if (sky !== 'Air Temple' && sky !== 'Extinction Event')
        bg.sky.groundScale.value = terrainScale(camera.position, radius, groundRows[sky][0])
    },
  }
}
