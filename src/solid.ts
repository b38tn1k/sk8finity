import type { ManifoldToplevel, Manifold, Vec2, Vec3 } from 'manifold-3d'
import { stairRail } from './handrail'
import { pavement, punji, studProfile } from './hazards'
import { fits } from './printers'
import { copingSection, railSections } from './sections'
import { PITCH, FOOT, FLOOR, GAP, dims, feature, profile, pyramid, type Piece, type Point } from './model'

// Loft rounded squares with corresponding arc vertices to keep both 45° bevels
// planar, including in the corners. Dimensions use the Gridfinity v5 reference.
type Level = [number, number, number] // Z, overall width, corner radius
export function generate(
  kernel: ManifoldToplevel,
  p: Piece,
  plate = false,
  clearance = fits.Standard,
  accessory?: 'handrail',
) {
  const { Manifold: M } = kernel
  const owned: Manifold[] = []
  const keep = (m: Manifold) => {
    owned.push(m)
    return m
  }
  const move = (m: Manifold, x: number, y: number, z: number) => keep(m.translate(x, y, z))
  const box = (x: number, y: number, z: number, l: number, w: number, h: number) =>
    move(keep(M.cube([l, w, h])), x, y, z)
  const across = (section: Point[], depth: number) =>
    keep(keep(M.extrude([section], depth)).rotate(90, 0, 0))
  function loft(levels: Level[]) {
    const v: number[] = [],
      t: number[] = []
    const n = 8,
      k = 4 * (n + 1)
    for (const [z, w, r] of levels)
      for (let a = 0; a < 4; a++) {
        const dx = (a === 0 || a === 3 ? 1 : -1) * (w / 2 - r),
          dy = (a < 2 ? 1 : -1) * (w / 2 - r)
        for (let i = 0; i <= n; i++) {
          const ang = ((a + i / n) * Math.PI) / 2
          v.push(dx + r * Math.cos(ang), dy + r * Math.sin(ang), z)
        }
      }
    const end = (levels.length - 1) * k
    for (let i = 1; i < k - 1; i++) t.push(0, i + 1, i, end, end + i, end + i + 1)
    for (let j = 0; j < end; j += k)
      for (let i = 0; i < k; i++) {
        const a = j + i,
          b = j + ((i + 1) % k)
        t.push(a, b, b + k, a, b + k, a + k)
      }
    return keep(
      new M(
        new kernel.Mesh({
          numProp: 3,
          vertProperties: new Float32Array(v),
          triVerts: new Uint32Array(t),
        }),
      ),
    )
  }
  const cells = (m: Manifold, offset: number) => {
    const list: Manifold[] = []
    for (let i = 0; i < p.length; i++)
      for (let j = 0; j < p.width; j++)
        list.push(move(m, (i + 0.5) * PITCH - offset, (j + 0.5) * PITCH - offset, 0))
    return keep(M.union(list))
  }
  const [l, w] = dims(p)
  const pts = profile(p)
  const parts: Manifold[] = []
  function makePiece() {
    const collar = FOOT + 0.25
    // Shift the straight wall relative to the 37.7 mm socket. A snug
    // foot extends both bevel junctions upwards to stay inside the socket.
    const change = fits.Standard - clearance
    const rise = Math.max(0, change)
    const inset = Math.min(0, change)
    const foot = loft([
      [0, 35.6 + 2 * inset, 0.8 + inset],
      [0.8 + rise, 37.2 + 2 * change, 1.6 + change],
      [2.6 + rise, 37.2 + 2 * change, 1.6 + change],
      [FOOT, 41.5 + 2 * inset, 3.75 + inset],
      [collar, 41.5 + 2 * inset, 3.75 + inset],
      // Above the mating profile, flare each foot into its neighbours.
      // The largest gap is where four rounded corners meet.
      [collar + 2.3, 45.7, 5.85],
    ])
    const base = collar + 2.2
    parts.push(keep(cells(foot, GAP / 2).intersect(box(0, 0, -1, l, w, FLOOR + 1))))
    if (p.kind === 'corner') {
      // Remove the swept volume above the transition from the full block.
      const cut: Point[] = pts
        .slice(1)
        .reverse()
        .map(([x, z]) => [l - x, FLOOR + z])
      cut.push([l - pts[1][0], FLOOR + p.height + 4], [0, FLOOR + p.height + 4])
      const revolved = keep(M.revolve([cut], 256, 90))
      const cutter = move(keep(revolved.rotate(0, 0, 180)), l, w, 0)
      parts.push(keep(box(0, 0, base, l, w, FLOOR - base + p.height).subtract(cutter)))
    } else if (p.kind === 'outer') {
      // Sweep outwards from the high corner. The square floor continues
      // past the toe, so its two outside edges meet flat tiles everywhere.
      const transition = pts.slice(0, -1)
      const section: Point[] = [
        [0, base],
        [transition.at(-1)![0], base],
        ...transition.reverse().map(([x, z]): Point => [x, FLOOR + z]),
      ]
      parts.push(box(0, 0, base, l, w, FLOOR - base), keep(M.revolve([section], 256, 90)))
    } else if (p.kind === 'pyramid') {
      const { base: toes, deck } = pyramid(p)
      const banks = keep(M.hull([...toes, ...deck]))
      parts.push(box(0, 0, base, l, w, FLOOR - base), move(banks, 0, 0, FLOOR))
    } else if (p.kind === 'pavement') {
      const { vertices, triangles } = pavement(p, FLOOR - base)
      const deck = keep(
        new M(
          new kernel.Mesh({
            numProp: 3,
            vertProperties: new Float32Array(vertices.flat()),
            triVerts: new Uint32Array(triangles.flatMap((t) => t.indices)),
          }),
        ),
      )
      parts.push(move(deck, 0, 0, FLOOR))
    } else {
      const contour: Vec2[] = [
        [0, base],
        [l, base],
        ...pts
          .slice()
          .reverse()
          .map(([x, z]): Point => [x, z + FLOOR]),
      ]
      parts.push(move(across(contour, w), 0, w, 0))
    }
    if (p.kind === 'punji') {
      const shapes = new Map<number, Manifold>()
      for (const { x, y, height } of punji(p)) {
        if (!shapes.has(height)) {
          const ring: Point[] = [[0, 0], ...studProfile(height), [0, height]]
          shapes.set(height, keep(M.revolve([ring], 12)))
        }
        parts.push(move(shapes.get(height)!, x, y, FLOOR))
      }
    }
    if (p.coping) {
      const deck = pts[1][0],
        z = FLOOR + p.height
      if (p.kind === 'corner') {
        const lip = copingSection.map(([x, dz]): Point => [l - deck - x, z + dz]).reverse()
        parts.push(move(keep(keep(M.revolve([lip], 256, 90)).rotate(0, 0, 180)), l, w, 0))
      } else if (p.kind === 'outer') {
        const lip = copingSection.map(([x, dz]): Point => [deck + x, z + dz])
        parts.push(keep(M.revolve([lip], 256, 90)))
      } else parts.push(move(across(copingSection, w), deck, w, z))
    }
    if (p.kind === 'pad' || p.kind === 'ledge') {
      const a = feature(p)
      parts.push(box(a.x, a.y, FLOOR - 0.5, a.l, a.w, a.h + 0.5))
    }
    if (p.kind === 'rail') {
      const { start, run, center, outline } = railSections(p)
      const fin = keep(M.extrude([outline], run))
      parts.push(move(keep(fin.rotate(90, 0, 90)), start, center, FLOOR))
    }
    let body = keep(M.union(parts))
    if (p.handrail) {
      for (const { x, y, z, length, width, depth } of stairRail(p).sockets) {
        const cut = box(x - length / 2, y - width / 2, FLOOR + z - depth, length, width, depth + 0.1)
        body = keep(body.subtract(cut))
      }
    }
    return body
  }
  function makeHandrail() {
    const { flat, size } = stairRail(p)
    return keep(M.extrude([flat], size[2]))
  }
  function makePlate() {
    // Open-bottom skeleton. A small flat at the rim avoids a zero-width web.
    const socket = loft([
      [-1, 36.3, 1.15],
      [0.35, 36.3, 1.15],
      [1.05, 37.7, 1.85],
      [2.85, 37.7, 1.85],
      [4.85, 41.7, 3.85],
      [6, 41.7, 3.85],
    ])
    return keep(box(0, 0, 0, p.length * 42, p.width * 42, 4.85).subtract(cells(socket, 0)))
  }
  try {
    const solid = accessory ? makeHandrail() : plate ? makePlate() : makePiece()
    const error = solid.status()
    if (error !== 'NoError' || solid.isEmpty() || solid.volume() <= 0)
      throw Error('Geometry error: ' + error)
    const { triVerts, vertProperties, numProp } = solid.getMesh()
    const buf = new ArrayBuffer(84 + (triVerts.length / 3) * 50),
      dv = new DataView(buf)
    new Uint8Array(buf).set(
      new TextEncoder().encode('sk8finity | millimetres | ' + (accessory ?? (plate ? 'baseplate' : p.kind))),
    )
    dv.setUint32(80, triVerts.length / 3, true)
    let at = 84
    function put(a: number) {
      dv.setFloat32(at, a, true)
      at += 4
    }
    function vertex(idx: number): Vec3 {
      const j = triVerts[idx] * numProp
      return [vertProperties[j], vertProperties[j + 1], vertProperties[j + 2]]
    }
    for (let i = 0; i < triVerts.length; i += 3) {
      const a = vertex(i),
        b = vertex(i + 1),
        c = vertex(i + 2)
      const ab = b.map((v, k) => v - a[k]),
        ac = c.map((v, k) => v - a[k])
      const normal = ab.map(
        (_, k) => ab[(k + 1) % 3] * ac[(k + 2) % 3] - ab[(k + 2) % 3] * ac[(k + 1) % 3],
      )
      const mag = Math.hypot(...normal)
      if (!mag) throw Error('Degenerate triangle in ' + p.kind)
      normal.forEach((v) => put(v / mag))
      a.forEach(put)
      b.forEach(put)
      c.forEach(put)
      at += 2
    }
    return new Uint8Array(buf)
  } finally {
    owned.reverse().forEach((m) => m.delete())
  }
}
