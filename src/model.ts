export const PITCH = 42
export const GAP = 0.5
export const FLOOR = 9 // measured from foot bottom
export const FOOT = 4.75
export const palette = ['#ff5928', '#b8f343', '#3dd8d1', '#a692ff', '#fb6cac', '#8995ad']
export const names = {
  quarter: 'Quarter pipe',
  corner: 'Bowl corner',
  outer: 'Outer corner',
  bank: 'Bank',
  kicker: 'Kicker',
  stairs: 'Stairs',
  rail: 'Grind rail',
  ledge: 'Grind box',
  funbox: 'Funbox',
  pyramid: 'Pyramid',
  pad: 'Manual pad',
  platform: 'Platform',
  flat: 'Flat tile',
  punji: 'Punji Sticks',
  pavement: 'Broken Pavement',
}
export type Kind = keyof typeof names
export const kinds = Object.keys(names) as Kind[]
export const skies = [
  'Warehouse',
  'Schoolyard',
  'Boardwalk',
  'Red Rock',
  'Area 51',
  'Air Temple',
  'Extinction Event',
  'Sloppy Puppy Slugs',
] as const
export type Sky = (typeof skies)[number]
// Old autosaves, project files and print kits still use these scene IDs.
const retiredSkies = new Map<string, Sky>([
  ['Roswell', 'Area 51'],
  ['Sunset', 'Boardwalk'],
  ['Midnight', 'Warehouse'],
  ['Daybreak', 'Schoolyard'],
])
export const rampLabels = { flow: 'Flow', vert: 'Vert' }
export type Piece = {
  id: string
  kind: Kind
  x: number
  y: number
  turn: number
  length: number
  width: number
  height: number
  steps: number
  handrail?: boolean
  rampProfile?: keyof typeof rampLabels
  coping: boolean
  color: number
}
export type Park = { version: 1; name: string; cols: number; rows: number; sky: Sky; pieces: Piece[] }
export const parkJSON = (park: Park) => JSON.stringify(park, null, 2)
export type Mode = 'orbit' | 'fly' | 'top'
const defaults: Record<Kind, number[]> = {
  quarter: [4, 4, 84, 0],
  corner: [4, 4, 84, 3],
  outer: [4, 4, 84, 2],
  bank: [4, 4, 63, 2],
  kicker: [3, 3, 42, 1],
  stairs: [4, 4, 56, 3],
  rail: [4, 2, 35, 1],
  ledge: [4, 2, 35, 0],
  funbox: [5, 3, 35, 0],
  pyramid: [4, 4, 35, 2],
  pad: [4, 3, 14, 2],
  platform: [3, 3, 56, 5],
  flat: [3, 3, 0, 5],
  punji: [3, 2, 21, 0],
  pavement: [4, 3, 14, 2],
}
let seq = 0
export const uid = () => Date.now().toString(36) + '-' + (++seq).toString(36)
export function create(kind: Kind, x = 0, y = 0, turn = 0, changes: Partial<Piece> = {}): Piece {
  const [length, width, height, color] = defaults[kind]
  return {
    id: uid(),
    kind,
    x,
    y,
    turn,
    length,
    width,
    height,
    color,
    steps: 4,
    coping: false,
    ...(hasCoping(kind) && { rampProfile: 'flow' }),
    ...changes,
  }
}
export const isCorner = (k: Kind) => k === 'corner' || k === 'outer'
export const isSquare = (k: Kind) => isCorner(k) || k === 'pyramid'
export const hasCoping = (k: Kind) => k === 'quarter' || isCorner(k)
export const obstacle = (k: Kind) => ['ledge', 'rail', 'pad'].includes(k)
export const span = (p: Piece) => (p.turn % 2 ? [p.width, p.length] : [p.length, p.width])
export const dims = (p: Piece) => [p.length * PITCH - GAP, p.width * PITCH - GAP]
export const contact = (a: Piece, b: Piece) => {
  const [w, h] = span(a),
    [u, v] = span(b)
  return a.x < b.x + u && b.x < a.x + w && a.y < b.y + v && b.y < a.y + h
}
export function fits(park: Park, p: Piece) {
  const [w, h] = span(p)
  return (
    p.x >= 0 &&
    p.y >= 0 &&
    p.x + w <= park.cols &&
    p.y + h <= park.rows &&
    !park.pieces.some((q) => q.id !== p.id && contact(q, p))
  )
}
export function findSpace(park: Park, p: Piece) {
  let best: Piece | undefined,
    dist = Infinity
  for (let y = 0; y < park.rows; y++)
    for (let x = 0; x < park.cols; x++) {
      const d = Math.hypot(x - p.x, y - p.y)
      if (d < dist && fits(park, { ...p, x, y })) {
        best = { ...p, x, y }
        dist = d
      }
    }
  return best
}
export function limit(p: Piece) {
  if (p.kind === 'flat') return 0
  if (p.kind === 'rail') return 70
  if (p.kind === 'punji' || p.kind === 'pavement') return 28
  if (p.kind === 'pad') return 42
  if (p.kind === 'ledge') return 84
  if (p.kind === 'platform') return 168
  if (p.kind === 'pyramid') return p.length * 14
  return Math.min(168, p.length * 28)
}
export const minLength = (k: Kind) =>
  k === 'flat' || k === 'platform' ? 1 : k === 'funbox' || k === 'pyramid' ? 3 : 2
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x))
export function starter(): Park {
  return {
    version: 1,
    name: 'Warehouse 08',
    sky: 'Warehouse',
    cols: 16,
    rows: 10,
    pieces: [
      create('quarter', 0, 0, 0, { width: 5 }),
      create('bank', 0, 6, 0, { width: 4, height: 63, color: 3 }),
      create('quarter', 12, 5, 2, { width: 5, height: 84, color: 0 }),
      create('stairs', 12, 0, 2, { width: 4, height: 49, color: 2, handrail: true }),
      create('rail', 6, 2, 0, { length: 5, height: 35 }),
      create('funbox', 5, 6, 0, { length: 5, width: 3, height: 35, color: 1 }),
    ],
  }
}
export function bowl(type: 0 | 1 | 2): Park {
  const n = type ? 12 : 8,
    m = type === 2 ? 12 : 8
  const q = (x: number, y: number, t: number) => create('quarter', x, y, t, { color: 2 })
  const pieces = [
    create('corner', 0, 0, 0),
    create('corner', n - 4, 0, 1),
    create('corner', n - 4, m - 4, 2),
    create('corner', 0, m - 4, 3),
  ]
  if (type) pieces.push(q(4, 0, 1), q(4, m - 4, 3))
  if (type === 2) pieces.push(q(0, 4, 0), q(8, 4, 2))
  return {
    version: 1,
    name: ['Round Pool', 'Capsule Bowl', 'Deep End'][type],
    sky: 'Boardwalk',
    cols: n,
    rows: m,
    pieces,
  }
}
export function mini(): Park {
  return {
    version: 1,
    name: 'Mini Ramp',
    sky: 'Schoolyard',
    cols: 12,
    rows: 4,
    pieces: [create('quarter'), create('quarter', 8, 0, 2)],
  }
}

// Presets get fresh IDs on every load. Match the actual design when
// migrating its default scene so edits and existing IDs survive the upgrade.
function matchesLayout(park: Park, preset: Park) {
  // The original demo and Roswell preset shipped with all coping enabled.
  const originalRim = park.pieces.every((p) => p.coping === hasCoping(p.kind))
  return (
    park.name === preset.name &&
    park.cols === preset.cols &&
    park.rows === preset.rows &&
    park.pieces.length === preset.pieces.length &&
    park.pieces.every((piece, i) =>
      Object.entries(piece).every(
        ([key, value]) =>
          key === 'id' ||
          key === 'rampProfile' ||
          (key === 'coping' && originalRim) ||
          value === preset.pieces[i][key as keyof Piece],
      ),
    )
  )
}

// The first build autosaved its demo as soon as the page opened. Upgrade only
// the untouched demo on first visit, never a park loaded from a project file.
export function restorePark(value: unknown): Park {
  const park = parsePark(value)
  const saved = value as { editorRevision?: number; sky: string }
  if (saved.editorRevision || saved.sky !== 'Sunset' || park.name !== 'Rooftop Run') return park
  const demo = starter()
  return matchesLayout(park, { ...demo, name: 'Rooftop Run' })
    ? { ...park, name: demo.name, sky: demo.sky }
    : park
}
export const blank = (): Park => ({ ...starter(), pieces: [], name: 'Untitled Park' })
export function wreckingYard(): Park {
  return {
    version: 1,
    name: 'Wrecking Yard',
    cols: 19,
    rows: 8,
    sky: 'Red Rock',
    pieces: [
      create('quarter', 0, 2),
      create('quarter', 15, 2, 2, { color: 2 }),
      create('pavement', 7, 1),
      create('punji', 8, 5),
      create('kicker', 4, 5, 2),
      create('bank', 11, 4, 0),
    ],
  }
}
function pierPressure(): Park {
  return {
    version: 1,
    name: 'Pier Pressure',
    cols: 20,
    rows: 10,
    sky: 'Boardwalk',
    pieces: [
      create('quarter', 0, 1, 0, { color: 4 }),
      create('quarter', 16, 5, 2, { color: 4 }),
      create('ledge', 5, 6, 0, { length: 6, color: 2 }),
      create('stairs', 16, 0, 2, { height: 42, handrail: true }),
      create('rail', 9, 2, 0, { length: 5 }),
      create('bank', 0, 6, 0, { height: 42 }),
      create('pad', 12, 6, 0, { color: 3 }),
    ],
  }
}
export function everything(): Park {
  // The deck wraps around the top-left platform. Both corners connect
  // to straight sections with the same 3-cell transition and 63 mm rise.
  const bend = { length: 3, width: 3, height: 63 }
  return {
    version: 1,
    name: 'One with everything',
    cols: 22,
    rows: 15,
    sky: 'Air Temple',
    pieces: [
      create('outer', 5, 9, 3, bend),
      create('quarter', 5, 12, 0, bend),
      create('quarter', 3, 9, 3, { ...bend, width: 2 }),
      create('corner', 0, 9, 3, bend),
      create('quarter', 0, 5, 0, { ...bend, width: 4 }),
      create('platform', 0, 12, 0, { length: 5, width: 3, height: 63 }),
      create('bank', 0, 0, 0, { width: 5 }),
      create('kicker', 19, 1, 2),
      create('quarter', 18, 5, 2, { width: 5, color: 4 }),
      create('stairs', 18, 11, 2, { handrail: true }),
      create('pad', 11, 11),
      create('rail', 12, 7, 0, { length: 5 }),
      create('funbox', 5, 4),
      create('ledge', 12, 3),
      create('pavement', 5, 0),
      create('punji', 12, 0),
      create('flat', 8, 12),
      create('pyramid', 8, 7),
    ],
  }
}
export function area51(): Park {
  const cols = 30,
    rows = 20
  const bend = { length: 4, width: 4, height: 98 }
  const pipe = (x: number, y: number, turn: number, width: number) =>
    create('quarter', x, y, turn, { ...bend, width, color: 2 })
  const deck = { length: 3, width: 4, height: bend.height }

  // Follow the rim up the west wall and across the north pockets.
  // The unequal pocket widths offset the two decks by two cells.
  const half = [
    pipe(0, 4, 0, 4),
    pipe(0, 8, 0, 4),
    pipe(0, 12, 0, 4),
    create('corner', 0, 16, 3, bend),
    pipe(4, 16, 3, 5),
    create('corner', 9, 16, 2, bend),
    create('outer', 9, 12, 2, { ...bend, color: 1 }),
    pipe(13, 12, 3, 3),
    pipe(16, 12, 3, 3),
    create('outer', 19, 12, 3, { ...bend, color: 1 }),
    create('corner', 19, 16, 3, bend),
    pipe(23, 16, 3, 3),
    create('corner', 26, 16, 2, bend),
    create('platform', 13, 16, 0, deck),
    create('platform', 16, 16, 0, deck),
  ]
  const opposite = half.map((p) => {
    const [w, h] = span(p)
    return { ...p, id: uid(), x: cols - p.x - w, y: rows - p.y - h, turn: (p.turn + 2) % 4 }
  })
  return { version: 1, name: 'Area 51', sky: 'Area 51', cols, rows, pieces: [...half, ...opposite] }
}
export const presets = [
  ['Warehouse 08', starter],
  ['One with everything', everything],
  ['Area 51', area51],
  ['Wrecking Yard', wreckingYard],
  ['Mini Ramp', mini],
  ['Round Pool', () => bowl(0)],
  ['Capsule Bowl', () => bowl(1)],
  ['Deep End', () => bowl(2)],
  ['Pier Pressure', pierPressure],
  ['Empty grid', blank],
] as const

// Connect the two squares corner to corner for four equal banks and diagonal hips.
export function pyramid(p: Piece) {
  const [l, w] = dims(p)
  const run = l * 0.32
  const ring = (inset: number, z: number): [number, number, number][] => [
    [inset, inset, z],
    [l - inset, inset, z],
    [l - inset, w - inset, z],
    [inset, w - inset, z],
  ]
  return { run, base: ring(0, 0), deck: ring(run, p.height) }
}

// x runs from the high end towards the toe. This exact profile also drives
// the radial bowl cutter and both the print and real-time geometries.
export type Point = [number, number]
export function profile(p: Piece, N = 48): Point[] {
  const [l] = dims(p),
    h = p.height
  const deck = Math.min(42, l / 4)
  if (hasCoping(p.kind)) {
    if (p.rampProfile === 'flow') {
      // Tangent arcs roll the deck into the transition. Aim for a 100 mm
      // riding radius and 6 mm of flat at the toe, leaving room for coping.
      const crest = 2
      const target = Math.max(100 + crest, h)
      const minDeck = 3.5
      const minToe = 0.5
      const run = clamp(Math.sqrt(h * (2 * target - h)), l - 2 * deck, l - minDeck - minToe)
      const start = clamp(l - run - 6, minDeck, deck)
      const radius = (run * run + h * h) / (2 * h) - crest
      const angle = 2 * Math.atan(h / run)
      const steps = Math.ceil((angle * 16) / Math.PI)
      const points: Point[] = [[0, h]]
      for (let i = 0; i < steps; i++) {
        const a = (i * angle) / steps
        points.push([start + crest * Math.sin(a), h - crest * (1 - Math.cos(a))])
      }
      for (let i = 0; i <= N; i++) {
        const a = ((N - i) * angle) / N
        points.push([start + run - radius * Math.sin(a), radius * (1 - Math.cos(a))])
      }
      points.push([l, 0])
      return points
    }
    // The original quarter ellipse meets the deck vertically. Keep its
    // edge sharp for slides, independent of the optional strip on top.
    const run = l - 2 * deck
    const points: Point[] = [[0, h]]
    for (let i = 0; i <= N; i++) {
      const a = (i * Math.PI) / (2 * N)
      points.push([deck + run * (1 - Math.cos(a)), h * (1 - Math.sin(a))])
    }
    points.push([l, 0])
    return points
  }
  if (p.kind === 'bank')
    return [
      [0, h],
      [deck, h],
      [l - 6, 0],
      [l, 0],
    ]
  if (p.kind === 'kicker') {
    return Array.from({ length: N + 1 }, (_, i) => [(l * i) / N, h * (1 - i / N) ** 1.6] as Point)
  }
  if (p.kind === 'stairs') {
    const pts: Point[] = [[0, h]]
    for (let i = 0; i < p.steps; i++) {
      const x = deck + (i * (l - deck)) / p.steps
      pts.push([x, (h * (p.steps - i)) / p.steps], [x, (h * (p.steps - i - 1)) / p.steps])
    }
    return [...pts, [l, 0]]
  }
  if (p.kind === 'funbox')
    return [
      [0, 0],
      [l * 0.32, h],
      [l * 0.68, h],
      [l, 0],
    ]
  if (p.kind === 'platform')
    return [
      [0, h],
      [l, h],
    ]
  return [
    [0, 0],
    [l, 0],
  ]
}
export function feature(p: Piece) {
  const [l, w] = dims(p)
  const width = p.kind === 'ledge' ? Math.min(42, w * 0.66) : w * 0.75
  return { x: 8, y: (w - width) / 2, l: l - 16, w: width, h: p.height }
}
export function parsePark(raw: unknown): Park {
  const p = raw as Omit<Park, 'sky'> & { sky: string; rampProfile?: string }
  const sky = retiredSkies.get(p?.sky) ?? skies.find((name) => name === p?.sky)
  const int = (x: number, a: number, b: number) => Number.isInteger(x) && x >= a && x <= b
  if (
    !p ||
    p.version !== 1 ||
    (p.rampProfile !== undefined && !['smooth', 'classic', 'round-coping'].includes(p.rampProfile)) ||
    typeof p.name !== 'string' ||
    !sky ||
    !Array.isArray(p.pieces) ||
    !int(p.cols, 4, 32) ||
    !int(p.rows, 4, 32) ||
    p.pieces.length > p.cols * p.rows
  )
    throw Error('Invalid sk8finity park')
  const park: Park = {
    version: 1,
    name: p.name.trim().slice(0, 48) || 'New Park',
    cols: p.cols,
    rows: p.rows,
    sky,
    pieces: [],
  }
  for (const q of p.pieces) {
    if (
      !q ||
      !kinds.includes(q.kind) ||
      typeof q.id !== 'string' ||
      q.id.length > 90 ||
      !q.id ||
      park.pieces.some((k) => k.id === q.id) ||
      !int(q.turn, 0, 3) ||
      !int(q.x, 0, 32) ||
      !int(q.y, 0, 32) ||
      !int(q.length, minLength(q.kind), 10) ||
      !int(q.width, 1, 10) ||
      !int(q.color, 0, palette.length - 1) ||
      typeof q.coping !== 'boolean' ||
      (!hasCoping(q.kind) && q.coping) ||
      (q.rampProfile !== undefined &&
        (!hasCoping(q.kind) || (q.rampProfile !== 'flow' && q.rampProfile !== 'vert'))) ||
      (q.handrail !== undefined && (q.kind !== 'stairs' || typeof q.handrail !== 'boolean')) ||
      !int(q.steps, 2, 8) ||
      !int(q.height, q.kind === 'flat' ? 0 : 7, limit(q)) ||
      q.height % 7 !== 0 ||
      (isSquare(q.kind) && q.width !== q.length) ||
      !fits(park, q)
    )
      throw Error('Invalid or overlapping park pieces')
    const { kind, id, x, y, turn, length, width, color, coping, steps, height } = q
    const piece: Piece = { kind, id, x, y, turn, length, width, color, coping, steps, height }
    // Older files used one curve for the whole park. Untagged files and
    // the previous editor's autosaves used the original steep transition.
    if (hasCoping(kind)) piece.rampProfile = q.rampProfile ?? (p.rampProfile === 'smooth' ? 'flow' : 'vert')
    if (q.handrail !== undefined) piece.handrail = q.handrail
    park.pieces.push(piece)
  }
  if (p.sky === 'Roswell') {
    const preset = everything()
    // Original Roswell saves predate the pyramid.
    if (!park.pieces.some((q) => q.kind === 'pyramid'))
      preset.pieces = preset.pieces.filter((q) => q.kind !== 'pyramid')
    if (matchesLayout(park, preset)) park.sky = preset.sky
  }
  return park
}
