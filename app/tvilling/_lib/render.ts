/*
 * Draws the game state onto the 256×240 canvas. Whole pixels and a dark, limited palette,
 * with ordered dithering for gradients, so it still reads as an old console game when the page
 * scales it up.
 */

import { CORE, TEETH_X, type Game } from './game'
import { BOSS_ORIGIN, PLAYER_COLORS, bayer, blit, drawText, type Sprites } from './gfx'
import { COL } from './level'
import { H, PH, POWERS, W, type Player } from './types'

const INK = '#06070e'
const STAR_COLORS = ['#232a4a', '#4a5680', '#9aa8d0', '#e8eeff']
const FIRE = ['#ffffff', '#fff0b0', '#ffc040', '#f07020', '#a8301a', '#5a1410']
const SMOKE = ['#3c3850', '#2c293c', '#1e1c2c', '#14131e']
const TITLE = ['#eef4ff', '#b4c8f0', '#7a90d8', '#4c58a8', '#2c2c70']
const GOLD = ['#fff0b8', '#f4c460', '#d08a2a', '#9a5418', '#5e2c0c']
const ALARM = ['#ffb0a8', '#ff5a50', '#c8202a', '#7a0c18']
const PANEL = '#080a16'

const hash = (n: number) => {
  let x = (n * 374761393) | 0
  x = (x ^ (x >>> 13)) * 1274126177
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

const pad7 = (n: number) => String(Math.min(9999999, n)).padStart(7, '0')

/** How much the ice-world backdrop (mountain ranges, aurora) shows, 0..1, at the screen's middle. */
function iceWorld(g: Game) {
  const mid = g.scroll + W / 2
  return Math.min(1, Math.max(0, (mid - 800) / 300), Math.max(0, (4100 - mid) / 300))
}

export function render(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites, touchOnly: boolean) {
  ctx.fillStyle = INK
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
  drawSky(ctx, g, spr, g.scroll)
  drawAurora(ctx, g)
  drawRanges(ctx, spr, g.scroll, iceWorld(g))
  drawTerrain(ctx, g, spr)
  drawCapsules(ctx, g, spr)
  drawEnemies(ctx, g, spr)
  if (g.boss) drawBoss(ctx, g, spr)
  drawShots(ctx, g)
  for (const p of g.players) drawPlayer(ctx, g, spr, p)
  drawBullets(ctx, g)
  drawFx(ctx, g)
  ctx.restore()

  if (g.banner) {
    const b = g.banner
    const alarm = b.text === 'VARNING!'
    if (!alarm || Math.floor(b.t / 10) % 2 === 0) {
      drawText(ctx, b.text, W / 2, 80, alarm ? ALARM : GOLD, 2, 'center', '#000', INK)
      if (b.sub) drawText(ctx, b.sub, W / 2, 97, '#b8c8e8', 1, 'center', '#000', INK)
    }
  }
  if (g.toast) drawText(ctx, g.toast.text, W / 2, 112 + Math.min(0, g.toast.t - 20) / 4, '#ffe07a', 1, 'center', '#000', INK)

  drawHud(ctx, g)

  if (g.state === 'play' && g.paused) {
    box(ctx, 72, 82, 112, 40)
    drawText(ctx, 'PAUS', W / 2, 90, TITLE, 2, 'center', undefined, INK)
    drawText(ctx, 'ESC ELLER P FORTSÄTTER', W / 2, 108, '#8ea4d0', 1, 'center')
  }
  if (g.state === 'clear') drawClear(ctx, g)
  if (g.state === 'over') drawOver(ctx, g)
}

/** A dark panel with a bevelled frame. */
function box(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = INK
  ctx.fillRect(x - 1, y - 1, w + 2, h + 2)
  ctx.fillStyle = PANEL
  ctx.fillRect(x, y, w, h)
  ctx.fillStyle = '#3a4a80'
  ctx.fillRect(x, y, w, 1)
  ctx.fillRect(x, y, 1, h)
  ctx.fillStyle = '#161c38'
  ctx.fillRect(x, y + h - 1, w, 1)
  ctx.fillRect(x + w - 1, y, 1, h)
  ctx.fillStyle = '#6a7cb8'
  ctx.fillRect(x, y, 2, 1)
}

// ---------------------------------------------------------------- background

function drawSky(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites, scroll: number) {
  ctx.drawImage(spr.sky, 0, 0)
  const off = Math.floor((scroll * 0.05 + g.frame * 0.03) % 512)
  ctx.drawImage(spr.nebula, -off, 0)
  ctx.drawImage(spr.nebula, 512 - off, 0)
  g.stars.forEach((s, i) => {
    let c = s.c + 1
    if (c === 3 && hash(i * 31 + Math.floor(g.frame / 12)) < 0.15) c = 1 // twinkle
    if (c === 1 && i % 5 === 0) c = 0
    ctx.fillStyle = STAR_COLORS[c]
    ctx.fillRect(Math.round(s.x), Math.round(s.y), 1, 1)
  })
}

/** Norrsken: dim green curtains swaying high in the sky over the ice sections. */
function drawAurora(ctx: CanvasRenderingContext2D, g: Game) {
  const fade = iceWorld(g)
  if (fade <= 0) return
  const cols = ['#061814', '#0a2c26', '#10503c', '#1c7a58', '#5ac89c']
  const t = g.frame
  for (let x = 0; x < W; x += 2) {
    const wx = x + g.scroll * 0.15
    const y0 = 22 + Math.sin(wx * 0.021 + t * 0.01) * 12 + Math.sin(wx * 0.053 - t * 0.017) * 5
    const len = (16 + Math.sin(wx * 0.04 + t * 0.025) * 9) * fade
    const bright = 0.6 + 0.4 * Math.sin(wx * 0.013 - t * 0.02)
    for (let i = 0; i < len; i++) {
      const k = i / len
      const v = (1 - k) * bright * fade + (bayer(x >> 1, i) - 0.5) * 0.35
      if (v < 0.12) continue
      ctx.fillStyle = cols[Math.min(4, Math.floor(v * 5))]
      ctx.fillRect(x, Math.round(y0 + i), 2, 1)
    }
  }
}

/** Two far mountain ranges, moving slower than the terrain; they sink away outside the ice world. */
function drawRanges(ctx: CanvasRenderingContext2D, spr: Sprites, scroll: number, fade: number) {
  if (fade <= 0) return
  const layer = (img: HTMLCanvasElement, speed: number, base: number) => {
    const off = Math.floor((scroll * speed) % 512)
    const y = Math.round(base + (1 - fade) * img.height)
    ctx.drawImage(img, -off, y)
    ctx.drawImage(img, 512 - off, y)
  }
  layer(spr.farRange, 0.12, PH - 92)
  layer(spr.nearRange, 0.3, PH - 66)
}

function drawTerrain(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites) {
  const { ceil, floor } = g.terrain
  const first = Math.floor(g.scroll / COL)
  const offset = -Math.round(g.scroll - first * COL)
  for (let i = 0; i <= W / COL + 1; i++) {
    const c = first + i
    if (c < 0 || c >= ceil.length) continue
    const sx = offset + i * COL
    const tx = (c * COL) % 128
    const fy = floor[c]
    const cy = ceil[c]
    if (fy < PH) {
      ctx.drawImage(spr.rock, tx, fy, COL, PH - fy, sx, fy, COL, PH - fy)
      // Darker the deeper it goes
      if (PH - fy > 16) ctx.drawImage(spr.depth, 0, 0, COL, PH - fy - 16, sx, fy + 16, COL, PH - fy - 16)
      // Snow cap and lit rim
      for (let x = 0; x < COL; x++) {
        const wx = c * COL + x
        ctx.fillStyle = bayer(wx, fy) < 0.2 ? '#8cb4e4' : '#d6e8fa'
        ctx.fillRect(sx + x, fy, 1, 1)
        ctx.fillStyle = '#7aa2d6'
        ctx.fillRect(sx + x, fy + 1, 1, 1)
        if (bayer(wx, fy + 2) < 0.55) {
          ctx.fillStyle = '#34609e'
          ctx.fillRect(sx + x, fy + 2, 1, 1)
        }
        if (hash(wx * 3) < 0.12) {
          ctx.fillStyle = '#ffffff' // a glint in the snow
          ctx.fillRect(sx + x, fy, 1, 1)
        }
      }
      // Step edges: lit facing left, in shadow facing right
      if (floor[c - 1] > fy) {
        ctx.fillStyle = '#5a86c4'
        ctx.fillRect(sx, fy + 1, 1, floor[c - 1] - fy - 1)
      }
      if (floor[c + 1] > fy) {
        ctx.fillStyle = INK
        ctx.fillRect(sx + COL - 1, fy + 1, 1, floor[c + 1] - fy - 1)
      }
    }
    if (cy > 0) {
      ctx.drawImage(spr.rock, tx, PH - cy, COL, cy, sx, 0, COL, cy)
      for (let x = 0; x < COL; x++) {
        const wx = c * COL + x
        ctx.fillStyle = '#2e5690'
        ctx.fillRect(sx + x, cy - 1, 1, 1)
        if (bayer(wx, cy) < 0.5) {
          ctx.fillStyle = '#1c3866'
          ctx.fillRect(sx + x, cy - 2, 1, 1)
        }
      }
      if (ceil[c - 1] < cy) {
        ctx.fillStyle = '#2e5690'
        ctx.fillRect(sx, ceil[c - 1], 1, cy - ceil[c - 1])
      }
      if (ceil[c + 1] < cy) {
        ctx.fillStyle = INK
        ctx.fillRect(sx + COL - 1, ceil[c + 1], 1, cy - ceil[c + 1])
      }
      // Icicles
      const len = Math.floor(hash(c * 13) * 9)
      if (len > 2) {
        const ix = sx + 1 + Math.floor(hash(c * 17) * 4)
        ctx.fillStyle = INK
        ctx.fillRect(ix - 1, cy, 4, len - 1)
        ctx.fillRect(ix, cy + len - 1, 2, 1)
        ctx.fillStyle = '#8cb4e4'
        ctx.fillRect(ix, cy, 1, len - 1)
        ctx.fillStyle = '#34609e'
        ctx.fillRect(ix + 1, cy, 1, len - 2)
        ctx.fillStyle = '#d6e8fa'
        ctx.fillRect(ix, cy + len - 2, 1, 1)
      }
    }
  }
}

// ---------------------------------------------------------------- things

function drawCapsules(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites) {
  for (const c of g.capsules) {
    const on = Math.floor(c.t / 8) % 2
    blit(ctx, spr.capsule[on], c.x, c.y)
    if (on) {
      ctx.fillStyle = '#ffd890'
      ctx.fillRect(Math.round(c.x) - 7, Math.round(c.y), 1, 1)
      ctx.fillRect(Math.round(c.x) + 6, Math.round(c.y) - 1, 1, 1)
    }
  }
}

function drawEnemies(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites) {
  for (const e of g.enemies) {
    const red = e.carrier ? 1 : 0
    const white = e.flash > 0
    switch (e.kind) {
      case 'fan':
        blit(ctx, spr.fan[red][Math.floor(e.t / 4) % 4], e.x, e.y, white)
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
        for (let i = 2; i <= 8; i++) {
          const bx = Math.round(e.x + Math.cos(e.aim) * i)
          const by = Math.round(e.y + Math.sin(e.aim) * i)
          ctx.fillStyle = INK
          ctx.fillRect(bx - 2, by - 2, 4, 4)
        }
        for (let i = 2; i <= 8; i++) {
          const bx = Math.round(e.x + Math.cos(e.aim) * i)
          const by = Math.round(e.y + Math.sin(e.aim) * i)
          ctx.fillStyle = white ? '#fff' : '#4a5272'
          ctx.fillRect(bx - 1, by - 1, 2, 2)
          ctx.fillStyle = white ? '#fff' : '#8890ae'
          ctx.fillRect(bx - 1, by - 1, 1, 1)
        }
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
          ctx.fillRect(Math.round(e.x) - 3, Math.round(e.y) - 4, 1, 3)
          ctx.fillRect(Math.round(e.x) - 4, Math.round(e.y) - 3, 3, 1)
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
  ctx.fillStyle = '#1a0410'
  ctx.fillRect(bx - 47, by + 4, 27, 13 + drop)
  for (let y = 0; y < 13 + drop; y++)
    for (let x = 0; x < 27; x++)
      if (bayer(x, y) < 0.5 - y / 30) {
        ctx.fillStyle = '#3e0a1e'
        ctx.fillRect(bx - 47 + x, by + 4 + y, 1, 1)
      }
  // Core: pulses, faster when it is hurt, and lights up the throat
  if (b.core > 0) {
    const hurt = 1 - b.core / b.coreMax
    const pulse = Math.floor(g.frame / (hurt > 0.5 ? 4 : 8)) % 2
    const cx = bx + CORE.x
    const cy = by + CORE.y
    const glow = pulse ? '#6a1440' : '#4a0e30'
    for (let y = -8; y <= 8; y++)
      for (let x = -9; x <= 9; x++)
        if (Math.hypot(x, y) < 8 && bayer(x + 8, y + 8) < 0.5 && by + 4 <= cy + y) {
          ctx.fillStyle = glow
          ctx.fillRect(cx + x, cy + y, 1, 1)
        }
    const cols = b.flash > 0 ? ['#ffffff', '#ffffff', '#ffffff'] : pulse ? ['#a01e6a', '#ff4ab4', '#ffd8f0'] : ['#7a1250', '#d0308e', '#ff9ad6']
    ctx.fillStyle = INK
    ctx.fillRect(cx - 4, cy - 5, 9, 11)
    ctx.fillRect(cx - 5, cy - 4, 11, 9)
    ctx.fillStyle = cols[0]
    ctx.fillRect(cx - 3, cy - 4, 7, 9)
    ctx.fillRect(cx - 4, cy - 3, 9, 7)
    ctx.fillStyle = cols[1]
    ctx.fillRect(cx - 2, cy - 3, 5, 6)
    ctx.fillStyle = cols[2]
    ctx.fillRect(cx - 1, cy - 2, 2, 2)
  }
  // Body
  ctx.drawImage(blink ? spr.boss.white : spr.boss.img, bx - BOSS_ORIGIN.x, by - BOSS_ORIGIN.y)
  if (!blink) {
    // Glowing eye
    const angry = b.core < b.coreMax / 2
    const eyeOn = Math.floor(g.frame / (angry ? 5 : 14)) % 2
    ctx.fillStyle = eyeOn ? '#ff2a4a' : '#b0142c'
    ctx.fillRect(bx - 37, by - 10, 5, 4)
    ctx.fillRect(bx - 36, by - 11, 3, 6)
    ctx.fillStyle = '#ffd0d8'
    ctx.fillRect(bx - 36, by - 10, 2, 1)
    // A row of running lights along the seam
    for (let i = 0; i < 12; i++) {
      const lx = bx - 33 + i * 6
      const on = (Math.floor(g.frame / 6) - i) % 12
      ctx.fillStyle = on === 0 ? '#9affe8' : on < 3 ? '#2aa890' : '#0e3a3a'
      ctx.fillRect(lx, by - 16, 1, 1)
    }
  }
  // Ice teeth hanging from the upper jaw
  for (let i = 0; i < 3; i++) {
    if (b.teeth[i] <= 0) continue
    const tx = bx + TEETH_X[i]
    const k = b.teeth[i] / b.toothMax
    const len = 6 + Math.round(5 * k)
    ctx.fillStyle = INK
    ctx.fillRect(tx - 1, by + 4, 5, len)
    ctx.fillRect(tx, by + 4 + len, 3, 1)
    const fl = b.toothFlash[i] > 0
    ctx.fillStyle = fl ? '#ffffff' : '#5a96d2'
    ctx.fillRect(tx, by + 4, 3, len)
    ctx.fillStyle = fl ? '#ffffff' : '#d4ecff'
    ctx.fillRect(tx, by + 4, 1, len - 1)
    ctx.fillStyle = fl ? '#ffffff' : '#22528f'
    ctx.fillRect(tx + 2, by + 5, 1, len - 1)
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
        ctx.fillStyle = pc.b
        ctx.fillRect(x - 5, y - 1, 9, 3)
        ctx.fillStyle = pc.glow
        ctx.fillRect(x - 4, y - 1, 7, 2)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x - 1, y - 1, 4, 1)
        break
      case 'snett':
        ctx.fillStyle = pc.b
        ctx.fillRect(x - 2, y - 1, 4, 4)
        ctx.fillStyle = pc.glow
        ctx.fillRect(x - 1, y - 1, 3, 3)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x, y - 1, 2, 1)
        break
      case 'laser':
        ctx.fillStyle = pc.b
        ctx.fillRect(x - s.w, y - 2, s.w, 5)
        ctx.fillStyle = pc.a
        ctx.fillRect(x - s.w, y - 1, s.w, 3)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x - s.w + 3, y, s.w - 3, 1)
        ctx.fillRect(x - 1, y - 1, 2, 3)
        break
      case 'bomb':
        ctx.fillStyle = INK
        ctx.fillRect(x - 2, y - 3, 5, 6)
        ctx.fillStyle = '#8890ae'
        ctx.fillRect(x - 1, y - 2, 3, 4)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(x - 1, y - 2, 1, 2)
        ctx.fillStyle = g.frame % 4 < 2 ? '#ffc040' : pc.glow
        ctx.fillRect(x - 3, y - 1, 1, 2)
        break
    }
  }
}

function drawPlayer(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites, p: Player) {
  if (!p.joined || !p.alive) return
  const pc = PLAYER_COLORS[p.id]
  for (const c of g.clonePositions(p)) blit(ctx, spr.orbs[p.id][Math.floor(g.frame / 5) % 2], c.x, c.y)
  if (g.state === 'play' && p.invuln > 0 && Math.floor(p.invuln / 3) % 2 === 0) return
  drawFlame(ctx, g.frame, p.x - 15, p.y)
  blit(ctx, spr.ships[p.id][p.bank === 0 ? 0 : p.bank < 0 ? 1 : 2], p.x, p.y)
  if (p.shield > 0) {
    // A ring of pixels that shrinks as the shield wears down
    const r = 15 + p.shield * 0.5
    const n = 28
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + g.frame * 0.06
      ctx.fillStyle = (i + Math.floor(g.frame / 3)) % 4 === 0 ? '#ffffff' : pc.glow
      ctx.fillRect(Math.round(p.x + 1 + Math.cos(a) * r), Math.round(p.y + Math.sin(a) * r * 0.6), 1, 1)
    }
  }
}

/** Two short flickering exhaust flames, one per engine nozzle. */
function drawFlame(ctx: CanvasRenderingContext2D, frame: number, x: number, y: number) {
  x = Math.round(x)
  y = Math.round(y)
  for (const [dy, ph] of [[-1, 0], [1, 2]]) {
    const len = 3 + (((frame >> 1) + ph) % 3)
    ctx.fillStyle = '#a8301a'
    ctx.fillRect(x - len - 2, y + dy, 2, 1)
    ctx.fillStyle = '#f07020'
    ctx.fillRect(x - len, y + dy, len - 1, 1)
    ctx.fillStyle = '#fff0b0'
    ctx.fillRect(x - 1, y + dy, 2, 1)
  }
}

function drawBullets(ctx: CanvasRenderingContext2D, g: Game) {
  const blink = g.frame % 8 < 4
  for (const b of g.bullets) {
    const x = Math.round(b.x)
    const y = Math.round(b.y)
    ctx.fillStyle = INK
    ctx.fillRect(x - 2, y - 3, 5, 7)
    ctx.fillRect(x - 3, y - 2, 7, 5)
    ctx.fillStyle = blink ? '#c8143e' : '#8a0e30'
    ctx.fillRect(x - 1, y - 2, 3, 5)
    ctx.fillRect(x - 2, y - 1, 5, 3)
    ctx.fillStyle = '#ff6a7c'
    ctx.fillRect(x - 1, y - 1, 3, 3)
    ctx.fillStyle = '#ffe0e6'
    ctx.fillRect(x - 1, y - 1, 1, 1)
  }
}

function drawFx(ctx: CanvasRenderingContext2D, g: Game) {
  // Smoke first, fire on top
  for (const s of g.sparks) {
    if (s.color !== 2) continue
    const k = 1 - s.life / s.max
    ctx.fillStyle = SMOKE[Math.min(3, Math.floor(k * 4))]
    const size = k < 0.5 ? 3 : 2
    ctx.fillRect(Math.round(s.x) - 1, Math.round(s.y) - 1, size, size)
  }
  for (const r of g.rings) {
    const k = r.t / r.max
    const rad = r.r * Math.sqrt(k) + 2
    const n = Math.max(8, Math.round(rad * 3))
    ctx.fillStyle = k < 0.3 ? '#fff0b0' : k < 0.6 ? '#f07020' : '#7a2414'
    for (let i = 0; i < n; i++) {
      if (k > 0.6 && i % 2) continue
      const a = (i / n) * Math.PI * 2
      ctx.fillRect(Math.round(r.x + Math.cos(a) * rad), Math.round(r.y + Math.sin(a) * rad), 1, 1)
    }
  }
  for (const s of g.sparks) {
    if (s.color === 2) continue
    const k = 1 - s.life / s.max
    ctx.fillStyle = FIRE[Math.min(5, Math.floor(k * 5) + s.color)]
    const size = s.life > s.max * 0.6 ? 2 : 1
    ctx.fillRect(Math.round(s.x), Math.round(s.y), size, size)
  }
}

// ---------------------------------------------------------------- HUD

function drawHud(ctx: CanvasRenderingContext2D, g: Game) {
  ctx.fillStyle = PANEL
  ctx.fillRect(0, PH, W, H - PH)
  ctx.fillStyle = INK
  ctx.fillRect(0, PH, W, 1)
  ctx.fillStyle = '#26305a'
  ctx.fillRect(0, PH + 1, W, 1)
  for (const p of g.players) drawMeter(ctx, g, p, p.id === 0 ? 2 : 129)
  const y = PH + 16
  for (const p of g.players) {
    const pc = PLAYER_COLORS[p.id]
    const x = p.id === 0 ? 4 : W - 4
    const align = p.id === 0 ? 'left' : 'right'
    drawText(ctx, `${p.id + 1}P ${pad7(p.score)}`, x, y, p.joined ? pc.text : '#2a3352', 1, align)
  }
  drawText(ctx, `LIV ${g.lives}`, W / 2, y, '#d8e2f8', 1, 'center')
  drawText(ctx, `REKORD ${pad7(Math.max(g.record, g.teamScore))}`, W / 2, y + 9, '#5a6890', 1, 'center')
  drawText(ctx, `VARV ${g.loop + 1}`, 4, y + 9, '#5a6890')
  // Progress through the stage
  const bx = W - 4 - 56
  ctx.fillStyle = INK
  ctx.fillRect(bx - 1, y + 10, 58, 4)
  ctx.fillStyle = '#161c38'
  ctx.fillRect(bx, y + 11, 56, 2)
  ctx.fillStyle = '#5a86c4'
  ctx.fillRect(bx, y + 11, Math.round(56 * g.progress), 2)
  ctx.fillStyle = '#c8202a'
  ctx.fillRect(bx + 55, y + 10, 2, 4)
}

function drawMeter(ctx: CanvasRenderingContext2D, g: Game, p: Player, x0: number) {
  const y = PH + 4
  const pc = PLAYER_COLORS[p.id]
  if (!p.joined) {
    if (g.state === 'play' && Math.floor(g.frame / 30) % 2 === 0)
      drawText(ctx, p.id === 0 ? 'TRYCK F FÖR ATT HOPPA IN' : 'TRYCK - FÖR ATT HOPPA IN', x0 + 63, y + 3, '#5a6890', 1, 'center')
    return
  }
  if (p.out) {
    drawText(ctx, 'UTE - INGA LIV KVAR', x0 + 63, y + 3, '#6a3448', 1, 'center')
    return
  }
  for (let i = 0; i < POWERS.length; i++) {
    const cx = x0 + i * 21
    const on = p.cursor === i
    const can = g.canTake(p, i)
    ctx.fillStyle = INK
    ctx.fillRect(cx, y, 20, 9)
    if (on) {
      ctx.fillStyle = can ? '#c8580e' : '#4a2410'
      ctx.fillRect(cx + 1, y + 1, 18, 7)
      ctx.fillStyle = can ? '#f8a030' : '#6a3a18'
      ctx.fillRect(cx + 1, y + 1, 18, 3)
      ctx.fillStyle = can ? '#ffe0a0' : '#7a4a28'
      ctx.fillRect(cx + 1, y + 1, 18, 1)
    } else {
      ctx.fillStyle = '#0d1226'
      ctx.fillRect(cx + 1, y + 1, 18, 7)
      ctx.fillStyle = pc.b
      ctx.fillRect(cx + 1, y + 7, 18, 1)
    }
    const col = on ? '#2a0e00' : can ? pc.text : '#222a48'
    drawText(ctx, POWERS[i], cx + 10, y + 2, col, 1, 'center')
  }
}

// ---------------------------------------------------------------- screens

function drawClear(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.stateT
  box(ctx, 38, 50, 180, 100)
  drawText(ctx, g.bossKilled ? 'BANAN KLAR!' : 'VALEN SIMMADE IVÄG', W / 2, 60, GOLD, 2, 'center', undefined, INK)
  if (t > 40) {
    for (const p of g.players) {
      if (!p.joined) continue
      const y = 84 + p.id * 14
      const pc = PLAYER_COLORS[p.id]
      drawText(ctx, `SPELARE ${p.id + 1}`, 54, y, pc.text)
      drawText(ctx, `${p.kills} TRÄFFAR`, 128, y, '#b8c8e8', 1, 'center')
      drawText(ctx, pad7(p.score), 202, y, '#eef4ff', 1, 'right')
    }
  }
  if (t > 90 && g.bossKilled) drawText(ctx, 'BONUS 5000 TILL VARJE SKEPP SOM KLARADE SIG', W / 2, 116, '#f4c460', 1, 'center')
  if (t > 140 && Math.floor(t / 20) % 2 === 0) drawText(ctx, `VARV ${g.loop + 2} - TRYCK SKJUT`, W / 2, 134, '#8ea4d0', 1, 'center')
}

function drawOver(ctx: CanvasRenderingContext2D, g: Game) {
  const t = g.stateT
  box(ctx, 38, 50, 180, 100)
  drawText(ctx, 'SPELET SLUT', W / 2, 60, ALARM, 2, 'center', undefined, INK)
  for (const p of g.players) {
    if (!p.joined) continue
    const y = 82 + p.id * 12
    drawText(ctx, `SPELARE ${p.id + 1}`, 54, y, PLAYER_COLORS[p.id].text)
    drawText(ctx, pad7(p.score), 202, y, '#eef4ff', 1, 'right')
  }
  if (g.twoPlayers) drawText(ctx, `TILLSAMMANS ${pad7(g.teamScore)}`, W / 2, 108, '#f4c460', 1, 'center')
  if (g.newRecord && Math.floor(t / 15) % 2 === 0) drawText(ctx, 'NYTT REKORD!', W / 2, 120, GOLD, 1, 'center')
  if (t > 90 && Math.floor(t / 20) % 2 === 0) drawText(ctx, 'TRYCK SKJUT', W / 2, 134, '#8ea4d0', 1, 'center')
}

function drawTitle(ctx: CanvasRenderingContext2D, g: Game, spr: Sprites, touchOnly: boolean) {
  const t = g.frame
  const scroll = t * 0.6
  drawSky(ctx, g, spr, scroll)
  drawRanges(ctx, spr, scroll, 1)
  ctx.fillStyle = INK
  ctx.fillRect(0, PH, W, H - PH)
  drawText(ctx, 'TVILLING', W / 2, 20, TITLE, 4, 'center', '#000', INK)
  drawText(ctx, 'STJÄRNAN', W / 2, 50, TITLE, 4, 'center', '#000', INK)
  drawText(ctx, 'ETT RYMDSKJUTARSPEL FÖR EN ELLER TVÅ', W / 2, 79, '#8ea4d0', 1, 'center', undefined, INK)

  // Two ships circling each other, like a double star
  for (const id of [0, 1] as const) {
    const a = t * 0.03 + id * Math.PI
    const x = W / 2 + Math.cos(a) * 32
    const y = 99 + Math.sin(a) * 6
    drawFlame(ctx, t, x - 15, y)
    blit(ctx, spr.ships[id][Math.cos(a) > 0.3 ? 2 : Math.cos(a) < -0.3 ? 1 : 0], x, y)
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
    slots[p.id].lines.forEach((l, i) => drawText(ctx, l, x + 10, 132 + i * 8, '#b8c8e8'))
    if (p.joined) drawText(ctx, 'REDO!', x + 54, 160, ['#d0ffd8', '#6ae08a', '#2a8a4a'], 2, 'center', undefined, INK)
    else if (Math.floor(t / 25) % 2 === 0) drawText(ctx, `TRYCK ${slots[p.id].key}`, x + 54, 162, '#f4c460', 1, 'center')
  }
  drawText(ctx, 'HANDKONTROLL: A SKJUT  B VAPEN', W / 2, 180, '#5a6890', 1, 'center', undefined, INK)
  if (g.players.some((p) => p.joined) && Math.floor(t / 20) % 2 === 0)
    drawText(ctx, 'SKJUT IGEN ELLER ENTER FÖR ATT STARTA', W / 2, 192, '#eef4ff', 1, 'center', undefined, INK)
  drawText(ctx, `REKORD ${pad7(g.record)}`, W / 2, 212, '#d08a2a', 1, 'center')
  drawText(ctx, 'M LJUD AV/PÅ   ESC PAUS', W / 2, 222, '#3a4670', 1, 'center')
  if (touchOnly) drawText(ctx, 'SPELET KRÄVER TANGENTBORD ELLER HANDKONTROLL', W / 2, 232, '#ff5a50', 1, 'center')
}
