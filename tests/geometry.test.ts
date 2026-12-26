import test from 'node:test'
import assert from 'node:assert/strict'
import Module from 'manifold-3d'
import { create, dims, profile, isSquare, kinds, limit, minLength, type Piece } from '../src/model'
import { generate } from '../src/solid'
import { clearances } from '../src/printers'
import { copingSection, railSections } from '../src/sections'
import { stairRail } from '../src/handrail'

const m = await Module()
m.setup()

// Test the bytes a slicer receives, independently of the CSG kernel. Every
// undirected edge must have exactly two opposing uses in the final STL.
function inspect(piece: Piece, plate = false, clearance?: number, accessory?: 'handrail') {
  const buf = generate(m, piece, plate, clearance, accessory),
    view = new DataView(buf.buffer)
  const triangles = view.getUint32(80, true)
  assert.equal(buf.length, 84 + triangles * 50)
  const ids = new Map<string, number>(),
    edges = new Map<number, number>()
  const low = [Infinity, Infinity, Infinity],
    high = [-Infinity, -Infinity, -Infinity]
  let volume = 0
  for (let i = 0; i < triangles; i++) {
    const at = 84 + i * 50 + 12
    const pts = [0, 1, 2].map((j) => [0, 1, 2].map((k) => view.getFloat32(at + j * 12 + k * 4, true)))
    const [a, b, c] = pts
    // Recompute normals from STL positions, ignoring only bed contact.
    // Permit tiny float32 rounding at the feet's nominal 45° chamfers.
    if (Math.max(a[2], b[2], c[2]) > 0) {
      const [u, v, w] = b.map((val, j) => val - a[j])
      const [x, y, z] = c.map((val, j) => val - a[j])
      const down = v * x - u * y
      if (down > 0)
        assert.ok(
          down <= 1.001 * Math.hypot(v * z - w * y, w * x - u * z),
          piece.kind + ' has a downward overhang beyond 45° at ' + a.join(', '),
        )
    }
    volume +=
      a[0] * (b[1] * c[2] - b[2] * c[1]) +
      a[1] * (b[2] * c[0] - b[0] * c[2]) +
      a[2] * (b[0] * c[1] - b[1] * c[0])
    const ix = pts.map((v) => {
      for (let k = 0; k < 3; k++) {
        low[k] = Math.min(v[k], low[k])
        high[k] = Math.max(v[k], high[k])
      }
      const str = v.join('/')
      if (!ids.has(str)) ids.set(str, ids.size)
      return ids.get(str)!
    })
    for (let j = 0; j < 3; j++) {
      const from = ix[j],
        to = ix[(j + 1) % 3]
      const edge = Math.min(from, to) * 1e7 + Math.max(from, to),
        dir = from < to ? 1 : -1
      const prev = edges.get(edge)
      if (prev === undefined) edges.set(edge, dir)
      else {
        assert.equal(prev, -dir)
        edges.set(edge, 0)
      }
    }
  }
  assert.ok(volume > 0)
  for (const n of edges.values()) assert.equal(n, 0)
  assert.deepEqual(low, [0, 0, 0])
  const expected = accessory
    ? stairRail(piece).size
    : plate
      ? [piece.length * 42, piece.width * 42, 4.85]
      : [...dims(piece), 9 + piece.height + (piece.coping ? 0.2 : 0)]
  high.forEach((n, i) => assert.ok(Math.abs(n - expected[i]) < 0.002, n + ' vs ' + expected[i]))
  const vertices =
    piece.handrail || piece.kind === 'pyramid' ? Array.from(ids.keys(), (s) => s.split('/').map(Number)) : []
  return { volume: volume / 6, vertices }
}

test('stair sockets are blind and both parts are watertight in their print orientations', () => {
  for (const [length, width, steps, height] of [
    [4, 4, 4, 56],
    [2, 1, 2, 28],
    [4, 2, 8, 7],
    [2, 1, 8, 7],
    [2, 2, 8, 56],
    [5, 2, 3, 140],
    [10, 3, 2, 168],
  ]) {
    const p = create('stairs', 0, 0, 0, { length, width, steps, height, handrail: true })
    const plain = inspect({ ...p, handrail: false }, false, 0.45)
    const body = inspect(p, false, 0.45)
    const rail = inspect(p, false, undefined, 'handrail')
    const { sockets, outline } = stairRail(p)
    // Volume loss detects a pocket breaking into the underside or a riser.
    const removed = sockets.reduce((sum, s) => sum + s.length * s.width * s.depth, 0)
    assert.ok(Math.abs(plain.volume - body.volume - removed) < 0.05)
    const bottom = Math.min(...outline.map(([, z]) => z))
    for (const { x, y, z, depth, insertion, length: slot } of sockets) {
      for (const dx of [-slot / 2, slot / 2])
        for (const dy of [-3.2, 3.2])
          assert.ok(
            body.vertices.some(
              ([a, b, c]) => Math.hypot(a - x - dx, b - y - dy, c - (9 + z - depth)) < 0.001,
            ),
          )
      for (const [dx, drop] of [
        [-2, 0],
        [2, 0],
        [-1.2, insertion],
        [1.2, insertion],
      ])
        assert.ok(
          rail.vertices.some(
            ([a, b]) => Math.hypot(a + outline[0][0] - x - dx, b + bottom - z + drop) < 0.001,
          ),
        )
    }
    assert.ok(rail.vertices.every(([, , z]) => z === 0 || z === 6))
  }
})

test('handrails clear every stair profile, including short runs with eight steps', () => {
  for (let length = 2; length <= 10; length++) {
    for (let steps = 2; steps <= 8; steps++) {
      for (let height = 7; height <= limit(create('stairs', 0, 0, 0, { length })); height += 7) {
        const p = create('stairs', 0, 0, 0, { length, steps, height, handrail: true })
        const { outline, sockets } = stairRail(p)
        const section = profile(p)
        const [l] = dims(p)
        assert.equal(sockets.length, steps + 1)
        sockets.forEach((socket, i) => {
          const [left, z] = section[2 * i]
          const right = section[2 * i + 1][0]
          assert.equal(socket.z, z)
          assert.ok(socket.x - 3.2 > left && socket.x + 3.2 < right)
          assert.ok(9 + z - socket.depth >= 2 - 1e-6)
          assert.ok(socket.depth <= 10.4 && socket.insertion > 2)
          assert.ok(Math.abs(socket.depth - socket.insertion - 0.4) < 1e-6)
          assert.equal(socket.width, 6.4)
          assert.equal(socket.length, i === 0 || i === steps ? 4.4 : 4.7)
        })
        assert.ok(sockets.at(-1)!.depth >= 4.9)
        for (const [x, z] of outline) {
          assert.ok(x >= 0 && x <= l)
          const surface = section.find(([end]) => end >= x)![1]
          if (z < surface - 1e-6)
            assert.ok(sockets.some((s) => Math.abs(x - s.x) <= 2.001 && z >= s.z - s.insertion - 0.001))
        }
      }
    }
  }
})
test('all fits change only the feet and retain closed, support-free solids', () => {
  const tile = create('flat', 0, 0, 0, { length: 1, width: 1 })
  const socket = generate(m, tile, true)
  for (const clearance of clearances) {
    inspect(tile, false, clearance)
    inspect(create('quarter', 0, 0, 0, { length: 3, width: 2 }), false, clearance)
    assert.deepEqual(generate(m, tile, true, clearance), socket)
    const data = new DataView(generate(m, tile, false, clearance).buffer)
    const xs = []
    for (let offset = 84; offset < data.byteLength; offset += 50) {
      for (const v of [12, 24, 36]) {
        const z = data.getFloat32(offset + v + 8, true)
        if (z > 0.5 && z < 3) xs.push(data.getFloat32(offset + v, true))
      }
    }
    const width = Math.max(...xs) - Math.min(...xs)
    assert.ok(Math.abs(width - (37.7 - 2 * clearance)) < 0.001)
  }
})
for (const kind of kinds)
  test(kind + ' exports closed oriented millimetre solids', () => {
    const p = create(kind)
    inspect(p)
    const length = minLength(kind)
    const tiny = {
      ...p,
      length,
      width: isSquare(kind) ? length : 1,
      height: kind === 'flat' ? 0 : 7,
      steps: 8,
      coping: false,
    }
    inspect(tiny)
    inspect({ ...p, height: limit(p), steps: 7 })
  })
test('Pyramid banks meet the floor on all four sides and share a flat square deck', () => {
  const p = create('pyramid')
  assert.deepEqual([p.length, p.width, p.height], [4, 4, 35])
  const { vertices } = inspect(p)
  const square = (a: number, b: number, z: number) =>
    [a, b].flatMap((x) => [a, b].map((y) => [x, y, z].join('/')))
  const surface = vertices
    .filter(([, , z]) => z >= 9)
    .map((v) => v.map((n) => Math.round(n * 1000) / 1000).join('/'))
  assert.deepEqual(new Set(surface), new Set([...square(0, 167.5, 9), ...square(53.6, 113.9, 44)]))
})
test('open-bottom panel exports closed walls', () => {
  inspect(create('flat', 0, 0, 0, { length: 5, width: 4 }), true)
})
test('both profiles join at every supported length and height', () => {
  for (const rampProfile of ['flow', 'vert'] as const)
    for (let length = 2; length <= 10; length++) {
      const corner = create('corner', 0, 0, 0, { length, width: length, rampProfile })
      for (let height = 7; height <= limit(corner); height += 7) {
        const points = profile({ ...corner, height })
        assert.deepEqual(profile({ ...corner, height, kind: 'outer' }), points)
        assert.deepEqual(profile({ ...corner, height, kind: 'quarter', width: 3 }), points)
        assert.equal(points.at(-1)![1], 0)
        assert.equal(points[1][1], height)
        for (let i = 1; i < points.length; i++)
          assert.ok(points[i][0] >= points[i - 1][0] && points[i][1] <= points[i - 1][1])
      }
    }
})

test('every rail length and height forms a closed solid with self-supporting faces', () => {
  for (let length = 2; length <= 10; length++)
    for (let height = 7; height <= 70; height += 7) {
      const p = create('rail', 0, 0, 0, { length, width: 1, height })
      inspect(p)
      const { fin, cap, run, side } = railSections(p)
      assert.equal(run, dims(p)[0] - 16)
      assert.equal(Math.max(...cap.map(([_, z]) => z)), height)
      assert.equal(Math.min(...cap.map(([_, z]) => z)), Math.max(...fin.map(([_, z]) => z)))
      assert.equal(side[0][1], 0)
      assert.ok(side[0][0] > side.at(-1)![0])
      assert.ok(side.at(-1)![0] < 4)
      for (let i = 1; i < side.length; i++) {
        assert.ok(side[i][0] <= side[i - 1][0])
        assert.ok(side[i][1] > side[i - 1][1])
      }
    }
})

test('quarter pipes and corners default to the tested Flow curve with no raised lip', () => {
  for (const kind of ['quarter', 'corner', 'outer'] as const) {
    const piece = create(kind, 0, 0, 0, { length: 3, width: 3, height: 63 })
    assert.equal(piece.rampProfile, 'flow')
    assert.equal(piece.coping, false)
    for (const samples of [22, 48]) {
      const points = profile(piece, samples)
      assert.deepEqual(points, profile({ ...piece, coping: true }, samples))
      const [start, height] = points[1]
      assert.ok(Math.abs(start - 25.25033) < 0.00001)
      assert.equal(height, 63)
      assert.deepEqual(points.at(-2), [119.5, 0])
      for (const [x, z] of points.slice(1, -samples - 2))
        assert.ok(Math.abs(Math.hypot(x - start, z - 61) - 2) < 1e-10)
      for (const [x, z] of points.slice(-samples - 2, -1))
        assert.ok(Math.abs(Math.hypot(x - 119.5, z - 100) - 100) < 1e-10)
    }
  }
})

test('Vert retains the original steep quarter ellipse with optional coping', () => {
  for (const kind of ['quarter', 'corner', 'outer'] as const) {
    const piece = create(kind, 0, 0, 0, { length: 3, width: 3, height: 63, rampProfile: 'vert' })
    assert.equal(piece.coping, false)
    for (const samples of [22, 48]) {
      const points = profile(piece, samples)
      assert.deepEqual(points, profile({ ...piece, coping: true }, samples))
      assert.deepEqual(points[1], [31.375, 63])
      assert.equal(points.length, samples + 3)
      const [x, z] = points[2]
      assert.ok((63 - z) / (x - 31.375) > 25, 'the face should be nearly vertical at the deck')
      for (const [x, z] of points.slice(1, -1)) {
        const r = Math.hypot((94.125 - x) / 62.75, (63 - z) / 63)
        assert.ok(Math.abs(r - 1) < 1e-10)
      }
    }
    inspect(piece)
  }
})

test('straight and curved coping stay printable at minimum and maximum rise', () => {
  assert.ok(copingSection.every(([x, z]) => x < 0 && z <= 0.2))
  for (const kind of ['quarter', 'corner', 'outer'] as const)
    for (const length of [2, 5, 10]) {
      const p = create(kind, 0, 0, 0, { length, width: isSquare(kind) ? length : 1 })
      for (const rampProfile of ['flow', 'vert'] as const)
        for (const height of [7, limit(p)]) inspect({ ...p, height, rampProfile, coping: true })
    }
})

test('both joining edges of each corner STL match the quarter pipe, with or without coping', () => {
  // Compare exposed transition and lip vertices to a micron. Ignore the
  // vertical side walls, which may have extra triangulation vertices.
  function edge(piece: Piece, axis: number) {
    const data = new DataView(generate(m, piece).buffer)
    const join = piece.kind === 'corner' ? dims(piece)[axis] : 0
    const points = new Set<string>()
    for (let i = 84; i < data.byteLength; i += 50) {
      if (Math.abs(data.getFloat32(i, true)) === 1 || Math.abs(data.getFloat32(i + 4, true)) === 1) continue
      for (let j = i + 12; j < i + 48; j += 12) {
        const x = data.getFloat32(j + (1 - axis) * 4, true),
          y = data.getFloat32(j + axis * 4, true),
          z = data.getFloat32(j + 8, true)
        if (Math.abs(y - join) < 0.0001 && z >= 9) points.add(x.toFixed(3) + ',' + z.toFixed(3))
      }
    }
    return points
  }
  for (const rampProfile of ['flow', 'vert'] as const)
    for (const coping of [true, false]) {
      const dims = { length: 3, width: 3, height: 63, coping, rampProfile }
      const straight = edge(create('quarter', 0, 0, 0, dims), 1)
      assert.ok(straight.size >= 51)
      for (const kind of ['outer', 'corner'] as const)
        for (const axis of [0, 1]) assert.deepEqual(edge(create(kind, 0, 0, 0, dims), axis), straight)
    }
})
