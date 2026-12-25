import { useId, useMemo, useRef, useState } from 'react'
import { ArrowDownRight, ArrowRight, Check, Grid2X2, MousePointer2, Plus } from 'lucide-react'
import { stairRail } from './handrail'
import { Dialog } from './dialogs'
import {
  clamp,
  isCorner,
  palette,
  parsePark,
  PITCH,
  presets,
  pyramid,
  skies,
  span,
  type Park,
  type Piece,
  type Sky,
} from './model'
import { extent, outside, sizes, starterLine, minimumColumns, type Line } from './park-setup'

type Props = { park: Park; apply: (next: Park, reset: boolean) => void; close: () => void }
const lines = [
  ['empty', 'Empty grid'],
  ['rail', 'Rail run'],
  ['funbox', 'Funbox run'],
] as const

// Local X runs from a ramp's deck to its toe. Rotate around the centre
// of the footprint just as the editor does, with board Y increasing up.
function PlanPiece({ p, invalid }: { p: Piece; invalid: boolean }) {
  const [a, b] = span(p),
    l = p.length,
    w = p.width
  const color = invalid ? '#ff6252' : palette[p.color]
  const rail = p.handrail && stairRail(p)
  const hip = p.kind === 'pyramid' ? pyramid(p).run / PITCH : 0
  return (
    <g
      transform={`translate(${p.x + a / 2} ${p.y + b / 2}) rotate(${p.turn * 90}) translate(${-l / 2} ${-w / 2})`}
      stroke={color}
      fill="none"
      strokeWidth=".095"
    >
      <rect
        x=".085"
        y=".085"
        width={l - 0.17}
        height={w - 0.17}
        rx=".14"
        fill={color}
        fillOpacity={invalid ? 0.65 : 0.3}
      />
      {isCorner(p.kind) ? (
        <g transform={p.kind === 'outer' ? `rotate(180 ${l / 2} ${w / 2})` : undefined}>
          {[0.32, 0.54, 0.75].map((r) => (
            <path
              key={r}
              strokeWidth={(p.kind === 'outer' ? r === 0.32 : r === 0.75) ? 0.23 : undefined}
              d={`M${l * (1 - r)},${w} A${l * r},${w * r} 0 0 1 ${l},${w * (1 - r)}`}
            />
          ))}
        </g>
      ) : p.kind === 'rail' ? (
        <path strokeWidth=".32" d={`M.28 ${w / 2} H${l - 0.28}`} />
      ) : p.kind === 'pyramid' ? (
        <>
          {[0, 90, 180, 270].map((angle) => (
            <path key={angle} transform={`rotate(${angle} ${l / 2} ${w / 2})`} d={`M.13 .13 L${hip} ${hip}`} />
          ))}
          <rect x={hip} y={hip} width={l - 2 * hip} height={w - 2 * hip} fill={color} fillOpacity=".55" />
        </>
      ) : p.kind === 'funbox' ? (
        <>
          <rect x={l * 0.33} y=".15" width={l * 0.34} height={w - 0.3} fill={color} fillOpacity=".55" />
        </>
      ) : p.kind === 'punji' ? (
        Array.from({ length: p.width * p.length }, (_, i) => (
          <circle key={i} cx={(i % l) + 0.5} cy={Math.floor(i / l) + 0.5} r=".19" fill={color} />
        ))
      ) : p.kind === 'pavement' ? (
        <path strokeWidth=".23" d={`M${l * 0.45} 0 l.5 ${w * 0.3} -.8 ${w * 0.34} .63 ${w * 0.36}`} />
      ) : (
        <>
          <path strokeWidth=".32" d={`M.31 .18 V${w - 0.18}`} />
          {Array.from({ length: p.kind === 'stairs' ? p.steps : 3 }, (_, i) => (
            <line
              key={i}
              x1={((i + 1) * l) / (p.kind === 'stairs' ? p.steps + 1 : 4)}
              x2={((i + 1) * l) / (p.kind === 'stairs' ? p.steps + 1 : 4)}
              y1=".18"
              y2={w - 0.18}
              opacity=".75"
            />
          ))}
          {rail && (
            <path
              stroke={invalid ? color : '#ffac22'}
              strokeWidth=".19"
              d={`M${rail.outline[0][0] / PITCH} ${rail.center / PITCH} h${rail.size[0] / PITCH}`}
            />
          )}
        </>
      )}
    </g>
  )
}

type MapProps = {
  cols: number
  rows: number
  pieces: Piece[]
  resize?: (cols: number, rows: number) => void
}
function Plan({ cols, rows, pieces, resize }: MapProps) {
  const id = useId()
  const [drag, setDrag] = useState<{
    x: number
    y: number
    cols: number
    rows: number
    pitch: number
    left: number
    top: number
  } | null>(null)
  const bounds = extent(pieces)
  const W = 360,
    H = resize ? 208 : 160
  const maxX = Math.max(cols, bounds.cols),
    maxY = Math.max(rows, bounds.rows)
  const pitch = Math.min(
    resize ? 12 : 32,
    (W - (resize ? 52 : 32)) / maxX,
    (H - (resize ? 48 : 26)) / maxY,
  )
  const width = cols * pitch,
    height = rows * pitch
  // Anchor the far corner while dragging. Pan at the edges and re-centre
  // on release, including when an existing piece extends past the grid.
  const x = drag ? Math.min(drag.left, W - 22 - maxX * pitch) : (W - maxX * pitch) / 2
  const y = drag ? clamp(drag.top + height, 22 + maxY * pitch, H - 22) : (H + maxY * pitch) / 2
  const overflow = cols < bounds.cols || rows < bounds.rows
  const ink = overflow ? '#ff7c69' : '#c3fa39'
  const change = (a: number, b: number) => resize?.(clamp(a, 4, 32), clamp(b, 4, 32))
  return (
    <svg
      className="park-plan"
      viewBox={`0 0 ${W} ${H}`}
      role={resize ? 'group' : 'img'}
      aria-label={`${cols} by ${rows} grid with ${pieces.length} pieces`}
    >
      <defs>
        <pattern id={id + 'grid'} width={pitch} height={pitch} x={x} y={y} patternUnits="userSpaceOnUse">
          <path
            d={`M0 ${pitch} V0 H${pitch}`}
            stroke="#818d9b"
            strokeWidth="1"
            fill="none"
            opacity=".78"
          />
        </pattern>
        <pattern id={id + 'dot'} width={pitch} height={pitch} x={x} y={y} patternUnits="userSpaceOnUse">
          <circle cx={pitch / 2} cy={pitch / 2} r=".8" fill="#494e5c" />
        </pattern>
      </defs>
      <rect width={W} height={H} fill={`url(#${id}dot)`} />
      <rect x={x} y={y - height} width={width} height={height} fill="#252c34" />
      <rect x={x} y={y - height} width={width} height={height} fill={`url(#${id}grid)`} />
      <g transform={`translate(${x} ${y}) scale(${pitch} ${-pitch})`}>
        {pieces.map((p) => (
          <PlanPiece key={p.id} p={p} invalid={outside(p, { cols, rows })} />
        ))}
      </g>
      <rect
        x={x}
        y={y - height}
        width={width}
        height={height}
        rx="1"
        fill="none"
        stroke={resize ? ink : '#939bb2'}
        strokeWidth="1.4"
      />
      {resize && (
        <>
          <text x={x + width / 2} y={y - height - 9} textAnchor="middle">
            {cols}
          </text>
          <text x={x - 14} y={y - height / 2 + 3} textAnchor="middle">
            {rows}
          </text>
          <g
            className="grid-handle"
            transform={`translate(${x + width} ${y})`}
            tabIndex={0}
            role="button"
            aria-label="Resize grid. Drag or use arrow keys"
            onKeyDown={(e) => {
              const key = e.key
              if (!['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(key)) return
              e.preventDefault()
              change(
                cols + Number(key === 'ArrowRight') - Number(key === 'ArrowLeft'),
                rows + Number(key === 'ArrowDown') - Number(key === 'ArrowUp'),
              )
            }}
            onPointerDown={(e) => {
              e.preventDefault()
              e.currentTarget.setPointerCapture(e.pointerId)
              const scale = e.currentTarget.getScreenCTM()?.a ?? 1
              setDrag({
                x: e.clientX,
                y: e.clientY,
                cols,
                rows,
                pitch: pitch * scale,
                left: x,
                top: y - height,
              })
            }}
            onPointerMove={(e) => {
              const d = drag
              if (!d || !e.currentTarget.hasPointerCapture(e.pointerId)) return
              change(
                d.cols + Math.round((e.clientX - d.x) / d.pitch),
                d.rows + Math.round((e.clientY - d.y) / d.pitch),
              )
            }}
            onLostPointerCapture={() => setDrag(null)}
          >
            <rect x="-20" y="-20" width="40" height="40" fill="transparent" />
            <rect x="-11" y="-11" width="22" height="22" rx="4" fill={ink} />
            <ArrowDownRight x="-8" y="-8" width="16" height="16" color="#131820" strokeWidth="3" />
          </g>
        </>
      )}
    </svg>
  )
}

export function ParkDialog({ park, fresh, apply, close }: Props & { fresh: boolean }) {
  const [name, setName] = useState(fresh ? 'Untitled Park' : park.name)
  const [sky, setSky] = useState<Sky>(fresh ? 'Warehouse' : park.sky)
  const [cols, setCols] = useState<number>(fresh ? sizes[0][1] : park.cols)
  const [rows, setRows] = useState<number>(fresh ? sizes[0][2] : park.rows)
  const [line, setLine] = useState<Line>('empty')
  const [custom, setCustom] = useState(!sizes.some(([, a, b]) => a === cols && b === rows))
  const input = useRef<HTMLInputElement>(null)
  const valid = [cols, rows].every((v) => Number.isInteger(v) && v >= 4 && v <= 32)
  const a = clamp(Math.round(cols), 4, 32),
    b = clamp(Math.round(rows), 4, 32)
  const needs = minimumColumns(line)
  const pieces = useMemo(
    () => (fresh ? starterLine(a, b, line) : park.pieces),
    [a, b, line, fresh, park.pieces],
  )
  const required = extent(pieces)
  const issue = !valid
    ? 'Use 4 to 32 whole cells per side.'
    : a < needs
      ? 'This run needs at least ' + needs + ' columns. Widen the grid or choose Empty grid.'
      : a < required.cols || b < required.rows
        ? `Pieces outside the grid. Use at least ${Math.max(4, required.cols)} × ${Math.max(4, required.rows)} or move the red pieces first.`
        : ''
  function resize(c: number, r: number) {
    setCols(c)
    setRows(r)
    setCustom(true)
  }
  function submit() {
    if (issue) return
    apply(parsePark({ version: 1, name, cols, rows, pieces, sky }), fresh)
    close()
  }
  return (
    <Dialog title={fresh ? 'New park' : 'Park setup'} close={close} wide>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submit()
        }}
      >
        <div className="setup-columns">
          <div className="setup-fields">
            <label className="stack">
              Park name
              <input
                type="text"
                value={name}
                placeholder="Untitled Park"
                maxLength={48}
                onFocus={(e) => e.target.select()}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            <div className="size-options" role="group" aria-label="Park size">
              {sizes.map(([title, c, r]) => (
                <button
                  key={title}
                  type="button"
                  aria-pressed={!custom && cols === c && rows === r}
                  onClick={() => {
                    setCols(c)
                    setRows(r)
                    setCustom(false)
                  }}
                >
                  {title}
                  <small>
                    {c} × {r}
                  </small>
                </button>
              ))}
              <button
                type="button"
                aria-pressed={custom}
                onClick={() => {
                  setCustom(true)
                  input.current?.focus()
                  input.current?.select()
                }}
              >
                Custom<small>4–32</small>
              </button>
            </div>
            <div className="split">
              <label className="stack">
                Columns
                <input
                  ref={input}
                  type="number"
                  inputMode="numeric"
                  required
                  min={4}
                  max={32}
                  value={cols || ''}
                  onChange={(e) => resize(+e.target.value, rows)}
                />
              </label>
              <label className="stack">
                Rows
                <input
                  type="number"
                  inputMode="numeric"
                  required
                  min={4}
                  max={32}
                  value={rows || ''}
                  onChange={(e) => resize(cols, +e.target.value)}
                />
              </label>
            </div>
            <label className="stack">
              Environment
              <select value={sky} onChange={(e) => setSky(e.target.value as Sky)}>
                {skies.map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            </label>
          </div>
          <div className="setup-map">
            <div className="map-stats">
              <span>
                <Grid2X2 />
                {a} × {b}
              </span>
              <small>
                {a * PITCH} × {b * PITCH} mm
              </small>
            </div>
            <Plan cols={a} rows={b} pieces={pieces} resize={resize} />
            <div className="map-instruction">
              <MousePointer2 />
              Drag the corner to resize <i /> 42 mm grid
            </div>
          </div>
        </div>
        {fresh && (
          <div className="line-row">
            <h4>Start with</h4>
            <div className="segment tabs">
              {lines.map(([v, t]) => (
                <button type="button" key={v} aria-pressed={line === v} onClick={() => setLine(v)}>
                  {t}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="setup-bottom">
          {issue ? (
            <p className="warn" role="alert">
              {issue}
            </p>
          ) : (
            <p>
              {fresh
                ? line === 'empty'
                  ? 'Start fresh. You can resize the grid anytime.'
                  : 'Two quarter pipes with a ' +
                    (line === 'rail' ? 'grind rail' : 'funbox') +
                    ' between them.'
                : 'Resize or rename without losing your pieces.'}
            </p>
          )}
          <button className="primary" disabled={!!issue} type="submit">
            {fresh ? <Plus /> : <Check />}
            {fresh ? 'Create park' : 'Apply changes'}
          </button>
        </div>
      </form>
    </Dialog>
  )
}

export function PresetsDialog({ apply, close }: Omit<Props, 'park'>) {
  const layouts = useMemo(() => presets.map(([, make]) => make()), [])
  return (
    <Dialog title="Park presets" close={close} wide>
      <div className="layout-gallery">
        {layouts.map((layout) => (
          <button
            key={layout.name}
            type="button"
            onClick={() => {
              apply(layout, true)
              close()
            }}
          >
            <Plan {...layout} />
            <span>
              {layout.pieces.length ? layout.name : 'Empty grid'}
              <ArrowRight />
            </span>
            <small>
              {layout.cols} × {layout.rows} · {layout.sky}
            </small>
          </button>
        ))}
      </div>
      <p className="preset-note">Choose a layout to load it. Undo restores the previous park.</p>
    </Dialog>
  )
}
