import * as T from 'three'
import { canvas, random, texture } from './art'
import covers from './assets/warehouse-covers.json'
import type { Park } from './model'
import { record, type Album } from './radio'

type C = CanvasRenderingContext2D
function fill(c: C, color: string, x: number, y: number, w: number, h: number) {
  c.fillStyle = color
  c.fillRect(x, y, w, h)
}
function stencil(c: C, label: string, x: number, y: number, px: number, color: string, limit: number) {
  c.font = '900 ' + px + 'px Arial, sans-serif'
  c.textAlign = 'center'
  c.fillStyle = color
  c.fillText(label, x, y, limit)
}
function stripe(c: C, x: number, y: number, w: number, h: number) {
  c.save()
  c.beginPath()
  c.rect(x, y, w, h)
  c.clip()
  fill(c, '#f3ae42', x, y, w, h)
  c.transform(1, 0, -0.55, 1, x, y)
  for (let j = -32; j < w + h; j += 33) fill(c, '#23212c', j, 0, 15, h)
  c.restore()
}
function factoryWall(side: boolean) {
  const c = canvas(2048, 768),
    r = random(side ? 42 : 144)
  const full = (color: string, x: number, y: number, w: number, h: number) => fill(c, color, x, y, w, h)
  full('#382d37', 0, 0, 2048, 768)
  for (let j = 0; j < 49; j++)
    for (let i = -1; i < 52; i++) {
      const n = r()
      full(
        n < 0.23 ? '#7b4843' : n < 0.45 ? '#804e48' : n < 0.7 ? '#774940' : '#85534b',
        i * 41 + (j % 2) * 20,
        j * 16,
        39,
        14,
      )
    }
  full('#173844d6', 0, 555, 2048, 213)
  full('#e4953b', 0, 544, 2048, 7)
  full('#252031', 0, 730, 2048, 38)
  for (let j = 0; j < 1300; j++) full('#21192719', r() * 2048, 475 + r() * 285, 1 + r() * 7, r() * 72)
  for (let i = 0; i < 5; i++) {
    const x = 410 * i + 24,
      y = 243
    if (i === 2 && !side) {
      // Recessed loading door with roll-up slats and numbered bay.
      full('#1e1c29', x - 6, 358, 368, 410)
      full('#49414a', x + 12, 387, 333, 381)
      for (let k = 0; k < 29; k++) {
        full('#645761', x + 13, 389 + 13 * k, 330, 3)
        full('#262435', x + 13, 399 + 13 * k, 330, 3)
      }
      stripe(c, x + 10, 737, 335, 22)
      stencil(c, '08', x + 176, 614, 184, '#d9c29d', 260)
      full('#262433', x + 30, 295, 296, 58)
      stencil(c, 'LOADING  BAY', x + 178, 338, 37, '#ffc04e', 263)
      for (let k = 0; k < 4; k++) full('#171a2a', x + 33 + k * 76, 430, 58, 18)
      continue
    }
    full('#181c27', x - 3, y - 6, 366, 276)
    const g = c.createLinearGradient(x, y, x + 90, y + 246)
    g.addColorStop(0, side ? '#60a2b1' : '#ffb65e')
    g.addColorStop(0.5, side ? '#a5d9d9' : '#fff2b3')
    g.addColorStop(1, side ? '#6294b4' : '#e8a577')
    c.fillStyle = g
    c.fillRect(x + 6, y + 7, 348, 245)
    for (let k = 0; k < 14; k++) {
      const h = 12 + r() * 56
      full('#5042583b', x + 9 + k * 24, y + 253 - h, 26, h)
    }
    for (let a = 0; a < 9; a++)
      for (let b = 0; b < 5; b++) {
        if (r() < 0.14) full('#38254340', x + 6 + a * 39, y + 7 + b * 49, 39, 49)
        if (r() < 0.04) full('#fff6c260', x + 6 + a * 39, y + 7 + b * 49, 39, 49)
      }
    for (let k = 1; k < 9; k++) full('#342d38', x + 4 + k * 39, y + 4, k % 3 ? 4 : 9, 251)
    for (let k = 1; k < 5; k++) full('#382f39', x + 5, y + 5 + k * 49, 352, 5)
    full('#231f30', x - 10, 504, 381, 15)
    const bloom = c.createRadialGradient(x + 180, 370, 20, x + 180, 370, 245)
    bloom.addColorStop(0, side ? '#8efaff50' : '#ffc7796b')
    bloom.addColorStop(1, '#ffb75b00')
    c.fillStyle = bloom
    c.fillRect(x - 50, 145, 470, 475)
  }
  if (!side) {
    for (const x of [82, 1726]) {
      full('#181a26', x, 529, 229, 239)
      full('#495369', x + 12, 545, 205, 223)
      for (let j = 0; j < 2; j++) full('#1a2836', x + 24 + j * 94, 558, 87, 60)
      full('#f5c477', x + 22, 655, 183, 6)
      full('#13a278', x + 70, 506, 92, 33)
      stencil(c, 'EXIT', x + 116, 531, 24, '#fff', 65)
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = i * 410
    full('#10152059', x - 23, 0, 56, 768)
    full('#201e2f', x - 14, 0, 28, 768)
    full('#524852', x - 9, 0, 6, 767)
    stripe(c, x - 14, 615, 28, 153)
    for (let j = 0; j < 9; j++) full('#756061', x - 5, j * 90 + 60, 6, 6)
  }
  for (let i = 0; i < 38000; i++)
    full(r() < 0.6 ? '#271b2524' : '#ffdfb921', r() * 2048, r() * 768, 1 + r() * 4, 1 + r() * 3)
  const shade = c.createLinearGradient(0, 0, 0, 768)
  shade.addColorStop(0, '#080b18cc')
  shade.addColorStop(0.45, '#080b1800')
  shade.addColorStop(0.84, '#0a0d1900')
  shade.addColorStop(1, '#0b0a19a3')
  c.fillStyle = shade
  c.fillRect(0, 0, 2048, 768)
  for (const y of [98, 111, 178, 198]) {
    full('#1e1f2b', 0, y, 2048, 10)
    full(y === 111 ? '#bc4835' : '#67616a', 0, y, 2048, 4)
  }
  return texture(c, true)
}
function slab(outer = false) {
  const c = canvas(1024, 1024),
    r = random(123)
  fill(c, '#45414c', 0, 0, 1024, 1024)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      fill(c, r() > 0.48 ? '#665d62' : '#635d65', i * 128, j * 128, 126, 126)
    }
  for (let i = 0; i < 69000; i++)
    fill(c, r() < 0.55 ? '#211b2f24' : '#e9d7c122', r() * 1024, r() * 1024, r() * 5, 2)
  for (let i = 0; i < 110; i++) {
    c.beginPath()
    c.strokeStyle = '#1b172721'
    c.lineWidth = 2 + r() * 5
    c.arc(r() * 1024, r() * 1024, 18 + r() * 65, r() * 2, 3 + r() * 3)
    c.stroke()
  }
  if (outer) return texture(c, true)
  for (let i = 0; i < 4; i++) {
    c.save()
    c.translate(512, 512)
    c.rotate((i * Math.PI) / 2)
    fill(c, '#eda944b5', -448, -429, 896, 4)
    for (let j = 0; j < 25; j++) fill(c, '#f6cb7c8a', -439 + j * 36, -444, 17, 4)
    c.restore()
  }
  // Broken patches of warm light across the concrete apron.
  c.save()
  c.transform(1, 0, -0.34, 1, 105, 0)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 7; j++)
      for (let k = 0; k < 4; k++) fill(c, '#ffd9923a', i * 196 + j * 23 + 10, k * 45 + 12, 20, 41)
  c.restore()
  return texture(c, true)
}
function ceilingMap() {
  const c = canvas(512, 512)
  fill(c, '#302e40', 0, 0, 512, 512)
  for (let j = 0; j < 64; j++) fill(c, '#423d51', 0, j * 8, 512, 3)
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 8; j++) fill(c, '#a8c3cc', i * 23 + 14, j * 24 + 63, 20, 21)
  fill(c, '#191826', 256, 0, 14, 512)
  const t = texture(c, true)
  t.repeat.set(4, 3)
  return t
}

type V = [number, number, number]
function beam(g: T.Group, a: V, b: V, size: number, color: string) {
  const start = new T.Vector3(...a),
    delta = new T.Vector3(...b).sub(start)
  const obj = new T.Mesh(
    new T.BoxGeometry(size, size, delta.length()),
    new T.MeshBasicMaterial({ color }),
  )
  obj.position.copy(start.addScaledVector(delta, 0.5))
  obj.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), delta.normalize())
  g.add(obj)
}
function panel(g: T.Group, map: T.Texture, w: number, h: number) {
  const plane = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map }))
  g.add(plane)
  return plane
}

const formats = {
  headline: [304, 380],
  footer: [304, 400],
  spine: [388, 304],
  ticket: [470, 304],
} as const
type Format = keyof typeof formats

// Size each print by its rotated bounds. The same art stays upright on a tall
// flyer, a landscape handbill or a ticket, even in a very narrow park.
export function posterLayout(x: number, y: number, h: number) {
  const layout = []
  const r = random(8051)
  for (let wall = 0; wall < 4; wall++) {
    const side = wall % 2 === 1
    const longWall = side ? y > x : x >= y
    const pitch = 0.4 * (side ? y : x)
    // Front and back have exits and a loading door. Only the sides have five free bays.
    for (const bay of side ? [-2, -1, 0, 1, 2] : [-1, 1]) {
      // Pair up three of the wider bays to fit the whole FM collection.
      const pair = longWall && Math.abs(bay) === 1 && (wall < 2 || bay < 0)
      const slot = (pitch - h * 0.056) / (pair ? 2 : 1)
      for (const offset of pair ? [-0.5, 0.5] : [0]) {
        const index: number = layout.length
        const styles: Format[] = [pair ? 'headline' : 'ticket', 'footer', 'spine', 'headline']
        const format = styles[index % styles.length]
        const [paperWidth, paperHeight] = formats[format]
        const tilt = (r() - 0.5) * 0.19
        const cos = Math.cos(tilt)
        const sin = Math.abs(Math.sin(tilt))
        const rotatedWidth = paperWidth * cos + paperHeight * sin
        const rotatedHeight = paperHeight * cos + paperWidth * sin
        const size = [1, 0.79, 0.97, 0.87, 1, 0.94, 0.85][index % 7]
        const scale = size * Math.min(slot / rotatedWidth, (h * 0.29) / rotatedHeight)
        layout.push({
          wall,
          format,
          centerX: bay * pitch + offset * slot,
          centerZ: h * 0.165 + (r() - 0.5) * (h * 0.29 - rotatedHeight * scale),
          width: paperWidth * scale,
          height: paperHeight * scale,
          tilt,
        })
      }
    }
  }
  return layout
}

function flyer(sheet: HTMLImageElement, index: number, format: Format, song: Album) {
  const [w, h] = formats[format]
  const c = canvas(w, h)
  const ink = '#191622'
  const paper = ['#ffe66e', '#fff1cc', '#ff815e', '#7ce2ce', '#ffc6d7'][index % 5]
  const r = random(78 + index * 13)
  const artist = song.artist.toUpperCase()
  const album = song.album.toUpperCase()
  const sleeve = (x: number, y: number) => {
    fill(c, ink, x - 2, y - 2, 260, 260)
    c.drawImage(sheet, (index % 4) * 256, Math.floor(index / 4) * 256, 256, 256, x, y, 256, 256)
  }
  fill(c, '#130f1b', 16, 16, w - 24, h - 24)
  fill(c, paper, 12, 12, w - 24, h - 24)
  if (format === 'headline') {
    stencil(c, artist, 152, 61, 52, ink, 262)
    sleeve(24, 70)
    stencil(c, album, 152, 358, 29, ink, 254)
  } else if (format === 'footer') {
    fill(c, ink, 17, 17, 270, 366)
    stencil(c, album, 152, 44, 28, paper, 232)
    sleeve(24, 54)
    stencil(c, artist, 152, 365, 63, paper, 256)
    for (let i = 0; i < 26; i++) fill(c, paper, 22 + i * 10, 371 + (i % 2) * 5, 10, 5)
  } else if (format === 'spine') {
    sleeve(108, 24)
    c.save()
    c.translate(12, h / 2)
    c.rotate(-Math.PI / 2)
    fill(c, ink, -140, 0, 280, 62)
    stencil(c, artist, 0, 51, 59, paper, 250)
    stencil(c, album, 0, 86, 25, ink, 256)
    c.restore()
  } else {
    sleeve(24, 24)
    // Perforated stub with a stacked bill and a barcode.
    for (let y = 14; y < h - 12; y += 14) fill(c, ink, 292, y, 3, 8)
    const lines = artist === 'DRUNK ON A BIKE' ? ['DRUNK', 'ON A', 'BIKE'] : artist.split(' ')
    const size = 148 / lines.length
    lines.forEach((line, i) => stencil(c, line, 376, 22 + (i + 0.9) * size, size, ink, 140))
    fill(c, ink, 306, 178, 140, 36)
    stencil(c, album, 376, 206, 27, paper, 132)
    for (let x = 306; x < 444; x += 4 + Math.floor(r() * 5)) fill(c, ink, x, 228, 1 + r() * 3, 46)
  }
  // A fold, a little missing ink and two strips of old masking tape.
  fill(c, '#260e241c', 12, h / 2 - 4, w - 24, 4)
  fill(c, '#fff8d933', 12, h / 2, w - 24, 2)
  for (let i = 0; i < 750; i++)
    fill(c, i % 2 ? '#170f232a' : '#fff6dc40', 12 + r() * (w - 26), 12 + r() * (h - 24), 1 + r() * 2, 1)
  for (const side of [-1, 1]) {
    c.save()
    c.translate(w / 2 + side * (w / 2 - 24), 19)
    c.rotate(side * (0.38 + r() * 0.36))
    fill(c, '#dac59dd9', -25, -7, 50, 14)
    c.restore()
  }
  return texture(c, true)
}

// Raycaster includes invisible objects. Ignore cutaway walls and their children,
// but let any visible ramp, deck or prop in front of a poster block the click.
export function posterAt(ray: T.Raycaster, posters: T.Mesh[], scene: T.Scene): Album | undefined {
  if (!ray.intersectObjects(posters, false).length) return
  const hit = ray.intersectObjects(scene.children).find(({ object }) => {
    if (!(object instanceof T.Mesh)) return false
    for (let node: T.Object3D | null = object; node; node = node.parent) {
      if (!node.visible) return false
    }
    return true
  })
  if (!hit?.uv || !hit.object.userData.album) return
  const { x, y } = hit.uv
  if (x < 0.03 || x > 0.97 || y < 0.03 || y > 0.97) return
  return hit.object.userData.album
}

export function warehouse(park: Park, invalidate: () => void) {
  const root = new T.Group()
  const scale = Math.max(0.68, park.cols / 16, park.rows / 12)
  const x = park.cols * 21 + 172 * scale,
    y = park.rows * 21 + 143 * scale,
    h = 389 * scale
  const floor = panel(root, slab(), x * 2, y * 2)
  floor.position.z = -16
  const apronMap = slab(true)
  // Continue the same concrete grid beyond the cutaway walls at full zoom.
  const repeats = Math.ceil(32000 / Math.min(x, y)) * 2 + 1
  apronMap.repeat.set(repeats, repeats)
  const apron = panel(root, apronMap, x * 2 * repeats, y * 2 * repeats)
  apron.material.color.set('#a29aac')
  apron.position.z = -16.5
  const roof = new T.Group()
  const ceiling = panel(roof, ceilingMap(), x * 2, y * 2)
  ceiling.rotation.x = Math.PI
  ceiling.position.z = h - 16
  const walls: T.Group[] = []
  const maps = [factoryWall(false), factoryWall(true)]
  for (let i = 0; i < 4; i++) {
    const wall = new T.Group(),
      width = i % 2 ? y : x,
      depth = i % 2 ? x : y
    const art = panel(wall, maps[i % 2], width * 2, h)
    art.position.set(0, 0, h / 2 - 16)
    art.rotation.x = Math.PI / 2
    wall.rotation.z = (i * Math.PI) / 2
    wall.position.set(-Math.sin(wall.rotation.z) * depth, Math.cos(wall.rotation.z) * depth, 0)
    for (const frac of [0.32, 0.7, 0.95]) {
      const level = frac * h - 16
      if (i % 2 === 0 && frac === 0.32) {
        for (const s of [-1, 1])
          beam(wall, [s * width, -4, level], [s * width * 0.2, -4, level], 6 * scale, '#282638')
      } else beam(wall, [-width, -4, level], [width, -4, level], 6 * scale, '#282638')
    }
    for (let j = 1; j < 5; j++) {
      const u = (j * 0.4 - 1) * width
      beam(wall, [u, -5, -16], [u, -5, h - 16], 10 * scale, '#332d38')
      beam(wall, [u, -11, -16], [u, -11, h - 16], 3 * scale, '#65505a')
      beam(wall, [u, -9, 0], [u, -9, 50 * scale], 12 * scale, '#d99135')
      for (const dz of [1, 20, 39])
        beam(wall, [u, -10, dz * scale], [u, -10, (dz + 7) * scale], 13 * scale, '#23202d')
    }
    for (const t of [-0.79, 0.04, 0.76]) {
      const u = t * width
      beam(wall, [u - 33 * scale, -8, h * 0.665], [u + 33 * scale, -8, h * 0.665], 7 * scale, '#26263a')
      beam(
        wall,
        [u - 29 * scale, -11, h * 0.658],
        [u + 29 * scale, -11, h * 0.658],
        4 * scale,
        '#fff3c9',
      )
    }
    root.add(wall)
    walls.push(wall)
    // Stack crates by the doors so none of the side-wall sleeves are hidden.
    if (i % 2) continue
    for (const [u, v] of [
      [-0.8, 1],
      [-0.702, 1],
      [-0.799, 2],
      [0.72, 1],
    ]) {
      const a = 34 * scale,
        z = (v - 0.5) * a - 16
      const crate = new T.Mesh(
        new T.BoxGeometry(a, a, a),
        new T.MeshStandardMaterial({ color: v === 1 ? '#98623e' : '#b88049' }),
      )
      crate.position.set(u * width, -a * 0.8, z)
      wall.add(crate)
      for (const s of [-1, 1])
        beam(
          wall,
          [u * width + a * 0.4 * s, -a * 1.32, z - a * 0.48],
          [u * width - a * 0.4 * s, -a * 1.32, z + a * 0.48],
          3.4 * scale,
          '#513a37',
        )
    }
  }
  // One local sheet of FM covers. A late decode mustn't add meshes to a retired scene.
  const posters: T.Mesh[] = []
  const sheet = new Image()
  const cancel = () => (sheet.onload = null)
  root.addEventListener('removed', cancel)
  sheet.onload = () => {
    root.removeEventListener('removed', cancel)
    posterLayout(x, y, h).forEach(({ wall, format, centerX, centerZ, width, height, tilt }, index) => {
      const song = record.find((s) => s.cover === covers[index])
      if (!song) return
      const poster = panel(walls[wall], flyer(sheet, index, format, song), width, height)
      poster.userData.album = { artist: song.artist, album: song.album }
      posters.push(poster)
      poster.material.alphaTest = 0.4
      poster.position.set(centerX, -scale, centerZ - 16)
      poster.rotation.x = Math.PI / 2
      poster.rotateZ(tilt)
    })
    invalidate()
  }
  sheet.src = new URL('./assets/warehouse-covers.webp', import.meta.url).href
  for (let i = 0; i < 5; i++) {
    const v = y * (i - 2) * 0.44
    for (const z of [h - 24, h - 71 * scale]) beam(roof, [-x, v, z], [x, v, z], 8 * scale, '#1a1c2a')
    for (let j = 0; j < 14; j++)
      beam(
        roof,
        [(j / 7 - 1) * x, v, h - (j % 2 ? 71 : 25) * scale],
        [((j + 1) / 7 - 1) * x, v, h - (j % 2 ? 25 : 71) * scale],
        4 * scale,
        '#29283a',
      )
    if (i % 2)
      for (const u of [-x * 0.62, 0, x * 0.62]) {
        beam(roof, [u, v, h - 67 * scale], [u, v, h - 121 * scale], 2 * scale, '#20202d')
        const lamp = new T.Mesh(
          new T.CylinderGeometry(8 * scale, 23 * scale, 15 * scale, 8),
          new T.MeshBasicMaterial({ color: '#262534' }),
        )
        lamp.rotation.x = Math.PI / 2
        lamp.position.set(u, v, h - 119 * scale)
        roof.add(lamp)
        const bulb = new T.Mesh(
          new T.SphereGeometry(15 * scale, 10, 6),
          new T.MeshBasicMaterial({ color: '#fff2c4' }),
        )
        bulb.position.set(u, v, h - 126 * scale)
        bulb.scale.z = 0.32
        roof.add(bulb)
      }
  }
  root.add(roof)
  return {
    root,
    posters,
    update(camera: T.PerspectiveCamera, fly: boolean) {
      const pos = camera.position
      if (fly) {
        pos.x = T.MathUtils.clamp(pos.x, 24 - x, x - 24)
        pos.y = T.MathUtils.clamp(pos.y, 24 - y, y - 24)
        pos.z = T.MathUtils.clamp(pos.z, 5, h - 36)
      }
      // Cut away the near wall and ceiling before orbit zoom reaches
      // their inward-facing beams, stacked crates or suspended lamps.
      roof.visible = fly || pos.z < h - 140 * scale
      walls.forEach((wall, i) => {
        const depth = i % 2 ? x : y
        wall.visible = fly || wall.position.dot(pos) < depth * (depth - 55 * scale)
      })
    },
  }
}
