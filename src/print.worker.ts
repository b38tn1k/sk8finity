import Module from 'manifold-3d'
import wasm from 'manifold-3d/manifold.wasm?url'
import { zipSync, strToU8 } from 'fflate'
import { generate } from './solid'
import { pack } from './print-beds'
import { threeMF } from './three-mf'
import { printPlan, assembly, stlName, filename, type PlanOptions } from './print-plan'
import type { Park } from './model'
self.onmessage = async ({ data }: { data: { park: Park; options: PlanOptions } }) => {
  try {
    const { park, options } = data
    const api = await Module({ locateFile: () => wasm })
    api.setup()
    const parts = printPlan(park, options)
    const files: Record<string, Uint8Array> = {}
    for (const [i, p] of parts.entries()) {
      self.postMessage({ progress: i + 1 + ' / ' + parts.length + ' · ' + p.name })
      const stl = generate(api, p.piece, p.plate)
      if (options.selected) {
        self.postMessage({ data: stl, name: p.name + '.stl' })
        return
      }
      files[stlName(p)] = stl
    }
    files['assembly.svg'] = strToU8(assembly(park, parts))
    if (options.threeMF) {
      const models = parts.map((p) => files[stlName(p)])
      const beds = pack(parts, options.bed, options.depth ?? options.bed)
      if (beds.flat().length !== parts.reduce((n, p) => n + p.count, 0))
        throw Error('Some parts exceed the bed.')
      beds.forEach((items, i) => {
        self.postMessage({ progress: 'Packing bed ' + (i + 1) + ' / ' + beds.length })
        files['beds/bed-' + String(i + 1).padStart(3, '0') + '.3mf'] = threeMF(
          items,
          models,
          options.margin ?? 0,
        )
      })
    }
    files['park.sk8.json'] = strToU8(JSON.stringify(park, null, 2))
    files['print-list.csv'] = strToU8(
      [
        'map_id,file,quantity,grid_positions_x_y_rotation_degrees_from_bottom_left',
        ...parts.map(
          (p, i) =>
            i + 1 + ',' + stlName(p) + ',' + p.count + ',' + p.locations.map((t) => t.join(' ')).join(' | '),
        ),
      ].join('\n'),
    )
    files['README.txt'] = strToU8(
      'sk8finity • ' +
        park.name +
        '\nSTL units: mm. Match assembly.svg numbers to map_id in print-list.csv. If using the arranged 3MF beds, print each once instead of printing the STLs. Import park.sk8.json in sk8finity to restore the layout.\nThe print list groups identical parts. Rotate them as shown in the layout.\nBaseplate panels sit side by side. Only print these if you need a new base.\nTest the fit of two pieces on your plate before printing the whole set.\nPrint as exported with supports off and Gridfinity feet on the bed. Lay baseplates flat, with the wide socket openings facing up.\nThe grind rail and its tapered fin print together. Check the sliced layers before printing. Colours, printed graphics and scenery are preview only.',
    )
    self.postMessage({ data: zipSync(files, { level: 4 }), name: filename(park.name) + '-kit.zip' })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e) })
  }
}
