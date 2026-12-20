/*
 * Sound effects and music made with the Web Audio API (no audio files). The music is a tiny
 * tracker with the old console line-up: a pulse lead, a quieter pulse for arpeggios, a
 * triangle bass and noise drums. All melodies are original.
 *
 * Browsers only allow sound after a key press or click, so audio starts on the first input.
 */

export type Sfx = 'shot' | 'laser' | 'bomb' | 'boom' | 'big' | 'capsule' | 'power' | 'deny' | 'die' | 'ping' | 'warn' | 'life' | 'join' | 'clear' | 'over'
export type SongId = 'title' | 'stage' | 'boss'

type Wave = 'sq12' | 'sq25' | 'sq50' | 'tri'

type Song = {
  bpm: number
  /** One token per 8th note: a note (E5, F#4), "-" holds the previous note, "." is a rest. */
  lead: string
  harm: string
  bass: string
  /** One character per 16th note: k = kick, s = snare, h = hi-hat, . = nothing. */
  drums: string
  leadWave: Wave
}

// Dark, minor-key themes. Title: D minor, slow. Stage: E minor with a Phrygian F. Boss: A minor,
// diminished and chromatic.
const SONGS: Record<SongId, Song> = {
  title: {
    bpm: 84,
    leadWave: 'sq50',
    lead: 'D5 - - - F5 - E5 D5 | D5 - - - C5 - Bb4 - | G4 - - - Bb4 - A4 G4 | E5 - - - C#5 - - . | D5 - - - A5 - G5 F5 | F5 - - - E5 - D5 - | D5 - Bb4 - G4 - Bb4 - | A4 - - - - - - .',
    harm: 'D3 F3 A3 F3 D3 F3 A3 F3 | Bb2 D3 F3 D3 Bb2 D3 F3 D3 | G2 Bb2 D3 Bb2 G2 Bb2 D3 Bb2 | A2 C#3 E3 C#3 A2 C#3 E3 C#3 | D3 F3 A3 F3 D3 F3 A3 F3 | Bb2 D3 F3 D3 Bb2 D3 F3 D3 | G2 Bb2 D3 Bb2 G2 Bb2 D3 Bb2 | A2 C#3 E3 C#3 A2 C#3 E3 C#3',
    bass: 'D2 - - - - - - - | Bb1 - - - - - - - | G1 - - - - - - - | A1 - - - - - - - | D2 - - - - - - - | Bb1 - - - - - - - | G1 - - - - - - - | A1 - - - - - - -',
    drums: 'k.......h...h...',
  },
  stage: {
    bpm: 138,
    leadWave: 'sq50',
    lead:
      'E5 - - B4 E5 F5 G5 - | F5 - E5 - C5 - A4 - | B4 - - E5 - G5 F5 E5 | F#5 - - - D5 - - . | E5 - - B4 E5 F5 G5 B5 | C6 - B5 - A5 - F5 - | G5 - F5 - E5 - C5 - | D#5 - - - B4 - - .',
    harm:
      'E3 G3 B3 G3 E3 G3 B3 G3 | F3 A3 C4 A3 F3 A3 C4 A3 | E3 G3 B3 G3 E3 G3 B3 G3 | D3 F#3 A3 F#3 D3 F#3 A3 F#3 | E3 G3 B3 G3 E3 G3 B3 G3 | F3 A3 C4 A3 F3 A3 C4 A3 | C3 E3 G3 E3 C3 E3 G3 E3 | B2 D#3 F#3 D#3 B2 D#3 F#3 D#3',
    bass:
      'E2 E2 E3 E2 E2 E3 E2 E3 | F2 F2 F3 F2 F2 F3 F2 F3 | E2 E2 E3 E2 E2 E3 E2 E3 | D2 D2 D3 D2 D2 D3 D2 D3 | E2 E2 E3 E2 E2 E3 E2 E3 | F2 F2 F3 F2 F2 F3 F2 F3 | C2 C2 C3 C2 C2 C3 C2 C3 | B1 B1 B2 B1 B1 B2 B1 B2',
    drums: 'k...s..hk.k.s.h.',
  },
  boss: {
    bpm: 156,
    leadWave: 'sq25',
    lead: 'A4 . C5 A4 Eb5 . D5 C5 | Bb4 . A4 . G#4 . A4 . | A4 . C5 A4 F5 . E5 Eb5 | D5 - C#5 - D5 - Eb5 -',
    harm: 'A3 C4 Eb4 F#4 A3 C4 Eb4 F#4 | G#3 B3 D4 F4 G#3 B3 D4 F4 | F3 A3 C4 Eb4 F3 A3 C4 Eb4 | E3 G#3 B3 D4 E3 G#3 B3 D4',
    bass: 'A2 A2 A3 A2 Bb2 A2 A3 A2 | E2 E2 E3 E2 F2 E2 E3 E2 | F2 F2 F3 F2 F#2 F2 F3 F2 | E2 E2 E3 E2 E2 E3 E2 E3',
    drums: 'k.k.s.k.kkk.s.kk',
  },
}

const NOTE: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const midi = (n: string) => {
  const m = /^([A-G])(#|b)?(-?\d)$/.exec(n)
  if (!m) return null
  return 12 * (Number(m[3]) + 1) + NOTE[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0)
}
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12)

type Track = { notes: (number | null)[]; lens: number[] }

/** Parses tokens into notes with their length in 8ths (null = rest or hold). */
function track(src: string): Track {
  const toks = src.split(/\s+/).filter((t) => t && t !== '|')
  const notes: (number | null)[] = []
  const lens: number[] = []
  toks.forEach((t, i) => {
    const m = midi(t)
    notes.push(m)
    let len = 1
    while (m !== null && toks[i + len] === '-') len++
    lens.push(len)
  })
  return { notes, lens }
}

class Sound {
  private ctx: AudioContext | null = null
  private master: GainNode | null = null
  private sfxBus: GainNode | null = null
  private musicBus: GainNode | null = null
  private leadBus: GainNode | null = null
  private echo: DelayNode | null = null
  private noiseBuf: AudioBuffer | null = null
  private waves = new Map<Wave, PeriodicWave>()
  muted = false
  private song: SongId | null = null
  private parsed: { lead: Track; harm: Track; bass: Track; drums: string; leadWave: Wave; bpm: number } | null = null
  private step = 0
  private nextTime = 0
  private timer: number | null = null

  constructor() {
    if (typeof localStorage !== 'undefined') this.muted = localStorage.getItem('tvilling:mute') === '1'
  }

  /** Creates or resumes the audio context; call from an input event. */
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!AC) return
      const c = new AC()
      this.ctx = c
      this.master = c.createGain()
      this.master.gain.value = this.muted ? 0 : 0.5
      this.master.connect(c.destination)
      this.sfxBus = c.createGain()
      this.sfxBus.gain.value = 0.55
      this.sfxBus.connect(this.master)
      // Music goes through a soft low-pass for a darker tone; the lead also gets a quiet echo.
      const tone = c.createBiquadFilter()
      tone.type = 'lowpass'
      tone.frequency.value = 2400
      tone.Q.value = 0.6
      tone.connect(this.master)
      this.musicBus = c.createGain()
      this.musicBus.gain.value = 0.32
      this.musicBus.connect(tone)
      this.leadBus = c.createGain()
      this.leadBus.connect(this.musicBus)
      this.echo = c.createDelay(1)
      this.echo.delayTime.value = 0.3
      const feedback = c.createGain()
      feedback.gain.value = 0.32
      const wet = c.createGain()
      wet.gain.value = 0.28
      this.leadBus.connect(this.echo)
      this.echo.connect(feedback).connect(this.echo)
      this.echo.connect(wet).connect(this.musicBus)
      const len = c.sampleRate
      this.noiseBuf = c.createBuffer(1, len, c.sampleRate)
      const d = this.noiseBuf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume()
    if (this.song && this.timer === null) this.startScheduler()
  }

  toggleMute() {
    this.muted = !this.muted
    localStorage.setItem('tvilling:mute', this.muted ? '1' : '0')
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.5, this.ctx.currentTime, 0.02)
  }

  dispose() {
    this.stopMusic()
    void this.ctx?.close()
    this.ctx = null
  }

  private wave(w: Wave): PeriodicWave | null {
    if (!this.ctx || w === 'tri') return null
    let pw = this.waves.get(w)
    if (!pw) {
      const duty = w === 'sq12' ? 0.125 : w === 'sq25' ? 0.25 : 0.5
      const n = 40
      const real = new Float32Array(n)
      const imag = new Float32Array(n)
      for (let k = 1; k < n; k++) real[k] = (2 / (k * Math.PI)) * Math.sin(k * Math.PI * duty)
      pw = this.ctx.createPeriodicWave(real, imag)
      this.waves.set(w, pw)
    }
    return pw
  }

  private tone(m: number, at: number, dur: number, w: Wave, vol: number, out: AudioNode, slideTo?: number, vibrato = 0) {
    const c = this.ctx!
    const o = c.createOscillator()
    const g = c.createGain()
    const pw = this.wave(w)
    if (pw) o.setPeriodicWave(pw)
    else o.type = 'triangle'
    o.frequency.setValueAtTime(hz(m), at)
    if (slideTo !== undefined) o.frequency.exponentialRampToValueAtTime(hz(slideTo), at + dur)
    if (vibrato && dur > 0.3) {
      // Slow, late vibrato on held notes
      const lfo = c.createOscillator()
      const depth = c.createGain()
      lfo.frequency.value = 5
      depth.gain.setValueAtTime(0, at)
      depth.gain.linearRampToValueAtTime(vibrato, at + Math.min(0.4, dur * 0.6))
      lfo.connect(depth).connect(o.detune)
      lfo.start(at)
      lfo.stop(at + dur + 0.05)
    }
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(vol, at + 0.006)
    g.gain.setValueAtTime(vol, at + dur * 0.6)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g).connect(out)
    o.start(at)
    o.stop(at + dur + 0.02)
  }

  private noise(at: number, dur: number, vol: number, out: AudioNode, freq = 4000, endFreq?: number) {
    const c = this.ctx!
    const s = c.createBufferSource()
    s.buffer = this.noiseBuf
    const f = c.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.setValueAtTime(freq, at)
    if (endFreq) f.frequency.exponentialRampToValueAtTime(endFreq, at + dur)
    const g = c.createGain()
    g.gain.setValueAtTime(vol, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    s.connect(f).connect(g).connect(out)
    s.start(at, Math.random() * 0.5)
    s.stop(at + dur + 0.02)
  }

  play(name: Sfx) {
    const c = this.ctx
    if (!c || !this.sfxBus || this.muted) return
    const t = c.currentTime + 0.005
    const o = this.sfxBus
    switch (name) {
      case 'shot':
        this.tone(88, t, 0.06, 'sq50', 0.12, o, 76)
        break
      case 'laser':
        this.tone(96, t, 0.09, 'sq12', 0.12, o, 88)
        break
      case 'bomb':
        this.tone(60, t, 0.1, 'tri', 0.25, o, 48)
        break
      case 'boom':
        this.noise(t, 0.28, 0.5, o, 3000, 200)
        break
      case 'big':
        this.noise(t, 0.9, 0.7, o, 2500, 80)
        this.tone(40, t, 0.6, 'tri', 0.5, o, 28)
        break
      case 'capsule':
        ;[76, 79, 83, 88].forEach((m, i) => this.tone(m, t + i * 0.04, 0.05, 'sq25', 0.14, o))
        break
      case 'power':
        this.tone(64, t, 0.22, 'sq50', 0.13, o, 88)
        this.tone(76, t + 0.05, 0.2, 'sq25', 0.08, o, 100)
        break
      case 'deny':
        this.tone(45, t, 0.12, 'sq50', 0.12, o)
        break
      case 'die':
        this.noise(t, 1.0, 0.7, o, 3000, 100)
        this.tone(72, t, 0.7, 'sq50', 0.15, o, 36)
        break
      case 'ping':
        this.tone(96, t, 0.07, 'tri', 0.3, o, 100)
        break
      case 'warn':
        for (let i = 0; i < 6; i++) this.tone(i % 2 ? 69 : 74, t + i * 0.22, 0.2, 'sq50', 0.13, o)
        break
      case 'life':
        ;[72, 76, 79, 84, 79, 84].forEach((m, i) => this.tone(m, t + i * 0.07, 0.08, 'sq25', 0.14, o))
        break
      case 'join':
        ;[67, 74, 79].forEach((m, i) => this.tone(m, t + i * 0.05, 0.07, 'sq50', 0.12, o))
        break
      case 'clear':
        ;[
          [64, 0, 0.12],
          [67, 0.12, 0.12],
          [71, 0.24, 0.12],
          [76, 0.36, 0.36],
          [74, 0.72, 0.12],
          [76, 0.84, 0.12],
          [79, 0.96, 0.7],
        ].forEach(([m, d, l]) => {
          this.tone(m, t + d, l, 'sq50', 0.14, o)
          this.tone(m - 12, t + d, l, 'tri', 0.3, o)
        })
        break
      case 'over':
        ;[
          [71, 0, 0.3],
          [67, 0.3, 0.3],
          [64, 0.6, 0.3],
          [59, 0.9, 0.9],
        ].forEach(([m, d, l]) => {
          this.tone(m, t + d, l, 'sq25', 0.14, o)
          this.tone(m - 24, t + d, l, 'tri', 0.3, o)
        })
        break
    }
  }

  // ------------------------------------------------------------- music

  music(id: SongId | null) {
    if (id === this.song) return
    this.stopMusic()
    this.song = id
    if (!id) return
    const s = SONGS[id]
    this.parsed = { lead: track(s.lead), harm: track(s.harm), bass: track(s.bass), drums: s.drums, leadWave: s.leadWave, bpm: s.bpm }
    this.step = 0
    if (this.ctx) this.startScheduler()
  }

  private startScheduler() {
    if (!this.ctx) return
    this.nextTime = this.ctx.currentTime + 0.08
    if (this.echo && this.parsed) this.echo.delayTime.value = (60 / this.parsed.bpm / 4) * 3 // a dotted 8th
    this.timer = window.setInterval(() => this.schedule(), 25)
  }

  stopMusic() {
    if (this.timer !== null) window.clearInterval(this.timer)
    this.timer = null
    this.song = null
  }

  private schedule() {
    const c = this.ctx
    const p = this.parsed
    if (!c || !p || !this.musicBus) return
    const s16 = 60 / p.bpm / 4
    const len = p.lead.notes.length * 2
    while (this.nextTime < c.currentTime + 0.12) {
      const at = this.nextTime
      const i16 = this.step % len
      if (i16 % 2 === 0) {
        const i8 = i16 / 2
        const play = (tr: Track, w: Wave, vol: number, out: AudioNode, vib = 0) => {
          const m = tr.notes[i8 % tr.notes.length]
          if (m !== null) this.tone(m, at, tr.lens[i8 % tr.notes.length] * s16 * 2 * 0.92, w, vol, out, undefined, vib)
        }
        play(p.lead, p.leadWave, 0.14, this.leadBus!, 18)
        play(p.harm, 'sq12', 0.045, this.musicBus)
        play(p.bass, 'tri', 0.42, this.musicBus)
      }
      const d = p.drums[i16 % p.drums.length]
      if (d === 'k') {
        this.tone(40, at, 0.09, 'tri', 0.5, this.musicBus, 28)
      } else if (d === 's') this.noise(at, 0.12, 0.22, this.musicBus, 6000, 1500)
      else if (d === 'h') this.noise(at, 0.03, 0.06, this.musicBus, 9000)
      this.step++
      this.nextTime += s16
    }
  }
}

export const sound = new Sound()
