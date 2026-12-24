import { canvas, random, wrapPanorama } from './art'

const width = 4096
const height = 1024
type Pixel = [number, number]

// Use the same pixel scale as the older outdoor sets. Draw landmarks in
// local coordinates so their silhouettes survive the low-resolution mode.
export function painter(c: CanvasRenderingContext2D) {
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

export function airTemple() {
  const c = canvas(width, height)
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
  return wrapPanorama(c)
}
