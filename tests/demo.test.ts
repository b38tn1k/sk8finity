import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Vector3 } from 'three'
import { exposure, ParkTour, shotSeconds } from '../src/demo'
import { blank, create, everything, PITCH, presets, span, starter, type Park } from '../src/model'

test('cuts happen at black, with a short, symmetric fade on each side', () => {
  assert.equal(exposure(0), 0)
  assert.equal(exposure(shotSeconds), 0)
  assert.equal(exposure(0.4), 1)
  assert.equal(exposure(shotSeconds - 0.4), 1)
  for (let i = 0; i <= 60; i++) {
    const offset = i / 1000
    assert.equal(Math.min(exposure(shotSeconds - offset), exposure(0.06 - offset)), 0)
  }
  for (const t of [0.08, 0.15, 0.24]) {
    assert.ok(exposure(t) > 0 && exposure(t) < exposure(t + 0.04))
    assert.ok(Math.abs(exposure(t) - exposure(shotSeconds - t)) < 1e-10)
  }
})

test('opening sweep frames the full grid after changing orientation', () => {
  for (const park of [
    starter(),
    everything(),
    { ...blank(), cols: 4, rows: 32 },
    { ...blank(), cols: 32, rows: 32 },
  ]) {
    const tour = new ParkTour(park)
    const c = tour.camera
    for (let i = 0; i < 24; i++) {
      tour.advance(shotSeconds / 25, [0.48, 1, 1.78, 3.2][i % 4])
      c.updateMatrixWorld()
      for (const x of [-1, 1])
        for (const y of [-1, 1])
          for (const z of [-9, Math.max(28, ...park.pieces.map((p) => p.height))]) {
            const v = new Vector3((x * park.cols * PITCH) / 2, (y * park.rows * PITCH) / 2, z).project(c)
            assert.ok(Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && Math.abs(v.z) < 1)
          }
    }
  }
})

test('the opening sequence follows the rail, a transition and the stairs even with repeated ramps', () => {
  const park = everything()
  const tour = new ParkTour(park)
  const c = tour.camera
  tour.advance(shotSeconds / 2, 2)
  for (const kind of ['rail', 'quarter', 'stairs']) {
    assert.equal(tour.advance(shotSeconds, 2), 1)
    const p = park.pieces.find((p) => p.kind === kind)!
    const [w, h] = span(p)
    const centre = new Vector3(
      (p.x + (w - park.cols) / 2) * PITCH,
      (p.y + (h - park.rows) / 2) * PITCH,
      p.height / 2,
    )
    c.updateMatrixWorld()
    centre.project(c)
    assert.ok(Math.abs(centre.x) < 0.3 && Math.abs(centre.y) < 0.5, kind)
  }
})

test('every preset and a crowded grid keep moving above the deck and outside obstacles over multiple laps', () => {
  const full: Park = { ...blank(), cols: 8, rows: 8, pieces: [] }
  for (let x = 0; x < 8; x += 2)
    for (let y = 0; y < 8; y += 2) {
      full.pieces.push(
        create('platform', x, y, 0, { length: 2, width: 2, height: x === 4 && y === 4 ? 21 : 168 }),
      )
    }
  for (const park of [full, ...presets.map(([, make]) => make())]) {
    const unchanged = structuredClone(park)
    const boxes = park.pieces.map((p) => {
      const [w, h] = span(p)
      const x = (p.x - park.cols / 2) * PITCH,
        y = (p.y - park.rows / 2) * PITCH
      return new Box3(new Vector3(x, y, 0), new Vector3(x + w * PITCH, y + h * PITCH, p.height))
    })
    for (const aspect of [0.55, 2]) {
      const tour = new ParkTour(park)
      const c = tour.camera
      for (let i = 0; i < Math.max(12, park.pieces.length * 3); i++) {
        const start = c.position.clone()
        for (let j = 0; j < 16; j++) {
          const opacity = tour.advance(shotSeconds / 16, aspect)
          assert.equal(opacity, j === 15 ? 0 : 1)
          assert.ok(c.position.z > 6 && c.quaternion.toArray().every(Number.isFinite))
          assert.ok(!boxes.some((b) => b.containsPoint(c.position)), park.name)
          if (j === 0) start.copy(c.position)
          if (j === 14) assert.ok(c.position.distanceTo(start) > 1, park.name)
        }
      }
    }
    assert.deepEqual(park, unchanged)
  }
})
