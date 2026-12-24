import { canvas, random, wrapPanorama } from './art'

const width = 4096
const height = 1024
type Pixel = [number, number]

// Use the same pixel scale as the older outdoor sets. Draw landmarks in
// local coordinates so their silhouettes survive the low-resolution mode.
function painter(c: CanvasRenderingContext2D) {
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function oval(color: string, x: number, y: number, rx: number, ry = rx) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2)
    c.fillStyle = color
    c.fill()
  }
  function poly(color: string, ...points: Pixel[]) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.closePath()
    c.fillStyle = color
    c.fill()
  }
  function line(color: string, size: number, ...points: Pixel[]) {
    c.beginPath()
    for (const [x, y] of points) c.lineTo(x, y)
    c.strokeStyle = color
    c.lineWidth = size
    c.stroke()
  }
  function band(y: number, end: number, ...colors: string[]) {
    const g = c.createLinearGradient(0, y, 0, end)
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color))
    c.fillStyle = g
    c.fillRect(0, y, width, end - y)
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function at(x: number, y: number, scale: number, draw: () => void) {
    c.save()
    c.translate(x, y)
    c.scale(scale, scale)
    draw()
    c.restore()
  }
  return { rect, oval, poly, line, band, glow, at }
}

function roswell(c: CanvasRenderingContext2D) {
  const { rect, oval, poly, line, band, glow, at } = painter(c)
  const r = random(1947)
  band(0, 612, '#080b23', '#151244', '#332061', '#7b376f', '#ff7964')
  band(612, height, '#934557', '#48304b', '#241a34')
  for (let i = 0; i < 2600; i++) {
    const x = r() * width,
      y = r() * 550
    rect('#e4fffdc7', x, y, 1 + r(), 1)
    if (i % 31 === 0) {
      rect('#fbefe2', x - 2, y, 5, 1)
      rect('#fbefe2', x, y - 2, 1, 5)
    }
  }
  for (const x of [446, 1380, 2415, 2840, 3590]) line('#fff5f1ab', 1, [x, 422], [x + 39, 396], [x + 50, 389])
  glow(1912, 464, 133, '#ffabc080')
  oval('#ffead1', 1912, 464, 38)
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2,
      d = r() * 28
    oval('#e7aeb7a8', 1912 + Math.cos(a) * d, 464 + Math.sin(a) * d, 2 + r() * 6)
  }
  for (let i = 0; i < 180; i++) {
    const x = r() * width,
      y = 473 + r() * 106
    rect('#ffac9150', x, y, 30 + r() * 97, 1 + r() * 3)
    rect('#ffadd14b', x + 12, y + 4, 24 + r() * 44, 1)
  }
  for (let level = 0; level < 3; level++) {
    const y = 575 + level * 24
    const pts: Pixel[] = [
      [0, y + 6],
      [0, y - 24],
    ]
    for (let x = 32; x < width; x += 32) {
      const ridge = 27 + 15 * Math.sin(x / 82 + level) + r() * 16
      pts.push([x, y - ridge])
    }
    poly(['#9e4b68', '#64375d', '#3f2851'][level], ...pts, [width, y - 24], [width, y + 6])
  }
  for (let i = 0; i < 20; i++) {
    const x = i * 203 + 62,
      h = 45 + r() * 58
    poly(
      '#352448',
      [x - 56, 629],
      [x - 18, 600],
      [x - 7, 622 - h],
      [x + 35, 622 - h],
      [x + 47, 600],
      [x + 79, 629],
    )
    poly('#b55161', [x - 56, 628], [x - 18, 600], [x - 7, 622 - h], [x + 4, 622 - h], [x - 3, 605])
  }
  rect('#492742', 0, 625, width, 15)
  for (let j = 0; j < 720; j++)
    rect(j % 3 ? '#f7a76a' : '#6fffe6', r() * width, 618 + r() * 16, 1 + r() * 3, 1.6)

  // The observatory, its hangars and red navigation beacons.
  function dish() {
    const steel = '#211d39'
    line(steel, 7, [-24, 0], [0, -64], [24, 0])
    for (let i = 0; i < 4; i++) rect(steel, -19 + i * 3, -11 - i * 12, 38 - i * 6, 3)
    c.save()
    c.translate(0, -82)
    c.rotate(-0.49)
    poly(steel, [-58, -10], [-40, 15], [-12, 27], [12, 27], [40, 15], [58, -10])
    oval('#b790a6', 0, -10, 58, 9)
    oval('#66527b', 0, -8, 52, 5)
    for (const x of [-45, 0, 45]) line('#e3adc2', 2, [x, -8], [0, -46])
    rect(steel, -6, -51, 12, 9)
    oval('#ff6e5c', 0, -52, 3)
    glow(0, -52, 14, '#ff475ba9')
    c.restore()
  }
  for (const x of [310, 1160, 2200, 3320]) {
    for (let j = 0; j < 3; j++) {
      const u = x - 238 + j * 96
      poly('#30233e', [u, 644], [u, 609], [u + 46, 590], [u + 94, 609], [u + 94, 644])
      rect('#855573', u + 10, 612, 74, 29)
      for (let z = 0; z < 5; z++) rect('#493652', u + 10, 614 + z * 6, 74, 2)
      rect('#ffd687', u + 35, 604, 23, 3)
    }
    at(x, 646, 1.1, dish)
    at(x + 126, 646, 0.68, dish)
    line('#29203d', 5, [x + 72, 645], [x + 77, 493], [x + 82, 645])
    for (let j = 0; j < 4; j++) {
      rect('#ffb095', x + 74, 509 + j * 24, 6, 9)
      rect('#352642', x + 64, 532 + j * 24, 26, 4)
    }
    oval('#ff6469', x + 77, 492, 4)
    glow(x + 77, 492, 21, '#ff4c63cd')
  }
  // Beams, a distinctly unlucky cow, then the saucer's light rings.
  function saucer(x: number, y: number, size: number, beam = false, cow = false) {
    if (beam) {
      const light = c.createLinearGradient(0, y, 0, 673)
      light.addColorStop(0, '#84ffecb0')
      light.addColorStop(1, '#55ffd041')
      c.fillStyle = light
      c.beginPath()
      c.moveTo(x - 19 * size, y)
      c.lineTo(x + 19 * size, y)
      c.lineTo(x + 83 * size, 664)
      c.lineTo(x - 83 * size, 664)
      c.fill()
      for (const sign of [-1, 1]) line('#a8ffeda8', 2, [x + sign * 19 * size, y], [x + sign * 83 * size, 664])
      oval('#7effd991', x, 664, 83 * size, 9 * size)
      glow(x, 655, 70, '#64ffddaa')
      for (let i = 0; i < 90; i++)
        rect('#e4fff3aa', x + (r() - 0.5) * 68 * size, y + 18 + r() * (635 - y), 1.6, 2 + r() * 6)
    }
    if (cow)
      at(x, y + (663 - y) * 0.45, size, () => {
        c.rotate(-0.27)
        for (const k of [-15, -9, 6, 13]) line('#261e37', 4, [k, 2], [k + 3, 16])
        line('#231d37', 2, [-15, -4], [-26, 2], [-27, 11])
        oval('#272035', -27, 11, 2, 4)
        oval('#181a32', 0, 0, 21, 12)
        oval('#fff1d6', 0, 0, 19, 10)
        oval('#281e37', -11, -3, 7, 6)
        oval('#281e37', 5, 5, 6, 5)
        poly('#ffe1aa', [16, -12], [14, -22], [22, -14], [30, -22], [28, -10])
        oval('#241d35', 22, -6, 10, 11)
        oval('#ffa69b', 24, 1, 9, 5)
        rect('#fff5d5', 24, -10, 3, 3)
      })
    at(x, y, size, () => {
      glow(0, 0, 100, '#54ffeb6e')
      oval('#1e1631', 0, 5, 67, 22)
      oval('#79ffe0', 0, 23, 33, 7)
      oval('#fbffe1', 0, 25, 21, 4)
      oval('#1b1734', 0, 0, 90, 18)
      oval('#ffc497', 0, -5, 89, 15)
      oval('#8072b1', 0, -3, 86, 14)
      oval('#3d3569', 0, -6, 58, 10)
      oval('#25204b', 0, -9, 36, 27)
      oval('#65e9e5', 0, -11, 31, 22)
      oval('#299ab9', 6, -8, 23, 18)
      oval('#e6ffe9', -13, -25, 8, 3)
      oval('#564771', 0, -4, 48, 11)
      rect('#bea7d4', -49, -5, 98, 3)
      for (let j = -7; j <= 7; j++) {
        const a = (j * Math.PI) / 16
        oval(j % 3 ? '#78ffdc' : '#ff7d8e', 84 * Math.sin(a), 14 * Math.cos(a) - 1, 3.7, 2.4)
      }
    })
  }
  for (const x of [650, 1370, 2460, 3470]) {
    saucer(x, 410, 0.36)
    saucer(x + 85, 393, 0.24)
  }
  saucer(742, 474, 1, true)
  saucer(1550, 506, 1.1, true, true)
  saucer(2634, 454, 0.94, true)
  saucer(3033, 501, 0.57)
  saucer(3786, 481, 1.05, true, true)
  for (const x of [498, 1300, 1960, 2840, 3550])
    at(x, 622, 1, () => {
      for (const u of [-37, 37]) rect('#251c36', u, -90, 6, 91)
      rect('#211934', -63, -108, 126, 75)
      rect('#7fffe0', -60, -105, 120, 69)
      rect('#392044', -57, -102, 114, 63)
      c.fillStyle = '#ffae7b'
      c.font = 'bold 15px monospace'
      c.textAlign = 'center'
      c.fillText('WELCOME TO', 0, -82)
      c.fillStyle = '#a3ffe0'
      c.font = 'italic 900 24px Arial'
      c.fillText('ROSWELL', 0, -54, 107)
    })
}

function temple(c: CanvasRenderingContext2D) {
  const { rect, oval, poly, line, band, glow, at } = painter(c)
  const r = random(108)
  band(0, height, '#153e8c', '#3096d1', '#94deeb', '#ffe4b4', '#e6c6c6', '#f5e3d4')
  glow(1910, 464, 200, '#fff5cbbb')
  oval('#fff7ce', 1910, 464, 37)
  const cloud = (x: number, y: number, size: number, lit: string, shadow: string) => {
    at(x, y, size, () => {
      for (const off of [8, 0]) {
        const color = off ? shadow : lit
        oval(color, 0, off, 90, 7)
        oval(color, -17, off - 7, 29, 18)
        oval(color, 8, off - 19, 26, 24)
        oval(color, 38, off - 7, 24, 13)
        rect(color, -120, off - 1, 217, 3)
      }
    })
  }
  for (let i = 0; i < 58; i++)
    cloud(115 + r() * (width - 230), 335 + r() * 197, 0.2 + r() * 0.65, '#fff9e497', '#b1dfed90')
  for (let layer = 0; layer < 2; layer++) {
    for (let x = -80; x < width; x += 74) {
      const t = 418 + r() * 130 + layer * 31,
        base = 642
      const snow = layer ? '#fff2d7' : '#fff9e9'
      poly(
        layer ? '#779aba' : '#9fbacf',
        [x - 123, base],
        [x - 34, t + 52],
        [x, t],
        [x + 26, t + 46],
        [x + 91, base],
      )
      poly(
        layer ? '#5484a4' : '#82a7c7',
        [x, t],
        [x - 8, t + 56],
        [x + 11, t + 95],
        [x + 18, base],
        [x + 91, base],
      )
      poly(
        snow,
        [x - 34, t + 52],
        [x, t],
        [x + 26, t + 46],
        [x + 4, t + 25],
        [x - 5, t + 44],
        [x - 10, t + 25],
      )
    }
  }
  band(536, 674, '#f4e2d200', '#e3dada', '#f9eedf')
  for (let i = 0; i < 70; i++)
    cloud(76 + r() * (width - 152), 572 + r() * 99, 0.4 + r() * 0.65, '#fff3df', '#d7d9e2')
  function tree(x: number, y: number, s: number) {
    line('#483548', 3, [x, y], [x + 3, y - 12 * s], [x - 2, y - 21 * s])
    for (const [dx, dy, rad] of [
      [-6, 14, 10],
      [6, 18, 9],
      [-3, 23, 8],
    ]) {
      oval('#25576a', x + dx * s, y - dy * s, rad * s, rad * 0.62 * s)
      oval('#79a978', x + (dx - 2) * s, y - (dy + 3) * s, rad * 0.9 * s, rad * 0.33 * s)
    }
  }
  function peak(x: number, y: number, s: number) {
    at(x, y, s, () => {
      poly('#496687', [-63, 0], [67, 0], [54, 39], [58, 77], [32, 250], [-46, 250], [-55, 82], [-46, 58])
      poly('#967e7e', [-63, 0], [12, 0], [1, 45], [13, 60], [-15, 190], [-41, 175], [-55, 82], [-46, 58])
      poly('#dcab84', [-63, 0], [-29, 0], [-34, 55], [-22, 80], [-41, 137], [-55, 82], [-46, 58])
      for (let i = 0; i < 13; i++) {
        const ax = -39 + r() * 84
        poly(i % 2 ? '#353a6266' : '#f1c49a52', [ax, 4], [ax + 9, 4], [ax - 4, 48 + r() * 118])
      }
      poly(
        '#315567',
        [-68, -3],
        [-42, -10],
        [42, -9],
        [71, -2],
        [63, 16],
        [48, 11],
        [11, 21],
        [-35, 10],
        [-52, 23],
      )
      oval('#93aa66', 0, -3, 70, 9)
      for (const sign of [-1, 1]) tree(sign * 52, -5, 0.8 + r() * 0.55)
    })
  }
  function pagoda(x: number, y: number, s: number, levels: number) {
    at(x, y, s, () => {
      for (let i = 0; i < levels; i++) {
        const w = 44 - i * 5,
          z = -32 * i
        rect('#7e3a36', -w, z - 33, w * 2, 33)
        rect('#fff2c6', -w + 3, z - 30, w * 1.4, 26)
        rect('#d68b58', w * 0.35, z - 30, w * 0.56, 26)
        for (let k = -2; k <= 2; k++) {
          const a = k * w * 0.38
          rect('#a54a2c', a - 6, z - 21, 12, 20)
          oval('#853830', a, z - 21, 6, 4)
          rect('#50304a', a - 3, z - 19, 6, 15)
        }
        rect('#582940', -w - 5, z - 3, w * 2 + 10, 5)
        rect('#ffc377', -w - 7, z - 5, w * 2 + 14, 3)
        const edge = w + 15
        poly(
          '#783438',
          [-edge, z - 38],
          [-w + 4, z - 33],
          [0, z - 52],
          [w - 4, z - 33],
          [edge, z - 38],
          [w + 2, z - 25],
          [-w - 2, z - 25],
        )
        poly(
          '#ffb24c',
          [-edge, z - 40],
          [-w + 4, z - 36],
          [0, z - 56],
          [w - 4, z - 36],
          [edge, z - 40],
          [w + 4, z - 31],
          [-w - 4, z - 31],
        )
        poly('#d35631', [0, z - 56], [w - 4, z - 36], [edge, z - 40], [w + 4, z - 31], [14, z - 31])
        line('#ffdf73', 2, [-edge, z - 40], [-w + 4, z - 36], [0, z - 56], [w - 4, z - 36], [edge, z - 40])
      }
      const top = -levels * 32 - 23
      line('#833b33', 4, [0, top + 5], [0, top - 24])
      for (const t of [0, 6, 12, 20]) oval('#ffcb59', 0, top - t, 8 - t * 0.28, 3)
      poly(
        '#d23e2c',
        [0, top - 24],
        [12, top - 26],
        [29, top - 19],
        [46, top - 19],
        [29, top - 13],
        [11, top - 19],
        [0, top - 17],
      )
    })
  }
  function bridge(x: number, y: number, end: number) {
    const arch: Pixel[] = []
    for (let j = 0; j <= 32; j++) {
      const t = j / 32,
        u = x + (end - x) * t,
        v = y - 25 * Math.sin(Math.PI * t)
      arch.push([u, v])
      if (j % 2 === 0) line('#923c2e', 3, [u, v], [u, v - 17])
    }
    line('#703443', 12, ...arch)
    line('#f39748', 4, ...arch.map(([x, y]): Pixel => [x, y - 5]))
    line('#b1452d', 3, ...arch.map(([x, y]): Pixel => [x, y - 16]))
    line('#ffd57c', 2, ...arch.map(([x, y]): Pixel => [x, y - 18]))
  }

  // Four groups of clifftop buildings, alternating the bridge direction.
  for (const [x, y, s, side] of [
    [340, 532, 1, 1],
    [1665, 552, 0.84, -1],
    [2178, 550, 0.88, 1],
    [3110, 521, 1.15, 1],
    [3750, 519, 0.84, -1],
  ]) {
    const neighbour = x + side * 271
    const back = x - side * 152
    peak(back, y + 31, 0.75)
    pagoda(back, y + 25, 0.58, 3)
    bridge(x, y + 7, neighbour)
    peak(neighbour, y, 0.86)
    pagoda(neighbour, y - 7, 0.78, 2)
    peak(x, y, s)
    pagoda(x, y - 6, s, 3)
    const strand: Pixel[] = []
    for (let j = 0; j <= 26; j++) {
      const t = j / 26,
        ax = x + (neighbour - x) * t,
        ay = y - 83 + Math.sin(t * Math.PI) * 39 + t * 18
      strand.push([ax, ay])
      if (j > 3 && j < 23)
        poly(['#d7542b', '#ffbb36', '#168ca3', '#f8edbd'][j % 4], [ax, ay], [ax + 7, ay], [ax + 11, ay + 14])
    }
    line('#774636', 1.6, ...strand)
  }
  // Wind-borne kites and curling trails above the peaks.
  for (const [x, y, s] of [
    [856, 438, 0.92],
    [1825, 472, 0.68],
    [2014, 416, 0.42],
    [2676, 476, 1],
    [3410, 425, 0.63],
  ]) {
    at(x, y, s, () => {
      c.rotate(-0.2)
      line('#ffedbf', 2, [-3, 10], [-14, 25], [-37, 25], [-62, 13], [-85, 18])
      poly('#ac362f', [-39, 1], [5, -17], [42, 2], [4, 17])
      poly('#ff9340', [-39, 1], [5, -17], [0, 3], [4, 17])
      poly('#ffda61', [5, -17], [42, 2], [0, 3])
      line('#733143', 2, [-39, 1], [0, 3], [42, 2])
    })
  }
  band(573, height, '#fff2dc00', '#fff7e5', '#f5e3d4')
  for (let j = 0; j < 2; j++) {
    const y = 660 + j * 56
    for (let x = 0; x < width; x += 112)
      cloud(x, y - 22 + r() * 38, 0.8 + r() * 0.63, j ? '#fff1dc' : '#fff9e5', '#f0d9d5')
    band(y + 15, y + 96, '#fff1dc00', '#f5e3d4')
  }
  rect('#f5e3d4', 0, 810, width, 214)
}

export function specialSky(sky: 'Roswell' | 'Air Temple') {
  const c = canvas(width, height)
  if (sky === 'Roswell') roswell(c)
  else temple(c)
  return wrapPanorama(c)
}
