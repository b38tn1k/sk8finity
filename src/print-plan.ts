import { create, span, isCorner, PITCH, GAP, type Park, type Piece } from './model'
import { fits } from './printers'
export type Part = { name: string; piece: Piece; plate: boolean; count: number; locations: number[][] }
export type PlanOptions = {
  bed: number
  depth?: number
  limit?: number
  combineFloor?: boolean
  combineBase?: boolean
  clearance?: number
  optimizeSeams?: boolean
  threeMF?: boolean
  margin?: number
  floor: boolean
  plates: boolean
  selected?: string
}
export const filename = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'park'
export const partName = (p: Piece, plate: boolean, clearance = fits.Standard) =>
  [
    plate ? 'baseplate' : p.kind,
    p.length + 'x' + p.width,
    p.height ? p.height + 'mm' : '',
    p.kind === 'stairs' ? p.steps + 'steps' : '',
    p.coping ? 'coping' : '',
    !plate && clearance !== fits.Standard ? 'fit' + clearance.toFixed(2) : '',
  ]
    .filter(Boolean)
    .join('-')

// Score only seams crossed by wheels heading off a ramp. A gap or
// another obstacle ends the run. The nearest crossings matter most.
function crossingCost({ pieces, cols, rows }: Park, panels: Piece[]) {
  const grid = new Uint16Array(cols * rows)
  panels.forEach((p, i) => {
    const [w, h] = span(p)
    for (let y = p.y; y < p.y + h; y++) grid.fill(i + 1, y * cols + p.x, y * cols + p.x + w)
  })
  let cost = 0
  for (const p of pieces) {
    if (!isCorner(p.kind) && !['quarter', 'bank', 'kicker', 'stairs', 'funbox'].includes(p.kind)) continue
    const [w, h] = span(p)
    const exits = [p.turn]
    if (p.kind === 'funbox') exits.push((p.turn + 2) % 4)
    if (isCorner(p.kind)) exits.push((p.turn + 1) % 4)
    for (const exit of exits) {
      const [dx, dy] = [
        [1, 0],
        [0, 1],
        [-1, 0],
        [0, -1],
      ][exit]
      for (let lane = 0; lane < (dx ? h : w); lane++) {
        let x = p.x + (dx ? (dx > 0 ? w : -1) : lane)
        let y = p.y + (dy ? (dy > 0 ? h : -1) : lane)
        let previous = 0
        for (let step = 0; step <= 4; step++, x += dx, y += dy) {
          if (x < 0 || x >= cols || y < 0 || y >= rows) break
          const panel = grid[y * cols + x]
          if (!panel) break
          if (previous && previous !== panel) cost += 5 - step
          previous = panel
        }
      }
    }
  }
  return cost
}

export function printPlan(park: Park, opts: PlanOptions) {
  const parts: Part[] = []
  const add = (p: Piece, plate = false) => {
    const name = partName(p, plate, opts.clearance)
    const part = parts.find((t) => t.name === name) ?? { piece: p, name, plate, count: 0, locations: [] }
    if (!part.count) parts.push(part)
    part.count++
    part.locations.push([p.x, p.y, p.turn * 90])
  }
  if (opts.selected) {
    const selected = park.pieces.find((p) => p.id === opts.selected)
    if (selected) add(selected)
    return parts
  }
  for (const p of park.pieces) if (p.kind !== 'flat') add(p)

  function tile(plate: boolean) {
    const combine = plate ? opts.combineBase : opts.combineFloor
    const cap = combine === false ? 1 : (opts.limit ?? 10)
    const [a, b] = capacity(opts, cap)
    // Try both bed orientations and sweep directions. Total perimeter counts
    // each interior seam twice, while the outer boundary is fixed.
    function sweep(w: number, h: number, reverseX: boolean, reverseY: boolean) {
      const { cols, rows } = park
      const used = Array.from({ length: rows }, () =>
        new Uint8Array(cols).fill(Number(!plate && !opts.floor)),
      )
      if (!plate)
        for (const p of park.pieces) {
          const [dx, dy] = span(p)
          const x = reverseX ? cols - p.x - dx : p.x
          const y = reverseY ? rows - p.y - dy : p.y
          for (let j = y; j < y + dy; j++) used[j].fill(Number(p.kind !== 'flat'), x, x + dx)
        }
      const panels: Piece[] = []
      let seam = 0
      for (let y = 0; y < rows; y++)
        for (let x = 0; x < cols; x++) {
          if (used[y][x]) continue
          let length = 0,
            width = 0,
            free = Math.min(w, cols - x)
          for (let j = y; j < Math.min(rows, y + h); j++) {
            let i = 0
            while (i < free && !used[j][x + i]) i++
            if (!i) break
            free = i
            const d = j - y + 1
            if (i * d > length * width || (i * d === length * width && i + d < length + width)) {
              length = i
              width = d
            }
          }
          for (let j = y; j < y + width; j++) used[j].fill(1, x, x + length)
          seam += length + width
          const swap = a >= b ? length < width : length > width
          panels.push(
            create(
              'flat',
              reverseX ? cols - x - length : x,
              reverseY ? rows - y - width : y,
              swap ? 1 : 0,
              swap ? { length: width, width: length } : { length, width },
            ),
          )
        }
      if (!plate && cap > 1 && opts.optimizeSeams !== false) seam += crossingCost(park, panels)
      return { panels, seam }
    }
    let best = sweep(a, b, false, false)
    for (const [w, h] of a === b
      ? [[a, b]]
      : [
          [a, b],
          [b, a],
        ]) {
      for (let mask = 0; mask < (plate ? 1 : 4); mask++) {
        if (!mask && w === a) continue
        const next = sweep(w, h, !!(mask & 1), !!(mask & 2))
        if (
          next.panels.length < best.panels.length ||
          (next.panels.length === best.panels.length && next.seam < best.seam)
        )
          best = next
      }
    }
    for (const panel of best.panels) add(panel, plate)
  }
  if (opts.floor || park.pieces.some((p) => p.kind === 'flat')) tile(false)
  if (opts.plates) tile(true)
  return parts
}
export function capacity(opts: Pick<PlanOptions, 'bed' | 'depth' | 'limit'>, cap = opts.limit ?? 10) {
  return [opts.bed, opts.depth ?? opts.bed].map((n) => Math.max(1, Math.min(10, cap, Math.floor(n / PITCH))))
}
export function footprint({ piece: p, plate }: Part) {
  return [p.length, p.width].map((n) => n * PITCH - (plate ? 0 : GAP))
}
export function oversize(part: Part, bed: number, depth = bed) {
  const [w, h] = footprint(part)
  return (w > bed || h > depth) && (h > bed || w > depth)
}
export const stlName = (p: Part) => p.name + '-qty' + p.count + '.stl'

export function assembly(park: Park, parts: Part[], newCount = parts.length) {
  const layers = parts.some((p) => p.plate) ? [false, true] : [false]
  const height = park.rows + 2
  const maps = layers.map((plate, i) => {
    const cells = parts
      .map((part, index) =>
        part.plate !== plate
          ? ''
          : part.locations
              .map(([x, y, angle]) => {
                const [w, h] = span({ ...part.piece, turn: angle / 90 })
                const color = index < newCount ? `hsl(${(index * 137) % 360},65%,78%)` : '#d4d4db'
                return `<rect x="${x}" y="${park.rows - y - h}" width="${w}" height="${h}" fill="${color}" stroke="#18181e" stroke-width=".04"/><text x="${x + w / 2}" y="${park.rows - y - h / 2 + 0.15}" text-anchor="middle">${index + 1}</text>`
              })
              .join(''),
      )
      .join('')
    return `<g transform="translate(0 ${i * height + 1})"><text y="-.25">${plate ? 'Baseplates' : 'Top'}</text>${cells}</g>`
  })
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-.1 0 ${park.cols + 0.2} ${height * layers.length}" font-family="sans-serif" font-size=".42"><rect x="-.1" width="100%" height="100%" fill="white"/>${maps.join('')}</svg>`
}
