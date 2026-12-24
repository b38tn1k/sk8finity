import { Matrix3, Matrix4, Vector3, type PerspectiveCamera } from 'three'
import { clamp } from './model'

// Raise the view of the distant scenery as the editor looks down. A single
// rotation about camera-right keeps a level horizon straight across a wide
// viewport. Adding a vertical UV offset instead would bend it at the sides.
export function horizon() {
  const value = new Matrix3()
  const axis = new Vector3()
  const rotation = new Matrix4()
  function update(camera: PerspectiveCamera, fly: boolean, outdoor: boolean) {
    if (fly) return value.identity()
    const tilt = Math.asin(clamp(-camera.getWorldDirection(axis).z, -1, 1))
    const lift = clamp(tilt - 0.22, 0, 0.39) + (outdoor ? clamp(tilt * 0.22, 0, 0.055) : 0)
    axis.set(1, 0, 0).applyQuaternion(camera.quaternion)
    return value.setFromMatrix4(rotation.makeRotationAxis(axis, lift))
  }
  return { value, update }
}

// Both materials sample the exact same panorama ray, independent of zoom.
export const panoramaProjection = `
  uniform sampler2D pano;
  uniform mat3 skyRotation;
  vec2 panoramaUV(vec3 ray) {
    vec3 d = skyRotation * normalize(ray);
    return vec2(.5 + atan(d.x, d.y) / 6.2831853,
                .46 + asin(clamp(d.z, -1., 1.)) * .64);
  }
  vec3 scenery(vec2 uv) {
    return texture2D(pano, vec2(uv.x, clamp(uv.y, .001, .999))).rgb;
  }
`
