import { create, span, PITCH, GAP, type Park, type Piece } from './model'
export type Part = { name: string; piece: Piece; plate: boolean; count: number; locations: number[][] }
export type PlanOptions = { bed: number; floor: boolean; plates: boolean; selected?: string }
export const filename = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'park'
export const partName = (p: Piece, plate: boolean) =>
  [
    plate ? 'baseplate' : p.kind,
    p.length + 'x' + p.width,
    p.height ? p.height + 'mm' : '',
    p.kind === 'stairs' ? p.steps + 'steps' : '',
    p.coping ? 'coping' : '',
  ]
    .filter(Boolean)
    .join('-')
export function printPlan(park: Park, opts: PlanOptions) {
  const parts: Part[] = []
  const add = (p: Piece, plate = false) => {
    const name = partName(p, plate)
    const part = parts.find((t) => t.name === name) ?? { piece: p, name, plate, count: 0, locations: [] }
    if (!part.count) parts.push(part)
    part.count++
    part.locations.push([p.x, p.y, p.turn * 90])
  }
  for (const p of park.pieces) if (!opts.selected || p.id === opts.selected) add(p)
  const max = Math.max(1, Math.min(10, Math.floor(opts.bed / PITCH)))
  function tile(plate: boolean) {
    const used = Array.from({ length: park.rows }, () => new Uint8Array(park.cols))
    function mark(p: Piece) {
      const [a, b] = span(p)
      for (let y = p.y; y < p.y + b; y++) used[y].fill(1, p.x, p.x + a)
    }
    if (!plate) park.pieces.forEach(mark)
    for (let y = 0; y < park.rows; y++)
      for (let x = 0; x < park.cols; x++) {
        if (used[y][x]) continue
        let width = 0,
          length = 0,
          free = max
        for (let j = y; j < Math.min(y + max, park.rows); j++) {
          let i = 0
          while (i < free && i + x < park.cols && !used[j][x + i]) i++
          free = i
          if (free * (j - y + 1) > width * length) {
            length = free
            width = j - y + 1
          }
          if (!free) break
        }
        const q = create('flat', x, y, 0, { length, width })
        mark(q)
        add(q, plate)
      }
  }
  if (!opts.selected && opts.floor) tile(false)
  if (!opts.selected && opts.plates) tile(true)
  return parts
}
export const oversize = ({ piece: p, plate }: Part, bed: number) =>
  Math.max(p.length, p.width) * PITCH - (plate ? 0 : GAP) > bed
