// Run with: npm run test:alchemy   (node's built-in test runner, no extra dependencies)
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_RULES, compile, move, newGame, slide, canMove, pointsFor, VANISH_POINTS } from './engine.ts'
import { FUSIONS, MATERIALS, RECIPES, SPAWN } from './materials.ts'
import type { GameState, Tile } from './types.ts'

const N = DEFAULT_RULES.size

/** Builds a state from rows like ['water fire . . .', …]; '.' is empty. */
function board(rows: string[]): GameState {
  let id = 1
  const cells: (Tile | null)[] = []
  for (const r of rows) for (const m of r.trim().split(/\s+/)) cells.push(m === '.' ? null : { id: id++, m })
  while (cells.length < N * N) cells.push(null)
  return { size: N, board: cells, score: 0, moves: 0, nextId: id, rng: 42, bestTier: 1, over: false }
}
const names = (s: { board: (Tile | null)[] }, row: number) =>
  s.board.slice(row * N, row * N + N).map((t) => (t ? t.m : '.')).join(' ')

test('tiles slide to the edge', () => {
  const r = slide(board(['. water . . fire']), 'left')
  assert.equal(names(r, 0), 'water fire . . .')
  const u = slide(board(['. . . . .', '. . . . .', '. fire . . .']), 'up')
  assert.equal(names(u, 0), '. fire . . .')
})

test('fusion: two equal materials', () => {
  const r = slide(board(['water water . . .']), 'left')
  assert.equal(names(r, 0), 'sea . . . .')
  assert.equal(r.reactions[0].product, 'sea')
})

test('transmutation follows the recipes, both orders', () => {
  assert.equal(names(slide(board(['water earth . . .']), 'left'), 0), 'clay . . . .')
  assert.equal(names(slide(board(['earth water . . .']), 'left'), 0), 'clay . . . .')
})

test('opposites and different tiers block', () => {
  assert.equal(names(slide(board(['water fire . . .']), 'left'), 0), 'water fire . . .')
  assert.equal(names(slide(board(['earth air . . .']), 'left'), 0), 'earth air . . .')
  assert.equal(names(slide(board(['sea water . . .']), 'left'), 0), 'sea water . . .')
})

test('the product sits where the front tile was, the direction matters', () => {
  assert.equal(names(slide(board(['water earth . . .']), 'right'), 0), '. . . . clay')
})

test('chain: a product reacts again with the next tile', () => {
  // water+water → sea, then sea+sea… needs another sea; use fusion chain water water sea.
  const r = slide(board(['water water sea . .']), 'left')
  assert.equal(names(r, 0), 'ice . . . .')
  assert.deepEqual(r.reactions.map((x) => x.step), [1, 2])
})

test('chain is capped at maxChain steps', () => {
  const rules = { ...DEFAULT_RULES, maxChain: 1 }
  const r = slide(board(['water water sea . .']), 'left', rules)
  assert.equal(names(r, 0), 'sea sea . . .')
})

test('each tile reacts at most once per move from behind (like 2048)', () => {
  const r = slide(board(['water water water water .']), 'left')
  assert.equal(names(r, 0), 'sea sea . . .')
})

test('a blocked tile does not react with what is in front of the blocker', () => {
  const r = slide(board(['water fire water . .']), 'left')
  assert.equal(names(r, 0), 'water fire water . .')
})

test('points grow with tier and chain step', () => {
  const r = slide(board(['water water sea . .']), 'left')
  assert.equal(r.points, pointsFor(2, 1) + pointsFor(3, 2))
  assert.ok(pointsFor(3, 2) > pointsFor(3, 1))
})

test('two stones vanish with a bonus', () => {
  const r = slide(board(['stone stone . . .']), 'left')
  assert.equal(names(r, 0), '. . . . .')
  assert.equal(r.points, VANISH_POINTS)
})

test('a valid move spawns exactly one element; an invalid one spawns nothing', () => {
  const s = board(['water . . . .'])
  const bad = move(s, 'left')
  assert.equal(bad.moved, false)
  assert.equal(bad.state, s)
  const ok = move(s, 'right')
  assert.equal(ok.moved, true)
  assert.equal(ok.state.board.filter(Boolean).length, 2)
  assert.ok(SPAWN.some(([id]) => id === ok.spawned!.tile.m))
})

test('same seed and moves give the same game', () => {
  const play = () => {
    let s = newGame(1234)
    for (const d of ['left', 'up', 'right', 'down', 'left', 'left', 'up'] as const) s = move(s, d).state
    return JSON.stringify(s)
  }
  assert.equal(play(), play())
})

test('game over when nothing can move', () => {
  // Alternating opposites fill the board without any reaction.
  const rows = Array.from({ length: N }, (_, r) =>
    Array.from({ length: N }, (_, c) => ((r + c) % 2 ? 'water' : 'fire')).join(' '),
  )
  assert.equal(canMove(board(rows)), false)
})

// ---------- The material tree itself ----------

test('materials: every reaction goes exactly one tier up, between equal tiers', () => {
  const c = compile()
  const tier = (id: string) => c.byId.get(id)!.tier
  for (const [a, p] of Object.entries(FUSIONS)) {
    assert.ok(c.byId.has(a), `unknown ${a}`)
    if (p !== 'vanish') assert.equal(tier(p), tier(a) + 1, `${a}+${a} → ${p}`)
  }
  for (const [a, b, p] of RECIPES) {
    assert.equal(tier(a), tier(b), `${a}+${b} differ in tier`)
    if (p !== 'vanish') assert.equal(tier(p), tier(a) + 1, `${a}+${b} → ${p}`)
  }
})

test('materials: everything has a fusion, can be made, and leads to the stone', () => {
  const ids = MATERIALS.map((m) => m.id)
  for (const id of ids) assert.ok(FUSIONS[id], `${id} has no fusion`)
  const made = new Set([...SPAWN.map(([id]) => id), ...Object.values(FUSIONS), ...RECIPES.map((r) => r[2])])
  for (const id of ids) assert.ok(made.has(id), `${id} can never be made`)
  for (const id of ids) {
    let cur = id
    for (let i = 0; i < 10 && cur !== 'stone'; i++) cur = FUSIONS[cur] as string
    assert.equal(cur, 'stone', `${id} never reaches the stone`)
  }
  const pairs = new Set<string>()
  for (const [a, b] of RECIPES) {
    assert.notEqual(a, b)
    const k = [a, b].sort().join('|')
    assert.ok(!pairs.has(k), `duplicate recipe ${k}`)
    pairs.add(k)
  }
})
