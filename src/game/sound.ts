import type { StageId } from './data'
import type { Settings } from './storage'

export type SoundEvent =
  | 'select' | 'correct' | 'wrong' | 'miss' | 'key' | 'clear' | 'gameover' | 'warning'
  | 'jump' | 'land' | 'dash' | 'platform' | 'tick' | 'countdown' | 'go' | 'timeup' | 'boom' | 'intro'

// テロップを出すべき効果音。画面側は subscribe で受け取る。
export type CueListener = (event: SoundEvent) => void

// ステージごとの曲の性格：根音（Hz）、テンポ（BPM）、ベースの刻み（半音）。
const BGM: Record<StageId, { root: number; bpm: number; riff: number[] }> = {
  mummy: { root: 55, bpm: 104, riff: [0, 0, 12, 0, 1, 0, 7, 6] },
  wall: { root: 49, bpm: 118, riff: [0, 0, 0, 3, 0, 0, 6, 5] },
  floor: { root: 58.27, bpm: 110, riff: [0, 7, 0, 8, 0, 7, 3, 1] },
  cave: { root: 43.65, bpm: 96, riff: [0, 0, 1, 0, 0, 0, 6, 0] },
}

class SoundManager {
  private context: AudioContext | null = null
  private bgmGain: GainNode | null = null
  private seGain: GainNode | null = null
  private noise: AudioBuffer | null = null
  private settings: Settings = { bgmVolume: 0.35, seVolume: 0.65 }
  private listeners = new Set<CueListener>()
  private timer: ReturnType<typeof setInterval> | null = null
  private pad: { stop: () => void } | null = null
  private stage: StageId | null = null
  private nextStep = 0
  private step = 0
  private urgency = 0

  subscribe(listener: CueListener) {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  setVolumes(settings: Settings) {
    this.settings = settings
    if (this.bgmGain) this.bgmGain.gain.value = settings.bgmVolume * 0.32
    if (this.seGain) this.seGain.gain.value = settings.seVolume * 0.42
  }

  // 0 = 通常、1 = 残りわずか。テンポと刻みの細かさが上がる。
  setUrgency(value: number) { this.urgency = Math.max(0, Math.min(1, value)) }

  private ready(): AudioContext | null {
    try {
      if (!this.context && typeof AudioContext !== 'undefined') {
        const context = new AudioContext()
        this.context = context
        const compressor = context.createDynamicsCompressor()
        compressor.threshold.value = -14
        compressor.ratio.value = 4
        compressor.connect(context.destination)
        this.bgmGain = context.createGain()
        this.seGain = context.createGain()
        this.bgmGain.connect(compressor)
        this.seGain.connect(compressor)
        const length = context.sampleRate
        this.noise = context.createBuffer(1, length, context.sampleRate)
        const data = this.noise.getChannelData(0)
        for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1
        this.setVolumes(this.settings)
      }
      if (this.context?.state === 'suspended') void this.context.resume().catch(() => {})
      return this.context
    } catch { return null }
  }

  // ---- 音の部品 ----
  private tone(out: AudioNode, { type = 'sine', freq, end, at, dur, gain = 0.5, attack = 0.008, filter }: {
    type?: OscillatorType; freq: number; end?: number; at: number; dur: number; gain?: number; attack?: number; filter?: number
  }) {
    const context = this.context!
    const oscillator = context.createOscillator()
    const envelope = context.createGain()
    oscillator.type = type
    oscillator.frequency.setValueAtTime(freq, at)
    if (end) oscillator.frequency.exponentialRampToValueAtTime(end, at + dur)
    envelope.gain.setValueAtTime(0.0001, at)
    envelope.gain.exponentialRampToValueAtTime(gain, at + attack)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    let node: AudioNode = oscillator
    if (filter) {
      const lowpass = context.createBiquadFilter()
      lowpass.type = 'lowpass'
      lowpass.frequency.value = filter
      oscillator.connect(lowpass)
      node = lowpass
    }
    node.connect(envelope)
    envelope.connect(out)
    oscillator.start(at)
    oscillator.stop(at + dur + 0.05)
    oscillator.onended = () => { oscillator.disconnect(); envelope.disconnect() }
  }

  private hiss(out: AudioNode, { at, dur, gain = 0.3, type = 'highpass', freq = 7000, q = 0.7 }: {
    at: number; dur: number; gain?: number; type?: BiquadFilterType; freq?: number; q?: number
  }) {
    const context = this.context!
    if (!this.noise) return
    const source = context.createBufferSource()
    source.buffer = this.noise
    const filter = context.createBiquadFilter()
    filter.type = type
    filter.frequency.value = freq
    filter.Q.value = q
    const envelope = context.createGain()
    envelope.gain.setValueAtTime(gain, at)
    envelope.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    source.connect(filter)
    filter.connect(envelope)
    envelope.connect(out)
    source.start(at, Math.random() * 0.5)
    source.stop(at + dur + 0.05)
    source.onended = () => { source.disconnect(); envelope.disconnect() }
  }

  // 和太鼓のような低い打音：沈む正弦波と、こもったノイズ。
  private drum(out: AudioNode, at: number, gain = 0.9) {
    this.tone(out, { freq: 120, end: 42, at, dur: 0.42, gain, attack: 0.003 })
    this.hiss(out, { at, dur: 0.12, gain: gain * 0.35, type: 'lowpass', freq: 900 })
  }

  // ---- BGM：先読みのステップシーケンサー ----
  startBgm(stage: StageId) {
    this.stopBgm()
    const context = this.ready()
    if (!context || !this.bgmGain) return
    this.stage = stage
    this.urgency = 0
    this.step = 0
    this.nextStep = context.currentTime + 0.1
    this.pad = this.startPad(BGM[stage].root)
    this.timer = setInterval(() => this.schedule(), 25)
  }

  private startPad(root: number) {
    const context = this.context!
    const gain = context.createGain()
    gain.gain.setValueAtTime(0.0001, context.currentTime)
    gain.gain.exponentialRampToValueAtTime(0.09, context.currentTime + 2.5)
    const filter = context.createBiquadFilter()
    filter.type = 'lowpass'
    filter.frequency.value = 520
    const lfo = context.createOscillator()
    const lfoGain = context.createGain()
    lfo.frequency.value = 0.11
    lfoGain.gain.value = 220
    lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)
    filter.connect(gain)
    gain.connect(this.bgmGain!)
    // 根音・短三度・増四度（不安な響き）を少しずらして重ねる。
    const oscillators = [1, 1.003, 1.189, 1.414, 2].map((ratio) => {
      const oscillator = context.createOscillator()
      oscillator.type = 'sawtooth'
      oscillator.frequency.value = root * 2 * ratio
      oscillator.connect(filter)
      oscillator.start()
      return oscillator
    })
    lfo.start()
    return {
      stop: () => {
        const now = context.currentTime
        gain.gain.cancelScheduledValues(now)
        gain.gain.setValueAtTime(gain.gain.value, now)
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4)
        for (const oscillator of [...oscillators, lfo]) oscillator.stop(now + 0.45)
      },
    }
  }

  private schedule() {
    const context = this.context
    if (!context || !this.stage || !this.bgmGain) return
    const { root, bpm, riff } = BGM[this.stage]
    const tempo = bpm * (1 + this.urgency * 0.28)
    const sixteenth = 60 / tempo / 4
    while (this.nextStep < context.currentTime + 0.12) {
      const at = this.nextStep
      const s = this.step % 32
      const out = this.bgmGain
      // 太鼓：1拍目と3拍目、小節の終わりに連打。
      if (s % 8 === 0 || s === 30 || (this.urgency > 0.5 && s % 4 === 0)) this.drum(out, at, s % 16 === 0 ? 0.85 : 0.6)
      // ハイハット：8分、残りわずかなら16分。
      if (s % 2 === 0 || this.urgency > 0.5) this.hiss(out, { at, dur: s % 4 === 2 ? 0.07 : 0.035, gain: s % 4 === 2 ? 0.09 : 0.05 })
      // ベースの刻み（8分）。
      if (s % 2 === 0) {
        const semitone = riff[(s / 2) % riff.length]
        this.tone(out, { type: 'sawtooth', freq: root * 2 ** (semitone / 12), at, dur: sixteenth * 1.7, gain: 0.32, attack: 0.004, filter: 380 + this.urgency * 500 })
      }
      // 2小節ごとに金属的な不協和のスタブ。
      if (s === 28) {
        for (const ratio of [4, 4 * 1.414, 4 * 1.059]) this.tone(out, { type: 'square', freq: root * ratio, at, dur: 0.5, gain: 0.05, filter: 1800 })
      }
      this.nextStep += sixteenth
      this.step += 1
    }
  }

  stopBgm() {
    if (this.timer) clearInterval(this.timer)
    this.timer = null
    this.pad?.stop()
    this.pad = null
    this.stage = null
  }

  // ---- 効果音 ----
  play(event: SoundEvent) {
    for (const listener of this.listeners) listener(event)
    const context = this.ready()
    if (!context || !this.seGain || this.settings.seVolume === 0) return
    const out = this.seGain
    const t = context.currentTime + 0.01
    try {
      switch (event) {
        case 'select':
          this.tone(out, { type: 'triangle', freq: 880, end: 1100, at: t, dur: 0.07, gain: 0.3 })
          break
        case 'correct':
          // ピンポン：高い音から少し低い音へ、鐘のような倍音を添える。
          this.tone(out, { freq: 1318.5, at: t, dur: 0.32, gain: 0.55 })
          this.tone(out, { freq: 2637, at: t, dur: 0.18, gain: 0.12 })
          this.tone(out, { freq: 1046.5, at: t + 0.16, dur: 0.6, gain: 0.55 })
          this.tone(out, { freq: 2093, at: t + 0.16, dur: 0.3, gain: 0.12 })
          break
        case 'wrong':
          // ブッブー：低く濁ったブザーを短く・長く。
          for (const [start, length] of [[0, 0.16], [0.22, 0.5]]) {
            this.tone(out, { type: 'square', freq: 146, at: t + start, dur: length, gain: 0.32, attack: 0.005, filter: 1400 })
            this.tone(out, { type: 'square', freq: 155, at: t + start, dur: length, gain: 0.26, attack: 0.005, filter: 1400 })
          }
          break
        case 'miss':
          this.drum(out, t, 0.7)
          this.tone(out, { type: 'sawtooth', freq: 220, end: 110, at: t + 0.05, dur: 0.4, gain: 0.18, filter: 900 })
          break
        case 'key':
          this.tone(out, { type: 'square', freq: 2400, end: 1800, at: t, dur: 0.06, gain: 0.12, filter: 5000 })
          this.hiss(out, { at: t, dur: 0.08, gain: 0.3, type: 'bandpass', freq: 3200, q: 4 })
          for (const [i, freq] of [1568, 2093, 2637].entries()) this.tone(out, { freq, at: t + 0.08 + i * 0.07, dur: 0.5, gain: 0.22 })
          break
        case 'clear':
          // 金管風のファンファーレ。
          for (const [i, freq] of [523.3, 659.3, 784, 1046.5].entries()) this.tone(out, { type: 'sawtooth', freq, at: t + i * 0.12, dur: 0.22, gain: 0.22, filter: 2600 })
          for (const freq of [523.3, 659.3, 784, 1046.5]) this.tone(out, { type: 'sawtooth', freq, at: t + 0.5, dur: 1.6, gain: 0.16, attack: 0.03, filter: 2200 })
          this.drum(out, t + 0.5, 0.8)
          this.hiss(out, { at: t + 0.5, dur: 1.4, gain: 0.12, freq: 8000 })
          break
        case 'gameover':
          this.drum(out, t, 1)
          this.hiss(out, { at: t, dur: 1.2, gain: 0.35, type: 'lowpass', freq: 400 })
          for (const [i, freq] of [311, 293.7, 277.2, 207.7].entries()) this.tone(out, { type: 'sawtooth', freq, at: t + 0.25 + i * 0.28, dur: i === 3 ? 1.4 : 0.3, gain: 0.18, filter: 1200 })
          break
        case 'warning':
          // 二音の警報を3回。
          for (let i = 0; i < 3; i += 1) {
            this.tone(out, { type: 'square', freq: 988, at: t + i * 0.36, dur: 0.17, gain: 0.16, filter: 3000 })
            this.tone(out, { type: 'square', freq: 740, at: t + i * 0.36 + 0.18, dur: 0.17, gain: 0.16, filter: 3000 })
          }
          break
        case 'tick':
          this.tone(out, { type: 'square', freq: 1760, at: t, dur: 0.05, gain: 0.18, filter: 4000 })
          this.hiss(out, { at: t, dur: 0.03, gain: 0.2, type: 'bandpass', freq: 2500, q: 6 })
          break
        case 'countdown':
          this.tone(out, { type: 'triangle', freq: 880, at: t, dur: 0.28, gain: 0.45 })
          this.drum(out, t, 0.5)
          break
        case 'go':
          this.tone(out, { type: 'triangle', freq: 1760, at: t, dur: 0.7, gain: 0.45 })
          this.tone(out, { type: 'sawtooth', freq: 880, at: t, dur: 0.5, gain: 0.12, filter: 2500 })
          this.drum(out, t, 1)
          break
        case 'timeup':
          this.tone(out, { type: 'square', freq: 660, at: t, dur: 1.1, gain: 0.22, filter: 2400 })
          this.tone(out, { type: 'square', freq: 667, at: t, dur: 1.1, gain: 0.18, filter: 2400 })
          this.drum(out, t, 0.9)
          break
        case 'boom':
          this.drum(out, t, 1)
          this.hiss(out, { at: t, dur: 0.9, gain: 0.4, type: 'lowpass', freq: 300 })
          break
        case 'intro':
          // 低いうなりが膨らんで、太鼓で締める。
          this.tone(out, { type: 'sawtooth', freq: 55, end: 110, at: t, dur: 1.3, gain: 0.16, attack: 0.9, filter: 600 })
          this.hiss(out, { at: t, dur: 1.3, gain: 0.08, type: 'bandpass', freq: 600, q: 0.5 })
          this.drum(out, t + 1.25, 1)
          break
        case 'jump':
          this.tone(out, { type: 'triangle', freq: 330, end: 660, at: t, dur: 0.12, gain: 0.25 })
          break
        case 'dash':
          // 踏み込みの砂ぼこり：ノイズを高い方へ掃く。
          this.hiss(out, { at: t, dur: 0.25, gain: 0.25, type: 'bandpass', freq: 900, q: 1.5 })
          this.tone(out, { type: 'triangle', freq: 180, end: 360, at: t, dur: 0.18, gain: 0.25 })
          break
        case 'land':
          this.tone(out, { freq: 140, end: 60, at: t, dur: 0.14, gain: 0.45, attack: 0.002 })
          this.hiss(out, { at: t, dur: 0.1, gain: 0.18, type: 'lowpass', freq: 1200 })
          break
        case 'platform':
          this.tone(out, { freq: 523.3, end: 1046.5, at: t, dur: 0.35, gain: 0.3 })
          this.hiss(out, { at: t, dur: 0.3, gain: 0.08, type: 'lowpass', freq: 600 })
          break
      }
    } catch { /* sound is optional */ }
  }
}

export const soundManager = new SoundManager()
