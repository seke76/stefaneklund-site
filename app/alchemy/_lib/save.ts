import type { GameState } from './types.ts'

/** Everything kept in localStorage. Nothing is sent anywhere. */

const KEY_GAME = 'alchemy:v1:game'
const KEY_BEST = 'alchemy:v1:best'
const KEY_BOOK = 'alchemy:v1:grimoire'

export type SavedGame = {
  state: GameState
  /** State before the last move, for undo (one step). */
  prev: GameState | null
  /** The victory message for the stone has been shown this game. */
  stoneShown: boolean
}

/** The Grimoire: how many times each material was made, and which pairs the player has found. */
export type Grimoire = { made: Record<string, number>; recipes: string[] }

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private mode or full storage: the game still works, it just isn't saved.
  }
}

export const loadGame = () => read<SavedGame>(KEY_GAME)
export const saveGame = (g: SavedGame) => write(KEY_GAME, g)
export const loadBest = () => read<number>(KEY_BEST) ?? 0
export const saveBest = (n: number) => write(KEY_BEST, n)
export const loadGrimoire = (): Grimoire => read<Grimoire>(KEY_BOOK) ?? { made: {}, recipes: [] }
export const saveGrimoire = (g: Grimoire) => write(KEY_BOOK, g)

/** Key for a discovered pair, order-independent. */
export const pairKey = (a: string, b: string) => [a, b].sort().join('+')
