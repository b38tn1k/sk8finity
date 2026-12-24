import type { Vector3 } from 'three'
import { clamp, PITCH, type Mode, type Park } from './model'

const eyeHeight = 6

// The grid is 0.08 mm below the riding surface. A fixed 1 mm near plane
// loses that separation when the camera pulls back to frame a big bowl.
// Keep the full 168 mm ramps and coping in view even at close range.
export function nearPlane(eyeZ: number, mode: Mode) {
  return mode === 'fly' ? 1 : Math.max(1, (eyeZ - 200) / 8)
}

// The gridded deck is at z=0, above the surrounding floor. Apply the same
// limits after wheel, touch and keyboard input, before the next frame is drawn.
export function constrainView(
  eye: Vector3,
  target: Vector3,
  mode: Mode,
  park: Pick<Park, 'cols' | 'rows'>,
) {
  const x = (park.cols * PITCH) / 2
  const y = (park.rows * PITCH) / 2
  if (mode === 'fly') {
    eye.x = clamp(eye.x, -x - 420, x + 420)
    eye.y = clamp(eye.y, -y - 420, y + 420)
    eye.z = clamp(eye.z, eyeHeight, 2000)
    return
  }

  // Translate both ends of the orbit together so a pan or cursor zoom cannot
  // bury the pivot, flip the view, or change the zoom at the boundary.
  const dx = clamp(target.x, -x - PITCH, x + PITCH) - target.x
  const dy = clamp(target.y, -y - PITCH, y + PITCH) - target.y
  const dz = Math.max(eyeHeight - eye.z, clamp(target.z, 0, mode === 'top' ? 0 : 168) - target.z)
  target.x += dx
  target.y += dy
  target.z += dz
  eye.x += dx
  eye.y += dy
  eye.z += dz
}
