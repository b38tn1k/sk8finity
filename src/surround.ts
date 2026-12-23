import * as T from 'three'
import { canvas, random, texture } from './art'
import type { Sky } from './model'

type Location = Exclude<Sky, 'Warehouse'>
const colors: Record<Location, string> = {
  Schoolyard: '#646374',
  Boardwalk: '#dfb880',
  'Red Rock': '#bc6642',
  Sunset: '#554761',
  Daybreak: '#707183',
  Midnight: '#282443',
}

// A tile in world units so its grain stays in place while the camera moves.
function surface(sky: Location) {
  const c = canvas(512, 512)
  const rand = random(617)
  const sand = sky === 'Boardwalk' || sky === 'Red Rock'
  c.fillStyle = colors[sky]
  c.fillRect(0, 0, 512, 512)
  if (!sand) {
    const step = sky === 'Schoolyard' ? 256 : 128
    for (let x = 0; x < 512; x += step)
      for (let y = 0; y < 512; y += step) {
        c.fillStyle = rand() > 0.5 ? '#fff4cf07' : '#2617350c'
        c.fillRect(x, y, step, step)
        c.fillStyle = '#16142f55'
        c.fillRect(x, y, step, 2)
        c.fillRect(x, y, 2, step)
        c.fillStyle = '#f1ddcb24'
        c.fillRect(x, y + 2, step, 1)
      }
  } else {
    // Wind streaks and small stones in the sand beyond the wooden deck or tarmac.
    for (let i = 0; i < 144; i++) {
      const x = rand() * 512, y = rand() * 512, width = 7 + rand() * 66
      c.fillStyle = '#ffdf9c24'
      c.fillRect(x, y, width, 2)
      c.fillStyle = '#79372a24'
      c.fillRect(x + 4, y + 2, width * 0.65, 2)
    }
    for (let i = 0; i < 90; i++) {
      const x = rand() * 512, y = rand() * 512, size = 1 + rand() * 5
      c.fillStyle = '#61273966'
      c.fillRect(x, y, size, 3)
      c.fillStyle = '#fff5bb88'
      c.fillRect(x, y, size * 0.65, 1)
    }
  }
  for (let i = 0; i < 23000; i++) {
    c.fillStyle = rand() < 0.45 ? '#24183422' : '#fff6cf18'
    c.fillRect(rand() * 512, rand() * 512, 1 + rand() * 3, 1 + rand())
  }
  return texture(c, true)
}

export function surround(sky: Location, halfWidth: number, halfDepth: number) {
  const map = surface(sky)
  const material = new T.ShaderMaterial({
    uniforms: {
      surface: { value: map },
      edge: { value: new T.Vector2(halfWidth, halfDepth) },
    },
    transparent: true,
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D surface;
      uniform vec2 edge;
      varying vec3 world;
      void main() {
        vec3 color = texture2D(surface, world.xy / 470.).rgb;
        float outside = length(max(abs(world.xy) - edge, vec2(0.)));
        color *= mix(.54, 1., smoothstep(0., 34., outside));
        // Blend the distant surface into the painted skyline. Keep the floor
        // solid around the park and directly under the viewer at any height.
        float reach = max(820., (cameraPosition.z - world.z) * 1.95);
        float distanceFade = smoothstep(.82, 1.38, distance(cameraPosition.xy, world.xy) / reach);
        float haze = distanceFade * smoothstep(12., 360., outside);
        gl_FragColor = vec4(color, 1. - haze);
        #include <colorspace_fragment>
      }`,
  })
  material.addEventListener('dispose', () => map.dispose())
  const floor = new T.Mesh(new T.PlaneGeometry(120000, 120000), material)
  floor.position.z = -17.5
  floor.renderOrder = -50
  return floor
}
