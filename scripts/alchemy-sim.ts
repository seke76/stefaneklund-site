// Balance simulation for Alchemy: bots play many games with the current material tree and
// report how long games last and how far they get. Run: npm run sim:alchemy [-- games]
import { DEFAULT_RULES, canMove, compile, move, newGame, slide, type Rules } from '../app/alchemy/_lib/engine.ts'
import type { Dir, GameState } from '../app/alchemy/_lib/types.ts'

const DIRS: Dir[] = ['up', 'down', 'left', 'right']
const MAX_MOVES = 5000

type Bot = (s: GameState, rules: Rules, rnd: () => number) => Dir

/** Seeded Math.random replacement for the bots' own choices. */
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), a | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const randomBot: Bot = (s, rules, rnd) => {
  const ok = DIRS.filter((d) => slide(s, d, rules).moved)
  return ok[Math.floor(rnd() * ok.length)]
}

/** Board value: free cells, plus neighbours that could react, plus a pull towards one corner. */
function evaluate(s: GameState, rules: Rules): number {
  const c = compile(rules)
  const n = s.size
  let free = 0
  let pairs = 0
  let corner = 0
  for (let i = 0; i < n * n; i++) {
    const t = s.board[i]
    if (!t) { free++; continue }
    const tier = c.byId.get(t.m)!.tier
    const r = Math.floor(i / n), col = i % n
    corner += tier * tier * (2 * n - r - col)
    const right = col < n - 1 ? s.board[i + 1] : null
    const down = r < n - 1 ? s.board[i + n] : null
    if (right && c.react(t.m, right.m)) pairs++
    if (down && c.react(t.m, down.m)) pairs++
  }
  return free * 10 + pairs * 4 + corner * 0.05
}

const greedyBot: Bot = (s, rules, rnd) => {
  let best: Dir | null = null
  let bestV = -Infinity
  for (const d of DIRS) {
    const r = slide(s, d, rules)
    if (!r.moved) continue
    const v = evaluate({ ...s, board: r.board }, rules) + r.points / 20 + rnd() * 0.01
    if (v > bestV) { bestV = v; best = d }
  }
  return best!
}

/** Two-ply: my move, a few sampled spawns, my best reply. */
const lookaheadBot: Bot = (s, rules, rnd) => {
  let best: Dir | null = null
  let bestV = -Infinity
  for (const d of DIRS) {
    const r = slide(s, d, rules)
    if (!r.moved) continue
    let total = 0
    const samples = 6
    for (let k = 0; k < samples; k++) {
      const after = move({ ...s, rng: (rnd() * 2 ** 31) | 0 }, d, rules).state
      let reply = -200
      if (!after.over) {
        for (const d2 of DIRS) {
          const r2 = slide(after, d2, rules)
          if (!r2.moved) continue
          reply = Math.max(reply, evaluate({ ...after, board: r2.board }, rules) + r2.points / 20)
        }
      }
      total += reply
    }
    const v = total / samples + r.points / 20
    if (v > bestV) { bestV = v; best = d }
  }
  return best!
}

type Stats = { moves: number[]; tiers: number[]; scores: number[]; stoneAt: number[] }

function play(bot: Bot, rules: Rules, games: number, seed0: number): Stats {
  const st: Stats = { moves: [], tiers: [], scores: [], stoneAt: [] }
  for (let g = 0; g < games; g++) {
    const rnd = rng(seed0 + g * 7919)
    let s = newGame(seed0 + g, rules)
    let stoneAt = -1
    while (!s.over && s.moves < MAX_MOVES && canMove(s, rules)) {
      s = move(s, bot(s, rules, rnd), rules).state
      if (stoneAt < 0 && s.bestTier >= 7) stoneAt = s.moves
    }
    st.moves.push(s.moves)
    st.tiers.push(s.bestTier)
    st.scores.push(s.score)
    if (stoneAt >= 0) st.stoneAt.push(stoneAt)
  }
  return st
}

const pct = (xs: number[], p: number) => {
  const a = xs.slice().sort((x, y) => x - y)
  return a[Math.min(a.length - 1, Math.floor(p * a.length))]
}

export function report(label: string, rules: Rules, games: number) {
  const bots: [string, Bot, number][] = [
    ['random', randomBot, games],
    ['greedy', greedyBot, games],
    ['lookahead', lookaheadBot, Math.max(10, Math.floor(games / 4))],
  ]
  console.log(`\n== ${label} ==`)
  console.log('bot        games  moves p10/p50/p90     best tier reached (1..7)        stone  first stone (p50)')
  for (const [name, bot, n] of bots) {
    const s = play(bot, rules, n, 1000)
    const hist = [1, 2, 3, 4, 5, 6, 7].map((t) => s.tiers.filter((x) => x === t).length)
    const histTxt = hist.map((h) => String(Math.round((100 * h) / n)).padStart(3) + '%').join('')
    console.log(
      `${name.padEnd(10)} ${String(n).padStart(5)}  ${[0.1, 0.5, 0.9].map((p) => String(pct(s.moves, p)).padStart(5)).join(' ')}   ${histTxt}  ${String(Math.round((100 * s.stoneAt.length) / n)).padStart(4)}%  ${s.stoneAt.length ? pct(s.stoneAt, 0.5) : '-'}`,
    )
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  report('current tree', DEFAULT_RULES, Number(process.argv[2] ?? 200))
}
