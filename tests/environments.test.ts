import { Group, Mesh, PerspectiveCamera, PlaneGeometry, Raycaster, Scene, Texture, Vector3 } from 'three'
import { readFileSync } from 'node:fs'
import { floorZ, groundRows, skyDome, terrainScale } from '../src/horizon'
import { chamberScale } from '../src/hangar'
import { posterAt, posterLayout } from '../src/warehouse'
import covers from '../src/assets/warehouse-covers.json'
import { record } from '../src/radio'
import test from 'node:test'
import assert from 'node:assert/strict'
import { blank, everything, hasCoping, parsePark, presets, restorePark, skies, starter } from '../src/model'
import { printPlan } from '../src/print-plan'

test('Warehouse is the default and only the old untouched autosave upgrades', () => {
  assert.equal(blank().sky, 'Warehouse')
  assert.equal(starter().sky, 'Warehouse')
  const old = { ...starter(), name: 'Rooftop Run', sky: 'Sunset' }
  const demo = restorePark(old)
  assert.equal(demo.sky, 'Warehouse')
  assert.equal(demo.name, 'Warehouse 08')
  const imported = { ...old, sky: 'Boardwalk' }
  assert.deepEqual(restorePark({ ...old, editorRevision: 2 }), imported)
  assert.deepEqual(parsePark(old), imported)
  const custom = { ...old, name: 'Night session' }
  assert.deepEqual(restorePark(custom), { ...custom, sky: 'Boardwalk' })
  old.pieces[0].height = 70
  assert.deepEqual(restorePark(old), { ...old, sky: 'Boardwalk' })
})

test('Warehouse hangs each FM cover once, clear of the doors and window beams', () => {
  assert.deepEqual(new Set(covers), new Set(record.map((s) => s.cover)))
  assert.equal(covers.length, new Set(covers).size)
  const sheet = readFileSync(new URL('../src/assets/warehouse-covers.webp', import.meta.url))
  assert.equal(sheet.toString('ascii', 8, 16), 'WEBPVP8 ')
  assert.equal(sheet.readUInt16LE(26) & 0x3fff, 4 * 256)
  assert.equal(sheet.readUInt16LE(28) & 0x3fff, Math.ceil(covers.length / 4) * 256)
  for (const [cols, rows] of [
    [16, 10],
    [4, 32],
    [32, 4],
    [4, 4],
  ]) {
    const scale = Math.max(0.68, cols / 16, rows / 12)
    const x = cols * 21 + 172 * scale,
      y = rows * 21 + 143 * scale,
      h = 389 * scale
    const layout = posterLayout(x, y, h)
    assert.equal(layout.length, covers.length)
    assert.equal(new Set(layout.map((p) => p.format)).size, 4)
    assert.ok(new Set(layout.map((p) => p.height)).size > 2)
    const rightEdges = new Map<number, number>()
    for (const { wall, centerX, centerZ, width, height, tilt } of layout) {
      const pitch = 0.4 * (wall % 2 ? y : x)
      const bay = Math.round(centerX / pitch)
      if (wall % 2 === 0) assert.equal(Math.abs(bay), 1)
      const dx = (width * Math.cos(tilt) + height * Math.abs(Math.sin(tilt))) / 2
      const dz = (height * Math.cos(tilt) + width * Math.abs(Math.sin(tilt))) / 2
      assert.ok(centerX - dx > (rightEdges.get(wall) ?? -Infinity))
      rightEdges.set(wall, centerX + dx)
      assert.ok(Math.abs(centerX - bay * pitch) + dx < pitch / 2 - 6.5 * scale)
      assert.ok(centerZ > dz && centerZ + dz < 0.32 * h - 3 * scale)
    }
  }
})

test('only the visible part of a Warehouse poster can be picked', () => {
  const scene = new Scene()
  const wall = new Group()
  const ramp = new Group()
  const poster = new Mesh(new PlaneGeometry(2, 2))
  const album = { artist: 'Royal Chant', album: 'Minor Crush' }
  poster.userData.album = album
  wall.add(poster)
  ramp.add(new Mesh(new PlaneGeometry(1, 1)))
  ramp.position.z = 1
  scene.add(wall, ramp)
  scene.updateMatrixWorld()
  const pick = (x: number) =>
    posterAt(new Raycaster(new Vector3(x, 0, 2), new Vector3(0, 0, -1)), [poster], scene)
  assert.equal(pick(0), undefined)
  assert.equal(pick(0.7), album)
  assert.equal(pick(0.99), undefined)
  assert.equal(pick(2), undefined)
  ramp.visible = false
  assert.equal(pick(0), album)
  wall.visible = false
  assert.equal(pick(0), undefined)
})

test('retired cityscapes migrate without changing the park or its parts', () => {
  const park = everything()
  for (const [old, sky] of Object.entries({
    Sunset: 'Boardwalk',
    Midnight: 'Warehouse',
    Daybreak: 'Schoolyard',
  })) {
    assert.ok(!skies.some((name: string) => name === old))
    const saved = { ...park, sky: old }
    assert.deepEqual(parsePark(saved), { ...park, sky })
    assert.deepEqual(restorePark(saved), { ...park, sky })
  }
  assert.ok(skies.includes('Sloppy Puppy Slugs'))
  for (const [name, layout] of presets) {
    assert.notEqual(name, 'Rooftop Run')
    assert.ok(skies.includes(layout().sky))
  }
})
test('Sloppy Puppy Slugs ships as a 4:1 panorama with the expected horizon scale', () => {
  const image = readFileSync(new URL('../src/assets/sloppy-puppy-slugs.webp', import.meta.url))
  assert.equal(image.toString('ascii', 8, 16), 'WEBPVP8 ')
  assert.equal(image.readUInt16LE(26) & 0x3fff, 4096)
  assert.equal(image.readUInt16LE(28) & 0x3fff, 1024)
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

test('old Roswell files retain their pieces and get the right replacement scene', () => {
  assert.equal(
    skies.some((name: string) => name === 'Roswell'),
    false,
  )
  assert.ok(skies.includes('Area 51'))
  const preset = everything()
  for (const p of preset.pieces) p.coping = hasCoping(p.kind)
  preset.pieces = preset.pieces.filter((p) => p.kind !== 'pyramid')
  const old = { ...preset, sky: 'Roswell' }
  assert.deepEqual(parsePark(old), preset)
  assert.deepEqual(restorePark({ ...old, editorRevision: 2 }), preset)
  const edited = structuredClone(old)
  edited.pieces[0].color = 3
  assert.deepEqual(parsePark(edited), { ...edited, sky: 'Area 51' })
  assert.deepEqual(restorePark({ ...old, name: 'My lab' }), { ...preset, name: 'My lab', sky: 'Area 51' })
  assert.equal(parsePark({ ...old, sky: 'Area 51' }).sky, 'Area 51')
  assert.throws(() => parsePark({ ...old, pieces: [...old.pieces, old.pieces[0]] }))
})

test('the sky stays on the park axes as the eye orbits, zooms and flies', () => {
  const camera = new PerspectiveCamera(55, 2.4, 1, 12000)
  camera.up.set(0, 0, 1)
  const dome = skyDome(new Texture())
  const target = new Vector3(-75, 120, 36)
  const landmark = new Vector3(0.4, 0.8, 0.2).normalize()
  for (const angle of [0, 1.13, 3.14, 5.9])
    for (const tilt of [-0.75, 0.041, 0.2, 0.56, 0.91, 1.4])
      for (const distance of [50, 940, 3400]) {
        camera.position
          .set(Math.sin(angle) * Math.cos(tilt), -Math.cos(angle) * Math.cos(tilt), Math.sin(tilt))
          .multiplyScalar(distance)
          .add(target)
        camera.lookAt(target)
        dome.update(camera)
        assert.deepEqual(dome.scene.position, camera.position)
        const ray = dome.scene.localToWorld(landmark.clone()).sub(camera.position)
        assert.ok(ray.distanceTo(landmark) < 1e-9)
      }
})

test('ground transitions start below the lowest scenery on each panorama', () => {
  // Includes the last foam line, fence, cacti, clouds, riverbank and dream landmarks.
  const bottom = {
    Boardwalk: 740,
    Schoolyard: 684,
    'Red Rock': 696,
    'Air Temple': 746,
    'Extinction Event': 808,
    'Sloppy Puppy Slugs': 770,
  }
  for (const key of Object.keys(groundRows) as (keyof typeof groundRows)[]) {
    const [start, end] = groundRows[key]
    assert.ok(start > bottom[key] && start < end && end <= 1024, key)
  }
})

test('the orbit eye stays inside the lab at wide zoom and steep angles', () => {
  assert.equal(chamberScale(200, 275, 80), 1)
  for (const distance of [500, 910, 3400, 12000]) {
    for (const pitch of [0.04, 0.33, 0.78, 1.56]) {
      const horizontal = distance * Math.cos(pitch)
      const up = distance * Math.sin(pitch)
      const scale = chamberScale(horizontal, 0, up)
      assert.ok(horizontal < (1260 - 273 - 247) * scale, 'clear of the landing pads')
      assert.ok(up + 212 < 1120 * scale, 'below the ceiling')
      assert.ok(Math.abs(scale - chamberScale(0, -horizontal, up)) < 1e-8)
    }
  }
})

test('the Boardwalk shoreline stays beyond all four deck corners at low and high angles', () => {
  const start = groundRows.Boardwalk[0]
  for (const [w, d] of [
    [180, 174],
    [558, 405],
    [768, 762],
  ]) {
    for (const eye of [
      new Vector3(50, -90, 6),
      new Vector3(0, -3400, 145),
      new Vector3(-1800, 895, 360),
      new Vector3(245, -750, 1320),
    ]) {
      const scale = terrainScale(eye, Math.hypot(w, d), start)
      for (const x of [-w, w])
        for (const y of [-d, d]) {
          const depression = Math.atan2((eye.z - floorZ) * scale, Math.hypot(x - eye.x, y - eye.y))
          assert.ok(558 + 1024 * 0.64 * depression >= start - 1e-6)
        }
    }
  }
})
