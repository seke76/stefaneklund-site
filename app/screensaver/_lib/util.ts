import type { Palette } from './types'

export const PALETTES: Palette[] = [
  { id: 'aurora', name: 'Norrsken', bg: '#04070d', colors: ['#3ef0c2', '#3aa7ff', '#8a5cff', '#ff5ca8'] },
  { id: 'ember', name: 'Glöd', bg: '#0a0504', colors: ['#ff4d1a', '#ff9a3c', '#ffd36e', '#ff2e63'] },
  { id: 'ocean', name: 'Hav', bg: '#020a12', colors: ['#00d4ff', '#0077ff', '#7cf5ff', '#1de9b6'] },
  { id: 'neon', name: 'Neon', bg: '#07020d', colors: ['#ff00aa', '#00f0ff', '#faff00', '#7a00ff'] },
  { id: 'moon', name: 'Måne', bg: '#050506', colors: ['#ffffff', '#cfd8ff', '#9aa7c7'] },
  { id: 'forest', name: 'Skog', bg: '#030805', colors: ['#9cff57', '#3ddc84', '#f5ff8a', '#00b894'] },
  { id: 'sunset', name: 'Solnedgång', bg: '#0b0410', colors: ['#ff6b6b', '#feca57', '#ff9ff3', '#c56cf0'] },
]

export const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
export const rand = (lo = 0, hi = 1) => lo + Math.random() * (hi - lo)
export const pick = <T,>(a: readonly T[]): T => a[Math.floor(Math.random() * a.length)]

export function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

export const rgba = (hex: string, a: number) => {
  const [r, g, b] = hexToRgb(hex)
  return `rgba(${r},${g},${b},${a})`
}

/** Fades the previous frame towards the background, which leaves trails behind moving things. */
export function fade(ctx: CanvasRenderingContext2D, w: number, h: number, bg: string, alpha: number) {
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = rgba(bg, alpha)
  ctx.fillRect(0, 0, w, h)
}

/** Paints the whole canvas with the background, used when a scene starts. */
export function clear(ctx: CanvasRenderingContext2D, w: number, h: number, bg: string) {
  ctx.globalCompositeOperation = 'source-over'
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
}
