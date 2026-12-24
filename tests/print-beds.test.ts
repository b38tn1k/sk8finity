import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync, strFromU8 } from 'fflate'
import { blank, create, starter, span } from '../src/model'
import { capacity, printPlan, oversize, assembly, stlName } from '../src/print-plan'
import { pack } from '../src/print-beds'
import { valid, defaults, preferences, printers, storageKey } from '../src/printers'
import { threeMF } from '../src/three-mf'
import { generate } from '../src/solid'
import Module from 'manifold-3d'

const options = { bed: 246, depth: 206, plates: true, floor: true }
test('Bambu H series keeps saved H2C print settings', () => {
  const saved = { ...defaults, printer: 'Bambu H2C (single nozzle)', width: 330, height: 320, margin: 5, threeMF: true }
  const original = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      value: { getItem: (key: string) => key === storageKey ? JSON.stringify(saved) : null },
    })
    assert.deepEqual(preferences(), { ...saved, printer: 'Bambu H series' })
    assert.deepEqual(printers['Bambu H series'], [330, 320])
    assert.ok(!Object.hasOwn(printers, saved.printer))
  } finally {
    if (original) Object.defineProperty(globalThis, 'localStorage', original)
    else Reflect.deleteProperty(globalThis, 'localStorage')
  }
})

test('margins and rectangular capacities preserve pitch', () => {
  assert.deepEqual(capacity(options), [5, 4])
  assert.deepEqual(capacity({ bed: 252 }), [6, 6])
  assert.equal(valid({ ...defaults, margin: 90 }), false)
  assert.equal(valid({ ...defaults, width: NaN }), false)
  const park = { ...blank(), cols: 12, rows: 8 }
  const plan = printPlan(park, { ...options, bed: 252, depth: 252 })
  assert.deepEqual(plan.filter((p) => p.plate).map(stlName), [
    'baseplate-6x6-qty2.stl',
    'baseplate-6x2-qty2.stl',
  ])
  assert.match(assembly(park, plan), /Baseplates/)
})
test('placed flats split without filling holes or changing selected exports', () => {
  const p = create('flat', 1, 2, 1, { length: 7, width: 3 })
  const park = { ...blank(), pieces: [p] }
  const opts = { ...options, floor: false, limit: 2, combineBase: false }
  const parts = printPlan(park, opts)
  assert.equal(parts.find((p) => p.plate)?.count, park.cols * park.rows)
  const seen = new Set()
  for (const part of parts.filter((p) => !p.plate)) {
    assert.ok(!oversize(part, opts.bed, opts.depth))
    for (const [x, y, r] of part.locations) {
      const [w, h] = span({ ...part.piece, turn: r / 90 })
      assert.ok(w <= 2 && h <= 2)
      for (let i = x; i < x + w; i++)
        for (let j = y; j < y + h; j++) {
          assert.ok(i >= 1 && i < 4 && j >= 2 && j < 9 && !seen.has(i + ',' + j))
          seen.add(i + ',' + j)
        }
    }
  }
  assert.equal(seen.size, 21)
  assert.equal(printPlan(park, { ...opts, combineFloor: false })[0].count, 21)
  const [selected] = printPlan(park, { ...opts, selected: p.id })
  assert.equal(selected.piece, p)
  assert.ok(oversize(selected, opts.bed, opts.depth))
})
test('bed packing rotates, preserves quantities and leaves separation', () => {
  const parts = printPlan(starter(), options)
  const beds = pack(parts, 246, 206)
  assert.ok(beds.flat().some((i) => i.rotate))
  parts.forEach((part, index) =>
    assert.equal(beds.flat().filter((i) => i.index === index).length, part.count),
  )
  for (const bed of beds)
    bed.forEach(({ x, y, w, h }, i) => {
      assert.ok(x >= 0 && y >= 0 && x + w <= 246 && y + h <= 206)
      for (const r of bed.slice(0, i))
        assert.ok(x + w + 3 <= r.x || y + h + 3 <= r.y || r.x + r.w + 3 <= x || r.y + r.h + 3 <= y)
    })
})
test('3MF contains one mesh and transformed instances with edge margins', async () => {
  const kernel = await Module()
  kernel.setup()
  const model = generate(kernel, create('flat', 0, 0, 0, { length: 1, width: 2 }))
  const item = { index: 0, x: 0, y: 0, w: 83.5, h: 41.5, rotate: true }
  const file = unzipSync(threeMF([item, { ...item, y: 45 }], [model], 2))
  const xml = strFromU8(file['3D/3dmodel.model'])
  assert.equal(xml.match(/<object /g)?.length, 1)
  assert.equal(xml.match(/<item /g)?.length, 2)
  assert.match(xml, /0 1 0 -1 0 0 0 0 1 85.5 47 0/)
  assert.equal(xml.match(/<triangle /g)?.length, new DataView(model.buffer).getUint32(80, true))
})

test('a loose handrail packs on its side with clearance for all five posts', () => {
  const stairs = create('stairs', 0, 0, 0, { width: 1, handrail: true })
  const parts = printPlan({ ...blank(), pieces: [stairs] }, { ...options, plates: false, floor: false })
  assert.ok(!oversize(parts[0], 180, 90))
  assert.ok(oversize(parts[1], 180, 90))
  const [bed] = pack(parts, 175, 145)
  assert.equal(bed.length, 2)
  const rail = bed.find((p) => p.index === 1)!
  assert.ok(rail.w > 137 && rail.w < 138 && rail.h > 99 && rail.h < 100)
  assert.equal(rail.y, 41.5 + 3)
})
