import { useEffect, useRef, useState } from 'react'
import { GameCanvas, Hud, StoneWall, TempleRoom, Torch } from './components'
import { BandageRoll, MummyFigure } from './MummyFigure'
import { MummyCoffin, coffinMotion } from './MummyCoffin'
import type { Ending } from './data'
import { judgeManyAnswer, type ManyAnswerQuestion } from './mummyQuestions'
import type { MummyReview } from './storage'
import { soundManager } from './sound'

export type StageResult = { ending: Ending; correct: number; misses: number; elapsed: number; reason: string }

export function MummyStage({ question: mummyQuestion, onEnd, onExit, onReview }: {
  question: ManyAnswerQuestion
  onEnd: (result: StageResult) => void
  onExit: () => void
  onReview: (review: MummyReview) => void
}) {
  const [time, setTime] = useState(60)
  const [input, setInput] = useState('')
  const [found, setFound] = useState<string[]>([])
  const [misses, setMisses] = useState(0)
  const [feedback, setFeedback] = useState('答えを一つずつ入力して Enter')
  const [visualWrap, setVisualWrap] = useState(0)
  const [coffinProgress, setCoffinProgress] = useState(0)
  const [outcome, setOutcome] = useState<Ending | null>(null)
  const finished = useRef(false)
  const elapsed = useRef(0)
  const warned = useRef(false)
  const mistakes = useRef(new Set<string>())
  const transition = useRef<ReturnType<typeof setTimeout> | null>(null)

  const review = (outcome: MummyReview['outcome'], answers: readonly string[]) => {
    onReview({ questionId: mummyQuestion.id, found: answers, mistakes: [...mistakes.current], outcome })
  }

  const finish = (result: StageResult, answers: readonly string[]) => {
    if (finished.current) return
    finished.current = true
    review(result.ending, answers)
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
        soundManager.play('timeup')
        finish({ ending: 'gameover', correct: found.length, misses, elapsed: 60, reason: '包帯に飲み込まれた' }, found)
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
        finish({ ending: 'clear', correct: next.length, misses, elapsed: elapsed.current, reason: '装置を停止した' }, next)
      }
    } else if (result.kind === 'duplicate') {
      setFeedback(`${result.label} は回答済み`)
    } else if (input.trim()) {
      soundManager.play('wrong')
      if (mistakes.current.size < 30) mistakes.current.add(input.trim())
      setMisses((value) => value + 1)
      setFeedback(`別の${mummyQuestion.noun}を考えよう`)
    }
  }

  const exit = () => {
    if (!finished.current) review('exit', found)
    onExit()
  }

  const motion = coffinMotion(coffinProgress)

  return (
    <div className="play-screen">
      <div className="game-viewport">
        <GameCanvas camera={[0, 2.6, 6]} target={[0, 2.1, 0]} shake={motion.impact * 0.9} exposure={1.1}>
          <TempleRoom torches={false} />
          <Torch position={[-2.9, 3.3, -0.6]} intensity={10} />
          <Torch position={[2.9, 3.3, -0.6]} intensity={10} />
          {/* 拘束台：背板は花崗岩、両脇の柱と枷は青銅 */}
          <group position={[0, 0, -0.58]}>
            <StoneWall position={[0, 2.02, -0.35]} size={[2.25, 4.04, 0.65]} kind="granite" />
            <mesh position={[0, 3.72, 0.08]}><torusGeometry args={[1.07, 0.17, 12, 32, Math.PI]} /><meshStandardMaterial color="#a8834f" metalness={0.85} roughness={0.38} /></mesh>
            {[-1.39, 1.39].map((side) => <group key={side} position={[side, 1.45, 0.45]}>
              <mesh castShadow><boxGeometry args={[0.35, 2.65, 0.42]} /><meshStandardMaterial color="#7d6440" metalness={0.8} roughness={0.45} /></mesh>
              <mesh position={[0, 0.42, 0.28]}><sphereGeometry args={[0.2, 20, 14]} /><meshStandardMaterial color="#c9a56a" metalness={0.9} roughness={0.3} /></mesh>
            </group>)}
          </group>
          <BandageRoll progress={visualWrap} retreat={motion.retreat} />
          <MummyFigure wrapped={visualWrap} retreat={motion.retreat} />
          {outcome === 'gameover' && <MummyCoffin progress={coffinProgress} />}
        </GameCanvas>
      </div>
      <Hud label="ミイラの間" time={time} correct={found.length} misses={misses} phase={`${found.length} / ${mummyQuestion.required} ${mummyQuestion.noun}`} />
      <button className="exit-button" onClick={exit}>ステージ選択へ</button>
      {outcome === 'gameover' && <div className="mummy-seal-banner" role="status">{coffinProgress < 0.38 ? 'ミイラになった…' : coffinProgress < 0.8 ? '棺に収納中…' : '棺が封印された'}</div>}
      {outcome !== 'gameover' && <div className="challenge-panel mummy-panel">
        <div className="eyebrow">一般常識 · {mummyQuestion.category}</div>
        <h1>{mummyQuestion.prompt}</h1>
        <p>包帯が迫る前に{mummyQuestion.required}種類。答えを一つずつ入力。</p>
        <form onSubmit={submit} className="answer-form">
          <input aria-label="答え" autoFocus value={input} disabled={outcome !== null} onChange={(event) => setInput(event.target.value)} placeholder="答えを入力" maxLength={30} />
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
