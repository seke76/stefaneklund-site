'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { playAiTurn } from '../_lib/ai'
import { betterJobAvailable, clock, current, endTurn, genitive, keepPlaying, kr, moveTo, newGame, perform, progress, travelHours } from '../_lib/engine'
import { addBest, clearGame, loadGame, loadPrefs, saveGame, savePrefs, type Prefs } from '../_lib/save'
import { HOURS_PER_WEEK, OVERWORK_HOURS } from '../_lib/data'
import { birgittaGreeting, birgittaTip } from '../_lib/tips'
import { playSong, setTheme, sfx, stopMusic, type Sfx } from '../_lib/sound'
import type { Action, GameState, PlaceId, PlayerSetup, Settings } from '../_lib/types'
import Birgitta from './birgitta'
import Board from './board'
import { DiplomaDialog, OverDialog, PlaceDialog, Sidebar, SummaryDialog, rentDueIn, type Tone } from './panels'
import SettingsMenu from './settings-menu'
import Start from './start'
import { beacon } from '@/components/PageView'

/** Birgitta in a place dialog when the week's hours have run out. */
const LAST = 'Tiden är slut för veckan, men det som inte tar tid hinner du göra här. Sedan blir det helg.'

export default function Game() {
  const [s, setS] = useState<GameState | null>(null)
  const [saved, setSaved] = useState<GameState | null>(null)
  const [prefs, setPrefs] = useState<Prefs>({ music: true, sfx: true })
  const [walking, setWalking] = useState<{ from: PlaceId; to: PlaceId; key: number } | null>(null)
  const [openPlace, setOpenPlace] = useState<PlaceId | null>(null)
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([])
  // What Birgitta says at the top of the open place dialog after an action there (e.g. "you got the job").
  const [diploma, setDiploma] = useState<string | null>(null)
  const [said, setSaid] = useState<{ place: PlaceId; lines: string[]; tone: Tone; key: number } | null>(null)
  const [aiBusy, setAiBusy] = useState(false)
  const pending = useRef<GameState | null>(null)
  const toastId = useRef(0)

  useEffect(() => {
    setSaved(loadGame())
    setPrefs(loadPrefs())
  }, [])

  useEffect(() => {
    if (s) saveGame(s)
  }, [s])

  // A finished game with a human winner goes into "Bästa liv" on the title screen.
  const recorded = useRef(false)
  useEffect(() => {
    if (!s?.over) {
      recorded.current = false
      return
    }
    const w = s.players.find((p) => p.id === s.winner)
    if (!recorded.current && w && !w.ai && progress(s, w).total >= 100) addBest({ name: w.name, weeks: s.week, era: s.settings.era })
    if (!recorded.current) beacon('ek_over') // admin statistics (lib/apps.ts)
    recorded.current = true
  }, [s])

  useEffect(() => () => stopMusic(), [])

  // Music: the town theme on the map, each place's own song inside it (see _lib/songs.ts).
  useEffect(() => {
    if (s) playSong(openPlace ?? 'town', prefs.music)
  }, [s === null, openPlace, prefs.music]) // eslint-disable-line react-hooks/exhaustive-deps

  const play = useCallback((x: Sfx) => sfx(x, prefs.sfx), [prefs.sfx])

  const toast = useCallback((lines: string[]) => {
    if (!lines.length) return
    const items = lines.map((text) => ({ id: ++toastId.current, text }))
    setToasts((t) => [...t, ...items].slice(-3))
    for (const it of items) setTimeout(() => setToasts((t) => t.filter((x) => x.id !== it.id)), 4500)
  }, [])

  const begin = (game: GameState) => {
    setS(game)
    setTheme(game.settings.board)
  }

  const onStart = (settings: Settings, players: PlayerSetup[]) => {
    clearGame()
    begin(newGame(settings, players))
    beacon('ek_new') // admin statistics (lib/apps.ts)
    play('week')
  }

  const onContinue = () => {
    const g = loadGame()
    if (g) begin(g)
  }

  const togglePref = (k: keyof Prefs) => {
    const next = { ...prefs, [k]: !prefs[k] }
    setPrefs(next)
    savePrefs(next)
    if (k === 'music' && !s) playSong('title', next.music) // in a game, the effect below picks the song
  }

  // An AI player's turn starts as soon as the previous summary is closed.
  const runAi = useCallback(
    (state: GameState) => {
      setAiBusy(true)
      setTimeout(() => {
        const { state: after } = playAiTurn(state)
        setS(after)
        setAiBusy(false)
        play('week')
      }, 900)
    },
    [play],
  )

  // When the week's hours are used up, go straight to the weekend (after a short pause to read the last result).
  // Not while a place is open: whoever made it inside may finish errands that take no time; leaving starts the weekend.
  useEffect(() => {
    if (!s || s.summary || s.over || aiBusy || walking || openPlace) return
    const p = current(s)
    if (p.ai || p.hoursLeft >= 0.5) return
    const t = setTimeout(() => {
      setOpenPlace(null)
      const next = endTurn(s)
      setS(next)
      play(next.over ? 'win' : 'week')
      toast(next.log)
    }, 1400)
    return () => clearTimeout(t)
  }, [s, walking, aiBusy, openPlace, play, toast])

  // A player's week is "fresh" until they do something: Birgitta greets them instead of warning.
  const [fresh, setFresh] = useState(true)
  useEffect(() => setFresh(true), [s?.week, s?.turn])

  if (!s) return <Start onInteract={() => playSong('title', prefs.music)} saved={saved} prefs={prefs} onTogglePref={togglePref} onContinue={onContinue} onStart={onStart} />

  const p = current(s)
  const busy = !!walking || !!openPlace || !!s.summary || aiBusy || s.over

  const pick = (id: PlaceId) => {
    setFresh(false)
    if (busy) return
    play('click')
    if (p.location === id) {
      setOpenPlace(id)
      setSaid(null)
      return
    }
    const h = travelHours(s, p, id)
    if (h > p.hoursLeft) {
      play('error')
      toast([`Du hinner inte dit (${h} h). Avsluta veckan i stället.`])
      return
    }
    pending.current = moveTo(s, id)
    setWalking({ from: p.location, to: id, key: Date.now() })
  }

  const walked = () => {
    const next = pending.current
    pending.current = null
    setWalking(null)
    if (!next) return
    setS(next)
    if (next.log.length) {
      play('thief')
      toast(next.log)
    }
    const p = current(next)
    setOpenPlace(p.location)
    setSaid(p.hoursLeft < 0.5 ? { place: p.location, lines: [LAST], tone: 'neutral', key: Date.now() } : null)
  }

  const act = (a: Action, amount?: number) => {
    setFresh(false)
    const before = current(s)
    const next = perform(s, a.id, amount)
    const after = current(next)
    setS(next)
    const hired = after.jobId !== before.jobId && !!after.jobId
    const graduated = after.degrees.find((d) => !before.degrees.includes(d))
    if (graduated) setDiploma(graduated)
    const overworked = a.id.startsWith('work') && after.workedThisWeek > OVERWORK_HOURS
    const tone: Tone = hired || graduated ? 'good' : a.id.startsWith('apply') || overworked ? 'bad' : 'neutral'
    // Inside a dialog the result is shown at its top; a toast at the bottom would be hidden behind it.
    const lines = after.hoursLeft < 0.5 && openPlace ? [...next.log, LAST] : next.log
    if (lines.length && openPlace) setSaid({ place: openPlace, lines, tone, key: Date.now() })
    else toast(next.log)
    if (graduated) play('win')
    else if (hired) play('job')
    else if (a.id.startsWith('work')) play('coin')
    else if (a.cost > 0 || a.id.startsWith('inst') || a.amount) play('buy')
    else play('click')
    if (after.hoursLeft < 0.5 && !openPlace) toast(['Veckan är slut! Nu blir det helg.'])
  }

  const endWeek = () => {
    if (busy && !openPlace) return
    setOpenPlace(null)
    const next = endTurn(s)
    setS(next)
    play(next.over ? 'win' : 'week')
    toast(next.log)
  }

  const closeSummary = () => {
    if (!s.summary) return
    const next = { ...s, summary: null }
    setS(next)
    play('click')
    if (!next.over && current(next).ai) runAi(next)
  }

  const saveAndQuit = () => {
    saveGame(s)
    playSong('title', prefs.music)
    setSaved(s)
    setS(null)
  }

  const newGameClick = () => {
    clearGame()
    playSong('title', prefs.music)
    setS(null)
    setSaved(null)
  }

  const pixel = s.settings.board === 'pixelstaden'
  const c = clock(p.hoursLeft)
  const tip = birgittaTip(s)

  return (
    <div className={`game theme-${s.settings.board}`}>
      <header className="hud">
        <span className="logo">{pixel ? 'EKORRHJULET' : 'Ekorrhjulet'}</span>
        <span className="pill">Vecka {s.week}{s.settings.weekCap ? ` av ${s.settings.weekCap}` : ''}</span>
          {s.freePlay && <span className="pill">Fritt spel</span>}
        {p.housing !== 'soffa' && (
          <span
            className={`pill${(p.rentArrears ?? 0) > 0 || (rentDueIn(s) === 0 && (p.rentCredit ?? 0) < p.rent) ? ' pill-warn' : ''}`}
            title="Hyran dras från förskott, sedan plånboken och sist banken"
          >
            {(p.rentArrears ?? 0) > 0
              ? `Hyresskuld ${kr(p.rentArrears ?? 0)}`
              : (p.rentCredit ?? 0) >= p.rent && p.rent > 0
                ? 'Hyran förskottsbetald'
                : rentDueIn(s) === 0
                  ? 'Hyran dras i helgen'
                  : `Hyran om ${rentDueIn(s)} v`}
          </span>
        )}
        <span className="pill" style={{ ['--c' as string]: p.color }}>
          <span className="dot" style={{ background: p.color }} /> {genitive(p.name)} tur
        </span>
        <span className="hud-right">
          <SettingsMenu prefs={prefs} onToggle={togglePref} onSave={() => saveGame(s)} onSaveAndQuit={saveAndQuit} onNewGame={newGameClick} />
        </span>
      </header>

      <div className="play">
        <div className="board-wrap">
          <Board
            board={s.settings.board}
            era={s.settings.era}
            players={s.players}
            activeId={p.id}
            walking={walking}
            onWalked={walked}
            onPick={pick}
            onStep={() => play('step')}
            disabled={busy}
            flags={!aiBusy && !p.ai && betterJobAvailable(s, p) ? { jobbtorget: 'Du kan söka ett bättre jobb' } : undefined}
            center={
              pixel ? (
                <div className="pixel-dialog">
                  {aiBusy ? <img className="portrait" src="/ekorrhjulet/ekorre.gif" alt="Egon" /> : <Birgitta />}
                  <div className="pixel-dialog-text" aria-live="polite">
                    <strong>{aiBusy ? 'EGON' : 'BIRGITTA'}</strong>
                    <span className="pixel-clock">{p.hoursLeft > 0 ? `${c.label} · ${p.hoursLeft} h kvar` : 'Veckan är slut'}</span>
                    {fresh && !aiBusy && <span className="greeting">{birgittaGreeting(s)}</span>}
                    <span className={tip.urgent && !fresh ? 'tip tip-urgent' : 'tip'}>
                      {aiBusy ? 'Egon springer runt i stan och köper möbler…' : tip.text}
                    </span>
                  </div>
                  {/* Only in the last quarter of the week; before that there's no reason to end early. */}
                  {p.hoursLeft <= HOURS_PER_WEEK / 4 && (
                    <button type="button" className="btn btn-big end-week" onClick={endWeek} disabled={busy}>
                      Avsluta veckan
                    </button>
                  )}
                </div>
              ) : (
                <div className="flower-clock" aria-live="polite">
                  <strong>{p.hoursLeft} h</strong>
                  <span>{aiBusy ? 'Egon spelar…' : p.hoursLeft > 0 ? c.label : 'Veckan är slut'}</span>
                </div>
              )
            }
          />
          {openPlace && <PlaceDialog s={s} place={openPlace} said={said?.place === openPlace ? said : null} onAction={act} onClose={() => setOpenPlace(null)} />}
          {diploma && <DiplomaDialog s={s} p={p} courseId={diploma} onClose={() => setDiploma(null)} />}
          <div className="toasts" aria-live="polite">
            {toasts.map((t) => (
              <div key={t.id} className="toast">
                {t.text}
              </div>
            ))}
          </div>
        </div>
        <Sidebar key={p.id} s={s} p={p} onEndWeek={pixel ? undefined : endWeek} busy={busy} />
      </div>

      {s.summary && <SummaryDialog s={s} onNext={closeSummary} />}
      {!s.summary && s.over && (
        <OverDialog
          s={s}
          onNew={newGameClick}
          onContinue={() => {
            setS(keepPlaying(s))
            setFresh(true)
          }}
        />
      )}
    </div>
  )
}

