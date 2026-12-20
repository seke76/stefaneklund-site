/*
 * The game logic. Runs at a fixed 60 steps per second; render.ts draws the state.
 *
 * Coordinates: everything on screen uses screen pixels (0..W, 0..PH). The terrain belongs to
 * the world, which is `scroll` pixels further along. Things standing on the terrain (turrets,
 * walkers, crystals, capsules) move left by the scroll each frame.
 */

import { Input } from './input'
import { BOSS_AT, COL, WARNING_AT, buildEvents, buildTerrain, type LevelEvent } from './level'
import { sound } from './sound'
import {
  MAX_CLONES,
  MAX_SPEED,
  PH,
  POWERS,
  SHIELD_HITS,
  W,
  type Banner,
  type Capsule,
  type EBullet,
  type Enemy,
  type EnemyKind,
  type GameEvent,
  type GameState,
  type Player,
  type PlayerId,
  type Shot,
  type Ring,
  type Spark,
} from './types'

export type Boss = {
  x: number
  y: number
  /** Frames alive. */
  t: number
  /** Frames spent fighting (drives the attack rhythm). */
  life: number
  mode: 'enter' | 'fight' | 'leave' | 'dying'
  /** How far the mouth is open, 0..1. */
  open: number
  teeth: number[]
  toothMax: number
  core: number
  coreMax: number
  flash: number
  toothFlash: number[]
  dyingT: number
  pingCd: number
}

/** Teeth hang in the mouth at these x offsets from the whale's centre (3 px wide each). */
export const TEETH_X = [-45, -40, -35]
export const CORE = { x: -28, y: 9, r: 4 }

const ENEMY: Record<EnemyKind, { w: number; h: number; hp: number; score: number }> = {
  fan: { w: 9, h: 9, hp: 1, score: 100 },
  kastare: { w: 11, h: 7, hp: 1, score: 100 },
  walker: { w: 10, h: 8, hp: 1, score: 200 },
  turret: { w: 11, h: 5, hp: 2, score: 300 },
  hatch: { w: 15, h: 6, hp: 8, score: 500 },
  drone: { w: 6, h: 6, hp: 1, score: 100 },
  crystal: { w: 13, h: 13, hp: 3, score: 50 },
  shard: { w: 8, h: 3, hp: 1, score: 50 },
  chunk: { w: 6, h: 6, hp: 1, score: 50 },
}

const EXTRA_LIFE_EVERY = 20000
const RECORD_KEY = 'tvilling:rekord'

function newPlayer(id: PlayerId): Player {
  return {
    id,
    joined: false,
    alive: false,
    out: false,
    x: 0,
    y: 0,
    bank: 0,
    deathTimer: 0,
    invuln: 0,
    speed: 0,
    bomb: false,
    snett: false,
    laser: false,
    clones: 0,
    shield: 0,
    cursor: -1,
    score: 0,
    kills: 0,
    fireCd: 0,
    bombCd: 0,
    trail: [],
  }
}

export class Game {
  input = new Input()
  state: GameState = 'title'
  paused = false
  frame = 0
  /** Frames spent in the current state. */
  stateT = 0
  players: Player[] = [newPlayer(0), newPlayer(1)]
  enemies: Enemy[] = []
  shots: Shot[] = []
  bullets: EBullet[] = []
  capsules: Capsule[] = []
  sparks: Spark[] = []
  rings: Ring[] = []
  banner: Banner | null = null
  toast: Banner | null = null
  boss: Boss | null = null
  bossDone = false
  bossKilled = false
  warned = false
  scroll = 0
  scrollSpeed = 0.5
  /** Change in scroll this frame. */
  ds = 0
  /** Laps through the stage; each lap is harder. */
  loop = 0
  /** Shared pool of extra ships. */
  lives = 0
  nextLife = EXTRA_LIFE_EVERY
  record = 0
  newRecord = false
  shake = 0
  terrain = buildTerrain()
  events: LevelEvent[] = buildEvents()
  evIdx = 0
  private nextId = 1
  private waves = new Map<number, { total: number; killed: number; failed: boolean }>()
  private waveId = 0
  stars: { x: number; y: number; s: number; c: number }[] = []
  onEvent?: (e: GameEvent) => void

  constructor() {
    this.record = Number(localStorage.getItem(RECORD_KEY) ?? 0) || 0
    for (let i = 0; i < 70; i++) this.stars.push({ x: Math.random() * W, y: Math.random() * PH, s: [0.15, 0.35, 0.8][i % 3], c: i % 3 })
  }

  dispose() {
    this.input.dispose()
  }

  get twoPlayers() {
    return this.players[0].joined && this.players[1].joined
  }

  get teamScore() {
    return this.players[0].score + this.players[1].score
  }

  // ------------------------------------------------------------ terrain

  private col(sx: number) {
    return Math.max(0, Math.min(this.terrain.ceil.length - 1, Math.floor((this.scroll + sx) / COL)))
  }
  ceilAt(sx: number) {
    return this.terrain.ceil[this.col(sx)]
  }
  floorAt(sx: number) {
    return this.terrain.floor[this.col(sx)]
  }
  solid(sx: number, y: number) {
    const c = this.col(sx)
    return y < this.terrain.ceil[c] || y >= this.terrain.floor[c]
  }

  // ------------------------------------------------------------ main step

  update() {
    const inp = this.input
    inp.poll()
    if (inp.any) sound.unlock()
    if (inp.mute) sound.toggleMute()
    this.frame++
    this.stateT++

    if (this.state === 'title') this.updateTitle()
    else if (this.state === 'play') {
      if (inp.pause) {
        this.paused = !this.paused
        if (!this.paused) sound.unlock()
      }
      if (!this.paused) this.updatePlay()
    } else if (this.state === 'clear') {
      this.updateWorld(false)
      if (this.stateT > 360 || (this.stateT > 120 && this.anyFirePressed())) this.nextLoop()
    } else if (this.state === 'over') {
      this.updateWorld(false)
      if (this.stateT > 90 && (this.anyFirePressed() || inp.start)) this.toTitle()
    }
  }

  /** Pauses from outside, e.g. when the tab is hidden. */
  pause() {
    if (this.state === 'play') this.paused = true
  }

  private anyFirePressed() {
    return this.input.pressed[0].fire || this.input.pressed[1].fire || this.input.freePadFire.length > 0
  }

  // ------------------------------------------------------------ title

  private toTitle() {
    this.state = 'title'
    this.stateT = 0
    this.players = [newPlayer(0), newPlayer(1)]
    this.input.padOf = [null, null]
    this.clearField()
    this.scroll = 0
    sound.music('title')
  }

  private updateTitle() {
    sound.music('title')
    const inp = this.input
    let joinedNow = -1
    for (const pad of inp.freePadFire) {
      const p = this.players.find((x) => !x.joined)
      if (!p) break
      inp.claimPad(pad, p.id)
      p.joined = true
      joinedNow = p.id
      sound.play('join')
    }
    for (const p of this.players) {
      if (inp.pressed[p.id].fire && p.id !== joinedNow) {
        if (!p.joined) {
          p.joined = true
          sound.play('join')
        } else {
          this.startGame()
          return
        }
      }
    }
    if (inp.start) {
      if (!this.players.some((p) => p.joined)) this.players[0].joined = true
      this.startGame()
    }
    for (const s of this.stars) {
      s.x -= s.s * 2
      if (s.x < 0) s.x += W
    }
  }

  // ------------------------------------------------------------ game flow

  private clearField() {
    this.enemies = []
    this.shots = []
    this.bullets = []
    this.capsules = []
    this.sparks = []
    this.rings = []
    this.boss = null
    this.banner = null
    this.toast = null
  }

  private resetLevel() {
    this.clearField()
    this.scroll = 0
    this.evIdx = 0
    this.bossDone = false
    this.bossKilled = false
    this.warned = false
    this.waves.clear()
  }

  private startGame() {
    this.resetLevel()
    this.loop = 0
    this.paused = false
    this.nextLife = EXTRA_LIFE_EVERY
    this.newRecord = false
    const joined = this.players.filter((p) => p.joined)
    this.lives = 2 * joined.length
    for (const p of this.players) {
      const keep = p.joined
      Object.assign(p, newPlayer(p.id), { joined: keep })
      if (keep) this.spawnPlayer(p, false)
    }
    this.state = 'play'
    this.stateT = 0
    this.banner = { text: 'BANA 1', sub: 'NORRSKEN', t: 0, len: 180 }
    sound.music('stage')
    this.onEvent?.('start')
    if (joined.length === 2) this.onEvent?.('start2p')
  }

  private nextLoop() {
    this.loop++
    this.resetLevel()
    for (const p of this.players) {
      if (!p.joined) continue
      if (p.out || !p.alive) {
        p.out = false
        this.resetPowers(p)
      }
      this.spawnPlayer(p, false)
    }
    this.state = 'play'
    this.stateT = 0
    this.banner = { text: `VARV ${this.loop + 1}`, sub: 'NU BLIR DET SVÅRARE', t: 0, len: 180 }
    sound.music('stage')
  }

  private stageClear(defeated: boolean) {
    this.state = 'clear'
    this.stateT = 0
    this.bossKilled = defeated
    this.bullets = []
    sound.music(null)
    sound.play('clear')
    if (defeated) for (const p of this.players) if (p.joined && p.alive) p.score += 5000
  }

  private gameOver() {
    this.state = 'over'
    this.stateT = 0
    sound.music(null)
    sound.play('over')
    if (this.teamScore > this.record) {
      this.record = this.teamScore
      this.newRecord = true
      localStorage.setItem(RECORD_KEY, String(this.record))
    }
  }

  // ------------------------------------------------------------ playing

  private updatePlay() {
    const inp = this.input
    // Drop-in: the other player can join at any time during a stage
    for (const pad of inp.freePadFire) {
      const p = this.players.find((x) => !x.joined)
      if (!p) break
      inp.claimPad(pad, p.id)
      this.dropIn(p)
    }
    for (const p of this.players) if (!p.joined && inp.pressed[p.id].fire) this.dropIn(p)

    const before = this.scroll
    if (this.scroll < BOSS_AT) this.scroll = Math.min(BOSS_AT, this.scroll + this.scrollSpeed)
    this.ds = this.scroll - before

    while (this.evIdx < this.events.length && this.events[this.evIdx].at <= this.scroll + W + 16) this.spawnEvent(this.events[this.evIdx++])

    if (!this.warned && this.scroll >= WARNING_AT) {
      this.warned = true
      this.banner = { text: 'VARNING!', sub: 'FROSTVALEN NÄRMAR SIG', t: 0, len: 200 }
      sound.music(null)
      sound.play('warn')
    }
    if (this.scroll >= BOSS_AT && !this.boss && !this.bossDone) this.spawnBoss()

    for (const p of this.players) this.updatePlayer(p)
    this.updateWorld(true)
    this.collide()

    if (this.teamScore >= this.nextLife) {
      this.nextLife += EXTRA_LIFE_EVERY
      this.lives++
      this.toast = { text: 'EXTRA LIV!', t: 0, len: 120 }
      sound.play('life')
    }
    const joined = this.players.filter((p) => p.joined)
    if (joined.length && joined.every((p) => p.out)) this.gameOver()
  }

  /** Things that keep moving on the clear and game-over screens too. */
  private updateWorld(playing: boolean) {
    if (!playing) this.ds = 0
    for (const s of this.stars) {
      s.x -= s.s * (this.ds > 0 ? 1 : 0.5)
      if (s.x < 0) s.x += W
    }
    this.updateShots()
    this.updateEnemies(playing)
    if (this.boss) this.updateBoss(this.boss, playing)
    this.updateBullets()
    this.updateCapsules()
    for (const s of this.sparks) {
      s.x += s.vx - (s.color === 2 ? this.ds : 0)
      s.y += s.vy
      s.vx *= s.color === 2 ? 0.97 : 0.94
      s.vy *= s.color === 2 ? 0.97 : 0.94
      if (s.color === 2) s.vy -= 0.01 // smoke rises
      s.life--
    }
    this.sparks = this.sparks.filter((s) => s.life > 0)
    for (const r of this.rings) r.t++
    this.rings = this.rings.filter((r) => r.t < r.max)
    if (this.banner && ++this.banner.t > this.banner.len) this.banner = null
    if (this.toast && ++this.toast.t > this.toast.len) this.toast = null
    if (this.shake > 0) this.shake--
  }

  // ------------------------------------------------------------ players

  private dropIn(p: Player) {
    p.joined = true
    p.out = false
    this.lives += 2
    this.spawnPlayer(p, true)
    this.toast = { text: `SPELARE ${p.id + 1} HOPPAR IN!`, t: 0, len: 120 }
    sound.play('join')
    this.onEvent?.('start2p')
  }

  private resetPowers(p: Player) {
    p.speed = 0
    p.bomb = false
    p.snett = false
    p.laser = false
    p.clones = 0
    p.shield = 0
    p.cursor = -1
  }

  /** The middle of the open space near the left edge, so a new ship doesn't start inside a wall. */
  private safeY(prefer: number) {
    let top = 0
    let bottom = PH
    for (let x = 0; x <= 64; x += COL) {
      top = Math.max(top, this.ceilAt(x))
      bottom = Math.min(bottom, this.floorAt(x))
    }
    return Math.max(top + 12, Math.min(bottom - 12, prefer))
  }

  private spawnPlayer(p: Player, invuln: boolean) {
    const other = this.players[1 - p.id]
    const prefer = other.alive && other.joined ? (other.y < PH / 2 ? PH * 0.68 : PH * 0.32) : p.id === 0 ? PH * 0.4 : PH * 0.6
    p.alive = true
    p.x = 30
    p.y = this.safeY(prefer)
    p.invuln = invuln ? 150 : 60
    p.deathTimer = 0
    p.trail = []
    p.fireCd = 0
  }

  private killPlayer(p: Player) {
    if (!p.alive) return
    p.alive = false
    p.deathTimer = 120
    this.explode(p.x, p.y, 2)
    this.shake = 12
    sound.play('die')
    this.resetPowers(p)
  }

  private updatePlayer(p: Player) {
    if (!p.joined || p.out) return
    if (!p.alive) {
      if (--p.deathTimer <= 0) {
        if (this.lives > 0) {
          this.lives--
          this.spawnPlayer(p, true)
        } else {
          p.out = true
        }
      }
      return
    }
    const b = this.input.held[p.id]
    const hit = this.input.pressed[p.id]
    const v = 1.25 + 0.45 * p.speed
    let dx = (b.right ? 1 : 0) - (b.left ? 1 : 0)
    let dy = (b.down ? 1 : 0) - (b.up ? 1 : 0)
    if (dx && dy) {
      dx *= 0.75
      dy *= 0.75
    }
    const ox = p.x
    const oy = p.y
    p.x = Math.max(14, Math.min(W - 14, p.x + dx * v))
    p.y = Math.max(7, Math.min(PH - 7, p.y + dy * v))
    p.bank = Math.sign(dy)
    if (p.x !== ox || p.y !== oy || p.trail.length === 0) {
      p.trail.unshift({ x: p.x, y: p.y })
      if (p.trail.length > 40) p.trail.pop()
    }
    if (p.invuln > 0) p.invuln--
    if (p.fireCd > 0) p.fireCd--
    if (p.bombCd > 0) p.bombCd--

    if (b.fire && p.fireCd <= 0) this.fire(p)
    if (b.fire && p.bomb && p.bombCd <= 0) this.dropBombs(p)
    if (hit.power) this.activate(p)

    // The terrain is deadly even right after respawn
    const pts: [number, number][] = [
      [p.x + 10, p.y],
      [p.x - 7, p.y - 3],
      [p.x - 7, p.y + 3],
      [p.x + 2, p.y - 2],
      [p.x + 2, p.y + 2],
    ]
    if (pts.some(([x, y]) => this.solid(x, y))) this.killPlayer(p)
  }

  /** Where each clone floats: further back along the ship's recent path. */
  clonePositions(p: Player) {
    const out: { x: number; y: number }[] = []
    for (let i = 0; i < p.clones; i++) {
      const at = Math.min(p.trail.length - 1, (i + 1) * 12)
      out.push(at >= 0 ? p.trail[at] : { x: p.x, y: p.y })
    }
    return out
  }

  private sources(p: Player) {
    return [{ x: p.x, y: p.y, src: 0 }, ...this.clonePositions(p).map((c, i) => ({ ...c, src: i + 1 }))]
  }

  private addShot(s: Partial<Shot> & Pick<Shot, 'kind' | 'owner' | 'src' | 'x' | 'y'>) {
    this.shots.push({ vx: 0, vy: 0, w: 2, h: 2, rolling: false, hit: [], dead: false, ...s })
  }

  private fire(p: Player) {
    let fired = false
    for (const s of this.sources(p)) {
      const mine = this.shots.filter((x) => x.owner === p.id && x.src === s.src && !x.dead)
      if (p.laser) {
        if (!mine.some((x) => x.kind === 'laser' && x.x - x.w < s.x + 40)) {
          this.addShot({ kind: 'laser', owner: p.id, src: s.src, x: s.x + (s.src ? 6 : 14), y: s.y, vx: 7, w: 6, h: 2 })
          fired = true
        }
      } else if (mine.filter((x) => x.kind === 'shot').length < 2) {
        this.addShot({ kind: 'shot', owner: p.id, src: s.src, x: s.x + (s.src ? 6 : 14), y: s.y, vx: 6, w: 6, h: 2 })
        fired = true
      }
      if (p.snett && mine.filter((x) => x.kind === 'snett').length < 1) {
        this.addShot({ kind: 'snett', owner: p.id, src: s.src, x: s.x + 4, y: s.y - 3, vx: 4.3, vy: -4.3, w: 3, h: 3 })
        fired = true
      }
    }
    if (fired) {
      p.fireCd = p.laser ? 10 : 6
      sound.play(p.laser ? 'laser' : 'shot')
    }
  }

  private dropBombs(p: Player) {
    let dropped = false
    for (const s of this.sources(p)) {
      if (this.shots.some((x) => x.owner === p.id && x.src === s.src && x.kind === 'bomb' && !x.dead)) continue
      this.addShot({ kind: 'bomb', owner: p.id, src: s.src, x: s.x, y: s.y + 4, vx: 1.1, vy: 1.2, w: 4, h: 4 })
      dropped = true
    }
    if (dropped) {
      p.bombCd = 28
      sound.play('bomb')
    }
  }

  /** Whether the meter cell can be taken right now (a maxed-out cell shows empty). */
  canTake(p: Player, cell: number) {
    switch (POWERS[cell]) {
      case 'FART':
        return p.speed < MAX_SPEED
      case 'BOMB':
        return !p.bomb
      case 'SNETT':
        return !p.snett
      case 'LASER':
        return !p.laser
      case 'KLON':
        return p.clones < MAX_CLONES
      case 'SKÖLD':
        return p.shield === 0
    }
  }

  private activate(p: Player) {
    if (p.cursor < 0) return
    if (!this.canTake(p, p.cursor)) {
      sound.play('deny')
      return
    }
    switch (POWERS[p.cursor]) {
      case 'FART':
        p.speed++
        break
      case 'BOMB':
        p.bomb = true
        break
      case 'SNETT':
        p.snett = true
        p.laser = false
        break
      case 'LASER':
        p.laser = true
        p.snett = false
        break
      case 'KLON':
        p.clones++
        break
      case 'SKÖLD':
        p.shield = SHIELD_HITS
        break
    }
    p.cursor = -1
    sound.play('power')
  }

  // ------------------------------------------------------------ shots

  private updateShots() {
    for (const s of this.shots) {
      if (s.dead) continue
      if (s.kind === 'bomb') {
        this.updateBomb(s)
        continue
      }
      s.x += s.vx
      s.y += s.vy
      if (s.kind === 'laser') s.w = Math.min(44, s.w + 7)
      if (s.x - s.w > W + 4 || s.y < -6 || s.y > PH + 6) s.dead = true
      else if (this.solid(s.x, s.y)) {
        s.dead = true
        this.spark(s.x, s.y)
      }
    }
    this.shots = this.shots.filter((s) => !s.dead)
  }

  private updateBomb(s: Shot) {
    if (!s.rolling) {
      s.vy = Math.min(3, s.vy + 0.12)
      s.x += s.vx
      s.y += s.vy
      if (this.solid(s.x, s.y + 2)) {
        const fy = this.floorAt(s.x)
        if (fy < PH && s.y + 2 >= fy) {
          s.rolling = true
          s.y = fy - 2
        } else {
          s.dead = true
          this.spark(s.x, s.y)
        }
      }
    } else {
      s.x += 2.2
      const fy = this.floorAt(s.x + 2)
      if (fy < s.y - 6) {
        s.dead = true
        this.spark(s.x, s.y)
      } else if (fy > s.y + 4) {
        s.rolling = false
        s.vy = 0
      } else s.y = fy - 2
    }
    if (s.x > W + 4 || s.y > PH + 4) s.dead = true
  }

  // ------------------------------------------------------------ enemies

  private difficulty() {
    return { hp: this.twoPlayers ? 1.5 : 1, rate: 1 + 0.3 * this.loop + (this.twoPlayers ? 0.15 : 0), speed: 1.5 + 0.3 * this.loop }
  }

  private addEnemy(kind: EnemyKind, x: number, y: number, extra: Partial<Enemy> = {}) {
    const d = ENEMY[kind]
    const hp = d.hp >= 2 ? Math.round(d.hp * this.difficulty().hp) + this.loop : d.hp
    const e: Enemy = {
      id: this.nextId++,
      kind,
      x,
      y,
      vx: 0,
      vy: 0,
      w: d.w,
      h: d.h,
      hp,
      score: d.score,
      carrier: false,
      side: 1,
      wave: -1,
      mode: 0,
      ty: y,
      t: 0,
      cd: 40 + Math.floor(Math.random() * 60),
      aim: -Math.PI / 2,
      flash: 0,
      dead: false,
      ...extra,
    }
    this.enemies.push(e)
    return e
  }

  private spawnEvent(ev: LevelEvent) {
    switch (ev.kind) {
      case 'fans': {
        const wave = ++this.waveId
        this.waves.set(wave, { total: 5, killed: 0, failed: false })
        for (let i = 0; i < 5; i++) this.addEnemy('fan', W + 8 + i * 16, ev.y, { wave, mode: ev.path === 1 ? 10 : 0, ty: ev.y })
        break
      }
      case 'kastare':
        this.addEnemy('kastare', W + 8, ev.y, { carrier: !!ev.carrier })
        break
      case 'shards':
        for (let i = 0; i < 6; i++) this.addEnemy('shard', W + 8 + i * 12, ev.y, { vx: -2.4, vy: ev.vy })
        break
      case 'crystal': {
        const x = ev.at - this.scroll
        if (this.solid(x, ev.y)) break
        this.addEnemy('crystal', x, ev.y, { carrier: !!ev.carrier, mode: ev.bob ? 1 : 0, ty: ev.y })
        break
      }
      case 'ground': {
        const x = ev.at - this.scroll
        const side = ev.side
        const surface = side === 1 ? this.floorAt(x) : this.ceilAt(x)
        if (side === 1 ? surface > PH - 8 : surface < 10) break // nothing to stand on here
        const h = ENEMY[ev.enemy].h
        this.addEnemy(ev.enemy, x, surface - (side * h) / 2, { side, carrier: !!ev.carrier })
        break
      }
      case 'banner':
        if (!this.banner) this.banner = { text: ev.text, t: 0, len: 150 }
        break
    }
  }

  nearest(x: number, y: number): Player | null {
    let best: Player | null = null
    let bd = Infinity
    for (const p of this.players) {
      if (!p.joined || !p.alive) continue
      const d = (p.x - x) ** 2 + (p.y - y) ** 2
      if (d < bd) {
        bd = d
        best = p
      }
    }
    return best
  }

  private fireAt(x: number, y: number, spread = 0) {
    const t = this.nearest(x, y)
    if (!t || this.bullets.length > 40) return
    const dx = t.x - x
    const dy = t.y - y
    if (dx * dx + dy * dy < 36 * 36) return // too close to dodge; be fair
    const a = Math.atan2(dy, dx) + spread
    const v = this.difficulty().speed
    this.bullets.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, dead: false })
  }

  private updateEnemies(playing: boolean) {
    const ds = this.ds
    const diff = this.difficulty()
    for (const e of this.enemies) {
      if (e.dead) continue
      e.t++
      if (e.flash > 0) e.flash--
      const onScreen = e.x > 6 && e.x < W - 6
      switch (e.kind) {
        case 'fan':
          if (e.mode === 0) {
            e.x -= 1.4
            e.y = e.ty + Math.sin(e.x * 0.05) * 24
          } else if (e.mode === 10) {
            e.x -= 2.2
            if (e.x < 150) {
              e.mode = 11
              const t = this.nearest(e.x, e.y)
              e.ty = Math.max(16, Math.min(PH - 16, t ? t.y : e.y))
            }
          } else if (e.mode === 11) {
            e.x -= 0.4
            const d = e.ty - e.y
            e.y += Math.max(-2, Math.min(2, d))
            if (Math.abs(d) < 2) e.mode = 12
          } else {
            e.x += 2.6
          }
          break
        case 'kastare':
          if (e.t < 40) e.x -= 1.1
          else if (e.t === 40) {
            const t = this.nearest(e.x, e.y)
            const a = t ? Math.atan2(t.y - e.y, t.x - e.x) : Math.PI
            const v = 2.3 + 0.3 * this.loop
            e.vx = Math.cos(a) * v
            e.vy = Math.sin(a) * v
          } else {
            e.x += e.vx
            e.y += e.vy
          }
          break
        case 'walker': {
          e.x -= ds + 0.45
          const surface = e.side === 1 ? this.floorAt(e.x) - e.h / 2 : this.ceilAt(e.x) + e.h / 2
          if (e.mode === 0) {
            e.y = surface
            if (e.t % 100 === 60 && Math.random() < 0.6) {
              e.mode = 1
              e.vy = -2.3 * e.side
            }
          } else {
            e.y += e.vy
            e.vy += 0.1 * e.side
            if (e.side === 1 ? e.y >= surface : e.y <= surface) {
              e.y = surface
              e.mode = 0
            }
          }
          if (playing && onScreen && --e.cd <= 0) {
            e.cd = Math.round(130 / diff.rate)
            this.fireAt(e.x, e.y)
          }
          break
        }
        case 'turret': {
          e.x -= ds
          const t = this.nearest(e.x, e.y)
          if (t) {
            let a = Math.atan2(t.y - e.y, t.x - e.x)
            // Barrels only point away from the surface they stand on
            if (e.side === 1) a = Math.max(-Math.PI + 0.2, Math.min(-0.2, a > Math.PI / 2 ? a - 2 * Math.PI : a))
            else a = Math.max(0.2, Math.min(Math.PI - 0.2, a < -Math.PI / 2 ? a + 2 * Math.PI : a))
            e.aim = a
          }
          if (playing && onScreen && --e.cd <= 0) {
            e.cd = Math.round(110 / diff.rate)
            if (t && (e.side === 1 ? t.y < e.y : t.y > e.y)) this.fireAt(e.x + Math.cos(e.aim) * 6, e.y + Math.sin(e.aim) * 6)
          }
          break
        }
        case 'hatch':
          e.x -= ds
          if (playing && onScreen && e.mode < 6 && --e.cd <= 0) {
            e.cd = 48
            e.mode++
            this.addEnemy('drone', e.x, e.y - e.side * 4, { side: e.side, carrier: e.mode === 3 })
          }
          break
        case 'drone':
          e.x -= ds
          if (e.mode === 0) {
            e.y -= 1.3 * e.side
            if (e.t > 24) e.mode = 1
          } else {
            const t = this.nearest(e.x, e.y)
            e.x -= 1.5
            if (t) e.y += Math.max(-1.1, Math.min(1.1, (t.y - e.y) * 0.05))
          }
          break
        case 'crystal':
          e.x -= ds
          if (e.mode === 1) e.y = e.ty + Math.sin(e.t * 0.04 + e.id) * 6
          break
        case 'shard':
          e.x += e.vx
          e.y += e.vy
          break
        case 'chunk':
          e.x += e.vx
          e.y += e.vy
          e.vy += 0.06
          break
      }
      if (e.x < -24 || e.x > W + 96 || e.y < -40 || e.y > PH + 30) {
        e.dead = true
        if (e.wave >= 0) {
          const w = this.waves.get(e.wave)
          if (w) w.failed = true
        }
      }
    }
    this.enemies = this.enemies.filter((e) => !e.dead)
  }

  private damage(e: Enemy, n: number, owner: PlayerId) {
    e.hp -= n
    e.flash = 4
    if (e.hp > 0) return
    e.dead = true
    const p = this.players[owner]
    p.score += e.score
    p.kills++
    this.explode(e.x, e.y, e.kind === 'hatch' ? 1.5 : 1)
    if (e.carrier) this.dropCapsule(e.x, e.y)
    if (e.wave >= 0) {
      const w = this.waves.get(e.wave)
      if (w && ++w.killed === w.total && !w.failed) this.dropCapsule(e.x, e.y)
    }
    // From the second lap on, enemies fire a parting shot
    if (this.loop > 0 && Math.random() < 0.35) this.fireAt(e.x, e.y)
  }

  // ------------------------------------------------------------ boss

  private spawnBoss() {
    const k = this.twoPlayers ? 1.6 : 1
    const tooth = Math.round((5 + this.loop * 2) * k)
    const core = Math.round((16 + this.loop * 6) * k)
    this.boss = {
      x: W + 70,
      y: 96,
      t: 0,
      life: 0,
      mode: 'enter',
      open: 0,
      teeth: [tooth, tooth, tooth],
      toothMax: tooth,
      core,
      coreMax: core,
      flash: 0,
      toothFlash: [0, 0, 0],
      dyingT: 0,
      pingCd: 0,
    }
    sound.music('boss')
  }

  private updateBoss(b: Boss, playing: boolean) {
    b.t++
    if (b.flash > 0) b.flash--
    if (b.pingCd > 0) b.pingCd--
    b.toothFlash = b.toothFlash.map((f) => Math.max(0, f - 1))
    if (b.mode === 'enter') {
      b.x -= 0.7
      if (b.x <= 176) b.mode = 'fight'
      return
    }
    if (b.mode === 'dying') {
      b.dyingT++
      b.open = Math.max(0, b.open - 0.03)
      b.y += 0.25
      if (b.dyingT % 6 === 0) {
        this.explode(b.x - 40 + Math.random() * 90, b.y - 20 + Math.random() * 40, 1)
        this.shake = 6
      }
      if (b.dyingT === 110) {
        this.explode(b.x, b.y, 4)
        sound.play('big')
        this.shake = 20
      }
      if (b.dyingT > 130) {
        this.boss = null
        this.bossDone = true
        this.stageClear(true)
      }
      return
    }
    if (b.mode === 'leave') {
      b.x += 1.2
      b.open = Math.max(0, b.open - 0.05)
      if (b.x > W + 90) {
        this.boss = null
        this.bossDone = true
        this.stageClear(false)
      }
      return
    }
    if (!playing) return
    b.life++
    b.y = 96 + Math.sin(b.life * 0.018) * 48
    b.x = 176 + Math.sin(b.life * 0.009) * 16
    const angry = b.core < b.coreMax / 2
    const period = angry ? 170 : 240
    const ph = b.life % period
    const wantOpen = ph > period * 0.34 && ph < period * 0.88
    b.open = Math.max(0, Math.min(1, b.open + (wantOpen ? 0.06 : -0.06)))
    if (ph === Math.floor(period * 0.55) || ph === Math.floor(period * 0.74) || (angry && ph === Math.floor(period * 0.64))) {
      for (const s of [-0.5, -0.25, 0, 0.25, 0.5]) this.fireAt(b.x - 46, b.y + 10, s)
    }
    if (ph === Math.floor(period * 0.15)) {
      const n = angry ? 6 : 4
      for (let i = 0; i < n; i++)
        this.addEnemy('chunk', b.x + 4, b.y - 24, { vx: -0.5 - i * 0.42, vy: -2.4 - Math.random() * 0.8, carrier: i === 0 && b.life % (period * 3) < period })
    }
    if (b.life % 400 === 300) {
      this.addEnemy('drone', b.x + 46, b.y - 8, { mode: 1 })
      this.addEnemy('drone', b.x + 46, b.y + 8, { mode: 1 })
    }
    if (b.life > 90 * 60) b.mode = 'leave' // swims away if it isn't beaten in 90 seconds
  }

  /** Jaw offset in pixels for how far the mouth is open. */
  jawDrop(b: Boss) {
    return Math.round(b.open * 9)
  }

  /** A player's shot meets the boss. Returns true if the shot is used up. */
  private shotHitsBoss(b: Boss, s: Shot): boolean {
    if (b.mode === 'enter') return false
    const front = s.kind === 'laser' ? s.x : s.x + s.w / 2
    const back = front - Math.abs(s.vx) - 2
    const lx = front - b.x
    const ly = s.y - b.y
    const drop = this.jawDrop(b)
    const fighting = b.mode === 'fight'
    // Inside the open mouth: teeth first, then the core behind them
    if (b.open > 0.5 && ly >= 4 && ly <= 13 + drop && front - b.x >= -50) {
      for (let i = 0; i < 3; i++) {
        const tx = b.x + TEETH_X[i]
        if (b.teeth[i] > 0 && front >= tx && back <= tx + 3 && ly <= 14) {
          if (fighting) this.hitTooth(b, i, s.kind === 'laser' ? 2 : 1, s.owner)
          return true
        }
      }
      const cx = b.x + CORE.x
      if (front >= cx - CORE.r && back <= cx + CORE.r && Math.abs(ly - CORE.y) <= CORE.r + 2) {
        if (b.teeth.every((t) => t <= 0)) {
          if (fighting) this.hitCore(b, s.kind === 'laser' ? 2 : 1, s.owner)
        } else this.ping(b)
        return true
      }
      if (lx < CORE.x - CORE.r) return false // still flying through the mouth
    }
    if (this.inBossBody(b, front, s.y, 0)) {
      this.ping(b)
      return true
    }
    return false
  }

  private ping(b: Boss) {
    if (b.pingCd > 0) return
    b.pingCd = 6
    sound.play('ping')
  }

  /** Whether a point is inside the whale's body, tail or lower jaw. `pad` shrinks the shape. */
  inBossBody(b: Boss, x: number, y: number, pad: number) {
    const lx = x - b.x
    const ly = y - b.y
    const drop = this.jawDrop(b)
    const rx = 48 - pad
    const ry = 24 - pad
    const inMouth = lx < -20 && ly > 3 && ly < 17
    if (!inMouth && (lx / rx) ** 2 + (ly / ry) ** 2 < 1) return true
    if (lx > 40 && lx < 70 && Math.abs(ly) < 6 - pad / 2) return true
    if (lx >= -48 + pad && lx <= -20 && ly >= 4 + drop + pad && ly <= 16 + drop - pad) return true
    return false
  }

  private hitTooth(b: Boss, i: number, n: number, owner: PlayerId) {
    b.teeth[i] -= n
    b.toothFlash[i] = 4
    if (b.teeth[i] <= 0) {
      this.explode(b.x + TEETH_X[i] + 1, b.y + 9, 1)
      this.players[owner].score += 1000
    }
  }

  private hitCore(b: Boss, n: number, owner: PlayerId) {
    b.core -= n
    b.flash = 4
    if (b.core > 0) return
    b.mode = 'dying'
    b.dyingT = 0
    this.players[owner].score += 10000
    this.bullets = []
    for (const e of this.enemies) if (e.kind === 'chunk' || e.kind === 'drone') this.damage(e, 99, owner)
    sound.play('big')
    this.onEvent?.('boss')
  }

  // ------------------------------------------------------------ bullets and capsules

  private updateBullets() {
    for (const b of this.bullets) {
      b.x += b.vx
      b.y += b.vy
      if (b.x < -4 || b.x > W + 4 || b.y < -4 || b.y > PH + 4 || this.solid(b.x, b.y)) b.dead = true
    }
    this.bullets = this.bullets.filter((b) => !b.dead)
  }

  private dropCapsule(x: number, y: number) {
    this.capsules.push({ x, y, t: 0, dead: false })
  }

  private updateCapsules() {
    for (const c of this.capsules) {
      c.t++
      c.x -= this.ds + 0.25
      if (c.x < -8) c.dead = true
    }
    this.capsules = this.capsules.filter((c) => !c.dead)
  }

  // ------------------------------------------------------------ collisions

  private collide() {
    // Player shots against enemies and the boss
    for (const s of this.shots) {
      if (s.dead) continue
      const sx0 = s.kind === 'laser' ? s.x - s.w : s.x - s.w / 2
      const sx1 = s.kind === 'laser' ? s.x : s.x + s.w / 2
      for (const e of this.enemies) {
        if (e.dead) continue
        if (sx1 < e.x - e.w / 2 || sx0 > e.x + e.w / 2 || s.y + s.h / 2 < e.y - e.h / 2 || s.y - s.h / 2 > e.y + e.h / 2) continue
        if (s.kind === 'laser') {
          if (s.hit.includes(e.id)) continue
          s.hit.push(e.id)
          this.damage(e, 1, s.owner)
          if (!e.dead) {
            s.dead = true // tough enemies stop the beam
            break
          }
        } else {
          this.damage(e, s.kind === 'bomb' ? 2 : 1, s.owner)
          s.dead = true
          break
        }
      }
      if (!s.dead && this.boss && this.shotHitsBoss(this.boss, s)) s.dead = true
    }
    this.enemies = this.enemies.filter((e) => !e.dead)

    // Things that hurt players
    for (const p of this.players) {
      if (!p.joined || !p.alive) continue
      const safe = p.invuln > 0
      for (const b of this.bullets) {
        if (b.dead || Math.abs(b.x - p.x) > 5 || Math.abs(b.y - p.y) > 4) continue
        if (safe) continue
        b.dead = true
        if (!this.absorb(p)) this.killPlayer(p)
      }
      if (!p.alive) continue
      for (const e of this.enemies) {
        if (e.dead || safe) continue
        if (Math.abs(e.x - p.x) > e.w / 2 + 4 || Math.abs(e.y - p.y) > e.h / 2 + 2) continue
        if (this.absorb(p, 2)) this.damage(e, e.hp <= 3 ? e.hp : 1, p.id)
        else this.killPlayer(p)
        break
      }
      if (p.alive && !safe && this.boss && this.boss.mode !== 'dying') {
        const b = this.boss
        const inMouth = (x: number, y: number) => x - b.x > -42 && x - b.x < -20 && y - b.y > 3 && y - b.y < 17
        if ([[p.x + 6, p.y], [p.x - 4, p.y - 3], [p.x - 4, p.y + 3]].some(([x, y]) => this.inBossBody(b, x, y, 2) || inMouth(x, y))) this.killPlayer(p)
      }
      if (!p.alive) continue
      for (const c of this.capsules) {
        if (c.dead || Math.abs(c.x - p.x) > 11 || Math.abs(c.y - p.y) > 8) continue
        c.dead = true
        p.cursor = (p.cursor + 1) % POWERS.length
        p.score += 500
        sound.play('capsule')
      }
    }
    this.bullets = this.bullets.filter((b) => !b.dead)
    this.capsules = this.capsules.filter((c) => !c.dead)
  }

  /** The shield takes a hit if the player has one. */
  private absorb(p: Player, n = 1) {
    if (p.shield <= 0) return false
    p.shield = Math.max(0, p.shield - n)
    sound.play('ping')
    return true
  }

  // ------------------------------------------------------------ effects

  private explode(x: number, y: number, size: number) {
    const n = Math.round(10 * size)
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2
      const v = (0.5 + Math.random() * 1.6) * Math.sqrt(size)
      const life = 14 + Math.floor(Math.random() * 14 * size)
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life, max: life, color: 0 })
    }
    for (let i = 0; i < Math.round(4 * size); i++) {
      const life = 30 + Math.floor(Math.random() * 30 * size)
      this.sparks.push({ x: x + (Math.random() - 0.5) * 6 * size, y: y + (Math.random() - 0.5) * 6 * size, vx: (Math.random() - 0.5) * 0.6, vy: (Math.random() - 0.5) * 0.6, life, max: life, color: 2 })
    }
    this.rings.push({ x, y, t: 0, max: Math.round(10 + 6 * size), r: 6 + 8 * size })
    sound.play(size >= 2 ? 'big' : 'boom')
  }

  private spark(x: number, y: number) {
    for (let i = 0; i < 3; i++) this.sparks.push({ x, y, vx: -Math.random() * 1.5, vy: (Math.random() - 0.5) * 1.5, life: 8, max: 8, color: 1 })
  }

  /** 0..1 progress through the stage, for the HUD. */
  get progress() {
    return Math.min(1, this.scroll / BOSS_AT)
  }

}
