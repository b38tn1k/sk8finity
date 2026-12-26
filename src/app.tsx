import { useEffect, useRef, useState, useLayoutEffect, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { inject } from '@vercel/analytics'
import {
  ChevronDown,
  FolderOpen,
  Save,
  PanelsTopLeft,
  Pencil,
  ChevronLeft,
  ChevronRight,
  Download,
  Undo2,
  Redo2,
  Orbit,
  Clapperboard,
  Scan,
  Grid3X3,
  PawPrint,
  Box,
  RotateCw,
  Copy,
  Trash2,
  Check,
  Plus,
  Minus,
  CircleHelp,
  LayoutGrid,
  Plane,
  Hand,
  Mouse,
  Play,
  Focus,
  Maximize,
  Minimize,
  X,
  Monitor,
  Warehouse,
  School,
  TreePalm,
  Mountain,
  Radiation,
  Wind,
  Volcano,
  GitBranch,
  ArrowUpRight,
  ArrowUp,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Settings2,
  Layers3,
  Move,
  SlidersHorizontal,
  SquareDashed,
  CheckCheck,
} from 'lucide-react'
import { View } from './view'
import { railSections } from './sections'
import {
  starter,
  restorePark,
  parsePark,
  parkJSON,
  names,
  palette,
  kinds,
  create,
  rampLabels,
  isSquare,
  fits,
  span,
  clamp,
  limit,
  minLength,
  findSpace,
  skies,
  uid,
  type Piece,
  type Park,
  type Mode,
} from './model'
import { ParkDialog, PresetsDialog } from './park-dialog'
import { HelpDialog, PrintDialog, save } from './dialogs'
import { RadioPlayer, type RadioHandle } from './radio-player'
import { albumDownload, type Album } from './radio'
import { filename } from './print-plan'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '@fontsource/barlow-condensed/latin-700.css'
import '@fontsource/archivo-black/latin-400.css'
import '@fontsource/space-grotesk/latin-500.css'
import '@fontsource/space-grotesk/latin-700.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './style.css'

const key = 'sk8finity:park:1'
function start() {
  try {
    return restorePark(JSON.parse(localStorage.getItem(key) ?? 'null'))
  } catch {
    return starter()
  }
}
const skyIcons = {
  Warehouse,
  Schoolyard: School,
  Boardwalk: TreePalm,
  'Red Rock': Mountain,
  'Area 51': Radiation,
  'Air Temple': Wind,
  'Extinction Event': Volcano,
  'Sloppy Puppy Slugs': PawPrint,
}
const tools = [
  ['orbit', 'Orbit', Orbit],
  ['fly', 'Fly', Plane],
  ['top', 'Top', Scan],
] as const
const colorNames = ['Tangerine', 'Acid', 'Lagoon', 'Lilac', 'Bubblegum', 'Slate']
function Step({
  label,
  value,
  min,
  max,
  change,
}: {
  label: string
  value: number
  min: number
  max: number
  change: (v: number) => void
}) {
  return (
    <div className="step-wrap">
      <span>{label}</span>
      <div className="step">
        <button
          aria-label={'Decrease ' + label}
          disabled={value <= min}
          onClick={() => change(value - 1)}
        >
          <Minus />
        </button>
        <strong>{value}</strong>
        <button
          aria-label={'Increase ' + label}
          disabled={value >= max}
          onClick={() => change(value + 1)}
        >
          <Plus />
        </button>
      </div>
    </div>
  )
}
function App() {
  const [park, setPark] = useState<Park>(start)
  const [history, setHistory] = useState<Park[]>([]),
    [future, setFuture] = useState<Park[]>([])
  const [selected, select] = useState(park.pieces[0]?.id ?? '')
  const [draft, setDraft] = useState<Piece | null>(null)
  const [mode, setMode] = useState<Mode>('orbit'),
    [skyOpen, showSky] = useState(false)
  const [grid, toggleGrid] = useState(true),
    [retro, toggleRetro] = useState(true)
  const [board, toggleBoard] = useState(true)
  const [demo, setDemo] = useState(false)
  const hud = useRef<HTMLDivElement>(null)
  const radio = useRef<RadioHandle>(null)
  const [poster, hoverPoster] = useState<Album>()
  const demoButton = useRef<HTMLButtonElement>(null)
  const [focus, toggleFocus] = useState(false),
    [mobile, setMobile] = useState(false)
  const [modal, show] = useState<null | 'export' | 'project' | 'help' | 'new' | 'presets'>(null)
  const [images, setImages] = useState<Record<string, string | undefined>>({})
  const [trayOverflows, setTrayOverflows] = useState(false)
  const [hint, setHint] = useState(''),
    [saved, setSaved] = useState(true),
    [error, setError] = useState('')
  const openInput = useRef<HTMLInputElement>(null)
  const viewport = useRef<HTMLDivElement>(null),
    view = useRef<View | null>(null),
    tray = useRef<HTMLDivElement>(null)
  const timer = useRef(0),
    slideStart = useRef<Park | null>(null)
  const picked = park.pieces.find((p) => p.id === selected)
  const p = draft ?? picked
  const toast = (text: string) => {
    clearTimeout(timer.current)
    setHint(text)
    timer.current = window.setTimeout(() => setHint(''), 2400)
  }
  function savePark() {
    save(filename(park.name) + '.sk8.json', parkJSON(park))
    toast('Downloaded ' + filename(park.name) + '.sk8.json')
  }
  function setup(which: 'new' | 'project' | 'presets') {
    cancel()
    view.current?.movement.clear()
    show(which)
  }
  async function openPark(file: File) {
    try {
      if (file.size > 2_000_000) throw Error()
      const next = parsePark(JSON.parse(await file.text()))
      cancel()
      commit(next, true)
      toast('Opened ' + next.name)
    } catch {
      toast('Could not open this file. Choose a sk8finity JSON project.')
    }
  }
  function commit(next: Park, reset = false) {
    setHistory((a) => [...a.slice(-69), park])
    setFuture([])
    setPark(next)
    if (reset) {
      select(next.pieces[0]?.id ?? '')
      setDraft(null)
      setMode('orbit')
      requestAnimationFrame(() => view.current?.fit())
    }
  }
  function undo(redo = false) {
    const src = redo ? future : history,
      target = src.at(-1)
    if (!target) return
    if (redo) {
      setFuture(src.slice(0, -1))
      setHistory([...history, park])
    } else {
      setHistory(src.slice(0, -1))
      setFuture([...future, park])
    }
    setPark(target)
    setDraft(null)
    if (!target.pieces.find((q) => q.id === selected)) select('')
  }
  function cancel() {
    setDraft(null)
    showSky(false)
    setMobile(false)
    view.current?.stopDrag()
  }
  function drop(q: Piece) {
    const before = park.pieces.find((v) => v.id === q.id)
    if (!fits(park, q)) {
      toast('Choose an open spot inside the grid')
      return
    }
    if (!before || q.x !== before.x || q.y !== before.y)
      commit({
        ...park,
        pieces: before ? park.pieces.map((t) => (t === before ? q : t)) : [...park.pieces, q],
      })
    select(q.id)
    setDraft(null)
  }
  function edit(patch: Partial<Piece>, sliding = false) {
    if (!p) return
    let q = { ...p, ...patch }
    if (isSquare(q.kind)) q.width = q.length
    q.height = Math.min(limit(q), q.height)
    if (draft) {
      setDraft(q)
      return
    }
    const [w, d] = span(q),
      [ow, od] = span(p)
    if (patch.turn != null) {
      q.x += Math.floor((ow - w) / 2)
      q.y += Math.floor((od - d) / 2)
    }
    q.x = clamp(q.x, 0, park.cols - w)
    q.y = clamp(q.y, 0, park.rows - d)
    if (!fits(park, q)) {
      const alt = findSpace(park, q)
      if (!alt || Math.abs(alt.x - q.x) > Math.abs(w - ow) || Math.abs(alt.y - q.y) > Math.abs(d - od)) {
        toast('No room here. Move the piece first.')
        return
      }
      q = alt
    }
    const next = { ...park, pieces: park.pieces.map((t) => (t.id === q.id ? q : t)) }
    if (sliding && slideStart.current) setPark(next)
    else commit(next)
  }
  function finishSlide() {
    const original = slideStart.current
    if (original && original !== park) {
      setHistory((prev) => [...prev.slice(-69), original])
      setFuture([])
    }
    slideStart.current = null
  }
  function remove() {
    if (draft) {
      cancel()
      return
    }
    if (!picked) return
    commit({ ...park, pieces: park.pieces.filter((q) => q.id !== picked.id) })
    select('')
    setMobile(false)
  }
  function rotate() {
    if (p) edit({ turn: (p.turn + 3) % 4 })
  }
  function duplicate() {
    if (!picked || draft) return
    setDraft({ ...picked, id: uid() })
    setMobile(false)
    if (mode === 'fly') setMode('orbit')
  }
  function navigate(m: Mode) {
    cancel()
    setMode(m)
  }
  function startDemo() {
    if (!view.current) return
    showSky(false)
    setDemo(true)
  }
  function exitDemo() {
    setDemo(false)
    requestAnimationFrame(() => demoButton.current?.focus({ preventScroll: true }))
  }
  const actions = useRef({ drop, select, cancel, toast, navigate })
  actions.current = { drop, select, cancel, toast, navigate }
  useLayoutEffect(() => {
    let v: View
    try {
      v = new View(viewport.current!, {
        select: (id) => {
          actions.current.select(id)
          setMobile(false)
        },
        drop: (q) => actions.current.drop(q),
        cancel: () => actions.current.cancel(),
        invalid: () => actions.current.toast('Needs open cells inside the grid'),
        hover: hoverPoster,
        playAlbum: (album) => radio.current?.playAlbum(album),
        mode: (m) => actions.current.navigate(m),
      })
      view.current = v
      setImages(v.images)
    } catch (e) {
      console.error(e)
      setError('WebGL 2 is unavailable. Enable hardware acceleration and reload to see your park.')
      return
    }
    return () => {
      v.destroy()
      view.current = null
    }
  }, [])
  useLayoutEffect(() => {
    view.current?.update({
      park,
      mode,
      demo,
      retro,
      board,
      selection: demo ? '' : selected,
      place: demo ? null : draft,
      grid: !demo && grid,
    })
  }, [park, selected, draft, mode, grid, retro, board, demo])
  useEffect(() => {
    if (!demo) return
    const bar = hud.current!
    let timeout: number
    const reveal = () => {
      bar.classList.remove('idle')
      clearTimeout(timeout)
      timeout = window.setTimeout(() => bar.classList.add('idle'), 3000)
    }
    reveal()
    window.addEventListener('pointermove', reveal)
    return () => {
      clearTimeout(timeout)
      window.removeEventListener('pointermove', reveal)
      bar.classList.remove('idle')
    }
  }, [demo])
  useLayoutEffect(() => {
    const shelf = tray.current!
    const measure = () => setTrayOverflows(shelf.scrollWidth > shelf.clientWidth)
    const observer = new ResizeObserver(measure)
    observer.observe(shelf)
    // Card widths can change independently when fonts load or the viewport gets shorter.
    for (const card of shelf.children) observer.observe(card)
    measure()
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify({ ...park, editorRevision: 2 }))
      setSaved(true)
    } catch {
      setSaved(false)
    }
  }, [park])
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (
        modal ||
        (e.key !== 'Escape' && (e.target as HTMLElement)?.closest('input,textarea,select,dialog'))
      )
        return
      const k = e.key.toLowerCase()
      if (demo) {
        if (!e.repeat && (k === 'escape' || (k === '4' && !e.ctrlKey && !e.metaKey))) exitDemo()
        return
      }
      if (e.ctrlKey || e.metaKey) {
        if (k === 'z') {
          e.preventDefault()
          undo(e.shiftKey)
        }
        if (k === 's') {
          e.preventDefault()
          savePark()
        }
        if (k === 'o') {
          e.preventDefault()
          if (!e.repeat) openInput.current?.click()
        }
        return
      }
      if (k === 'escape') {
        if (focus) toggleFocus(false)
        else if (mode === 'fly') navigate('orbit')
        else if (draft || skyOpen || mobile) cancel()
        else select('')
      }
      if (k === 'f') view.current?.fit()
      if (k === 'g') toggleGrid((v) => !v)
      if (['1', '2', '3'].includes(k)) navigate(tools[+k - 1][0])
      if (k === '4' && !e.repeat && !e.altKey) startDemo()
      if (mode === 'fly' || e.repeat) return
      if (k === 'r') rotate()
      if (k === 'd') duplicate()
      if (k === 'backspace' || k === 'delete') {
        e.preventDefault()
        remove()
      }
      if (k === '?') show('help')
      if (!draft && picked && k.startsWith('arrow')) {
        e.preventDefault()
        const q = {
          ...picked,
          x: picked.x + Number(k === 'arrowright') - Number(k === 'arrowleft'),
          y: picked.y + Number(k === 'arrowup') - Number(k === 'arrowdown'),
        }
        if (fits(park, q)) drop(q)
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })
  const SkyIcon = skyIcons[park.sky]
  function pickPiece(q: Piece) {
    setDraft(q)
    setMobile(false)
    if (mode === 'fly') setMode('orbit')
  }
  const dragPart = useRef<Piece | null>(null)
  function help() {
    show('help')
    view.current?.movement.clear()
  }
  const active = mode === 'fly'
  return (
    <main
      className={[demo && 'demo', (demo || focus) && 'focus', !demo && mobile && 'sheet', retro && 'retro']
        .filter(Boolean)
        .join(' ')}
      onPointerDown={(e) => {
        if (!(e.target as Element).closest('.sky')) showSky(false)
      }}
    >
      <header>
        <a
          className="word"
          href="#"
          title="Frame park"
          onClick={(e) => {
            e.preventDefault()
            view.current?.fit()
          }}
        >
          sk<span>8</span>finity
        </a>
        <div className="slashbar" />
        <nav className="file-tools" aria-label="Park files">
          <button className="primary new-park" title="Create a new park" onClick={() => setup('new')}>
            <Plus />
            New
          </button>
          <button title="Browse park presets" onClick={() => setup('presets')}>
            <PanelsTopLeft />
            Presets
          </button>
          <button title="Open a park JSON file (Ctrl / ⌘ O)" onClick={() => openInput.current?.click()}>
            <FolderOpen />
            Open
          </button>
          <button title="Download editable park JSON (Ctrl / ⌘ S)" onClick={savePark}>
            <Save />
            Save
          </button>
          <input
            type="file"
            hidden
            ref={openInput}
            accept=".json,application/json"
            aria-label="Open park JSON"
            onChange={(e) => {
              const file = e.currentTarget.files?.[0]
              e.currentTarget.value = ''
              if (file) void openPark(file)
            }}
          />
        </nav>
        <div className="sep file-divider" />
        <button
          className="project"
          onClick={() => setup('project')}
          title="Park setup · rename or resize"
        >
          <span>{park.name}</span>
          <Pencil />
        </button>
        <span className="saved" title="Saved on this device">
          {saved ? (
            <>
              <CheckCheck /> Autosaved
            </>
          ) : (
            'Storage unavailable'
          )}
        </span>
        <div className="spacer" />
        <button
          className="icon"
          disabled={!history.length}
          title="Undo (Ctrl / ⌘ Z)"
          aria-label="Undo"
          onClick={() => undo()}
        >
          <Undo2 />
        </button>
        <button
          className="icon"
          disabled={!future.length}
          title="Redo"
          aria-label="Redo"
          onClick={() => undo(true)}
        >
          <Redo2 />
        </button>
        <div className="sep" />
        <button className="icon help" title="Controls and help (?)" aria-label="Help" onClick={help}>
          <CircleHelp />
        </button>
        <button
          className="primary export"
          onClick={() => {
            cancel()
            show('export')
          }}
        >
          <Download />
          <span>
            Export <em>STL</em>
          </span>
        </button>
      </header>
      <div className="workspace">
        <section className="stage">
          <div
            ref={viewport}
            className="viewport"
            onDragOver={(e) => {
              if (!dragPart.current) return
              e.preventDefault()
              e.dataTransfer.dropEffect = 'copy'
              view.current?.preview(dragPart.current, e.clientX, e.clientY)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (dragPart.current) {
                view.current?.preview(dragPart.current, e.clientX, e.clientY)
                view.current?.commitDrop()
                dragPart.current = null
              }
            }}
          />
          {error && <div className="fatal">{error}</div>}
          {demo && (
            <>
              <button className="demo-screen" aria-label="Return to editor" onClick={exitDemo} />
              <div className="demo-title">
                <span>{park.sky}</span>
                <strong>{park.name}</strong>
              </div>
            </>
          )}
          <div className="hud" ref={hud}>
            <div className="segment dark">
              {tools.map(([k, name, I]) => (
                <button
                  key={k}
                  aria-label={name}
                  title={name + ' camera'}
                  aria-pressed={mode === k}
                  onClick={() => navigate(k)}
                >
                  <I />
                  <span>{name}</span>
                </button>
              ))}
              <button
                ref={demoButton}
                title="Cinematic park preview (4)"
                aria-label="Demo"
                disabled={!!error}
                onClick={startDemo}
              >
                <Clapperboard />
                <span>Demo</span>
              </button>
            </div>
            <button
              className="icon dark fit"
              title="Frame park (F)"
              aria-label="Frame park"
              onClick={() => view.current?.fit()}
            >
              <Focus />
            </button>
            <RadioPlayer ref={radio} />
            <div className="sky">
              <button
                className="dark skybutton"
                title="Environment, reference deck and graphics"
                aria-label={'Environment: ' + park.sky}
                aria-expanded={skyOpen}
                onClick={() => showSky(!skyOpen)}
              >
                <SkyIcon />
                <span>
                  <small>Scene</small>
                  {park.sky}
                </span>
                <ChevronDown />
              </button>
              {skyOpen && (
                <div className="skymenu dark">
                  {skies.map((s) => {
                    const Icon = skyIcons[s]
                    return (
                      <button
                        key={s}
                        title={s === 'Sloppy Puppy Slugs' ? 'AI art rendered with DeepDream' : undefined}
                        aria-pressed={s === park.sky}
                        onClick={() => {
                          if (s !== park.sky) commit({ ...park, sky: s })
                          if (mode === 'top') setMode('orbit')
                          showSky(false)
                        }}
                      >
                        <Icon />
                        {s}
                        {s === park.sky && <Check />}
                      </button>
                    )
                  })}
                  <hr />
                  <button aria-pressed={retro} onClick={() => toggleRetro(!retro)}>
                    <Monitor />
                    Pixel mode{retro && <Check />}
                  </button>
                  <button aria-pressed={board} onClick={() => toggleBoard(!board)}>
                    <Box />
                    96 mm deck{board && <Check />}
                  </button>
                </div>
              )}
            </div>
            <button
              className="icon dark"
              title="Show grid (G)"
              aria-pressed={grid}
              aria-label="Show grid"
              onClick={() => toggleGrid(!grid)}
            >
              <Grid3X3 />
            </button>
            <button
              className="icon dark expand"
              title="Toggle full viewport"
              aria-label="Toggle full viewport"
              onClick={() => toggleFocus(!focus)}
            >
              {focus ? <Minimize /> : <Maximize />}
            </button>
            {demo && (
              <button className="dark demo-exit" onClick={exitDemo} title="Exit demo (Esc)">
                <X /> Exit demo
              </button>
            )}
          </div>
          <div className="lower">
            <button
              className="boardtag dark"
              onClick={() => setup('project')}
              title="Park setup · rename or resize"
            >
              <LayoutGrid />
              <span className="grid-size">
                {park.cols} × {park.rows}
              </span>
              <i />
              {park.cols * 42} × {park.rows * 42} mm
              <Settings2 />
            </button>
            {poster ? (
              <div className="hints poster-hint dark" role="status">
                <Play fill="var(--lime)" color="var(--lime)" /> Play from {poster.album}
                <i /> {poster.artist}
              </div>
            ) : (
              <button className="hints dark" onClick={help}>
                {active ? (
                  <>
                    <b>WASD</b> Move <b>Q E</b> Up/down <b>Esc</b> Exit
                  </>
                ) : draft ? (
                  <>
                    <Mouse /> Place <b>R</b> Rotate <b>Esc</b> Cancel
                  </>
                ) : (
                  <>
                    <Hand /> {mode === 'top' ? 'Drag to pan' : 'Drag to orbit'}
                    <i />
                    <Mouse /> Scroll to zoom
                  </>
                )}
              </button>
            )}
            {!focus && (
              <button
                className="icon dark mobile-editor"
                onClick={() => setMobile(!mobile)}
                aria-label="Edit piece"
              >
                <SlidersHorizontal />
              </button>
            )}
          </div>
          {active && (
            <div className="flightpad">
              {(
                [
                  ['a', ArrowLeft],
                  ['w', ArrowUp],
                  ['s', ArrowDown],
                  ['d', ArrowRight],
                  ['q', Minus],
                  ['e', Plus],
                ] as const
              ).map(([k, I]) => (
                <button
                  key={k}
                  className="dark icon"
                  aria-label={'Move ' + k}
                  onPointerDown={(e) => {
                    e.currentTarget.setPointerCapture(e.pointerId)
                    view.current?.movement.add(k)
                  }}
                  onLostPointerCapture={() => view.current?.movement.delete(k)}
                >
                  <I />
                </button>
              ))}
            </div>
          )}
          {draft && !hint && (
            <div className="placing dark">
              <Move />
              {names[draft.kind]}{' '}
              <button onClick={rotate} aria-label="Rotate preview">
                <RotateCw />
              </button>
              <button onClick={cancel} aria-label="Cancel placement">
                <X />
              </button>
            </div>
          )}
          {hint && (
            <div role="status" className="toast">
              {hint}
            </div>
          )}
        </section>
        <aside>
          <div className="panel-title">
            <SlidersHorizontal /> {draft ? 'Place piece' : 'Inspector'}
            <div className="spacer" />
            <button
              className="icon close"
              title="Deselect"
              onClick={() => {
                if (mobile) setMobile(false)
                else {
                  cancel()
                  select('')
                }
              }}
            >
              <X />
            </button>
          </div>
          {p ? (
            <div className="panel-scroll">
              <div className="headline">
                <h2>{names[p.kind]}</h2>
                <div className="swatch" style={{ background: palette[p.color] }} />
              </div>
              <div className="subline">
                {p.length * 42 - 0.5} × {p.width * 42 - 0.5} mm <i /> {p.turn * 90}°
              </div>
              <div className="rule" />
              <h4>
                Footprint <span>42 mm grid</span>
              </h4>
              <div className="split">
                <Step
                  label="Length"
                  min={minLength(p.kind)}
                  max={10}
                  value={p.length}
                  change={(length) => edit({ length })}
                />
                {!isSquare(p.kind) ? (
                  <Step
                    label="Width"
                    min={1}
                    max={10}
                    value={p.width}
                    change={(width) => edit({ width })}
                  />
                ) : (
                  <span className="square">
                    <SquareDashed />
                    Square · {p.length} × {p.length}
                  </span>
                )}
              </div>
              {p.kind !== 'flat' && (
                <div className="measure">
                  <label htmlFor="rise">
                    Height <b>{p.height} mm</b>
                  </label>
                  <input
                    id="rise"
                    type="range"
                    min="7"
                    max={limit(p)}
                    step="7"
                    value={p.height}
                    style={{ '--fill': ((p.height - 7) / (limit(p) - 7)) * 100 + '%' } as CSSProperties}
                    onPointerDown={() => (slideStart.current = park)}
                    onPointerUp={finishSlide}
                    onPointerCancel={finishSlide}
                    onBlur={finishSlide}
                    onChange={(e) => edit({ height: +e.target.value }, true)}
                  />
                </div>
              )}
              {p.kind === 'rail' && (
                <div className="subline">
                  Fin base {+(railSections(p).base * 2).toFixed(1)} mm <i /> 8 mm crown
                </div>
              )}
              {p.kind === 'stairs' && (
                <>
                  <Step
                    label="Steps"
                    min={2}
                    max={8}
                    value={p.steps}
                    change={(steps) => edit({ steps })}
                  />
                  <label className="switch">
                    Push-in handrail
                    <input
                      type="checkbox"
                      checked={!!p.handrail}
                      onChange={() => edit({ handrail: !p.handrail })}
                    />
                  </label>
                  {p.handrail && <div className="subline">{p.steps + 1} posts · 2 STLs · Print rail flat</div>}
                </>
              )}
              {p.rampProfile && (
                <>
                  <div className="profile-row">
                    <h4 id="profile-label">Profile</h4>
                    <div
                      className="segment dark"
                      role="group"
                      aria-labelledby="profile-label"
                      aria-describedby="profile-hint"
                    >
                      {(['flow', 'vert'] as const).map((shape) => (
                        <button
                          key={shape}
                          aria-pressed={p.rampProfile === shape}
                          onClick={() => p.rampProfile !== shape && edit({ rampProfile: shape })}
                        >
                          <svg
                            viewBox="0 0 20 18"
                            fill="none"
                            stroke="currentColor"
                            strokeLinecap="round"
                            aria-hidden="true"
                          >
                            <path d={shape === 'flow' ? 'M1 4h2c4 0 4 11 16 11' : 'M1 2h5c0 8 4 13 13 13'} />
                          </svg>
                          {rampLabels[shape]}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p id="profile-hint">
                    Flow is gentler to ride up and down. Vert has a steeper edge for grinds.
                  </p>
                  <label className="switch">
                    Coping (+0.2 mm)
                    <input
                      type="checkbox"
                      checked={p.coping}
                      onChange={() => edit({ coping: !p.coping })}
                    />
                  </label>
                </>
              )}
              <div className="rule" />
              <h4>
                Color <span>Preview only</span>
              </h4>
              <div className="palette">
                {palette.map((c, i) => (
                  <button
                    key={i}
                    title={colorNames[i]}
                    aria-label={colorNames[i]}
                    aria-pressed={p.color === i}
                    style={{ background: c }}
                    onClick={() => edit({ color: i })}
                  >
                    {i === p.color && <Check />}
                  </button>
                ))}
              </div>
              <div className="edit-actions">
                <button className="secondary" title="Rotate (R)" onClick={rotate}>
                  <RotateCw />
                  Rotate
                </button>
                <button
                  className="secondary"
                  title="Duplicate (D)"
                  disabled={!!draft}
                  onClick={duplicate}
                >
                  <Copy />
                  Copy
                </button>
                <button
                  className="secondary delete"
                  aria-label={draft ? 'Cancel' : 'Delete piece'}
                  title="Delete"
                  onClick={remove}
                >
                  {draft ? <X /> : <Trash2 />}
                </button>
              </div>
            </div>
          ) : (
            <div className="empty panel-scroll">
              <h2>{park.name}</h2>
              <div className="subline">
                {park.pieces.length} pieces <i /> {park.cols} × {park.rows} grid
              </div>
              <div className="rule" />
              <p>Select a piece in the park to edit it, or choose one from the library to place it.</p>
              <button className="secondary wide" onClick={() => setup('project')}>
                <Settings2 /> Park setup
              </button>
              <button className="secondary wide" onClick={help}>
                <CircleHelp /> Controls
              </button>
            </div>
          )}
        </aside>
      </div>
      <footer>
        <div className="shelf-title">
          <Layers3 />
          Piece library<span className="instruction">Drag onto the grid or click to place</span>
          {trayOverflows && (
            <>
              <div className="spacer" />
              <button
                className="icon"
                aria-label="Previous pieces"
                onClick={() => tray.current?.scrollBy({ left: -390, behavior: 'smooth' })}
              >
                <ChevronLeft />
              </button>
              <button
                className="icon"
                aria-label="Next pieces"
                onClick={() => tray.current?.scrollBy({ left: 390, behavior: 'smooth' })}
              >
                <ChevronRight />
              </button>
            </>
          )}
        </div>
        <div ref={tray} className="shelf">
          {kinds.map((kind, i) => (
            <button
              key={kind}
              className="piece"
              draggable
              aria-pressed={p?.kind === kind}
              onClick={() => pickPiece(create(kind))}
              onDragStart={(e) => {
                const q = create(kind)
                dragPart.current = q
                pickPiece(q)
                e.dataTransfer.setData('text/plain', kind)
                e.dataTransfer.effectAllowed = 'copy'
              }}
              onDragEnd={() => {
                if (dragPart.current) {
                  view.current?.clearGhost()
                  setDraft(null)
                  dragPart.current = null
                }
              }}
            >
              <small>{String(i + 1).padStart(2, '0')}</small>
              {images[kind] ? <img src={images[kind]} alt="" draggable={false} /> : <Box />}
              <span>{names[kind]}</span>
            </button>
          ))}
        </div>
        <div className="credits">
          <div className="tagline">
            <span>
              A vibe-coded skatepark builder for{' '}
              <a href="https://zackfreedman.com/" target="_blank" rel="noopener noreferrer">
                Zack Freedman
              </a>’s{' '}
              <a
                href="https://www.youtube.com/watch?v=ra_9zU-mnl8"
                target="_blank"
                rel="noopener noreferrer"
              >
                Gridfinity
              </a>.
            </span>{' '}
            <span>
              <a href="https://b38tn1k.com" target="_blank" rel="noopener noreferrer">
                B38TN1K
              </a>{' '}
              spent the tokens and made the{' '}
              <a
                href={albumDownload}
                title="Download sk8finity FM Vol. 1 (ZIP)"
                aria-label="Music – download sk8finity FM Vol. 1 (ZIP)"
              >
                music
              </a>, solo and in bands.
            </span>
          </div>
          <nav className="source-links" aria-label="Project links">
            {park.sky === 'Sloppy Puppy Slugs' ? (
              <a
                href="https://github.com/b38tn1k/sk8finity#sloppy-puppy-slugs"
                target="_blank"
                rel="noopener noreferrer"
                title="How DeepDream turned a 360° photograph into Sloppy Puppy Slugs"
              >
                DeepDream AI art <ArrowUpRight />
              </a>
            ) : (
              <a
                href={
                  park.sky === 'Extinction Event'
                    ? 'https://github.com/b38tn1k/sk8finity/blob/main/src/extinction.ts'
                    : 'https://github.com/b38tn1k/sk8finity/blob/main/src/skylines.ts'
                }
                target="_blank"
                rel="noopener noreferrer"
                title={
                  park.sky === 'Extinction Event'
                    ? 'See how the dinosaurs are drawn in code'
                    : 'See how Air Temple is drawn in code'
                }
              >
                Procedural worlds <ArrowUpRight />
              </a>
            )}
            <a
              href="https://github.com/b38tn1k/sk8finity"
              target="_blank"
              rel="noopener noreferrer"
            >
              <GitBranch />
              Grab the code or request features on GitHub
            </a>
          </nav>
        </div>
      </footer>
      {modal === 'export' && <PrintDialog park={park} piece={picked} close={() => show(null)} />}
      {(modal === 'project' || modal === 'new') && (
        <ParkDialog fresh={modal === 'new'} park={park} apply={commit} close={() => show(null)} />
      )}
      {modal === 'presets' && <PresetsDialog apply={commit} close={() => show(null)} />}
      {modal === 'help' && <HelpDialog close={() => show(null)} />}
    </main>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.PROD && ['www.sk8finity.com', 'sk8finity.com'].includes(location.hostname)) {
  inject({
    mode: 'production',
    beforeSend: (event) =>
      event.type === 'pageview' ? { ...event, url: location.origin + location.pathname } : null,
  })
}
