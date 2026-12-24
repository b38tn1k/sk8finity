import { clamp, dims, profile, type Piece, type Point } from './model'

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
  const insertion = 4.5
  const clearance = 0.2
  // On an even-width staircase the centreline runs through the gap between
  // Gridfinity feet. Offset both posts to leave a solid floor under the socket.
  const center = width / 2 + (p.width % 2 ? 0 : 8)
  const upper = deck - 10
  // Keep the lower post close to the exit on long stairs and inside even
  // the shortest 7.83 mm tread on a two-unit, eight-step staircase.
  const lower = length - (10 * tread) / (tread + 11)
  const sockets = [
    { x: upper, z: p.height },
    { x: lower, z: 0 },
  ].map(({ x, z }) => ({
    x,
    y: center,
    z,
    length: 2 * (pin + clearance),
    width: thickness + 2 * clearance,
    depth: insertion + 0.4,
  }))

  const top = (x: number) => 30 + slope * (length - x)
  const underside = (x: number) => top(x) - 6.5 * Math.hypot(1, slope)
  const start = upper - 6
  const end = Math.min(length - 0.5, lower + 6)
  const outline: Point[] = [[start, underside(start)]]
  function upright(x: number, z: number, pegged: boolean) {
    outline.push([x - post, underside(x - post)], [x - post, z])
    if (pegged) {
      // The shoulders seat on the landing. Bevel the tip for insertion.
      outline.push(
        [x - pin, z],
        [x - pin, z - insertion + 0.6],
        [x - pin + 0.6, z - insertion],
        [x + pin - 0.6, z - insertion],
        [x + pin, z - insertion + 0.6],
        [x + pin, z],
      )
    }
    outline.push([x + post, z], [x + post, underside(x + post)])
  }
  upright(upper, p.height, true)
  // Long rails get intermediate rests. Only the two ends need aligning.
  const spans = Math.ceil((lower - upper) / 150)
  for (let i = 1; i < spans; i++) {
    const target = upper + ((lower - upper) * i) / spans
    const step = Math.floor((target - deck) / tread)
    const [left, z] = steps[2 * (step + 1)]
    const x = clamp(target, left + post + 1, left + tread - post - 1)
    upright(x, z + 0.2, false)
  }
  upright(lower, 0, true)
  outline.push(
    [end, underside(end)],
    [end, top(end) - 1.5],
    [end - 1.5, top(end - 1.5)],
    [start + 1.5, top(start + 1.5)],
    [start, top(start) - 1.5],
  )
  const flat = outline.map(([x, z]): Point => [x - start, z + insertion])
  const size = [end - start, Math.max(...flat.map(([, y]) => y)), thickness] as const
  return { center, sockets, outline, flat, size }
}
