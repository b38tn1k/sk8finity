import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, parsePark, restorePark, rooftop, skies, starter } from '../src/model'
import { printPlan } from '../src/print-plan'

test('Warehouse is the default and only the old untouched autosave upgrades', () => {
  assert.equal(blank().sky, 'Warehouse')
  assert.equal(starter().sky, 'Warehouse')
  const old = rooftop()
  assert.equal(restorePark(old).sky, 'Warehouse')
  assert.deepEqual(restorePark({ ...old, editorRevision: 2 }), old)
  assert.deepEqual(parsePark(old), old)
  const custom = { ...old, name: 'Night session' }
  assert.deepEqual(restorePark(custom), custom)
  old.pieces[0].height = 70
  assert.deepEqual(restorePark(old), old)
})
test('all sky choices round-trip without affecting printed parts', () => {
  const park = starter()
  const plan = (sky: typeof park.sky) =>
    printPlan({ ...park, sky }, { bed: 220, plates: true, floor: true }).map(
      ({ name, count, locations }) => ({ name, count, locations }),
    )
  const expected = plan(park.sky)
  for (const sky of skies) {
    const project = { ...park, sky }
    assert.deepEqual(parsePark(JSON.parse(JSON.stringify(project))), project)
    assert.deepEqual(plan(sky), expected)
  }
  assert.throws(() => parsePark({ ...park, sky: 'Unknown' }))
})
