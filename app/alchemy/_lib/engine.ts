import { FUSIONS, MATERIALS, RECIPES, SPAWN } from './materials.ts'
import type { Board, Dir, GameState, Material, MoveResult, Product, Reaction, Tile } from './types.ts'

/**
 * The game rules, kept apart from the UI so they can be tested and simulated.
 * A move: every tile slides as far as it can. A tile that runs into another may react with it
 * (fusion of two equal materials, or a recipe for two different ones). The product stays where
 * the front tile was and can react again with the next tile that arrives: a chain, at most
 * MAX_CHAIN steps. Then one element spawns on a free cell.
 */

export type Rules = {
  materials: Material[]
  fusions: Record<string, Product>
  recipes: [string, string, Product][]
  spawn: [string, number][]
  size: number
  maxChain: number
}

export const DEFAULT_RULES: Rules = {
  materials: MATERIALS,
  fusions: FUSIONS,
  recipes: RECIPES,
  spawn: SPAWN,
  size: 5,
  maxChain: 3,
}

/** Lookup tables built once per rule set. */
export type Compiled = Rules & {
  byId: Map<string, Material>
  react: (a: string, b: string) => Product | null
  spawnTotal: number
}

const compiledCache = new WeakMap<Rules, Compiled>()

export function compile(rules: Rules = DEFAULT_RULES): Compiled {
  const cached = compiledCache.get(rules)
  if (cached) return cached
  const byId = new Map(rules.materials.map((m) => [m.id, m]))
  const table = new Map<string, Product>()
  for (const [a, b, p] of rules.recipes) {
    table.set(a + '|' + b, p)
    table.set(b + '|' + a, p)
  }
  const c: Compiled = {
    ...rules,
    byId,
    react: (a, b) => (a === b ? rules.fusions[a] ?? null : table.get(a + '|' + b) ?? null),
    spawnTotal: rules.spawn.reduce((s, [, w]) => s + w, 0),
  }
  compiledCache.set(rules, c)
  return c
}

// ---------- Random numbers (mulberry32, state kept in GameState) ----------

/** Returns [value in 0..1, next state]. */
export function nextRandom(state: number): [number, number] {
  const s = (state + 0x6d2b79f5) | 0
  let t = s
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s]
}

// ---------- Points ----------

/** Points for making a product of the given tier; chains pay extra for step 2 and 3. */
export function pointsFor(tier: number, step: number): number {
  const base = 5 * 2 ** tier // tier 2 → 20, tier 3 → 40 … tier 7 → 640
  return Math.round(base * (1 + 0.5 * (step - 1)))
}

/** Two Philosopher's Stones dissolving. */
export const VANISH_POINTS = 5000

// ---------- Game ----------

export function newGame(seed: number, rules: Rules = DEFAULT_RULES): GameState {
  const c = compile(rules)
  let state: GameState = {
    size: c.size,
    board: Array(c.size * c.size).fill(null),
    score: 0,
    moves: 0,
    nextId: 1,
    rng: seed | 0,
    bestTier: 1,
    over: false,
  }
  state = spawn(state, c).state
  state = spawn(state, c).state
  return state
}

/** Puts one random element on a random free cell. */
export function spawn(state: GameState, c: Compiled): { state: GameState; at: number; tile: Tile } {
  const free: number[] = []
  state.board.forEach((t, i) => t || free.push(i))
  if (!free.length) throw new Error('No free cell to spawn on')
  const [r1, rng] = nextRandom(state.rng)
  const at = free[Math.floor(r1 * free.length)]
  const [r2, rng2] = nextRandom(rng)
  let pick = r2 * c.spawnTotal
  let m = c.spawn[0][0]
  for (const [id, w] of c.spawn) {
    if (pick < w) { m = id; break }
    pick -= w
  }
  const tile = { id: state.nextId, m }
  const board = state.board.slice()
  board[at] = tile
  return { state: { ...state, board, rng: rng2, nextId: state.nextId + 1 }, at, tile }
}

/** Cell indices of each line, ordered from the edge the tiles move towards. */
export function lines(size: number, dir: Dir): number[][] {
  const out: number[][] = []
  for (let k = 0; k < size; k++) {
    const line: number[] = []
    for (let j = 0; j < size; j++) {
      if (dir === 'left') line.push(k * size + j)
      else if (dir === 'right') line.push(k * size + (size - 1 - j))
      else if (dir === 'up') line.push(j * size + k)
      else line.push((size - 1 - j) * size + k)
    }
    out.push(line)
  }
  return out
}

/** Slides and reacts all tiles without spawning. Used by move() and by the game-over check. */
export function slide(state: GameState, dir: Dir, rules: Rules = DEFAULT_RULES) {
  const c = compile(rules)
  const board: Board = Array(state.size * state.size).fill(null)
  const reactions: Reaction[] = []
  const to = new Map<number, number>()
  let moved = false
  let points = 0
  let bestTier = state.bestTier

  for (const line of lines(state.size, dir)) {
    // Stack of placed tiles in this line, front first. `chain` counts reactions the tile has had.
    const placed: { tile: Tile; chain: number }[] = []
    for (const cell of line) {
      const t = state.board[cell]
      if (!t) continue
      const front = placed[placed.length - 1]
      const product = front && front.chain < c.maxChain ? c.react(front.tile.m, t.m) : null
      if (front && product) {
        const at = line[placed.length - 1]
        const step = front.chain + 1
        to.set(t.id, at)
        moved = true
        if (product === 'vanish') {
          reactions.push({ at, a: front.tile.m, b: t.m, product, step, points: VANISH_POINTS, tileId: -1 })
          points += VANISH_POINTS
          placed.pop()
        } else {
          const tier = c.byId.get(product)!.tier
          const p = pointsFor(tier, step)
          reactions.push({ at, a: front.tile.m, b: t.m, product, step, points: p, tileId: front.tile.id })
          points += p
          bestTier = Math.max(bestTier, tier)
          front.tile = { id: front.tile.id, m: product }
          front.chain = step
        }
      } else {
        const at = line[placed.length]
        if (at !== cell) moved = true
        to.set(t.id, at)
        placed.push({ tile: t, chain: 0 })
      }
    }
    placed.forEach((p, i) => (board[line[i]] = p.tile))
  }

  return { board, reactions, to, moved, points, bestTier }
}

export function canMove(state: GameState, rules: Rules = DEFAULT_RULES): boolean {
  if (state.board.some((t) => !t)) return true
  return (['up', 'down', 'left', 'right'] as Dir[]).some((d) => slide(state, d, rules).moved)
}

/** Plays one swipe. An invalid swipe (nothing moves) returns the same state and moved = false. */
export function move(state: GameState, dir: Dir, rules: Rules = DEFAULT_RULES): MoveResult {
  if (state.over) return { state, moved: false, reactions: [], to: new Map(), spawned: null }
  const s = slide(state, dir, rules)
  if (!s.moved) return { state, moved: false, reactions: [], to: s.to, spawned: null }
  let next: GameState = {
    ...state,
    board: s.board,
    score: state.score + s.points,
    moves: state.moves + 1,
    bestTier: s.bestTier,
  }
  const sp = spawn(next, compile(rules))
  next = sp.state
  next = { ...next, over: !canMove(next, rules) }
  return { state: next, moved: true, reactions: s.reactions, to: s.to, spawned: { at: sp.at, tile: sp.tile } }
}
