import { createNoise3D } from '../noise'
import type { SceneContext, SceneDef } from '../types'
import { clamp, clear, fade, rand, rgba } from '../util'

/**
 * Flow field: particles follow the curl of a slowly changing noise field. Curl noise is
 * divergence-free, so particles neither bunch up nor thin out, and the picture never goes stale.
 */
export const flow: SceneDef = {
  id: 'flow',
  name: 'Flödesfält',
  create({ ctx, w, h, palette, pointer }: SceneContext) {
    const noise = createNoise3D()
    const n = Math.round(clamp((w * h) / 220, 2500, 10000))
    const x = new Float32Array(n)
    const y = new Float32Array(n)
    const life = new Float32Array(n)
    const colors = palette.colors.map((c) => rgba(c, 0.45))
    const k = colors.length
    // Field frequency and speed vary per run so each visit looks a little different.
    const scale = rand(0.0012, 0.0026)
    const speed = rand(1.4, 2.4)
    const drift = rand(0.04, 0.09)
    const eps = 0.01

    const spawn = (i: number) => {
      x[i] = Math.random() * w
      y[i] = Math.random() * h
      life[i] = rand(2, 8)
    }
    for (let i = 0; i < n; i++) {
      spawn(i)
      life[i] = rand(0, 8)
    }
    clear(ctx, w, h, palette.bg)

    return {
      frame(dt, t) {
        fade(ctx, w, h, palette.bg, 0.05)
        ctx.globalCompositeOperation = 'lighter'
        ctx.lineWidth = 1
        const z = t * drift
        const f = dt * 60 * speed
        const g = dt * 60
        // Pointer: a whirlpool that also drags particles along; held down it blows them away.
        const P = pointer
        const R = Math.min(w, h) * 0.25
        const live = P.active
        for (let c = 0; c < k; c++) {
          ctx.strokeStyle = colors[c]
          ctx.beginPath()
          for (let i = c; i < n; i += k) {
            const px = x[i]
            const py = y[i]
            const X = px * scale
            const Y = py * scale
            // Curl of a scalar field: v = (dN/dy, -dN/dx).
            const dy = (noise(X, Y + eps, z) - noise(X, Y - eps, z)) / (2 * eps)
            const dx = (noise(X + eps, Y, z) - noise(X - eps, Y, z)) / (2 * eps)
            let nx = px + dy * f
            let ny = py - dx * f
            if (live) {
              const ox = px - P.x
              const oy = py - P.y
              const d2 = ox * ox + oy * oy
              if (d2 < R * R) {
                const d = Math.sqrt(d2) || 1
                const s = 1 - d / R
                if (P.down) {
                  nx += (ox / d) * s * 10 * g
                  ny += (oy / d) * s * 10 * g
                } else {
                  nx += ((-oy / d) * 6 - (ox / d) * 1.2 + P.vx * 0.5) * s * g
                  ny += ((ox / d) * 6 - (oy / d) * 1.2 + P.vy * 0.5) * s * g
                }
              }
            }
            life[i] -= dt
            if (life[i] <= 0 || nx < 0 || nx > w || ny < 0 || ny > h) {
              spawn(i)
              continue
            }
            ctx.moveTo(px, py)
            ctx.lineTo(nx, ny)
            x[i] = nx
            y[i] = ny
          }
          ctx.stroke()
        }
      },
    }
  },
}
