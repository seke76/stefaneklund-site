/*
 * Pixel graphics, all made in code: a 3×5 bitmap font and sprites drawn from small text grids.
 * Each sprite is rendered once to an offscreen canvas, together with a white silhouette that
 * is shown for a few frames when an enemy is hit.
 */

// ---------------------------------------------------------------- font

const GLYPHS: Record<string, string> = {
  A: '.#. #.# ### #.# #.#', B: '##. #.# ##. #.# ##.', C: '.## #.. #.. #.. .##', D: '##. #.# #.# #.# ##.',
  E: '### #.. ##. #.. ###', F: '### #.. ##. #.. #..', G: '.## #.. #.# #.# .##', H: '#.# #.# ### #.# #.#',
  I: '### .#. .#. .#. ###', J: '..# ..# ..# #.# .#.', K: '#.# #.# ##. #.# #.#', L: '#.. #.. #.. #.. ###',
  M: '#.# ### #.# #.# #.#', N: '##. #.# #.# #.# #.#', O: '.#. #.# #.# #.# .#.', P: '##. #.# ##. #.. #..',
  Q: '.#. #.# #.# ##. .##', R: '##. #.# ##. #.# #.#', S: '.## #.. .#. ..# ##.', T: '### .#. .#. .#. .#.',
  U: '#.# #.# #.# #.# ###', V: '#.# #.# #.# #.# .#.', W: '#.# #.# #.# ### #.#', X: '#.# #.# .#. #.# #.#',
  Y: '#.# #.# .#. .#. .#.', Z: '### ..# .#. #.. ###',
  '0': '### #.# #.# #.# ###', '1': '.#. ##. .#. .#. ###', '2': '##. ..# .#. #.. ###', '3': '##. ..# .#. ..# ##.',
  '4': '#.# #.# ### ..# ..#', '5': '### #.. ##. ..# ##.', '6': '.## #.. ### #.# ###', '7': '### ..# .#. .#. .#.',
  '8': '### #.# ### #.# ###', '9': '### #.# ### ..# ##.',
  '.': '... ... ... ... .#.', ',': '... ... ... .#. #..', '!': '.#. .#. .#. ... .#.', '?': '##. ..# .#. ... .#.',
  ':': '... .#. ... .#. ...', '-': '... ... ### ... ...', '+': '... .#. ### .#. ...', '/': '..# ..# .#. #.. #..',
  '(': '.#. #.. #.. #.. .#.', ')': '.#. ..# ..# ..# .#.', "'": '.#. .#. ... ... ...', '×': '... #.# .#. #.# ...',
  '=': '... ### ... ### ...', '>': '#.. .#. ..# .#. #..', '<': '..# .#. #.. .#. ..#', '*': '... #.# .#. #.# ...',
  '^': '.#. #.# ... ... ...', '_': '... ... ... ... ###', ' ': '... ... ... ... ...',
}
// Å, Ä and Ö borrow A and O and get a mark on an extra row above the letter.
const ACCENT: Record<string, [string, string]> = { Å: ['A', '.#.'], Ä: ['A', '#.#'], Ö: ['O', '#.#'] }

type Glyph = { rows: boolean[][]; top: boolean[] | null }
const glyphCache = new Map<string, Glyph>()

function glyph(ch: string): Glyph {
  let g = glyphCache.get(ch)
  if (g) return g
  const parse = (s: string) => s.split(' ').map((r) => [...r].map((c) => c === '#'))
  if (ACCENT[ch]) {
    const [base, mark] = ACCENT[ch]
    g = { rows: parse(GLYPHS[base]), top: [...mark].map((c) => c === '#') }
  } else {
    g = { rows: parse(GLYPHS[ch] ?? GLYPHS['?']), top: null }
  }
  glyphCache.set(ch, g)
  return g
}

/** Width in pixels of a text at a scale (4 px per character incl. spacing). */
export function textWidth(s: string, scale = 1) {
  return s.length ? (s.length * 4 - 1) * scale : 0
}

/**
 * Draws text with the pixel font. `color` may be a list of colours, one per pixel row,
 * for a gradient. `align` is relative to x.
 */
export function drawText(
  ctx: CanvasRenderingContext2D,
  s: string,
  x: number,
  y: number,
  color: string | string[],
  scale = 1,
  align: 'left' | 'center' | 'right' = 'left',
  shadow?: string,
) {
  const str = s.toUpperCase()
  if (align === 'center') x -= Math.floor(textWidth(str, scale) / 2)
  else if (align === 'right') x -= textWidth(str, scale)
  x = Math.round(x)
  y = Math.round(y)
  const pass = (ox: number, oy: number, col: string | string[]) => {
    for (let i = 0; i < str.length; i++) {
      const g = glyph(str[i])
      const gx = x + i * 4 * scale + ox
      for (let r = 0; r < 5; r++) {
        ctx.fillStyle = Array.isArray(col) ? col[Math.min(r, col.length - 1)] : col
        const row = g.rows[r]
        for (let c = 0; c < 3; c++) if (row[c]) ctx.fillRect(gx + c * scale, y + oy + r * scale, scale, scale)
      }
      if (g.top) {
        ctx.fillStyle = Array.isArray(col) ? col[0] : col
        for (let c = 0; c < 3; c++) if (g.top[c]) ctx.fillRect(gx + c * scale, y + oy - scale - Math.max(1, scale >> 1), scale, scale)
      }
    }
  }
  if (shadow) pass(Math.max(1, scale >> 1), Math.max(1, scale >> 1), shadow)
  pass(0, 0, color)
}

// ---------------------------------------------------------------- sprites

export type Sprite = { img: HTMLCanvasElement; white: HTMLCanvasElement; w: number; h: number }

function canvas(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}

function silhouette(src: HTMLCanvasElement) {
  const c = canvas(src.width, src.height)
  const x = c.getContext('2d')!
  x.drawImage(src, 0, 0)
  x.globalCompositeOperation = 'source-in'
  x.fillStyle = '#ffffff'
  x.fillRect(0, 0, c.width, c.height)
  return c
}

function fromCanvas(img: HTMLCanvasElement): Sprite {
  return { img, white: silhouette(img), w: img.width, h: img.height }
}

/** Builds a sprite from rows of characters; '.' is transparent, other characters look up `pal`. */
export function sprite(rows: string[], pal: Record<string, string>, opts: { flipY?: boolean; flipX?: boolean } = {}): Sprite {
  const h = rows.length
  const w = Math.max(...rows.map((r) => r.length))
  const c = canvas(w, h)
  const x = c.getContext('2d')!
  rows.forEach((row, ry) => {
    ;[...row].forEach((ch, rx) => {
      if (ch === '.' || !pal[ch]) return
      x.fillStyle = pal[ch]
      x.fillRect(opts.flipX ? w - 1 - rx : rx, opts.flipY ? h - 1 - ry : ry, 1, 1)
    })
  })
  return fromCanvas(c)
}

/** Rotates a square grid a quarter turn clockwise. */
function rot(rows: string[]) {
  const n = rows.length
  return rows.map((_, y) => rows.map((_, x) => rows[n - 1 - x][y] ?? '.').join(''))
}

/** Draws a sprite centred on (x, y). */
export function blit(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, white = false) {
  ctx.drawImage(white ? s.white : s.img, Math.round(x - s.w / 2), Math.round(y - s.h / 2))
}

// ---------------------------------------------------------------- palettes

export const PLAYER_COLORS = [
  { a: '#5ab0ff', b: '#1d4fa8', c: '#ffe060', w: '#ffffff', glow: '#9fe8ff', text: '#7cc4ff', name: 'BLÅ' },
  { a: '#ff8a4a', b: '#a8321d', c: '#80ffe0', w: '#ffffff', glow: '#ffc080', text: '#ff9a6a', name: 'RÖD' },
] as const

const STEEL = { a: '#c8d4ec', b: '#5a6a96', c: '#ff4a6a', d: '#2a3258' }
const RED = { a: '#ff8070', b: '#b02428', c: '#ffff80', d: '#601018' }
const ICE = { a: '#f0fbff', b: '#9fdcff', c: '#4a9ae0', d: '#1d4c96' }
const GOLD = { a: '#fff6c0', b: '#ffd040', c: '#e08a10', d: '#804008' }

// ---------------------------------------------------------------- the sprite set

const SHIP = [
  '...bb...........',
  '...bab..........',
  '....bab.........',
  '.bbbaaabbb......',
  'baaaaaaccaab....',
  'bwwwaaaaaaaaaww.',
  '.bbbaaaaabbbbb..',
  '....bab.........',
  '...bab..........',
  '...bb...........',
]

const FAN = [
  '...aa.....',
  '...aab....',
  '....ab....',
  '.a..bb..aa',
  'aabbccbbba',
  'abbbccbbaa',
  'aa..bb..a.',
  '....ba....',
  '....baa...',
  '.....aa...',
]

const KASTARE = [
  '........aa..',
  '.....aaabb..',
  '..aaabbbbbbb',
  'aaccbbbbbbdd',
  'aaccbbbbbbdd',
  '..aaabbbbbbb',
  '.....aaabb..',
  '........aa..',
]

const WALKER_BODY = ['....aaaa....', '..aabbbbaa..', '.abbccbbbba.', '.abbccbbbba.', 'aabbbbbbbbaa']
const WALKER_LEGS = [
  ['..bb....bb..', '.bb......bb.', '.b........b.'],
  ['..bb....bb..', '...bb..bb...', '...b....b...'],
]

const TURRET = ['...aaaaaa...', '..abbbbbba..', '.abbccccbba.', 'abbbbbbbbbba', 'dddddddddddd']

const HATCH = [
  '...aaaaaaaaaa...',
  '..abbbbbbbbbba..',
  '.abddddddddddba.',
  '.abdccccccccdba.',
  'abbbbbbbbbbbbbba',
  'dddddddddddddddd',
]

const DRONE = ['..aa..', '.abba.', 'abccba', 'abccba', '.abba.', '..aa..']

const SHARD = ['..aabbb.', 'aaaabbbb', '..aabbb.']

const CHUNK = ['.aab..', 'aabbb.', 'abbbbc', 'bbbbcc', '.bbcc.', '..cc..']

const CAPSULE = ['.aaaaaa.', 'abbaaaac', 'abaaaaac', 'aaaaaaac', '.cccccc.']

const ORB = ['..aaaa..', '.abbbba.', 'abccccba', 'abccccba', '.abbbba.', '..aaaa..']

function crystal(pal: Record<string, string>, size = 14): Sprite {
  const c = canvas(size, size)
  const x = c.getContext('2d')!
  const r = size / 2
  for (let py = 0; py < size; py++)
    for (let px = 0; px < size; px++) {
      const dx = px + 0.5 - r
      const dy = py + 0.5 - r
      const d = Math.abs(dx) * 1.15 + Math.abs(dy)
      if (d > r) continue
      let col = dx < 0 ? (dy < 0 ? pal.a : pal.c) : dy < 0 ? pal.b : pal.d
      if (d > r - 1.2) col = pal.d
      if (Math.abs(dx) < 0.6 && dy < 0) col = pal.a
      x.fillStyle = col
      x.fillRect(px, py, 1, 1)
    }
  return fromCanvas(c)
}

/**
 * The boss, Frostvalen: a mechanical whale facing left. The body is drawn once; the lower jaw
 * is a separate sprite so the mouth can open and show the ice teeth and the core inside.
 * Body origin (the whale's centre) is at BOSS_ORIGIN inside the canvas.
 */
export const BOSS_ORIGIN = { x: 52, y: 30 }

function bossBody(): Sprite {
  const c = canvas(124, 60)
  const x = c.getContext('2d')!
  const ox = BOSS_ORIGIN.x
  const oy = BOSS_ORIGIN.y
  const px = (X: number, Y: number, col: string) => {
    x.fillStyle = col
    x.fillRect(ox + X, oy + Y, 1, 1)
  }
  // Tail flukes
  for (let i = 0; i < 26; i++) {
    const w = Math.round(3 + (i / 26) * 2)
    for (let k = -w; k <= w; k++) px(40 + i, k, i > 18 ? '#3a4878' : '#56669c')
    const spread = Math.round((i / 26) ** 2 * 22)
    for (let k = 0; k < 3; k++) {
      px(48 + i, -spread - k + 2, '#6e80b8')
      px(48 + i, spread + k - 2, '#6e80b8')
    }
  }
  // Body ellipse
  for (let Y = -24; Y <= 24; Y++)
    for (let X = -48; X <= 48; X++) {
      const e = (X / 48) ** 2 + (Y / 24) ** 2
      if (e > 1) continue
      let col = Y > 6 ? '#8a9cc8' : '#5a6aa0'
      if (Y > 6 && Y % 3 === 0) col = '#6c7cac' // throat grooves
      if (Y < -16) col = '#4a5890'
      if (e > 0.88) col = '#2a3460'
      if (Y < -6 && e > 0.7 && e < 0.88 && X < 20) col = '#7686be' // sheen
      if ((X + 48) % 16 === 0 && Y > -20 && Y < 4 && e < 0.85) col = '#3c4a7c' // plate seams
      px(X, Y, col)
    }
  // Rivets
  for (let X = -36; X <= 36; X += 8) px(X, -12, '#a8b8e0')
  // Fin
  for (let i = 0; i < 10; i++) for (let k = 0; k <= i / 2; k++) px(4 + k + i, 14 + i, '#3a4878')
  // Blowhole
  for (let X = 2; X <= 7; X++) px(X, -24, '#1a2040')
  // Eye
  for (let Y = -9; Y <= -6; Y++) for (let X = -36; X <= -33; X++) px(X, Y, '#ff4a6a')
  px(-36, -9, '#ffd0d8')
  // Mouth cut: the front-lower part is removed, the jaw sprite covers it
  for (let Y = 4; Y <= 16; Y++)
    for (let X = -49; X <= -20; X++) {
      x.clearRect(ox + X, oy + Y, 1, 1)
    }
  // Upper lip line
  for (let X = -46; X <= -20; X++) px(X, 3, '#2a3460')
  return fromCanvas(c)
}

function bossJaw(): Sprite {
  const c = canvas(30, 13)
  const x = c.getContext('2d')!
  for (let Y = 0; Y < 13; Y++)
    for (let X = 0; X < 30; X++) {
      // Rounded underside towards the front
      const fx = X / 30
      const bottom = 13 - Math.round((1 - fx) ** 2 * 7)
      if (Y >= bottom) continue
      let col = Y % 3 === 0 ? '#6c7cac' : '#8a9cc8'
      if (Y === 0) col = '#c8d4ec'
      if (Y === bottom - 1 || X === 0) col = '#2a3460'
      x.fillStyle = col
      x.fillRect(X, Y, 1, 1)
    }
  return fromCanvas(c)
}

export type Sprites = ReturnType<typeof makeSprites>

export function makeSprites() {
  const ships = PLAYER_COLORS.map((p) => sprite(SHIP, p))
  const orbs = PLAYER_COLORS.map((p) => [
    sprite(ORB, { a: p.b, b: p.a, c: p.glow }),
    sprite(ORB, { a: p.a, b: p.glow, c: '#ffffff' }),
  ])
  const fanFrames = (pal: Record<string, string>) => {
    let g = FAN
    const out: Sprite[] = []
    for (let i = 0; i < 4; i++) {
      out.push(sprite(g, pal))
      g = rot(g)
    }
    return out
  }
  const walker = (pal: Record<string, string>, flipY: boolean) =>
    WALKER_LEGS.map((legs) => sprite([...WALKER_BODY, ...legs], pal, { flipY }))
  return {
    ships,
    orbs,
    fan: [fanFrames(STEEL), fanFrames(RED)],
    kastare: [sprite(KASTARE, STEEL), sprite(KASTARE, RED)],
    walker: [
      [walker(STEEL, false), walker(STEEL, true)],
      [walker(RED, false), walker(RED, true)],
    ],
    turret: [sprite(TURRET, STEEL), sprite(TURRET, STEEL, { flipY: true })],
    turretRed: [sprite(TURRET, RED), sprite(TURRET, RED, { flipY: true })],
    hatch: [sprite(HATCH, STEEL), sprite(HATCH, STEEL, { flipY: true })],
    drone: [sprite(DRONE, STEEL), sprite(DRONE, RED)],
    crystal: [crystal(ICE), crystal(GOLD)],
    shard: [sprite(SHARD, ICE), sprite(SHARD, RED)],
    chunk: [sprite(CHUNK, ICE), sprite(CHUNK, RED)],
    capsule: [
      sprite(CAPSULE, { a: '#ff9020', b: '#fff0a0', c: '#a04010' }),
      sprite(CAPSULE, { a: '#ffc040', b: '#ffffff', c: '#c06010' }),
    ],
    boss: bossBody(),
    jaw: bossJaw(),
  }
}
