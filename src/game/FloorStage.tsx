import { useCallback, useEffect, useRef, useState } from 'react'
import { GameCanvas, Hud, Player } from './components'
import { floorFinalQuestion, floorQuestions, normalizeAnswer } from './data'
import { soundManager } from './sound'
import { pressed, useKeys } from './useKeys'
import type { StageResult } from './MummyStage'

type Phase = 'climb' | 'final' | 'glide' | 'fall'
const QUIZ_POINTS = [{ x: -2.1, z: 4.5 }, { x: 2.1, z: 0 }, { x: -2.1, z: -4.5 }] as const
const GATES = [4.5, 0, -4.5, -7.6] as const
const COLORS = ['#d66557', '#6baed5', '#e3c45d'] as const
const CROSSINGS = [{ z: 2.2, targetX: 2.1 }, { z: -2.2, targetX: -2.1 }, { z: -6.5, targetX: 0 }] as const
const FLOOR_SEGMENTS = [{ z: 5.7, length: 6.6 }, { z: 0, length: 3.9 }, { z: -4.35, length: 3.8 }, { z: -7.9, length: 2.2 }] as const
const TOTAL_TIME = 600
const slopeY = (z: number, tilt = 30) => 4.8 - z * Math.tan(tilt * Math.PI / 180)

function FloorScene({ x, z, jump, progress, phase, selected, glide, fall, tilt }: { x: number; z: number; jump: number; progress: number; phase: Phase; selected: number | null; glide: number; fall: number; tilt: number }) {
  const landingX = selected === null ? 0 : [-3, 0, 3][selected]
  const playerX = phase === 'glide' || phase === 'fall' ? landingX * glide : x
  const playerZ = phase === 'glide' || phase === 'fall' ? -7.2 + 15.1 * glide : z
  const playerY = phase === 'glide' || phase === 'fall' ? 9.1 - 8.2 * glide - fall : slopeY(z, tilt) + jump
  return <>
    {FLOOR_SEGMENTS.map((segment, index) => <mesh key={`floor-${index}`} receiveShadow position={[0, 4.6 - segment.z * Math.tan(tilt * Math.PI / 180), segment.z]} rotation={[tilt * Math.PI / 180, 0, 0]}>
      <boxGeometry args={[9, 0.36, segment.length / Math.cos(tilt * Math.PI / 180)]} /><meshStandardMaterial color="#93836c" roughness={0.95} />
    </mesh>)}
    {[-1, 1].map((side) => <mesh key={side} castShadow position={[side * 4.7, 4.7, 0]} rotation={[tilt * Math.PI / 180, 0, 0]}>
      <boxGeometry args={[0.35, 0.75, 18]} /><meshStandardMaterial color="#b5a17e" />
    </mesh>)}
    {CROSSINGS.map((crossing, index) => <mesh key={`gap-${index}`} position={[0, slopeY(crossing.z, tilt) - 0.7, crossing.z]} rotation={[tilt * Math.PI / 180, 0, 0]}>
      <boxGeometry args={[8.7, 0.06, 0.5]} /><meshStandardMaterial color="#111b1f" emissive="#080e12" /></mesh>
    )}
    <mesh castShadow position={[-2.1, slopeY(6.5, tilt) + 0.2, 6.5]} rotation={[tilt * Math.PI / 180, 0, 0]}><boxGeometry args={[2.4, 0.16, 0.5]} /><meshStandardMaterial color="#d7c19a" /></mesh>
    {QUIZ_POINTS.map((point, index) => <group key={index} position={[point.x, slopeY(point.z, tilt) + 0.07, point.z]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.7, 32]} /><meshStandardMaterial color={index < progress ? '#6bc8ae' : '#d3a66c'} emissive={index < progress ? '#1a806d' : '#69421b'} emissiveIntensity={0.85} /></mesh>
      <mesh position={[0, 0.07, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[0.52, 0.05, 8, 24]} /><meshBasicMaterial color="#f7ead6" /></mesh>
    </group>)}
    {[{ x: 2.1, z: 0.5 }, { x: -2.1, z: -4 }, { x: 0, z: -7.2 }].map((point, index) => index < progress && <mesh key={index} receiveShadow position={[point.x, slopeY(point.z, tilt) + 0.05, point.z]} rotation={[tilt * Math.PI / 180, 0, 0]}>
      <boxGeometry args={[2.5, 0.18, 1.5]} /><meshStandardMaterial color="#70bfb4" emissive="#166b66" emissiveIntensity={0.25} />
    </mesh>)}
    <mesh position={[0, 9.05, -7.65]}><boxGeometry args={[8.5, 0.4, 1.7]} /><meshStandardMaterial color="#c6a681" /></mesh>
    <mesh position={[0, 10.6, -7.55]}><boxGeometry args={[0.55, 3, 0.55]} /><meshStandardMaterial color="#dbbb8e" /></mesh>
    <mesh position={[0, 11.8, -7.55]}><sphereGeometry args={[0.5, 20, 16]} /><meshStandardMaterial color="#e8d68b" emissive="#ab7a24" emissiveIntensity={0.65} /></mesh>
    {(phase === 'final' || phase === 'glide' || phase === 'fall') && <mesh position={[0, 5, 0.3]} rotation={[-1.05, 0, 0]}><cylinderGeometry args={[0.035, 0.035, 16.5, 8]} /><meshStandardMaterial color="#e3d2a5" /></mesh>}
    {[-3, 0, 3].map((zoneX, index) => <group key={index} position={[zoneX, 0.2, 8.25]}>
      <mesh castShadow><boxGeometry args={[2.55, 0.35, 2.2]} /><meshStandardMaterial color={COLORS[index]} emissive={COLORS[index]} emissiveIntensity={0.25} transparent opacity={phase === 'fall' && selected === index ? 0.45 : 1} /></mesh>
      <mesh position={[0, 0.2, 0]}><boxGeometry args={[1.7, 0.06, 0.3]} /><meshBasicMaterial color="#fff5dc" /></mesh>
    </group>)}
    <mesh receiveShadow position={[0, -1.3, 8]}><boxGeometry args={[12, 1.5, 5]} /><meshStandardMaterial color="#2f3a3c" /></mesh>
    <Player position={[playerX, playerY, playerZ]} />
  </>
}

export function FloorStage({ onEnd, onExit }: { onEnd: (result: StageResult) => void; onExit: () => void }) {
  const keys = useKeys()
  const [phase, setPhase] = useState<Phase>('climb')
  const [time, setTime] = useState(TOTAL_TIME)
  const [progress, setProgress] = useState(0)
  const [questionOpen, setQuestionOpen] = useState(false)
  const [answerLocked, setAnswerLocked] = useState(false)
  const [answerInput, setAnswerInput] = useState('')
  const [tilt, setTilt] = useState(30)
  const [feedback, setFeedback] = useState('左下の足場から、斜め上のクイズゾーンを目指せ')
  const [misses, setMisses] = useState(0)
  const [x, setX] = useState(-2.1)
  const [z, setZ] = useState(6.5)
  const [jump, setJump] = useState(0)
  const [selected, setSelected] = useState<number | null>(null)
  const [glide, setGlide] = useState(0)
  const [fall, setFall] = useState(0)
  const xRef = useRef(-2.1)
  const zRef = useRef(6.5)
  const jumpRef = useRef(0)
  const velocityRef = useRef(0)
  const glideRef = useRef(0)
  const fallRef = useRef(0)
  const elapsed = useRef(0)
  const missesRef = useRef(0)
  const progressRef = useRef(0)
  const selectedRef = useRef<number | null>(null)
  const finished = useRef(false)
  const locked = useRef(false)
  const jumpLatch = useRef(false)
  const warned = useRef(false)
  const quizElapsed = useRef(0)
  const transition = useRef<ReturnType<typeof setTimeout> | null>(null)

  const end = useCallback((ending: 'clear' | 'gameover', reason: string) => {
    if (finished.current) return
    finished.current = true
    onEnd({ ending, reason, correct: progressRef.current + (ending === 'clear' ? 1 : 0), misses: missesRef.current, elapsed: elapsed.current })
  }, [onEnd])

  useEffect(() => () => { if (transition.current) clearTimeout(transition.current) }, [])

  const answerQuiz = useCallback((input: string) => {
    if (locked.current || !questionOpen) return
    const question = floorQuestions[progress]
    if (!question) return
    locked.current = true
    setAnswerLocked(true)
    const answer = normalizeAnswer(input)
    if (answer === normalizeAnswer(question.answer) || question.aliases.some((alias) => normalizeAnswer(alias) === answer)) {
      soundManager.play('correct')
      setFeedback(`正解！ 共通する読みは「${question.answer}」。斜め上に次の足場が現れた`)
      transition.current = setTimeout(() => {
        soundManager.play('platform')
        progressRef.current += 1
        setProgress(progressRef.current)
        setQuestionOpen(false)
        setAnswerInput('')
        quizElapsed.current = 0
        setTilt(30)
        locked.current = false
        setAnswerLocked(false)
      }, 850)
    } else {
      soundManager.play('wrong')
      missesRef.current += 1
      setMisses(missesRef.current)
      setFeedback('不正解。二つの絵が共通して表す言葉を考えよう')
      transition.current = setTimeout(() => { locked.current = false; setAnswerLocked(false) }, 700)
    }
  }, [progress, questionOpen])

  const answerFinal = useCallback((choice: number) => {
    if (phase !== 'glide' || selectedRef.current !== null) return
    selectedRef.current = choice
    setSelected(choice)
    setFeedback(`${floorFinalQuestion.options[choice]} の足場を狙う！`)
    soundManager.play('select')
  }, [phase])

  useEffect(() => {
    if (phase !== 'glide') return
    const keydown = (event: KeyboardEvent) => {
      const choice = Number(event.key) - 1
      if (choice >= 0 && choice <= 2) {
        answerFinal(choice)
      }
    }
    window.addEventListener('keydown', keydown)
    return () => window.removeEventListener('keydown', keydown)
  }, [phase, answerFinal])

  useEffect(() => {
    let previous = performance.now()
    let frame = 0
    const tick = (now: number) => {
      if (finished.current) return
      const rawDt = Math.max(0, (now - previous) / 1000)
      const dt = Math.min(rawDt, 0.08)
      previous = now
      elapsed.current += rawDt
      const remaining = Math.max(0, TOTAL_TIME - elapsed.current)
      setTime(remaining)
      if (remaining <= 60 && !warned.current) { warned.current = true; soundManager.play('warning') }
      if (remaining <= 0) { end('gameover', '時間切れで床が崩れた'); return }

      if (phase === 'climb' && questionOpen) {
        quizElapsed.current += rawDt
        setTilt(Math.min(44, 30 + quizElapsed.current * 0.75))
        if (quizElapsed.current >= 19) { end('gameover', 'クイズ中に床が傾き、滑り落ちた'); return }
      }

      if (phase === 'climb' && !questionOpen) {
        const lateral = Number(pressed(keys.current, 'KeyD', 'ArrowRight')) - Number(pressed(keys.current, 'KeyA', 'ArrowLeft'))
        const forward = Number(pressed(keys.current, 'KeyW', 'ArrowUp')) - Number(pressed(keys.current, 'KeyS', 'ArrowDown'))
        xRef.current += lateral * dt * 2.8
        const previousZ = zRef.current
        zRef.current = Math.max(GATES[progressRef.current], zRef.current + (0.36 - forward * 2.75) * dt)
        if (Math.abs(xRef.current) > 4.35 || zRef.current > 9.25) { end('gameover', '傾く床から滑り落ちた'); return }
        const jumping = pressed(keys.current, 'Space')
        if (jumping && !jumpLatch.current && jumpRef.current <= 0) { velocityRef.current = 4.5; soundManager.play('jump') }
        jumpLatch.current = jumping
        if (jumpRef.current > 0 || velocityRef.current > 0) {
          jumpRef.current = Math.max(0, jumpRef.current + velocityRef.current * dt)
          velocityRef.current -= dt * 12
          if (jumpRef.current === 0) velocityRef.current = 0
        }
        const crossing = CROSSINGS[progressRef.current - 1]
        if (crossing && previousZ > crossing.z && zRef.current <= crossing.z && (Math.abs(xRef.current - crossing.targetX) > 1.3 || jumpRef.current < 0.35)) {
          end('gameover', '次の足場へ飛び移れず、斜面から落ちた')
          return
        }
        setX(xRef.current); setZ(zRef.current); setJump(jumpRef.current)
        const point = QUIZ_POINTS[progressRef.current]
        const atPoint = !!point && Math.abs(zRef.current - point.z) < 0.72 && Math.abs(xRef.current - point.x) < 0.9
        if (atPoint) {
          soundManager.play('select')
          setQuestionOpen(true)
          quizElapsed.current = 0
          setFeedback('二つの絵に共通する言葉を入力。床はさらに傾く！')
        }
        if (progressRef.current === 3 && zRef.current <= -7.2) {
          setPhase('final')
          setFeedback('最後の問い。着地点の色を選ぼう')
        }
      } else if (phase === 'final') {
        if (pressed(keys.current, 'Space')) {
          soundManager.play('jump')
          setFeedback('ロープで滑降中！ 1 / 2 / 3 で着地点を選べ')
          setPhase('glide')
        }
      } else if (phase === 'glide') {
        glideRef.current = Math.min(1, glideRef.current + dt / 3.2)
        setGlide(glideRef.current)
        if (glideRef.current >= 1) {
          if (selectedRef.current === null) { end('gameover', '着地点を選べずに落下した'); return }
          if (selectedRef.current === floorFinalQuestion.answer) {
            soundManager.play('correct')
            end('clear', '正しい着地点に降り立った')
            return
          }
          soundManager.play('wrong')
          missesRef.current += 1
          setMisses(missesRef.current)
          setFeedback('足場が崩れた！')
          setPhase('fall')
        }
      } else if (phase === 'fall') {
        fallRef.current += dt * 5.5
        setFall(fallRef.current)
        if (fallRef.current > 4) { end('gameover', '誤った着地点の足場が崩れた'); return }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, questionOpen, keys, end])

  const point = QUIZ_POINTS[progress]
  const atPoint = !!point && Math.abs(z - point.z) < 0.72 && Math.abs(x - point.x) < 0.9
  return <div className="play-screen">
    <div className="game-viewport"><GameCanvas camera={[0, 13, 21]} target={[0, 4, 0]}>
      <FloorScene x={x} z={z} jump={jump} progress={progress} phase={phase} selected={selected} glide={glide} fall={fall} tilt={tilt} />
    </GameCanvas></div>
    <Hud label="傾く床の間" time={time} correct={progress} misses={misses} warningAt={60} phase={phase === 'climb' ? `QUIZ ${Math.min(progress + 1, 3)} / 3` : phase === 'final' ? '最終試練' : '滑降中'} />
    <button className="exit-button" onClick={onExit}>ステージ選択へ</button>
    {time <= 60 && <div className="floor-warning">警報 · 残り {Math.ceil(time)} 秒</div>}
    {phase === 'climb' && !questionOpen && <div className="floor-hint"><strong>{atPoint ? 'クイズ開始' : progress === 3 ? '最上部のロープへ進め' : '斜め上の光る足場へ移動'}</strong><span>WASD / 矢印で移動 · Space で暗い境目を飛び越える</span><small>正解 {progress} / 3 · 残り {Math.ceil(time / 60)} 分</small></div>}
    {phase === 'climb' && questionOpen && <div className="challenge-panel floor-panel">
      <div className="eyebrow">QUIZ POINT {progress + 1} / 3</div>
      <h1>二つの絵に共通する読みは？</h1>
      <div className="picture-clues">{floorQuestions[progress].pictures.map((picture, index) => <div key={index}><strong aria-hidden="true">{picture}</strong><span>{floorQuestions[progress].hints[index]}</span></div>)}</div>
      <form className="answer-form" onSubmit={(event) => { event.preventDefault(); answerQuiz(answerInput) }}><input autoFocus aria-label="共通する言葉" value={answerInput} disabled={answerLocked} onChange={(event) => setAnswerInput(event.target.value)} maxLength={20} placeholder="共通する言葉" /><button type="submit" disabled={answerLocked}>回答 ↵</button></form>
      <div className="tilt-meter">床の傾き {tilt.toFixed(0)}° · 限界まで {Math.max(0, Math.ceil(19 - quizElapsed.current))} 秒</div>
      <div className="feedback" role="status">{feedback}</div>
    </div>}
    {phase === 'final' && <div className="escape-prompt"><strong>坂落ちの試練</strong><span>Space でロープに飛び移れ</span></div>}
    {phase === 'glide' && <div className="challenge-panel floor-panel"><div className="eyebrow">FINAL TRIAL · 滑降中</div><h1>{floorFinalQuestion.prompt}</h1><p>着地するまでに 1 / 2 / 3 で色を選べ。</p><div className="floor-options color-options">{floorFinalQuestion.options.map((option, index) => <button key={option} disabled={selected !== null} style={{ '--zone': COLORS[index] } as React.CSSProperties} onClick={() => answerFinal(index)}><small>{index + 1}</small>{option}</button>)}</div><div className="feedback">{feedback}</div></div>}
    {phase === 'fall' && <div className="escape-prompt"><strong>FALLING</strong><span>{feedback}</span></div>}
  </div>
}
