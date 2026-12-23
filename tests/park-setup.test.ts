import assert from 'node:assert/strict'
import test from 'node:test'
import { blank, create, dims, parsePark, span, wreckingYard } from '../src/model'
import { sizes, starterLine, extent, outside, minimumColumns } from '../src/park-setup'
import { punji, studProfile, pavement } from '../src/hazards'
import { printPlan } from '../src/print-plan'

test('every board size fits either starter run with room to ride', () => {
  for (const [, cols, rows] of sizes) {
    assert.deepEqual(starterLine(cols, rows, 'empty'), [])
    for (const kind of ['rail', 'funbox'] as const) {
      const pieces = starterLine(cols, rows, kind)
      const [left, middle, right] = pieces
      assert.deepEqual(
        pieces.map((p) => p.kind),
        ['quarter', kind, 'quarter'],
      )
      assert.equal(left.turn, 0)
      assert.equal(right.turn, 2)
      assert.ok(middle.x - (left.x + span(left)[0]) >= 3)
      assert.ok(right.x - (middle.x + span(middle)[0]) >= 3)
      const project = { ...blank(), cols, rows, pieces }
      assert.deepEqual(parsePark(JSON.parse(JSON.stringify(project))), project)
    }
  }
})
test('custom grid boundaries and rotated pieces use the true footprint', () => {
  for (const kind of ['rail', 'funbox'] as const) {
    const cols = minimumColumns(kind)
    assert.equal(starterLine(cols - 1, 4, kind).length, 0)
    const pieces = starterLine(cols, 4, kind)
    assert.equal(parsePark({ ...blank(), cols, rows: 4, pieces }).pieces.length, 3)
  }
  const p = create('rail', 4, 7, 1, { length: 7, width: 2 })
  assert.deepEqual(extent([p]), { cols: 6, rows: 14 })
  assert.equal(outside(p, { cols: 6, rows: 14 }), false)
  assert.equal(outside(p, { cols: 6, rows: 13 }), true)
  assert.throws(() => parsePark({ ...blank(), cols: 6, rows: 13, pieces: [p] }))
  for (const cols of [3, 8.2, 33]) assert.throws(() => parsePark({ ...blank(), cols }))
})
test('Wrecking Yard preserves both hazards in a JSON round trip and in print kits', () => {
  const yard = wreckingYard()
  const park = parsePark(JSON.parse(JSON.stringify(yard)))
  assert.deepEqual(park, yard)
  const parts = printPlan(park, { floor: false, plates: false, bed: 220 })
  for (const kind of ['punji', 'pavement'] as const) {
    const part = parts.find((q) => q.piece.kind === kind)!
    assert.equal(part.count, 1)
    assert.throws(() => parsePark({ ...blank(), pieces: [{ ...part.piece, height: 35 }] }))
  }
})
test('toy studs have blunt ends and the cracked slabs share a continuous base', () => {
  for (const length of [2, 4, 10])
    for (const width of [1, 3, 10]) {
      const p = create('punji', 0, 0, 0, { length, width })
      const [l, w] = dims(p)
      for (const { x, y, height } of punji(p)) {
        const profile = studProfile(height)
        assert.ok(profile.at(-1)![0] >= 3.5)
        assert.ok(Math.min(x, l - x, y, w - y) >= profile[0][0])
      }
      const { vertices } = pavement({ ...p, kind: 'pavement' }, 1.8)
      for (let i = 0; i < vertices.length; i += 8) {
        assert.ok(vertices[i + 3][0] - vertices[i + 2][0] >= 3)
        assert.equal(vertices[i + 2][2], 0)
        assert.equal(vertices[i + 3][2], 0)
        assert.equal(vertices[i + 6][2], -1.8)
        assert.equal(vertices[i + 7][2], -1.8)
      }
    }
})
