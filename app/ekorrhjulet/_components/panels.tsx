'use client'

import { useEffect, useRef, useState } from 'react'
import { CLOTHES_NAME, COURSES, EMPLOYER_PERKS, HOURS_PER_WEEK, JOBS, PLACES, RENT_EVERY, placeName } from '../_lib/data'
import { actionsAt, clock, genitive, hasFridge, jobOf, kr, perkOf, lycka, progress, status, trygghet, utveckling } from '../_lib/engine'
import type { Action, GameState, PlaceId, Player } from '../_lib/types'
import Birgitta from './birgitta'

/** Shows how much a meter just moved, for a couple of seconds. The sidebar is re-mounted per player. */
function useDelta(v: number) {
  const prev = useRef(v)
  const [d, setD] = useState<{ n: number; key: number } | null>(null)
  useEffect(() => {
    const n = v - prev.current
    prev.current = v
    if (!n) return
    setD({ n, key: Date.now() })
    const t = setTimeout(() => setD(null), 2400)
    return () => clearTimeout(t)
  }, [v])
  return d
}

/** A meter. In the sidebar it's one compact row (label · bar · value); `stacked` puts the label above. */
function Bar({ label, value, color, hint, stacked }: { label: string; value: number; color: string; hint?: string; stacked?: boolean }) {
  const v = Math.round(value)
  const delta = useDelta(v)
  const track = (
    <div className={`bar-track${delta ? ' bar-changed' : ''}`} role="progressbar" aria-label={label} aria-valuenow={v} aria-valuemin={0} aria-valuemax={100}>
      <div className="bar-fill" style={{ width: `${Math.max(0, Math.min(100, v))}%`, background: color }} />
    </div>
  )
  if (stacked)
    return (
      <div className="bar">
        <div className="bar-head">
          <span>{label}</span>
          <span>{hint ?? `${v} %`}</span>
        </div>
        {track}
      </div>
    )
  return (
    <div className="bar-row">
      <span className="bar-label">{label}</span>
      {track}
      <span className="bar-value">{hint ?? `${v} %`}</span>
      {delta && (
        <span key={delta.key} className={`bar-delta ${delta.n > 0 ? 'up' : 'down'}`} aria-hidden="true">
          {delta.n > 0 ? `+${delta.n}` : `−${-delta.n}`}
        </span>
      )}
    </div>
  )
}

const HOUSING_SHORT = { andrahand: 'Andrahand', hyresratt: 'Hyresrätt', bostadsratt: 'Bostadsrätt', soffa: 'Kompisens soffa' } as const

/** When the next rent is due, for the top bar: 0 = this weekend. */
export const rentDueIn = (s: GameState) => (RENT_EVERY - (s.week % RENT_EVERY)) % RENT_EVERY

/** Goals, meters and the player's situation, next to the board. */
export function Sidebar({ s, p, onEndWeek, busy }: { s: GameState; p: Player; onEndWeek?: () => void; busy: boolean }) {
  const pr = progress(s, p)
  const job = jobOf(p)
  const era = s.settings.era
  return (
    <aside className="side">
      <section className="card">
        <div className="who">
          <strong className="who-name">
            <span className="dot" style={{ background: p.color }} /> {p.name}
          </strong>
          <span className="job-title">{job ? `${job.name[era]} · ${kr(p.wage)}/h` : 'Arbetssökande'}</span>
          <small>{job ? `Jobbar på ${placeName(job.place, era)}` : 'Sök jobb på Jobbtorget'}</small>
        </div>
        <div className="money">
          <div>
            <small>Plånbok</small>
            <strong>{kr(p.cash)}</strong>
          </div>
          <div>
            <small>Banken</small>
            <strong>{kr(p.bank)}</strong>
          </div>
        </div>
        <Bar label={clock(p.hoursLeft).label} value={(p.hoursLeft / HOURS_PER_WEEK) * 100} color="var(--accent)" hint={`${p.hoursLeft} h kvar`} stacked />
      </section>

      <section className="card">
        <h3>Mina mål · {pr.total} %</h3>
        <Bar label="Pengar" value={pr.money} color="#8BD45E" />
        <Bar label="Utbildning" value={pr.education} color="#FFD23F" hint={`${p.degrees.length}/${s.settings.goals.education}`} />
        <Bar label="Karriär" value={pr.career} color="#6EC1FF" hint={`${job?.level ?? 0}/${s.settings.goals.career}`} />
        <Bar label="Relationer" value={pr.relations} color="#FF9EC7" />
        <Bar label="Lycka" value={pr.happiness} color="#B48CF2" />
      </section>

      <section className="card">
        <h3>Behovstrappan</h3>
        <Bar label="Hälsa" value={p.health} color={p.health < 40 ? '#E5484D' : '#4E9E3A'} hint={`${Math.round(p.health)}`} />
        <Bar label="Trygghet" value={trygghet(p)} color="#2B9C8F" hint={`${trygghet(p)}`} />
        <Bar label="Relationer" value={p.relations} color="#FF7AB0" hint={`${Math.round(p.relations)}`} />
        <Bar label="Status" value={status(s, p)} color="#6EC1FF" hint={`${status(s, p)}`} />
        <Bar label="Utveckling" value={utveckling(p)} color="#FFB020" hint={`${utveckling(p)}`} />
        <Bar label="Lycka" value={lycka(s, p)} color="#B48CF2" hint={`${lycka(s, p)}`} />
      </section>

      <section className="card">
        <dl className="facts">
          <dt>Boende</dt>
          <dd>
            {HOUSING_SHORT[p.housing]}
            {p.housing !== 'soffa' && `, ${p.rent.toLocaleString('sv-SE')}/mån`}
          </dd>
          <dt>Mat</dt>
          <dd className={p.mealsThisWeek === 0 && p.foodPortions === 0 ? 'warn' : ''}>
            {p.mealsThisWeek > 0 ? 'Ätit i veckan' : 'Inte ätit'} · {hasFridge(s, p) || p.foodPortions ? `${p.foodPortions} v hemma` : 'ej kylskåp'}
          </dd>
          <dt>Kläder</dt>
          <dd>
            {CLOTHES_NAME[p.clothes]}
            {p.clothes > 0 ? ` (${p.clothesWeeksLeft} v)` : ''}
          </dd>
          {perkOf(p) && (
            <>
              <dt>Förmån</dt>
              <dd>{perkOf(p)!.short}</dd>
            </>
          )}
          <dt>Erfarenhet</dt>
          <dd>
            {p.experience} v · pålitlighet {p.dependability}
          </dd>
          {p.partner && (
            <>
              <dt>Kärlek</dt>
              <dd>Du har en partner</dd>
            </>
          )}
          {p.inQueue && (
            <>
              <dt>Bostadskö</dt>
              <dd>{p.queuePoints} poäng</dd>
            </>
          )}
          {(p.loan > 0 || p.csnDebt > 0 || p.inkasso > 0 || (p.rentArrears ?? 0) > 0) && (
            <>
              <dt>Skulder</dt>
              <dd className="warn">{[p.rentArrears && `hyra ${kr(p.rentArrears)}`, p.loan && `lån ${kr(p.loan)}`, p.csnDebt && `CSN ${kr(p.csnDebt)}`, p.inkasso && `inkasso ${kr(p.inkasso)}`].filter(Boolean).join(', ')}</dd>
            </>
          )}
        </dl>
      </section>

      {onEndWeek && (
        <button type="button" className="btn btn-big" onClick={onEndWeek} disabled={busy}>
          Avsluta veckan
        </button>
      )}
    </aside>
  )
}

function useFocusOnOpen() {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    ref.current?.focus()
  }, [])
  return ref
}

/** The window that opens when you arrive at a place. */
export type Tone = 'good' | 'bad' | 'neutral'
type JobFilter = 'alla' | 'kan' | PlaceId

export function PlaceDialog({
  s,
  place,
  said,
  onAction,
  onClose,
}: {
  s: GameState
  place: PlaceId
  said: { lines: string[]; tone: Tone; key: number } | null
  onAction: (a: Action, amount?: number) => void
  onClose: () => void
}) {
  const ref = useFocusOnOpen()
  const [asking, setAsking] = useState<Action | null>(null)
  const [detail, setDetail] = useState<string | null>(null)
  const info = PLACES.find((x) => x.id === place)!
  const p = s.players[s.turn]
  // Pair "pay" and "borrow" choices for the same thing into one card (course + CSN, item + instalments).
  const cards: { group: string; main: Action; alt?: Action }[] = []
  for (const a of actionsAt(s)) {
    const [verb, arg] = a.id.split(':')
    const partner = verb === 'csn' ? `enroll:${arg}` : verb === 'inst' ? `buy:${arg}` : null
    const card = partner && cards.find((c) => c.main.id === partner)
    if (card) card.alt = a
    else cards.push({ group: a.group ?? '', main: a })
  }
  // Jobbtorget: filter the career ladder by "can apply now" or by employer.
  const [jobFilter, setJobFilter] = useState<JobFilter>('alla')
  const jobOfAction = (a: Action) => (a.id.startsWith('apply:') ? JOBS.find((j) => j.id === a.id.slice(6)) : undefined)
  const employers = [...new Set(JOBS.map((j) => j.place))]
  const shown = cards.filter(({ main }) => {
    const j = jobOfAction(main)
    if (!j || jobFilter === 'alla') return true
    if (jobFilter === 'kan') return !main.disabled || j.id === p.jobId
    return j.place === jobFilter
  })
  // Working at Jobbtorget: shifts and quitting share one compact row so the job board still fits.
  const workHere = place === 'jobbtorget' && cards.some((c) => c.group === 'Jobb')
  if (workHere) for (const c of cards) if (c.group === 'Ditt jobb') c.group = 'Jobb'
  const groups = [...new Set(cards.map((c) => c.group))]
  const myStep = jobOf(p)?.level ?? 0
  const idle =
    place === 'jobbtorget'
      ? `Siffran är karriärsteget, 1–9. Du är på steg ${myStep} och ditt mål är steg ${s.settings.goals.career}. Högre steg kräver utbildning, erfarenhet och finare kläder.`
      : info.tagline
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && (asking ? setAsking(null) : detail ? setDetail(null) : onClose())
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, asking, detail])
  const choose = (a: Action) => (a.amount ? setAsking(a) : onAction(a))
  return (
    <div className="overlay" onClick={onClose}>
      <div className="dialog place card" role="dialog" aria-modal="true" aria-labelledby="place-title" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <header className="dialog-head">
          <div>
            <h2 id="place-title">{placeName(place, s.settings.era)}</h2>
          </div>
          <div className="dialog-meta">
            <span className="pill">{p.hoursLeft} h kvar</span>
            <span className="pill">Plånbok {kr(p.cash)}</span>
            {place === 'banken' && <span className="pill">Banken {kr(p.bank)}</span>}
          </div>
          {/* Always there, so nothing below moves: the place's own line until Birgitta has something to say. */}
          <div className={`said said-${said?.tone ?? 'idle'}${said && said.lines.join(' ').length > 110 ? ' said-long' : ''}`} role="status">
            <Birgitta />
            <p key={said?.key ?? 'idle'}>
              {said ? (
                <>
                  <strong>Birgitta:</strong> {said.lines.join(' ')}
                </>
              ) : (
                idle
              )}
            </p>
          </div>
        </header>
        {asking && (
          <AmountPicker
            key={asking.id}
            action={actionsAt(s).find((x) => x.id === asking.id) ?? asking}
            p={p}
            onDone={(n) => {
              onAction(asking, n)
              setAsking(null)
            }}
            onCancel={() => setAsking(null)}
          />
        )}
        {detail && (
          <JobDetail
            s={s}
            p={p}
            jobId={detail}
            action={actionsAt(s).find((x) => x.id === `apply:${detail}`)}
            onApply={(a) => {
              onAction(a)
              setDetail(null)
            }}
            onBack={() => setDetail(null)}
          />
        )}
        <div className="actions" hidden={!!asking || !!detail}>
          {cards.some((c) => c.main.disabled === NO_TIME && (!c.alt || c.alt.disabled === NO_TIME)) && p.hoursLeft >= 0.5 && (
            <p className="short-note">
              <span aria-hidden="true">⏱</span> Du har {p.hoursLeft} h kvar den här veckan. Det som tar längre tid är gråat, med timmarna i rött.
            </p>
          )}
          {groups.map((g) => (
            <section key={g} className="action-group">
              {g === 'Lediga jobb' ? (
                <div className="job-filter" role="group" aria-label="Visa jobb">
                  <h3>Lediga jobb</h3>
                  {(['alla', 'kan'] as const).map((f) => (
                    <button key={f} type="button" className={jobFilter === f ? 'is-on' : ''} aria-pressed={jobFilter === f} onClick={() => setJobFilter(f)}>
                      {f === 'alla' ? 'Alla' : 'Kan sökas nu'}
                    </button>
                  ))}
                  <select
                    aria-label="Arbetsgivare"
                    className={jobFilter !== 'alla' && jobFilter !== 'kan' ? 'is-on' : ''}
                    value={jobFilter !== 'alla' && jobFilter !== 'kan' ? jobFilter : ''}
                    onChange={(e) => setJobFilter((e.target.value || 'alla') as JobFilter)}
                  >
                    <option value="">Alla arbetsgivare</option>
                    {employers.map((id) => (
                      <option key={id} value={id}>
                        {placeName(id, s.settings.era)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : (
                g && !(workHere && g === 'Jobb') && <h3>{g}</h3>
              )}
              {g === 'Lediga jobb' && jobFilter === 'alla' ? (
                <div className="job-matrix">
                  {employers.map((e) => (
                    <div key={e} className="job-col">
                      <h4 title={EMPLOYER_PERKS[e]?.short}>
                        {placeName(e, s.settings.era)}
                        <small>kr/h</small>
                      </h4>
                      {shown
                        .filter((c) => c.group === g && jobOfAction(c.main)?.place === e)
                        .map(({ main }) => {
                          const j = jobOfAction(main)!
                          return (
                            <button
                              key={main.id}
                              type="button"
                              className={`action${j.id === p.jobId ? ' is-mine' : ''}${main.disabled ? ' is-locked' : ''}`}
                              onClick={() => setDetail(j.id)}
                              title={main.disabled ?? main.note}
                            >
                              <span className="action-label">
                                <span className="step">{j.level}</span>
                                {j.name[s.settings.era]}
                              </span>
                              <span className="action-cost">{(main.disabled ?? main.note ?? '').split(' · ')[0].replace(' kr/h', '')}</span>
                            </button>
                          )
                        })}
                    </div>
                  ))}
                </div>
              ) : (
              <div className={`action-grid${workHere && g === 'Jobb' ? ' work-row' : ''}`}>
                {shown
                  .filter((c) => c.group === g)
                  .map(({ main, alt }) =>
                    alt ? (
                      <div
                        key={main.id}
                        className={`action action-pair${main.disabled && alt.disabled ? ' is-disabled' : ''}${isDone(main.disabled) && main.disabled === alt.disabled ? ' is-done' : ''}`}
                      >
                        <span className="action-label">{main.label}</span>
                        <span className="action-cost">{main.hours > 0 && <span>{main.hours} h</span>}</span>
                        <small className={isDone(main.disabled) && main.disabled === alt.disabled ? 'done' : main.disabled && alt.disabled ? 'why' : ''}>
                          {isDone(main.disabled) && main.disabled === alt.disabled
                            ? `✓ ${main.disabled}`
                            : main.disabled && main.disabled === alt.disabled
                            ? main.disabled
                            : [main.note, main.disabled?.toLowerCase(), alt.disabled && `${alt.short?.split(' ')[0].toLowerCase()}: ${alt.disabled.toLowerCase()}`]
                                .filter(Boolean)
                                .join(' · ')}
                        </small>
                        <div className="pair" hidden={isDone(main.disabled) && main.disabled === alt.disabled}>
                          {[main, alt].map((a) => (
                            <button key={a.id} type="button" disabled={!!a.disabled} onClick={() => choose(a)} title={a.disabled ?? a.note}>
                              {a.short ?? a.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    ) : (
                      <button
                        key={main.id}
                        type="button"
                        className={`action${jobOfAction(main)?.id === p.jobId ? ' is-mine' : ''}${main.disabled && jobOfAction(main) ? ' is-locked' : ''}${isDone(main.disabled) ? ' is-done' : ''}`}
                        disabled={!!main.disabled && !jobOfAction(main)}
                        onClick={() => (jobOfAction(main) ? setDetail(jobOfAction(main)!.id) : choose(main))}
                      >
                        <span className="action-label">
                          {jobOfAction(main) && (
                            <span className="step" title="Karriärsteg">
                              {jobOfAction(main)!.level}
                            </span>
                          )}
                          {(workHere && WORK_ROW_LABEL[main.id]) || main.label}
                        </span>
                        <span className="action-cost">
                          {main.hours > 0 && <span className={main.disabled === NO_TIME ? 'short' : undefined}>{main.hours} h</span>}
                          {main.cost > 0 && <span className={main.disabled === NO_MONEY ? 'short' : undefined}>{kr(main.cost)}</span>}
                          {main.amount && !main.disabled && <span>Välj belopp</span>}
                        </span>
                        {main.disabled === NO_TIME || main.disabled === NO_MONEY ? (
                          main.note && <small>{main.note}</small>
                        ) : isDone(main.disabled) ? (
                          <small className="done">✓ {main.disabled}</small>
                        ) : (
                          (main.disabled || main.note) && <small className={main.disabled ? 'why' : ''}>{main.disabled ?? main.note}</small>
                        )}
                      </button>
                    ),
                  )}
              </div>
              )}
            </section>
          ))}
          {!cards.length && <p>Här finns inget att göra just nu.</p>}
        </div>
        <footer className="dialog-foot">
          <button type="button" className="btn" onClick={onClose}>
            {p.hoursLeft < 0.5 ? 'Gå ut och ta helg' : 'Gå ut på gatan'}
          </button>
        </footer>
      </div>
    </div>
  )
}

/** Asks how much: quick amounts, "Allt", or an exact number. Shows wallet and bank while choosing. */
function AmountPicker({ action, p, onDone, onCancel }: { action: Action; p: Player; onDone: (n: number) => void; onCancel: () => void }) {
  const max = action.amount?.max ?? 0
  const step = action.amount?.step ?? 100
  const [n, setN] = useState(Math.min(max, step * 10))
  const inputRef = useRef<HTMLInputElement>(null)
  useEffect(() => {
    inputRef.current?.focus()
    inputRef.current?.select()
  }, [])
  const quick = [100, 500, 1000, 5000, 10000, 50000].map((q) => Math.max(step, Math.round(q / step) * step)).filter((q, i, xs) => q < max && xs.indexOf(q) === i)
  const valid = n >= 1 && n <= max
  return (
    <form
      className="amount"
      onSubmit={(e) => {
        e.preventDefault()
        if (valid) onDone(n)
      }}
    >
      <h3>{action.label}</h3>
      <div className="amount-have">
        <span>
          Plånbok <strong>{kr(p.cash)}</strong>
        </span>
        <span>
          Banken <strong>{kr(p.bank)}</strong>
        </span>
        {p.loan > 0 && (
          <span>
            Lån <strong>{kr(p.loan)}</strong>
          </span>
        )}
      </div>
      {action.note && <p className="amount-note">{action.note}</p>}
      <div className="amount-quick">
        {quick.map((q) => (
          <button key={q} type="button" className={n === q ? 'on' : ''} onClick={() => setN(q)}>
            {kr(q)}
          </button>
        ))}
        <button type="button" className={n === max ? 'on' : ''} onClick={() => setN(max)}>
          Allt ({kr(max)})
        </button>
      </div>
      <label className="amount-input">
        <span>Eget belopp</span>
        <input
          ref={inputRef}
          type="number"
          inputMode="numeric"
          min={1}
          max={max}
          step={1}
          value={Number.isFinite(n) ? n : ''}
          onChange={(e) => setN(Math.floor(Number(e.target.value)))}
        />
        <span>kr</span>
      </label>
      <input className="amount-slider" type="range" min={0} max={max} step={step} value={Math.min(n, max)} onChange={(e) => setN(Number(e.target.value))} aria-label="Belopp" />
      {!valid && <p className="amount-error">Välj ett belopp mellan 1 kr och {kr(max)}.</p>}
      <div className="amount-actions">
        <button type="button" className="btn" onClick={onCancel}>
          Tillbaka
        </button>
        <button type="submit" className="btn btn-big" disabled={!valid}>
          {action.label} · {valid ? kr(n) : '–'}
        </button>
      </div>
    </form>
  )
}

/** Between turns: what happened over the weekend. */
export function SummaryDialog({ s, onNext }: { s: GameState; onNext: () => void }) {
  const ref = useFocusOnOpen()
  const sum = s.summary!
  const who = s.players[sum.playerId]
  const next = s.players[s.turn]
  const ranking = [...s.players].map((p) => ({ p, t: progress(s, p).total })).sort((a, b) => b.t - a.t)
  return (
    <div className="overlay">
      <div className="dialog card summary" role="dialog" aria-modal="true" aria-labelledby="sum-title" tabIndex={-1} ref={ref}>
        <p className="kicker">Söndag kväll · vecka {sum.week}</p>
        <h2 id="sum-title">{genitive(who.name)} helg</h2>
        {sum.quip && <p className="quip">”{sum.quip}”</p>}
        {sum.event && (
          <div className="event">
            <strong>{sum.event.title}</strong>
            <p>{sum.event.text}</p>
          </div>
        )}
        <ul className="lines">
          {sum.lines.map((l, i) => (
            <li key={i} className={l.tone ?? ''}>
              <span>{l.text}</span>
              {l.amount !== undefined && <strong>{l.amount > 0 ? `+${kr(l.amount)}` : kr(l.amount)}</strong>}
            </li>
          ))}
          {!sum.lines.length && <li>En lugn helg. Ingenting hände.</li>}
        </ul>
        <div className="ranking">
          {ranking.map(({ p, t }) => (
            <div key={p.id} className="rank-row">
              <span className="avatar small" style={{ background: p.color }}>
                {p.name.slice(0, 2).toUpperCase()}
              </span>
              <span className="rank-name">{p.name}</span>
              <div className="bar-track">
                <div className="bar-fill" style={{ width: `${t}%`, background: p.color }} />
              </div>
              <strong>{t} %</strong>
            </div>
          ))}
        </div>
        <button type="button" className="btn btn-big" onClick={onNext}>
          {s.over ? 'Se resultatet' : next.ai ? `${next.name} spelar sin vecka` : `${genitive(next.name)} tur · vecka ${s.week}`}
        </button>
      </div>
    </div>
  )
}

export function OverDialog({ s, onNew, onContinue }: { s: GameState; onNew: () => void; onContinue: () => void }) {
  const ref = useFocusOnOpen()
  const w = s.players.find((p) => p.id === s.winner)
  return (
    <div className="overlay">
      <div className="dialog card summary" role="dialog" aria-modal="true" aria-labelledby="over-title" tabIndex={-1} ref={ref}>
        <p className="kicker">Vecka {s.week}</p>
        <h2 id="over-title">{w ? `${w.name} vann livet!` : 'Spelet är slut'}</h2>
        <p>{w?.ai ? 'Egon och hans fjorton lampor står som segrare. Revansch?' : 'Ekorrhjulet stannar för en stund. Grattis!'}</p>
        <div className="over-choices">
          <button type="button" className="btn btn-big" onClick={onContinue}>
            Spela vidare
          </button>
          <button type="button" className="btn" onClick={onNew}>
            Nytt spel
          </button>
        </div>
        <p className="over-note">Spelar du vidare fortsätter samma liv, utan veckotak och utan ny vinst. Bara för att det är kul.</p>
      </div>
    </div>
  )
}

/** Why-texts that get a calmer look: no time or money shows as a red chip, things you already have as a green tick. */
const NO_TIME = 'Du har inte tid'
const NO_MONEY = 'Du har inte råd'
const isDone = (why?: string) => !!why && /^(Du har redan|Du äger redan|Kylskåpet är fullt)/.test(why)

/** One job up close: wage, what it asks of you, the perk, and a button to apply. */
function JobDetail({ s, p, jobId, action, onApply, onBack }: { s: GameState; p: Player; jobId: string; action?: Action; onApply: (a: Action) => void; onBack: () => void }) {
  const j = JOBS.find((x) => x.id === jobId)!
  const era = s.settings.era
  const wage = (action?.disabled ?? action?.note ?? '').split(' · ')[0]
  const mine = j.id === p.jobId
  const reqs: { label: string; need: string; ok: boolean }[] = [
    ...j.degrees.map((d) => ({ label: 'Utbildning', need: COURSES.find((c) => c.id === d)!.name, ok: p.degrees.includes(d) })),
    ...(j.experience ? [{ label: 'Erfarenhet', need: `${j.experience} veckor (du har ${p.experience})`, ok: p.experience >= j.experience }] : []),
    ...(j.clothes ? [{ label: 'Kläder', need: `${CLOTHES_NAME[j.clothes]} (du har ${CLOTHES_NAME[p.clothes].toLowerCase()})`, ok: p.clothes >= j.clothes }] : []),
    ...(j.dependability ? [{ label: 'Pålitlighet', need: `${j.dependability} (du har ${p.dependability})`, ok: p.dependability >= j.dependability }] : []),
  ]
  const perk = EMPLOYER_PERKS[j.place]
  const why = action?.disabled && !mine ? action.disabled.split(' · ').slice(1).join(' · ') : ''
  return (
    <section className="job-detail" aria-label={`${j.name[era]} på ${placeName(j.place, era)}`}>
      <header>
        <span className="step">{j.level}</span>
        <div>
          <h3>{j.name[era]}</h3>
          <p>{placeName(j.place, era)} · karriärsteg {j.level} av 9</p>
        </div>
        <strong className="job-wage">{wage}</strong>
      </header>
      <dl>
        <dt>Krav</dt>
        <dd>
          {reqs.length ? (
            <ul>
              {reqs.map((r) => (
                <li key={r.label + r.need} className={r.ok ? 'ok' : 'no'}>
                  <span aria-hidden="true">{r.ok ? '✓' : '✗'}</span> {r.label}: {r.need}
                </li>
              ))}
            </ul>
          ) : (
            'Inga krav. Bara att söka!'
          )}
        </dd>
        <dt>Förmån</dt>
        <dd className="perk">{perk ? perk.short : 'Ingen särskild förmån'}</dd>
        {j.healthPerShift && (
          <>
            <dt>Slit</dt>
            <dd>Tungt jobb som tar lite på hälsan</dd>
          </>
        )}
      </dl>
      <div className="job-detail-foot">
        <button type="button" className="btn" onClick={onBack}>
          Tillbaka
        </button>
        {mine ? (
          <span className="pill">Det här är ditt jobb</span>
        ) : (
          <button type="button" className="btn btn-big" disabled={!action || !!action.disabled} onClick={() => action && onApply(action)} title={why || undefined}>
            {action && !action.disabled
              ? `Sök jobbet · ${action.hours} h`
              : reqs.some((r) => !r.ok)
              ? `Saknar ${reqs.filter((r) => !r.ok).length} av ${reqs.length} krav`
              : why || 'Sök jobbet'}
          </button>
        )}
      </div>
    </section>
  )
}

/** Short labels for the compact work row on Jobbtorget. */
const WORK_ROW_LABEL: Record<string, string> = { work4: 'Jobba 4 h', work8: 'Jobba 8 h', raise: 'Be om löneförhöjning', quit: 'Säg upp dig' }

/** A big, proud diploma when a player finishes a course. Lists what the degree opens up. */
export function DiplomaDialog({ s, p, courseId, onClose }: { s: GameState; p: Player; courseId: string; onClose: () => void }) {
  const ref = useFocusOnOpen()
  const course = COURSES.find((c) => c.id === courseId)!
  const era = s.settings.era
  const jobs = JOBS.filter((j) => j.degrees.includes(courseId) && j.degrees.every((d) => p.degrees.includes(d)))
  const courses = COURSES.filter((c) => c.requires.includes(courseId) && c.requires.every((r) => p.degrees.includes(r)) && !p.degrees.includes(c.id))
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Enter') {
        e.preventDefault()
        e.stopImmediatePropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])
  return (
    <div className="overlay diploma-overlay" onClick={onClose}>
      <div className="confetti" aria-hidden="true">
        {Array.from({ length: 24 }, (_, i) => (
          <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 8) * 0.18}s`, background: ['#f2c94c', '#ff6b6b', '#6ec1ff', '#7bd389'][i % 4] }} />
        ))}
      </div>
      <div className="diploma" role="dialog" aria-modal="true" aria-labelledby="diploma-title" tabIndex={-1} ref={ref} onClick={(e) => e.stopPropagation()}>
        <p className="diploma-school">{placeName('hogskolan', era)} i Pixelstaden</p>
        <h2 id="diploma-title">Diplom</h2>
        <p>Härmed intygas att</p>
        <p className="diploma-name">{p.name}</p>
        <p>med godkänt resultat har genomgått</p>
        <p className="diploma-course">{course.name}</p>
        <p className="diploma-hours">{course.hours} timmars slit · vecka {s.week}</p>
        <div className="diploma-foot">
          <div className="diploma-seal" aria-hidden="true">
            ★
          </div>
          <div className="diploma-sign">
            <span className="squiggle">Birgitta</span>
            <span>Birgitta, rektor</span>
          </div>
        </div>
        {(jobs.length > 0 || courses.length > 0) && (
          <div className="diploma-opens">
            <strong>Det här öppnar:</strong>{' '}
            {[...jobs.map((j) => `${j.name[era]} på ${placeName(j.place, era)}`), ...courses.map((c) => c.name)].join(' · ')}
          </div>
        )}
        <button type="button" className="btn btn-big" onClick={onClose}>
          Häng upp diplomet
        </button>
      </div>
    </div>
  )
}
