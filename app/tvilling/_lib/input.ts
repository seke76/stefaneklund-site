/*
 * Controls for two players at one keyboard, plus gamepads.
 *
 *   Player 1: W A S D to fly, F or Space to shoot, G or Left Shift for the power-up meter
 *   Player 2: arrow keys to fly, - (Swedish keyboard; / on US) or Right Ctrl to shoot,
 *             . or Right Shift for the power-up meter
 *   Enter starts, Esc or P pauses, M toggles sound.
 *
 * A gamepad belongs to nobody until someone presses a button on it; it then goes to the first
 * player who hasn't joined. Keys are read by physical position (KeyboardEvent.code), so the
 * layout doesn't matter except for the labels.
 */

import type { Buttons, PlayerId } from './types'

const KEYS: Record<keyof Buttons, string[]>[] = [
  {
    up: ['KeyW'],
    down: ['KeyS'],
    left: ['KeyA'],
    right: ['KeyD'],
    fire: ['KeyF', 'Space'],
    power: ['KeyG', 'ShiftLeft'],
  },
  {
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    fire: ['Slash', 'ControlRight', 'Numpad0'],
    power: ['Period', 'ShiftRight', 'NumpadDecimal'],
  },
]

const ALL_KEYS = new Set([...KEYS.flatMap((k) => Object.values(k).flat()), 'Enter', 'Escape', 'KeyP', 'KeyM'])

const empty = (): Buttons => ({ up: false, down: false, left: false, right: false, fire: false, power: false })

export class Input {
  private keys = new Set<string>()
  private keyHits = new Set<string>()
  /** Gamepad index owned by each player, or null. */
  padOf: (number | null)[] = [null, null]
  private padPrev = new Map<number, boolean[]>()
  /** Gamepads whose fire button was pressed this frame but that nobody owns. */
  freePadFire: number[] = []
  held: Buttons[] = [empty(), empty()]
  pressed: Buttons[] = [empty(), empty()]
  start = false
  pause = false
  mute = false
  /** Some key or button was pressed this frame (to unlock audio). */
  any = false
  private onDown = (e: KeyboardEvent) => {
    if (ALL_KEYS.has(e.code)) e.preventDefault()
    if (!e.repeat) this.keyHits.add(e.code)
    this.keys.add(e.code)
  }
  private onUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code)
  }
  private onBlur = () => this.keys.clear()

  constructor() {
    window.addEventListener('keydown', this.onDown)
    window.addEventListener('keyup', this.onUp)
    window.addEventListener('blur', this.onBlur)
  }

  dispose() {
    window.removeEventListener('keydown', this.onDown)
    window.removeEventListener('keyup', this.onUp)
    window.removeEventListener('blur', this.onBlur)
  }

  /** Assigns a free gamepad to a player. */
  claimPad(pad: number, player: PlayerId) {
    this.padOf[player] = pad
  }

  hasPads() {
    return (navigator.getGamepads?.() ?? []).some((p) => p)
  }

  /** Reads keyboard and gamepads; call once per game frame. */
  poll() {
    const pads = navigator.getGamepads?.() ?? []
    this.freePadFire = []
    this.any = this.keyHits.size > 0
    this.start = this.keyHits.has('Enter')
    this.pause = this.keyHits.has('Escape') || this.keyHits.has('KeyP')
    this.mute = this.keyHits.has('KeyM')

    for (let p = 0; p < 2; p++) {
      const k = KEYS[p]
      const b = empty()
      const hit = empty()
      for (const name of Object.keys(k) as (keyof Buttons)[]) {
        b[name] = k[name].some((c) => this.keys.has(c))
        hit[name] = k[name].some((c) => this.keyHits.has(c))
      }
      const padIndex = this.padOf[p]
      const pad = padIndex !== null ? pads[padIndex] : null
      if (pad) {
        const btn = (i: number) => !!pad.buttons[i]?.pressed
        const prev = this.padPrev.get(pad.index) ?? []
        const was = (i: number) => !!prev[i]
        const ax = pad.axes[0] ?? 0
        const ay = pad.axes[1] ?? 0
        b.up ||= btn(12) || ay < -0.4
        b.down ||= btn(13) || ay > 0.4
        b.left ||= btn(14) || ax < -0.4
        b.right ||= btn(15) || ax > 0.4
        b.fire ||= btn(0) || btn(2) || btn(7)
        b.power ||= btn(1) || btn(3) || btn(6)
        hit.fire ||= (btn(0) && !was(0)) || (btn(2) && !was(2)) || (btn(7) && !was(7))
        hit.power ||= (btn(1) && !was(1)) || (btn(3) && !was(3)) || (btn(6) && !was(6))
        if (btn(9) && !was(9)) this.pause = this.start = true
      }
      this.held[p] = b
      this.pressed[p] = hit
    }

    for (const pad of pads) {
      if (!pad) continue
      const now = pad.buttons.map((x) => x.pressed)
      const prev = this.padPrev.get(pad.index) ?? []
      if (now.some((v, i) => v && !prev[i])) this.any = true
      const owned = this.padOf.includes(pad.index)
      if (!owned && [0, 2, 9].some((i) => now[i] && !prev[i])) this.freePadFire.push(pad.index)
      this.padPrev.set(pad.index, now)
    }
    this.keyHits.clear()
  }
}
