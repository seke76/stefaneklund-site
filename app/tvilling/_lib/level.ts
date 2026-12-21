/*
 * Stage 1, Norrsken: the terrain and the schedule of enemies.
 *
 * The world is a long strip that scrolls left. Terrain is stored per 2-pixel column as the
 * y where the ceiling ends and where the floor begins. Sections:
 *
 *   0–1100       open space
 *   1100–2800    Isbergen: ice mountains on the floor, some on the ceiling
 *   2800–3800    Kristallfältet: open, full of crystal blocks
 *   3800–5100    Isgrottan: a cave with walls above and below
 *   5100–        open space, the boss arena (the screen stops at BOSS_AT)
 *
 * The layout is the same every time (seeded noise), so the stage can be learned.
 */

import { PH, W } from './types'
import type { EnemyKind } from './types'

export const COL = 2
export const BOSS_AT = 5400
export const WARNING_AT = 5180
export const LEVEL_LEN = BOSS_AT + W + 64

export type Terrain = { ceil: Int16Array; floor: Int16Array }

export const SECTIONS = [
  { from: 1100, to: 2800, name: 'ISBERGEN' },
  { from: 2800, to: 3800, name: 'KRISTALLFÄLTET' },
  { from: 3800, to: 5100, name: 'ISGROTTAN' },
] as const

export function rng(seed: number) {
  let s = seed >>> 0
  return () => {
    s = (s + 0x6d2b79f5) >>> 0
    let t = s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** Smooth 1D value noise in 0..1. */
function noise(seed: number) {
  const r = rng(seed)
  const pts = Array.from({ length: 512 }, () => r())
  return (x: number) => {
    const i = Math.floor(x)
    const f = x - i
    const a = pts[((i % 512) + 512) % 512]
    const b = pts[(((i + 1) % 512) + 512) % 512]
    const s = f * f * (3 - 2 * f)
    return a + (b - a) * s
  }
}

/** 0 outside [a, b], 1 inside, with smooth ramps of length r at both ends. */
function band(x: number, a: number, b: number, r: number) {
  const s = (v: number) => {
    const t = Math.min(1, Math.max(0, v))
    return t * t * (3 - 2 * t)
  }
  return Math.min(s((x - a) / r), s((b - x) / r))
}

export function buildTerrain(): Terrain {
  const n = Math.ceil(LEVEL_LEN / COL) + 4
  const ceil = new Int16Array(n)
  const floor = new Int16Array(n)
  const n1 = noise(11)
  const n2 = noise(23)
  const n3 = noise(37)
  const n4 = noise(41)
  const n5 = noise(53)
  const n6 = noise(67)
  /** Ridged noise: sharp crests and smooth valleys, like real mountains. */
  const ridge = (v: number) => 1 - Math.abs(2 * v - 1)
  for (let i = 0; i < n; i++) {
    const x = i * COL
    const ice = band(x, 1100, 2800, 160)
    const crys = band(x, 2800, 3800, 120)
    const cave = band(x, 3800, 5100, 200)
    const peaks = 0.55 * n1(x / 80) + 0.32 * ridge(n4(x / 34)) + 0.13 * n5(x / 9)
    let fl =
      ice * (12 + 74 * peaks ** 1.35) +
      crys * (8 + 10 * n2(x / 40) + 3 * n5(x / 7)) +
      cave * (22 + 36 * n2(x / 60) + 7 * ridge(n5(x / 14)))
    let ce =
      ice * Math.max(0, -12 + 44 * n3(x / 50) + 9 * ridge(n6(x / 16))) +
      cave * (22 + 36 * n3(x / 55) + 8 * n6(x / 11))
    // Always leave room to fly through
    const gap = PH - fl - ce
    if (gap < 104) {
      const k = (PH - 104) / (fl + ce)
      fl *= k
      ce *= k
    }
    ceil[i] = Math.round(ce)
    floor[i] = PH - Math.round(fl)
  }
  return { ceil, floor }
}

export type LevelEvent =
  | { at: number; kind: 'fans'; y: number; path: 0 | 1 }
  | { at: number; kind: 'kastare'; y: number; carrier?: boolean }
  | { at: number; kind: 'shards'; y: number; vy: number }
  | { at: number; kind: 'ground'; enemy: Extract<EnemyKind, 'turret' | 'walker' | 'hatch'>; side: 1 | -1; carrier?: boolean }
  | { at: number; kind: 'crystal'; y: number; carrier?: boolean; bob?: boolean }
  | { at: number; kind: 'banner'; text: string }

/**
 * `at` is a world x. Each event fires when the right edge of the screen reaches it; flying
 * enemies then enter from the right edge, ground enemies and crystals sit at that world x.
 */
export function buildEvents(): LevelEvent[] {
  const ev: LevelEvent[] = []
  const fans = (at: number, y: number, path: 0 | 1 = 0) => ev.push({ at, kind: 'fans', y, path })
  const kast = (at: number, y: number, carrier = false) => ev.push({ at, kind: 'kastare', y, carrier })
  const shards = (at: number, y: number, vy: number) => ev.push({ at, kind: 'shards', y, vy })
  const ground = (at: number, enemy: 'turret' | 'walker' | 'hatch', side: 1 | -1 = 1, carrier = false) =>
    ev.push({ at, kind: 'ground', enemy, side, carrier })

  // Open space: learn to shoot formations
  fans(420, 60)
  fans(560, 150)
  fans(700, 56, 1)
  kast(800, 40)
  kast(820, 104)
  kast(840, 168)
  fans(920, 160, 1)
  shards(1020, 50, 0.45)
  kast(1100, 104, true)
  fans(1200, 104)
  shards(1290, 160, -0.45)

  // Isbergen
  ground(1380, 'turret')
  ground(1430, 'walker')
  ground(1450, 'walker')
  fans(1520, 50)
  ground(1560, 'turret')
  ground(1610, 'turret', -1)
  kast(1680, 70, true)
  fans(1760, 60, 1)
  ground(1800, 'turret', 1, true)
  ground(1860, 'walker')
  ground(1960, 'turret', -1)
  ground(2040, 'hatch')
  fans(2120, 56)
  ground(2200, 'turret')
  ground(2240, 'walker', 1, true)
  fans(2330, 70, 1)
  ground(2380, 'turret', -1)
  kast(2420, 50, true)
  ground(2480, 'turret', 1, true)
  ground(2560, 'hatch')
  fans(2640, 60)
  ground(2700, 'turret')
  fans(2790, 120, 1)

  // Kristallfältet: crystal blocks to shoot a path through
  const r = rng(7)
  let n = 0
  for (let x = 2920; x < 3760; x += 30 + Math.floor(r() * 22)) {
    const count = r() < 0.35 ? 2 : 1
    for (let k = 0; k < count; k++) {
      n++
      ev.push({ at: x + k * 14, kind: 'crystal', y: 20 + Math.floor(r() * 150), carrier: n % 4 === 0, bob: r() < 0.4 })
    }
  }
  fans(3000, 100)
  shards(3150, 40, 0.4)
  fans(3320, 60, 1)
  shards(3460, 170, -0.4)
  fans(3620, 140)
  kast(3700, 104, true)

  // Isgrottan
  fans(3880, 104)
  for (let x = 3980, i = 0; x < 5100; x += 110, i++) ground(x, 'turret', i % 2 ? -1 : 1, i % 3 === 1)
  ground(4080, 'walker', -1)
  fans(4160, 90, 1)
  ground(4250, 'walker')
  ground(4350, 'hatch')
  kast(4440, 104, true)
  fans(4520, 80)
  ground(4600, 'walker', 1, true)
  ground(4700, 'hatch', -1)
  fans(4800, 110, 1)
  ground(4860, 'walker', -1)
  shards(4960, 70, 0.3)
  shards(5040, 140, -0.3)

  for (const s of SECTIONS) ev.push({ at: s.from + 40, kind: 'banner', text: s.name })
  return ev.sort((a, b) => a.at - b.at)
}
