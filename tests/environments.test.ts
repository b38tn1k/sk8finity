import { Matrix3, PerspectiveCamera, Vector3 } from 'three'
import { horizon } from '../src/horizon'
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

test('the panorama horizon stays straight at every orbit heading, tilt and zoom', () => {
  const camera = new PerspectiveCamera(42, 2.4, 1, 12000)
  camera.up.set(0, 0, 1)
  const projection = horizon()
  for (const angle of [0, 1.13, 3.14, 5.9])
    for (const tilt of [0.041, 0.2, 0.56, 0.91, 1.4]) {
      let previous: number[] | undefined
      for (const distance of [50, 940, 3400]) {
        camera.position
          .set(Math.sin(angle) * Math.cos(tilt), -Math.cos(angle) * Math.cos(tilt), Math.sin(tilt))
          .multiplyScalar(distance)
        camera.lookAt(0, 0, 0)
        const rotation = projection.update(camera, false, true)
        const z = (x: number, y: number) =>
          new Vector3(x, y, -1).applyQuaternion(camera.quaternion).applyMatrix3(rotation).z
        const horizonY = -z(0, 0) / (z(0, 1) - z(0, 0))
        for (const x of [-1.6, -0.8, 0, 0.8, 1.6]) assert.ok(Math.abs(z(x, horizonY)) < 1e-8)
        if (previous) rotation.elements.forEach((v, i) => assert.ok(Math.abs(v - previous![i]) < 1e-8))
        previous = rotation.toArray()
      }
    }
  assert.deepEqual(projection.update(camera, true, true), new Matrix3())
})
