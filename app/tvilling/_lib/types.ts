/*
 * Shared constants and types for Tvillingstjärnan. Everything happens on a 256×240 canvas
 * (the old console resolution) that the page scales up with sharp pixels.
 */

/** Screen width and height in game pixels. */
export const W = 256
export const H = 240
/** Height of the playfield; the HUD fills the rest of the screen below it. */
export const PH = 208

export type PlayerId = 0 | 1

/** One player's controls this frame. */
export type Buttons = {
  up: boolean
  down: boolean
  left: boolean
  right: boolean
  fire: boolean
  /** Activates the highlighted cell on the power-up meter. */
  power: boolean
}

/** The power-up meter, left to right. Each picked-up capsule moves the cursor one step. */
export const POWERS = ['FART', 'BOMB', 'SNETT', 'LASER', 'KLON', 'SKÖLD'] as const
export type Power = (typeof POWERS)[number]

export const MAX_SPEED = 4
export const MAX_CLONES = 2
/** Hits the shield takes before it is gone. */
export const SHIELD_HITS = 8

export type Player = {
  id: PlayerId
  /** Has pressed fire to take part in this game. */
  joined: boolean
  alive: boolean
  /** Died with no lives left in the shared pool; sits out until the stage is cleared. */
  out: boolean
  x: number
  y: number
  /** -1 banking up, 0 level, 1 banking down (which ship frame to draw). */
  bank: number
  /** Frames left until respawn while dead. */
  deathTimer: number
  /** Frames left of blinking invulnerability after a respawn. */
  invuln: number
  // Power-ups
  speed: number // 0..MAX_SPEED
  bomb: boolean
  snett: boolean // diagonal second shot; excludes laser
  laser: boolean // excludes snett
  clones: number // 0..MAX_CLONES, orbs that follow and copy the shots
  shield: number // hits left, 0 = none
  /** Highlighted cell on the meter, -1 = none. */
  cursor: number
  // Bookkeeping
  score: number
  kills: number
  fireCd: number
  bombCd: number
  /** Recent positions, newest first; the clones fly along it. */
  trail: { x: number; y: number }[]
}

export type ShotKind = 'shot' | 'snett' | 'laser' | 'bomb'

export type Shot = {
  kind: ShotKind
  owner: PlayerId
  /** 0 = the ship, 1.. = a clone. Limits how many shots each source has in the air. */
  src: number
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  /** Bombs: rolling along the ground. */
  rolling: boolean
  /** Lasers pierce: enemies already hit by this beam. */
  hit: number[]
  dead: boolean
}

export type EnemyKind = 'fan' | 'kastare' | 'walker' | 'turret' | 'hatch' | 'drone' | 'crystal' | 'shard' | 'chunk'

export type Enemy = {
  id: number
  kind: EnemyKind
  x: number
  y: number
  vx: number
  vy: number
  w: number
  h: number
  hp: number
  score: number
  /** Red variant: drops a capsule when destroyed. */
  carrier: boolean
  /** 1 = stands on the floor, -1 = hangs from the ceiling. */
  side: 1 | -1
  /** Formation the enemy belongs to (fans), -1 = none. */
  wave: number
  /** Movement pattern or state, depends on the kind. */
  mode: number
  /** Target height, used by fans. */
  ty: number
  t: number
  cd: number
  /** Aim angle, used for turret barrels. */
  aim: number
  flash: number
  dead: boolean
}

export type EBullet = {
  x: number
  y: number
  vx: number
  vy: number
  dead: boolean
}

export type Capsule = { x: number; y: number; t: number; dead: boolean }

/** A particle. `color`: 0 = fire, 1 = small spark, 2 = smoke. */
export type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; color: number }

/** The expanding shock ring of an explosion. */
export type Ring = { x: number; y: number; t: number; max: number; r: number }

export type Banner = { text: string; sub?: string; t: number; len: number }

export type GameState = 'title' | 'play' | 'clear' | 'over'

/** Events the page cares about (they become statistics beacons). */
export type GameEvent = 'start' | 'start2p' | 'boss'
