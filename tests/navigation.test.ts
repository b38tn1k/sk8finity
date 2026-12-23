import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { constrainView } from '../src/navigation'

const park = { cols: 16, rows: 10 }
test('a pan below the deck keeps the orbit direction and distance intact', () => {
  const target = new Vector3(3000, -2000, -150)
  const eye = new Vector3(2950, -2100, -148)
  const offset = eye.clone().sub(target)
  constrainView(eye, target, 'orbit', park)
  assert.ok(eye.z >= 6 && target.z >= 0)
  assert.deepEqual(eye.clone().sub(target), offset)
  assert.equal(target.x, 378)
  assert.equal(target.y, -252)
  const fixed = eye.clone()
  constrainView(eye, target, 'orbit', park)
  assert.deepEqual(eye, fixed)
})
test('fly-through remains above the ground even after a large wheel step', () => {
  const eye = new Vector3(-10000, 10000, -400)
  const target = new Vector3()
  constrainView(eye, target, 'fly', park)
  assert.deepEqual(eye.toArray(), [-756, 630, 6])
  assert.deepEqual(target.toArray(), [0, 0, 0])
  eye.z = 2500
  constrainView(eye, target, 'fly', park)
  assert.equal(eye.z, 2000)
})
test('normal orbit and overhead framing remain untouched', () => {
  for (const mode of ['top', 'orbit'] as const) {
    const eye = new Vector3(10, -80, 600)
    const target = new Vector3(10, -30, mode === 'top' ? 0 : 36)
    const expected = [eye.clone(), target.clone()]
    constrainView(eye, target, mode, park)
    assert.deepEqual([eye, target], expected)
  }
})
