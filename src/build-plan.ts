import { parsePark, type Park } from './model'
import { printPlan, type Part, type PlanOptions } from './print-plan'
import { fits, clearances } from './printers'

type Item = Pick<Part, 'name' | 'count'>
export type Manifest = {
  format: 'sk8finity-kit'
  version: 1
  name: string
  options?: PlanOptions
  parts: Item[]
}
export type Previous = Manifest | (Park & { roundCoping?: boolean })
export const lastKitKey = 'sk8finity.last-kit.v1'
export const quantity = (parts: Item[]) => parts.reduce((sum, part) => sum + part.count, 0)

// The names encode physical features only. Flat panels can also be turned
// through 90° if the printer bed changed from landscape to portrait.
function turnedPanel(name: string) {
  return name.replace(/^(flat|baseplate)-(\d+)x(\d+)/, '$1-$3x$2')
}

// Match earlier STLs by shape, retaining any coping and foot-fit suffixes.
function inventoryName(name: string) {
  if (!/^(quarter|corner|outer)-/.test(name)) return name
  return name.replace(/mm(?:-(smooth|flow|vert))?/, (_, shape) =>
    shape === 'smooth' || shape === 'flow' ? 'mm-flow' : 'mm-vert',
  )
}

export function buildPlan(park: Park, options: PlanOptions, previous?: Previous) {
  const all = printPlan(park, options)
  const manifest: Manifest = {
    format: 'sk8finity-kit',
    version: 1,
    name: park.name,
    options,
    parts: all.map(({ name, count }) => ({ name, count })),
  }
  const needed: Part[] = [],
    reused: Part[] = []
  const stock = new Map<string, Item>()
  if (previous && !options.selected) {
    const inventory = 'parts' in previous ? previous.parts : printPlan(previous, options)
    const round = 'roundCoping' in previous && previous.roundCoping
    for (const item of inventory) {
      const name = inventoryName(round ? item.name.replace('-coping-0.2mm', '-coping') : item.name)
      stock.set(name, { name, count: item.count + (stock.get(name)?.count ?? 0) })
    }
  }
  for (const part of all) {
    let used = 0
    // Early kits could include both a 2×3 and a 3×2 in the same ZIP.
    for (const name of new Set([part.name, turnedPanel(part.name)])) {
      const item = stock.get(name)
      if (!item?.count || used === part.count) continue
      const count = Math.min(part.count - used, item.count)
      const locations = part.locations.slice(used, used + count)
      const copy = { ...part, name, count, locations }
      if (part.name !== name) {
        const { length, width } = part.piece
        copy.piece = { ...part.piece, length: width, width: length }
        copy.locations = locations.map(([x, y, r]) => [x, y, (r + 90) % 360])
      }
      reused.push(copy)
      item.count -= count
      used += count
    }
    if (part.count > used)
      needed.push({ ...part, count: part.count - used, locations: part.locations.slice(used) })
  }
  const spare = [...stock.values()].filter((item) => item.count)
  return { manifest, needed, reused, spare }
}

function validate(input: Manifest): Manifest {
  if (
    input.version !== 1 ||
    typeof input.name !== 'string' ||
    !Array.isArray(input.parts) ||
    input.parts.length > 2048 ||
    !clearances.includes(input.options?.clearance ?? fits.Standard)
  )
    throw Error('Invalid kit manifest')
  const seen = new Set<string>()
  for (const item of input.parts) {
    if (
      typeof item.name !== 'string' ||
      !/^(?:[a-z]+-\d{1,2}x\d{1,2}[-a-z0-9.]{0,64}|handrail-\d{1,2}u-\d{1,3}mm-[2-8]steps(?:-[3-9]posts)?)$/.test(item.name) ||
      !Number.isInteger(item.count) ||
      item.count <= 0 ||
      seen.has(item.name)
    )
      throw Error('Invalid kit part')
    seen.add(item.name)
  }
  if (quantity(input.parts) > 2048) throw Error('Invalid kit quantity')
  return input
}

export function parsePrevious(raw: unknown): Previous {
  const input = raw as Manifest
  if (input?.format === 'sk8finity-kit') return validate(input)
  const park = parsePark(raw)
  // The earliest files predate profile tags and used a thicker, round lip.
  const saved = raw as Park & { rampProfile?: string }
  const round =
    saved.rampProfile === 'round-coping' ||
    (saved.rampProfile === undefined && !saved.pieces.some((p) => p.rampProfile))
  return round && park.pieces.some((p) => p.coping) ? { ...park, roundCoping: true } : park
}

const maxEntry = 1024 * 1024
export async function readPrevious(file: File): Promise<Previous> {
  const zip = /\.zip$/i.test(file.name)
  if (file.size > (zip ? 128 : 1) * maxEntry)
    throw Error('File too large. Choose the manifest.json from inside your kit.')
  try {
    if (!zip) return parsePrevious(JSON.parse(await file.text()))
    // Read just the small metadata files, never inflate the models.
    const { strFromU8, unzipSync } = await import('fflate')
    const names = new Set(['manifest.json', 'print-list.csv'])
    const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {
      filter: (entry) => {
        if (!names.delete(entry.name)) return false
        if (entry.originalSize > maxEntry) throw Error('Invalid kit')
        return true
      },
    })
    if (entries['manifest.json']) return parsePrevious(JSON.parse(strFromU8(entries['manifest.json'])))
    // Older print kits predate manifests. Trust the quantities they actually
    // shipped rather than trying to guess the printer and re-tile their park.
    const [header, ...lines] = strFromU8(entries['print-list.csv']).trim().split(/\r?\n/)
    const offset = header.startsWith('map_id,') ? 1 : 0
    if (!/^(map_id,)?file,quantity,/.test(header) || !lines.length) throw Error('Missing list')
    const parts = lines.map((row) => {
      const [stl, count] = row.split(',').slice(offset)
      if (!stl.endsWith('.stl')) throw Error('Invalid part')
      return { name: stl.replace(/(-qty\d+)?\.stl$/, ''), count: Number(count) }
    })
    return validate({
      format: 'sk8finity-kit',
      version: 1,
      name: file.name,
      parts,
    })
  } catch {
    throw Error('Choose a sk8finity kit ZIP, manifest.json or saved park JSON.')
  }
}

export function lastKit() {
  try {
    const data = parsePrevious(JSON.parse(localStorage.getItem(lastKitKey) ?? 'null'))
    if ('parts' in data) return data
  } catch {
    // No local kit or storage unavailable.
  }
}
