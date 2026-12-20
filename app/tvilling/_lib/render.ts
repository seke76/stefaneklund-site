/*
 * Draws the game state onto the 256×240 canvas. Only whole pixels and a small palette,
 * so it looks like an old console game when the page scales it up.
 */

import { CORE, TEETH_X, type Game } from './game'
import { BOSS_ORIGIN, PLAYER_COLORS, blit, drawText, type Sprites } from './gfx'
import { COL } from './level'
import { H, PH, POWERS, W, type Player } from './types'

const BG = '#070b1e'
const STAR_COLORS = ['#3a4a7a', '#7a8ab8', '#e8f0ff']
const SPARK_COLORS = ['#ffffff', '#fff080', '#ffb030', '#ff5020', '#a02010']
const LOGO = ['#fff6c0', '#ffe070', '#ffb030', '#f07018', '#c04010']

const hash = (n: number) => {
  let x = (n * 374761393) | 0
  x = (x ^ (x >>> 13)) * 1274126177
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

const pad7 = (n: number) => String(Math.min(9999999, n)).padStart(7, '0')

export function render(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites, touchOnly: boolean) {
  ctx.fillStyle = BG
  ctx.fillRect(0, 0, W, H)
  if (g.state === 'title') {
    drawTitle(ctx, g, spr, touchOnly)
    return
  }
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, W, PH)
  ctx.clip()
  if (g.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 4), Math.round((Math.random() - 0.5) * 4))
  drawStars(ctx, g)
  drawAurora(ctx, g)
  drawFarHills(ctx, g)
  drawTerrain(ctx, g)
  drawCapsules(ctx, g, spr)
  drawEnemies(ctx, g, spr)
  if (g.boss) drawBoss(ctx, g, spr)
  drawShots(ctx, g)
  for (const p of g.players) drawPlayer(ctx, g, spr, p)
  drawBullets(ctx, g)
  for (const s of g.sparks) {
    const k = 1 - s.life / s.max
    ctx.fillStyle = SPARK_COLORS[Math.min(4, Math.floor(k * 5) + s.color)]
    const size = s.life > s.max * 0.6 ? 2 : 1
    ctx.fillRect(Math.round(s.x), Math.round(s.y), size, size)
  }
  ctx.restore()

  if (g.banner) {
    const b = g.banner
    const show = b.text === 'VARNING!' ? Math.floor(b.t / 10) % 2 === 0 : true
    if (show) {
      drawText(ctx, b.text, W / 2, 80, b.text === 'VARNING!' ? ['#ff8080', '#ff4040', '#c01818'] : LOGO, 2, 'center', '#000')
      if (b.sub) drawText(ctx, b.sub, W / 2, 96, '#cfe6ff', 1, 'center', '#000')
    }
  }
  if (g.toast) drawText(ctx, g.toast.text, W / 2, 112 + Math.min(0, g.toast.t - 20) / 4, '#fff080', 1, 'center', '#000')

  drawHud(ctx, g)

  if (g.state === 'play' && g.paused) {
    box(ctx, 76, 84, 104, 36)
    drawText(ctx, 'PAUS', W / 2, 92, LOGO, 2, 'center')
    drawText(ctx, 'ESC ELLER P FORTSÄTTER', W / 2, 108, '#9fdcff', 1, 'center')
  }
  if (g.state === 'clear') drawClear(ctx, g)
  if (g.state === 'over') drawOver(ctx, g)
}

function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = '#0a0f24'
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = '#4a6ab0'
  ctx.fillRect(x, y, w, 1)
  ctx.fillRect(x, y + h - 1, w, 1)
  ctx.fillRect(x, y, 1, h)
  ctx.fillRect(x + w - 1, y, 1, h)
}

// ---------------------------------------------------------------- background

function drawStars(ctx: CanvasRenderingContext2D, g: Game) {
  for (const s of g.stars) {
    ctx.fillStyle = STAR_COLORS[s.c]
    ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1)
  }
}

/** Norrsken: green ribbons swaying in the sky over the ice sections. */
function drawAurora(ctx: CanvasRenderingContext2D, g: Game) {
  const mid = g.scroll + W / 2
  const fade = Math.min(1, Math.max(0, (mid - 800) / 300), Math.max(0, (4000 - mid) / 300))
  if (fade <= 0) return
  const cols = ['#0a3a2a', '#0f6a44', '#1fae6a', '#7affc0']
  const t = g.frame
  for (let x = 0; x < W; x += 2) {
    const wx = x + g.scroll * 0.15
    const y0 = 26 + Math.sin(wx * 0.021 + t * 0.012) * 12 + Math.sin(wx * 0.053 - t * 0.02) * 5
    const len = (14 + Math.sin(wx * 0.04 + t * 0.03) * 8) * fade
    for (let i = 0; i < len; i++) {
      if ((x / 2 + i) % 2 && i > len * 0.6) continue // dither the fading tail
      const k = i / len
      ctx.fillStyle = cols[k < 0.15 ? 3 : k < 0.45 ? 2 : k < 0.75 ? 1 : 0]
      ctx.fillRect(x, Math.round(y0 + i), 2, 1)
    }
  }
}

/** A far range of mountains moving slower than the terrain. */
function drawFarHills(ctx: CanvasRenderingContext2D, g: Game) {
  const mid = g.scroll + W / 2
  if (mid < 900 || mid > 4100) return
  const off = g.scroll * 0.3
  for (let x = 0; x < W; x += 2) {
    const wx = x + off
    const tri = (p: number, s: number) => Math.abs(((wx + s) % p) - p / 2)
    const h = 20 + tri(96, 0) * 0.6 + tri(41, 17) * 0.35
    ctx.fillStyle = '#101c42'
    ctx.fillRect(x, Math.round(PH - h), 2, Math.ceil(h))
    ctx.fillStyle = '#1a2c5c'
    ctx.fillRect(x, Math.round(PH - h), 2, 1)
  }
}

function drawTerrain(ctx: CanvasRenderingContext2D, g: Game) {
  const { ceil, floor } = g.terrain
  const first = Math.floor(g.scroll / COL)
  const offset = -Math.round(g.scroll - first * COL)
  for (let i = 0; i <= W / COL + 1; i++) {
    const c = first + i
    if (c < 0 || c >= ceil.length) continue
    const sx = offset + i * COL
    const fy = floor[c]
    const cy = ceil[c]
    if (fy < PH) {
      ctx.fillStyle = '#1d3a72'
      ctx.fillRect(sx, fy, COL, PH - fy)
      ctx.fillStyle = '#16305e'
      for (let k = 0; k < 3; k++) {
        const ty = fy + 8 + Math.floor(hash(c * 7 + k) * (PH - fy))
        if (ty < PH - 1) ctx.fillRect(sx + Math.floor(hash(c * 3 + k) * 6), ty, 2 + (k % 2), 1)
      }
      ctx.fillStyle = '#2c5aa0'
      ctx.fillRect(sx + Math.floor(hash(c) * 6), fy + 5 + Math.floor(hash(c + 99) * 6), 1, 2)
      // Snow on top and lit edges where the height steps
      ctx.fillStyle = '#9fdcff'
      ctx.fillRect(sx, fy + 2, COL, 1)
      if (floor[c - 1] > fy) ctx.fillRect(sx, fy, 1, floor[c - 1] - fy)
      if (floor[c + 1] > fy) ctx.fillRect(sx + COL - 1, fy, 1, floor[c + 1] - fy)
      ctx.fillStyle = '#f0fbff'
      ctx.fillRect(sx, fy, COL, 2)
    }
    if (cy > 0) {
      ctx.fillStyle = '#1d3a72'
      ctx.fillRect(sx, 0, COL, cy)
      ctx.fillStyle = '#16305e'
      for (let k = 0; k < 2; k++) {
        const ty = Math.floor(hash(c * 5 + k) * (cy - 4))
        if (ty > 0) ctx.fillRect(sx + Math.floor(hash(c * 11 + k) * 6), ty, 2, 1)
      }
      ctx.fillStyle = '#4a9ae0'
      ctx.fillRect(sx, cy - 1, COL, 1)
      if (ceil[c - 1] < cy) ctx.fillRect(sx, ceil[c - 1], 1, cy - ceil[c - 1])
      if (ceil[c + 1] < cy) ctx.fillRect(sx + COL - 1, ceil[c + 1], 1, cy - ceil[c + 1])
      // Icicles
      const len = Math.floor(hash(c * 13) * 7)
      if (len > 2) {
        const ix = sx + 1 + Math.floor(hash(c * 17) * 5)
        ctx.fillStyle = '#9fdcff'
        ctx.fillRect(ix, cy, 2, len - 1)
        ctx.fillStyle = '#f0fbff'
        ctx.fillRect(ix, cy + len - 1, 1, 1)
      }
    }
  }
}

// ---------------------------------------------------------------- things

function drawCapsules(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites) {
  for (const c of g.capsules) blit(ctx, spr.capsule[Math.floor(c.t / 8) % 2], c.x, c.y)
}

function drawEnemies(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites) {
  for (const e of g.enemies) {
    const red = e.carrier ? 1 : 0
    const white = e.flash > 0
    switch (e.kind) {
      case 'fan':
        blit(ctx, spr.fan[red][Math.floor(e.t / 5) % 4], e.x, e.y, white)
        break
      case 'kastare':
        if (e.vx > 0) {
          ctx.save()
          ctx.translate(Math.round(e.x), 0)
          ctx.scale(-1, 1)
          blit(ctx, spr.kastare[red], 0, e.y, white)
          ctx.restore()
        } else blit(ctx, spr.kastare[red], e.x, e.y, white)
        break
      case 'walker':
        blit(ctx, spr.walker[red][e.side === 1 ? 0 : 1][Math.floor(e.t / 8) % 2], e.x, e.y, white)
        break
      case 'turret': {
        // Barrel first, so the dome covers its root
        ctx.fillStyle = white ? '#fff' : '#a8b8e0'
        for (let i = 2; i <= 7; i++) ctx.fillRect(Math.round(e.x + Math.cos(e.aim) * i) - 1, Math.round(e.y + Math.sin(e.aim) * i) - 1, 2, 2)
        blit(ctx, (red ? spr.turretRed : spr.turret)[e.side === 1 ? 0 : 1], e.x, e.y, white)
        break
      }
      case 'hatch':
        blit(ctx, spr.hatch[e.side === 1 ? 0 : 1], e.x, e.y, white)
        break
      case 'drone':
        blit(ctx, spr.drone[red], e.x, e.y, white)
        break
      case 'crystal':
        blit(ctx, spr.crystal[red], e.x, e.y, white)
        if (e.carrier && (g.frame + e.id * 7) % 40 < 4) {
          ctx.fillStyle = '#ffffff'
          ctx.fillRect(Math.round(e.x) - 3, Math.round(e.y) - 3, 1, 1)
        }
        break
      case 'shard':
        blit(ctx, spr.shard[red], e.x, e.y, white)
        break
      case 'chunk':
        blit(ctx, spr.chunk[red], e.x, e.y, white)
        break
    }
  }
}

function drawBoss(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites) {
  const b = g.boss!
  const bx = Math.round(b.x)
  const by = Math.round(b.y)
  const drop = g.jawDrop(b)
  const dying = b.mode === 'dying'
  const blink = dying && Math.floor(b.dyingT / 3) % 2 === 0
  // Throat behind everything
  ctx.fillStyle = '#3a0818'
  ctx.fillRect(bx - 47, by + 4, 27, 12 + drop)
  ctx.fillStyle = '#6a1028'
  ctx.fillRect(bx - 47, by + 4, 27, 2)
  // Core: pulses, faster when it is hurt
  const coreAlive = b.core > 0
  if (coreAlive) {
    const hurt = 1 - b.core / b.coreMax
    const pulse = Math.floor(g.frame / (hurt > 0.5 ? 4 : 8)) % 2
    const cols = b.flash > 0 ? ['#ffffff', '#ffffff'] : pulse ? ['#ff60c0', '#ffd0f0'] : ['#c02080', '#ff80d0']
    const cx = bx + CORE.x
    const cy = by + CORE.y
    ctx.fillStyle = cols[0]
    ctx.fillRect(cx - 3, cy - 4, 7, 9)
    ctx.fillRect(cx - 4, cy - 3, 9, 7)
    ctx.fillStyle = cols[1]
    ctx.fillRect(cx - 1, cy - 2, 3, 4)
  }
  // Body
  ctx.drawImage(blink ? spr.boss.white : spr.boss.img, bx - BOSS_ORIGIN.x, by - BOSS_ORIGIN.y)
  // Ice teeth hanging from the upper jaw
  for (let i = 0; i < 3; i++) {
    if (b.teeth[i] <= 0) continue
    const tx = bx + TEETH_X[i]
    const k = b.teeth[i] / b.toothMax
    const len = 6 + Math.round(5 * k)
    ctx.fillStyle = b.toothFlash[i] > 0 ? '#ffffff' : '#9fdcff'
    ctx.fillRect(tx, by + 4, 3, len)
    ctx.fillStyle = '#f0fbff'
    ctx.fillRect(tx, by + 4, 1, len - 1)
    ctx.fillStyle = '#4a9ae0'
    ctx.fillRect(tx + 1, by + 4 + len, 1, 1)
  }
  // Lower jaw
  ctx.drawImage(blink ? spr.jaw.white : spr.jaw.img, bx - 49, by + 4 + drop)
}

function drawShots(ctx: CanvasRenderingContext2D, g: Game) {
  for (const s of g.shots) {
    const pc = PLAYER_COLORS[s.owner]
    const x = Math.round(s.x)
    const y = Math.round(s.y)
    switch (s.kind) {
      case 'shot':
        ctx.fillStyle = pc.glow
        ctx.fillRect(x - 3, y - 1, 6, 2)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x, y - 1, 3, 2)
        break
      case 'snett':
        ctx.fillStyle = pc.glow
        ctx.fillRect(x - 1, y - 1, 3, 3)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x, y - 1, 2, 1)
        break
      case 'laser':
        ctx.fillStyle = pc.a
        ctx.fillRect(x - s.w, y - 1, s.w, 3)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x - s.w + 2, y, s.w - 2, 1)
        break
      case 'bomb':
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x - 1, y - 2, 3, 4)
        ctx.fillStyle = pc.a
        ctx.fillRect(x - 2, y - 1, 1, 2)
        break
    }
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites, p: Player) {
  if (!p.joined || !p.alive) return
  const pc = PLAYER_COLORS[p.id]
  for (const c of g.clonePositions(p)) blit(ctx, spr.orbs[p.id][Math.floor(g.frame / 6) % 2], c.x, c.y)
  if (g.state === 'play' && p.invuln > 0 && Math.floor(p.invuln / 3) % 2 === 0) return
  // Engine flame
  const f = g.frame % 4
  ctx.fillStyle = f < 2 ? '#fff080' : '#ff9020'
  ctx.fillRect(Math.round(p.x) - 10 - (f % 2), Math.round(p.y), 2 + (f % 2), 1)
  ctx.fillStyle = '#ff5020'
  ctx.fillRect(Math.round(p.x) - 12 - (f % 2), Math.round(p.y), 1, 1)
  blit(ctx, spr.ships[p.id], p.x, p.y)
  if (p.shield > 0) {
    // A ring of pixels that shrinks as the shield wears down
    const r = 9 + p.shield * 0.6
    const n = 16
    ctx.fillStyle = g.frame % 6 < 3 ? pc.glow : '#ffffff'
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + g.frame * 0.05
      ctx.fillRect(Math.round(p.x + 1 + Math.cos(a) * r), Math.round(p.y + Math.sin(a) * r * 0.7), 1, 1)
    }
  }
}

function drawBullets(ctx: CanvasRenderingContext2D, g: Game) {
  const blink = g.frame % 8 < 4
  for (const b of g.bullets) {
    const x = Math.round(b.x)
    const y = Math.round(b.y)
    ctx.fillStyle = blink ? '#ff5a7a' : '#ffa040'
    ctx.fillRect(x - 1, y - 2, 3, 5)
    ctx.fillRect(x - 2, y - 1, 5, 3)
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(x - 1, y - 1, 2, 2)
  }
}

// ---------------------------------------------------------------- HUD

function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.fillStyle = '#0a0f24'
  ctx.fillRect(0, PH, W, H - PH)
  ctx.fillStyle = '#2a3a6a'
  ctx.fillRect(0, PH, W, 1)
  for (const p of g.players) drawMeter(ctx, g, p, p.id === 0 ? 2 : 129)
  const y = PH + 15
  for (const p of g.players) {
    const pc = PLAYER_COLORS[p.id]
    const x = p.id === 0 ? 4 : W - 4
    const align = p.id === 0 ? 'left' : 'right'
    drawText(ctx, `${p.id + 1}P ${pad7(p.score)}`, x, y, p.joined ? pc.text : '#3a4a6a', 1, align)
  }
  drawText(ctx, `LIV ${g.lives}`, W / 2, y, '#e8f0ff', 1, 'center')
  drawText(ctx, `REKORD ${pad7(Math.max(g.record, g.teamScore))}`, W / 2, y + 9, '#7a8ab8', 1, 'center')
  drawText(ctx, `VARV ${g.loop + 1}`, 4, y + 9, '#7a8ab8')
  // Progress through the stage
  const bx = W - 4 - 56
  ctx.fillStyle = '#1a2648'
  ctx.fillRect(bx, y + 11, 56, 2)
  ctx.fillStyle = '#9fdcff'
  ctx.fillRect(bx, y + 11, Math.round(56 * g.progress), 2)
  ctx.fillStyle = '#ff5a7a'
  ctx.fillRect(bx + 55, y + 10, 2, 4)
}

function drawMeter(ctx: CanvasRenderingContext2D, g: Game, p: Player, x0: number) {
  const y = PH + 3
  const pc = PLAYER_COLORS[p.id]
  if (!p.joined) {
    if (g.state === 'play' && Math.floor(g.frame / 30) % 2 === 0)
      drawText(ctx, p.id === 0 ? 'TRYCK F FÖR ATT HOPPA IN' : 'TRYCK - FÖR ATT HOPPA IN', x0 + 63, y + 3, '#7a8ab8', 1, 'center')
    return
  }
  if (p.out) {
    drawText(ctx, 'UTE - INGA LIV KVAR', x0 + 63, y + 3, '#7a4a5a', 1, 'center')
    return
  }
  for (let i = 0; i < POWERS.length; i++) {
    const cx = x0 + i * 21
    const on = p.cursor === i
    const can = g.canTake(p, i)
    ctx.fillStyle = on ? (can ? '#ff9020' : '#6a4020') : '#141c3a'
    ctx.fillRect(cx, y, 20, 9)
    ctx.fillStyle = on ? '#ffe0a0' : pc.b
    ctx.fillRect(cx, y, 20, 1)
    ctx.fillRect(cx, y + 8, 20, 1)
    const col = on ? '#1a0a00' : can ? pc.text : '#2a3a5a'
    drawText(ctx, POWERS[i], cx + 10, y + 2, col, 1, 'center')
  }
}

// ---------------------------------------------------------------- screens

function drawClear(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.stateT
  box(ctx, 40, 50, 176, 100)
  drawText(ctx, g.bossKilled ? 'BANAN KLAR!' : 'VALEN SIMMADE IVÄG', W / 2, 60, LOGO, 2, 'center')
  if (t > 40) {
    for (const p of g.players) {
      if (!p.joined) continue
      const y = 84 + p.id * 14
      const pc = PLAYER_COLORS[p.id]
      drawText(ctx, `SPELARE ${p.id + 1}`, 56, y, pc.text)
      drawText(ctx, `${p.kills} TRÄFFAR`, 128, y, '#cfe6ff', 1, 'center')
      drawText(ctx, pad7(p.score), 200, y, '#ffffff', 1, 'right')
    }
  }
  if (t > 90 && g.bossKilled) drawText(ctx, 'BONUS 5000 TILL VARJE SKEPP SOM KLARADE SIG', W / 2, 116, '#fff080', 1, 'center')
  if (t > 140 && Math.floor(t / 20) % 2 === 0) drawText(ctx, `VARV ${g.loop + 2} - TRYCK SKJUT`, W / 2, 134, '#9fdcff', 1, 'center')
}

function drawOver(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.stateT
  box(ctx, 40, 50, 176, 100)
  drawText(ctx, 'SPELET SLUT', W / 2, 60, ['#ff8080', '#ff4040', '#c01818'], 2, 'center')
  for (const p of g.players) {
    if (!p.joined) continue
    const y = 82 + p.id * 12
    drawText(ctx, `SPELARE ${p.id + 1}`, 56, y, PLAYER_COLORS[p.id].text)
    drawText(ctx, pad7(p.score), 200, y, '#ffffff', 1, 'right')
  }
  if (g.twoPlayers) drawText(ctx, `TILLSAMMANS ${pad7(g.teamScore)}`, W / 2, 108, '#fff080', 1, 'center')
  if (g.newRecord && Math.floor(t / 15) % 2 === 0) drawText(ctx, 'NYTT REKORD!', W / 2, 120, LOGO, 1, 'center')
  if (t > 90 && Math.floor(t / 20) % 2 === 0) drawText(ctx, 'TRYCK SKJUT', W / 2, 134, '#9fdcff', 1, 'center')
}

function drawTitle(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites, touchOnly: boolean) {
  drawStars(ctx, g)
  const t = g.frame
  drawText(ctx, 'TVILLING', W / 2, 22, LOGO, 4, 'center', '#2a1050')
  drawText(ctx, 'STJÄRNAN', W / 2, 52, LOGO, 4, 'center', '#2a1050')
  drawText(ctx, 'ETT RYMDSKJUTARSPEL FÖR EN ELLER TVÅ', W / 2, 80, '#9fdcff', 1, 'center')

  // Two ships circling each other, like a double star
  for (const id of [0, 1] as const) {
    const a = t * 0.03 + id * Math.PI
    const x = W / 2 + Math.cos(a) * 30
    const y = 100 + Math.sin(a) * 6
    const f = t % 4
    ctx.fillStyle = f < 2 ? '#fff080' : '#ff9020'
    ctx.fillRect(Math.round(x) - 10 - (f % 2), Math.round(y), 2 + (f % 2), 1)
    blit(ctx, spr.ships[id], x, y)
  }

  const slots = [
    { lines: ['FLYG   W A S D', 'SKJUT  F', 'VAPEN  G'], key: 'F' },
    { lines: ['FLYG   PILARNA', 'SKJUT  -', 'VAPEN  .'], key: '-' },
  ]
  for (const p of g.players) {
    const x = p.id === 0 ? 14 : 134
    const pc = PLAYER_COLORS[p.id]
    box(ctx, x, 116, 108, 58)
    drawText(ctx, `SPELARE ${p.id + 1}`, x + 54, 121, pc.text, 1, 'center')
    slots[p.id].lines.forEach((l, i) => drawText(ctx, l, x + 10, 132 + i * 8, '#cfe6ff'))
    if (p.joined) drawText(ctx, 'REDO!', x + 54, 160, ['#c0ffc0', '#60e060'], 2, 'center')
    else if (Math.floor(t / 25) % 2 === 0) drawText(ctx, `TRYCK ${slots[p.id].key}`, x + 54, 162, '#fff080', 1, 'center')
  }
  drawText(ctx, 'HANDKONTROLL: A SKJUT  B VAPEN', W / 2, 180, '#7a8ab8', 1, 'center')
  if (g.players.some((p) => p.joined) && Math.floor(t / 20) % 2 === 0)
    drawText(ctx, 'SKJUT IGEN ELLER ENTER FÖR ATT STARTA', W / 2, 192, '#ffffff', 1, 'center')
  drawText(ctx, `REKORD ${pad7(g.record)}`, W / 2, 206, '#ffb030', 1, 'center')
  drawText(ctx, 'M LJUD AV/PÅ   ESC PAUS', W / 2, 220, '#5a6a96', 1, 'center')
  if (touchOnly) drawText(ctx, 'SPELET KRÄVER TANGENTBORD ELLER HANDKONTROLL', W / 2, 231, '#ff6a6a', 1, 'center')
}
