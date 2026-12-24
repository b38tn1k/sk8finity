import * as T from 'three'
import type { Sky } from './model'

// The ground texture can only start below the artwork on each 1024px sky.
// Keep this in panorama coordinates, independent of the camera or park size.
export const groundRows: Record<Exclude<Sky, 'Warehouse' | 'Area 51'>, [number, number]> = {
  Boardwalk: [750, 816],
  Schoolyard: [694, 770],
  'Red Rock': [706, 786],
  'Air Temple': [758, 866],
  'Extinction Event': [820, 920],
  'Sloppy Puppy Slugs': [778, 900],
}

export const floorZ = -18
const horizonRow = 558
const pixelsPerRadian = 1024 * 0.64

// At grazing angles, project the strip of painted terrain between the
// horizon and the far edge of the court. Only downward rays change.
// This keeps the whole shoreline beyond the deck, even at maximum zoom.
export function terrainScale(eye: T.Vector3, radius: number, row: number) {
  const range = Math.hypot(eye.x, eye.y) + radius
  const height = eye.z - floorZ
  return Math.max(1, (range * Math.tan((row - horizonRow) / pixelsPerRadian)) / height)
}

// +Y is always the centre of the panorama and +Z is always up. Both
// shaders receive a world-space ray. Only the view changes when orbiting.
export const panoramaProjection = `
  uniform sampler2D pano;
  uniform float groundScale;
  vec2 panoramaUV(vec3 ray) {
    vec3 d = normalize(vec3(ray.xy, ray.z < 0. ? ray.z * groundScale : ray.z));
    // Row 558 is the waterline. Keep it exactly on the equator so
    // perspective projects it as a straight line even at wide aspect ratios.
    return vec2(.5 + atan(d.x, d.y) / 6.2831853,
                1. - ${horizonRow}. / 1024. + asin(clamp(d.z, -1., 1.)) * ${pixelsPerRadian} / 1024.);
  }
  vec3 scenery(vec2 uv) {
    uv.y = clamp(uv.y, .001, .999);
    // Longitude jumps from 1 to 0 at the join. Measure the short way
    // around or the GPU selects the blurriest mip along that meridian.
    vec2 dx = dFdx(uv), dy = dFdy(uv);
    dx.x -= round(dx.x);
    dy.x -= round(dy.x);
    return textureGrad(pano, uv, dx, dy).rgb;
  }
`

export function skyDome(map: T.Texture) {
  map.wrapT = T.ClampToEdgeWrapping
  const sky = { pano: { value: map }, groundScale: { value: 1 } }
  const mat = new T.ShaderMaterial({
    uniforms: sky,
    side: T.BackSide,
    depthWrite: false,
    vertexShader:
      'varying vec3 dir;void main(){dir=position;vec4 pos=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position=pos.xyww;}',
    fragmentShader: `varying vec3 dir;
    ${panoramaProjection}
    void main() {
      gl_FragColor = vec4(scenery(panoramaUV(dir)), 1.);
      #include <colorspace_fragment>
    }`,
  })
  const scene = new T.Mesh(new T.SphereGeometry(3500, 48, 24), mat)
  scene.frustumCulled = false
  scene.renderOrder = -100
  return {
    scene,
    sky,
    map,
    // Follow the eye in translation only. The dome never inherits camera tilt.
    update(camera: T.PerspectiveCamera) {
      scene.position.copy(camera.position)
    },
  }
}
