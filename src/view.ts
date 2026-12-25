import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { spot } from './spots'
import { posterAt } from './warehouse'
import type { Album } from './radio'
import { ParkTour } from './demo'
import { constrainView, nearPlane } from './navigation'
import { dispose, fingerboard, ground, lighting, outline, pieceMesh, place, thumbnails } from './meshes'
import { clamp, fits, PITCH, span, type Mode, type Park, type Piece } from './model'

export type Snapshot = {
  park: Park
  selection: string
  place: Piece | null
  mode: Mode
  demo: boolean
  grid: boolean
  retro: boolean
  board: boolean
}
type Callbacks = {
  select: (id: string) => void
  drop: (piece: Piece) => void
  cancel: () => void
  invalid: () => void
  hover: (album?: Album) => void
  playAlbum: (album: Album) => void
  mode: (m: Mode) => void
}
export class View {
  renderer = new T.WebGLRenderer({
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
    powerPreference: 'high-performance',
  })
  camera = new T.PerspectiveCamera(43, 1, 1, 12000)
  private tour?: ParkTour
  private hovered?: Album
  scene = new T.Scene()
  lights = lighting(this.scene)
  controls: OrbitControls
  environment?: ReturnType<typeof spot>
  objects = new Map<string, T.Group>()
  board?: T.Group
  platform?: T.Group
  cursor?: T.Group
  ghost?: T.Group
  candidate: Piece | null = null
  run?: number
  dirty = true
  observer: ResizeObserver
  abort = new AbortController()
  state!: Snapshot
  images: ReturnType<typeof thumbnails>
  drag?: {
    x: number
    y: number
    piece?: Piece
    poster?: Album
    offsetX: number
    offsetY: number
    moved: boolean
    id: number
  }
  movement = new Set<string>()
  yaw = 0
  pitch = 0
  last = 0
  constructor(
    public host: HTMLDivElement,
    public cb: Callbacks,
  ) {
    this.images = thumbnails(this.renderer)
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    const el = this.renderer.domElement
    host.append(el)
    el.setAttribute('aria-label', '3D skatepark editor')
    this.camera.up.set(0, 0, 1)
    const opts = { signal: this.abort.signal }
    el.addEventListener('pointerdown', this.down, { ...opts, capture: true })
    el.addEventListener('pointermove', this.move, opts)
    el.addEventListener('pointerup', this.up, opts)
    el.addEventListener(
      'pointerleave',
      () => {
        if (!this.drag) {
          this.clearGhost()
          this.hover()
        }
      },
      opts,
    )
    el.addEventListener('pointercancel', () => this.stopDrag(), opts)
    el.addEventListener('contextmenu', (e) => e.preventDefault(), opts)
    el.addEventListener(
      'wheel',
      (e) => {
        if (!this.tour && this.state.mode === 'fly') {
          e.preventDefault()
          this.hover()
          this.camera.position.addScaledVector(
            this.camera.getWorldDirection(new T.Vector3()),
            -Math.sign(e.deltaY) * 24,
          )
          this.dirty = true
        }
      },
      { ...opts, passive: false },
    )
    this.controls = new OrbitControls(this.camera, el)
    this.controls.minDistance = 34
    this.controls.maxDistance = 3400
    this.controls.maxPolarAngle = Math.PI * 0.487
    this.controls.zoomToCursor = true
    this.controls.addEventListener('change', () => {
      this.hover()
      this.dirty = true
    })
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    window.addEventListener(
      'keydown',
      (e) => {
        if (
          this.tour ||
          (e.target as HTMLElement)?.closest('input,select,textarea,dialog') ||
          e.altKey ||
          e.metaKey ||
          e.ctrlKey
        )
          return
        if (
          this.state.mode === 'fly' &&
          [
            'w',
            's',
            'a',
            'd',
            'q',
            'e',
            'shift',
            'arrowleft',
            'arrowright',
            'arrowup',
            'arrowdown',
          ].includes(e.key.toLowerCase())
        ) {
          this.movement.add(e.key.toLowerCase())
          e.preventDefault()
        }
      },
      opts,
    )
    window.addEventListener('keyup', (e) => this.movement.delete(e.key.toLowerCase()), opts)
    window.addEventListener(
      'blur',
      () => {
        this.movement.clear()
        this.stopDrag()
      },
      opts,
    )
    this.tick(0)
  }
  update(next: Snapshot) {
    const old = this.state,
      a = old?.park,
      b = next.park
    this.state = next
    this.hover()
    const resize = !a || a.cols !== b.cols || a.rows !== b.rows
    if (resize || old.retro !== next.retro || old.demo !== next.demo) this.resize()
    if (resize || old.grid !== next.grid) {
      if (this.platform) dispose(this.platform)
      this.platform = ground(b, next.grid)
      this.scene.add(this.platform)
    }
    if (a !== b || old?.board !== next.board) {
      if (this.board) dispose(this.board)
      this.board = next.board ? fingerboard(b) : undefined
      if (this.board) this.scene.add(this.board)
    }
    if (resize || a?.sky !== b.sky || !this.environment) {
      if (this.environment) dispose(this.environment.root)
      this.environment = spot(b, () => {
        this.dirty = true
      })
      this.scene.add(this.environment.root)
      const lights = this.environment.lights
      this.lights.fill.color.set(lights.fill)
      this.lights.key.color.set(lights.key)
      this.lights.key.intensity = lights.intensity
      this.lights.front.color.set(lights.front)
    }
    for (const [id, obj] of this.objects) {
      if (!b.pieces.some((p) => p.id === id)) {
        dispose(obj)
        this.objects.delete(id)
      }
    }
    for (const p of b.pieces) {
      const last = a?.pieces.find((t) => t.id === p.id)
      let obj = this.objects.get(p.id)
      if (!obj || last !== p) {
        if (obj) dispose(obj)
        obj = pieceMesh(p)
        this.objects.set(p.id, obj)
        this.scene.add(obj)
      }
      place(obj, p, b)
    }
    if (old?.demo !== next.demo || (next.demo && a !== b)) {
      this.stopDrag()
      this.movement.clear()
      this.tour = next.demo
        ? new ParkTour(b, this.board && new T.Box3().setFromObject(this.board))
        : undefined
      this.host.style.opacity = next.demo ? '0' : ''
    }
    this.environment.root.visible = next.demo || next.mode !== 'top'
    this.scene.background = new T.Color(this.environment.root.visible ? '#1a1927' : '#292938')
    if (this.cursor) dispose(this.cursor)
    this.cursor = undefined
    const sel = b.pieces.find((p) => p.id === next.selection)
    if (sel && !next.place && next.mode !== 'fly') {
      this.cursor = outline(sel, b, '#d3ff27')
      this.scene.add(this.cursor)
    }
    if (old?.place !== next.place || old?.mode !== next.mode || old.park !== b) this.clearGhost()
    if (resize || old?.mode !== next.mode) {
      this.movement.clear()
      this.fit()
    }
    this.setCursor()
    this.dirty = true
  }
  resize() {
    if (!this.state) return
    const w = this.host.clientWidth,
      h = this.host.clientHeight
    if (!w || !h) return
    const ratio = this.state.retro ? Math.min(0.8, 760 / w) : Math.min(window.devicePixelRatio, 1.65)
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w, h, false)
    // The letterboxed preview has its own lens. Don't refit the editor
    // camera when hiding the inspector changes the available space.
    if (this.state.demo) return
    const changed = Math.abs(this.camera.aspect - w / h) > 0.001
    this.camera.aspect = w / h
    this.camera.updateProjectionMatrix()
    if (!this.platform || (changed && this.state.mode !== 'fly')) this.fit()
    this.dirty = true
  }
  fit() {
    const { mode, park } = this.state,
      c = this.camera,
      ctrl = this.controls
    const width = park.cols * PITCH,
      depth = park.rows * PITCH
    const top = mode === 'top',
      fly = mode === 'fly'
    ctrl.enabled = !fly
    ctrl.enableRotate = !top
    ctrl.mouseButtons.LEFT = top ? T.MOUSE.PAN : T.MOUSE.ROTATE
    // The horizon is fixed in world space. Start Orbit low enough to
    // see the scenery and leave headroom for the ramps when framing.
    c.fov = fly ? 70 : top ? 17 : 55
    if (fly) {
      c.position.set(-width * 0.23, -depth * 0.07, 73)
      this.yaw = Math.PI * 0.48
      this.pitch = -0.12
      this.look()
    } else {
      const hf = Math.tan((c.fov * Math.PI) / 360)
      const t = ctrl.target
      t.set(0, 0, top ? 0 : Math.min(36, depth * 0.07))
      if (top) {
        c.position.set(0, -0.01, (Math.max(depth, width / c.aspect) * 0.56) / hf + 95)
        ctrl.maxDistance = 17000
      } else {
        const dir = new T.Vector3(0.32, -1, 0.34).normalize()
        const rx = new T.Vector3().crossVectors(c.up, dir).normalize()
        const ry = new T.Vector3().crossVectors(dir, rx)
        let dist = 0
        for (const x of [-1, 1])
          for (const y of [-1, 1])
            for (const z of [0, 95]) {
              const v = new T.Vector3(x * (width / 2 + 4), y * (depth / 2 + 4), z).sub(t)
              dist = Math.max(
                dist,
                v.dot(dir) +
                  Math.max(Math.abs(v.dot(rx)) / (c.aspect * 0.905), Math.abs(v.dot(ry)) / 0.81) / hf,
              )
            }
        ctrl.maxDistance = Math.max(3400, dist * 2)
        c.position.copy(t).addScaledVector(dir, dist)
      }
      c.lookAt(t)
      ctrl.update()
    }
    c.far = fly ? 12000 : Math.max(12000, ctrl.maxDistance * 4)
    c.updateProjectionMatrix()
    this.dirty = true
  }
  look() {
    this.hover()
    const c = this.camera
    this.pitch = clamp(this.pitch, -1.52, 1.52)
    c.lookAt(
      c.position
        .clone()
        .add(
          new T.Vector3(
            Math.sin(this.yaw) * Math.cos(this.pitch),
            Math.cos(this.yaw) * Math.cos(this.pitch),
            Math.sin(this.pitch),
          ),
        ),
    )
    this.dirty = true
  }
  ray(x: number, y: number) {
    const box = this.host.getBoundingClientRect(),
      ray = new T.Raycaster()
    ray.setFromCamera(
      new T.Vector2(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2),
      this.camera,
    )
    return ray
  }
  point(x: number, y: number) {
    const v = this.ray(x, y).ray.intersectPlane(new T.Plane(new T.Vector3(0, 0, 1), 0), new T.Vector3())
    return v ? { x: v.x / 42 + this.state.park.cols / 2, y: v.y / 42 + this.state.park.rows / 2 } : null
  }
  pick(x: number, y: number) {
    const hits = this.ray(x, y).intersectObjects([...this.objects.values()], true)
    let o: T.Object3D | null = hits[0]?.object
    while (o && !o.userData.piece) o = o.parent
    return this.state.park.pieces.find((p) => p.id === o?.userData.piece)
  }
  private poster(x: number, y: number) {
    const env = this.environment
    if (!env || !('posters' in env) || !env.root.visible || this.state.place || this.tour) return
    return posterAt(this.ray(x, y), env.posters, this.scene)
  }
  private setCursor(interactive = false) {
    this.renderer.domElement.style.cursor = this.state.place
      ? 'crosshair'
      : interactive
        ? 'pointer'
        : this.state.mode === 'fly'
          ? 'move'
          : 'grab'
  }
  private hover(album?: Album) {
    if (this.hovered === album) return
    this.hovered = album
    this.cb.hover(album)
    this.setCursor(!!album)
  }
  down = (e: PointerEvent) => {
    if (this.drag) {
      // A second finger means a camera gesture, even if the first finger stays put.
      if (this.drag.poster) this.drag.moved = true
      return
    }
    if (this.tour || e.button !== 0) return
    const { clientX: x, clientY: y } = e,
      s = this.state
    this.hover()
    const poster = e.isPrimary && !e.shiftKey && !e.ctrlKey && !e.metaKey ? this.poster(x, y) : undefined
    const p = poster || s.mode === 'fly' || s.place || e.shiftKey ? undefined : this.pick(x, y)
    const point = this.point(x, y)
    this.drag = {
      x,
      y,
      id: e.pointerId,
      piece: p,
      poster,
      offsetX: p && point ? point.x - p.x : 0,
      offsetY: p && point ? point.y - p.y : 0,
      moved: false,
    }
    if (p || s.place || s.mode === 'fly') {
      this.controls.enabled = false
      this.renderer.domElement.setPointerCapture(e.pointerId)
    }
  }
  move = (e: PointerEvent) => {
    if (this.tour) return
    const d = this.drag,
      x = e.clientX,
      y = e.clientY
    if (d && e.pointerId !== d.id) return
    if (d && Math.hypot(x - d.x, y - d.y) > 4) d.moved = true
    if (!d && !this.state.place && !e.buttons && e.pointerType !== 'touch') {
      const album = this.poster(x, y)
      this.hover(album)
      if (!album && this.state.mode !== 'fly') this.setCursor(!!this.pick(x, y))
    }
    if (this.state.mode === 'fly') {
      if (d?.moved) {
        this.yaw += (x - d.x) * 0.004
        this.pitch -= (y - d.y) * 0.004
        d.x = x
        d.y = y
        this.look()
      }
      return
    }
    const p = this.state.place ?? (d?.moved ? d.piece : undefined)
    if (p) this.preview(p, x, y, !!d?.piece)
  }
  preview(p: Piece, x: number, y: number, moving = false) {
    const [w, h] = span(p),
      pt = this.point(x, y)
    if (!pt) {
      this.clearGhost()
      return
    }
    const q = {
      ...p,
      x: Math.round(pt.x - (moving ? this.drag!.offsetX : w / 2)),
      y: Math.round(pt.y - (moving ? this.drag!.offsetY : h / 2)),
    }
    if (
      this.candidate?.id === q.id &&
      this.candidate.x === q.x &&
      this.candidate.y === q.y &&
      q.turn === this.candidate.turn
    )
      return
    this.clearGhost()
    const ok = fits(this.state.park, q)
    const mesh = pieceMesh(q)
    place(mesh, q, this.state.park)
    mesh.traverse((o) => {
      if (o instanceof T.Mesh) {
        for (const mat of Array.isArray(o.material) ? o.material : [o.material]) {
          mat.transparent = true
          mat.opacity = 0.68
          mat.depthWrite = false
          if (!ok) mat.color.set('#ff2436')
        }
      }
    })
    const g = new T.Group()
    g.add(mesh, outline(q, this.state.park, ok ? '#ccff15' : '#ff2048', true))
    this.ghost = g
    if (moving) this.objects.get(q.id)!.visible = false
    this.scene.add(g)
    this.candidate = q
    this.dirty = true
  }
  commitDrop() {
    const q = this.candidate
    if (q && fits(this.state.park, q)) this.cb.drop(q)
    else this.cb.invalid()
    this.clearGhost()
  }
  up = (e: PointerEvent) => {
    const d = this.drag
    if (!d || e.pointerId !== d.id) return
    if (d.poster && !d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) <= 4) {
      if (this.poster(e.clientX, e.clientY) === d.poster) this.cb.playAlbum(d.poster)
    } else if (this.state.mode !== 'fly') {
      if (this.state.place) {
        this.preview(this.state.place, e.clientX, e.clientY)
        this.commitDrop()
      } else if (d.moved && d.piece) this.commitDrop()
      else if (!d.moved) this.cb.select(d.piece?.id ?? '')
    }
    this.stopDrag()
  }
  clearGhost() {
    if (this.ghost) dispose(this.ghost)
    this.ghost = undefined
    this.candidate = null
    this.objects.forEach((o) => (o.visible = true))
    this.dirty = true
  }
  stopDrag() {
    this.drag = undefined
    this.controls.enabled = !this.state?.demo && this.state?.mode !== 'fly'
    this.clearGhost()
  }
  tick = (t: number) => {
    this.run = requestAnimationFrame(this.tick)
    const dt = Math.min(0.06, (t - this.last) / 1000)
    this.last = t
    if (!this.state) return
    if (this.tour) {
      const canvas = this.renderer.domElement
      if (!canvas.width || !canvas.height) return
      const opacity = this.tour.advance(dt, canvas.width / canvas.height)
      this.host.style.opacity = String(opacity)
      this.environment?.update(this.tour.camera, false)
      this.renderer.render(this.scene, this.tour.camera)
      return
    }
    const c = this.camera
    if (this.state.mode === 'fly' && this.movement.size) {
      const hit = (k: string) => Number(this.movement.has(k))
      this.yaw += (hit('arrowright') - hit('arrowleft')) * dt * 1.6
      this.pitch += (hit('arrowup') - hit('arrowdown')) * dt * 1.4
      this.look()
      const v = c.getWorldDirection(new T.Vector3()).multiplyScalar(hit('w') - hit('s'))
      v.addScaledVector(new T.Vector3(Math.cos(this.yaw), -Math.sin(this.yaw), 0), hit('d') - hit('a'))
      v.z += hit('e') - hit('q')
      c.position.addScaledVector(v.normalize(), dt * (hit('shift') ? 650 : 195))
    }
    if (!this.dirty) return
    constrainView(c.position, this.controls.target, this.state.mode, this.state.park)
    const near = nearPlane(c.position.z, this.state.mode)
    if (c.near !== near) {
      c.near = near
      c.updateProjectionMatrix()
    }
    if (this.state.mode !== 'top') this.environment?.update(c, this.state.mode === 'fly')
    this.renderer.render(this.scene, c)
    this.dirty = false
  }
  destroy() {
    cancelAnimationFrame(this.run!)
    this.abort.abort()
    this.observer.disconnect()
    this.controls.dispose()
    dispose(this.scene)
    this.environment?.root.removeFromParent()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
