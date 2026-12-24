import * as T from 'three'
import { canvas, random, texture } from './art'
import { PITCH, type Park } from './model'

// A twelve-sided underground chamber. Wall art, the turntable and the
// impounded ships share the same scale, with the editor on a raised lift.
const radius = 1260
const depth = 212
const height = 1120
const clearRadius = 720 // inside the nearest edge of a landing pad
const angle = Math.PI / 6
const heading = Math.atan2(0.32, 1)
const gate = '#ffc452'
const mint = '#7fffd0'
const dark = '#0c1425'
type Bay = 'door' | 'lab' | 'dock' | 'reactor'

function tools(c: CanvasRenderingContext2D) {
  function rect(color: string, x: number, y: number, w: number, h: number) {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function line(color: string, size: number, x: number, y: number, u: number, v: number) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.strokeStyle = color
    c.lineWidth = size
    c.stroke()
  }
  function oval(color: string, x: number, y: number, w: number, h: number, a = 0) {
    c.beginPath()
    c.ellipse(x, y, w, h, a, 0, 7)
    c.fillStyle = color
    c.fill()
  }
  function glow(x: number, y: number, r: number, color: string) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(1, color.slice(0, 7) + '00')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }
  function stripe(x: number, y: number, w: number, h: number) {
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    rect(dark, x, y, w, h)
    for (let j = 0; j < w + h; j += 29) line(gate, 12, x + j, y, x + j - h, y + h)
    c.restore()
  }
  function label(text: string, size: number, y: number, color = gate, max = 560) {
    c.textAlign = 'center'
    c.font = '900 ' + size + 'px "Arial Black", Arial, sans-serif'
    c.fillStyle = color
    c.fillText(text, c.canvas.width / 2, y, max)
  }
  return { rect, line, oval, glow, stripe, label }
}

function wall(type: Bay) {
  const c = canvas(768, 1280)
  const { rect, line, oval, glow, stripe, label } = tools(c)
  const rng = random(51)
  rect(dark, 0, 0, 768, 1280)
  // Ribbed armour above the service gallery and recessed ventilation fans.
  for (let x = 0; x < 768; x += 96)
    for (let y = 0; y < 1280; y += 160) {
      rect(rng() < 0.55 ? '#28364a' : '#2d3c52', x + 2, y + 2, 92, 156)
      rect('#46576b', x + 2, y + 2, 92, 4)
      for (let k = 0; k < 6; k++) rect('#192335', x + 17, y + 18 + k * 6, 61, 3)
      for (const i of [7, 84]) rect('#0f1728', x + i, y + 142, 5, 5)
    }
  for (const x of [192, 576]) {
    oval('#48546a', x, 323, 137, 137)
    oval('#121a2a', x, 323, 132, 132)
    for (let k = 0; k < 9; k++) {
      const a = (k * Math.PI * 2) / 9
      oval('#31425b', x + Math.cos(a) * 70, 323 + Math.sin(a) * 70, 57, 17, a + 0.43)
    }
    oval('#0d1320', x, 323, 26, 26)
    for (let i = -10; i <= 10; i++) {
      const dx = Math.sqrt(132 ** 2 - (12 * i) ** 2)
      rect('#101a28b0', x - dx, 323 + i * 12, dx * 2, 3)
    }
  }
  for (let i = 0; i < 6; i++) {
    const x = i * 128
    line('#11192c', 22, x, 72, x + 64, 151)
    line('#11192c', 22, x + 128, 72, x + 64, 151)
    rect('#0b1624', x, 550, 126, 160)
    rect('#236073', x + 7, 559, 114, 142)
    rect('#6fc7ce', x + 7, 559, 114, 7)
    rect('#173342', x + 7, 664, 114, 37)
    for (let k = 0; k < 4; k++) {
      const u = x + 7 + k * 27
      rect('#0d1c30', u, 629, 26, 25)
      rect(k % 2 ? '#55dfbd' : '#e39750', u + 4, 635, 17, 11)
    }
    line('#aae8e72b', 19, x + 86, 559, x + 29, 701)
  }
  for (const y of [57, 145, 479, 520, 708, 813, 1240]) {
    rect('#0d1629', 0, y, 768, 27)
    rect(y === 520 ? '#a8573c' : '#4d5563', 0, y, 768, 5)
    for (let j = 0; j < 12; j++) rect('#445061', j * 64, y + 12, 6, 6)
  }
  rect('#121c2e', 0, 874, 768, 406)
  if (type === 'door') {
    rect('#5e6874', 74, 918, 620, 362)
    for (let i = 0; i < 2; i++) {
      const x = 92 + i * 296
      rect('#384b58', x, 938, 288, 342)
      rect('#50616b', x + 7, 942, 274, 64)
      for (let k = 0; k < 6; k++) rect('#1b2a39', x + 9 + k * 46, 953, 38, 39)
      rect('#223042', x + 6, 1006, 276, 185)
      rect('#303e4d', x + 12, 1012, 264, 172)
      for (let j = 0; j < 3; j++) rect('#1c2636', x, 1203 + j * 26, 288, 7)
    }
    label('AREA 51', 144, 1154, '#f4e6ad', 501)
    rect('#192131', 380, 938, 8, 342)
    rect('#263444', 129, 1092, 510, 4)
    stripe(93, 1249, 582, 23)
    label('R E S T R I C T E D', 28, 907)
  } else if (type === 'reactor') {
    label('C A U T I O N', 29, 908, '#ffa380')
    for (const x of [105, 586]) {
      for (let n = 0; n < 12; n++) {
        rect('#26364b', x, 940 + n * 27, 79, 19)
        rect('#485868', x, 940 + n * 27, 79, 4)
      }
    }
    for (const [r, color] of [
      [165, '#475768'],
      [158, dark],
      [134, '#703c2b'],
      [115, gate],
    ] as const)
      oval(color, 384, 1096, r, r)
    for (let i = 0; i < 3; i++) {
      const t = (i * Math.PI * 2) / 3
      c.beginPath()
      c.moveTo(384, 1096)
      c.arc(384, 1096, 98, t - Math.PI / 3, t)
      c.fillStyle = dark
      c.fill()
    }
    oval(gate, 384, 1096, 32, 32)
    oval(dark, 384, 1096, 21, 21)
    glow(384, 1096, 220, '#ff822237')
  } else if (type === 'lab') {
    label('X E N O   •   C O N T A I N M E N T', 23, 907)
    // Backlit specimen tanks. Each silhouette is painted behind the glass.
    for (let j = 0; j < 3; j++) {
      const x = 384 + (j - 1) * 206
      rect('#354859', x - 93, 931, 186, 338)
      rect('#0c1725', x - 86, 947, 172, 296)
      const fluid = c.createLinearGradient(x - 79, 0, x + 79, 0)
      for (const [k, color] of ['#125660', '#38c593', '#b7ff93', '#43dfaa', '#154a5b'].entries())
        fluid.addColorStop(k / 4, color)
      c.fillStyle = fluid
      c.fillRect(x - 79, 961, 158, 273)
      glow(x, 1056, 223, '#22ffa43a')
      const y = 1042 + j * 12
      const skin = '#17424a'
      for (const s of [-1, 1]) {
        line(skin, 10, x + s * 13, y + 54, x + s * 38, y + 85)
        line(skin, 9, x + s * 38, y + 85, x + s * 45, y + 63 - j * 10)
        oval(skin, x + s * 46, y + 62 - j * 10, 8, 10)
        line(skin, 13, x + s * 6, y + 93, x + s * 16, y + 126)
        line(skin, 9, x + s * 16, y + 126, x + s * 10, y + 151)
        oval(skin, x + s * 13, y + 152, 10, 5)
      }
      oval(skin, x, y + 67, 18, 39)
      oval(skin, x, y, 44, 43)
      oval('#509677', x, y - 3, 40, 38)
      oval('#509677', x, y + 23, 26, 20)
      for (const s of [-1, 1]) {
        oval('#081222', x + s * 21, y + 5, 16, 9, -0.61 * s)
        oval('#afffe6', x + s * 21, y + 2, 2, 2)
      }
      rect(skin, x - 5, y + 27, 10, 2)
      for (let i = 0; i < 40; i++) oval('#ebfff789', x + rng() * 144 - 72, 961 + rng() * 263, 2, 3)
      for (const dx of [-67, -56, 64]) rect('#e3fff65c', x + dx, 965, dx === -56 ? 8 : 3, 264)
      for (const y of [955, 1228]) rect('#ccffe8', x - 79, y, 158, 6)
      stripe(x - 84, 1253, 168, 14)
    }
  } else {
    label('F L I G H T    T E S T', 27, 908, mint)
    for (let i = 0; i < 12; i++) {
      const x = 65 + i * 54
      rect('#405266', x, 935, 46, 330)
      rect('#192737', x + 8, 946, 32, 305)
      rect(i % 3 ? '#40506a' : mint, x + 17, 970, 13, 236)
    }
    glow(384, 1127, 348, '#23fdb24f')
  }
  // Yellow safety rails and thick insulated coolant lines.
  for (const y of [33, 64, 741, 771]) {
    rect('#0c1322', 0, y, 768, 25)
    rect(y === 771 ? '#93502f' : '#364660', 0, y + 2, 768, 17)
    rect(y === 771 ? '#d59750' : '#627893', 0, y + 4, 768, 4)
    for (let i = 0; i < 6; i++) rect('#121828', i * 128 + 64, y - 1, 12, 27)
  }
  for (const y of [632, 668]) rect('#d68e38', 0, y, 768, 5)
  for (let x = 0; x < 768; x += 96) rect('#ebaa4d', x, 630, 6, 79)
  for (const x of [0, 718]) {
    rect('#0a1222', x, 0, 50, 1280)
    rect('#434e64', x + 5, 0, 38, 1280)
    rect('#20293d', x + 8, 0, 27, 1280)
    stripe(x + 6, 1120, 38, 148)
    for (const y of [182, 586, 909, 1053]) {
      rect('#ff4f38', x + 15, y, 16, 19)
      glow(x + 24, y + 9, 67, '#ff4e27a5')
    }
  }
  for (const x of [181, 587]) {
    rect('#0e1427', x - 110, 838, 220, 36)
    rect('#d7fbff', x - 100, 844, 200, 12)
    glow(x, 850, 153, '#98edff54')
  }
  for (let k = 0; k < 29000; k++)
    rect(rng() > 0.5 ? '#fff5d31b' : '#070f232e', rng() * 768, rng() * 1280, 3, 2)
  const map = texture(c, true)
  map.wrapS = map.wrapT = T.ClampToEdgeWrapping
  return map
}

function floorMap(lift: boolean) {
  const c = canvas(1024, 1024)
  const { rect, stripe, label, line, glow } = tools(c)
  const rng = random(39)
  rect('#141d2e', 0, 0, 1024, 1024)
  const step = lift ? 128 : 64
  for (let x = 0; x < 1024; x += step)
    for (let y = 0; y < 1024; y += step) {
      rect(lift ? '#3f5064' : '#28364b', x + 1, y + 1, step - 2, step - 2)
      rect('#a5e7ec32', x, y + 2, step, 1)
      for (const dx of [6, step - 9]) rect('#0e1b31', x + dx, y + 6, 3, 3)
    }
  for (let i = 0; i < 30000; i++) rect(i % 2 ? '#060f212e' : '#dffaf71c', rng() * 1024, rng() * 1024, 3, 2)
  if (!lift) return texture(c, true)
  c.save()
  c.translate(512, 512)
  for (let j = 0; j < 4; j++) {
    rect('#101b2d', -512, -512, 1024, 26)
    rect('#778498', -512, -510, 1024, 3)
    stripe(-460, -496, 920, 24)
    rect(gate, -453, -462, 906, 3)
    for (const x of [-482, 0, 482]) {
      rect('#172133', x - 50, -503, 100, 33)
      rect('#71dce9', x - 35, -491, 70, 6)
      glow(x, -489, 54, '#3edfff66')
    }
    for (const x of [-435, 435]) {
      line('#bcecf4', 6, x - 7, -430, x + 7, -441)
      line('#bcecf4', 6, x - 7, -452, x + 7, -441)
    }
    c.rotate(Math.PI / 2)
  }
  c.restore()
  label('L I F T   0 1', 25, 75, '#e1eef1')
  label('S E C T O R    5 1', 24, 966, '#e1eef1')
  return texture(c, true)
}

function guideLights() {
  const c = canvas(1024, 1024)
  const { rect, glow } = tools(c)
  c.translate(512, 512)
  c.rotate(heading)
  for (let j = 0; j < 12; j++) {
    for (const x of [-74, 74]) rect('#deb568', x, -480, 2, 200)
    for (let k = 0; k < 7; k++) rect('#e7ded3', -27 + k * 8, -421, 4, 17)
    glow(0, -435, 91, '#4bdcc945')
    c.rotate(angle)
  }
  return texture(c, true)
}

function ceilingMap() {
  const c = canvas(1024, 1024)
  const { rect, glow, oval } = tools(c)
  rect(dark, 0, 0, 1024, 1024)
  for (const r of [460, 316, 150]) {
    oval('#28374a', 512, 512, r, r)
    oval('#131e33', 512, 512, r - 13, r - 13)
  }
  c.translate(512, 512)
  for (let i = 0; i < 12; i++) {
    rect('#08111f', -14, 128, 28, 400)
    rect('#364359', -11, 128, 5, 400)
    for (const y of [218, 380]) {
      rect('#bcf3ff', -4, y, 8, 50)
      glow(0, y + 25, 66, '#53ffff55')
    }
    c.rotate(angle)
  }
  glow(0, 0, 183, '#5fffe55e')
  oval('#92fff5', 0, 0, 78, 78)
  oval('#113c50', 0, 0, 70, 70)
  return texture(c, true)
}

function liftMap() {
  const c = canvas(512, 128)
  const { rect, line, glow, stripe } = tools(c)
  rect('#101827', 0, 0, 512, 128)
  for (let x = 0; x < 512; x += 128) {
    rect('#283748', x + 3, 14, 122, 99)
    rect('#162134', x + 12, 20, 104, 86)
    for (let k = 0; k < 8; k++) rect('#324459', x + 19, 26 + k * 10, 90, 4)
    line('#0c1423', 13, x + 12, 21, x + 116, 108)
    line('#445268', 8, x + 12, 18, x + 116, 105)
    stripe(x - 6, 6, 12, 109)
    rect('#6eece9', x + 39, 5, 50, 3)
    glow(x + 64, 6, 50, '#33d3e547')
  }
  return texture(c, true)
}

function panel(group: T.Group, map: T.Texture, width: number, h: number) {
  const mesh = new T.Mesh(new T.PlaneGeometry(width, h), new T.MeshBasicMaterial({ map }))
  group.add(mesh)
  return mesh
}

// Revolve a faceted metallic hull. Bake the lighting into the vertices
// so the dome, rim lamps and hull take a single draw call.
function saucer() {
  const positions: number[] = [],
    colors: number[] = []
  const bands: [number, number, string][] = [
    [0, -47, '#eeffdb'],
    [80, -47, '#6affbe'],
    [97, -32, '#132438'],
    [135, -28, '#558992'],
    [178, -21, '#182540'],
    [225, -12, mint],
    [235, -9, '#101a2c'],
    [237, 6, '#9eaebe'],
    [230, 12, '#384e68'],
    [173, 33, '#6fcfb9'],
    [123, 43, '#182433'],
    [110, 49, '#80ffe1'],
    [104, 55, '#19283c'],
    [97, 59, '#2e888a'],
    [81, 84, '#55d4bf'],
    [53, 101, '#a1ffe2'],
    [0, 110, '#ecfff2'],
  ]
  const color = new T.Color()
  const point = (i: number, a: number) => {
    const [r, z] = bands[i]
    positions.push(r * Math.cos(a), r * Math.sin(a), z)
    colors.push(color.r, color.g, color.b)
  }
  for (let j = 0; j < 64; j++) {
    const a = (j * Math.PI) / 32,
      b = ((j + 1) * Math.PI) / 32
    for (let i = 0; i < bands.length - 1; i++) {
      color.set(bands[i][2])
      if (i === 6 && j % 2 === 0) color.set(j % 8 ? '#abffde' : '#ff6743')
      else if (i > 1 && i !== 5 && i !== 11)
        color.multiplyScalar(0.69 + 0.29 * Math.cos(a + 0.8) + (j % 4 ? 0 : 0.11))
      if (bands[i][0]) {
        point(i, a)
        point(i, b)
        point(i + 1, b)
      }
      if (bands[i + 1][0]) {
        point(i, a)
        point(i + 1, b)
        point(i + 1, a)
      }
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  const mesh = new T.Mesh(geo, new T.MeshBasicMaterial({ vertexColors: true }))
  mesh.position.z = 373
  return mesh
}

function landingPad() {
  const g = new T.Group()
  g.position.y = radius - 273
  const c = canvas(512, 512)
  const { glow, oval } = tools(c)
  oval('#0c192b', 256, 256, 256, 256)
  for (const r of [128, 218, 249]) {
    c.strokeStyle = r === 218 ? gate : mint
    c.lineWidth = r === 218 ? 14 : 4
    c.setLineDash(r === 218 ? [17, 14] : [])
    c.beginPath()
    c.arc(256, 256, r, 0, 2 * Math.PI)
    c.stroke()
  }
  glow(256, 256, 221, '#4dffaeec')
  const pad = new T.Mesh(new T.CircleGeometry(247, 48), new T.MeshBasicMaterial({ map: texture(c, true) }))
  pad.position.z = 3
  const beam = new T.Mesh(
    new T.CylinderGeometry(78, 136, 324, 24, 1, true),
    new T.MeshBasicMaterial({
      color: '#5cffc8',
      transparent: true,
      opacity: 0.26,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  )
  beam.rotation.x = Math.PI / 2
  beam.position.z = 165
  g.add(saucer(), beam, pad)
  return g
}

export function hangar(park: Park) {
  const root = new T.Group()
  const sx = park.cols * PITCH,
    sy = park.rows * PITCH
  const scale = Math.max(0.6, Math.hypot(sx, sy) / 1000)
  root.scale.setScalar(scale)
  root.position.z = -16 - depth * scale
  const w = sx / scale + 130,
    d = sy / scale + 130
  const pedestal = new T.Mesh(new T.BoxGeometry(w, d, depth), new T.MeshBasicMaterial({ map: liftMap() }))
  pedestal.position.z = depth / 2
  // The deck has its own texture, so omit the box's top and bottom faces.
  pedestal.geometry.setDrawRange(0, 24)
  root.add(pedestal)
  panel(root, floorMap(true), w, d).position.z = depth
  // Anchor the steel floor tiles and lift to the park at every zoom.
  const floor = floorMap(false)
  floor.repeat.setScalar(41)
  panel(root, floor, 41 * radius * 2.2, 41 * radius * 2.2)
  const room = new T.Group()
  root.add(room)
  const lanes = panel(room, guideLights(), radius * 2.2, radius * 2.2)
  lanes.position.z = 1.5
  lanes.material.transparent = true
  lanes.material.depthWrite = false
  const roof = panel(room, ceilingMap(), radius * 2.2, radius * 2.2)
  roof.position.z = height
  roof.rotation.x = Math.PI

  const maps = { door: wall('door'), dock: wall('dock'), lab: wall('lab'), reactor: wall('reactor') }
  const dock = landingPad()
  const bays: Bay[] = [
    'door',
    'dock',
    'reactor',
    'lab',
    'door',
    'dock',
    'reactor',
    'lab',
    'dock',
    'door',
    'reactor',
    'lab',
  ]
  bays.forEach((type, i) => {
    const bay = new T.Group()
    bay.rotation.z = heading + angle * i
    const face = panel(bay, maps[type], 2 * radius * Math.tan(angle / 2) + 1, height)
    face.rotation.x = Math.PI / 2
    face.position.set(0, radius, height / 2)
    if (type === 'dock') bay.add(dock.clone())
    room.add(bay)
  })
  const eye = new T.Vector3()
  return {
    root,
    update(camera: T.PerspectiveCamera, fly: boolean) {
      const pos = camera.position
      eye.copy(pos).sub(root.position).divideScalar(scale)
      if (fly) {
        room.scale.setScalar(1)
        eye.z = Math.min(eye.z, height - 20)
        const reach = clearRadius / Math.max(clearRadius, Math.hypot(eye.x, eye.y))
        eye.x *= reach
        eye.y *= reach
        pos.copy(eye).multiplyScalar(scale).add(root.position)
      } else {
        // At long orbit distances the chamber acts like a skybox. Keep the
        // lift at print scale and the eye inside the inner ring at all times.
        room.scale.setScalar(chamberScale(eye.x, eye.y, eye.z - depth))
      }
    },
  }
}

export function chamberScale(x: number, y: number, z: number) {
  return Math.max(1, Math.hypot(x, y, z) / clearRadius)
}
