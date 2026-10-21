import type { StageId } from './data'
import type { Settings } from './storage'

export type SoundEvent = 'select' | 'correct' | 'wrong' | 'key' | 'clear' | 'gameover' | 'warning' | 'jump' | 'platform'

class SoundManager {
  private context: AudioContext | null = null
  private bgmGain: GainNode | null = null
  private seGain: GainNode | null = null
  private drones: OscillatorNode[] = []
  private settings: Settings = { bgmVolume: 0.35, seVolume: 0.65 }

  setVolumes(settings: Settings) {
    this.settings = settings
    if (this.bgmGain) this.bgmGain.gain.value = settings.bgmVolume * 0.045
    if (this.seGain) this.seGain.gain.value = settings.seVolume * 0.15
  }

  private ready(): AudioContext | null {
    try {
      if (!this.context && typeof AudioContext !== 'undefined') {
        this.context = new AudioContext()
        this.bgmGain = this.context.createGain()
        this.seGain = this.context.createGain()
        this.bgmGain.connect(this.context.destination)
        this.seGain.connect(this.context.destination)
        this.setVolumes(this.settings)
      }
      if (this.context?.state === 'suspended') void this.context.resume().catch(() => {})
      return this.context
    } catch { return null }
  }

  startBgm(stage: StageId) {
    this.stopBgm()
    const context = this.ready()
    if (!context || !this.bgmGain) return
    const base = stage === 'mummy' ? 82.41 : stage === 'wall' ? 73.42 : stage === 'cave' ? 65.41 : 98
    for (const frequency of [base, base * 1.5]) {
      const oscillator = context.createOscillator()
      oscillator.type = 'sine'
      oscillator.frequency.value = frequency
      oscillator.connect(this.bgmGain)
      oscillator.start()
      this.drones.push(oscillator)
    }
  }

  stopBgm() {
    for (const oscillator of this.drones) {
      try { oscillator.stop(); oscillator.disconnect() } catch { /* already stopped */ }
    }
    this.drones = []
  }

  play(event: SoundEvent) {
    const context = this.ready()
    if (!context || !this.seGain || this.settings.seVolume === 0) return
    const notes: Record<SoundEvent, [number, number]> = {
      select: [420, 0.08], correct: [660, 0.18], wrong: [180, 0.24], key: [880, 0.35],
      clear: [740, 0.5], gameover: [145, 0.55], warning: [330, 0.25], jump: [500, 0.1], platform: [590, 0.22],
    }
    try {
      const [frequency, duration] = notes[event]
      const oscillator = context.createOscillator()
      const envelope = context.createGain()
      oscillator.type = event === 'wrong' || event === 'gameover' ? 'sawtooth' : 'sine'
      oscillator.frequency.setValueAtTime(frequency, context.currentTime)
      oscillator.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * (event === 'gameover' ? 0.45 : 1.18)), context.currentTime + duration)
      envelope.gain.setValueAtTime(0.0001, context.currentTime)
      envelope.gain.exponentialRampToValueAtTime(0.7, context.currentTime + 0.015)
      envelope.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration)
      oscillator.connect(envelope)
      envelope.connect(this.seGain)
      oscillator.start()
      oscillator.stop(context.currentTime + duration + 0.02)
      oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect() }
    } catch { /* sound is optional */ }
  }
}

export const soundManager = new SoundManager()
