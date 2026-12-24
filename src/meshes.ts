import * as T from 'three'
import { pavement, punji, studProfile } from './hazards'
import { copingSection, railSections } from './sections'
import { checkers, concrete, decal, texture, canvas, wire } from './art'
import {
  create,
  dims,
  feature,
  isCorner,
  kinds,
  palette,
  PITCH,
  profile,
  span,
  type Park,
  type Point,
  type Piece,
} from './model'
type V = [number, number, number]
type Obj = T.Object3D
const rock = concrete(),
  check = checkers(),
  arrow = decal('arrows'),
  logo = decal('logo'),
  danger = decal('warning'),
  fence = wire()
const resources = new Set([rock, check, arrow, logo, danger, fence])
const ink = '#222033'
export function dispose(g: Obj) {
  g.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Line) {
      o.geometry.dispose()
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        if (m.map && !resources.has(m.map)) m.map.dispose()
        m.dispose()
      }
    }
  })
  g.removeFromParent()
}
function paint(color: string, map?: T.Texture) {
  return new T.MeshStandardMaterial({ color, map: map ?? null, roughness: 0.88, side: T.DoubleSide })
}
function add(g: Obj, geo: T.BufferGeometry, m: T.Material | T.Material[], x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geo, m)
  mesh.position.set(x, y, z)
  mesh.receiveShadow = true
  mesh.castShadow = true
  g.add(mesh)
  return mesh
}
function box(
  g: Obj,
  x: number,
  y: number,
  z: number,
  a: number,
  b: number,
  h: number,
  color: string,
  top?: string,
) {
  const mat = paint(color)
  const o = add(
    g,
    new T.BoxGeometry(a, b, h),
    top ? [mat, mat, mat, mat, paint(top, rock), mat] : mat,
    x + a / 2,
    y + b / 2,
    z + h / 2,
  )
  return o
}
function rod(g: Obj, a: V, b: V, r: number, col = '#a9abbb') {
  const v = new T.Vector3(...a),
    w = new T.Vector3(...b),
    d = w.clone().sub(v)
  const mid = v.addScaledVector(d, 0.5)
  const mesh = add(
    g,
    new T.CylinderGeometry(r, r, d.length(), 10),
    new T.MeshStandardMaterial({ color: col, metalness: 0.27, roughness: 0.32 }),
    mid.x,
    mid.y,
    mid.z,
  )
  mesh.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize())
}
class Surface {
  xyz: number[] = []
  uv: number[] = []
  tri(a: V, b: V, c: V) {
    for (const v of [a, b, c]) {
      this.xyz.push(...v)
      this.uv.push((v[0] + v[2] * 0.65) / 85, (v[1] + v[2] * 0.36) / 85)
    }
  }
  quad(a: V, b: V, c: V, d: V) {
    this.tri(a, b, c)
    this.tri(a, c, d)
  }
  build(g: Obj, m: T.Material) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(this.xyz, 3))
    geo.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2))
    geo.computeVertexNormals()
    return add(g, geo, m)
  }
}
function sticker(
  g: Obj,
  map: T.Texture,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  repeat = 1,
  up = false,
) {
  const plane = new T.PlaneGeometry(w, h),
    uv = plane.getAttribute('uv')
  for (let i = 0; i < 4; i++) uv.setX(i, uv.getX(i) * repeat)
  const q = add(
    g,
    plane,
    new T.MeshBasicMaterial({
      map,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      alphaTest: 0.25,
    }),
    x,
    y,
    z,
  )
  if (up) q.rotation.x = Math.PI / 2
  q.castShadow = false
  return q
}
function roadTexture() {
  const c = canvas(512, 384)
  c.drawImage(rock.image, 0, 0, 512, 384)
  c.fillStyle = '#5d5762aa'
  c.fillRect(0, 0, 512, 384)
  c.fillStyle = '#ffd060'
  for (const y of [21, 354]) c.fillRect(0, y, 512, 7)
  c.fillStyle = '#fff6d9'
  for (let i = 0; i < 6; i++) c.fillRect(i * 90, 186, 56, 10)
  c.fillStyle = '#27273244'
  for (let i = 1; i < 6000; i++) c.fillRect((i * 437.8) % 512, (i * i * 0.77) % 384, 2, 2)
  return texture(c, true)
}
function hazards(g: Obj, p: Piece, accent: string) {
  const [l, w] = dims(p)
  if (p.kind === 'pavement') {
    const { vertices, triangles } = pavement(p, 5)
    const panels = { road: new Surface(), tar: new Surface(), edge: new Surface() }
    for (const {
      indices: [a, b, c],
      face,
    } of triangles)
      panels[face].tri(vertices[a], vertices[b], vertices[c])
    const road = panels.road
    road.uv = []
    for (let i = 0; i < road.xyz.length; i += 3) road.uv.push(road.xyz[i] / l, road.xyz[i + 1] / w)
    road.build(g, paint('#ffffff', roadTexture()))
    panels.tar.build(g, paint('#272434'))
    panels.edge.build(g, paint(accent))
  }
  if (p.kind === 'punji') {
    const body = new Surface(),
      rim = new Surface(),
      ends = new Surface()
    box(g, 2, 2, 0, l - 4, w - 4, 0.12, ink)
    for (const y of [5, w - 5]) sticker(g, danger, l / 2, y, 0.22, l - 6, 5, l / 51)
    for (const { x, y, height } of punji(p)) {
      const profile = studProfile(height)
      const pt = (i: number, j: number): V => {
        const [r, z] = profile[i],
          t = (j * Math.PI) / 6
        return [x + r * Math.cos(t), y + r * Math.sin(t), z]
      }
      for (let j = 0; j < 12; j++) {
        for (let i = 0; i < 4; i++)
          (i === 0 ? rim : i === 1 ? body : ends).quad(
            pt(i, j),
            pt(i, j + 1),
            pt(i + 1, j + 1),
            pt(i + 1, j),
          )
        ends.tri([x, y, height], pt(4, j), pt(4, j + 1))
      }
    }
    rim.build(g, paint('#63576a'))
    body.build(g, paint(accent))
    ends.build(g, paint('#ffdb82'))
  }
}

function extrusion(section: Point[], depth: number, steps = 1) {
  const shape = new T.Shape(section.map(([x, z]) => new T.Vector2(x, z)))
  return new T.ExtrudeGeometry(shape, { depth, steps, bevelEnabled: false })
}

export function pieceMesh(p: Piece) {
  const g = new T.Group(),
    [l, w] = dims(p),
    h = p.height,
    accent = palette[p.color],
    deck = '#f3f1ee'
  const points = profile(p, 22)
  const top = new Surface(),
    side = new Surface()
  const wall = (a: V, b: V) => {
    if (a[0] === b[0] && a[1] === b[1]) return
    side.quad([a[0], a[1], -5], [b[0], b[1], -5], b, a)
  }
  if (p.kind === 'pavement') {
    hazards(g, p, accent)
  } else if (isCorner(p.kind)) {
    // Start each sweep at its pole. The inner corner has the flat at
    // the pole, while the outer one has the high deck there.
    const outer = p.kind === 'outer'
    const rings = outer ? points : points.slice().reverse()
    const last = rings.length - 2
    const polar = (i: number, j: number): V => {
      const [x, z] = rings[i],
        a = (j * Math.PI) / 64
      return outer
        ? [x * Math.cos(a), x * Math.sin(a), z]
        : [l - (l - x) * Math.cos(a), w - (l - x) * Math.sin(a), z]
    }
    const far: V = outer ? [l, w, 0] : [0, 0, h]
    const u: V = [l, 0, far[2]],
      v: V = [0, w, far[2]]
    for (let j = 0; j < 32; j++) {
      top.tri(polar(0, j), polar(1, j), polar(1, j + 1))
      for (let i = 1; i < last; i++)
        top.quad(polar(i, j), polar(i + 1, j), polar(i + 1, j + 1), polar(i, j + 1))
      top.tri(far, polar(last, j + 1), polar(last, j))
    }
    top.tri(far, polar(last, 0), outer ? u : v)
    top.tri(far, outer ? v : u, polar(last, 32))
    wall(outer ? u : v, far)
    wall(far, outer ? v : u)
    for (let i = 1; i < rings.length; i++) {
      const [a, z] = rings[i - 1],
        [b, next] = rings[i]
      const edge = outer ? 0 : l
      wall([a, edge, z], [b, edge, next])
      wall([edge, b, next], [edge, a, z])
    }
  } else {
    for (let i = 1; i < points.length; i++) {
      const [x, z] = points[i - 1],
        [u, v] = points[i]
      const a: V = [x, 0, z],
        b: V = [u, 0, v],
        c: V = [u, w, v],
        d: V = [x, w, z]
      ;(x === u ? side : top).quad(a, b, c, d)
      wall(a, b)
      wall(c, d)
      if (p.kind === 'stairs' && x === u) box(g, x - 2.5, 0, z - 0.9, 2.7, w, 1, ink)
    }
    wall([0, w, points[0][1]], [0, 0, points[0][1]])
    wall([l, 0, points.at(-1)![1]], [l, w, points.at(-1)![1]])
  }
  if (p.coping) {
    const deckEdge = points[1][0]
    const lip = extrusion(copingSection, w, isCorner(p.kind) ? 32 : 1)
    lip.rotateX(Math.PI / 2).translate(deckEdge, w, h)
    if (isCorner(p.kind)) {
      // Bend the same lip around the high deck or the low flat.
      const v = lip.getAttribute('position')
      for (let i = 0; i < v.count; i++) {
        const a = ((v.getY(i) / w) * Math.PI) / 2,
          x = v.getX(i)
        if (p.kind === 'outer') v.setXY(i, x * Math.cos(a), x * Math.sin(a))
        else v.setXY(i, l - (l - x) * Math.sin(a), w - (l - x) * Math.cos(a))
      }
      lip.computeVertexNormals()
    }
    add(g, lip, paint('#a9abbb'))
  }
  if (top.xyz.length) top.build(g, paint(deck, rock))
  if (side.xyz.length) side.build(g, paint(accent))
  if (p.kind === 'punji') hazards(g, p, accent)
  if (['quarter', 'stairs', 'bank', 'platform'].includes(p.kind)) {
    const d = points[1][0]
    sticker(
      g,
      check,
      Math.min(13, d * 0.48),
      w / 2,
      h + 0.3,
      w - 8,
      Math.min(11, d * 0.45),
      (w - 8) / 11,
    ).rotation.z = Math.PI / 2
    for (const y of [-0.2, w + 0.2]) {
      const o = sticker(
        g,
        arrow,
        Math.min(d * 0.58, 24),
        y,
        h * 0.41,
        Math.min(d * 0.95, 39),
        Math.min(18, h * 0.49),
        1,
        true,
      )
      if (y > 0) o.rotation.y = Math.PI
    }
    const back = sticker(
      g,
      logo,
      -0.22,
      w / 2,
      h * 0.52,
      Math.min(w * 0.79, h * 3.1),
      Math.min(w * 0.79, h * 3.1) / 4,
      1,
      true,
    )
    back.rotation.order = 'ZXY'
    back.rotation.z = -Math.PI / 2
  }
  if (p.kind === 'funbox') {
    sticker(g, check, l * 0.5, w / 2, h + 0.2, w - 6, Math.min(13, l * 0.1), w / 13).rotation.z =
      Math.PI / 2
    for (const y of [-0.2, w + 0.2])
      sticker(
        g,
        logo,
        l / 2,
        y,
        h * 0.48,
        Math.min(l * 0.42, h * 3),
        Math.min(l * 0.42, h * 3) / 4,
        1,
        true,
      )
  }
  if (p.kind === 'kicker') sticker(g, arrow, l * 0.23, -0.1, h * 0.34, l * 0.32, h * 0.36, 1, true)
  if (p.kind === 'ledge' || p.kind === 'pad') {
    const a = feature(p)
    box(g, a.x, a.y, 0, a.l, a.w, a.h, accent, deck)
    for (const y of [a.y, a.y + a.w]) rod(g, [a.x, y, h - 0.7], [l - a.x, y, h - 0.7], 1.05, ink)
    if (p.kind === 'ledge')
      sticker(
        g,
        logo,
        l / 2,
        a.y - 0.2,
        h * 0.5,
        Math.min(l * 0.65, h * 2.7),
        Math.min(l * 0.65, h * 2.7) / 4,
        1,
        true,
      )
  }
  if (p.kind === 'rail') {
    const { start, run, center, side: flank, fin, cap } = railSections(p)
    const alongRail = (path: Point[]) =>
      extrusion(path, run)
        .rotateX(Math.PI / 2)
        .rotateZ(Math.PI / 2)
    add(g, alongRail(fin), paint(accent), start, center, 0)
    add(
      g,
      alongRail(cap),
      new T.MeshStandardMaterial({ color: '#c1c3d1', metalness: 0.32, roughness: 0.28 }),
      start,
      center,
      0,
    )
    // Follow the long, sloping face on both sides of the fin.
    const [, [y1, z1], [y2, z2]] = flank
    const size = Math.min((z2 - z1) * 0.64, run * 0.1, 15)
    if (size > 2.5)
      for (const sign of [-1, 1]) {
        const mark = (x: number, map: T.Texture, width: number, height: number) => {
          const label = sticker(
            g,
            map,
            x,
            center + sign * ((y1 + y2) / 2 + 0.15),
            (z1 + z2) / 2,
            width,
            height,
          )
          label.rotation.order = 'ZXY'
          label.rotation.x = Math.atan2(z2 - z1, y1 - y2)
          label.rotation.z = sign > 0 ? Math.PI : 0
        }
        mark(l / 2, logo, size * 4, size)
        for (const direction of [-1, 1])
          mark(l / 2 + direction * run * 0.34, arrow, size * 1.96, size * 0.68)
      }
  }
  const root = new T.Group()
  g.position.set(-l / 2, -w / 2, 0)
  root.add(g)
  root.userData.piece = p.id
  root.rotation.z = (p.turn * Math.PI) / 2
  return root
}
export function place(g: Obj, p: Piece, park: Park) {
  const [a, b] = span(p)
  g.position.set((p.x + (a - park.cols) / 2) * PITCH, (p.y + (b - park.rows) / 2) * PITCH, 0)
  g.rotation.z = (p.turn * Math.PI) / 2
}
export function outline(p: Piece, park: Park, color: string, ghost = false) {
  const g = new T.Group(),
    [w, d] = dims(p)
  const wire = (a: number, b: number, l: number, h: number, c: number) => {
    const m = add(
      g,
      new T.BoxGeometry(l, h, 0.66),
      new T.MeshBasicMaterial({ color, depthTest: !ghost, transparent: true, opacity: 0.95 }),
      a,
      b,
      c,
    )
    m.renderOrder = 45
    m.castShadow = false
  }
  const prof = profile(p, 28)
  const line = (verts: V[]) => {
    const mesh = new T.Line(
      new T.BufferGeometry().setFromPoints(verts.map((v) => new T.Vector3(...v))),
      new T.LineBasicMaterial({ color, transparent: true, depthTest: !ghost }),
    )
    mesh.renderOrder = 40
    g.add(mesh)
  }
  const corner = isCorner(p.kind)
  const joiningSide = p.kind === 'outer' ? -1 : 1
  const edgeHeight = (s: number) => (s === -1 ? prof[0][1] : prof.at(-1)![1])
  for (const s of [-1, 1]) {
    const cross = prof.map(([x, z]): V => [x - w / 2, (s * d) / 2, z + 0.75])
    const edge: V[] = [
      [-w / 2, (s * d) / 2, edgeHeight(s) + 0.75],
      [w / 2, (s * d) / 2, edgeHeight(s) + 0.75],
    ]
    if (corner) {
      const side = s === joiningSide ? cross : edge
      line(side)
      line(side.map(([x, y, z]) => [y, x, z]))
    } else {
      line(cross)
      line([
        [(s * w) / 2, -d / 2, edgeHeight(s) + 0.75],
        [(s * w) / 2, d / 2, edgeHeight(s) + 0.75],
      ])
    }
    wire(s * (w / 2 + 1), 0, 2.3, d + 4, 0.6)
    wire(0, s * (d / 2 + 1), w + 4, 2.3, 0.6)
    for (const sy of [-1, 1]) {
      const h = edgeHeight(corner && sy !== joiningSide ? sy : s) + 1
      wire(s * (w / 2 - 6), sy * (d / 2 + 1), 16, 2.8, h)
      wire(s * (w / 2 + 1), sy * (d / 2 - 6), 2.8, 16, h)
    }
  }
  place(g, p, park)
  return g
}
export function ground(park: Park, grid: boolean) {
  const g = new T.Group(),
    w = park.cols * 42,
    d = park.rows * 42
  box(g, -w / 2 - 3, -d / 2 - 3, -16, w + 6, d + 6, 10, ink)
  box(g, -w / 2, -d / 2, -6, w, d, 5.8, '#8d8299')
  const c = canvas(park.cols * 48, park.rows * 48)
  const pattern = c.createPattern(rock.image, 'repeat')!
  c.fillStyle = pattern
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  c.fillStyle = '#82789a27'
  c.fillRect(0, 0, c.canvas.width, c.canvas.height)
  if (grid) {
    for (let i = 0; i < park.cols; i++)
      for (let j = 0; j < park.rows; j++) {
        c.strokeStyle = '#51496166'
        c.lineWidth = 1.15
        c.strokeRect(i * 48 + 0.5, j * 48 + 0.5, 48, 48)
        c.fillStyle = '#544f6b9e'
        c.fillRect(i * 48 - 3, j * 48 - 1, 7, 2)
        c.fillRect(i * 48 - 1, j * 48 - 3, 2, 7)
      }
  }
  const floor = add(g, new T.PlaneGeometry(w, d), paint('#ffffff', texture(c)), 0, 0, -0.08)
  floor.castShadow = false
  for (const y of [-d / 2 - 3, d / 2 + 3]) {
    sticker(g, check, 0, y, 0, w + 6, 6, w / 12)
    if (y < 0) sticker(g, danger, 0, y - 0.2, -10, w + 6, 7, w / 110, true)
  }
  for (const x of [-w / 2 - 3, w / 2 + 3])
    sticker(g, check, x, 0, 0, d, 6, d / 12).rotation.z = Math.PI / 2
  return g
}
export function roof(park: Park) {
  const g = new T.Group(),
    w = park.cols * 21 + 80,
    d = park.rows * 21 + 77
  box(g, -w, -d, -82, w * 2, d * 2, 65, '#252038', '#77738a')
  for (const y of [-d, d]) box(g, -w, y - 4, -22, 2 * w, 8, 9, '#332941')
  for (const x of [-w, w]) box(g, x - 4, -d, -22, 8, 2 * d, 9, '#332941')
  const rail = (length: number) => {
    const z = 50,
      obj = new T.Group(),
      n = Math.ceil(length / 97)
    for (let i = 0; i <= n; i++) box(obj, (i * length) / n - 1.3, -1.3, -18, 2.6, 2.6, z + 20, '#322945')
    for (const h of [-12, z]) box(obj, 0, -1, h, length, 2, 2, '#373045')
    const panel = sticker(obj, fence, length / 2, 0, (z - 12) / 2, length, z + 12, length / 15, true)
    const uv = panel.geometry.getAttribute('uv')
    for (let i = 0; i < 4; i++) uv.setY(i, uv.getY(i) * 4.2)
    Object.assign(panel.material, { opacity: 0.68, alphaTest: 0.08 })
    g.add(obj)
    return obj
  }
  rail(2 * w).position.set(-w, d, 0)
  for (const x of [-w, w]) {
    const side = rail(d * 1.62)
    side.rotation.z = Math.PI / 2
    side.position.set(x, -0.62 * d, 0)
  }
  // Twin floodlights, placards and sagging power lines silhouette the skyline.
  for (const x of [-w + 32, w - 32]) {
    box(g, x - 2, d - 4, -18, 4, 4, 153, ink)
    box(g, x - 17, d - 6, 116, 34, 6, 20, ink)
    for (let i = 0; i < 4; i++)
      for (let j = 0; j < 2; j++) {
        const light = box(g, x - 15 + i * 8, d - 7, 118 + j * 9, 6, 2, 6, '#fff4b0')
        ;(light.material as T.MeshStandardMaterial).emissive.set('#fffac7')
      }
  }
  for (const height of [94, 101]) {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(-w + 32, d + 4, height),
      new T.Vector3(0, d + 4, height * 0.53),
      new T.Vector3(w - 32, d + 4, height),
    ])
    const cable = add(g, new T.TubeGeometry(path, 32, 0.65, 4), paint(ink))
    cable.castShadow = false
  }
  sticker(g, logo, -w * 0.46, d - 3, 20, Math.min(151, w * 0.7), 36, 1, true)
  sticker(g, check, w * 0.45, d - 3, 14, Math.min(128, w * 0.62), 18, 7, true)
  return g
}
export function lighting(scene: T.Scene) {
  const fill = new T.HemisphereLight('#fff5f9', '#c6aedf', 1.72)
  const key = new T.DirectionalLight('#ffe0bb', 2.12)
  key.position.set(-390, 430, 670)
  key.castShadow = true
  key.shadow.mapSize.set(2048, 2048)
  key.shadow.normalBias = 0.45
  key.shadow.bias = -0.00022
  Object.assign(key.shadow.camera, {
    left: -700,
    right: 700,
    top: 700,
    bottom: -700,
    near: 1,
    far: 2100,
  })
  key.shadow.camera.updateProjectionMatrix()
  const front = new T.DirectionalLight('#ffe9ef', 0.74)
  front.position.set(200, -480, 355)
  scene.add(fill, key, front)
  return { fill, key, front }
}
export function thumbnails(renderer: T.WebGLRenderer) {
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-155, 155, 96, -96, 1, 1200)
  camera.up.set(0, 0, 1)
  camera.position.set(200, -340, 220)
  camera.lookAt(0, 0, 0)
  lighting(scene)
  const out: Partial<Record<string, string>> = {}
  renderer.setSize(240, 140, false)
  renderer.setClearColor(0x000000, 0)
  for (const kind of kinds) {
    const p = create(kind),
      mesh = pieceMesh(p)
    scene.add(mesh)
    if (isCorner(kind)) mesh.rotation.z = -Math.PI / 2
    mesh.position.z = -p.height * 0.45
    const size = Math.max(...dims(p), 125)
    camera.zoom = 162 / size
    camera.updateProjectionMatrix()
    renderer.render(scene, camera)
    out[kind] = renderer.domElement.toDataURL('image/png')
    dispose(mesh)
  }
  return out
}

// A 96 × 32 mm reference board. It occupies no printable cells.
export function fingerboard(park: Park) {
  const group = new T.Group()
  let centre: V | undefined,
    distance = Infinity
  for (let y = 0; y < park.rows; y++)
    for (let x = 0; x <= park.cols - 3; x++) {
      if (
        park.pieces.some((p) => {
          const [a, b] = span(p)
          return x + 3 > p.x && p.x + a > x && y >= p.y && y < p.y + b && p.kind !== 'flat'
        })
      )
        continue
      const dist = Math.hypot(x + 1.5 - park.cols * 0.43, y - 0.7)
      if (dist < distance) {
        centre = [(x + 1.5 - park.cols / 2) * 42, (y + 0.5 - park.rows / 2) * 42, 0.4]
        distance = dist
      }
    }
  if (!centre) return group
  const z = (x: number) => 8.8 + Math.max(0, Math.abs(x) - 32) * 0.36
  const edge: V[] = []
  for (const side of [1, -1])
    for (let i = 0; i <= 12; i++) {
      const a = (i * Math.PI) / 12,
        x = side * (32 + 16 * Math.sin(a))
      edge.push([x, -side * 16 * Math.cos(a), z(x)])
    }
  const grip = new Surface(),
    rim = new Surface()
  for (let i = 0; i < edge.length; i++) {
    const a = edge[i],
      b = edge[(i + 1) % edge.length]
    rim.quad(a, b, [b[0], b[1], b[2] - 2.2], [a[0], a[1], a[2] - 2.2])
  }
  for (let i = 0; i < 12; i++) {
    const a = edge[i],
      b = edge[i + 1]
    const left = edge[25 - i],
      next = edge[24 - i]
    grip.quad(a, b, next, left)
  }
  grip.build(group, paint('#202131', rock))
  rim.build(group, paint('#ff7719'))
  for (const x of [-26, 26]) {
    rod(group, [x, -14, 3.5], [x, 14, 3.5], 1.45, '#848496')
    box(group, x - 3, -5, 3, 6, 10, 4, ink)
    for (const s of [-1, 1]) {
      rod(group, [x, 10 * s, 3.5], [x, 15 * s, 3.5], 3.5, '#e0ff40')
      rod(group, [x, 14 * s, 3.5], [x, 15.4 * s, 3.5], 1.25, ink)
      for (const o of [-3, 3]) rod(group, [x + o, 6 * s, 8.7], [x + o, 6 * s, 9.4], 0.8, '#e8e8f2')
    }
  }
  const mark = sticker(group, arrow, 0, 0, 9.2, 29, 15)
  ;(mark.material as T.MeshBasicMaterial).color.set('#c9ff32')
  group.position.set(...centre)
  group.rotation.z = 0.085
  return group
}
