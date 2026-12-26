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
  FolderOpen,
  History,
} from 'lucide-react'
import { names, rampLabels, type Park, type Piece } from './model'
import { preferences, valid, storageKey, printers, fits, clearances } from './printers'
import { pack } from './print-beds'
import { capacity, footprint, oversize } from './print-plan'
import { buildPlan, lastKit, lastKitKey, quantity, readPrevious, type Previous } from './build-plan'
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
    [settings, setSettings] = useState(preferences),
    [baseline, setBaseline] = useState<Previous>(),
    [last, setLast] = useState(lastKit)
  const previous = single ? undefined : baseline
  const upload = useRef<HTMLInputElement>(null)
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
  const {
    needed: parts,
    reused,
    spare,
  } = useMemo(() => buildPlan(park, options, previous), [park, options, previous])
  const large = parts.some((p) => oversize(p, bed, depth))
  const beds = useMemo(
    () => (single || large ? [] : pack(parts, bed, depth)),
    [parts, bed, depth, single, large],
  )
  const total = quantity(parts)
  const previousFit =
    previous && 'parts' in previous ? (previous.options?.clearance ?? fits.Standard) : undefined
  const bases = parts.reduce((n, p) => n + (p.plate ? p.count : 0), 0)
  const flats = parts.reduce((n, p) => n + (!p.plate && p.piece.kind === 'flat' ? p.count : 0), 0)
  const rails = quantity(parts.filter((p) => p.accessory))
  const [status, setStatus] = useState(''),
    [error, setError] = useState(''),
    [done, setDone] = useState(false)
  const worker = useRef<Worker | null>(null)
  useEffect(() => () => worker.current?.terminate(), [])
  function compare(data?: Previous) {
    setBaseline(data)
    setError('')
    setDone(false)
  }
  async function load(file: File) {
    compare()
    setStatus('Reading previous build…')
    try {
      compare(await readPrevious(file))
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setStatus('')
    }
  }
  function run(test = false) {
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
      if (data.manifest) {
        setLast(data.manifest)
        try {
          localStorage.setItem(lastKitKey, JSON.stringify(data.manifest))
        } catch {
          // The ZIP contains a portable copy even without storage.
        }
      }
      setDone(!test)
    }
    w.onerror = () => {
      w.terminate()
      setError('Unable to generate files. Reload the editor and retry.')
      setStatus('')
    }
    w.postMessage({ park, options, previous, test })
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
        {settings.printer === 'Custom' && (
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
        )}
        <div className="formrow fit-row">
          <label htmlFor="fit">Gridfinity fit</label>
          <select
            id="fit"
            value={settings.clearance}
            onChange={(e) => setSettings({ ...settings, clearance: +e.target.value })}
          >
            {Object.entries(fits).map(([name, value]) => (
              <option key={name} value={value}>
                {name}
              </option>
            ))}
            {!Object.values(fits).includes(settings.clearance) && (
              <option value={settings.clearance}>{settings.clearance.toFixed(2)} mm</option>
            )}
          </select>
          <button
            className="secondary"
            onClick={() => run(true)}
            title={
              rails
                ? 'Download both Gridfinity and stair rail tests'
                : 'Download a 1×1 tile and test baseplate'
            }
          >
            <Download /> Fit test
          </button>
        </div>
        {rails > 0 && <p>Fit test includes mini stairs and a push-in rail alongside the tile and socket.</p>}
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
          </>
        )}
        <details className="bed-options print-section">
          <summary>Advanced print settings</summary>
          <label className="formrow">
            Foot clearance per side
            <select
              value={settings.clearance}
              onChange={(e) => setSettings({ ...settings, clearance: +e.target.value })}
            >
              {clearances.map((n) => (
                <option key={n} value={n}>
                  {n.toFixed(2)} mm
                </option>
              ))}
            </select>
          </label>
          <p>
            The fit test includes a 1×1 tile and socket. Increase clearance if the tile sticks. The 42 mm grid
            and baseplates stay the same.
          </p>
          {settings.printer !== 'Custom' && (
            <label className="formrow">
              Bed edge margin (mm)
              <input
                type="number"
                min="0"
                max={Math.floor((Math.min(settings.width, settings.height) - 42) / 2)}
                value={Number.isNaN(settings.margin) ? '' : settings.margin}
                onChange={(e) => setSettings({ ...settings, margin: e.target.valueAsNumber })}
              />
            </label>
          )}
          {ok && (
            <p>
              {bed} × {depth} mm usable
              {!single && ' · Panels up to ' + capacity(options).join(' × ') + ' cells'}. Check nozzle limits
              and brim clearance.
            </p>
          )}
          {!single && (
            <>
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
              {(['combineBase', 'combineFloor', 'optimizeSeams', 'threeMF'] as const).map((key, i) => (
                <label className="formrow" key={key}>
                  {
                    [
                      'Combine baseplates',
                      'Combine flat tiles',
                      'Keep seams away from ramps',
                      'Include arranged 3MF beds',
                    ][i]
                  }
                  <input
                    type="checkbox"
                    disabled={key === 'optimizeSeams' && (!settings.combineFloor || settings.limit === 1)}
                    checked={settings[key]}
                    onChange={(e) => setSettings({ ...settings, [key]: e.target.checked })}
                  />
                </label>
              ))}
              <p>
                The planner combines flat tiles and fill, favouring fewer joins across ramp exits. Obstacles
                stay in one piece.
              </p>
            </>
          )}
        </details>
        {!ok && (
          <p className="warn">
            Use whole millimetres up to 2000 and leave at least 42 mm on each axis after margins.
          </p>
        )}
        {!single && !previous && (
          <details className="bed-options print-section">
            <summary>Update a previous build</summary>
            <p>
              Already printed a park? Compare with its kit ZIP or manifest to print only the extras. A saved
              park JSON uses the current print settings.
            </p>
            <div className="compare-buttons">
              {last && (
                <button className="secondary" title={last.name} onClick={() => compare(last)}>
                  <History /> Use last kit
                </button>
              )}
              <button className="secondary" onClick={() => upload.current?.click()}>
                <FolderOpen /> Choose file
              </button>
              <input
                hidden
                ref={upload}
                type="file"
                accept=".json,.zip"
                aria-label="Previous kit or park"
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  e.target.value = ''
                  if (file) void load(file)
                }}
              />
            </div>
          </details>
        )}
        {previous && (
          <div className="build-update" role="status">
            <div className="formrow">
              <span>
                Updating <b>{previous.name}</b>
              </span>
              <button className="secondary" onClick={() => compare()}>
                Clear
              </button>
            </div>
            <strong>
              {quantity(reused)} to reuse · {total} to print · {quantity(spare)} spare
            </strong>
            {previousFit !== undefined && previousFit !== settings.clearance && (
              <p>
                Previous fit was {previousFit.toFixed(2)} mm per side. Changing fit replaces parts with feet.
              </p>
            )}
            {!('parts' in previous) && <p>Saved park compared using current print settings.</p>}
            {!total && <p>Nothing to print. Download the updated layout and reuse list.</p>}
          </div>
        )}
        {total > 0 && (
          <details className="bed-options print-section">
            <summary>
              {parts.length} STL{parts.length !== 1 ? 's' : ''} · {total} {total === 1 ? 'part' : 'parts'}
              {ok && beds.length > 0 && ' · ' + beds.length + (beds.length === 1 ? ' bed' : ' beds')}
            </summary>
            {!single && (
              <p>
                Baseplates {bases} · Flat covers {flats} · Obstacles {total - bases - flats - rails}
                {rails > 0 && ` · Handrails ${rails}`}
              </p>
            )}
            <div className="partlist">
              {parts.map((p, i) => (
                <div key={p.name}>
                  <span>
                    {!single && i + 1 + '. '}
                    {p.accessory
                      ? 'Handrail'
                      : p.plate
                        ? 'Baseplate'
                        : p.piece.handrail
                          ? 'Stairs + sockets'
                          : names[p.piece.kind]}
                    {p.piece.rampProfile && ' · ' + rampLabels[p.piece.rampProfile]}{' '}
                    <small>
                      {p.accessory
                        ? footprint(p)
                            .map((n) => n.toFixed(1))
                            .join('×') + ' mm · flat'
                        : `${p.piece.length}×${p.piece.width}${p.piece.height ? ' · ' + p.piece.height + ' mm' : ''}`}
                    </small>
                  </span>
                  {oversize(p, bed, depth) && <AlertTriangle size={15} className="warn" />}
                  <b>×{p.count}</b>
                </div>
              ))}
            </div>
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
          </details>
        )}
        {large && (
          <p className="warn">
            Some pieces exceed the usable bed. Resize those in the park before printing. Only full-kit flats
            and baseplates split automatically.
            {!single && settings.threeMF && ' Disable 3MF to export oversized STLs.'}
          </p>
        )}
        {total > 0 ? (
          <p>
            {single
              ? rails
                ? 'Two STLs in one ZIP. '
                : 'Binary STL in millimetres. '
              : 'One STL per shape with quantities in the filenames. '}
            {rails
              ? 'Print the handrail flat and the stairs feet down, with supports off. Align every tab and press evenly into the stair sockets.'
              : 'Print feet down with supports off. Check layers in your slicer.'}
          </p>
        ) : (
          !previous && <p>Add a piece, fill empty cells or include baseplates to export a kit.</p>
        )}
        {error && (
          <p className="warn" role="alert">
            {error}
          </p>
        )}
        <button
          className="primary wide"
          disabled={!ok || (!single && large && settings.threeMF) || (!total && !previous) || !!status}
          onClick={() => run()}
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
              {single && !rails
                ? 'Download STL'
                : previous
                  ? total
                    ? 'Download update ZIP'
                    : 'Download layout'
                  : 'Download ZIP'}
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
      <p>
        Use Bowl corner for an inside bend and Outer corner to wrap around a platform. Choose Flow for
        smooth runs or Vert for a steep edge to grind. Match the profile, length, height and coping on
        adjoining pieces. Optional coping adds a 0.2 mm strip on the deck.
      </p>
      <p>
        Use the Funbox for a straight run over two ramps. The Pyramid has four banks and a flat top, so you
        can turn across a hip and land on the next face.
      </p>
      <h3>
        <FileBox /> Print shop
      </h3>
      <p>
        Open Export STL and try a Fit test before printing the park. For a rebuild, choose Update a previous
        build and load the ZIP you printed. The new kit includes just the extra parts and a full assembly map.
      </p>
      <h3>
        <Move3d /> Camera
      </h3>
      <p>
        Drag the background to orbit. Right-drag to pan. Scroll or pinch to zoom. In Fly, drag to look, use
        WASD to move, Q and E for elevation, and Shift for speed. Demo loops through cinematic views of
        your park. Click the picture or press Escape to return to your camera.
      </p>
      <h3>
        <Radio /> sk8finity FM
      </h3>
      <p>
        Press play to start the shuffled soundtrack. In Warehouse, click or tap a poster in Orbit or Fly
        to play a track from that album. Open the cover for the playlist, artist filter, volume
        and Bandcamp links. Turn shuffle off for album order. Closing the player keeps the music going.
      </p>
      <h3>
        <Keyboard /> Keys
      </h3>
      <div className="keys">
        {[
          ['1 / 2 / 3', 'Orbit / Fly / Top'],
          ['4', 'Start or stop Demo'],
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
