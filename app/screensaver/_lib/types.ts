/** Identifies a scene. Also used in the URL (`?scene=flow`). */
export type SceneId = 'flow' | 'boids' | 'attractor' | 'physarum' | 'clock'

export interface Palette {
  /** Used in the URL (`?palette=ember`). */
  id: string
  /** Shown in the control panel. */
  name: string
  /** Background colour (hex). Trails fade towards it. */
  bg: string
  /** Particle colours (hex), 3–5 of them. */
  colors: string[]
}

/**
 * Mouse/touch position, shared by the engine and the current scene and updated in place.
 * Scenes read it every frame and should ignore it while `active` is false.
 */
export interface Pointer {
  /** Position in CSS pixels. */
  x: number
  y: number
  /** Smoothed velocity in CSS pixels per frame. */
  vx: number
  vy: number
  /** True when interaction is switched on and the pointer has moved recently. */
  active: boolean
  /** Mouse button or finger held down (only true while `active`). */
  down: boolean
}

/** What a scene gets when it is created. A new scene is created on every scene change and resize. */
export interface SceneContext {
  ctx: CanvasRenderingContext2D
  /** Size in CSS pixels; the context is already scaled for the device pixel ratio. */
  w: number
  h: number
  palette: Palette
  pointer: Pointer
}

export interface Scene {
  /** Draws one frame. `dt` is seconds since the last frame (capped), `t` seconds since the scene started. */
  frame(dt: number, t: number): void
}

export interface SceneDef {
  id: SceneId
  /** Shown in the control panel (Swedish). */
  name: string
  create(c: SceneContext): Scene
}

/** User settings, mirrored in the URL so a set-up screen can be bookmarked. */
export interface Settings {
  /** Fixed scene, or null to cycle through all scenes. */
  scene: SceneId | null
  /** Fixed palette id, or null for a random palette on every scene change. */
  palette: string | null
  /** Minutes between scene changes when cycling. */
  minutes: number
  /** Whether the scenes react to the mouse or touch. */
  interact: boolean
}
