import { createNoise3D } from '../noise'
import type { SceneContext, SceneDef } from '../types'
import { clamp, clear, fade, rand, rgba } from '../util'

const timeText = (d: Date) =>
  `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`

/**
 * Particle clock: a swarm settles into the current time. When the minute changes the
 * swarm bursts and re-forms as the new time. Between minutes the particles drift gently.
 */
export const clock: SceneDef = {
  id: 'clock',
  name: 'Klocka',
  create({ ctx, w, h, palette, pointer }: SceneContext) {
    const noise = createNoise3D()
    const gap = clamp(Math.round(Math.min(w, h) / 110), 3, 9)

    // Render the text off-screen and keep every `gap`-th filled pixel as a target.
    const targetsFor = (text: string) => {
      const c = document.createElement('canvas')
      c.width = Math.ceil(w)
      c.height = Math.ceil(h)
      const o = c.getContext('2d', { willReadFrequently: true })!
      let size = Math.min(h * 0.42, w * 0.3)
      o.font = `800 ${size}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`
      const tw = o.measureText(text).width
      if (tw > w * 0.86) {
        size *= (w * 0.86) / tw
        o.font = `800 ${size}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`
      }
      o.fillStyle = '#fff'
      o.textAlign = 'center'
      o.textBaseline = 'middle'
      o.fillText(text, w / 2, h / 2)
      const data = o.getImageData(0, 0, c.width, c.height).data
      const pts: number[] = []
      for (let y = 0; y < c.height; y += gap) {
        for (let x = 0; x < c.width; x += gap) {
          if (data[(x + y * c.width) * 4 + 3] > 128) pts.push(x + rand(-0.5, 0.5), y + rand(-0.5, 0.5))
        }
      }
      return pts
    }

    // Enough particles for the widest time, plus some free-floating dust.
    const probe = targetsFor('00:00').length / 2
    const n = Math.round(probe * 1.25 + 300)
    const x = new Float32Array(n)
    const y = new Float32Array(n)
    const vx = new Float32Array(n)
    const vy = new Float32Array(n)
    const tx = new Float32Array(n)
    const ty = new Float32Array(n)
    const bound = new Uint8Array(n)
    for (let i = 0; i < n; i++) {
      x[i] = Math.random() * w
      y[i] = Math.random() * h
    }

    let shown = ''
    const assign = (text: string) => {
      shown = text
      const pts = targetsFor(text)
      const m = pts.length / 2
      // Shuffle particle order so they cross over when forming new digits.
      const order = Array.from({ length: n }, (_, i) => i)
      for (let i = n - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1))
        ;[order[i], order[j]] = [order[j], order[i]]
      }
      for (let k = 0; k < n; k++) {
        const i = order[k]
        if (k < m) {
          tx[i] = pts[k * 2]
          ty[i] = pts[k * 2 + 1]
          bound[i] = 1
        } else {
          bound[i] = 0
        }
      }
    }

    const burst = () => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2
        const s = rand(4, 14)
        vx[i] += Math.cos(a) * s
        vy[i] += Math.sin(a) * s
      }
    }

    const colors = palette.colors.map((c) => rgba(c, 0.85))
    const k = colors.length
    const dot = Math.max(1.4, gap * 0.42)
    let holdUntil = 0
    assign(timeText(new Date()))
    clear(ctx, w, h, palette.bg)

    return {
      frame(dt, t) {
        const now = timeText(new Date())
        if (now !== shown) {
          burst()
          shown = now
          holdUntil = t + 1.1
        }
        if (holdUntil && t >= holdUntil) {
          holdUntil = 0
          assign(now)
        }
        const f = Math.min(dt * 60, 3)
        const free = holdUntil !== 0
        // Pointer: pushes particles aside (they spring back); held down it sucks them in.
        const P = pointer
        const R = Math.min(w, h) * 0.1
        for (let i = 0; i < n; i++) {
          // Gentle noise wobble for everyone; springs pull bound particles home.
          const nx = noise(x[i] * 0.004, y[i] * 0.004, t * 0.15)
          const ny = noise(x[i] * 0.004 + 50, y[i] * 0.004, t * 0.15)
          let ax = nx * 0.12
          let ay = ny * 0.12
          if (bound[i] && !free && !P.down) {
            ax += (tx[i] - x[i]) * 0.012
            ay += (ty[i] - y[i]) * 0.012
          }
          if (P.active) {
            const dx = x[i] - P.x
            const dy = y[i] - P.y
            const d2 = dx * dx + dy * dy
            if (P.down) {
              const d = Math.sqrt(d2) || 1
              // Pull plus a sideways component, so they orbit instead of collapsing to a dot.
              const s = Math.min(1.2, 400 / d)
              ax += (-dx / d - (dy / d) * 0.8) * s
              ay += (-dy / d + (dx / d) * 0.8) * s
            } else if (d2 < R * R) {
              const d = Math.sqrt(d2) || 1
              const s = (1 - d / R) * 0.7
              ax += (dx / d) * s
              ay += (dy / d) * s
            }
          }
          vx[i] = (vx[i] + ax * f) * Math.pow(free ? 0.96 : 0.86, f)
          vy[i] = (vy[i] + ay * f) * Math.pow(free ? 0.96 : 0.86, f)
          x[i] += vx[i] * f
          y[i] += vy[i] * f
          if (!bound[i] || free) {
            if (x[i] < 0) x[i] += w
            else if (x[i] > w) x[i] -= w
            if (y[i] < 0) y[i] += h
            else if (y[i] > h) y[i] -= h
          }
        }

        fade(ctx, w, h, palette.bg, 0.28)
        ctx.globalCompositeOperation = 'lighter'
        for (let c = 0; c < k; c++) {
          ctx.fillStyle = colors[c]
          ctx.beginPath()
          for (let i = 0; i < n; i++) {
            // Colour bands run left to right across the digits.
            if (clamp(Math.floor((x[i] / w) * k), 0, k - 1) !== c) continue
            const s = bound[i] ? dot : dot * 0.6
            ctx.rect(x[i] - s / 2, y[i] - s / 2, s, s)
          }
          ctx.fill()
        }
      },
    }
  },
}
