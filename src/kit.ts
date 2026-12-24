import { zipSync, strToU8 } from 'fflate'
import type { ManifoldToplevel } from 'manifold-3d'
import { generate } from './solid'
import { pack } from './print-beds'
import { threeMF } from './three-mf'
import { assembly, stlName, filename, type Part, type PlanOptions } from './print-plan'
import { buildPlan, quantity, type Previous } from './build-plan'
import { create, type Park } from './model'
import { fits } from './printers'

export type PrintJob = { park: Park; options: PlanOptions; previous?: Previous; test?: boolean }

const handrailNotes = [
  'Print the stairs feet down and the handrail flat on its side as supplied. Use 100% scale and no supports.',
  'Remove any brim from the tabs. Line up the high and low posts with the two sockets, then press them down together until the shoulders seat.',
  'The sockets include 0.2 mm clearance per side for the 4 × 6 mm tabs. If tight, lightly file the tabs before trying again.',
].join('\n')

function fitKit(api: ManifoldToplevel, clearance: number) {
  const tile = create('flat', 0, 0, 0, { length: 1, width: 1 })
  const name = 'sk8finity-fit-' + clearance.toFixed(2) + 'mm'
  const data = zipSync({
    [name + '-tile.stl']: generate(api, tile, false, clearance),
    'baseplate-1x1.stl': generate(api, tile, true),
    'README.txt': strToU8(
      [
        'sk8finity • Fit test at ' + clearance.toFixed(2) + ' mm per side',
        'Print one of each at 100% scale, feet down and socket up, supports off.',
        'Use the same material and slicer settings as the park. Try your own baseplate too.',
        'Aim for a tile that seats flat and lifts out by hand. Increase clearance if it binds.',
        'If it rattles, decrease clearance. Only the foot changes, so reuse the test baseplate.',
      ].join('\n'),
    ),
  })
  return { name: name + '.zip', data }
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
  if (job.test) return fitKit(api, clearance)
  const { manifest, needed, reused, spare } = buildPlan(park, options, previous)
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
    const beds = pack(needed, options.bed, options.depth ?? options.bed)
    if (beds.flat().length !== quantity(needed)) throw Error('Some parts exceed the bed.')
    beds.forEach((items, i) => {
      progress('Packing bed ' + (i + 1) + ' / ' + beds.length)
      files['beds/bed-' + String(i + 1).padStart(3, '0') + '.3mf'] = threeMF(
        items,
        models,
        options.margin ?? 0,
      )
    })
  }
  files['assembly.svg'] = strToU8(assembly(park, [...needed, ...reused], needed.length))
  files['park.sk8.json'] = strToU8(JSON.stringify(park, null, 2))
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
