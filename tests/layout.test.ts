import test from 'node:test'
import assert from 'node:assert/strict'
import {
  create,
  parsePark,
  parkJSON,
  restorePark,
  hasCoping,
  presets,
  starter,
  bowl,
  fits,
  findSpace,
  span,
  kinds,
  everything,
  area51,
} from '../src/model'
import { printPlan, oversize } from '../src/print-plan'
import { stairRail } from '../src/handrail'
import { buildPlan, quantity } from '../src/build-plan'
test('all preset files round-trip and fit', () => {
  for (const [, preset] of presets) {
    const park = preset()
    assert.deepEqual(parsePark(JSON.parse(JSON.stringify(park))), park)
    for (const p of park.pieces) {
      assert.ok(fits(park, p))
      assert.equal(p.rampProfile, hasCoping(p.kind) ? 'flow' : undefined)
    }
  }
})
test('per-piece profiles survive saves, autosaves and older park imports', () => {
  const park = everything()
  park.pieces[0].rampProfile = 'vert'
  park.pieces[1].coping = true
  assert.deepEqual(parsePark(JSON.parse(parkJSON(park))), park)
  assert.deepEqual(restorePark({ ...park, editorRevision: 2 }), park)
  const old = { ...park, pieces: park.pieces.map(({ rampProfile, ...piece }) => piece) }
  for (const rampProfile of [undefined, 'classic', 'smooth', 'round-coping']) {
    const restored = restorePark({ ...old, rampProfile })
    for (const p of restored.pieces.filter((p) => hasCoping(p.kind)))
      assert.equal(p.rampProfile, rampProfile === 'smooth' ? 'flow' : 'vert')
    assert.equal(restored.pieces[1].coping, true)
  }
  assert.throws(() => parsePark({ ...old, rampProfile: 'unknown' }))
  assert.throws(() => parsePark({ ...park, pieces: [{ ...create('bank'), rampProfile: 'vert' }] }))
})

test('rejects overlaps, invalid numbers and unusable profiles', () => {
  const p = starter()
  assert.throws(() => parsePark({ ...p, pieces: [...p.pieces, create('corner')] }))
  for (const patch of [
    { steps: 0 },
    { width: -1 },
    { length: 100 },
    { turn: 4 },
    { x: NaN },
    { height: 54 },
    { rampProfile: 'bad' },
    { rampProfile: null },
    { id: null },
    { kind: 'unknown' },
  ]) {
    assert.throws(() => parsePark({ ...p, pieces: [{ ...p.pieces[0], ...patch }] }))
  }
  assert.throws(() => parsePark({ ...p, pieces: [create('corner', 0, 0, 0, { width: 5 })] }))
  assert.throws(() => parsePark({ ...p, pieces: [create('outer', 0, 0, 0, { width: 5 })] }))
  assert.equal(findSpace(bowl(0), create('rail')), undefined)
  assert.ok(findSpace(p, create('rail')))
})
test('full kits tile every cell exactly once per layer, including rotated pieces', () => {
  for (const [, preset] of presets)
    for (const bed of [120, 180, 220, 256, 420]) {
      const park = preset(),
        plan = printPlan(park, { floor: true, plates: true, bed })
      const layers = [new Uint8Array(park.rows * park.cols), new Uint8Array(park.rows * park.cols)]
      for (const part of plan) {
        if (part.plate || part.piece.kind === 'flat') assert.ok(!oversize(part, bed))
        assert.equal(part.count, part.locations.length)
        if (part.accessory) {
          assert.ok(
            part.locations.every((loc) =>
              plan.some(
                (p) =>
                  !p.accessory &&
                  p.piece.handrail &&
                  p.locations.some((other) => other.join() === loc.join()),
              ),
            ),
          )
          continue // A handrail shares the staircase tile.
        }
        for (const [x, y, angle] of part.locations) {
          const [a, b] = span({ ...part.piece, turn: angle / 90 })
          for (let i = x; i < x + a; i++)
            for (let j = y; j < y + b; j++) layers[Number(part.plate)][i + park.cols * j]++
        }
      }
      for (const layer of layers) assert.ok(layer.every((k) => k === 1))
    }
})
test('rotations deduplicate but a selected export has only one part', () => {
  const park = bowl(2)
  const opts = { floor: true, plates: false, bed: 220 }
  const plan = printPlan(park, opts)
  assert.deepEqual(
    plan.map((p) => p.count),
    [4, 4, 1],
  )
  const one = printPlan(park, { ...opts, selected: park.pieces[1].id })
  assert.equal(one.length, 1)
  assert.equal(one[0].count, 1)
})

test('Area 51 has a single continuous bowl around four outer corners', () => {
  const park = area51()
  assert.equal(park.sky, 'Area 51')
  assert.ok(presets.some(([name, make]) => name === 'Area 51' && make === area51))
  assert.equal(park.pieces.filter((p) => p.kind === 'outer').length, 4)
  const parts = printPlan(park, { bed: 216, plates: true, floor: true })
  assert.ok(parts.every((p) => !oversize(p, 216)))

  // Walk clockwise. Each exit must match the next entry from deck to toe,
  // including the final join back to the first quarter pipe.
  const rim = park.pieces.filter((p) => p.kind !== 'platform').map((p) => {
    assert.equal(p.coping, false)
    const { length: l, width: w } = p
    const point = (x: number, y: number) => {
      for (let i = 0; i < p.turn; i++) [x, y] = [(i % 2 ? l : w) - y, x]
      return [p.x + x, p.y + y]
    }
    const entry = p.kind === 'corner' ? [point(l, 0), point(l, w)] : [point(0, 0), point(l, 0)]
    const exit = p.kind === 'outer' ? [point(0, 0), point(0, w)] : [point(0, w), point(l, w)]
    return { entry, exit, height: p.height }
  })
  rim.forEach((part, i) => {
    const next = rim[(i + 1) % rim.length]
    assert.deepEqual(part.exit, next.entry)
    assert.equal(part.height, next.height)
  })
})

test('Pyramids resize as a square and cannot load with unequal banks', () => {
  const p = create('pyramid', 0, 0, 0, { length: 3, width: 3, height: 42 })
  const park = { ...everything(), pieces: [p] }
  assert.deepEqual(parsePark(park), park)
  for (const change of [{ width: 4 }, { length: 2, width: 2, height: 7 }, { height: 49 }])
    assert.throws(() => parsePark({ ...park, pieces: [{ ...p, ...change }] }))
})
test('One with everything places every model and fits a 220 mm printer', () => {
  const park = everything()
  assert.equal(park.name, 'One with everything')
  assert.equal(park.sky, 'Air Temple')
  assert.ok(presets.some(([name, make]) => name === park.name && make === everything))
  assert.deepEqual(new Set(park.pieces.map((p) => p.kind)), new Set(kinds))
  const parts = printPlan(park, { bed: 216, plates: true, floor: true })
  assert.ok(parts.every((p) => !oversize(p, 216)))
  assert.deepEqual(new Set(parts.filter((p) => !p.plate).map((p) => p.piece.kind)), new Set(kinds))
  const shape = { length: 3, width: 3, height: 63 }
  const corners = printPlan(
    {
      ...park,
      pieces: [
        create('corner', 0, 0, 0, shape),
        create('outer', 4, 0, 1, shape),
        create('outer', 8, 0, 2, shape),
      ],
    },
    { bed: 216, plates: false, floor: false },
  )
  assert.deepEqual(
    corners.map((p) => [p.name, p.count]),
    [
      ['corner-3x3-63mm-flow', 1],
      ['outer-3x3-63mm-flow', 2],
    ],
  )
})

test('stairs in the three street presets get a deep post on the landing and every tread', () => {
  for (const title of ['Warehouse 08', 'Pier Pressure', 'One with everything']) {
    const park = presets.find(([name]) => name === title)![1]()
    const stairs = park.pieces.find((p) => p.kind === 'stairs')!
    assert.equal(stairs.handrail, true)
    const { sockets } = stairRail(stairs)
    assert.deepEqual(
      sockets.map((s) => s.depth),
      [10.4, 10.4, 10.4, 10.4, 7],
    )
    assert.deepEqual(
      sockets.map((s) => s.insertion),
      [10, 10, 10, 10, 6.6],
    )
    const old = structuredClone(park)
    delete old.pieces.find((p) => p.kind === 'stairs')!.handrail
    assert.deepEqual(parsePark(old), old)
    const options = { bed: 326, depth: 316, floor: true, plates: true }
    const { needed, reused, spare } = buildPlan(park, options, old)
    assert.equal(quantity(needed), 2)
    assert.deepEqual(
      needed.map((p) => p.accessory),
      [undefined, 'handrail'],
    )
    assert.equal(quantity(spare), 1)
    assert.equal(quantity(reused), quantity(printPlan(old, options)) - 1)
  }
  assert.equal(create('stairs').handrail, undefined)
})
