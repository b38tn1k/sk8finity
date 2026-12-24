import { clamp, dims, FLOOR, GAP, PITCH, profile, type Piece, type Point } from './model'

// X goes downhill, Z is height above the riding surface. The same closed
// outline stands upright in the editor and lies on its side on the print bed.
export function stairRail(p: Piece) {
  if (p.kind !== 'stairs') throw Error('Handrails require stairs')
  const [length, width] = dims(p)
  const steps = profile(p)
  const deck = steps[1][0]
  const tread = (length - deck) / p.steps
  const slope = p.height / (length - deck)
  const thickness = 6
  const post = 3.2 // half-width along X
  const pin = 2
  const clearance = 0.2
  // Keep the posts over the solid part of one row of Gridfinity feet.
  const center = width / 2 + (p.width % 2 ? 0 : 8)
  // One post on the landing, then one on each tread. The two end slots
  // locate the rail. Inner slots allow extra lengthwise shrinkage.
  const sockets = Array.from({ length: p.steps + 1 }, (_, i) => {
    const [edge, z] = steps[2 * i + 1]
    const x = edge - (i === 0 ? 10 : clamp(tread / 2, 4.4, 10))
    const inner = i > 0 && i < p.steps
    // Keep at least 2 mm under a socket. Near a foot's bevel or the gap
    // between feet, stop higher to preserve the walls even with loose fit.
    const dx = (x + GAP / 2) % PITCH
    const distance = Math.min(dx, PITCH - dx)
    const floor = distance >= 6.25 ? 2 : distance >= 4.6 ? 4.1 : 7.2
    const depth = Math.min(10.4, FLOOR + z - floor)
    return {
      x,
      y: center,
      z,
      length: 2 * (pin + clearance + (inner ? 0.15 : 0)),
      width: thickness + 2 * clearance,
      depth,
      insertion: depth - 0.4,
    }
  })

  const top = (x: number) => 30 + slope * (length - x)
  const underside = (x: number) => top(x) - 6.5 * Math.hypot(1, slope)
  const start = sockets[0].x - 6
  const end = Math.min(length - 0.5, sockets[p.steps].x + 6)
  const outline: Point[] = [[start, underside(start)]]
  for (const { x, z, insertion } of sockets) {
    // The shoulders sit on the tread. Bevel both ends of each tab's tip.
    const tip = z - insertion
    outline.push(
      [x - post, underside(x - post)],
      [x - post, z],
      [x - pin, z],
      [x - pin, tip + 0.8],
      [x - pin + 0.8, tip],
      [x + pin - 0.8, tip],
      [x + pin, tip + 0.8],
      [x + pin, z],
      [x + post, z],
      [x + post, underside(x + post)],
    )
  }
  outline.push(
    [end, underside(end)],
    [end, top(end) - 1.5],
    [end - 1.5, top(end - 1.5)],
    [start + 1.5, top(start + 1.5)],
    [start, top(start) - 1.5],
  )
  // On very shallow stairs an intermediate tab can extend the furthest.
  const bottom = Math.min(...sockets.map(({ z, insertion }) => z - insertion))
  const flat = outline.map(([x, z]): Point => [x - start, z - bottom])
  const size = [end - start, Math.max(...flat.map(([, y]) => y)), thickness] as const
  return { center, sockets, outline, flat, size }
}
