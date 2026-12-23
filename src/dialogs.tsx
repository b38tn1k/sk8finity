import { useState, useRef, useEffect, useMemo, type ReactNode } from 'react'
import {
  X,
  Download,
  Check,
  FileBox,
  AlertTriangle,
  LoaderCircle,
  Archive,
  Pointer,
  Move3d,
  Keyboard,
  Radio,
} from 'lucide-react'
import { names, type Park, type Piece } from './model'
import { preferences, valid, storageKey, printers } from './printers'
import { pack } from './print-beds'
import { capacity, filename, printPlan, oversize } from './print-plan'
export function save(name: string, data: BlobPart) {
  const url = URL.createObjectURL(
    new Blob([data], { type: name.endsWith('.json') ? 'application/json' : 'application/octet-stream' }),
  )
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}
export function Dialog({
  title,
  close,
  children,
  wide = false,
}: {
  title: string
  close: () => void
  wide?: boolean
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
      className={wide ? 'wide-dialog' : undefined}
      aria-label={title}
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close()
      }}
    >
      <section className="dialog-content">
        <div className="dialog-title">
          <h2>{title}</h2>
          <button className="icon" onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </section>
    </dialog>
  )
}
export function PrintDialog({ park, piece, close }: { park: Park; piece?: Piece; close: () => void }) {
  const [single, setSingle] = useState(false),
    [floor, setFloor] = useState(true),
    [plates, setPlates] = useState(true),
    [settings, setSettings] = useState(preferences)
  const ok = valid(settings)
  useEffect(() => {
    if (ok)
      try {
        localStorage.setItem(storageKey, JSON.stringify(settings))
      } catch {
        /* Optional storage */
      }
  }, [settings, ok])
  const bed = ok ? settings.width - 2 * settings.margin : 220,
    depth = ok ? settings.height - 2 * settings.margin : 220
  const options = useMemo(
    () => ({ ...settings, bed, depth, plates, floor, selected: single ? piece?.id : undefined }),
    [settings, bed, depth, plates, floor, single, piece],
  )
  const parts = useMemo(() => printPlan(park, options), [park, options])
  const large = parts.some((p) => oversize(p, bed, depth))
  const beds = useMemo(
    () => (single || large ? [] : pack(parts, bed, depth)),
    [parts, bed, depth, single, large],
  )
  const quantity = parts.reduce((sum, p) => sum + p.count, 0)
  const bases = parts.reduce((n, p) => n + (p.plate ? p.count : 0), 0)
  const flats = parts.reduce((n, p) => n + (!p.plate && p.piece.kind === 'flat' ? p.count : 0), 0)
  const [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [done, setDone] = useState(false)
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  function run() {
    setError('')
    setDone(false)
    setStatus('Starting geometry engine…')
    const w = new Worker(new URL('./print.worker.ts', import.meta.url), { type: 'module' })
    worker.current = w
    w.onmessage = ({ data }) => {
      if (data.progress) {
        setStatus(data.progress)
        return
      }
      setStatus('')
      w.terminate()
      if (data.error) {
        setError(data.error)
        return
      }
      save(data.name, data.data)
      setDone(true)
    }
    w.onerror = () => {
      w.terminate()
      setError('Unable to generate files. Reload the editor and retry.')
      setStatus('')
    }
    w.postMessage({ park, options })
  }
  return (
    <Dialog title="Print shop" close={close}>
      <fieldset disabled={!!status} onChange={() => setDone(false)}>
        <div className="segment tabs">
          <button
            aria-pressed={!single}
            onClick={() => {
              setSingle(false)
              setDone(false)
            }}
          >
            <Archive />
            Full park
          </button>
          <button
            aria-pressed={single}
            disabled={!piece}
            onClick={() => {
              setSingle(true)
              setDone(false)
            }}
          >
            <FileBox />
            Selected piece
          </button>
        </div>
        <label className="formrow">
          Printer
          <select
            value={settings.printer}
            onChange={(e) => {
              const printer = e.target.value
              const [width, height] = printers[printer] ?? [settings.width, settings.height]
              setSettings({ ...settings, printer, width, height })
            }}
          >
            {[...Object.keys(printers), 'Custom'].map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <div className="bed-fields">
          {(['width', 'height', 'margin'] as const).map((key, i) => (
            <label className="stack" key={key}>
              {['Width', 'Depth', 'Edge'][i]} (mm)
              <input
                type="number"
                min={i === 2 ? 0 : 42}
                max={2000}
                value={Number.isNaN(settings[key]) ? '' : settings[key]}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    [key]: e.target.valueAsNumber,
                    printer: key === 'margin' ? settings.printer : 'Custom',
                  })
                }
              />
            </label>
          ))}
        </div>
        {!ok ? (
          <p className="warn">
            Use whole millimetres up to 2000. Leave at least 42 mm per axis after both margins. Panel limit
            must be 1–10.
          </p>
        ) : (
          <p>
            {bed} × {depth} mm usable · Check nozzle limits, excluded areas and brim clearance.
          </p>
        )}
        {!single && (
          <>
            <label className="formrow">
              Fill empty cells
              <input type="checkbox" checked={floor} onChange={(e) => setFloor(e.target.checked)} />
            </label>
            <label className="formrow">
              Include Gridfinity baseplates
              <input type="checkbox" checked={plates} onChange={(e) => setPlates(e.target.checked)} />
            </label>
            <details className="bed-options">
              <summary>Panel sizes · up to {capacity(options).join(' × ')} cells</summary>
              <label className="formrow">
                Maximum cells per side
                <select
                  value={settings.limit}
                  onChange={(e) => setSettings({ ...settings, limit: +e.target.value })}
                >
                  {Array.from({ length: 10 }, (_, i) => (
                    <option key={i}>{i + 1}</option>
                  ))}
                </select>
              </label>
              {(['combineBase', 'combineFloor'] as const).map((key, i) => (
                <label className="formrow" key={key}>
                  {i ? 'Combine flat tiles' : 'Combine baseplates'}
                  <input
                    type="checkbox"
                    checked={settings[key]}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  />
                </label>
              ))}
              <p>
                Choose 1 for individual cells. Full kits regroup placed flats and fill together. Obstacles
                stay separate.
              </p>
            </details>
            <label className="formrow">
              Include arranged 3MF beds
              <input
                type="checkbox"
                checked={settings.threeMF}
                onChange={(e) => setSettings({ ...settings, threeMF: e.target.checked })}
              />
            </label>
            {ok && !large && beds.length > 0 && (
              <details className="bed-options">
                <summary>Preview {beds.length} print beds · 3 mm spacing</summary>
                <div className="bed-grid">
                  {beds.map((items, i) => (
                    <figure key={i}>
                      <svg
                        viewBox={`0 0 ${settings.width} ${settings.height}`}
                        role="img"
                        aria-label={'Bed ' + (i + 1)}
                      >
                        {items.map(({ index, x, y, w, h }, j) => (
                          <g key={j}>
                            <rect
                              x={settings.margin + x}
                              y={settings.height - settings.margin - y - h}
                              width={w}
                              height={h}
                              fill={`hsl(${(index * 137) % 360},65%,78%)`}
                              stroke="#18181e"
                            />
                            <text
                              x={settings.margin + x + w / 2}
                              y={settings.height - settings.margin - y - h / 2 + 5}
                              textAnchor="middle"
                              fontSize="16"
                            >
                              {index + 1}
                            </text>
                          </g>
                        ))}
                      </svg>
                      <figcaption>Bed {i + 1}</figcaption>
                    </figure>
                  ))}
                </div>
              </details>
            )}
          </>
        )}
        <div className="list-title">
          {parts.length} STL{parts.length !== 1 ? 's' : ''} · {quantity} {quantity === 1 ? 'part' : 'parts'}
        </div>
        {!single && (
          <p>
            Baseplates {bases} · Flat covers {flats} · Obstacles {quantity - bases - flats}
          </p>
        )}
        <div className="partlist">
          {parts.map((p, i) => (
            <div key={p.name}>
              <span>
                {!single && i + 1 + '. '}
                {p.plate ? 'Baseplate' : names[p.piece.kind]}{' '}
                <small>
                  {p.piece.length}×{p.piece.width}
                  {p.piece.height ? ' · ' + p.piece.height + ' mm' : ''}
                </small>
              </span>
              {oversize(p, bed, depth) && <AlertTriangle size={15} className="warn" />}
              <b>×{p.count}</b>
            </div>
          ))}
        </div>
        {large && (
          <p className="warn">
            Some pieces exceed the usable bed. Resize those in the park before printing. Only full-kit flats
            and baseplates split automatically.
            {!single && settings.threeMF && ' Disable 3MF to export oversized STLs.'}
          </p>
        )}
        <p>Print feet down with supports off. Preview the layers in your slicer before printing.</p>
        <p>
          {single
            ? 'Binary STL in millimetres.'
            : 'ZIP includes one STL per unique part, an assembly map, quantities and placements, and your editable park.'}{' '}
          Test the fit before a full print run.
        </p>
        {error && (
          <p className="warn" role="alert">
            {error}
          </p>
        )}
        <button
          className="primary wide"
          disabled={!ok || (!single && large && settings.threeMF) || !parts.length || !!status}
          onClick={run}
        >
          {status ? (
            <>
              <LoaderCircle className="spin" />
              {status}
            </>
          ) : done ? (
            <>
              <Check />
              Download again
            </>
          ) : (
            <>
              <Download />
              {single ? 'Download STL' : 'Download ZIP'}
            </>
          )}
        </button>
      </fieldset>
    </Dialog>
  )
}
export function HelpDialog({ close }: { close: () => void }) {
  return (
    <Dialog title="Field guide" close={close}>
      <h3>
        <Pointer /> Build
      </h3>
      <p>
        Pick a part in the library, then click an open spot. Drag pieces to move them. Red means a collision
        or an edge. Empty squares become flat tiles at export.
      </p>
      <p>
        Choose New to create a park or Presets to load a layout. Click the park name to change its size or
        environment. Save downloads an editable JSON file. Open restores it on any device. Undo brings back
        the previous park.
      </p>
      <p>Match the length, rise and coping of adjacent quarter pipes and corners.</p>
      <h3>
        <Move3d /> Camera
      </h3>
      <p>
        Drag the background to orbit. Right-drag to pan. Scroll or pinch to zoom. In Fly, drag to look, use
        WASD to move, Q and E for elevation, and Shift for speed.
      </p>
      <h3>
        <Radio /> sk8finity FM
      </h3>
      <p>
        Press play to start the shuffled soundtrack. Open the cover for the playlist, artist filter, volume
        and Bandcamp links. Turn shuffle off for album order. Closing the player keeps the music going.
      </p>
      <h3>
        <Keyboard /> Keys
      </h3>
      <div className="keys">
        {[
          ['1 / 2 / 3', 'Orbit / Fly / Top'],
          ['F', 'Frame park'],
          ['R', 'Rotate 90°'],
          ['D', 'Duplicate'],
          ['Del', 'Remove piece'],
          ['G', 'Toggle grid'],
          ['⌘ / Ctrl + S', 'Save park JSON'],
          ['⌘ / Ctrl + O', 'Open park JSON'],
          ['⌘ / Ctrl + Z', 'Undo · Shift to redo'],
          ['Esc', 'Cancel placement or leave Fly'],
        ].map(([k, v]) => (
          <div key={k}>
            <kbd>{k}</kbd>
            {v}
          </div>
        ))}
      </div>
    </Dialog>
  )
}
