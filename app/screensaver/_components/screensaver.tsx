'use client'

import { useEffect, useRef, useState } from 'react'
import { Engine, SCENES, type EngineState } from '../_lib/engine'
import type { SceneId, Settings } from '../_lib/types'
import { PALETTES } from '../_lib/util'
import { beacon } from '@/components/PageView'

const INTERVALS = [2, 5, 10, 30, 0] as const

/** What the mouse does in each scene, shown in the panel. */
const MOUSE_HELP: Record<SceneId, string> = {
  flow: 'Rör musen för att skapa en virvel. Håll in knappen för att blåsa bort partiklarna.',
  boids: 'Flocken flyr från muspekaren. Håll in knappen så samlas den runt pekaren.',
  attractor: 'Musen vrider och lutar formen. Håll in knappen för att slå partiklar ur banan.',
  physarum: 'Musen lägger ut doft som agenterna följer. Håll in knappen för att sudda ut nätverket.',
  clock: 'Musen knuffar undan partiklarna. Håll in knappen för att suga in dem.',
}
const DEFAULT_MINUTES = 5

function readSettings(): Settings {
  const q = new URLSearchParams(window.location.search)
  const scene = q.get('scene') as SceneId | null
  const palette = q.get('palette')
  const min = Number(q.get('min'))
  return {
    scene: scene && SCENES.some((s) => s.id === scene) ? scene : null,
    palette: palette && PALETTES.some((p) => p.id === palette) ? palette : null,
    minutes: q.has('min') && Number.isFinite(min) && min >= 0 ? min : DEFAULT_MINUTES,
    interact: q.get('mouse') !== '0',
  }
}

/** Keeps the URL in step with the settings so the current set-up can be bookmarked. */
function writeSettings(s: Settings) {
  const q = new URLSearchParams()
  if (s.scene) q.set('scene', s.scene)
  if (s.palette) q.set('palette', s.palette)
  if (s.minutes !== DEFAULT_MINUTES) q.set('min', String(s.minutes))
  if (!s.interact) q.set('mouse', '0')
  const qs = q.toString()
  window.history.replaceState(null, '', qs ? `?${qs}` : window.location.pathname)
}

export default function Screensaver() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const [state, setState] = useState<EngineState | null>(null)
  const [settings, setSettings] = useState<Settings | null>(null)
  const [panel, setPanel] = useState(false)
  const [idle, setIdle] = useState(false)
  // A quick tap toggles the panel; dragging or holding is interaction with the scene.
  const tap = useRef({ x: 0, y: 0, t: 0 })

  // Admin statistics (lib/apps.ts): how long the screensaver keeps running.
  useEffect(() => {
    const a = setTimeout(() => beacon('ss_10m'), 10 * 60_000)
    const b = setTimeout(() => beacon('ss_1h'), 60 * 60_000)
    return () => {
      clearTimeout(a)
      clearTimeout(b)
    }
  }, [])

  // Start the engine once.
  useEffect(() => {
    const s = readSettings()
    setSettings(s)
    const engine = new Engine(canvasRef.current!, s, setState)
    engineRef.current = engine
    return () => engine.destroy()
  }, [])

  const change = (patch: Partial<Settings>) => {
    if (!settings) return
    const s = { ...settings, ...patch }
    setSettings(s)
    writeSettings(s)
    engineRef.current?.update(s)
  }

  const fullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen?.()
    else document.documentElement.requestFullscreen?.().catch(() => {})
  }

  // Keyboard shortcuts.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const engine = engineRef.current
      if (!engine) return
      switch (e.key.toLowerCase()) {
        case 'h':
        case '?':
          setPanel((p) => !p)
          break
        case ' ':
          e.preventDefault()
          engine.togglePause()
          break
        case 'arrowright':
        case 'n':
          engine.next(1)
          break
        case 'arrowleft':
          engine.next(-1)
          break
        case 'r':
          engine.reroll()
          break
        case 'f':
          fullscreen()
          break
        case 'escape':
          setPanel(false)
          break
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  // Hide the cursor when the mouse has been still for a while.
  useEffect(() => {
    let timer = 0
    const wake = () => {
      setIdle(false)
      clearTimeout(timer)
      timer = window.setTimeout(() => setIdle(true), 2500)
    }
    wake()
    window.addEventListener('mousemove', wake)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('mousemove', wake)
    }
  }, [])

  // Keep the screen awake while the page is visible (where the browser supports it).
  useEffect(() => {
    let lock: WakeLockSentinel | null = null
    const request = async () => {
      if (document.visibilityState !== 'visible' || !('wakeLock' in navigator)) return
      try {
        lock = await navigator.wakeLock.request('screen')
      } catch {
        // Not allowed (e.g. battery saver); the screensaver still runs.
      }
    }
    request()
    document.addEventListener('visibilitychange', request)
    return () => {
      document.removeEventListener('visibilitychange', request)
      lock?.release().catch(() => {})
    }
  }, [])

  const sceneName = SCENES.find((s) => s.id === state?.scene)?.name

  return (
    <div className={`ss-root${idle && !panel ? ' ss-idle' : ''}`}>
      <canvas
        ref={canvasRef}
        className="ss-canvas"
        onPointerDown={(e) => {
          tap.current = { x: e.clientX, y: e.clientY, t: performance.now() }
        }}
        onPointerUp={(e) => {
          const s = tap.current
          if (performance.now() - s.t < 250 && Math.hypot(e.clientX - s.x, e.clientY - s.y) < 10) setPanel((p) => !p)
        }}
        onDoubleClick={fullscreen}
      />

      {!panel && !idle && (
        <button className="ss-hint" onClick={() => setPanel(true)}>
          {sceneName} · H för inställningar · F för helskärm
        </button>
      )}

      {panel && settings && state && (
        <div className="ss-panel" role="dialog" aria-label="Inställningar">
          <div className="ss-head">
            <span>
              <b>{sceneName}</b> · {state.palette.name}
              {state.paused && ' · pausad'}
            </span>
            <button className="ss-x" onClick={() => setPanel(false)} aria-label="Stäng">
              ×
            </button>
          </div>

          <div className="ss-label">Scen</div>
          <div className="ss-row">
            <button className={!settings.scene ? 'on' : ''} onClick={() => change({ scene: null })}>
              Växla
            </button>
            {SCENES.map((s) => (
              <button key={s.id} className={settings.scene === s.id ? 'on' : ''} onClick={() => change({ scene: s.id })}>
                {s.name}
              </button>
            ))}
          </div>

          <div className="ss-label">Färger</div>
          <div className="ss-row">
            <button className={!settings.palette ? 'on' : ''} onClick={() => change({ palette: null })}>
              Slumpa
            </button>
            {PALETTES.map((p) => (
              <button key={p.id} className={settings.palette === p.id ? 'on' : ''} onClick={() => change({ palette: p.id })}>
                <span className="ss-swatch">
                  {p.colors.map((c) => (
                    <i key={c} style={{ background: c }} />
                  ))}
                </span>
                {p.name}
              </button>
            ))}
          </div>

          <div className="ss-label">Mus</div>
          <div className="ss-row">
            <button className={settings.interact ? 'on' : ''} onClick={() => change({ interact: true })}>
              På
            </button>
            <button className={!settings.interact ? 'on' : ''} onClick={() => change({ interact: false })}>
              Av
            </button>
          </div>
          {settings.interact && <div className="ss-note">{MOUSE_HELP[state.scene]}</div>}

          {!settings.scene && (
            <>
              <div className="ss-label">Byt scen var</div>
              <div className="ss-row">
                {INTERVALS.map((m) => (
                  <button key={m} className={settings.minutes === m ? 'on' : ''} onClick={() => change({ minutes: m })}>
                    {m ? `${m} min` : 'Aldrig'}
                  </button>
                ))}
              </div>
            </>
          )}

          <div className="ss-row ss-actions">
            <button onClick={() => engineRef.current?.next(1)}>Nästa scen</button>
            <button onClick={() => engineRef.current?.reroll()}>Ny variant</button>
            <button onClick={() => engineRef.current?.togglePause()}>{state.paused ? 'Fortsätt' : 'Pausa'}</button>
            <button onClick={fullscreen}>Helskärm</button>
          </div>

          <div className="ss-keys">
            <kbd>H</kbd> panel · <kbd>F</kbd> helskärm · <kbd>←</kbd>
            <kbd>→</kbd> byt scen · <kbd>R</kbd> ny variant · <kbd>Mellanslag</kbd> paus
          </div>
        </div>
      )}
    </div>
  )
}
