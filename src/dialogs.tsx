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
import { filename, printPlan, oversize } from './print-plan'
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
    [bed, setBed] = useState(220)
  const options = { bed, plates, floor, selected: single ? piece?.id : undefined }
  const parts = useMemo(() => printPlan(park, options), [park, bed, plates, floor, single])
  const quantity = parts.reduce((sum, p) => sum + p.count, 0)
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
        <div className="formrow">
          <label htmlFor="bed">Usable bed size</label>
          <select id="bed" value={bed} onChange={(e) => setBed(+e.target.value)}>
            {[120, 150, 180, 200, 220, 250, 256, 300, 350, 420].map((n) => (
              <option key={n} value={n}>
                {n} × {n} mm
              </option>
            ))}
          </select>
        </div>
        {!single && (
          <>
            <label className="formrow">
              Fill empty cells with flat tiles
              <input type="checkbox" checked={floor} onChange={(e) => setFloor(e.target.checked)} />
            </label>
            <label className="formrow">
              Include Gridfinity baseplates
              <input type="checkbox" checked={plates} onChange={(e) => setPlates(e.target.checked)} />
            </label>
          </>
        )}
        <div className="list-title">
          {parts.length} STL{parts.length !== 1 ? 's' : ''} · {quantity}{' '}
          {quantity === 1 ? 'part' : 'parts'}
        </div>
        <div className="partlist">
          {parts.map((p) => (
            <div key={p.name}>
              <span>
                {p.plate ? 'Baseplate' : names[p.piece.kind]}{' '}
                <small>
                  {p.piece.length}×{p.piece.width}
                  {p.piece.height ? ' · ' + p.piece.height + ' mm' : ''}
                </small>
              </span>
              {oversize(p, bed) && <AlertTriangle size={15} className="warn" />}
              <b>×{p.count}</b>
            </div>
          ))}
        </div>
        {parts.some((p) => oversize(p, bed)) && (
          <p className="warn">
            Some pieces exceed the usable bed. Resize those in the park before printing. Only flat fill
            and baseplates split automatically.
          </p>
        )}
        <p>Print feet down with supports off. Preview the layers in your slicer before printing.</p>
        <p>
          {single
            ? 'Binary STL in millimetres.'
            : 'ZIP includes one STL per unique part, a quantity and placement list, and your editable park.'}{' '}
          Test the fit before a full print run.
        </p>
        {error && (
          <p className="warn" role="alert">
            {error}
          </p>
        )}
        <button className="primary wide" disabled={!parts.length || !!status} onClick={run}>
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
        Pick a part in the library, then click an open spot. Drag pieces to move them. Red means a
        collision or an edge. Empty squares become flat tiles at export.
      </p>
      <p>
        Choose New to create a park or Presets to load a layout. Click the park name to change its size
        or environment. Save downloads an editable JSON file. Open restores it on any device. Undo brings
        back the previous park.
      </p>
      <p>Match the length, rise and coping of adjacent quarter pipes and corners.</p>
      <h3>
        <Move3d /> Camera
      </h3>
      <p>
        Drag the background to orbit. Right-drag to pan. Scroll or pinch to zoom. In Fly, drag to look,
        use WASD to move, Q and E for elevation, and Shift for speed.
      </p>
      <h3>
        <Radio /> sk8finity FM
      </h3>
      <p>
        Press play to start the shuffled soundtrack. Open the cover for the playlist, artist filter,
        volume and Bandcamp links. Turn shuffle off for album order. Closing the player keeps the music
        going.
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
