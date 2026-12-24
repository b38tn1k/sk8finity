import * as T from 'three'
import { canvas, random, texture, type wrapPanorama } from './art'
import { panoramaProjection } from './horizon'
import type { Sky } from './model'

type Location = Exclude<Sky, 'Warehouse'>
const colors: Record<Location, string> = {
  Schoolyard: '#646374',
  Boardwalk: '#dfb880',
  'Red Rock': '#bc6642',
  Roswell: '#48304b',
  'Air Temple': '#f5e3d4',
  Sunset: '#554761',
  Daybreak: '#707183',
  Midnight: '#282443',
}

// Each 1024px panorama ends in its own colour below the distant scenery.
// This band joins that colour to the world texture at steep viewing angles.
const blendRows: Record<Location, [number, number]> = {
  Boardwalk: [704, 774],
  Schoolyard: [679, 758],
  'Red Rock': [697, 785],
  Roswell: [698, 786],
  'Air Temple': [730, 866],
  Sunset: [724, 856],
  Daybreak: [724, 856],
  Midnight: [724, 856],
}

// A tile in world units so its grain stays in place while the camera moves.
function surface(sky: Location) {
  const c = canvas(512, 512)
  const rand = random(617)
  const sand = sky === 'Boardwalk' || sky === 'Red Rock' || sky === 'Roswell'
  c.fillStyle = colors[sky]
  c.fillRect(0, 0, 512, 512)
  if (sky === 'Air Temple') {
    for (let i = 0; i < 280; i++) {
      c.fillStyle = i % 2 ? '#fffdf52b' : '#b9accf19'
      c.beginPath()
      c.ellipse(rand() * 512, rand() * 512, 15 + rand() * 56, 8 + rand() * 23, 0, 0, Math.PI * 2)
      c.fill()
    }
  } else if (!sand) {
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

export function surround(
  sky: Location,
  halfWidth: number,
  halfDepth: number,
  panorama: ReturnType<typeof wrapPanorama>['sky'],
) {
  const map = surface(sky)
  const material = new T.ShaderMaterial({
    defines: sky === 'Boardwalk' ? { BEACH: 1 } : {},
    uniforms: {
      surface: { value: map },
      edge: { value: new T.Vector2(halfWidth, halfDepth) },
      ...panorama,
      rows: { value: new T.Vector2(...blendRows[sky]) },
    },
    vertexShader: `
      varying vec3 world;
      void main() {
        world = (modelMatrix * vec4(position, 1.)).xyz;
        gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
      }`,
    fragmentShader: `
      uniform sampler2D surface;
      uniform vec2 edge;
      uniform vec2 rows;
      ${panoramaProjection}
      varying vec3 world;
      void main() {
        vec3 color = texture2D(surface, world.xy / 470.).rgb;
        float outside = length(max(abs(world.xy) - edge, vec2(0.)));
        vec2 uv = panoramaUV(world - cameraPosition);
        float row = (1. - uv.y) * 1024.;
        // Keep the depth surface solid right up to the platform. Only its
        // colour blends, so the underside cannot show through the beach.
        // Solid apron at the deck and between it and the viewer. Clamp
        // it below the painted horizon, even when zoomed all the way out.
        vec2 toEye = cameraPosition.xy / max(length(cameraPosition.xy), 120.);
        float front = dot(world.xy, toEye) - .34 * min(edge.x, edge.y);
        float apron = max(1. - smoothstep(42., 142., outside), smoothstep(-90., 90., front));
        float blend = max(smoothstep(rows.x, rows.y, row), apron * smoothstep(561., 601., row));
        float shadow = 1. - smoothstep(0., 34., outside);
        vec3 distant = scenery(uv);
        #ifdef BEACH
          // Let the surf follow the sand, including the apron around the
          // deck. Keep the edge soft enough to avoid shimmering in Fly.
          vec2 p = world.xy * .032;
          float ripple = sin(p.x + .3*p.y) + sin(p.y + .45*p.x);
          float coast = blend + .15 * blend * (1. - blend) * ripple;
          float foam = 1. - smoothstep(.04, .15, abs(coast - .46));
          distant = mix(distant, vec3(.86, 1., .92), .82 * foam);
          blend = smoothstep(.27, .79, coast);
        #endif
        gl_FragColor = vec4(mix(distant, color * (1. - .46 * shadow), blend), 1.);
        #include <colorspace_fragment>
      }`,
  })
  material.addEventListener('dispose', () => map.dispose())
  const floor = new T.Mesh(new T.PlaneGeometry(120000, 120000), material)
  floor.position.z = -17.5
  floor.renderOrder = -50
  return floor
}
