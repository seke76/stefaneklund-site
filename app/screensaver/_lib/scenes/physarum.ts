import type { SceneContext, SceneDef } from '../types'
import { clamp, hexToRgb, rand } from '../util'

/**
 * Physarum (slime mould, after Jeff Jones 2010): tens of thousands of agents leave a scent
 * trail and steer towards the strongest scent ahead of them. The trail spreads and fades,
 * and the agents organise into networks that look like veins or mycelium.
 * Runs on a lower-resolution grid that is scaled up to the screen.
 */
export const physarum: SceneDef = {
  id: 'physarum',
  name: 'Slemmögel',
  create({ ctx, w, h, palette, pointer }: SceneContext) {
    // About 200k grid cells regardless of screen size (CPU-bound, so this sets the cost).
    const k = Math.max(1, Math.sqrt((w * h) / 200_000))
    const gw = Math.max(64, Math.round(w / k))
    const gh = Math.max(64, Math.round(h / k))
    const size = gw * gh
    let trail = new Float32Array(size)
    let tmp = new Float32Array(size)

    const n = Math.round(size * 0.14)
    const ax = new Float32Array(n)
    const ay = new Float32Array(n)
    const ah = new Float32Array(n)
    // Agents start scattered with random headings; a network condenses out of the noise.
    for (let i = 0; i < n; i++) {
      ax[i] = Math.random() * gw
      ay[i] = Math.random() * gh
      ah[i] = Math.random() * Math.PI * 2
    }

    const sensorDist = rand(8, 14)
    const deposit = 1
    const decay = 0.88
    // Share of the 3×3 blur mixed in each step; full blur makes the network coarsen too fast.
    const diffuse = 0.6
    // Agents re-seeded at random each step, so new branches keep growing out of the network.
    const reseed = Math.max(1, Math.round(n * 0.003))
    // Sensor angle slowly breathes, which keeps the network re-forming.
    const angleBase = rand(0.6, 0.85)
    const angleSwing = rand(0.12, 0.25)
    const period = rand(40, 70)

    // Colour lookup: background through the palette colours.
    const lut = new Uint32Array(256)
    const stops = [palette.bg, ...palette.colors.slice(0, 3), '#ffffff'].map(hexToRgb)
    for (let i = 0; i < 256; i++) {
      const v = (i / 255) * (stops.length - 1)
      const s = Math.min(stops.length - 2, Math.floor(v))
      const f = v - s
      const [r0, g0, b0] = stops[s]
      const [r1, g1, b1] = stops[s + 1]
      const R = r0 + (r1 - r0) * f
      const G = g0 + (g1 - g0) * f
      const B = b0 + (b1 - b0) * f
      lut[i] = (255 << 24) | (B << 16) | (G << 8) | R
    }

    const off = document.createElement('canvas')
    off.width = gw
    off.height = gh
    const octx = off.getContext('2d')!
    const img = octx.createImageData(gw, gh)
    const pix = new Uint32Array(img.data.buffer)

    const sense = (x: number, y: number, a: number) => {
      const sx = Math.round(x + Math.cos(a) * sensorDist)
      const sy = Math.round(y + Math.sin(a) * sensorDist)
      const xi = (sx + gw) % gw
      const yi = (sy + gh) % gh
      return trail[xi + yi * gw]
    }

    // Pointer: lays down scent the agents follow; held down it wipes the trail clean instead.
    const touch = () => {
      if (!pointer.active) return
      const cx = (pointer.x / w) * gw
      const cy = (pointer.y / h) * gh
      const r = Math.round((pointer.down ? 60 : 16) / k)
      for (let oy = -r; oy <= r; oy++) {
        for (let ox = -r; ox <= r; ox++) {
          const d2 = ox * ox + oy * oy
          if (d2 > r * r) continue
          const x = Math.round(cx + ox)
          const y = Math.round(cy + oy)
          if (x < 0 || y < 0 || x >= gw || y >= gh) continue
          const i = x + y * gw
          if (pointer.down) trail[i] = 0
          else trail[i] += 25 * (1 - d2 / (r * r))
        }
      }
      // Held down: agents inside the circle turn and flee, so the hole stays open.
      if (pointer.down) {
        for (let i = 0; i < n; i++) {
          const dx = ax[i] - cx
          const dy = ay[i] - cy
          if (dx * dx + dy * dy < r * r) ah[i] = Math.atan2(dy, dx)
        }
      }
    }

    const step = (t: number) => {
      touch()
      const sa = angleBase + Math.sin((t / period) * Math.PI * 2) * angleSwing
      const turn = sa
      for (let i = 0; i < n; i++) {
        const x = ax[i]
        const y = ay[i]
        let a = ah[i]
        const f = sense(x, y, a)
        const l = sense(x, y, a - sa)
        const rr = sense(x, y, a + sa)
        a += (Math.random() - 0.5) * 0.1
        if (f > l && f > rr) {
          // keep going
        } else if (f < l && f < rr) {
          a += Math.random() < 0.5 ? -turn : turn
        } else if (l > rr) {
          a -= turn
        } else if (rr > l) {
          a += turn
        }
        let nx = x + Math.cos(a)
        let ny = y + Math.sin(a)
        if (nx < 0) nx += gw
        else if (nx >= gw) nx -= gw
        if (ny < 0) ny += gh
        else if (ny >= gh) ny -= gh
        ax[i] = nx
        ay[i] = ny
        ah[i] = a
        trail[(nx | 0) + (ny | 0) * gw] += deposit
      }
      // Diffuse (3×3 mean, wrapping edges) and decay.
      for (let y = 0; y < gh; y++) {
        const ym = ((y - 1 + gh) % gh) * gw
        const y0 = y * gw
        const yp = ((y + 1) % gh) * gw
        for (let x = 0; x < gw; x++) {
          const xm = (x - 1 + gw) % gw
          const xp = (x + 1) % gw
          const s =
            trail[ym + xm] + trail[ym + x] + trail[ym + xp] +
            trail[y0 + xm] + trail[y0 + x] + trail[y0 + xp] +
            trail[yp + xm] + trail[yp + x] + trail[yp + xp]
          const v = trail[y0 + x]
          tmp[y0 + x] = (v + (s / 9 - v) * diffuse) * decay
        }
      }
      for (let r = 0; r < reseed; r++) {
        const i = Math.floor(Math.random() * n)
        ax[i] = Math.random() * gw
        ay[i] = Math.random() * gh
        ah[i] = Math.random() * Math.PI * 2
      }
      const swap = trail
      trail = tmp
      tmp = swap
    }

    return {
      frame(_dt, t) {
        step(t)
        // Brightness relative to the average trail, so the picture neither fades nor burns out.
        let sum = 0
        for (let i = 0; i < size; i++) sum += trail[i]
        const ref = (sum / size) * 4 + 1e-6
        for (let i = 0; i < size; i++) {
          // Soft curve so thin strands stay visible and dense nodes do not saturate at once.
          const v = trail[i] / ref
          pix[i] = lut[clamp(Math.round((v / (v + 0.6)) * 255), 0, 255)]
        }
        octx.putImageData(img, 0, 0)
        ctx.globalCompositeOperation = 'source-over'
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(off, 0, 0, w, h)
      },
    }
  },
}
