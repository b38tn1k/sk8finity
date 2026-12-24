import { canvas, random, wrapPanorama } from './art'
import { painter } from './skylines'

const width = 4096
// Keep the faces and crater below the toolbar at the starting orbit angle.
const skylineOffset = 68
const ink = '#211833'
const bone = '#fff1ba'
type Context = CanvasRenderingContext2D

// The skyline and ground share this one texture. Build it once on scene
// selection, with the animals posed in their own local coordinate systems.
function brushes(c: Context) {
  c.lineJoin = 'round'
  c.lineCap = 'round'
  function shape(fill: string, d: string, outline = 0, stroke = ink) {
    const path = new Path2D(d)
    if (outline) {
      c.lineWidth = outline * 2
      c.strokeStyle = stroke
      c.stroke(path)
    }
    c.fillStyle = fill
    c.fill(path)
  }
  return { ...painter(c), shape }
}

function sky(c: Context) {
  const { band, glow, oval, rect, line, poly, at, shape } = brushes(c)
  const r = random(66)
  band(-skylineOffset, 560, '#141333', '#322050', '#6b3268', '#e64e68', '#ff9253', '#ffdd89')
  band(560, 1024, '#ffdd89', '#f17a65', '#29455b')
  for (let i = 0; i < 420; i++) oval('#fffaca99', r() * width, r() * 345, r() * 1.5)
  glow(618, 515, 312, '#ffe668')
  oval('#fff8b0', 618, 515, 78)
  for (let i = 0; i < 120; i++) {
    const x = 120 + r() * (width - 245),
      y = 285 + r() * 254
    const w = 12 + r() * 105
    const shade = y < 423 ? '#94376688' : '#fc72637a'
    oval(shade, x, y, w, w * 0.044)
    oval(shade, x + w * 0.22, y - 3, w * 0.37, w * 0.072)
    rect('#ffefae77', x - 0.55 * w, y + 3, w, 1.6)
  }

  function meteor(x: number, y: number, size: number) {
    at(x, y, size, () => {
      c.rotate(-0.51)
      glow(0, 0, 114, '#ff582e')
      for (let i = 0; i < 32; i++) {
        const dx = r() * 339,
          dy = (r() - 0.5) * (50 + dx * 0.18)
        rect('#ffeb998c', dx, dy, 6 + r() * 65, 1 + r() * 2)
      }
      shape('#fd4528b0', 'M-10 -19L370 -7 177 0 446 3 13 27Q-39 18 -10 -19')
      shape('#ff8a27', 'M-8 -18L132 -19 77 -13 301 -7 98 3 152 13 1 21Q-32 9 -8 -18')
      shape('#fff581', 'M-5 -16L158 -10 75 -4 230 1 64 9 7 19Q-34 16 -5 -16')
      oval('#fffad6', 0, 0, 20)
      shape('#662439', 'M-14 -8L-5 -14 11 -12 17 -1 10 9 -2 15 -14 9Z')
      shape('#c74727', 'M-5 -14L11 -12 17 -1 3 1 -2 10 -4 0 -13 -4Z')
      line('#ff993a', 2, [-8, -12], [0, -6], [4, -7], [8, 1])
      oval('#fffe9e', -12, -13, 3)
    })
  }
  for (const [x, y, size] of [
    [275, 418, 0.28],
    [846, 361, 0.5],
    [1150, 472, 0.2],
    [1441, 366, 0.41],
    [1955, 430, 0.28],
    [2011, 504, 1],
    [2080, 513, 0.16],
    [2470, 379, 0.48],
    [2840, 449, 0.23],
    [3188, 490, 0.62],
    [3520, 367, 0.36],
    [3780, 453, 0.22],
  ])
    meteor(x, y, size)

  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 44; i++) {
      const x = ((i + r() * 0.6) * width) / 44
      const peak = 491 + r() * 70 + layer * 29
      const size = 65 + r() * 97
      const points = [
        [-1, 636],
        [-0.44, peak + 43],
        [-0.35, peak + 49],
        [-0.06, peak],
        [0.06, peak + 3],
        [0.55, peak + 61],
        [1, 636],
      ]
      around(x, size, (dx) => {
        poly(layer ? '#73506a' : '#ba5b6f', ...points.map(([u, v]): [number, number] => [dx + u * size, v]))
        poly(
          layer ? '#574865' : '#92466a',
          [dx - 0.06 * size, peak],
          [dx + 0.06 * size, peak + 3],
          [dx + 0.55 * size, peak + 61],
          [dx + size, 636],
          [dx, 636],
          [dx + size * 0.12, peak + 46],
        )
      })
    }
  }
  band(541, 651, '#ff916100', '#fa9675bb', '#ffcd94')
}

function eruption(c: Context) {
  const { shape, glow, at, oval, line, poly } = brushes(c)
  const r = random(187)
  at(1856, 512, 1, () => {
    // Backlit ash column, then the incandescent crater and lava channels.
    const plume = Array.from({ length: 95 }, (_, i) => {
      const t = i / 95
      const x = -t * t * 204 + (r() - 0.5) * (12 + 148 * t)
      const y = -28 - t * 184 + (r() - 0.5) * t * 54
      return { x, y, size: 6 + t * (25 + r() * 37) }
    })
    for (const { x, y, size } of plume) oval('#ff6743', x, y + 4, size)
    for (const { x, y, size } of plume) oval('#8c3455', x, y, size)
    for (const { x, y, size } of plume) {
      oval('#542649', x - 3, y - 5, size * 0.86)
      oval('#372045', x - 6, y - 9, size * 0.67)
    }
    glow(0, -8, 153, '#ff4c13')
    shape('#632d4d', 'M-236 122L-130 76 -71 43 -41 2 -19 -4 3 1 16 -6 34 -4 75 40 112 51 146 83 226 117Z')
    shape(
      '#372444',
      'M-195 116L-72 51 -126 97 -26 10 -45 57 0 7 13 50 25 2 61 45 95 61 147 94 75 69 134 105 214 114Z',
    )
    shape('#bf4044', 'M-133 79L-70 42 -41 2 -7 3 -61 38 -41 13 -77 56 -115 76 -96 58Z')
    for (const channel of [
      'M-37 0L-46 17 -59 25 -68 42 -94 58 -101 74 -143 99',
      'M-14 2L-20 23 -14 35 -35 56 -36 70 -43 75 -53 107',
      'M5 2L16 30 38 53 39 67 48 76 46 85 61 109',
      'M27 0L56 32 59 49 85 58 102 79 158 100',
    ]) {
      for (const [i, col] of ['#ff391b80', '#ff491f', '#ffbc36'].entries()) {
        c.lineWidth = [11, 5, 2][i]
        c.strokeStyle = col
        c.stroke(new Path2D(channel))
      }
    }
    for (let i = 0; i < 24; i++) {
      const s = r() > 0.5 ? 1 : -1
      const x = s * r() * 55,
        y = -r() * 70
      poly(i % 3 ? '#ff4d17' : '#ffb52e', [-24, 1], [x, y], [x * 0.5, -12], [24, 1])
    }
    glow(0, -10, 64, '#ffce23')
    oval('#fffca0', 0, 0, 36, 4)
    for (let i = 0; i < 127; i++) {
      const x = (r() - 0.5) * 216,
        y = -r() * 116 + x * x * 0.004
      const size = 0.4 + r() * 2.2
      line(i % 4 ? '#ffb331' : '#fff8b9', size, [x, y], [x + x * 0.04, y + size * 2])
    }
  })
}

// Repeat objects that straddle the back of the dome on its opposite edge.
// The same seed is replayed for both fragments of a tree or fern.
function around(x: number, radius: number, draw: (x: number) => void) {
  draw(x)
  if (x < radius) draw(x + width)
  if (x + radius > width) draw(x - width)
}

function jungle(c: Context) {
  const { at, line, poly, oval, shape, glow, rect, band } = brushes(c)
  const r = random(881)

  function palm(x: number, y: number, scale: number) {
    const tilt = r() * 0.6 - 0.3
    const leaves = Array.from({ length: 11 }, () => 0.7 + r() * 0.55)
    const vines = Array.from({ length: 3 }, () => 42 + r() * 82)
    around(x, 220 * scale, (u) =>
      at(u, y, scale, () => {
        c.rotate(tilt)
        shape('#152c39', 'M-14 8Q-6 -97 -24 -171L-14 -174Q8 -79 11 8Z')
        shape('#ba6746', 'M-14 0Q-7 -104 -24 -170L-20 -170Q0 -105 -14 0')
        for (let i = 0; i < 14; i++)
          line('#494039', 3, [-6 - i * i * 0.06, -i * 12 - 6], [8 - i * i * 0.09, -i * 12 - 12])
        c.translate(-19, -167)
        for (const [i, s] of leaves.entries()) {
          c.save()
          c.scale(i % 2 ? -1 : 1, 1)
          c.rotate(-1.35 + i * 0.2)
          c.scale(s, s)
          shape(
            i % 3 ? '#103c41' : '#1d5650',
            'M0 0Q49 -38 99 37L75 21 68 8 70 20 51 12 43 1 44 11 31 8 25 0 25 6Z',
          )
          shape(i % 2 ? '#7caf50' : '#36805b', 'M0 0Q49 -38 99 37Q56 -18 0 0')
          c.restore()
        }
        for (const [i, length] of vines.entries()) {
          const dx = 26 * i - 29
          line('#133841', 2, [dx, -4], [dx - 4, length * 0.42], [dx + 5, length * 0.79], [dx + 2, length])
          for (let j = 0; j < 6; j++) oval('#2b6743', dx - 3 + j * 0.9, 9 + j * length * 0.14, 4, 7)
        }
      }),
    )
  }

  function falls(x: number, y: number, size: number) {
    at(x, y, size, () => {
      shape('#275264', 'M-170 182L-147 62 -85 43 -72 -4 78 -2 91 48 126 62 146 185Z')
      for (let i = -5; i < 6; i++) {
        const a = i * 15
        poly(
          i % 2 ? '#453957' : '#553c53',
          [a - 8, 0],
          [a + 9, 0],
          [a + 5, 50 + r() * 73],
          [a - 13, 54 + r() * 71],
        )
        oval('#266357', a, -2, 18, 12 + r() * 11)
        oval('#719344', a, -11, 18, 6 + r() * 9)
      }
      for (const a of [-39, -16, 31]) {
        const w = a === -16 ? 20 : 11
        const h = 180
        poly('#59c6b9', [a, 0], [a + w, 0], [a + w + 7, h], [a - 3, h])
        for (let j = 0; j < 16; j++) rect('#cbfff3a8', a + r() * w, r() * 119, 1 + r() * 4, 11 + r() * 44)
        line('#eaffcf', 3, [a - 2, 1], [a + w, 1], [a + w + 1, 13])
      }
      glow(0, 124, 91, '#c9fff8')
    })
  }

  function fern(x: number, y: number, scale: number, seed: number) {
    at(x, y, scale, () => {
      const rand = random(seed)
      for (let j = -4; j <= 4; j++) {
        c.save()
        c.rotate(j * 0.34)
        const s = 0.55 + rand() * 0.63
        c.scale(s, s)
        shape(j % 2 ? '#216951' : '#173f41', 'M0 0Q-18 -29 1 -62Q21 -29 0 0')
        shape(j % 2 ? '#8eb946' : '#44934b', 'M0 0L1 -62Q22 -28 0 0')
        if (j % 2) line('#c1d952', 1, [0, -9], [1, -60])
        c.restore()
      }
      if (seed % 3 === 0) {
        for (let j = -1; j <= 1; j++) {
          const a = j * 10
          line('#a5c834', 2, [0, 0], [a, -31])
          poly('#ff5542', [a, -23], [a - 9, -33], [a - 1, -32], [a + 3, -47], [a + 6, -35], [a + 10, -37])
          oval('#ffd43d', a, -31, 3)
        }
      }
    })
  }

  function valley() {
    for (let layer = 0; layer < 3; layer++) {
      const shade = ['#435466', '#25535a', '#174347'][layer]
      for (let i = 0; i < 170; i++) {
        const x = (i * width) / 170
        const y = 587 + layer * 29 + Math.cos((x / width) * Math.PI * 14) * 14 + r() * 18
        const size = 26 + r() * 26
        around(x, 60, (u) => {
          oval(shade, u, y, size, size * 0.65)
          rect(shade, u - size, y, size * 2, 700 - y)
        })
      }
      if (!layer) {
        falls(265, 497, 1.2)
        falls(1014, 493, 1.35)
        falls(2530, 503, 1.24)
        falls(3350, 515, 1)
      }
      band(592 + layer * 22, 706, '#67efc400', '#7eebbd')
    }
    for (const [x, y, s] of [
      [80, 620, 1],
      [390, 625, 0.76],
      [900, 645, 0.88],
      [1305, 660, 1.37],
      [1430, 640, 0.9],
      [2380, 654, 1.2],
      [2690, 635, 0.9],
      [2785, 644, 1.37],
      [3240, 639, 0.67],
      [3470, 637, 1],
      [3920, 646, 1.3],
      [4025, 650, 0.72],
    ])
      palm(x, y, s)
    for (const x of [185, 485, 835, 1090, 1490, 1770, 1948, 2000, 2310, 2590, 3090, 3200, 3505, 3860])
      palm(x, 633, 0.25 + r() * 0.18)
    for (let i = 0; i < 48; i++) {
      const x = (i * width) / 48 + 25
      around(x, 80, (u) => fern(u, 650, 0.95, i + 24))
    }
    band(641, 723, '#10383b00', '#10383b', '#174046')
  }

  function river() {
    for (let i = 0; i < 85; i++) {
      const x = (i * width) / 85,
        y = 674 + r() * 16
      const size = 0.5 + r() * 0.52
      around(x, 80, (u) => fern(u, y, size, i))
    }
    band(687, 1024, '#26746a', '#19555a', '#19555a', '#19555a')
    for (let i = 0; i < 720; i++) {
      const x = r() * width,
        y = 687 + r() * 130
      const w = 6 + r() * 65
      const h = 1 + r() * 2
      around(x, 80, (u) => rect(i % 3 ? '#55d1af52' : '#102a3d5c', u, y, w, h))
    }
    for (let i = 0; i < 48; i++) {
      const x = 52 + r() * (width - 104),
        y = 694 + r() * 37
      const w = 11 + r() * 23
      oval('#173f42', x, y + 3, w, 4)
      oval('#72ad46', x, y, w, 3)
      if (i % 4 === 0) {
        poly(
          '#ffa188',
          [x - 9, y - 9],
          [x - 3, y - 6],
          [x, y - 13],
          [x + 4, y - 6],
          [x + 10, y - 8],
          [x + 4, y],
          [x - 3, y],
        )
        oval('#ffe269', x, y - 4, 3)
      }
    }
  }
  return { valley, river }
}

function animals(c: Context) {
  const { at, shape, line, poly, oval } = brushes(c)
  function eye(x: number, y: number, size: number) {
    oval(ink, x, y, size * 1.55, size * 1.3)
    oval('#ffc528', x, y, size)
    oval(ink, x + size * 0.22, y, size * 0.32, size * 0.93)
    oval('#fffade', x - size * 0.26, y - size * 0.44, size * 0.32)
  }

  function rex() {
    // Two jaws with independently spaced teeth, throat and tongue.
    shape('#402039', 'M-36 16L23 14 125 40 53 46 93 86 123 93 62 93 5 75Z', 3)
    shape('#a92f42', 'M29 36Q62 57 74 87L36 79Z')
    shape('#fb6852', 'M34 68Q60 60 82 79L120 91Q65 98 34 68')
    for (let i = 0; i < 12; i++) {
      const x = 39 + i * 7.6,
        y = 42 + 0.045 * i * i
      poly(bone, [x, y - 3], [x + 7, y - 3], [x + 2, y + (i % 3 ? 11 : 15)])
      const a = 47 + i * 6.3,
        b = 72 + i * 1.96
      poly(bone, [a, b], [a + 4, b - (i % 2 ? 9 : 13)], [a + 6, b + 2])
    }
    shape(
      '#637e3a',
      'M-306 92Q-195 81 -150 50Q-111 26 -80 28L-41 4 -11 0 15 -5 36 1 48 -2 60 4 112 8 133 19 135 37 126 46 107 44 97 41 72 42 51 37 31 43 26 53 45 71 95 85 121 87 112 100 91 104 55 96 22 96Q14 144 -41 167L-92 161 -110 139Q-139 134 -161 105Q-263 107 -306 92Z',
      4,
    )
    shape(
      '#c0bf53',
      'M-258 91Q-180 80 -148 52L-83 32 -40 5 -12 2 19 -3 36 5 49 1 59 8 111 10 132 20 122 27 87 19 60 23 48 17 19 28 2 20 -33 28 -55 20 -72 44 -108 47 -140 69Z',
    )
    shape(
      '#23504a',
      'M-264 96L-165 83 -117 69 -105 52 -90 77 -48 53 -64 79 -35 76 -4 52 8 92 -3 112 -39 143 -92 149 -150 104Z',
    )
    shape(
      '#eab457',
      'M17 41L25 58 42 75 98 88 119 90 109 99 93 101 55 93 21 93Q10 132 -27 149L-54 151 -2 101 -10 85 13 84 -1 69Z',
    )
    shape('#fbdb79', 'M29 79L99 90 118 89 107 96 78 94 46 87Z')
    shape('#335641', 'M-30 17L3 19 10 36 -1 50 -6 31 -25 43 -11 28ZM50 32L63 19 94 26 99 37 73 39Z')
    shape(ink, 'M15 10L46 16 34 28 24 25Z')
    eye(33, 19, 5)
    shape('#ffe171', 'M12 9L18 1 46 10 52 17Z')
    oval(ink, 115, 24, 5, 3)
    for (let i = 0; i < 5; i++) oval('#eed173', 74 + 10 * i, 32 + (i % 2) * 3, 2)
    for (const [x, y] of [
      [-146, 50],
      [-119, 37],
      [-89, 30],
      [-65, 21],
      [-39, 6],
    ])
      poly('#254243', [x, y], [x + 16, y - 5], [x + 13, y + 18], [x + 6, y + 30])
    shape('#366247', 'M-123 78Q-88 44 -57 104L-75 146 -107 165 -88 195 -118 201 -149 153 -130 129Z', 3)
    shape('#7e9e42', 'M-118 74Q-81 59 -64 104L-77 120 -95 92 -132 108Z')
    shape(
      '#53753e',
      'M-25 119L10 134 38 126 52 135 51 149 45 140 38 141 42 151 33 145 31 137 8 148 -23 137Z',
      3,
    )
    line('#ffd070', 3, [-24, 120], [10, 135], [36, 127], [47, 133])
    line('#ffdd74', 3, [-78, 27], [-40, 3], [-17, 0], [10, -4])
  }

  function legs(back: number, front: number, ground: number, color: string) {
    for (const x of [back, front]) {
      at(x, ground, 1, () => {
        shape(color, 'M-24 -64L18 -55 23 -37 12 -12 28 -6 28 0 -11 0 -15 -26 -27 -42Z', 3)
        for (let i = 0; i < 3; i++) oval('#e5c778', 8 + i * 8, -3, 3.5, 3)
      })
    }
  }
  function triceratops() {
    legs(-27, 77, 99, '#294053')
    shape('#2b8777', 'M-67 -22Q54 -88 111 -18Q142 8 212 34Q145 34 102 22Q64 71 -32 41Z', 4)
    shape('#70c773', 'M-49 -25Q43 -78 111 -16L92 -18 79 -30 69 -16 42 -34 23 -13 -1 -22 -12 -9Z')
    legs(2, 108, 105, '#2c6968')
    shape(
      '#235369',
      'M-82 -47L-74 -78 -54 -67 -40 -88 -19 -71 -3 -80 10 -61 26 -61 26 -35 41 -23 29 -6 33 9 12 25 9 40 -18 54 -57 35Z',
      4,
    )
    shape(
      '#ff9237',
      'M-71 -65L-52 -55 -39 -78 -22 -61 -6 -71 4 -51 19 -53 16 -31 33 -22 18 -9 25 7 3 17 4 34 -22 40Z',
    )
    shape('#944047', 'M-63 -50L-39 -65 -15 -54 5 -38 16 -21 8 7 -18 34Z')
    for (let i = 0; i < 6; i++) oval('#ffe176', -38 + Math.sin(i * 0.4) * 36, -48 + 13 * i, 5, 7)
    shape(bone, 'M-79 -15L-144 -57Q-122 -20 -77 0Z', 2)
    shape('#408f74', 'M-82 -24L-53 -37 -26 -14 -18 16 -32 37 -57 40 -84 57 -117 49 -110 25 -93 9Z', 4)
    shape('#79bc66', 'M-53 -30L-103 22 -111 36 -76 17 -54 16 -40 2Z')
    shape('#e5b25b', 'M-108 41L-77 43 -43 22 -64 46 -88 58 -112 50Z')
    shape(bone, 'M-63 -7Q-96 -20 -121 -76Q-116 -19 -72 2Z', 2.8)
    shape('#dceeb7', 'M-112 30L-130 -4 -97 24Z', 2)
    shape('#301f36', 'M-116 31L-97 39 -109 43 -115 56 -122 49Z')
    eye(-67, 8, 4.5)
    oval(ink, -95, 26, 3)
  }

  function stegosaurus() {
    legs(-61, 78, 97, '#383a53')
    // Paired plates follow the arched spine, tapering down to the tail spikes.
    for (let i = 0; i < 13; i++) {
      const x = -127 + i * 20,
        t = (i - 6) / 6
      at(x, 18 - 67 * (1 - t * t), 1 - 0.62 * Math.abs(t), () => {
        c.rotate(t * 1.08)
        shape(i % 2 ? '#d64935' : '#ee672b', 'M-13 13L-24 -16 -11 -49 11 -39 20 -8 13 14Z', 3)
        shape('#ffc946', 'M-21 -11L-11 -47 11 -38 14 -27 -8 -33Z')
        line('#993343', 3, [-4, -23], [3, 9])
      })
    }
    for (let i = 0; i < 2; i++) {
      const x = 159 + 21 * i,
        y = 16 - 9 * i
      poly(bone, [x, y], [x + 5, y - 43], [x + 11, y])
      poly(bone, [x, y], [x + 36, y + 12], [x + 8, y - 5])
    }
    shape(
      '#449b89',
      'M-179 36L-115 5Q-56 -72 18 -50Q75 -44 128 13Q165 21 210 -7Q175 49 91 37Q-21 77 -111 36L-154 51 -183 50Z',
      4,
    )
    shape(
      '#aed15e',
      'M-168 35L-116 9Q-63 -65 20 -46Q80 -32 116 6L81 -5 44 -29 30 -12 9 -31 -11 -13 -32 -27 -54 -4 -63 -14 -99 12Z',
    )
    shape('#dfc778', 'M-183 43L-150 43 -118 25 -51 32 64 33Q-18 69 -111 32L-156 49 -179 49Z')
    legs(-87, 52, 103, '#328377')
    for (let i = 0; i < 7; i++) oval('#216465', -70 + 20 * i, 10 + Math.sin(i) * 6, 6)
    eye(-152, 33, 3.5)
    oval(ink, -173, 40, 2)
  }

  function ankylosaurus() {
    legs(-99, 34, 85, '#393258')
    shape(
      '#467c99',
      'M-163 23L-106 -19Q-31 -65 64 -25Q113 -7 141 23Q180 26 210 -6L227 1Q187 54 118 42Q17 75 -114 42L-161 42Z',
      4,
    )
    shape('#5ba2a1', 'M189 1L199 -19 222 -28 247 -16 254 1 239 13 213 17Z', 4)
    shape('#b6d59c', 'M193 1L202 -18 224 -25 245 -13 220 -10 216 3Z')
    legs(-75, 60, 92, '#3b657e')
    for (let row = 0; row < 3; row++) {
      for (let i = -5; i <= 5; i++) {
        const x = 21 * i + row * 6,
          y = -39 + 0.0039 * x * x + row * 19
        at(x, y, 1, () => {
          shape('#678c9b', 'M-11 3L-9 -8 0 -14 12 -9 13 4 0 10Z', 2)
          shape('#99ccb1', 'M-10 0L-7 -9 0 -12 11 -7 0 -5Z')
          if (row !== 1) poly('#ffe9ae', [-7, 1], [i * 2 - 5, -24 + row * 5], [6, -3], [-2, 3])
        })
      }
    }
    shape('#538f92', 'M-170 20L-144 -6 -109 -10 -93 8 -107 34 -141 48 -172 40Z', 3)
    shape(bone, 'M-128 4L-100 -25 -111 9ZM-113 24L-87 12 -105 30Z', 2)
    shape('#dfb574', 'M-166 33L-111 27 -142 44 -167 40Z')
    eye(-141, 13, 4)
    oval(ink, -164, 25, 3)
  }

  function pterosaur() {
    // Swept membranes, long crest, split beak and trailing feet.
    shape('#8d3850', 'M-16 -1L12 -43 85 -62 37 -34 14 9Z', 3)
    shape('#ff9941', 'M-8 -4L13 -41 77 -59 21 -34 12 -10Z')
    line(ink, 4, [-9, 12], [-39, 23], [-50, 22])
    line(ink, 4, [-5, 16], [-25, 32], [-39, 35])
    shape('#9b3446', 'M-28 10L17 -9 27 -22 4 -38 38 -29 50 -17 90 -2 44 -10 79 4 32 -6 19 12 -13 21Z', 3)
    shape('#ffb33e', 'M44 -18L86 -3 48 -11 31 -9 42 -4 27 -4 9 13 -19 18 21 -10 36 -9Z')
    eye(37, -19, 3)
    shape('#d84c34', 'M16 2L-36 -44 -118 -50 -57 -24Q-40 -18 -40 -4Q-25 -9 -18 12Z', 3)
    shape('#ffab36', 'M11 1L-36 -42 -108 -49 -43 -32 -28 -16Z')
    line('#943349', 3, [-36, -34], [-39, -11])
  }

  function archaeopteryx() {
    // Tapered two-sided tail fan and overlapping flight feathers.
    shape('#164163', 'M11 -3L44 -60 123 -81 99 -58 69 -43 48 -9 30 10Z', 3)
    shape('#53c99f', 'M14 -3L46 -57 106 -74 76 -56 90 -58 58 -43 70 -46 41 -14Z')
    shape('#194360', 'M-28 1Q-91 42 -172 28Q-123 85 -12 24Z', 3)
    for (let i = 0; i < 12; i++) {
      const t = i / 12
      const x = -38 - t * 115,
        y = 19 + 52 * t - 36 * t * t
      poly(
        i > 8 ? '#ff9840' : '#36b8a8',
        [x, y],
        [x - 23, y - 7],
        [x - 12, y + 1],
        [x - 20, y + 9],
        [x, y + 5],
      )
    }
    line('#ffcc59', 2, [-22, 10], [-75, 31], [-121, 41], [-154, 35])
    for (const x of [-37, -7]) {
      line(ink, 6, [x + 14, 16], [x + 21, 29], [x, 47], [x + 11, 47])
      line('#ffa32b', 3, [x + 14, 16], [x + 21, 29], [x, 47], [x + 11, 47])
    }
    shape(
      '#f46725',
      'M-52 15L-5 -12 35 -17 48 -44 63 -53 82 -47 86 -39 111 -31 86 -26 102 -20 77 -23 59 -17 49 12 16 28 -24 26Z',
      3,
    )
    shape('#ffcd4f', 'M-27 21Q36 32 47 -5L60 -25 84 -31 102 -31 78 -26 55 -13 49 9 19 25Z')
    shape('#c52734', 'M41 -26L36 -37 48 -35 36 -48 51 -43 41 -57 60 -51 56 -61 81 -47 54 -40Z')
    eye(71, -41, 4)
    for (let j = 0; j < 3; j++) poly(bone, [83 + 5 * j, -32], [86 + 5 * j, -32], [85 + 5 * j, -28])
    for (let i = 0; i < 11; i++) {
      at(15 - i * 5, 5 - i * 2, 1 - i * 0.022, () => {
        c.rotate(-0.26 - i * 0.103)
        shape('#207596', 'M-9 0L-7 -84 -1 -113Q15 -101 11 -36L8 3Z', 2)
        shape('#4edde0', 'M-6 -69L-1 -108 2 -83 0 -40Z')
        shape(i % 2 ? '#ffba24' : '#ff6d2c', 'M-9 1L-7 -57 1 -47 9 -54 11 -17 9 2Z')
      })
    }
    shape(
      '#d52b35',
      'M-52 -28L-37 -34 -18 -51 5 -48 15 -26 28 -1 7 13 -13 12 -3 4 -24 4 -13 -3 -34 -4 -26 -13 -55 -14 -42 -21Z',
    )
    line('#ffaf3a', 3, [4, -49], [11, -57], [7, -66])
    line(ink, 2, [9, -46], [19, -55], [17, -62])
  }

  function sauropod() {
    shape(
      '#2c4857',
      'M-168 49Q-114 42 -57 7Q-22 -15 23 4C42 -42 26 -144 80 -140L101 -133 100 -122 79 -120C50 -93 84 12 51 33L45 78 24 78 23 41 -24 42 -38 82 -54 82 -49 32Q-104 55 -168 49',
    )
    shape(
      '#de8859',
      'M-138 46L-53 7Q-22 -12 24 5C41 -32 28 -131 79 -140L94 -133 73 -131C36 -109 58 -12 31 15Q-22 -4 -49 14Z',
    )
    oval(bone, 83, -132, 1.5)
  }

  at(553, 585, 0.95, sauropod)
  at(735, 601, 0.61, sauropod)
  at(1618, 488, 1, rex)
  at(2194, 563, 1.04, triceratops)
  at(2980, 574, 1, stegosaurus)
  at(3650, 570, 1.08, ankylosaurus)
  for (const [x, y, s] of [
    [134, 506, 0.48],
    [426, 399, 0.53],
    [555, 373, 0.28],
    [1066, 394, 0.37],
    [1514, 463, 0.44],
    [1782, 500, 0.29],
    [2096, 464, 0.27],
    [2511, 446, 0.68],
    [2865, 474, 0.42],
    [2949, 408, 0.25],
    [3124, 420, 0.44],
    [3692, 437, 0.38],
    [3802, 413, 0.24],
  ])
    at(x, y, s, pterosaur)
  at(1154, 544, 0.9, archaeopteryx)
  at(3936, 525, 0.55, () => {
    c.scale(-1, 1)
    archaeopteryx()
  })
}

export function extinction() {
  const c = canvas(width, 1024)
  c.translate(0, skylineOffset)
  sky(c)
  eruption(c)
  const plants = jungle(c)
  plants.valley()
  animals(c)
  plants.river()
  return wrapPanorama(c)
}

// Basalt paving edged in lava. Tracks run around the empty margin outside
// the skateable grid and never enter a printable mesh.
export function lavaDeck(c: Context) {
  const { shape, at, rect, line } = brushes(c)
  const r = random(39)
  rect('#302436', 0, 0, 1024, 768)
  for (let y = 0; y < 768; y += 64) {
    for (let x = 0; x < 1024; x += 64) {
      rect(r() < 0.5 ? '#514454' : '#473d50', x + 1, y + 1, 61, 61)
      rect('#79616a', x + 2, y + 1, 59, 2)
    }
  }
  for (const [x, y, angle, length] of [
    [0, 0, 0, 1024],
    [1024, 0, 1, 768],
    [1024, 768, 2, 1024],
    [0, 768, 3, 768],
  ]) {
    at(x, y, 1, () => {
      c.rotate((angle * Math.PI) / 2)
      rect('#211c33', 0, 0, length, 21)
      rect('#ff4816', 0, 6, length, 10)
      rect('#ffbf3f', 0, 8, length, 4)
      for (let i = 0; i < length; i += 64) {
        const y = 8 + r() * 7
        line('#742934', 5, [i, 13], [i + 28, y], [i + 34, y + 9], [i + 48, 22])
        line('#ff9d33', 2, [i, 13], [i + 28, y], [i + 34, y + 9], [i + 48, 22])
      }
      for (let i = 0; i < 4; i++) {
        const x = length * 0.5 + 66 * (i - 1.5)
        at(x, 51 + (i % 2 ? -8 : 8), 0.87, () => {
          c.rotate(Math.PI / 2 + (i % 2 ? 0.16 : -0.16))
          shape('#d49454', 'M-8 9L-19 -11 -7 -5 -3 0 1 -25 6 -3 21 -13 10 8 8 13 2 15 -6 13Z')
        })
      }
    })
  }
}
