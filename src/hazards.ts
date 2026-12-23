import { dims, type Piece, type Point } from './model'

// A toy hazard with flat ends and a wide skirt. Both meshes use this
// profile and the same alternating row offsets.
export function punji(p: Piece) {
  const [l, w] = dims(p)
  const nx = Math.max(2, Math.round(l / 25)),
    ny = Math.max(1, Math.round(w / 26))
  const studs: { x: number; y: number; height: number }[] = []
  for (let j = 0; j < ny; j++) {
    const n = nx - (j % 2)
    for (let i = 0; i < n; i++)
      studs.push({
        x: ((i + 0.5 + (j % 2) * 0.5) * l) / nx,
        y: ((j + 0.5) * w) / ny,
        height: p.height * [1, 0.78, 0.91][(i + 2 * j) % 3],
      })
  }
  return studs
}
export function studProfile(h: number): Point[] {
  return [
    [9.4, 0],
    [8.5, h * 0.14],
    [7.3, h * 0.57],
    [4.4, h * 0.92],
    [3.6, h],
  ]
}

// A continuous deck with two buckled slabs and a zigzag fissure. The
// eight vertices of each strip run clockwise in X/Z from the left toe.
export type Vertex = [number, number, number]
export function pavement(p: Piece, depth: number) {
  const [l, w] = dims(p),
    n = Math.max(4, Math.round(w / 11))
  const vertices: Vertex[] = []
  const triangles: { indices: [number, number, number]; face: 'tar' | 'road' | 'edge' }[] = []
  const noise = (i: number) => (((Math.sin(43.71 * i + 2) * 9831.51) % 1) + 1) % 1
  for (let i = 0; i <= n; i++) {
    const y = (i * w) / n
    const x = l * 0.5 + (noise(i) - 0.5) * Math.min(24, l * 0.23)
    const edge = x + 3 + noise(i + 91) * 3
    const h = p.height
    vertices.push(
      [0, y, 0],
      [x, y, h * (i === 1 ? 1 : 0.78 + noise(i + 11) * 0.22)],
      [x, y, 0],
      [edge, y, 0],
      [edge, y, h * (0.45 + noise(i + 18) * 0.24)],
      [l, y, 0],
      [l, y, -depth],
      [0, y, -depth],
    )
    if (i === n) continue
    for (let j = 0; j < 8; j++) {
      const a = i * 8 + j,
        b = i * 8 + ((j + 1) % 8)
      const face = j === 0 || j === 4 ? 'road' : j < 4 ? 'tar' : 'edge'
      triangles.push({ indices: [a, b, b + 8], face }, { indices: [a, b + 8, a + 8], face })
    }
  }
  for (const [a, b, c] of [
    [0, 2, 1],
    [3, 5, 4],
    [7, 6, 5],
    [7, 5, 3],
    [7, 3, 2],
    [7, 2, 0],
  ]) {
    const k = n * 8
    triangles.push(
      { indices: [a, b, c], face: 'edge' },
      { indices: [k + a, k + c, k + b], face: 'edge' },
    )
  }
  return { vertices, triangles }
}
