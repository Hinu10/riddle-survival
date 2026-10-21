import { useEffect, useRef, useState } from 'react'
import { GameCanvas, Hud, TempleRoom } from './components'
import { MummyFigure } from './MummyFigure'
import { MummyCoffin, coffinMotion } from './MummyCoffin'
import { judgeManyAnswer, pickMummyQuestion, type Ending } from './data'
import { soundManager } from './sound'

export type StageResult = { ending: Ending; correct: number; misses: number; elapsed: number; reason: string }

export function MummyStage({ onEnd, onExit }: { onEnd: (result: StageResult) => void; onExit: () => void }) {
  const [mummyQuestion] = useState(pickMummyQuestion)
  const [time, setTime] = useState(60)
  const [input, setInput] = useState('')
  const [found, setFound] = useState<string[]>([])
  const [misses, setMisses] = useState(0)
  const [feedback, setFeedback] = useState(`${mummyQuestion.noun}の名前を入力して Enter`)
  const [visualWrap, setVisualWrap] = useState(0)
  const [coffinProgress, setCoffinProgress] = useState(0)
  const [outcome, setOutcome] = useState<Ending | null>(null)
  const finished = useRef(false)
  const elapsed = useRef(0)
  const warned = useRef(false)
  const transition = useRef<ReturnType<typeof setTimeout> | null>(null)

  const finish = (result: StageResult) => {
    if (finished.current) return
    finished.current = true
    setOutcome(result.ending)
    setFeedback(result.ending === 'clear' ? '装置停止！ 包帯がほどける…' : '包帯に覆われた… 棺が閉まる')
    if (result.ending === 'gameover') setVisualWrap(1)
    transition.current = setTimeout(() => onEnd(result), result.ending === 'gameover' ? 4900 : 950)
  }

  useEffect(() => () => { if (transition.current) clearTimeout(transition.current) }, [])

  useEffect(() => {
    if (outcome !== 'clear') return
    let previous = performance.now()
    let frame = 0
    const reverse = (now: number) => {
      const dt = (now - previous) / 1000
      previous = now
      setVisualWrap((value) => Math.max(0.08, value - dt * 0.8))
      frame = requestAnimationFrame(reverse)
    }
    frame = requestAnimationFrame(reverse)
    return () => cancelAnimationFrame(frame)
  }, [outcome])

  useEffect(() => {
    if (outcome !== 'gameover') return
    const start = performance.now()
    let frame = 0
    const animate = (now: number) => {
      const progress = Math.min(1, (now - start) / 4300)
      setCoffinProgress(progress)
      if (progress < 1) frame = requestAnimationFrame(animate)
    }
    frame = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(frame)
  }, [outcome])

  useEffect(() => {
    let previous = performance.now()
    let frame = 0
    const tick = (now: number) => {
      if (finished.current) return
      const delta = Math.max(0, (now - previous) / 1000)
      previous = now
      elapsed.current += delta
      const remaining = Math.max(0, 60 - elapsed.current)
      setTime(remaining)
      setVisualWrap(1 - remaining / 60)
      if (remaining <= 5 && !warned.current) { warned.current = true; soundManager.play('warning') }
      if (remaining <= 0) {
        finish({ ending: 'gameover', correct: found.length, misses, elapsed: 60, reason: '包帯に飲み込まれた' })
        return
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [found.length, misses, onEnd])

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (finished.current) return
    const result = judgeManyAnswer(mummyQuestion, input, found)
    setInput('')
    if (result.kind === 'correct') {
      soundManager.play('correct')
      const next = [...found, result.label]
      setFound(next)
      setFeedback(`正解！ ${result.label} を確保`)
      if (next.length >= mummyQuestion.required) {
        finish({ ending: 'clear', correct: next.length, misses, elapsed: elapsed.current, reason: '装置を停止した' })
      }
    } else if (result.kind === 'duplicate') {
      setFeedback(`${result.label} は回答済み`)
    } else if (input.trim()) {
      soundManager.play('wrong')
      setMisses((value) => value + 1)
      setFeedback(`別の${mummyQuestion.noun}を考えよう`)
    }
  }

  return (
    <div className="play-screen">
      <div className="game-viewport">
        <GameCanvas camera={[0, 2.6, 6]} target={[0, 2.1, 0]}>
          <TempleRoom />
          <group position={[0, 0, -0.58]}>
            <mesh castShadow position={[0, 2.02, -0.35]}><boxGeometry args={[2.25, 4.04, 0.65]} /><meshStandardMaterial color="#756955" roughness={1} /></mesh>
            <mesh position={[0, 3.72, 0.08]}><torusGeometry args={[1.07, 0.17, 8, 24, Math.PI]} /><meshStandardMaterial color="#bd9f6e" metalness={0.35} roughness={0.7} /></mesh>
            {[-1.39, 1.39].map((side) => <group key={side} position={[side, 1.45, 0.45]}>
              <mesh castShadow><boxGeometry args={[0.35, 2.65, 0.42]} /><meshStandardMaterial color="#9c805c" metalness={0.18} roughness={0.78} /></mesh>
              <mesh position={[0, 0.42, 0.28]}><sphereGeometry args={[0.2, 16, 12]} /><meshStandardMaterial color="#d5b88c" metalness={0.25} /></mesh>
            </group>)}
          </group>
          <mesh castShadow position={[-2.05, 3.09, 0.68]} rotation={[0, 0, Math.PI / 2]}>
            <cylinderGeometry args={[0.45, 0.45, 0.72, 24]} />
            <meshStandardMaterial color="#e3d4b8" roughness={0.83} />
          </mesh>
          <mesh position={[-2.05, 3.09, 1.08]}>
            <torusGeometry args={[0.46, 0.075, 8, 24]} />
            <meshStandardMaterial color="#9c7954" metalness={0.44} roughness={0.48} />
          </mesh>
          <MummyFigure wrapped={visualWrap} retreat={coffinMotion(coffinProgress).retreat} />
          {outcome === 'gameover' && <MummyCoffin progress={coffinProgress} />}
        </GameCanvas>
      </div>
      <Hud label="ミイラの間" time={time} correct={found.length} misses={misses} phase={`${found.length} / ${mummyQuestion.required} ${mummyQuestion.noun}`} />
      <button className="exit-button" onClick={onExit}>ステージ選択へ</button>
      {outcome === 'gameover' && <div className="mummy-seal-banner" role="status">{coffinProgress < 0.38 ? 'ミイラになった…' : coffinProgress < 0.8 ? '棺に収納中…' : '棺が封印された'}</div>}
      {outcome !== 'gameover' && <div className="challenge-panel mummy-panel">
        <div className="eyebrow">TRIAL 01 · 一問多答</div>
        <h1>{mummyQuestion.prompt}</h1>
        <p>包帯が迫る前に{mummyQuestion.required}種類。別名やひらがなでも回答できます。</p>
        <form onSubmit={submit} className="answer-form">
          <input aria-label={`${mummyQuestion.noun}の名前`} autoFocus value={input} disabled={outcome !== null} onChange={(event) => setInput(event.target.value)} placeholder={`${mummyQuestion.noun}の名前`} maxLength={30} />
          <button type="submit" disabled={outcome !== null}>回答する <span>↵</span></button>
        </form>
        <div className="feedback" role="status">{feedback}</div>
        <div className="mummy-answer-grid" aria-label={`${found.length} / ${mummyQuestion.required} 正解`}>
          {Array.from({ length: mummyQuestion.required }, (_, index) => <div key={index} className={found[index] ? 'filled' : ''}>
            <small>{String(index + 1).padStart(2, '0')}</small><span>{found[index] ?? '—'}</span>
          </div>)}
        </div>
      </div>}
    </div>
  )
}
