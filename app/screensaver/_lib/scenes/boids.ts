import type { SceneContext, SceneDef } from '../types'
import { clamp, clear, fade, rand, rgba } from '../util'

/**
 * Boids (Craig Reynolds, 1986): every bird follows three local rules – keep your distance,
 * fly the way your neighbours fly, and steer towards their centre. Flocks emerge on their own.
 * A few predators roam around and the flock scatters in front of them.
 */
export const boids: SceneDef = {
  id: 'boids',
  name: 'Fågelflock',
  create({ ctx, w, h, palette, pointer }: SceneContext) {
    const n = Math.round(clamp((w * h) / 2200, 300, 1000))
    const px = new Float32Array(n)
    const py = new Float32Array(n)
    const vx = new Float32Array(n)
    const vy = new Float32Array(n)
    const maxSpeed = 3.2
    const minSpeed = 1.6
    const maxForce = 0.08
    const sepR = 16
    const viewR = 46
    const fearR = 130

    for (let i = 0; i < n; i++) {
      px[i] = Math.random() * w
      py[i] = Math.random() * h
      const a = Math.random() * Math.PI * 2
      vx[i] = Math.cos(a) * 2
      vy[i] = Math.sin(a) * 2
    }

    // Predators wander between random targets.
    const preds = Array.from({ length: w * h > 1_500_000 ? 3 : 2 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: 0,
      vy: 0,
      tx: Math.random() * w,
      ty: Math.random() * h,
    }))

    // Spatial grid so each bird only checks nearby birds.
    const cell = viewR
    const cols = Math.ceil(w / cell)
    const rows = Math.ceil(h / cell)
    const head = new Int32Array(cols * rows)
    const next = new Int32Array(n)

    // Colour follows flight direction, so turning flocks shimmer.
    const colors = palette.colors.map((c) => rgba(c, 0.9))
    const k = colors.length
    const bucket: number[][] = colors.map(() => [])

    clear(ctx, w, h, palette.bg)

    return {
      frame(dt) {
        const f = dt * 60
        head.fill(-1)
        for (let i = 0; i < n; i++) {
          const c = clamp(Math.floor(px[i] / cell), 0, cols - 1) + clamp(Math.floor(py[i] / cell), 0, rows - 1) * cols
          next[i] = head[c]
          head[c] = i
        }

        for (const p of preds) {
          const dx = p.tx - p.x
          const dy = p.ty - p.y
          const d = Math.hypot(dx, dy)
          if (d < 60) {
            p.tx = rand(0.1, 0.9) * w
            p.ty = rand(0.1, 0.9) * h
          }
          p.vx += (dx / (d || 1)) * 0.05 * f
          p.vy += (dy / (d || 1)) * 0.05 * f
          const s = Math.hypot(p.vx, p.vy)
          if (s > 2.6) {
            p.vx = (p.vx / s) * 2.6
            p.vy = (p.vy / s) * 2.6
          }
          p.x += p.vx * f
          p.y += p.vy * f
        }

        for (let i = 0; i < n; i++) {
          const x = px[i]
          const y = py[i]
          let sx = 0, sy = 0, ax = 0, ay = 0, cx = 0, cy = 0, count = 0
          const gx = Math.floor(x / cell)
          const gy = Math.floor(y / cell)
          for (let oy = -1; oy <= 1; oy++) {
            const ry = gy + oy
            if (ry < 0 || ry >= rows) continue
            for (let ox = -1; ox <= 1; ox++) {
              const rx = gx + ox
              if (rx < 0 || rx >= cols) continue
              for (let j = head[rx + ry * cols]; j !== -1; j = next[j]) {
                if (j === i) continue
                const dx = px[j] - x
                const dy = py[j] - y
                const d2 = dx * dx + dy * dy
                if (d2 > viewR * viewR) continue
                count++
                ax += vx[j]
                ay += vy[j]
                cx += dx
                cy += dy
                if (d2 < sepR * sepR && d2 > 0) {
                  sx -= dx / d2
                  sy -= dy / d2
                }
              }
            }
          }
          let fx = 0, fy = 0
          if (count > 0) {
            fx += (ax / count - vx[i]) * 0.05 + (cx / count) * 0.0035 + sx * 1.4
            fy += (ay / count - vy[i]) * 0.05 + (cy / count) * 0.0035 + sy * 1.4
          }
          for (const p of preds) {
            const dx = x - p.x
            const dy = y - p.y
            const d2 = dx * dx + dy * dy
            if (d2 < fearR * fearR) {
              const d = Math.sqrt(d2) || 1
              const s = (1 - d / fearR) * 0.6
              fx += (dx / d) * s
              fy += (dy / d) * s
            }
          }
          // Pointer: another predator; held down it becomes food the flock swarms to.
          if (pointer.active) {
            const dx = x - pointer.x
            const dy = y - pointer.y
            const d2 = dx * dx + dy * dy
            if (pointer.down) {
              const d = Math.sqrt(d2) || 1
              fx -= (dx / d) * 0.12
              fy -= (dy / d) * 0.12
            } else if (d2 < fearR * fearR * 1.6) {
              const d = Math.sqrt(d2) || 1
              const s = (1 - d / (fearR * 1.26)) * 0.8
              fx += (dx / d) * s
              fy += (dy / d) * s
            }
          }
          const fm = Math.hypot(fx, fy)
          const lim = fm > maxForce * 4 ? (maxForce * 4) / fm : 1
          let nvx = vx[i] + fx * lim * f
          let nvy = vy[i] + fy * lim * f
          const s = Math.hypot(nvx, nvy) || 1
          const cs = clamp(s, minSpeed, maxSpeed) / s
          nvx *= cs
          nvy *= cs
          vx[i] = nvx
          vy[i] = nvy
          let nx = x + nvx * f
          let ny = y + nvy * f
          if (nx < 0) nx += w
          else if (nx >= w) nx -= w
          if (ny < 0) ny += h
          else if (ny >= h) ny -= h
          px[i] = nx
          py[i] = ny
        }

        for (const p of preds) {
          if (p.x < -50) p.x = w + 50
          if (p.x > w + 50) p.x = -50
          if (p.y < -50) p.y = h + 50
          if (p.y > h + 50) p.y = -50
        }

        fade(ctx, w, h, palette.bg, 0.22)
        ctx.globalCompositeOperation = 'lighter'
        ctx.lineWidth = 1.6
        ctx.lineCap = 'round'
        for (const b of bucket) b.length = 0
        for (let i = 0; i < n; i++) {
          const a = (Math.atan2(vy[i], vx[i]) + Math.PI) / (Math.PI * 2)
          bucket[Math.min(k - 1, Math.floor(a * k))].push(i)
        }
        for (let c = 0; c < k; c++) {
          ctx.strokeStyle = colors[c]
          ctx.beginPath()
          for (const i of bucket[c]) {
            ctx.moveTo(px[i], py[i])
            ctx.lineTo(px[i] - vx[i] * 2.4, py[i] - vy[i] * 2.4)
          }
          ctx.stroke()
        }
        ctx.fillStyle = 'rgba(255,255,255,0.85)'
        for (const p of preds) {
          ctx.beginPath()
          ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2)
          ctx.fill()
        }
      },
    }
  },
}
