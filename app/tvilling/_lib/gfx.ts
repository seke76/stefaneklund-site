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
  outline?: string,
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
  if (outline) for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) pass(ox, oy, outline)
  pass(0, 0, color)
}

// ---------------------------------------------------------------- sprites

export type Sprite = { img: HTMLCanvasElement; white: HTMLCanvasElement; w: number; h: number }

/** Dark, cold palette. Ramps go dark → mid → light → highlight. */
type Ramp = readonly [string, string, string, string]

const OUTLINE = '#06070e'

const RAMPS = {
  steel: ['#1a1e32', '#343c5c', '#5e6a8e', '#a2aecc'],
  red: ['#36080f', '#7e1622', '#c83440', '#ff9a96'],
  gun: ['#15182a', '#2a3048', '#4a5272', '#8890ae'],
  ice: ['#0c2450', '#22528f', '#5a96d2', '#d4ecff'],
  gold: ['#3e2206', '#8e560c', '#d89a26', '#fff0a8'],
  orange: ['#4a1804', '#a8420c', '#f08a24', '#ffe6a6'],
  eye: ['#6a0618', '#e0203e', '#ff6a7c', '#ffffff'],
  glow: ['#0a4a46', '#1aa28e', '#6ae8cc', '#e6fff6'],
} satisfies Record<string, Ramp>

export const PLAYER_COLORS = [
  {
    hull: { '1': '#0c1e4a', '2': '#1a3c84', '3': '#2c60b4', '4': '#68a4ec', '5': '#cce6ff', c: '#8e560c', C: '#e0a42a', L: '#fff2b0', R: '#f0a830' },
    a: '#4a8ae0',
    b: '#1c3a7a',
    glow: '#8cc8ff',
    text: '#7cb6f0',
  },
  {
    hull: { '1': '#3a0e08', '2': '#78260f', '3': '#ac4024', '4': '#ec8650', '5': '#ffd6bc', c: '#0a4a46', C: '#22b29c', L: '#d0fff2', R: '#3ad0bc' },
    a: '#e06a3a',
    b: '#6a2414',
    glow: '#ffae80',
    text: '#f09068',
  },
] as const

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
]
/** Ordered-dither threshold in 0..1 for a pixel. */
export const bayer = (x: number, y: number) => (BAYER[y & 3][x & 3] + 0.5) / 16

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

/**
 * Builds a sprite from a mask of characters. A lowercase letter is a material from `mats`
 * and is shaded automatically with the light from the top left: lit where nothing of the same
 * material is above, dark where nothing is below. Uppercase letters are flat colours from
 * `flats`. A 1-pixel dark outline is added around the whole shape.
 */
function shaded(
  rows: string[],
  mats: Record<string, Ramp>,
  flats: Record<string, string> = {},
  opts: { flipY?: boolean; flipX?: boolean; outline?: boolean } = {},
): Sprite {
  let grid = rows.map((r) => [...r])
  if (opts.flipY) grid = grid.reverse()
  if (opts.flipX) grid = grid.map((r) => r.reverse())
  const h = grid.length
  const w = Math.max(...grid.map((r) => r.length))
  const at = (x: number, y: number) => (y < 0 || y >= h || x < 0 || x >= w ? '.' : (grid[y][x] ?? '.'))
  const o = opts.outline === false ? 0 : 1
  const c = canvas(w + o * 2, h + o * 2)
  const ctx = c.getContext('2d')!
  const filled = (x: number, y: number) => at(x, y) !== '.'
  if (o) {
    ctx.fillStyle = OUTLINE
    for (let y = -1; y <= h; y++)
      for (let x = -1; x <= w; x++)
        if (!filled(x, y) && (filled(x - 1, y) || filled(x + 1, y) || filled(x, y - 1) || filled(x, y + 1))) ctx.fillRect(x + o, y + o, 1, 1)
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const ch = at(x, y)
      if (ch === '.') continue
      let col = flats[ch]
      if (!col && mats[ch]) {
        const same = (dx: number, dy: number) => at(x + dx, y + dy) === ch
        const up = same(0, -1)
        const left = same(-1, 0)
        let i = 1
        if (!up) i = !left ? 3 : 2
        else if (!left) i = 2
        if (!same(0, 1)) i = 0
        else if (!same(1, 0) && i === 1) i = 0
        col = mats[ch][i]
      }
      if (!col) continue
      ctx.fillStyle = col
      ctx.fillRect(x + o, y + o, 1, 1)
    }
  return fromCanvas(c)
}

/** Draws a sprite centred on (x, y). */
export function blit(ctx: CanvasRenderingContext2D, s: Sprite, x: number, y: number, white = false) {
  ctx.drawImage(white ? s.white : s.img, Math.round(x - s.w / 2), Math.round(y - s.h / 2))
}

// ---------------------------------------------------------------- masks

// The player ship, nose to the right, hand-shaded with the light from the top left.
// 1–5 = hull from darkest to highlight, c/C/L = canopy, g/m/l = gun metal,
// R = team stripe, E/e = engine glow, W = white.
const SHIP = [
  '...25.........................',
  '....245.......................',
  '.....2345.....................',
  '......23345...................',
  '.......2333345.LLCC...........',
  '.lllll...44444LWCCCc4.........',
  'Eemlmlm33344555CCCccc44445....',
  'ggmgmmg333333333333334444455WW',
  'Eemgmmg22RRRRRRRRRRRR22222....',
  '.gmggg..111111111111..........',
  '.......1222223................',
  '......12223...................',
  '.....1223.....................',
  '....123.......................',
  '...13.........................',
]

/** Banking: the wing on the side the ship rolls towards is seen edge-on and gets shorter. */
function bank(rows: string[], dir: -1 | 0 | 1) {
  if (dir === 0) return rows
  const blank = '.'.repeat(rows[0].length)
  return rows.map((r, y) => ((dir < 0 ? y <= 1 : y >= rows.length - 2) ? blank : r))
}

const KASTARE = [
  '...........ss.',
  '........sssss.',
  '.....sssssssg.',
  '..sssssssggggg',
  'XXsssssssgggEg',
  '..sssssssggggg',
  '.....sssssssg.',
  '........sssss.',
  '...........ss.',
]

const WALKER_BODY = ['....ssss....', '..ssssssss..', '.ssXXsssssss', '.sXXXssssss.', 'ssssssssssss', 'gggggggggggg']
const WALKER_LEGS = [
  ['..gg....gg..', '.gg......gg.', '.g........g.'],
  ['..gg....gg..', '...gg..gg...', '...g....g...'],
]

const TURRET = ['...ssssss...', '..ssssssss..', '.ssXXXXXXss.', 'ssssssssssss', 'gggggggggggg']

const HATCH = [
  '...ssssssssss...',
  '..ssssssssssss..',
  '.ssDDDDDDDDDDss.',
  '.ssDXXXXXXXXDss.',
  'ssssssssssssssss',
  'gggggggggggggggg',
]

const DRONE = ['..sss..', '.sssss.', 'sssXsss', 'ssXXXss', 'sssXsss', '.sssss.', '..sss..']

const SHARD = ['....iii..', 'iiiiiiiii', '..iiiiii.']

const CAPSULE = ['.oooooooo.', 'oooooooooo', 'oooKKKKooo', 'oooKKKKooo', 'oooooooooo', '.oooooooo.']

// ---------------------------------------------------------------- procedural shapes

/** A spinning four-bladed fan; `rot` turns it (one blade repeats every quarter turn). */
function fanMask(rot: number) {
  const n = 13
  const r0 = (n - 1) / 2
  const rows: string[] = []
  for (let y = 0; y < n; y++) {
    let row = ''
    for (let x = 0; x < n; x++) {
      const dx = x - r0
      const dy = y - r0
      const r = Math.hypot(dx, dy)
      const a = Math.atan2(dy, dx)
      const blade = (((a - r * 0.32 + rot) % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)
      if (r < 1.8) row += 'X'
      else if (r < 3.1) row += 's'
      else if (r < 6.4 && blade < 0.62) row += 's'
      else row += '.'
    }
    rows.push(row)
  }
  return rows
}

function ballMask(n: number, ch: string) {
  const r0 = (n - 1) / 2
  return Array.from({ length: n }, (_, y) =>
    Array.from({ length: n }, (_, x) => (Math.hypot(x - r0, y - r0) <= r0 + 0.3 ? ch : '.')).join(''),
  )
}

function crystal(ramp: Ramp, size = 15): Sprite {
  const c = canvas(size + 2, size + 2)
  const x = c.getContext('2d')!
  const r = size / 2
  const inside = (px: number, py: number) => Math.abs(px + 0.5 - r) * 1.15 + Math.abs(py + 0.5 - r) <= r
  for (let py = -1; py <= size; py++)
    for (let px = -1; px <= size; px++) {
      if (inside(px, py)) {
        const dx = px + 0.5 - r
        const dy = py + 0.5 - r
        let i = dx < 0 ? (dy < 0 ? 3 : 1) : dy < 0 ? 2 : 0
        if (Math.abs(dx) < 0.7 && dy < 0) i = 3
        if (Math.abs(dy) < 0.7) i = Math.max(0, i - 1)
        // Dithered inner glow towards the middle
        if (Math.abs(dx) + Math.abs(dy) < r * 0.45 && bayer(px, py) < 0.5) i = Math.min(3, i + 1)
        x.fillStyle = ramp[i]
        x.fillRect(px + 1, py + 1, 1, 1)
      } else if (inside(px - 1, py) || inside(px + 1, py) || inside(px, py - 1) || inside(px, py + 1)) {
        x.fillStyle = OUTLINE
        x.fillRect(px + 1, py + 1, 1, 1)
      }
    }
  return fromCanvas(c)
}

/** The glowing orb of a clone: bright core, coloured ring, dithered halo. */
function orb(color: string, core: string, bright: boolean): Sprite {
  const n = 11
  const c = canvas(n, n)
  const x = c.getContext('2d')!
  const r0 = (n - 1) / 2
  for (let py = 0; py < n; py++)
    for (let px = 0; px < n; px++) {
      const d = Math.hypot(px - r0, py - r0)
      let col: string | null = null
      if (d < 1.6) col = '#ffffff'
      else if (d < 2.8) col = core
      else if (d < 3.9) col = color
      else if (d < 5.2 && bayer(px, py) < (bright ? 0.5 : 0.25)) col = color
      if (col) {
        x.fillStyle = col
        x.fillRect(px, py, 1, 1)
      }
    }
  return fromCanvas(c)
}

// ---------------------------------------------------------------- the boss

/**
 * The boss, Frostvalen: a mechanical whale facing left. The body is shaded like a lit sphere
 * with ordered dithering; the lower jaw is a separate sprite so the mouth can open and show the
 * ice teeth and the core. The whale's centre is at BOSS_ORIGIN inside the body canvas.
 */
export const BOSS_ORIGIN = { x: 52, y: 30 }

const HULL = ['#05060c', '#0d1020', '#171c33', '#232c4a', '#33406a', '#4c5c8c', '#7486b4', '#a6b6da']

/** Light on a curved surface: 0..1 from a surface normal, light from the top left. */
function lit(nx: number, ny: number) {
  const nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny))
  const l = [-0.45, -0.65, 0.62]
  return Math.max(0, nx * l[0] + ny * l[1] + nz * l[2])
}

function hull(v: number, x: number, y: number) {
  const k = v * (HULL.length - 1) + (bayer(x, y) - 0.5)
  return HULL[Math.max(0, Math.min(HULL.length - 1, Math.round(k)))]
}

function bossBody(): Sprite {
  const c = canvas(124, 62)
  const x = c.getContext('2d')!
  const ox = BOSS_ORIGIN.x
  const oy = BOSS_ORIGIN.y
  const px = (X: number, Y: number, col: string) => {
    x.fillStyle = col
    x.fillRect(ox + X, oy + Y, 1, 1)
  }
  const solid = new Set<string>()
  const put = (X: number, Y: number, col: string) => {
    solid.add(`${X},${Y}`)
    px(X, Y, col)
  }
  // Tail stock and flukes
  for (let i = 0; i < 30; i++) {
    const w = 3 + (i / 30) * 2.5
    for (let k = -Math.round(w); k <= Math.round(w); k++) put(40 + i, k, hull(lit(0, k / (w + 1)) * 0.75, 40 + i, k))
  }
  for (let i = 0; i < 22; i++) {
    const spread = Math.round((i / 22) ** 1.6 * 24)
    for (let k = 0; k < 4 - i / 8; k++) {
      put(52 + i, -spread - k + 2, hull(0.55 - i / 60, 52 + i, -spread - k))
      put(52 + i, spread + k - 2, hull(0.3 - i / 80, 52 + i, spread + k))
    }
  }
  // Body
  for (let Y = -24; Y <= 24; Y++)
    for (let X = -48; X <= 48; X++) {
      const nx = X / 48
      const ny = Y / 24
      if (nx * nx + ny * ny > 1) continue
      let v = lit(nx * 0.9, ny)
      if (Y > 7 && (Y - 7) % 3 === 0) v *= 0.7 // throat grooves
      if ((X + 48) % 16 === 0 && Y > -21 && Y < 6) v *= 0.55 // plate seams
      if (Y === -14 && X > -40 && X < 38) v *= 0.6
      put(X, Y, hull(v, X, Y))
    }
  // Rivets along the seam
  for (let X = -36; X <= 36; X += 6) px(X, -13, HULL[6])
  // Pectoral fin
  for (let i = 0; i < 12; i++) for (let k = 0; k <= i / 2; k++) put(2 + k + i, 15 + i, hull(0.28 - i / 50, k, i))
  // Blowhole
  for (let X = 1; X <= 7; X++) px(X, -24, HULL[0])
  for (let X = 2; X <= 6; X++) px(X, -23, HULL[1])
  // Eye socket (the eye itself glows and is drawn live)
  for (let Y = -11; Y <= -5; Y++) for (let X = -38; X <= -31; X++) if (Math.hypot(X + 34.5, Y + 8) < 3.8) px(X, Y, HULL[0])
  // Mouth cut: the jaw sprite covers it
  for (let Y = 4; Y <= 17; Y++) for (let X = -49; X <= -20; X++) solid.delete(`${X},${Y}`), x.clearRect(ox + X, oy + Y, 1, 1)
  for (let X = -46; X <= -20; X++) px(X, 3, HULL[1])
  // Outline
  x.fillStyle = OUTLINE
  for (let Y = -30; Y <= 30; Y++)
    for (let X = -52; X <= 71; X++) {
      if (solid.has(`${X},${Y}`)) continue
      if (solid.has(`${X - 1},${Y}`) || solid.has(`${X + 1},${Y}`) || solid.has(`${X},${Y - 1}`) || solid.has(`${X},${Y + 1}`))
        x.fillRect(ox + X, oy + Y, 1, 1)
    }
  return fromCanvas(c)
}

function bossJaw(): Sprite {
  const c = canvas(31, 14)
  const x = c.getContext('2d')!
  for (let Y = 0; Y < 14; Y++)
    for (let X = 0; X < 31; X++) {
      const fx = X / 31
      const bottom = 13 - Math.round((1 - fx) ** 2 * 7)
      if (Y > bottom) continue
      let col: string
      if (Y === bottom || X === 0) col = OUTLINE
      else if (Y === 0) col = HULL[6]
      else {
        let v = 0.55 - (Y / bottom) * 0.45
        if (Y % 3 === 0) v *= 0.7
        col = hull(v, X, Y)
      }
      x.fillStyle = col
      x.fillRect(X, Y, 1, 1)
    }
  return fromCanvas(c)
}

// ---------------------------------------------------------------- backgrounds

function hash2(x: number, y: number, seed: number) {
  let h = (x * 374761393 + y * 668265263 + seed * 2147483647) | 0
  h = (h ^ (h >>> 13)) * 1274126177
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Smooth 2D value noise, tiling every `period` cells horizontally. */
function vnoise(x: number, y: number, seed: number, period: number) {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const fx = x - xi
  const fy = y - yi
  const s = (t: number) => t * t * (3 - 2 * t)
  const h = (a: number, b: number) => hash2(((a % period) + period) % period, b, seed)
  const top = h(xi, yi) + (h(xi + 1, yi) - h(xi, yi)) * s(fx)
  const bot = h(xi, yi + 1) + (h(xi + 1, yi + 1) - h(xi, yi + 1)) * s(fx)
  return top + (bot - top) * s(fy)
}

function fbm(x: number, y: number, seed: number, period: number) {
  return (vnoise(x, y, seed, period) * 0.6 + vnoise(x * 2, y * 2, seed + 1, period * 2) * 0.28 + vnoise(x * 4, y * 4, seed + 2, period * 4) * 0.12)
}

const SKY = ['#04050c', '#070912', '#0a0d1c', '#0d1226', '#111830']

function sky(w: number, h: number) {
  const c = canvas(w, h)
  const x = c.getContext('2d')!
  for (let y = 0; y < h; y++)
    for (let px = 0; px < w; px++) {
      const k = (y / h) * (SKY.length - 1) + bayer(px, y) - 0.5
      x.fillStyle = SKY[Math.max(0, Math.min(SKY.length - 1, Math.round(k)))]
      x.fillRect(px, y, 1, 1)
    }
  return c
}

/** Faint violet clouds behind the stars, 512 px wide and seamless. */
function nebula(h: number) {
  const w = 512
  const c = canvas(w, h)
  const x = c.getContext('2d')!
  const cols = ['#0e0a1e', '#150d2a', '#1d1036', '#26133f']
  for (let y = 0; y < h; y++)
    for (let px = 0; px < w; px++) {
      const n = fbm(px / 64, y / 48, 5, 8) * 1.25 - 0.45 - (y / h) * 0.2
      const k = n * 5 + bayer(px, y) - 0.5
      if (k < 1) continue
      x.fillStyle = cols[Math.min(cols.length - 1, Math.floor(k) - 1)]
      x.fillRect(px, y, 1, 1)
    }
  return c
}

/** A seamless mountain range silhouette with lit ridges and a little snow. */
function range(h: number, seed: number, base: number, amp: number, cols: string[]) {
  const w = 512
  const c = canvas(w, h)
  const x = c.getContext('2d')!
  const height = (px: number) => base + amp * fbm(px / 48, 0.5, seed, w / 48) ** 1.3
  for (let px = 0; px < w; px++) {
    const top = Math.round(h - height(px))
    const slope = height(px) - height((px + 1) % w)
    for (let y = top; y < h; y++) {
      const d = y - top
      let i = 0
      if (d === 0) i = 3
      else if (d < 5 && slope > 0.1 && bayer(px, y) < 0.6) i = 2
      else if (d < 12 && bayer(px, y) < 0.35 - d / 40) i = 1
      if (d < 2 && top < h - base - amp * 0.55) i = 4 // snow on the high peaks
      x.fillStyle = cols[i]
      x.fillRect(px, y, 1, 1)
    }
  }
  return c
}

// ---------------------------------------------------------------- terrain

const ROCK = ['#03060f', '#050a1a', '#081024', '#0b1630', '#0f1e3e', '#14284e', '#1b3460', '#244476', '#30588f', '#4270ac', '#5e90cc']
const SNOW = ['#4a6ea4', '#7ea6dc', '#b8d4f4', '#eaf4ff']
const ICICLE = ['#2e568e', '#5e90cc', '#a8ccf0', '#eaf4ff']

const rgb = (hex: string) => [parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16)]

/**
 * Paints the whole stage's terrain once into one long canvas, pixel by pixel. Slopes facing the
 * light (top left) are lit and the others fall into shadow; snow settles thicker on flat
 * ground; the ice is layered roughly along the surface and darkens with depth; icicles hang
 * from the ceilings. `ceil` and `floor` are the same per-column heights the game collides with.
 */
export function terrainStrip(ceil: Int16Array, floor: Int16Array, col: number, h: number): HTMLCanvasElement {
  const w = ceil.length * col
  const c = canvas(w, h)
  const ctx = c.getContext('2d')!
  const img = ctx.createImageData(w, h)
  const d = img.data
  const rock = ROCK.map(rgb)
  const snow = SNOW.map(rgb)
  const icicle = ICICLE.map(rgb)
  const ink = rgb(OUTLINE)
  const set = (x: number, y: number, c3: number[]) => {
    if (y < 0 || y >= h) return
    const i = (y * w + x) * 4
    d[i] = c3[0]
    d[i + 1] = c3[1]
    d[i + 2] = c3[2]
    d[i + 3] = 255
  }
  const at = (arr: Int16Array, x: number) => arr[Math.max(0, Math.min(arr.length - 1, Math.floor(x / col)))]
  const tone = (v: number, x: number, y: number) => rock[Math.max(0, Math.min(rock.length - 1, Math.round(v * (rock.length - 1) + bayer(x, y) - 0.5)))]
  const BIG = 1 << 20

  for (let x = 0; x < w; x++) {
    // ---- floor
    const f = at(floor, x)
    if (f < h) {
      // Slope over a wider window so the light changes smoothly; < 0 rises to the right: faces the light
      const slope = ((at(floor, x + 4) - at(floor, x - 4)) / 8) * 0.5 + ((at(floor, x + 12) - at(floor, x - 12)) / 24) * 0.5
      const light = Math.max(0, Math.min(1, 0.45 - slope * 1.3))
      const flat = Math.max(0, 1 - Math.abs(slope) * 1.8)
      const snowDepth = Math.round(flat * 3.6 + hash2(x >> 2, 0, 3) * 1.2)
      set(x, f - 1, ink)
      for (let y = f; y < h; y++) {
        const k = y - f
        if (k < snowDepth) {
          let i = k === 0 ? 3 : 2
          if (light < 0.35) i--
          if (k > 0 && bayer(x, y) < 0.35) i--
          if (k === 0 && hash2(x, y, 7) < 0.06) i = 3 // glints
          set(x, y, snow[Math.max(0, i)])
          continue
        }
        const below = k - snowDepth
        // Ice layers roughly follow the surface
        const strata = fbm(x / 46, (y - f * 0.7) / 5, 21, BIG)
        const crack = Math.abs(vnoise(x / 13, (y - f * 0.5) / 4, 33, BIG) - 0.5) < 0.018
        let v = (0.35 + light * 0.55) * Math.exp(-below / (7 + strata * 6)) + strata * 0.32 - below / 110 + 0.08
        if (below === 0) v += 0.25 * light + 0.08
        if (crack) v -= 0.22
        set(x, y, tone(v, x, y))
      }
    }
    // ---- ceiling
    const cc = at(ceil, x)
    if (cc > 0) {
      const slope = (at(ceil, x + 6) - at(ceil, x - 6)) / 12 // > 0 descends to the right: faces left, catches light
      const light = Math.max(0, Math.min(1, 0.3 + slope * 1.2))
      for (let y = 0; y < cc; y++) {
        const k = cc - 1 - y
        const strata = fbm(x / 46, (y - cc * 0.7) / 5, 44, BIG)
        let v = (0.2 + light * 0.45) * Math.exp(-k / 7) + strata * 0.3 - k / 120 + 0.06
        if (k === 0) v += 0.18
        set(x, y, tone(v, x, y))
      }
      // Icicles: tapered, a lit left side and a shaded right side
      const cell = x >> 2
      const r = hash2(cell, 1, 5)
      const flat = Math.abs(slope) < 0.6
      if (flat && r < 0.45) {
        const len = 2 + Math.floor(hash2(cell, 2, 5) * 9)
        const off = x & 3
        const width = len > 6 ? 3 : 2
        if (off < width) {
          const l = len - off * 2
          for (let k = 0; k < l; k++) {
            const t = k / l
            const i = off === 0 ? (t > 0.8 ? 3 : 2) : off === width - 1 ? 0 : 1
            set(x, cc + k, icicle[i])
          }
          set(x, cc + Math.max(0, l), ink)
        } else set(x, cc, ink)
      } else set(x, cc, ink)
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

// ---------------------------------------------------------------- the sprite set

export type Sprites = ReturnType<typeof makeSprites>

export function makeSprites() {
  const steel = { s: RAMPS.steel, g: RAMPS.gun }
  const red = { s: RAMPS.red, g: RAMPS.gun }
  const eye = { X: RAMPS.eye[1], E: '#ff8a3a', D: OUTLINE }
  const eyeRed = { X: '#ffe066', E: '#ff8a3a', D: OUTLINE }
  // Three frames per player: level, banking up, banking down
  const ships = PLAYER_COLORS.map((p) =>
    ([0, -1, 1] as const).map((dir) =>
      shaded(bank(SHIP, dir), {}, { ...p.hull, g: '#262c44', m: '#4a5272', l: '#8890ae', E: '#ff9a3a', e: '#ffe0a0', W: '#ffffff' }),
    ),
  )
  const fanFrames = (m: Record<string, Ramp>, f: Record<string, string>) =>
    [0, 1, 2, 3].map((i) => shaded(fanMask((i * Math.PI) / 8), m, f))
  const walker = (m: Record<string, Ramp>, f: Record<string, string>, flipY: boolean) =>
    WALKER_LEGS.map((legs) => shaded([...WALKER_BODY, ...legs], m, f, { flipY }))
  return {
    ships,
    orbs: PLAYER_COLORS.map((p) => [orb(p.a, p.glow, false), orb(p.glow, '#ffffff', true)]),
    fan: [fanFrames(steel, eye), fanFrames(red, eyeRed)],
    kastare: [shaded(KASTARE, steel, eye), shaded(KASTARE, red, eyeRed)],
    walker: [
      [walker(steel, eye, false), walker(steel, eye, true)],
      [walker(red, eyeRed, false), walker(red, eyeRed, true)],
    ],
    turret: [shaded(TURRET, steel, eye), shaded(TURRET, steel, eye, { flipY: true })],
    turretRed: [shaded(TURRET, red, eyeRed), shaded(TURRET, red, eyeRed, { flipY: true })],
    hatch: [shaded(HATCH, steel, eye), shaded(HATCH, steel, eye, { flipY: true })],
    drone: [shaded(DRONE, steel, eye), shaded(DRONE, red, eyeRed)],
    crystal: [crystal(RAMPS.ice), crystal(RAMPS.gold)],
    shard: [shaded(SHARD, { i: RAMPS.ice }), shaded(SHARD, { i: RAMPS.red })],
    chunk: [shaded(ballMask(7, 'i'), { i: RAMPS.ice }), shaded(ballMask(7, 'i'), { i: RAMPS.red })],
    capsule: [
      shaded(CAPSULE, { o: RAMPS.orange }, { K: '#6a2408' }),
      shaded(CAPSULE, { o: ['#8a3a08', '#f08a24', '#ffc860', '#ffffff'] }, { K: '#a84a10' }),
    ],
    boss: bossBody(),
    jaw: bossJaw(),
    sky: sky(256, 208),
    nebula: nebula(208),
    farRange: range(90, 3, 26, 50, ['#080c20', '#0b1028', '#0e1430', '#141c40', '#26305a']),
    nearRange: range(70, 8, 14, 46, ['#0a1128', '#0e1632', '#131d40', '#1c2a54', '#3a4a7c']),
  }
}
