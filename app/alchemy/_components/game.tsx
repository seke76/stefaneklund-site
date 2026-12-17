'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { beacon } from '@/components/PageView'
import { compile, move, newGame } from '../_lib/engine'
import { FUSIONS, MATERIALS, RECIPES } from '../_lib/materials'
import {
  loadBest, loadGame, loadGrimoire, pairKey, saveBest, saveGame, saveGrimoire,
  type Grimoire as Book, type SavedGame,
} from '../_lib/save'
import type { Dir, GameState, Reaction, Tile } from '../_lib/types'

const rules = compile()
const mat = (id: string) => rules.byId.get(id)!
const STONE_TIER = 7
const ANIM_MS = 140

type Ghost = Tile & { at: number }
type Toast = { key: number; text: string; kind: 'react' | 'chain' | 'discovery' }

function freshGame(): SavedGame {
  return { state: newGame((Date.now() ^ (Math.random() * 2 ** 31)) | 0), prev: null, stoneShown: false }
}

export default function Game() {
  const [game, setGame] = useState<SavedGame | null>(null)
  const [best, setBest] = useState(0)
  const [book, setBook] = useState<Book>({ made: {}, recipes: [] })
  const [ghosts, setGhosts] = useState<Ghost[]>([])
  const [reacted, setReacted] = useState<Set<number>>(new Set())
  const [spawnedId, setSpawnedId] = useState(0)
  const [toasts, setToasts] = useState<Toast[]>([])
  const [view, setView] = useState<'play' | 'book' | 'help' | 'stone'>('play')
  const ghostTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const toastKey = useRef(0)

  // Load the saved game (or start one) on the client only.
  useEffect(() => {
    const saved = loadGame()
    if (!saved) beacon('al_new')
    setGame(saved ?? freshGame())
    setBest(loadBest())
    setBook(loadGrimoire())
    if (!localStorage.getItem('alchemy:v1:seenHelp')) setView('help')
  }, [])

  useEffect(() => {
    if (game) saveGame(game)
  }, [game])

  const toast = useCallback((text: string, kind: Toast['kind']) => {
    const key = ++toastKey.current
    setToasts((t) => [...t.slice(-2), { key, text, kind }])
    setTimeout(() => setToasts((t) => t.filter((x) => x.key !== key)), kind === 'discovery' ? 2600 : 1500)
  }, [])

  const record = useCallback(
    (reactions: Reaction[]) => {
      if (!reactions.length) return
      const made = { ...book.made }
      const recipes = new Set(book.recipes)
      for (const r of reactions) {
        recipes.add(pairKey(r.a, r.b))
        if (r.product === 'vanish') continue
        if (!made[r.product]) toast(`Ny upptäckt: ${mat(r.product).icon} ${mat(r.product).name}`, 'discovery')
        made[r.product] = (made[r.product] ?? 0) + 1
      }
      const next = { made, recipes: [...recipes] }
      saveGrimoire(next)
      setBook(next)
      const chain = Math.max(...reactions.map((r) => r.step))
      if (chain >= 2) toast(`Kedjereaktion ×${chain}`, 'chain')
      else if (reactions.length >= 3) toast(`${reactions.length} reaktioner`, 'react')
    },
    [book, toast],
  )

  const swipe = useCallback(
    (dir: Dir) => {
      if (!game || view !== 'play') return
      const res = move(game.state, dir)
      if (!res.moved) return
      // Tiles absorbed this move keep rendering for one slide, at the cell they were absorbed into.
      const alive = new Set(res.state.board.filter(Boolean).map((t) => t!.id))
      const gone: Ghost[] = []
      for (const t of game.state.board) if (t && !alive.has(t.id)) gone.push({ ...t, at: res.to.get(t.id)! })
      clearTimeout(ghostTimer.current)
      setGhosts(gone)
      ghostTimer.current = setTimeout(() => setGhosts([]), ANIM_MS + 20)
      setReacted(new Set(res.reactions.map((r) => r.tileId)))
      setSpawnedId(res.spawned?.tile.id ?? 0)
      record(res.reactions)

      const madeStone = res.state.bestTier >= STONE_TIER && !game.stoneShown
      setGame({ state: res.state, prev: game.state, stoneShown: game.stoneShown || madeStone })
      if (madeStone) {
        beacon('al_stone')
        setTimeout(() => setView('stone'), 500)
      }
      if (res.state.score > best) {
        setBest(res.state.score)
        saveBest(res.state.score)
      }
      if (res.state.over) beacon('al_over')
    },
    [game, view, best, record],
  )

  const undo = () => {
    if (!game?.prev) return
    setGhosts([])
    setReacted(new Set())
    setGame({ ...game, state: game.prev, prev: null })
  }

  const restart = () => {
    beacon('al_new')
    setGhosts([])
    setReacted(new Set())
    setGame(freshGame())
    setView('play')
  }

  // Keyboard
  useEffect(() => {
    const keys: Record<string, Dir> = {
      ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
      w: 'up', s: 'down', a: 'left', d: 'right',
    }
    const onKey = (e: KeyboardEvent) => {
      const d = keys[e.key]
      if (d) { e.preventDefault(); swipe(d) }
      if ((e.key === 'z' || e.key === 'u') && !e.metaKey && !e.ctrlKey) undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Touch / mouse swipes on the board
  const start = useRef<{ x: number; y: number } | null>(null)
  const onDown = (e: React.PointerEvent) => { start.current = { x: e.clientX, y: e.clientY } }
  const onUp = (e: React.PointerEvent) => {
    const s = start.current
    start.current = null
    if (!s) return
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return
    swipe(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : dy > 0 ? 'down' : 'up')
  }

  if (!game) return <main className="al-root" />

  const s = game.state
  const tiles: (Ghost & { ghost?: boolean })[] = [
    ...ghosts.map((g) => ({ ...g, ghost: true })),
    ...s.board.flatMap((t, at) => (t ? [{ ...t, at }] : [])),
  ]
  const discovered = MATERIALS.filter((m) => book.made[m.id] || m.tier === 1).length

  return (
    <main className="al-root">
      <header className="al-head">
        <div className="al-title">
          <h1>Alchemy</h1>
          <p>The Last Transmutation</p>
        </div>
        <div className="al-scores">
          <div className="al-score"><span>Poäng</span><b>{s.score.toLocaleString('sv-SE')}</b></div>
          <div className="al-score"><span>Rekord</span><b>{Math.max(best, s.score).toLocaleString('sv-SE')}</b></div>
        </div>
      </header>

      <nav className="al-actions">
        <button onClick={() => setView('book')}>Grimoire <small>{discovered}/{MATERIALS.length}</small></button>
        <button onClick={undo} disabled={!game.prev}>↶ Ångra</button>
        <button onClick={restart}>⟳ Nytt</button>
        <button onClick={() => setView('help')} aria-label="Regler">?</button>
      </nav>

      <div className="al-goal">
        <span>Mål</span> {mat('stone').icon} De vises sten
        <span className="al-tierline">
          {[1, 2, 3, 4, 5, 6, 7].map((t) => (
            <i key={t} className={`t${t} ${t <= s.bestTier ? 'on' : ''}`} title={`Nivå ${t}`} />
          ))}
        </span>
      </div>

      <div className="al-board-wrap" onPointerDown={onDown} onPointerUp={onUp} onPointerCancel={() => (start.current = null)}>
        <div className="al-board" style={{ ['--n' as string]: s.size }}>
          {s.board.map((_, i) => <div key={i} className="al-cell" style={pos(i, s.size)} />)}
          {tiles.map((t) => {
            const m = mat(t.m)
            return (
              <div
                key={t.id}
                className={`al-tile t${m.tier} ${t.ghost ? 'ghost' : ''} ${reacted.has(t.id) ? 'react' : ''} ${t.id === spawnedId ? 'spawn' : ''}`}
                style={{ ...pos(t.at, s.size), ['--glow' as string]: m.color }}
              >
                <span className="al-icon">{m.icon}</span>
                <span className="al-name">{m.name}</span>
              </div>
            )
          })}
        </div>
        <div className="al-toasts" aria-live="polite">
          {toasts.map((t) => <div key={t.key} className={`al-toast ${t.kind}`}>{t.text}</div>)}
        </div>
      </div>

      {s.over && view === 'play' && (
        <div className="al-modal">
          <div className="al-card">
            <h2>Experimentet är slut</h2>
            <p>Inga fler reaktioner är möjliga.</p>
            <p className="al-big">{s.score.toLocaleString('sv-SE')} poäng</p>
            <p>Högsta nivå: {s.bestTier} av 7 · {s.moves} drag</p>
            <div className="al-row">
              {game.prev && <button onClick={undo}>↶ Ångra</button>}
              <button className="primary" onClick={restart}>Nytt experiment</button>
            </div>
          </div>
        </div>
      )}

      {view === 'stone' && (
        <div className="al-modal" onClick={() => setView('play')}>
          <div className="al-card stone">
            <div className="al-stone">{mat('stone').icon}</div>
            <h2>Det stora verket är fullbordat</h2>
            <p>Du har skapat De vises sten på {s.moves} drag.</p>
            <p>Fortsätt experimentet: två stenar löses upp i ljus och ger {(5000).toLocaleString('sv-SE')} poäng.</p>
            <div className="al-row"><button className="primary" onClick={() => setView('play')}>Fortsätt</button></div>
          </div>
        </div>
      )}

      {view === 'help' && <Help onClose={() => { localStorage.setItem('alchemy:v1:seenHelp', '1'); setView('play') }} />}
      {view === 'book' && <GrimoireView book={book} onClose={() => setView('play')} />}
    </main>
  )
}

function pos(at: number, n: number): React.CSSProperties {
  return { ['--r' as string]: Math.floor(at / n), ['--c' as string]: at % n }
}

function Help({ onClose }: { onClose: () => void }) {
  const ex = (a: string, b: string, p: string) => (
    <div className="al-ex">
      <Mini id={a} /> <em>+</em> <Mini id={b} /> <em>→</em> <Mini id={p} />
    </div>
  )
  return (
    <div className="al-modal" onClick={onClose}>
      <div className="al-card help" onClick={(e) => e.stopPropagation()}>
        <h2>Laboratoriet</h2>
        <p>Svep för att flytta allt material. När två brickor krockar kan de reagera.</p>
        <h3>Lika smälter samman</h3>
        {ex('water', 'water', 'sea')}
        <h3>Olika kan förvandlas – om receptet finns</h3>
        {ex('water', 'earth', 'clay')}
        <h3>Annars stöter de bort varandra</h3>
        <p>Motsatser som <b>eld och vatten</b> reagerar inte. Och bara material med <b>samma ramfärg</b> (samma nivå) kan reagera.</p>
        <h3>Kedjereaktioner</h3>
        <p>Det nya materialet kan reagera igen med nästa bricka i samma svep, upp till tre steg.</p>
        <p className="al-goaltext">Nå nivå 7: <b>{mat('stone').icon} De vises sten</b>. Alla upptäckter sparas i Grimoire.</p>
        <div className="al-row"><button className="primary" onClick={onClose}>Börja experimentet</button></div>
      </div>
    </div>
  )
}

function Mini({ id, hidden }: { id: string; hidden?: boolean }) {
  const m = mat(id)
  return (
    <span className={`al-mini t${m.tier} ${hidden ? 'hidden' : ''}`} style={{ ['--glow' as string]: m.color }} title={hidden ? '???' : m.name}>
      <span>{m.icon}</span>
      <small>{hidden ? '???' : m.name}</small>
    </span>
  )
}

function GrimoireView({ book, onClose }: { book: Book; onClose: () => void }) {
  const known = (id: string) => mat(id).tier === 1 || !!book.made[id]
  const found = new Set(book.recipes)
  const ways = (id: string) => {
    const out: [string, string][] = []
    for (const [a, p] of Object.entries(FUSIONS)) if (p === id) out.push([a, a])
    for (const [a, b, p] of RECIPES) if (p === id) out.push([a, b])
    return out
  }
  const tiers = [1, 2, 3, 4, 5, 6, 7]
  const count = MATERIALS.filter((m) => known(m.id)).length
  return (
    <div className="al-modal" onClick={onClose}>
      <div className="al-card book" onClick={(e) => e.stopPropagation()}>
        <h2>Grimoire</h2>
        <p>{count} av {MATERIALS.length} material upptäckta</p>
        {tiers.map((t) => (
          <section key={t}>
            <h3>Nivå {t}</h3>
            <div className="al-book-grid">
              {MATERIALS.filter((m) => m.tier === t).map((m) => {
                const k = known(m.id)
                const recipes = ways(m.id).filter(([a, b]) => found.has(pairKey(a, b)))
                return (
                  <div key={m.id} className={`al-entry ${k ? '' : 'unknown'}`}>
                    <Mini id={m.id} hidden={!k} />
                    <div>
                      <b>{k ? m.name : '???'}</b>
                      {k && <p>{m.lore}</p>}
                      {recipes.map(([a, b]) => (
                        <p key={a + b} className="al-recipe">{mat(a).icon} {mat(a).name} + {mat(b).icon} {mat(b).name}</p>
                      ))}
                      {k && FUSIONS[m.id] === 'vanish' && <p className="al-recipe">Två stenar löses upp i ljus.</p>}
                      {book.made[m.id] ? <small>Skapad {book.made[m.id]} gånger</small> : null}
                    </div>
                  </div>
                )
              })}
            </div>
          </section>
        ))}
        <div className="al-row"><button className="primary" onClick={onClose}>Stäng</button></div>
      </div>
    </div>
  )
}
