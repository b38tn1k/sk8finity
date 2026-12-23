import { create, span, type Park, type Piece } from './model'

export const sizes = [
  ['Small', 19, 8],
  ['Medium', 24, 12],
  ['Large', 32, 16],
] as const
export type Line = 'empty' | 'rail' | 'funbox'
export const minimumColumns = (line: Line) => (line === 'rail' ? 12 : line === 'funbox' ? 13 : 4)
export function starterLine(cols: number, rows: number, line: Line): Piece[] {
  if (line === 'empty' || cols < minimumColumns(line) || rows < 4) return []
  const y = Math.floor((rows - 4) / 2)
  const middle = create(line)
  middle.x = Math.floor((cols - middle.length) / 2)
  middle.y = Math.floor((rows - middle.width) / 2)
  return [create('quarter', 0, y), middle, create('quarter', cols - 4, y, 2, { color: 2 })]
}
export function footprint(p: Piece) {
  const [w, h] = span(p)
  return [p.x + w, p.y + h]
}
export function extent(pieces: Piece[]) {
  let cols = 0,
    rows = 0
  for (const piece of pieces) {
    const [x, y] = footprint(piece)
    cols = Math.max(cols, x)
    rows = Math.max(rows, y)
  }
  return { cols, rows }
}
export function outside(piece: Piece, park: Pick<Park, 'cols' | 'rows'>) {
  const [x, y] = footprint(piece)
  return x > park.cols || y > park.rows
}
