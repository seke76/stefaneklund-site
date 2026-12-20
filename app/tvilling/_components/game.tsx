'use client'

import { useEffect, useRef } from 'react'
import { beacon } from '@/components/PageView'
import { Game } from '../_lib/game'
import { makeSprites } from '../_lib/gfx'
import { render } from '../_lib/render'
import { sound } from '../_lib/sound'
import { H, W, type GameEvent } from '../_lib/types'

const BEACONS: Record<GameEvent, string> = { start: 'tv_start', start2p: 'tv_2p', boss: 'tv_boss' }

/** The full-screen canvas. Runs the game at a fixed 60 steps per second, whatever the screen's refresh rate. */
export default function TvillingGame() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current!
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = false
    const spr = makeSprites()
    const game = new Game()
    game.onEvent = (e) => beacon(BEACONS[e])
    // Lets automated tests reach the game state while developing
    if (process.env.NODE_ENV !== 'production') Object.assign(window, { __tv: game, __tvSprites: spr })
    const touchOnly = matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches

    // Largest whole-number scale that fits, for even pixels; smaller screens get a fractional fit
    const fit = () => {
      const s = Math.min(innerWidth / W, innerHeight / H)
      const k = s >= 2 ? Math.floor(s) : s
      canvas.style.width = `${Math.floor(W * k)}px`
      canvas.style.height = `${Math.floor(H * k)}px`
    }
    fit()
    addEventListener('resize', fit)

    const onVisibility = () => {
      if (document.hidden) game.pause()
    }
    document.addEventListener('visibilitychange', onVisibility)
    const onClick = () => sound.unlock()
    canvas.addEventListener('pointerdown', onClick)

    const step = 1000 / 60
    let last = performance.now()
    let acc = 0
    let raf = 0
    const tick = (now: number) => {
      acc += Math.min(250, now - last)
      last = now
      while (acc >= step) {
        game.update()
        acc -= step
      }
      render(ctx, game, spr, touchOnly)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      removeEventListener('resize', fit)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('pointerdown', onClick)
      game.dispose()
      sound.stopMusic()
    }
  }, [])

  return (
    <main className="tv-root">
      <canvas ref={ref} className="tv-canvas" width={W} height={H} aria-label="Tvillingstjärnan, ett rymdskjutarspel för en eller två spelare" />
    </main>
  )
}
