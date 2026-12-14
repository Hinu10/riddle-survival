import { useEffect, useRef, useState } from 'react'
import { soundManager, type SoundEvent } from './sound'

// ステージ開始のタイトルコール：部屋の名前 → ルール → 3・2・1・START。
// Space / Enter / クリックで飛ばせる。
export function StageIntro({ number, name, rule, accent, onDone }: { number: string; name: string; rule: string; accent: string; onDone: () => void }) {
  const [step, setStep] = useState(0) // 0: 名前, 1: 3, 2: 2, 3: 1, 4: START
  const done = useRef(false)
  const finish = useRef(onDone)
  finish.current = onDone

  useEffect(() => {
    soundManager.play('intro')
    const timers = [
      setTimeout(() => setStep(1), 2600),
      setTimeout(() => setStep(2), 3350),
      setTimeout(() => setStep(3), 4100),
      setTimeout(() => setStep(4), 4850),
      setTimeout(() => { if (!done.current) { done.current = true; finish.current() } }, 5450),
    ]
    return () => timers.forEach(clearTimeout)
  }, [])

  useEffect(() => {
    if (step >= 1 && step <= 3) soundManager.play('countdown')
    if (step === 4) soundManager.play('go')
  }, [step])

  useEffect(() => {
    const skip = (event: KeyboardEvent) => {
      if ((event.code === 'Space' || event.code === 'Enter') && !done.current) {
        event.preventDefault()
        done.current = true
        soundManager.play('go')
        finish.current()
      }
    }
    window.addEventListener('keydown', skip)
    return () => window.removeEventListener('keydown', skip)
  }, [])

  const skipByClick = () => {
    if (done.current) return
    done.current = true
    soundManager.play('go')
    finish.current()
  }

  return (
    <div className="stage-intro" style={{ '--accent': accent } as React.CSSProperties} onClick={skipByClick}>
      <div className="intro-beam" />
      {step === 0 ? <div className="intro-card" key="card">
        <span className="intro-number">TRIAL {number}</span>
        <h1 className="intro-name">{name}</h1>
        <i className="intro-rule-line" />
        <p className="intro-rule">{rule}</p>
      </div> : <div className="intro-count" key={step}>{step === 4 ? 'START' : 4 - step}</div>}
      <small className="intro-skip">Space / クリックでスキップ</small>
    </div>
  )
}

const CUES: Partial<Record<SoundEvent, { text: string; tone: string }>> = {
  correct: { text: '正解', tone: 'good' },
  wrong: { text: '不正解', tone: 'bad' },
  miss: { text: '失敗', tone: 'bad' },
  timeup: { text: 'TIME UP', tone: 'bad' },
}

// 効果音に合わせて、画面中央に正誤のテロップを一瞬出す。
export function CueTelop() {
  const [cue, setCue] = useState<{ text: string; tone: string; id: number } | null>(null)
  useEffect(() => {
    let id = 0
    let timer: ReturnType<typeof setTimeout> | null = null
    const off = soundManager.subscribe((event) => {
      const found = CUES[event]
      if (!found) return
      id += 1
      setCue({ ...found, id })
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => setCue(null), 900)
    })
    return () => { off(); if (timer) clearTimeout(timer) }
  }, [])
  if (!cue) return null
  return <>
    <div key={`flash-${cue.id}`} className={`cue-flash ${cue.tone}`} />
    <div key={cue.id} className={`cue-telop ${cue.tone}`} role="status">{cue.text}</div>
  </>
}
