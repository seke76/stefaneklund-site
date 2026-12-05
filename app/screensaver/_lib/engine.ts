import { attractor } from './scenes/attractor'
import { boids } from './scenes/boids'
import { clock } from './scenes/clock'
import { flow } from './scenes/flow'
import { physarum } from './scenes/physarum'
import type { Palette, Pointer, Scene, SceneDef, SceneId, Settings } from './types'
import { PALETTES, pick } from './util'

export const SCENES: SceneDef[] = [flow, boids, attractor, physarum, clock]

const FADE_MS = 1200
/** The pointer stops affecting the scene after this long without movement. */
const POINTER_IDLE_MS = 3000

export interface EngineState {
  scene: SceneId
  palette: Palette
  paused: boolean
}

/**
 * Runs the animation loop on one canvas: creates scenes, switches between them with a
 * fade, and rebuilds the current scene when the window is resized.
 */
export class Engine {
  private ctx: CanvasRenderingContext2D
  private scene: Scene | null = null
  private def: SceneDef = SCENES[0]
  private palette: Palette = PALETTES[0]
  private started = 0
  private last = 0
  private raf = 0
  private changeAt = 0
  private switching = false
  private paused = false
  private resizeTimer = 0
  private lastMove = 0
  private held = false
  private pointer: Pointer = { x: 0, y: 0, vx: 0, vy: 0, active: false, down: false }
  settings: Settings

  constructor(
    private canvas: HTMLCanvasElement,
    settings: Settings,
    private onChange: (s: EngineState) => void,
  ) {
    this.ctx = canvas.getContext('2d', { alpha: false })!
    this.settings = settings
    this.canvas.style.transition = `opacity ${FADE_MS}ms ease`
    window.addEventListener('resize', this.onResize)
    window.addEventListener('pointermove', this.onPointer)
    window.addEventListener('pointerdown', this.onPointer)
    window.addEventListener('pointerup', this.onPointerUp)
    window.addEventListener('pointercancel', this.onPointerUp)
    document.documentElement.addEventListener('pointerleave', this.onPointerLeave)
    const first = settings.scene ? SCENES.find((s) => s.id === settings.scene)! : pick(SCENES)
    this.build(first)
    this.raf = requestAnimationFrame(this.loop)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.onResize)
    window.removeEventListener('pointermove', this.onPointer)
    window.removeEventListener('pointerdown', this.onPointer)
    window.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('pointercancel', this.onPointerUp)
    document.documentElement.removeEventListener('pointerleave', this.onPointerLeave)
    clearTimeout(this.resizeTimer)
  }

  /** Applies new settings; switches scene if the fixed scene or palette changed. */
  update(settings: Settings) {
    this.settings = settings
    if (settings.scene && settings.scene !== this.def.id) this.go(SCENES.find((s) => s.id === settings.scene)!)
    else if (settings.palette && settings.palette !== this.palette.id) this.go(this.def)
    else this.schedule()
  }

  next(dir = 1) {
    const i = SCENES.indexOf(this.def)
    this.go(SCENES[(i + dir + SCENES.length) % SCENES.length])
  }

  /** Same scene again, with a new palette (unless fixed) and new random parameters. */
  reroll() {
    this.go(this.def)
  }

  togglePause() {
    this.paused = !this.paused
    this.emit()
  }

  private go(def: SceneDef) {
    if (this.switching) return
    this.switching = true
    this.canvas.style.opacity = '0'
    setTimeout(() => {
      this.build(def)
      this.canvas.style.opacity = '1'
      this.switching = false
    }, FADE_MS)
  }

  private build(def: SceneDef) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const w = window.innerWidth
    const h = window.innerHeight
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.def = def
    const fixed = PALETTES.find((p) => p.id === this.settings.palette)
    this.palette = fixed ?? pick(PALETTES.filter((p) => p !== this.palette))
    this.scene = def.create({ ctx: this.ctx, w, h, palette: this.palette, pointer: this.pointer })
    this.started = performance.now()
    this.schedule()
    this.emit()
  }

  private schedule() {
    this.changeAt = this.settings.scene || !this.settings.minutes ? 0 : performance.now() + this.settings.minutes * 60_000
  }

  private emit() {
    this.onChange({ scene: this.def.id, palette: this.palette, paused: this.paused })
  }

  private onResize = () => {
    clearTimeout(this.resizeTimer)
    this.resizeTimer = window.setTimeout(() => this.build(this.def), 250)
  }

  private onPointer = (e: PointerEvent) => {
    // Ignore the control panel and its buttons.
    if (e.target !== this.canvas) return
    const p = this.pointer
    const now = performance.now()
    if (now - this.lastMove < 200) {
      p.vx = p.vx * 0.6 + (e.clientX - p.x) * 0.4
      p.vy = p.vy * 0.6 + (e.clientY - p.y) * 0.4
    } else {
      p.vx = p.vy = 0
    }
    p.x = e.clientX
    p.y = e.clientY
    this.lastMove = now
    if (e.type === 'pointerdown') this.held = true
  }

  private onPointerUp = () => {
    this.held = false
  }

  private onPointerLeave = () => {
    this.held = false
    this.lastMove = 0
  }

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min((now - (this.last || now)) / 1000, 0.05)
    this.last = now
    const p = this.pointer
    // A held button counts as activity, so holding still keeps the effect going.
    p.active = this.settings.interact && (this.held || now - this.lastMove < POINTER_IDLE_MS)
    p.down = p.active && this.held
    p.vx *= 0.9
    p.vy *= 0.9
    if (this.paused || !this.scene) return
    this.scene.frame(dt, (now - this.started) / 1000)
    if (this.changeAt && now >= this.changeAt) {
      this.changeAt = 0
      // Cycle to a different, random scene.
      this.go(pick(SCENES.filter((s) => s !== this.def)))
    }
  }
}
