import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Vector3 } from 'three'
import { constrainView, nearPlane } from '../src/navigation'

const park = { cols: 16, rows: 10 }
test('the grid stays above the base and below the ramps at full-park zoom', () => {
  for (const z of [3200, 5200, 17000]) {
    const camera = new PerspectiveCamera(17, 1, nearPlane(z, 'top'), 68000)
    // Quantise to the 24-bit depth buffer at the centre of the frame.
    const depth = (h: number) =>
      Math.round((1 + new Vector3(0, 0, h - z).applyMatrix4(camera.projectionMatrix).z) * 0xffffff / 2)
    assert.ok(depth(0) < depth(-0.08))
    assert.ok(depth(-0.08) < depth(-0.2))
  }
  assert.equal(nearPlane(175, 'orbit'), 1)
  assert.equal(nearPlane(1000, 'fly'), 1)
})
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
