import { attractor } from './scenes/attractor'
import { boids } from './scenes/boids'
import { clock } from './scenes/clock'
import { flow } from './scenes/flow'
import { physarum } from './scenes/physarum'
import type { Palette, Scene, SceneDef, SceneId, Settings } from './types'
import { PALETTES, pick } from './util'

export const SCENES: SceneDef[] = [flow, boids, attractor, physarum, clock]

const FADE_MS = 1200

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
    const first = settings.scene ? SCENES.find((s) => s.id === settings.scene)! : pick(SCENES)
    this.build(first)
    this.raf = requestAnimationFrame(this.loop)
  }

  destroy() {
    cancelAnimationFrame(this.raf)
    window.removeEventListener('resize', this.onResize)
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
    this.scene = def.create({ ctx: this.ctx, w, h, palette: this.palette })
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

  private loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min((now - (this.last || now)) / 1000, 0.05)
    this.last = now
    if (this.paused || !this.scene) return
    this.scene.frame(dt, (now - this.started) / 1000)
    if (this.changeAt && now >= this.changeAt) {
      this.changeAt = 0
      // Cycle to a different, random scene.
      this.go(pick(SCENES.filter((s) => s !== this.def)))
    }
  }
}
