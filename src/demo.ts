import { Box3, MathUtils, PerspectiveCamera, Ray, Vector3 } from 'three'
import { hasCoping, isCorner, PITCH, span, type Park, type Piece } from './model'
import { stairRail } from './handrail'
import { nearPlane } from './navigation'

export const shotSeconds = 6
const up = new Vector3(0, 0, 1)
const fov = 50
type Shot = (camera: PerspectiveCamera, t: number) => void

// The opaque part of the dip straddles the cut. The render loop caps the
// time step at 60 ms, so even a dropped frame can't expose a camera jump.
export function exposure(seconds: number) {
  return MathUtils.smoothstep(Math.min(seconds, shotSeconds - seconds), 0.045, 0.32)
}

function bounds(park: Park, p: Piece) {
  const [w, h] = span(p)
  const x = (p.x - park.cols / 2) * PITCH
  const y = (p.y - park.rows / 2) * PITCH
  const top = p.handrail ? Math.max(...stairRail(p).outline.map(([, z]) => z)) : p.height
  return new Box3(new Vector3(x, y, -9), new Vector3(x + w * PITCH, y + h * PITCH, top + 4))
}

// Fit the park across the entire arc once, to keep the lens steady while
// the widest projected corner changes. Alternate low sweeps and overheads.
function sweep(park: Park, height: number, aspect: number, index: number): Shot {
  const high = index % 2 === 1
  const target = new Vector3(0, 0, height * 0.35)
  // In portrait, look down the long axis instead of backing out of the
  // building to squeeze its full length across a narrow screen.
  const portrait = aspect < 0.9
  const start = (park.cols >= park.rows !== portrait ? -Math.PI / 2 : 0) + index * 2.4
  const direction = (t: number) => {
    const yaw = start + (t - 0.5) * (high ? -0.88 : 0.78)
    const pitch = high ? 1.2 - 0.26 * t : (portrait ? 0.62 : 0.3) + 0.14 * t
    return new Vector3(Math.cos(yaw), Math.sin(yaw), Math.tan(pitch)).normalize()
  }
  const tan = Math.tan(MathUtils.degToRad(fov / 2))
  let distance = 0
  for (let i = 0; i <= 12; i++) {
    const axis = direction(i / 12)
    const right = new Vector3().crossVectors(up, axis).normalize()
    const vertical = new Vector3().crossVectors(axis, right)
    for (const x of [-1, 1])
      for (const y of [-1, 1])
        for (const z of [-9, height]) {
          const v = new Vector3((x * park.cols * PITCH) / 2, (y * park.rows * PITCH) / 2, z).sub(target)
          const size = Math.max(Math.abs(v.dot(right)) / aspect, Math.abs(v.dot(vertical)))
          distance = Math.max(distance, v.dot(axis) + size / (tan * 0.9))
        }
  }
  return (camera, t) => {
    camera.position.copy(target).addScaledVector(direction(t), distance * (1 + 0.09 * (high ? t : 1 - t)))
    camera.lookAt(target)
  }
}

function blocked(from: Vector3, to: Vector3, boxes: Box3[], subject?: Box3) {
  const ray = new Ray(from, to.clone().sub(from).normalize())
  const hit = new Vector3()
  const lengthSq = from.distanceToSquared(to)
  return boxes.some(
    (box) =>
      box !== subject &&
      (box.containsPoint(from) || (ray.intersectBox(box, hit) && from.distanceToSquared(hit) <= lengthSq)),
  )
}

// Work in the piece's own axes. Track along rails and stairs, or rise
// across the riding face of a transition. Try both sides before lifting
// the shot above neighbouring obstacles.
function detail(p: Piece, box: Box3, obstacles: Box3[], aspect: number, reverse: boolean): Shot | undefined {
  const ramp = hasCoping(p.kind) || p.kind === 'bank' || p.kind === 'kicker'
  const length = p.length * PITCH
  const width = p.width * PITCH
  const centre = box.getCenter(new Vector3()).setZ(0)
  const turn = (p.turn * Math.PI) / 2
  const size = Math.max(96, length, width, box.max.z * 1.5)
  const distance = size * Math.max(0.9, 0.69 / aspect)
  const focus = (t: number) => {
    const x = ramp ? -length * 0.12 : (t - 0.5) * length * 0.45
    const z = p.kind === 'rail' ? p.height * 0.78 : box.max.z * (ramp ? 0.32 + 0.22 * t : 0.45)
    return new Vector3(x, isCorner(p.kind) ? x : 0, z).applyAxisAngle(up, turn).add(centre)
  }
  const a = focus(0),
    b = focus(1)
  for (const elevation of [0.12, 0.52, 1.1]) {
    for (const side of reverse ? [1, -1] : [-1, 1]) {
      const angle = turn + (isCorner(p.kind) ? Math.PI / 4 : 0) + side * (ramp ? 0 : 1.18)
      const eye = (t: 0 | 1) => {
        const offset = (t - 0.5) * (ramp ? side * 0.78 : -side * 0.48)
        const rise = elevation + (ramp ? t * 0.46 : (1 - t) * 0.12)
        return new Vector3(1, offset, rise)
          .applyAxisAngle(up, angle)
          .multiplyScalar(distance)
          .add(t ? b : a)
      }
      const start = eye(0),
        end = eye(1)
      if (blocked(start, end, obstacles)) continue
      let clear = true
      for (let i = 0; i <= 8; i++) {
        if (blocked(start.clone().lerp(end, i / 8), a.clone().lerp(b, i / 8), obstacles, box)) {
          clear = false
          break
        }
      }
      if (!clear) continue
      const target = new Vector3()
      return (camera, t) => {
        camera.position.lerpVectors(start, end, t)
        camera.lookAt(target.lerpVectors(a, b, t))
      }
    }
  }
}

export class ParkTour {
  readonly camera = new PerspectiveCamera(fov, 1, 1, 68000)
  private readonly obstacles: Box3[]
  private readonly subjects: { piece: Piece; box: Box3 }[]
  private readonly height: number
  private shot?: Shot
  private index = 0
  private elapsed = 0

  constructor(
    private park: Park,
    board?: Box3,
  ) {
    this.camera.up.copy(up)
    // Give each kind of obstacle a turn before revisiting duplicates.
    const priority = ['rail', 'quarter', 'stairs', 'outer', 'corner', 'funbox', 'pyramid', 'ledge']
    const seen = new Map<string, number>()
    this.subjects = park.pieces
      .filter((p) => p.kind !== 'flat')
      .map((piece) => {
        const repeat = seen.get(piece.kind) ?? 0
        seen.set(piece.kind, repeat + 1)
        const rank = priority.indexOf(piece.kind)
        const order = repeat * (priority.length + 1) + (rank < 0 ? priority.length : rank)
        return { piece, order, box: bounds(park, piece).expandByScalar(5) }
      })
      .sort((a, b) => a.order - b.order)
    this.obstacles = this.subjects.map((s) => s.box)
    if (board && !board.isEmpty()) this.obstacles.push(board.clone().expandByScalar(5))
    this.height = Math.max(28, ...this.obstacles.map((b) => b.max.z))
  }

  private plan(aspect: number) {
    // Keep cycling through the actual park, interleaving establishing
    // shots more often on small builds so we don't repeat a lone ramp.
    const count = Math.min(3, this.subjects.length)
    const lap = Math.floor(this.index / (count + 1))
    const slot = this.index % (count + 1)
    if (slot) {
      const i = lap * count + slot - 1
      const { piece, box } = this.subjects[i % this.subjects.length]
      const reverse = ((i % this.subjects.length) + Math.floor(i / this.subjects.length)) % 2 === 1
      const shot = detail(piece, box, this.obstacles, aspect, reverse)
      if (shot) return shot
    }
    return sweep(this.park, this.height, aspect, slot ? this.index + 1 : lap)
  }

  advance(seconds: number, aspect: number) {
    this.elapsed += seconds
    if (this.elapsed >= shotSeconds) {
      this.index += Math.floor(this.elapsed / shotSeconds)
      this.elapsed %= shotSeconds
      this.shot = undefined
    }
    const c = this.camera
    if (!this.shot || c.aspect !== aspect) this.shot = this.plan(aspect)
    c.aspect = aspect
    this.shot(c, this.elapsed / shotSeconds)
    c.near = nearPlane(c.position.z, 'orbit')
    c.updateProjectionMatrix()
    return exposure(this.elapsed)
  }
}
