import { useState, useRef, useEffect, useMemo, type ReactNode } from 'react'
import {
  X,
  Download,
  Check,
  FileBox,
  AlertTriangle,
  LoaderCircle,
  Archive,
  FolderOpen,
  Save,
  Pointer,
  Move3d,
  Keyboard,
  Box,
} from 'lucide-react'
import { parsePark, presets, names, type Park, type Piece } from './model'
import { filename, printPlan, oversize } from './print-plan'
export function save(name: string, data: BlobPart) {
  const url = URL.createObjectURL(new Blob([data], { type: 'application/octet-stream' }))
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
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return (
    <dialog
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
export function ProjectDialog({
  park,
  apply,
  close,
}: {
  park: Park
  apply: (park: Park, fresh: boolean) => void
  close: () => void
}) {
  const [name, setName] = useState(park.name),
    [cols, setCols] = useState(park.cols),
    [rows, setRows] = useState(park.rows)
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  function resize() {
    try {
      apply(parsePark({ ...park, name, cols, rows }), false)
      close()
    } catch {
      setError('Use 4–32 cells per side and keep every piece on the board.')
    }
  }
  return (
    <Dialog title="Park setup" close={close}>
      <label className="stack">
        Park name
        <input type="text" value={name} maxLength={48} onChange={(e) => setName(e.target.value)} />
      </label>
      <div className="split">
        <label className="stack">
          Columns
          <input
            type="number"
            min="4"
            max="32"
            value={cols || ''}
            onChange={(e) => setCols(+e.target.value)}
          />
        </label>
        <label className="stack">
          Rows
          <input
            type="number"
            min="4"
            max="32"
            value={rows || ''}
            onChange={(e) => setRows(+e.target.value)}
          />
        </label>
      </div>
      <div className="formrow">
        <small>
          {cols * 42} × {rows * 42} mm
        </small>
        <button className="primary" onClick={resize}>
          Apply changes
        </button>
      </div>
      {error && (
        <p className="warn" role="alert">
          {error}
        </p>
      )}
      <div className="list-title">Project files</div>
      <div className="split">
        <button
          className="secondary"
          onClick={() => save(filename(park.name) + '.sk8.json', JSON.stringify(park, null, 2))}
        >
          <Save />
          Save park
        </button>
        <button className="secondary" onClick={() => input.current?.click()}>
          <FolderOpen />
          Open park
        </button>
        <input
          type="file"
          ref={input}
          hidden
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              if (f.size > 2e6) throw Error()
              apply(parsePark(JSON.parse(await f.text())), true)
              close()
            } catch {
              setError('This file is not a valid sk8finity park.')
              e.target.value = ''
            }
          }}
        />
      </div>
      <div className="list-title">Load a layout</div>
      <div className="presets">
        {presets.map(([label, make]) => (
          <button
            className="secondary"
            key={label}
            onClick={() => {
              apply(make(), true)
              close()
            }}
          >
            <Box />
            {label}
          </button>
        ))}
      </div>
      <p>
        Layouts replace the current park. Undo restores the previous one. A working copy is saved in this
        browser.
      </p>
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
        Open the park name to change the grid, load a bowl or save your project. Match the length, rise
        and coping of adjacent quarter pipes and corners.
      </p>
      <h3>
        <Move3d /> Camera
      </h3>
      <p>
        Drag the background to orbit. Right-drag to pan. Scroll or pinch to zoom. In Fly, drag to look,
        use WASD to move, Q and E for elevation, and Shift for speed.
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
