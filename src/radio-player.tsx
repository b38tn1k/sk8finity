import {
  useEffect,
  useEffectEvent,
  useImperativeHandle,
  useRef,
  useState,
  type CSSProperties,
  type Ref,
} from 'react'
import {
  ArrowUpRight,
  ChevronDown,
  Download,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  Radio,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react'
import {
  albumPage,
  artists,
  asset,
  formatTime,
  fromAlbum,
  startVisit,
  step,
  tune,
  record,
  includeExtras,
  type Album,
  type Station,
} from './radio'
import './radio.css'

function getSetting(key: string) {
  try {
    return localStorage.getItem('fm.' + key)
  } catch {
    return null
  }
}
function storeSetting(key: string, value: string) {
  try {
    localStorage.setItem('fm.' + key, value)
  } catch {
    /* Private browsing */
  }
}
function newVisit() {
  const artist = getSetting('artist') ?? ''
  const key = 'openers.' + (artists.includes(artist) ? artist : 'all')
  const recent = getSetting(key)
  return { key, ...startVisit(artist, recent ? recent.split('\n') : []) }
}

export type RadioHandle = { playAlbum: (album: Album) => void }

export function RadioPlayer({ ref }: { ref: Ref<RadioHandle> }) {
  const [visit] = useState(newVisit)
  const [station, setStation] = useState(visit.station)
  const library = useRef(record)
  useEffect(() => {
    storeSetting(visit.key, visit.history.join('\n'))
  }, [visit])
  useEffect(() => {
    // Plain Vite and offline builds always have the curated album.
    if (!import.meta.env.PROD || !['www.sk8finity.com', 'sk8finity.com'].includes(location.hostname))
      return
    const controller = new AbortController()
    fetch('/api/radio', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        const next = includeExtras(data)
        if (next === record || controller.signal.aborted) return
        library.current = next
        setStation((s) => tune(s.artist, s.shuffle, s.songs[s.index], Math.random, next))
      })
      .catch(() => {
        /* Radio still works if bonus tracks are unavailable. */
      })
    return () => controller.abort()
  }, [])
  const current = station.songs[station.index]
  const [open, setOpen] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState(false)
  const [volume, setVolume] = useState(() => {
    const v = Number(getSetting('volume') ?? 0.55)
    return v >= 0 && v <= 1 ? v : 0.55
  })
  const [elapsed, setElapsed] = useState(0)
  const [duration, setDuration] = useState(0)
  const audio = useRef<HTMLAudioElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const opener = useRef<HTMLButtonElement>(null)
  const selectedRow = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!open || !selectedRow.current) return
    const row = selectedRow.current
    const queue = row.parentElement!
    const delta = row.getBoundingClientRect().top - queue.getBoundingClientRect().top
    if (delta < 0 || delta + row.offsetHeight > queue.clientHeight) queue.scrollTop += delta
  }, [open, station])
  const noticeTimer = useRef<number | undefined>(undefined)
  const request = useRef(0)
  const previousVolume = useRef(0.55)
  const total = duration || current.seconds

  useEffect(() => {
    audio.current!.muted = volume === 0
    audio.current!.volume = volume
    if (volume) previousVolume.current = volume
    storeSetting('volume', String(volume))
  }, [volume])
  useEffect(() => () => clearTimeout(noticeTimer.current), [])
  useEffect(() => {
    if (!open) return
    function outside(e: Event) {
      if (!box.current?.contains(e.target as Node)) setOpen(false)
    }
    function escape(e: KeyboardEvent) {
      if (e.key !== 'Escape') return
      e.stopPropagation()
      setOpen(false)
      requestAnimationFrame(() => opener.current?.focus())
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape, true)
    }
  }, [open])
  function fail() {
    setLoading(false)
    setPlaying(false)
    setError('Track unavailable. Retry or skip.')
    setOpen(true)
  }
  function play(next: Station, restart = false) {
    const media = audio.current!
    const song = next.songs[next.index]
    const url = asset(song.audio)
    const id = ++request.current
    setError('')
    // Keep a single audio element. Start synchronously in the click handler for mobile browsers.
    if (media.src !== url || media.error) media.src = url
    if (restart) media.currentTime = 0
    setPlaying(true)
    setLoading(true)
    media
      .play()
      .then(() => {
        if (id !== request.current) return
        setLoading(false)
        setNotice(!open)
        clearTimeout(noticeTimer.current)
        noticeTimer.current = window.setTimeout(() => setNotice(false), 3300)
      })
      .catch(() => {
        if (id === request.current) fail()
      })
  }
  function pause() {
    ++request.current
    audio.current!.pause()
    setPlaying(false)
    setLoading(false)
    setNotice(false)
  }
  function choose(next: Station, start = playing, restart = true) {
    setStation(next)
    if (!restart && next.songs[next.index] === current) return
    setElapsed(0)
    setDuration(0)
    setError('')
    if (start) play(next, true)
    else {
      pause()
      const media = audio.current!
      media.removeAttribute('src')
      media.load()
    }
  }
  function next() {
    choose(step(station, 1))
  }
  // Keep playback in the pointer gesture, including on mobile.
  useImperativeHandle(ref, () => ({
    playAlbum(album) {
      const next = fromAlbum(station, album, library.current)
      if (next) choose(next, true)
    },
  }))
  // Back/forward cache restores the existing component without mounting it again.
  const returnVisit = useEffectEvent(() => {
    const { key, station, history } = newVisit()
    storeSetting(key, history.join('\n'))
    choose(tune(station.artist, true, station.songs[0], Math.random, library.current), false)
  })
  useEffect(() => {
    function onShow(event: PageTransitionEvent) {
      if (event.persisted) returnVisit()
    }
    window.addEventListener('pageshow', onShow)
    return () => window.removeEventListener('pageshow', onShow)
  }, [])
  const skipFromDevice = useEffectEvent((delta: -1 | 1) => choose(step(station, delta)))
  // Register with the OS only when the listener has started audio.
  useEffect(() => {
    if (!('mediaSession' in navigator) || !audio.current?.hasAttribute('src') || error) return
    const session = navigator.mediaSession
    if (typeof MediaMetadata !== 'undefined') {
      session.metadata = new MediaMetadata({
        artist: current.artist,
        title: current.title,
        album: current.album,
        artwork: current.cover ? [{ src: asset(current.cover) }] : [],
      })
    }
    const supported: MediaSessionAction[] = []
    for (const action of ['previoustrack', 'nexttrack'] as const) {
      try {
        session.setActionHandler(action, () => skipFromDevice(action === 'nexttrack' ? 1 : -1))
        supported.push(action)
      } catch {
        /* Some devices only expose native play and pause. */
      }
    }
    return () => {
      session.metadata = null
      for (const action of supported) session.setActionHandler(action, null)
    }
  }, [current, playing, error])

  const transport = (
    <>
      <button
        className="fm-play"
        aria-label={playing ? 'Pause music' : 'Play music'}
        title={playing ? 'Pause music' : 'Play music'}
        onClick={() => (playing ? pause() : play(station))}
      >
        {loading ? (
          <LoaderCircle className="fm-loading" />
        ) : playing ? (
          <Pause fill="currentColor" />
        ) : (
          <Play fill="currentColor" />
        )}
      </button>
      <button className="fm-next" aria-label="Next track" title="Next track" onClick={next}>
        <SkipForward fill="currentColor" />
      </button>
    </>
  )
  const brand = (
    <span className="fm-brand">
      sk<span>8</span>finity <b>FM</b>
    </span>
  )
  const cover = (
    <img
      className="fm-cover"
      src={current.cover ? asset(current.cover) : '/fm.svg'}
      alt={current.album + ' cover'}
      draggable={false}
    />
  )
  return (
    <div
      className={'radio' + (open ? ' fm-open' : '')}
      ref={box}
      role="region"
      aria-label="sk8finity FM"
      onKeyDown={(e) => {
        if (open && !e.ctrlKey && !e.metaKey) e.stopPropagation()
      }}
    >
      <audio
        ref={audio}
        preload="none"
        onTimeUpdate={(e) => setElapsed(e.currentTarget.currentTime || 0)}
        onDurationChange={(e) =>
          setDuration(Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)
        }
        onEnded={() => choose(step(station, 1), true)}
        onPause={(e) => {
          if (e.currentTarget.paused && !e.currentTarget.ended) {
            setPlaying(false)
            setLoading(false)
            setNotice(false)
          }
        }}
        onPlaying={() => {
          setPlaying(true)
          setLoading(false)
        }}
        onWaiting={() => {
          if (!audio.current?.paused) setLoading(true)
        }}
        onError={(e) => {
          if (e.currentTarget.error && e.currentTarget.hasAttribute('src')) fail()
        }}
      />
      {!open && notice && (
        <div className="fm-notice" role="status">
          {cover}
          <div>
            <small>NOW PLAYING</small>
            <strong>{current.title}</strong>
            <span>{current.artist}</span>
          </div>
        </div>
      )}
      <div className="fm-strip dark">
        <button
          className="fm-expand"
          ref={opener}
          aria-expanded={open}
          aria-label={open ? 'Collapse radio' : 'Open radio and playlist'}
          title={current.artist + ' — ' + current.title + ' · Open playlist'}
          onClick={() => {
            setOpen((v) => !v)
            setNotice(false)
          }}
        >
          {cover}
          <span className="fm-label">
            {brand}
            <span className="fm-caption">{current.title}</span>
          </span>
          <span className={'fm-bars' + (playing && !loading ? ' moving' : '')} aria-hidden="true">
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
          <ChevronDown />
        </button>
        {!open && transport}
      </div>
      {open && (
        <div className="fm-panel" aria-label="Radio controls">
          <div className="fm-heading">
            <Radio />
            {brand}
            <small>42.0 MHz</small>
            <button
              autoFocus
              title="Close radio"
              aria-label="Close radio"
              onClick={() => {
                setOpen(false)
                requestAnimationFrame(() => opener.current?.focus())
              }}
            >
              <X />
            </button>
          </div>
          <div className="fm-track">
            <a
              href={current.bandcamp}
              target="_blank"
              rel="noreferrer"
              aria-label={'Listen to ' + current.title + ' on Bandcamp'}
            >
              {cover}
            </a>
            <div aria-live="polite">
              <small>{current.artist}</small>
              <strong>{current.title}</strong>
              <span>{current.album}</span>
              <a href={current.bandcamp} target="_blank" rel="noreferrer">
                Bandcamp <ArrowUpRight />
              </a>
            </div>
          </div>
          <div className="fm-seek">
            {formatTime(elapsed)}
            <input
              type="range"
              min={0}
              max={total}
              value={Math.min(total, elapsed)}
              step={0.1}
              aria-label="Track position"
              aria-valuetext={formatTime(elapsed)}
              disabled={!duration}
              style={{ '--progress': (elapsed / (total || 1)) * 100 + '%' } as CSSProperties}
              onChange={(e) => {
                const n = Number(e.target.value)
                audio.current!.currentTime = n
                setElapsed(n)
              }}
            />
            {formatTime(total)}
          </div>
          <div className="fm-buttons">
            <button
              aria-label="Shuffle"
              aria-pressed={station.shuffle}
              title="Shuffle"
              onClick={() =>
                choose(
                  tune(station.artist, !station.shuffle, current, Math.random, library.current),
                  playing,
                  false,
                )
              }
            >
              <Shuffle />
            </button>
            <button
              aria-label="Previous track"
              title="Previous track"
              onClick={() => choose(step(station, -1))}
            >
              <SkipBack fill="currentColor" />
            </button>
            {transport}
            <button
              className="fm-sound"
              aria-label={volume ? 'Mute music' : 'Unmute music'}
              title={volume ? 'Mute' : 'Unmute'}
              onClick={() => setVolume(volume ? 0 : previousVolume.current)}
            >
              {volume === 0 ? <VolumeX /> : volume < 0.5 ? <Volume1 /> : <Volume2 />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              aria-label="Music volume"
              value={volume}
              style={{ '--progress': volume * 100 + '%' } as CSSProperties}
              onChange={(e) => setVolume(Number(e.target.value))}
            />
          </div>
          {error && <div role="alert">{error}</div>}
          <div className="fm-queue">
            <span>
              <Music2 />
              Playlist <small>{station.songs.length}</small>
            </span>
            <select
              aria-label="Filter by artist"
              value={station.artist}
              onChange={(e) => {
                const name = e.target.value
                storeSetting('artist', name)
                choose(
                  tune(name, station.shuffle, current, Math.random, library.current),
                  playing,
                  false,
                )
              }}
            >
              <option value="">All artists</option>
              {artists.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>
          </div>
          <div className="fm-list">
            {station.songs.map((song, index) => (
              <button
                key={song.audio}
                ref={current === song ? selectedRow : null}
                aria-current={current === song ? 'true' : undefined}
                aria-label={'Play ' + song.title + ' by ' + song.artist}
                onClick={() => choose({ ...station, index }, true)}
              >
                <span>{String(index + 1).padStart(2, '0')}</span>
                <img loading="lazy" alt="" src={song.cover ? asset(song.cover) : '/fm.svg'} />
                <div>
                  <strong>{song.title}</strong>
                  <small>{song.artist}</small>
                </div>
                <span>{formatTime(song.seconds)}</span>
              </button>
            ))}
          </div>
          <a className="fm-album" href={albumPage} target="_blank" rel="noreferrer">
            <Download />
            Get the album <span>VOL. 1</span>
            <ArrowUpRight />
          </a>
        </div>
      )}
    </div>
  )
}
