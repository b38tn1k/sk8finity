import { zipSync, strToU8 } from 'fflate'
import type { ManifoldToplevel } from 'manifold-3d'
import { generate } from './solid'
import { pack } from './print-beds'
import { threeMF } from './three-mf'
import { assembly, stlName, filename, type Part, type PlanOptions } from './print-plan'
import { buildPlan, quantity, type Previous } from './build-plan'
import { create, parkJSON, type Park, type Piece } from './model'
import { fits } from './printers'

export type PrintJob = { park: Park; options: PlanOptions; previous?: Previous; test?: boolean }

const handrailNotes = [
  'Print the stairs feet down and the handrail flat on its side as supplied. Use 100% scale and no supports.',
  'Remove any brim. Align one tab on the landing and one on each tread. Press evenly along the rail until the shoulders seat.',
  'Tabs seat up to 10 mm deep. Allowance is 0.2 mm per side with extra lengthwise room on inner posts. If tight, lightly file the tabs.',
].join('\n')

function fitKit(api: ManifoldToplevel, options: PlanOptions, withHandrail: boolean) {
  const { clearance = fits.Standard, bed, depth = bed, margin = 0 } = options
  const tile = create('flat', 0, 0, 0, { length: 1, width: 1 })
  const name = 'sk8finity-fit-' + clearance.toFixed(2) + 'mm'
  const samples: Part[] = []
  function add(name: string, piece: Piece, plate = false, accessory?: 'handrail') {
    samples.push({ name, piece, plate, accessory, count: 1, locations: [] })
  }
  add(name + '-tile', tile)
  add('baseplate-1x1', tile, true)
  if (withHandrail) {
    // Two treads exercise both socket depths and the extra clearance on an inner post.
    const mini = create('stairs', 0, 0, 0, { length: 2, width: 1, height: 28, steps: 2, handrail: true })
    add('rail-fit-stairs', mini)
    add('rail-fit-handrail', mini, false, 'handrail')
  }
  const files: Record<string, Uint8Array> = {}
  const models = samples.map((p) => generate(api, p.piece, p.plate, clearance, p.accessory))
  samples.forEach((p, i) => (files[p.name + '.stl'] = models[i]))
  const [plate] = pack(samples, bed, depth)
  // The packer can skip oversized parts. Never supply an incomplete test plate.
  if ((withHandrail || options.threeMF) && plate?.length === samples.length) {
    const dx = (bed - Math.max(...plate.map((p) => p.x + p.w))) / 2
    const dy = (depth - Math.max(...plate.map((p) => p.y + p.h))) / 2
    files['fit-test.3mf'] = threeMF(
      plate.map((p) => ({ ...p, x: p.x + dx, y: p.y + dy })),
      models,
      margin,
      samples.map((p) => p.name),
    )
  }
  files['README.txt'] = strToU8(
    [
      'sk8finity • Fit test at ' + clearance.toFixed(2) + ' mm per side',
      files['fit-test.3mf'] &&
        'Use the arranged 3MF or the individual STLs. Disable any objects you already printed.',
      'Print one of each at 100% scale, feet down and socket up, supports off.',
      'Use the same material and slicer settings as the park. Try your own baseplate too.',
      'Aim for a tile that seats flat and lifts out by hand. Increase clearance if it binds.',
      'If it rattles, decrease clearance. Only the foot changes, so reuse the test baseplate.',
      withHandrail &&
        'The miniature stairs and three-post handrail check the push fit. Gridfinity clearance only changes the feet.',
      withHandrail && handrailNotes,
    ]
      .filter(Boolean)
      .join('\n'),
  )
  return { name: name + (withHandrail ? '-with-handrail' : '') + '.zip', data: zipSync(files) }
}

function list(parts: Part[], offset = 0, reuse = false) {
  return strToU8(
    [
      'map_id,' +
        (reuse ? 'part' : 'file') +
        ',quantity,grid_positions_x_y_rotation_degrees_from_bottom_left',
      ...parts.map((p, i) =>
        [
          offset + i + 1,
          reuse ? p.name : stlName(p),
          p.count,
          p.locations.map((t) => t.join(' ')).join(' | '),
        ].join(','),
      ),
    ].join('\n'),
  )
}

export function makeKit(api: ManifoldToplevel, job: PrintJob, progress = (_text: string) => {}) {
  const { park, options, previous } = job
  const clearance = options.clearance ?? fits.Standard
  const { manifest, needed, reused, spare } = buildPlan(park, options, previous)
  if (job.test) return fitKit(api, options, needed.some((p) => p.accessory === 'handrail'))
  if (!manifest.parts.length && (!previous || options.selected)) throw Error('Choose a part to print.')
  const files: Record<string, Uint8Array> = {}
  for (const [i, p] of needed.entries()) {
    progress(i + 1 + ' / ' + needed.length + ' · ' + p.name)
    const stl = generate(api, p.piece, p.plate, clearance, p.accessory)
    if (options.selected && needed.length === 1) return { data: stl, name: p.name + '.stl' }
    files[stlName(p)] = stl
  }
  if (options.selected) {
    // A selected pair must not replace the user's last full-kit inventory.
    files['README.txt'] = strToU8(handrailNotes)
    return { data: zipSync(files), name: needed[0].name + '-with-handrail.zip' }
  }
  if (options.threeMF) {
    const models = needed.map((p) => files[stlName(p)])
    const names = needed.map((p) => p.name)
    const beds = pack(needed, options.bed, options.depth ?? options.bed)
    if (beds.flat().length !== quantity(needed)) throw Error('Some parts exceed the bed.')
    beds.forEach((items, i) => {
      progress('Packing bed ' + (i + 1) + ' / ' + beds.length)
      files['beds/bed-' + String(i + 1).padStart(3, '0') + '.3mf'] = threeMF(
        items,
        models,
        options.margin ?? 0,
        names,
      )
    })
  }
  files['assembly.svg'] = strToU8(assembly(park, [...needed, ...reused], needed.length))
  files['park.sk8.json'] = strToU8(parkJSON(park))
  files['manifest.json'] = strToU8(JSON.stringify(manifest, null, 2))
  files['print-list.csv'] = list(needed)
  if (previous) files['reuse-list.csv'] = list(reused, needed.length, true)
  files['README.txt'] = strToU8(
    [
      'sk8finity • ' + park.name,
      'Print ' + quantity(needed) + ' · Reuse ' + quantity(reused) + ' · Spare ' + quantity(spare),
      'Foot clearance ' + clearance.toFixed(2) + ' mm per side. STL units are millimetres.',
      'Match the numbers on assembly.svg to map_id in print-list.csv. Each unique STL includes the quantity in its filename.',
      [...needed, ...reused].some((p) => p.accessory) &&
        'Paired map IDs and colours show the stairs on the left and the handrail on the right.\n' + handrailNotes,
      previous &&
        'Grey pieces are already in your previous build. See reuse-list.csv for their new positions.',
      previous && !needed.length && 'No new parts to print. Use the updated layout to rearrange your pieces.',
      ...spare.map((part) => 'Spare • ' + part.name + ' × ' + part.count),
      options.threeMF &&
        needed.length > 0 &&
        'If using arranged 3MF beds, print each once in place of the STLs.',
      'Import park.sk8.json to restore this park. Compare with this ZIP or manifest.json next time, after printing.',
      'The manifest describes the complete assembled park. Keep spare pieces separately.',
      'Test fit before printing the whole set. Print with supports off and Gridfinity feet down. Lay baseplates flat with sockets up.',
      'The grind rail and its tapered fin print together. Check sliced layers before printing. Colours, graphics and scenery are preview only.',
    ]
      .filter(Boolean)
      .join('\n'),
  )
  const suffix = previous ? (needed.length ? '-update' : '-layout') : '-kit'
  return { data: zipSync(files, { level: 4 }), name: filename(park.name) + suffix + '.zip', manifest }
}
