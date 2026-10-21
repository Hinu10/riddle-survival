import { useEffect, useRef, useState } from 'react'
import { GameCanvas, Hud, Player, StoneFloor, TempleRoom } from './components'
import { wallQuestions } from './data'
import { pressed, useKeys } from './useKeys'
import type { StageResult } from './MummyStage'
import { soundManager } from './sound'

type Phase = 'quiz' | 'rail' | 'insert' | 'escape'
const QUIZ_TIME = 45
const RAIL_TIME = 30
const ESCAPE_TIME = 12

export function WallStage({ onEnd, onExit }: { onEnd: (result: StageResult) => void; onExit: () => void }) {
  const keys = useKeys()
  const [phase, setPhase] = useState<Phase>('quiz')
  const [time, setTime] = useState(QUIZ_TIME)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [round, setRound] = useState(0)
  const [keysUnlocked, setKeysUnlocked] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [misses, setMisses] = useState(0)
  const [feedback, setFeedback] = useState('A または D で回答ゾーンへ移動')
  const [playerX, setPlayerX] = useState(0)
  const [playerZ, setPlayerZ] = useState(0)
  const [gap, setGap] = useState(9.4)
  const [railWidth, setRailWidth] = useState(1.35)
  const [ballProgress, setBallProgress] = useState(0)
  const [ballDrop, setBallDrop] = useState<{ lane: 'key' | 'trap'; progress: number } | null>(null)
  const [wallZ, setWallZ] = useState(5)
  const [keyGet, setKeyGet] = useState(false)
  const insertLatch = useRef(false)
  const clock = useRef(0)
  const previousPhase = useRef<Phase>('quiz')
  const totalElapsed = useRef(0)
  const xRef = useRef(0)
  const zRef = useRef(0)
  const gapRef = useRef(9.4)
  const widthRef = useRef(1.35)
  const ballRef = useRef(0)
  const dropRef = useRef<{ lane: 'key' | 'trap'; progress: number } | null>(null)
  const wallRef = useRef(5)
  const correctRef = useRef(0)
  const missesRef = useRef(0)
  const locked = useRef(false)
  const finished = useRef(false)
  const railWarned = useRef(false)
  const transition = useRef<ReturnType<typeof setTimeout> | null>(null)

  const end = (ending: 'clear' | 'gameover', reason: string) => {
    if (finished.current) return
    finished.current = true
    onEnd({ ending, reason, correct: correctRef.current, misses: missesRef.current, elapsed: totalElapsed.current })
  }

  useEffect(() => () => { if (transition.current) clearTimeout(transition.current) }, [])

  useEffect(() => {
    if (previousPhase.current !== phase) {
      clock.current = 0
      previousPhase.current = phase
    }
    let previous = performance.now()
    let frame = 0
    const tick = (now: number) => {
      if (finished.current) return
      const rawDt = Math.max(0, (now - previous) / 1000)
      const dt = Math.min(rawDt, 0.08)
      previous = now
      clock.current += rawDt
      totalElapsed.current += rawDt
      const limit = phase === 'quiz' ? QUIZ_TIME : phase === 'rail' ? RAIL_TIME : phase === 'insert' ? 8 : ESCAPE_TIME
      const remaining = Math.max(0, limit - clock.current)
      setTime(remaining)

      if (phase === 'quiz') {
        gapRef.current = Math.max(0, gapRef.current - dt * 0.105)
        setGap(gapRef.current)
        if (gapRef.current <= 1.55) { end('gameover', '壁に挟まれた'); return }
        if (remaining <= 0) { end('gameover', '回答が間に合わなかった'); return }
        if (!locked.current) {
          const direction = Number(pressed(keys.current, 'KeyD', 'ArrowRight')) - Number(pressed(keys.current, 'KeyA', 'ArrowLeft'))
          xRef.current = Math.max(-3.05, Math.min(3.05, xRef.current + direction * dt * 4.3))
          setPlayerX(xRef.current)
          if (Math.abs(xRef.current) >= 2.9) {
            locked.current = true
            const chosen = xRef.current < 0 ? 0 : 1
            const question = wallQuestions[questionIndex]
            if (chosen === question.answer) {
              soundManager.play('correct')
              correctRef.current += 1
              setCorrect(correctRef.current)
              setFeedback(`正解！ ${question.explanation}`)
              if (correctRef.current === (round + 1) * 3) {
                transition.current = setTimeout(() => {
                  setPhase('rail')
              setFeedback('二本のレールを動かし、鉄球を手前の筒に入れろ')
                  xRef.current = 0
                  setPlayerX(0)
                  locked.current = false
                }, 1100)
              } else {
                transition.current = setTimeout(() => {
                  setQuestionIndex((value) => value + 1)
                  xRef.current = 0
                  setPlayerX(0)
                  setFeedback('次の問題。A または D で回答')
                  locked.current = false
                }, 1100)
              }
            } else {
              soundManager.play('wrong')
              missesRef.current += 1
              setMisses(missesRef.current)
              gapRef.current = Math.max(0, gapRef.current - 1.35)
              setGap(gapRef.current)
              setFeedback(`不正解！ ${question.explanation} 次の問題へ`)
              if (gapRef.current <= 1.55) { end('gameover', '壁に挟まれた'); return }
              transition.current = setTimeout(() => {
                setQuestionIndex((value) => (value + 1) % wallQuestions.length)
                xRef.current = 0
                setPlayerX(0)
                locked.current = false
              }, 1050)
            }
          }
        }
      } else if (phase === 'rail') {
        if (remaining <= 5 && !railWarned.current) { railWarned.current = true; soundManager.play('warning') }
        if (remaining <= 0) { end('gameover', '鉄球の制限時間が切れ、壁が閉じた'); return }
        const direction = Number(pressed(keys.current, 'KeyD', 'ArrowRight')) - Number(pressed(keys.current, 'KeyA', 'ArrowLeft'))
        widthRef.current = Math.max(0.62, Math.min(1.7, widthRef.current + direction * dt * 0.75))
        setRailWidth(widthRef.current)
        if (dropRef.current) {
          dropRef.current.progress = Math.min(1, dropRef.current.progress + dt / 0.65)
          setBallDrop({ ...dropRef.current })
          if (dropRef.current.progress >= 1) {
            if (dropRef.current.lane === 'key') {
              soundManager.play('key')
              setKeyGet(true)
              setFeedback('KEY GET！ E で目の前の鍵穴に差し込め')
              setPhase('insert')
              return
            }
            missesRef.current += 1
            soundManager.play('wrong')
            setMisses(missesRef.current)
            setFeedback('球がレールから落ちた。次の球で再挑戦！')
            ballRef.current = 0
            dropRef.current = null
            setBallDrop(null)
          }
        } else {
          ballRef.current = Math.min(1, ballRef.current + dt / 3.8)
          setBallProgress(ballRef.current)
          if (ballRef.current >= 1) {
            dropRef.current = { lane: widthRef.current >= 0.78 && widthRef.current <= 1.02 ? 'key' : 'trap', progress: 0 }
            setBallDrop({ ...dropRef.current })
          }
        }
      } else if (phase === 'insert') {
        if (remaining <= 0) { end('gameover', '鍵を差し込む前に壁が閉じた'); return }
        const eDown = pressed(keys.current, 'KeyE')
        if (eDown && !insertLatch.current) {
          soundManager.play('key')
          setFeedback('鍵穴が開いた！ W で奥の安全地帯へ走れ')
          setPhase('escape')
        }
        insertLatch.current = eDown
      } else {
        const forward = Number(pressed(keys.current, 'KeyW', 'ArrowUp')) - Number(pressed(keys.current, 'KeyS', 'ArrowDown'))
        zRef.current = Math.max(-9.4, Math.min(1, zRef.current - forward * dt * 3.5))
        wallRef.current -= dt * (keyGet ? 2.9 : 4.15)
        setPlayerZ(zRef.current)
        setWallZ(wallRef.current)
        if (zRef.current <= -8.75) {
          const unlocked = round + 1
          setKeysUnlocked(unlocked)
          if (unlocked === 3) { end('clear', '三つの鍵を開け、安全地帯へ脱出した'); return }
          setRound(unlocked)
          setQuestionIndex((value) => (value + 1) % wallQuestions.length)
          setPhase('quiz')
          setFeedback('次の鍵へ。壁の二択であと３点を取れ')
          gapRef.current = 9.4; setGap(9.4)
          xRef.current = 0; setPlayerX(0)
          zRef.current = 0; setPlayerZ(0)
          wallRef.current = 5; setWallZ(5)
          widthRef.current = 1.35; setRailWidth(1.35)
          ballRef.current = 0; setBallProgress(0)
          dropRef.current = null; setBallDrop(null)
          railWarned.current = false
          setKeyGet(false)
          return
        }
        if (wallRef.current - zRef.current <= 0.65 || remaining <= 0) { end('gameover', '迫る壁から逃げ切れなかった'); return }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, questionIndex, round, keyGet, keys, onEnd])

  return (
    <div className="play-screen">
      <div className="game-viewport">
        <GameCanvas camera={phase === 'escape' ? [0, 8, 16] : [0, 7, 15]}>
          {phase === 'quiz' && <>
            <TempleRoom />
            <mesh castShadow position={[-gap / 2 - 0.45, 2.15, 0]}><boxGeometry args={[0.9, 4.3, 13]} /><meshStandardMaterial color="#77808a" roughness={0.95} /></mesh>
            <mesh castShadow position={[gap / 2 + 0.45, 2.15, 0]}><boxGeometry args={[0.9, 4.3, 13]} /><meshStandardMaterial color="#77808a" roughness={0.95} /></mesh>
            {[-1, 1].map((side) => [-4.2, -1.4, 1.4, 4.2].map((wallPos) => <group key={`${side}-${wallPos}`} position={[side * (gap / 2 - 0.02), 0, wallPos]}>
              <mesh castShadow position={[0, 1.1, 0]}><boxGeometry args={[0.12, 2.1, 2.65]} /><meshStandardMaterial color="#a0917b" roughness={1} /></mesh>
              <mesh castShadow position={[0, 3.28, 0]}><boxGeometry args={[0.12, 1.9, 2.65]} /><meshStandardMaterial color="#887c6e" roughness={1} /></mesh>
            </group>))}
            {Array.from({ length: 9 }, (_, index) => <mesh key={`bar-${index}`} position={[-3.6 + index * 0.9, 2.2, -6.1]}>
              <cylinderGeometry args={[0.075, 0.075, 4.4, 8]} /><meshStandardMaterial color="#354047" metalness={0.75} roughness={0.4} />
            </mesh>)}
            <mesh position={[0, 4.2, -6.1]}><boxGeometry args={[7.6, 0.2, 0.2]} /><meshStandardMaterial color="#394248" metalness={0.7} /></mesh>
            {[-3, 3].map((x, i) => <group key={i} position={[x, 0.03, 0]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.86, 32]} /><meshStandardMaterial color={i === 0 ? '#c59a5b' : '#6bbbc4'} emissive={i === 0 ? '#5b3b16' : '#1e606b'} emissiveIntensity={0.7} /></mesh>
              <mesh position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[0.48, 0.05, 8, 24]} /><meshBasicMaterial color="#ffffff" /></mesh>
            </group>)}
            <Player position={[playerX, 0, 0]} />
          </>}
          {phase === 'rail' && <>
            <TempleRoom />
            {[-1, 1].map((side) => <mesh key={side} castShadow position={[side * railWidth, 1.4, 0]} rotation={[Math.PI / 2, 0, 0]}>
              <cylinderGeometry args={[0.09, 0.09, 7.7, 12]} /><meshStandardMaterial color="#8fd5d5" metalness={0.8} roughness={0.3} />
            </mesh>)}
            <mesh castShadow position={ballDrop ? [ballDrop.lane === 'key' ? 0 : 2, 1.85 - ballDrop.progress * 1.75, 4.15] : [0, 1.85, -3.4 + ballProgress * 7.2]}>
              <sphereGeometry args={[0.43, 24, 18]} /><meshStandardMaterial color="#c4cbd0" metalness={0.86} roughness={0.2} />
            </mesh>
            <group position={[0, 0.06, 4.15]}>
              <mesh rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.75, 28]} /><meshStandardMaterial color="#182326" emissive="#137d72" emissiveIntensity={0.35} /></mesh>
              <mesh position={[0, 0.08, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[0.5, 0.045, 8, 24]} /><meshBasicMaterial color="#e8d5a9" /></mesh>
            </group>
          </>}
          {(phase === 'insert' || phase === 'escape') && <>
            <StoneFloor width={8} depth={25} />
            {[-1, 1].map((side) => <mesh key={side} castShadow position={[side * 4.2, 2.2, -3]}><boxGeometry args={[0.7, 4.4, 25]} /><meshStandardMaterial color="#857d70" /></mesh>)}
            <mesh castShadow position={[0, 2.3, wallZ]}><boxGeometry args={[7.6, 4.6, 0.7]} /><meshStandardMaterial color="#7b8186" metalness={0.3} /></mesh>
            <mesh position={[0, 2.15, -1.2]}><boxGeometry args={[1.1, 2.4, 0.3]} /><meshStandardMaterial color={phase === 'insert' ? '#b08c61' : '#53caa9'} emissive={phase === 'insert' ? '#402c13' : '#168b7d'} /></mesh>
            <mesh position={[0, 0.03, -9.2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[7, 1.3]} /><meshStandardMaterial color="#5cd9bd" emissive="#168b7d" emissiveIntensity={1.2} /></mesh>
            <mesh position={[0, 2.8, -10.6]}><boxGeometry args={[4, 0.3, 0.3]} /><meshStandardMaterial color="#92f0d8" emissive="#1c7b70" /></mesh>
            <Player position={[0, 0, playerZ]} />
          </>}
        </GameCanvas>
      </div>
      <Hud label="迫る壁の間" time={time} correct={correct} misses={misses} phase={phase === 'quiz' ? `鍵 ${round + 1} / 3 · 二択 ${correct - round * 3} / 3` : phase === 'rail' ? `鍵 ${round + 1} / 3 · 鉄球` : phase === 'insert' ? '鍵穴へ' : '安全地帯へ'}>
        <span className="key-pill">解除 {keysUnlocked} / 3{keyGet ? ' · KEY GET' : ''}</span>
      </Hud>
      {phase === 'quiz' && gap <= 4.5 && <div className="wall-pressure" role="status">警告 · 壁が迫っている</div>}
      <button className="exit-button" onClick={onExit}>ステージ選択へ</button>
      {phase === 'quiz' && <div className="challenge-panel wall-panel">
        <div className="eyebrow">TRIAL {round + 1} · 壁の二択 <span>壁間隔 {gap.toFixed(1)}m</span></div>
        <h1>{wallQuestions[questionIndex].prompt}</h1>
        <div className="choice-row"><div>A ← <span>{wallQuestions[questionIndex].options[0]}</span></div><div><span>{wallQuestions[questionIndex].options[1]}</span> → D</div></div>
        <div className="feedback" role="status">{feedback}</div>
      </div>}
      {phase === 'rail' && <div className="challenge-panel compact-panel">
        <div className="eyebrow">TRIAL {round + 1} · 鉄球の試練</div>
        <h1>鉄球を手前の筒に入れろ</h1>
        <p>A / D または ← / → で二本のレールを操作。幅が合わないと球は落ち、次の球で再挑戦します。</p>
        <div className="rail-meter"><span>狭い</span><div><i style={{ left: `${((railWidth - 0.62) / 1.08) * 100}%` }} /></div><span>広い</span></div>
        <div className="feedback" role="status">{time <= 5 ? '警報！ あと５秒' : feedback}</div>
      </div>}
      {phase === 'insert' && <div className="escape-prompt"><strong>KEY GET</strong><span>E で鍵穴に差し込む</span><small>{feedback}</small></div>}
      {phase === 'escape' && <div className="escape-prompt"><strong>UNLOCK {round + 1} / 3</strong><span>W / ↑ で緑の安全地帯へ走れ</span><small>{feedback}</small></div>}
    </div>
  )
}
