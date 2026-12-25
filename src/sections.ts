import { dims, type Piece, type Point } from './model'

// Shared by the editor and the STL generator. Coordinates are relative to
// the riding surface. The sections below are closed by their consumers.
function arc(radius: number, z: number, start: number) {
  const points: Point[] = []
  for (let i = start; i <= 20; i++) {
    const a = (i * Math.PI) / 20
    points.push([radius * Math.cos(a), z + radius * Math.sin(a)])
  }
  return points
}

// A low, bevelled strip set entirely behind the deck edge. Sink the base
// into the deck for a solid union without projecting into the riding line.
export const copingSection: Point[] = [
  [-2.4, -0.5],
  [-0.2, -0.5],
  [-0.2, 0],
  [-0.6, 0.2],
  [-2, 0.2],
  [-2.4, 0],
]

export function railSections(p: Piece) {
  const [l, w] = dims(p)
  const start = 8,
    run = l - 2 * start,
    center = w / 2
  // The fin runs the full length of the grind. Flare the foot to spread
  // side loads into the deck, then leave space under the 8 mm crown.
  const base = Math.min(12, 2 + p.height * 0.2)
  const neck = 2.5 + Math.max(0, p.height - 35) / 70
  const shoulder = p.height - 5.8
  const side: Point[] = [
    [base, 0],
    [neck + (base - neck) * 0.64, Math.min(3, shoulder * 0.2)],
    [neck, shoulder - Math.min(5, shoulder * 0.18)],
    [neck, shoulder],
  ]
  const opposite = side.map(([y, z]): Point => [-y, z]).reverse()
  const round = arc(4, p.height - 4, 0)
  const fin = [...side, ...opposite]
  const cap: Point[] = [[-neck, shoulder], [neck, shoulder], ...round]
  // One outline for the STL avoids an internal seam below the crown.
  return { start, run, center, base, side, fin, cap, outline: [...side, ...round, ...opposite] }
}
