/** Shared types for the Alchemy engine, materials and UI. See ../README.md for the rules. */

export type Dir = 'up' | 'down' | 'left' | 'right'

/** One material, e.g. water or the Philosopher's Stone. Data lives in materials.ts. */
export type Material = {
  id: string
  /** Name shown in the game (Swedish). */
  name: string
  /** 1 = the four elements that spawn, 7 = the Philosopher's Stone. Only equal tiers react. */
  tier: number
  /** Emoji used as the icon until the painted icons exist. */
  icon: string
  /** Main colour of the tile's glow. */
  color: string
  /** Short flavour text for the Grimoire. */
  lore: string
}

/** Result of two materials colliding: a new material, or 'vanish' (both disappear). */
export type Product = string | 'vanish'

/** A tile on the board. `id` is stable while the tile lives, so the UI can animate it. */
export type Tile = { id: number; m: string }

/** Row-major board, `size * size` cells. */
export type Board = (Tile | null)[]

export type GameState = {
  size: number
  board: Board
  score: number
  moves: number
  /** Next tile id. */
  nextId: number
  /** State of the seeded random generator (mulberry32), so undo and tests are deterministic. */
  rng: number
  /** Highest tier made this game. */
  bestTier: number
  /** True once no swipe changes the board. */
  over: boolean
}

/** One reaction during a move. */
export type Reaction = {
  /** Cell where the product ended up. */
  at: number
  a: string
  b: string
  product: Product
  /** 1 for a plain reaction, 2 and 3 for the next steps of a chain. */
  step: number
  points: number
  /** Id of the tile that holds the product (the surviving tile), or -1 when it vanished. */
  tileId: number
}

export type MoveResult = {
  state: GameState
  moved: boolean
  reactions: Reaction[]
  /** Where every tile that existed before the move went (tile id → cell). Consumed tiles point at the cell they were absorbed into. */
  to: Map<number, number>
  /** The tile that spawned after the move, if any. */
  spawned: { at: number; tile: Tile } | null
}
