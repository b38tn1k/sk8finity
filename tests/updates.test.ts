import test from 'node:test'
import assert from 'node:assert/strict'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import Module from 'manifold-3d'
import { blank, create, everything, mini, parkJSON, parsePark, type Piece } from '../src/model'
import { buildPlan, quantity, readPrevious } from '../src/build-plan'
import { makeKit } from '../src/kit'
import { assembly, printPlan, stlName } from '../src/print-plan'
import { defaults, fits, valid } from '../src/printers'
import { generate } from '../src/solid'

const api = await Module()
api.setup()
const options = { bed: 216, floor: false, plates: false }
const park = (...pieces: Piece[]) => ({ ...blank(), pieces })
const asZip = (data: Uint8Array) => new File([new Uint8Array(data)], 'park-kit.zip')

test('seam optimisation pushes floor joins away from runouts without adding panels', () => {
  for (const turn of [0, 1, 2, 3]) {
    const yAxis = turn % 2
    const ramp = create('quarter', turn === 2 ? 7 : 0, turn === 3 ? 7 : 0, turn)
    const layout = { ...park(ramp), cols: yAxis ? 4 : 11, rows: yAxis ? 11 : 4 }
    const plan = (optimizeSeams: boolean) =>
      printPlan(layout, { ...options, floor: true, optimizeSeams }).filter((p) => p.piece.kind === 'flat')
    const old = plan(false)
    const next = plan(true)
    assert.equal(quantity(next), quantity(old))
    assert.equal(next.length, 2)
    const long = next.find((p) => p.piece.length === 5)!
    assert.equal(long.locations[0][yAxis], turn >= 2 ? 2 : 4)
    if (turn >= 2) assert.equal(old.find((p) => p.piece.length === 5)!.locations[0][yAxis], 0)
  }
})

test('upgrading One with everything on an H series swaps a single floor tile for the Pyramid', () => {
  const next = everything()
  const before = { ...next, pieces: next.pieces.filter((p) => p.kind !== 'pyramid') }
  const opts = { bed: 326, depth: 316, plates: true, floor: true, optimizeSeams: true }
  const plan = buildPlan(next, opts, buildPlan(before, opts).manifest)
  assert.deepEqual(plan.needed.map(stlName), ['pyramid-4x4-35mm-qty1.stl'])
  assert.deepEqual(plan.spare, [{ name: 'flat-4x4', count: 1 }])
  assert.ok(plan.reused.some((part) => part.piece.kind === 'funbox'))
})

test('stock matches physical shapes across moves, turns and colours and ignores unrelated settings', () => {
  const first = create('rail')
  const previous = buildPlan(park(first, create('bank', 4)), options).manifest
  const current = park(create('rail', 1, 0, 1, { color: 5 }), create('rail', 4), create('rail', 4, 3))
  const plan = buildPlan(current, { ...options, threeMF: true, bed: 240 }, previous)
  assert.deepEqual(plan.reused[0].locations, [[1, 0, 90]])
  assert.deepEqual(plan.needed.map(stlName), ['rail-4x2-35mm-qty2.stl'])
  assert.deepEqual(plan.needed[0].locations, [
    [4, 0, 0],
    [4, 3, 0],
  ])
  assert.deepEqual(plan.spare, [{ name: 'bank-4x4-63mm', count: 1 }])
  assert.equal(quantity(plan.manifest.parts), 3)
  assert.equal(quantity(previous.parts), 2)
  assert.equal(buildPlan(current, options, plan.manifest).needed.length, 0)
  assert.equal(buildPlan(current, { ...options, selected: current.pieces[0].id }, previous).needed.length, 1)
})

test('changing fit, coping, stairs or height reprints just the affected pieces', () => {
  const opts = { ...options, plates: true }
  const original = park(create('quarter'), create('stairs', 4))
  const previous = buildPlan(original, opts).manifest
  for (const tweak of [{ coping: true }, { height: 77 }]) {
    const next = buildPlan(park(create('quarter', 0, 0, 0, tweak), create('stairs', 4)), opts, previous)
    assert.equal(next.needed.length, 1)
    assert.equal(next.needed[0].piece.kind, 'quarter')
  }
  const next = buildPlan(park(create('quarter'), create('stairs', 4, 0, 0, { steps: 6 })), opts, previous)
  assert.equal(next.needed.length, 1)
  assert.equal(next.needed[0].piece.kind, 'stairs')
  const loose = buildPlan(original, { ...opts, clearance: fits.Loose }, previous)
  assert.ok(loose.reused.length && loose.reused.every((p) => p.plate))
  assert.ok(loose.needed.length === 2 && loose.needed.every((p) => p.name.endsWith('-fit0.40')))
  assert.equal(valid({ ...defaults, clearance: 0.8 }), false)
  assert.equal(valid({ ...defaults, clearance: NaN }), false)
})

test('portrait bed panels can be reused on a landscape bed with the correct footprint', () => {
  const p = { ...park(), cols: 5, rows: 4 }
  const previous = buildPlan(p, { ...options, bed: 170, depth: 220, floor: true, plates: true }).manifest
  const next = buildPlan(p, { ...options, bed: 220, depth: 170, floor: true, plates: true }, previous)
  assert.equal(next.needed.length, 0)
  assert.equal(next.reused.length, 2)
  for (const part of next.reused) {
    assert.equal(part.piece.length, 4)
    assert.equal(part.piece.width, 5)
    assert.equal(part.locations[0][2] % 180, 90)
  }
})

test('kit → update → layout reuses actual quantities and packs only the difference', async () => {
  const pair = mini()
  const one = { ...pair, pieces: pair.pieces.slice(0, 1) }
  const first = makeKit(api, { park: one, options })
  const previous = await readPrevious(asZip(first.data))
  const update = makeKit(api, { park: pair, options: { ...options, threeMF: true }, previous })
  const files = unzipSync(update.data)
  assert.deepEqual(
    Object.keys(files).filter((n) => n.endsWith('.stl')),
    ['quarter-4x4-84mm-flow-qty1.stl'],
  )
  assert.match(strFromU8(files['print-list.csv']), /\n1,.*-qty1.stl,1,8 0 180$/)
  assert.match(strFromU8(files['reuse-list.csv']), /\n2,quarter-4x4-84mm-flow,1,0 0 0$/)
  assert.match(strFromU8(files['assembly.svg']), /#d4d4db/)
  const model = unzipSync(files['beds/bed-001.3mf'])
  assert.equal(strFromU8(model['3D/3dmodel.model']).match(/<item /g)?.length, 1)
  assert.equal(Object.keys(files).filter((n) => n.endsWith('.3mf')).length, 1)
  const again = await readPrevious(asZip(update.data))
  assert.deepEqual(again, await readPrevious(new File([strFromU8(files['manifest.json'])], 'manifest.json')))
  const layout = makeKit(api, { park: pair, options: { ...options, threeMF: true }, previous: again })
  assert.match(layout.name, /-layout.zip$/)
  const map = unzipSync(layout.data)
  assert.equal(Object.keys(map).filter((n) => /\.(stl|3mf)$/.test(n)).length, 0)
  assert.equal(JSON.parse(strFromU8(map['manifest.json'])).parts[0].count, 2)
  assert.match(strFromU8(map['README.txt']), /No new parts/)
  assert.deepEqual(parsePark(JSON.parse(strFromU8(map['park.sk8.json']))), pair)
  const saved = await readPrevious(new File([map['park.sk8.json']], 'park.sk8.json'))
  assert.equal(quantity(buildPlan(pair, options, saved).needed), 0)
})

test('fit test and individual exports use the same tile and socket as the full kit', () => {
  const tile = create('flat', 0, 0, 0, { length: 1, width: 1 })
  const job = { park: park(tile), options: { ...options, clearance: fits.Snug } }
  const sample = unzipSync(makeKit(api, { ...job, test: true }).data)
  const kit = unzipSync(makeKit(api, job).data)
  const stl = makeKit(api, { ...job, options: { ...job.options, selected: tile.id } })
  assert.deepEqual(sample['sk8finity-fit-0.15mm-tile.stl'], kit['flat-1x1-fit0.15-qty1.stl'])
  assert.deepEqual(stl.data, sample['sk8finity-fit-0.15mm-tile.stl'])
  assert.deepEqual(sample['baseplate-1x1.stl'], generate(api, tile, true))
  assert.equal(Object.keys(sample).filter((n) => n.endsWith('.stl')).length, 2)
})

test('fit tests pack one mini handrail with the grid pair when a new stair rail is needed', () => {
  const stairs = create('stairs', 0, 0, 0, { handrail: true })
  const layout = park(stairs, create('stairs', 4, 0, 0, { handrail: true }))
  const job = {
    park: layout,
    test: true,
    options: { ...options, bed: 176, margin: 2, clearance: fits.Loose },
  }
  const result = makeKit(api, job)
  assert.ok(!('manifest' in result))
  const files = unzipSync(result.data)
  const mini = create('stairs', 0, 0, 0, { length: 2, width: 1, steps: 2, height: 28, handrail: true })
  assert.deepEqual(files['rail-fit-stairs.stl'], generate(api, mini, false, fits.Loose))
  assert.deepEqual(files['rail-fit-handrail.stl'], generate(api, mini, false, fits.Loose, 'handrail'))
  const xml = strFromU8(unzipSync(files['fit-test.3mf'])['3D/3dmodel.model'])
  assert.equal(xml.match(/<item /g)?.length, 4)
  for (const name of ['sk8finity-fit-0.40mm-tile', 'baseplate-1x1', 'rail-fit-stairs', 'rail-fit-handrail']) {
    assert.ok(files[name + '.stl'])
    assert.ok(xml.includes('name="' + name + '"'))
  }
  const tiny = unzipSync(makeKit(api, { ...job, options: { ...options, bed: 60 } }).data)
  assert.ok(!tiny['fit-test.3mf'])
  assert.equal(Object.keys(tiny).filter((n) => n.endsWith('.stl')).length, 4)
})

test('rail fit follows the selected part and excludes reused handrails and standalone grind rails', () => {
  const stairs = create('stairs', 0, 0, 0, { handrail: true })
  const grind = create('rail', 4)
  const layout = park(stairs, grind)
  const sample = (selected?: string, previous?: typeof layout) =>
    unzipSync(makeKit(api, { park: layout, test: true, options: { ...options, selected }, previous }).data)
  assert.ok(sample(stairs.id)['rail-fit-handrail.stl'])
  assert.ok(!sample(grind.id)['rail-fit-handrail.stl'])
  assert.ok(!sample(undefined, park(stairs))['rail-fit-handrail.stl'])
  assert.ok(sample(undefined, park({ ...stairs, handrail: false }))['rail-fit-handrail.stl'])
})

test('both generations of older print lists and plain park JSON can be compared locally', async () => {
  const steep = mini()
  for (const piece of steep.pieces) piece.rampProfile = 'vert'
  for (const csv of [
    'map_id,file,quantity,grid_positions_x_y_rotation_degrees_from_bottom_left\n1,quarter-4x4-84mm-coping-qty2.stl,2,0 0 0 | 8 0 180',
    'file,quantity,grid_positions_x_y_rotation_degrees_from_bottom_left\nquarter-4x4-84mm-coping.stl,2,0 0 0 | 8 0 180',
    'file,quantity,grid_positions_x_y_rotation_degrees_from_bottom_left\nquarter-4x4-84mm-smooth.stl,2,0 0 0 | 8 0 180',
  ]) {
    const baseline = await readPrevious(asZip(zipSync({ 'print-list.csv': strToU8(csv) })))
    const plan = buildPlan(steep, options, baseline)
    assert.equal(quantity(plan.reused), 0)
    assert.equal(quantity(plan.spare), 2)
    assert.equal(quantity(plan.needed), 2)
    assert.equal(quantity(buildPlan(mini(), options, baseline).reused), csv.includes('smooth') ? 2 : 0)
  }
  const csv = 'file,quantity,grid_positions_x_y_rotation_degrees_from_bottom_left\nquarter-4x4-84mm.stl,2,0 0 0 | 8 0 180'
  const plain = await readPrevious(asZip(zipSync({ 'print-list.csv': strToU8(csv) })))
  assert.equal(quantity(buildPlan(steep, options, plain).reused), 2)
  assert.equal(quantity(buildPlan(mini(), options, plain).reused), 0)
  const previous = await readPrevious(new File([parkJSON(mini())], 'mini.sk8.json'))
  assert.equal(quantity(buildPlan(mini(), { ...options, clearance: fits.Loose }, previous).reused), 2)
  for (const bad of [
    '{}',
    'not json',
    JSON.stringify({
      format: 'sk8finity-kit',
      version: 1,
      name: 'bad',
      parts: [{ name: 'flat-1x1', count: -1 }],
    }),
  ])
    await assert.rejects(readPrevious(new File([bad], 'manifest.json')), /Choose a sk8finity/)
  await assert.rejects(readPrevious(asZip(zipSync({ 'random.stl': strToU8('junk') }))), /Choose a sk8finity/)
})

test('park comparisons reuse original bare rims and distinguish both later ramp profiles', async () => {
  const layout = mini()
  for (const piece of layout.pieces) piece.rampProfile = 'vert'
  layout.pieces[0].coping = true
  const old = { ...layout, pieces: layout.pieces.map(({ rampProfile, ...piece }) => piece) }
  for (const [json, needed] of [
    [JSON.stringify(old), 1],
    [JSON.stringify({ ...old, rampProfile: 'smooth' }), 2],
    [JSON.stringify({ ...old, rampProfile: 'classic' }), 0],
    [parkJSON(layout), 0],
  ] as const) {
    const previous = await readPrevious(new File([json], 'ramp.sk8.json'))
    const plan = buildPlan(layout, options, previous)
    assert.equal(quantity(plan.needed), needed)
    assert.equal(quantity(plan.reused), 2 - needed)
    if (needed === 1) assert.equal(plan.needed[0].name, 'quarter-4x4-84mm-vert-coping-0.2mm')
  }
})

test('Flow and Vert get distinct models, and switching one ramp reprints only that copy', async () => {
  const layout = mini()
  const previous = buildPlan(layout, options).manifest
  layout.pieces[1].rampProfile = 'vert'
  const job = makeKit(api, { park: layout, options: { ...options, bed: 350, threeMF: true } })
  const files = unzipSync(job.data)
  assert.deepEqual(parsePark(JSON.parse(strFromU8(files['park.sk8.json']))), layout)
  const bed = strFromU8(unzipSync(files['beds/bed-001.3mf'])['3D/3dmodel.model'])
  for (const piece of layout.pieces) {
    const name = 'quarter-4x4-84mm-' + piece.rampProfile
    assert.ok(bed.includes(name))
    const single = makeKit(api, { park: layout, options: { ...options, selected: piece.id } })
    assert.equal(single.name, name + '.stl')
    assert.deepEqual(files[name + '-qty1.stl'], single.data)
  }
  assert.notDeepEqual(files['quarter-4x4-84mm-flow-qty1.stl'], files['quarter-4x4-84mm-vert-qty1.stl'])
  const plan = buildPlan(layout, options, previous)
  assert.deepEqual(plan.needed.map(stlName), ['quarter-4x4-84mm-vert-qty1.stl'])
  assert.deepEqual(plan.reused.map(stlName), ['quarter-4x4-84mm-flow-qty1.stl'])
  assert.equal(quantity(buildPlan(layout, options, await readPrevious(asZip(job.data))).needed), 0)
})

test('older kits with both orientations of a panel count all copies', async () => {
  const csv = [
    'file,quantity,grid_positions_x_y_rotation_degrees_from_bottom_left',
    'baseplate-3x4.stl,1,0 0 0',
    'baseplate-4x3.stl,1,3 0 90',
  ].join('\n')
  const previous = await readPrevious(asZip(zipSync({ 'print-list.csv': strToU8(csv) })))
  const next = buildPlan(
    { ...park(), cols: 6, rows: 4 },
    { ...options, bed: 126, depth: 168, plates: true },
    previous,
  )
  assert.equal(quantity(next.reused), 2)
  assert.equal(quantity(next.needed), 0)
  assert.equal(quantity(next.spare), 0)
})

test('selected stairs export a flat push-in handrail and socketed stairs together', async () => {
  const stairs = create('stairs', 0, 0, 0, { handrail: true })
  const layout = park(stairs)
  const job = { park: layout, options: { ...options, selected: stairs.id, threeMF: true } }
  const pair = makeKit(api, job)
  assert.match(pair.name, /with-handrail\.zip$/)
  assert.ok(!('manifest' in pair))
  const files = unzipSync(pair.data)
  assert.equal(Object.keys(files).filter((n) => n.endsWith('.stl')).length, 2)
  assert.deepEqual(files['stairs-4x4-56mm-4steps-5sockets-qty1.stl'], generate(api, stairs))
  assert.deepEqual(
    files['handrail-4u-56mm-4steps-5posts-qty1.stl'],
    generate(api, stairs, false, undefined, 'handrail'),
  )
  assert.match(strFromU8(files['README.txt']), /handrail flat/)
  const plain = { ...stairs, handrail: false }
  const single = makeKit(api, { ...job, park: park(plain) })
  assert.equal(single.name, 'stairs-4x4-56mm-4steps.stl')
  assert.deepEqual(single.data, generate(api, plain))
  assert.deepEqual(await readPrevious(new File([JSON.stringify(layout)], 'park.json')), layout)
  for (const invalid of [{ ...stairs, handrail: 'true' }, create('bank', 0, 0, 0, { handrail: true })])
    await assert.rejects(
      readPrevious(new File([JSON.stringify({ ...layout, pieces: [invalid] })], 'bad.json')),
    )
})

test('rail quantities, bed placement and paired map IDs survive incremental exports', async () => {
  const a = create('stairs', 0, 0, 0, { handrail: true })
  const b = create('stairs', 4, 0, 1, { handrail: true, width: 2 })
  const plain = create('stairs', 6)
  const full = park(a, b, plain)
  const kit = makeKit(api, { park: full, options: { ...options, threeMF: true } })
  const files = unzipSync(kit.data)
  assert.ok(files['stairs-4x4-56mm-4steps-qty1.stl'])
  assert.ok(files['stairs-4x4-56mm-4steps-5sockets-qty1.stl'])
  assert.ok(files['stairs-4x2-56mm-4steps-5sockets-qty1.stl'])
  assert.ok(files['handrail-4u-56mm-4steps-5posts-qty2.stl'])
  assert.match(strFromU8(files['print-list.csv']), /handrail-.*?,2,0 0 0 \| 4 0 90/)
  const map = strFromU8(files['assembly.svg'])
  assert.match(map, />1\+2</)
  assert.match(map, />3\+2</)
  assert.equal(map.match(/<text x=/g)?.length, 3)
  const beds = Object.keys(files).filter((name) => name.endsWith('.3mf'))
  const models = beds.map((name) => strFromU8(unzipSync(files[name])['3D/3dmodel.model']))
  assert.equal(models.join('').match(/<item /g)?.length, 5)
  const previous = await readPrevious(asZip(kit.data))
  assert.equal(buildPlan(full, options, previous).needed.length, 0)
  const next = buildPlan(full, { ...options, clearance: fits.Loose }, previous)
  assert.deepEqual(
    next.reused.map((p) => [p.accessory, p.count]),
    [['handrail', 2]],
  )
  const updatedMap = assembly(full, [...next.needed, ...next.reused], next.needed.length)
  assert.equal(updatedMap.match(/fill="#d4d4db"/g)?.length, 2)
  assert.match(updatedMap, />1\+4</)
  assert.match(updatedMap, />2\+4</)
  const upgrade = buildPlan(park(a), options, park({ ...a, handrail: false }))
  assert.equal(upgrade.needed.length, 2)
  assert.equal(upgrade.reused.length, 0)
  const extra = buildPlan(park(a, b), options, park(a))
  assert.equal(extra.needed.find((p) => p.accessory)?.count, 1)
})

test('original two-post kits cannot supply the new stair sockets or rail', async () => {
  const stairs = create('stairs', 0, 0, 0, { handrail: true })
  const manifest = {
    format: 'sk8finity-kit',
    version: 1,
    name: 'Two posts',
    parts: ['stairs-4x4-56mm-4steps-sockets', 'handrail-4u-56mm-4steps'].map((name) => ({ name, count: 1 })),
  }
  const previous = await readPrevious(new File([JSON.stringify(manifest)], 'manifest.json'))
  const update = buildPlan(park(stairs), options, previous)
  assert.equal(quantity(update.reused), 0)
  assert.equal(quantity(update.needed), 2)
  assert.equal(quantity(update.spare), 2)
})
