import type { SceneContext, SceneDef } from '../types'
import { clamp, clear, fade, pick, rand, rgba } from '../util'

type Vec = [number, number, number]

interface System {
  name: string
  /** Time step per integration step. */
  dt: number
  /** Index of the axis drawn as "up"; the camera turns around it. */
  up: 0 | 1 | 2
  start: Vec
  deriv(x: number, y: number, z: number, out: Vec): void
}

const SYSTEMS: System[] = [
  {
    name: 'Lorenz',
    dt: 0.004,
    up: 2,
    start: [0.1, 0, 0],
    deriv(x, y, z, o) {
      o[0] = 10 * (y - x)
      o[1] = x * (28 - z) - y
      o[2] = x * y - (8 / 3) * z
    },
  },
  {
    name: 'Aizawa',
    dt: 0.008,
    up: 2,
    start: [0.1, 0, 0],
    deriv(x, y, z, o) {
      o[0] = (z - 0.7) * x - 3.5 * y
      o[1] = 3.5 * x + (z - 0.7) * y
      o[2] = 0.6 + 0.95 * z - (z * z * z) / 3 - (x * x + y * y) * (1 + 0.25 * z) + 0.1 * z * x * x * x
    },
  },
  {
    name: 'Thomas',
    dt: 0.04,
    up: 2,
    start: [0.1, 0, 0],
    deriv(x, y, z, o) {
      const b = 0.208186
      o[0] = Math.sin(y) - b * x
      o[1] = Math.sin(z) - b * y
      o[2] = Math.sin(x) - b * z
    },
  },
  {
    name: 'Halvorsen',
    dt: 0.003,
    up: 1,
    start: [-1.48, -1.51, 2.04],
    deriv(x, y, z, o) {
      const a = 1.89
      o[0] = -a * x - 4 * y - 4 * z - y * y
      o[1] = -a * y - 4 * z - 4 * x - z * z
      o[2] = -a * z - 4 * x - 4 * y - x * x
    },
  },
  {
    name: 'Dadras',
    dt: 0.004,
    up: 2,
    start: [1, 1, 0],
    deriv(x, y, z, o) {
      o[0] = y - 3 * x + 2.7 * y * z
      o[1] = 1.7 * y - x * z + z
      o[2] = 2 * x * y - 9 * z
    },
  },
]

/**
 * Strange attractors: thousands of particles follow a chaotic system of three differential
 * equations. Each particle's path never repeats, yet together they trace a fixed shape,
 * which slowly turns in 3D. A random system is picked each time the scene starts.
 */
export const attractor: SceneDef = {
  id: 'attractor',
  name: 'Attraktor',
  create({ ctx, w, h, palette, pointer }: SceneContext) {
    const sys = pick(SYSTEMS)
    const d: Vec = [0, 0, 0]

    // Run one particle for a while to learn the shape, its centre and its size.
    const samples: Vec[] = []
    let [a, b, c] = sys.start
    const min: Vec = [Infinity, Infinity, Infinity]
    const max: Vec = [-Infinity, -Infinity, -Infinity]
    for (let s = 0; s < 40000; s++) {
      sys.deriv(a, b, c, d)
      a += d[0] * sys.dt
      b += d[1] * sys.dt
      c += d[2] * sys.dt
      if (s < 2000) continue
      if (s % 8 === 0) samples.push([a, b, c])
      const p: Vec = [a, b, c]
      for (let i = 0; i < 3; i++) {
        if (p[i] < min[i]) min[i] = p[i]
        if (p[i] > max[i]) max[i] = p[i]
      }
    }
    const mid: Vec = [(min[0] + max[0]) / 2, (min[1] + max[1]) / 2, (min[2] + max[2]) / 2]
    const ext = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]) / 2 || 1
    const zoom = (Math.min(w, h) * 0.46) / ext
    // Axis order so that `up` ends up as screen-y.
    const ax = sys.up === 2 ? [0, 1, 2] : sys.up === 1 ? [0, 2, 1] : [1, 2, 0]

    const n = Math.round(clamp((w * h) / 300, 3000, 7000))
    const P = new Float32Array(n * 3)
    const sx = new Float32Array(n)
    const sy = new Float32Array(n)
    const reset = (i: number) => {
      const s = pick(samples)
      P[i * 3] = s[0] + rand(-0.01, 0.01)
      P[i * 3 + 1] = s[1] + rand(-0.01, 0.01)
      P[i * 3 + 2] = s[2] + rand(-0.01, 0.01)
    }
    for (let i = 0; i < n; i++) reset(i)

    const colors = palette.colors.map((col) => rgba(col, 0.5))
    const k = colors.length
    const tilt = rand(0.25, 0.5)
    const spin = rand(0.05, 0.1) * (Math.random() < 0.5 ? -1 : 1)
    let cosT = Math.cos(tilt)
    let sinT = Math.sin(tilt)
    // Pointer steers the camera: x turns the shape, y tilts it. Kept where it was left.
    let yaw = 0
    let pitch = tilt
    const steps = 2
    let first = true

    const project = (i: number, cosA: number, sinA: number) => {
      const q = i * 3
      const X = (P[q + ax[0]] - mid[ax[0]]) * zoom
      const Y = (P[q + ax[1]] - mid[ax[1]]) * zoom
      const Z = (P[q + ax[2]] - mid[ax[2]]) * zoom
      // Turn around the vertical axis, then tilt towards the viewer.
      const x1 = X * cosA - Y * sinA
      const y1 = X * sinA + Y * cosA
      const up = Z * cosT - y1 * sinT
      return [w / 2 + x1, h / 2 - up] as const
    }

    clear(ctx, w, h, palette.bg)

    return {
      frame(dt, t) {
        if (pointer.active) {
          yaw += ((pointer.x / w - 0.5) * Math.PI * 1.6 - yaw) * 0.04
          pitch += ((pointer.y / h - 0.5) * 2.4 + 0.3 - pitch) * 0.04
          cosT = Math.cos(pitch)
          sinT = Math.sin(pitch)
          // Held down: knock particles off the attractor and watch them fall back into place.
          if (pointer.down) {
            for (let j = 0; j < n * 0.02; j++) {
              const q = Math.floor(Math.random() * n) * 3
              P[q] += rand(-0.5, 0.5) * ext
              P[q + 1] += rand(-0.5, 0.5) * ext
              P[q + 2] += rand(-0.5, 0.5) * ext
            }
          }
        }
        const angle = t * spin + yaw
        const cosA = Math.cos(angle)
        const sinA = Math.sin(angle)
        const step = sys.dt * clamp(dt * 60, 0.2, 2)
        for (let i = 0; i < n; i++) {
          const q = i * 3
          for (let s = 0; s < steps; s++) {
            sys.deriv(P[q], P[q + 1], P[q + 2], d)
            P[q] += d[0] * step
            P[q + 1] += d[1] * step
            P[q + 2] += d[2] * step
          }
          if (!Number.isFinite(P[q]) || Math.abs(P[q] - mid[0]) > ext * 4) reset(i)
        }

        fade(ctx, w, h, palette.bg, 0.1)
        ctx.globalCompositeOperation = 'lighter'
        ctx.lineWidth = 1.1
        for (let c = 0; c < k; c++) {
          ctx.strokeStyle = colors[c]
          ctx.beginPath()
          for (let i = c; i < n; i += k) {
            const [x, y] = project(i, cosA, sinA)
            if (!first) {
              const dx = x - sx[i]
              const dy = y - sy[i]
              // Skip the jump when a particle was reset.
              if (dx * dx + dy * dy < 900) {
                ctx.moveTo(sx[i], sy[i])
                ctx.lineTo(x, y)
              }
            }
            sx[i] = x
            sy[i] = y
          }
          ctx.stroke()
        }
        first = false
      },
    }
  },
}
