import Module from 'manifold-3d'
import wasm from 'manifold-3d/manifold.wasm?url'
import { zipSync, strToU8 } from 'fflate'
import { generate } from './solid'
import { printPlan, filename, type PlanOptions } from './print-plan'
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
      files[p.name + '.stl'] = stl
    }
    files['park.sk8.json'] = strToU8(JSON.stringify(park, null, 2))
    files['print-list.csv'] = strToU8(
      [
        'file,quantity,grid_positions_x_y_rotation_degrees_from_bottom_left',
        ...parts.map(
          (p) => p.name + '.stl,' + p.count + ',' + p.locations.map((t) => t.join(' ')).join(' | '),
        ),
      ].join('\n'),
    )
    files['README.txt'] = strToU8(
      'sk8finity • ' +
        park.name +
        '\nSTL units: mm. Import park.sk8.json in sk8finity to restore the layout.\nThe print list groups identical parts. Rotate them as shown in the layout.\nBaseplate panels sit side by side. Only print these if you need a new base.\nTest the fit of two pieces on your plate before printing the whole set.\nPrint as exported with supports off and Gridfinity feet on the bed. Lay baseplates flat, with the wide socket openings facing up.\nThe grind rail and its tapered fin print together. Check the sliced layers before printing. Colours, printed graphics and scenery are preview only.',
    )
    self.postMessage({ data: zipSync(files, { level: 4 }), name: filename(park.name) + '-kit.zip' })
  } catch (e) {
    self.postMessage({ error: e instanceof Error ? e.message : String(e) })
  }
}
