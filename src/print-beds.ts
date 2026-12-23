import { footprint, type Part } from './print-plan'
export type Placement = { index: number; x: number; y: number; w: number; h: number; rotate: boolean }
type Bed = { items: Placement[]; x: number; y: number; bottom: number }
// Shelf packing, reserving 3 mm between objects for slicer clearance.
export function pack(parts: Part[], width: number, depth: number) {
  const beds: Bed[] = []
  const order = parts
    .map((part, index) => ({ index, size: footprint(part) }))
    .sort((a, b) => Math.max(...b.size) - Math.max(...a.size))
  for (const {
    index,
    size: [a, b],
  } of order) {
    const choices = [
      { w: a, h: b, rotate: false },
      { w: b, h: a, rotate: true },
    ]
      .filter(({ w, h }) => w <= width && h <= depth)
      .sort((l, r) => l.h - r.h)
    if (!choices.length) continue
    for (let copy = 0; copy < parts[index].count; copy++) {
      for (let i = 0; i <= beds.length; i++) {
        const bed = beds[i] ?? (beds[i] = { items: [], x: 0, y: 0, bottom: 0 })
        let { x, y } = bed
        const fits = ({ w, h }: { w: number; h: number }) => x + w <= width && y + h <= depth
        let shape = choices.find(fits)
        if (!shape) {
          x = 0
          y = bed.bottom + 3
          shape = choices.find(fits)
        }
        if (!shape) continue
        bed.items.push({ index, x, y, ...shape })
        bed.x = x + shape.w + 3
        bed.y = y
        bed.bottom = Math.max(bed.bottom, y + shape.h)
        break
      }
    }
  }
  return beds.map((b) => b.items)
}
