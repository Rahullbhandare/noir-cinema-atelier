import type { RoomAnalysis, SpeakerNode } from './types'

/**
 * Real WebAudio HRTF 3D Spatializer ("Hear Your Room").
 * Positions each synthesized channel test tone at the speaker's exact 3D vector
 * relative to the Reference Seating Position (RSP) and fires a sync callback
 * so the 3D stage illuminates each speaker as it plays.
 */
export class AtmosAudioDemo {
  private ctx: AudioContext | null = null
  private timers: number[] = []
  private playing = false

  stop(onActive?: (id: string | null) => void) {
    this.playing = false
    for (const t of this.timers) window.clearTimeout(t)
    this.timers = []
    if (this.ctx) {
      void this.ctx.close().catch(() => undefined)
      this.ctx = null
    }
    onActive?.(null)
  }

  isPlaying() {
    return this.playing
  }

  start(
    analysis: RoomAnalysis,
    onActive: (speakerId: string | null, label?: string) => void,
    onFinished: () => void,
  ) {
    this.stop(onActive)
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AudioCtx) {
      onFinished()
      return
    }
    const ctx = new AudioCtx()
    this.ctx = ctx
    this.playing = true

    const order: SpeakerNode[] = [
      ...analysis.speakers.filter((s) => s.role === 'lcr'),
      ...analysis.speakers.filter((s) => s.role === 'surround'),
      ...analysis.speakers.filter((s) => s.role === 'height'),
      ...analysis.speakers.filter((s) => s.role === 'sub'),
    ]

    const stepMs = 560
    order.forEach((spk, idx) => {
      const id = window.setTimeout(() => {
        if (!this.playing || !this.ctx) return
        onActive(spk.id, `${spk.label} · ${spk.azimuthDeg}° az / ${spk.elevationDeg}° el`)
        this.playToneAt(this.ctx, spk, analysis.rspSeat)
      }, idx * stepMs)
      this.timers.push(id)
    })

    const endId = window.setTimeout(() => {
      this.stop(onActive)
      onFinished()
    }, order.length * stepMs + 420)
    this.timers.push(endId)
  }

  private playToneAt(ctx: AudioContext, spk: SpeakerNode, rsp: { x: number; y: number; z: number }) {
    const now = ctx.currentTime
    const panner = ctx.createPanner()
    panner.panningModel = 'HRTF'
    panner.distanceModel = 'inverse'
    panner.refDistance = 1.5
    panner.positionX.setValueAtTime(spk.x - rsp.x, now)
    panner.positionY.setValueAtTime(spk.z - rsp.z, now)
    panner.positionZ.setValueAtTime(spk.y - rsp.y, now)

    const gain = ctx.createGain()
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.exponentialRampToValueAtTime(spk.role === 'sub' ? 0.32 : 0.16, now + 0.05)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.46)

    const osc = ctx.createOscillator()
    const osc2 = ctx.createOscillator()

    if (spk.role === 'sub') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(56, now)
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.44)
      osc2.type = 'triangle'
      osc2.frequency.setValueAtTime(84, now)
    } else if (spk.role === 'height') {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(784, now) // G5 airy chime
      osc2.type = 'sine'
      osc2.frequency.setValueAtTime(1174.6, now) // D6 shimmer
    } else if (spk.role === 'lcr') {
      const f = spk.id === 'C' ? 392 : spk.id === 'FL' ? 329.6 : 440
      osc.type = 'triangle'
      osc.frequency.setValueAtTime(f, now)
      osc2.type = 'sine'
      osc2.frequency.setValueAtTime(f * 2, now)
    } else {
      osc.type = 'sine'
      osc.frequency.setValueAtTime(523.25, now)
      osc2.type = 'triangle'
      osc2.frequency.setValueAtTime(659.25, now)
    }

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(spk.role === 'sub' ? 140 : 2800, now)

    osc.connect(filter)
    osc2.connect(filter)
    filter.connect(gain)
    gain.connect(panner)
    panner.connect(ctx.destination)

    osc.start(now)
    osc2.start(now)
    osc.stop(now + 0.48)
    osc2.stop(now + 0.48)
  }
}
