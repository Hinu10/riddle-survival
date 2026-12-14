import { useEffect, useRef, useState } from 'react'
import { CrewPill, GameCanvas, Hud, Player, crewShirt, Segment, Torch, type Vec3 } from './components'
import { G } from './physics'
import { masonry } from './textures'
import { floorFinalQuestions, floorQuestions, floorKana, matchesFloorAnswer, shuffle, shuffleOptions } from './data'
import { soundManager } from './sound'
import { pressed, useKeys } from './useKeys'
import type { StageResult } from './MummyStage'

// ───────── 部屋のつくり ─────────
// 一枚の滑りやすい斜面が、手前の下端（蝶番）を軸に傾く。斜面の手前と下は奈落。
// 斜面からは幅 60 cm ほどの足場（クイズ出題ゾーン）が三つ突き出し、正解ノルマを満たすと次の足場が対岸に出てくる。
const HINGE = { y: 1.6, z: 4.5 }
const SLOPE_LENGTH = 13
const SLOPE_WIDTH = 5.6
const LEDGE_DEPTH = 0.75
// 番組と同じく、一番下の横幅いっぱいのスタート台から登り始める（0 番）。
// ゾーンの足場は左右の壁ぎわの角に、対岸へ交互に出る（第１ゾーンは左下、第２は右、第３は左上）。
const LEDGE_W = 1.5
const LEDGE_X = SLOPE_WIDTH / 2 - LEDGE_W / 2
const LEDGES = [
  { s: 0.45, x: 0, w: SLOPE_WIDTH - 0.6 },
  { s: 2.4, x: -LEDGE_X, w: LEDGE_W },
  { s: 4.5, x: LEDGE_X, w: LEDGE_W },
  { s: 6.5, x: -LEDGE_X, w: LEDGE_W },
] as const
const NORMA = [3, 2, 1] as const
// 最上段（第３ゾーン）の足場の番号。
const TOP = 3
// 始めは平らな床が、30° まで傾いてから 10 分の計測が始まる（毎秒の増え方）。
const RISE_RATE = 6
const START_TILT = 30
const MAX_TILT = 45
// クイズの間だけ床は傾き続ける（毎秒の増え方）。坂落ちの試練の間も傾く。
const TILT_RATE = 0.22
const FINAL_TILT_RATE = 0.12
const CLIMB_TIME = 600
const FINAL_TIME = 120
// 手袋と靴下で滑る床：動摩擦係数はおよそ 0.12。
const SLIDE_FRICTION = 0.12
// 足場の上の歩き・助走、跳躍の初速（m/s）。
const WALK = 1.8
const DASH = 3.9
const JUMP_UP = 5.95
const JUMP_FORWARD = 1.85
// ロープ：上端の金具から斜面に沿って垂れる。下のレリーフの口に玉を入れ、隣のボタンで解答する。
const ROPE = { x: -1.6, s: 12.4 }
const LANDING = { x: -LEDGE_X, s: 4.2 }
const RELIEF = { x: LANDING.x + 0.58, s: LANDING.s }
const atBalls = (s: Sim) => s.mode === 'rope' && s.x >= LEDGE_X - 0.65 && Math.abs(s.ropeS - LEDGES[TOP].s) < 0.8
const BALLS = [
  { name: '赤', color: '#d84a3c' },
  { name: '青', color: '#3f7fd6' },
  { name: '黄', color: '#e6c040' },
] as const
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']

const rad = (deg: number) => deg * Math.PI / 180
// 斜面上の点（下端からの距離 s）の、世界座標での高さと奥行き。
const slopePoint = (s: number, tilt: number) => ({ y: HINGE.y + s * Math.sin(rad(tilt)), z: HINGE.z - s * Math.cos(rad(tilt)) })
const slopeYAt = (z: number, tilt: number) => HINGE.y + (HINGE.z - z) * Math.tan(rad(tilt))
// 足場は斜面から水平に突き出す棚。上面の高さと、手前・奥の位置。
const ledgeBox = (index: number, tilt: number, out = 1) => {
  const ledge = LEDGES[index]
  const base = slopePoint(ledge.s, tilt)
  return { top: base.y, back: base.z, front: base.z + LEDGE_DEPTH * out, x: ledge.x, w: ledge.w }
}

type Mode = 'stand' | 'air' | 'slide' | 'abyss' | 'rope' | 'landing'
type Phase = 'rise' | 'climb' | 'choose' | 'final' | 'judge' | 'drop' | 'level' | 'collapse'
type Sim = {
  mode: Mode
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  s: number; vs: number
  ledge: number
  lastLedge: number
  facing: number
  speed: number
  dash: boolean
  tilt: number
  reveal: number[]
  retract: number
  // 坂落ちの試練の「最後の足場」のせり出し（0〜1）。
  landing: number
  ropeS: number
  abyssTime: number
}

const freshSim = (): Sim => {
  const box = ledgeBox(0, START_TILT)
  return {
    mode: 'stand', x: LEDGES[0].x, y: box.top, z: box.back + LEDGE_DEPTH * 0.5,
    vx: 0, vy: 0, vz: 0, s: 0, vs: 0, ledge: 0, lastLedge: 0, facing: Math.PI, speed: 0, dash: false,
    tilt: 0, reveal: [1, 1, 0, 0], retract: 0, landing: 0, ropeS: ROPE.s, abyssTime: 0,
  }
}

function FloorScene({ sim, phase, ball, out, turn }: { sim: Sim; phase: Phase; ball: number | null; out: readonly number[]; turn: number }) {
  const tilt = sim.tilt
  const tiltRad = rad(tilt)
  const top = slopePoint(SLOPE_LENGTH, tilt)
  const ropeTop = slopePoint(ROPE.s + 0.3, tilt)
  const relief = slopePoint(RELIEF.s, tilt)
  const onRope = sim.mode === 'rope'
  const pose = sim.mode === 'rope' ? 'hang' : sim.mode === 'slide' || sim.mode === 'abyss' ? 'fall' : sim.mode === 'air' ? 'brace' : 'stand'
  // 斜面に沿ってすべる・ロープで下るときは、体を斜面と平行に近づける。
  const lean = sim.mode === 'slide' ? -(Math.PI / 2 - tiltRad) * 0.8 : onRope ? -tiltRad * 0.6 : 0
  return <>
    {/* 傾く斜面：蝶番を軸に回る一枚板。磨いた花崗岩で、よく滑る */}
    <group position={[0, HINGE.y, HINGE.z]} rotation={[tiltRad, 0, 0]}>
      <mesh receiveShadow castShadow position={[0, -0.2, -SLOPE_LENGTH / 2]}>
        <boxGeometry args={[SLOPE_WIDTH, 0.4, SLOPE_LENGTH]} />
        <meshPhysicalMaterial color="#efe9de" roughness={0.12} metalness={0} clearcoat={1} clearcoatRoughness={0.04} />
      </mesh>
      {/* 両脇の縁 */}
      {[-1, 1].map((side) => <mesh key={side} castShadow position={[side * (SLOPE_WIDTH / 2 + 0.15), 0.25, -SLOPE_LENGTH / 2]}><boxGeometry args={[0.3, 0.9, SLOPE_LENGTH]} /><meshStandardMaterial color="#3c4348" roughness={0.5} /></mesh>)}
      {/* 蝶番 */}
      <mesh position={[0, -0.2, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.18, 0.18, SLOPE_WIDTH, 20]} /><meshStandardMaterial color="#5a4b3a" metalness={0.8} roughness={0.4} /></mesh>
    </group>

    {/* 足場：斜面から水平に突き出す青銅縁の棚と、つかまる取っ手 */}
    {LEDGES.map((ledge, index) => {
      const out = sim.reveal[index] * (1 - sim.retract)
      if (out < 0.02) return null
      const box = ledgeBox(index, tilt, out)
      const depth = LEDGE_DEPTH * out
      const active = index === sim.ledge && phase === 'climb'
      return <group key={index}>
        <mesh castShadow receiveShadow position={[ledge.x, box.top - 0.09, box.back + depth / 2]}>
          <boxGeometry args={[ledge.w, 0.18, depth]} />
          <meshPhysicalMaterial color={active ? '#ffe7b8' : '#dcd6cc'} roughness={0.2} clearcoat={0.8} emissive={active ? '#3a2408' : '#000000'} />
        </mesh>
        <mesh position={[ledge.x, box.top - 0.18 - depth * Math.tan(tiltRad) / 2, box.back + depth * 0.35]} rotation={[tiltRad, 0, 0]}><boxGeometry args={[ledge.w * 0.9, 0.12, depth * 0.8]} /><meshStandardMaterial color="#9a958c" /></mesh>
        <mesh castShadow position={[ledge.x, box.top + 1.05, box.back + 0.04]} rotation={[0, 0, Math.PI / 2]}><torusGeometry args={[0.2, 0.03, 8, 20, Math.PI]} /><meshStandardMaterial color="#b9bcc0" metalness={0.9} roughness={0.25} /></mesh>
      </group>
    })}

    {/* 上の台とロープ */}
    <mesh castShadow receiveShadow position={[0, top.y + 0.2, top.z - 0.8]}><boxGeometry args={[SLOPE_WIDTH, 0.4, 1.8]} /><meshStandardMaterial color="#3c4348" roughness={0.5} /></mesh>
    <mesh castShadow position={[ROPE.x, ropeTop.y + 0.25, ropeTop.z]}><boxGeometry args={[0.5, 0.4, 0.4]} /><meshStandardMaterial color="#6e5634" metalness={0.8} roughness={0.4} /></mesh>
    {phase === 'climb' && <mesh position={[ROPE.x, ropeTop.y + 0.25, ropeTop.z + 0.22]}><boxGeometry args={[0.2, 0.2, 0.05]} /><meshStandardMaterial color="#c02b20" emissive="#601010" /></mesh>}
    {onRope
      ? <Segment from={[ROPE.x, ropeTop.y + 0.1, ropeTop.z]} to={[sim.x, sim.y + 1.7, sim.z + 0.05]} radius={0.025} color="#c8b080" capsule={false} />
      : (() => {
        const low = slopePoint(LEDGES[TOP].s + 0.3, tilt)
        return <Segment from={[ROPE.x, ropeTop.y + 0.1, ropeTop.z]} to={[ROPE.x, low.y + 0.9, low.z + 0.1]} radius={0.025} color="#c8b080" capsule={false} />
      })()}

    {phase !== 'climb' && phase !== 'rise' && <>
      <group position={[LEDGE_X, slopePoint(LEDGES[TOP].s, tilt).y + 0.8, slopePoint(LEDGES[TOP].s, tilt).z + 0.35]}>
        <mesh><boxGeometry args={[1.5, 0.2, 0.65]} /><meshStandardMaterial color="#a87938" /></mesh>
        {BALLS.map((b, i) => ball !== i && !out.includes(i) && <mesh key={i} position={[(i-1)*0.44, 0.31, 0]}>
          <sphereGeometry args={[0.21, 24, 16]} /><meshStandardMaterial color={b.color} emissive={b.color} emissiveIntensity={0.6} />
        </mesh>)}
      </group>
      {/* 最後の足場：第３ゾーンのノルマ達成後にせり出し、不正解で引っ込む */}
      <mesh position={[LANDING.x, relief.y - 0.12, relief.z + 0.5 * sim.landing * (1 - sim.retract)]} scale={[1, 1, Math.max(0.001, sim.landing * (1 - sim.retract))]}>
        <boxGeometry args={[LEDGE_W, 0.24, 1]} /><meshStandardMaterial color="#ffcb61" emissive="#754312" />
      </mesh>
    </>}
    {phase !== 'climb' && phase !== 'rise' && <>
    {/* 下の顔のレリーフ：口に玉をはめ、隣の四角いボタンで解答 */}
    <group position={[RELIEF.x, relief.y + 0.75, relief.z + 0.25]}>
      <mesh castShadow><boxGeometry args={[1.3, 1.4, 0.3]} /><meshStandardMaterial {...masonry('sandstone', [1, 1])} /></mesh>
      <mesh position={[0, 0.08, 0.18]} scale={[1, 1.2, 0.5]}><sphereGeometry args={[0.45, 24, 18]} /><meshStandardMaterial color="#b89466" roughness={0.7} /></mesh>
      {[-1, 1].map((side) => <mesh key={side} position={[side * 0.16, 0.24, 0.4]}><sphereGeometry args={[0.06, 10, 8]} /><meshBasicMaterial color="#20140c" /></mesh>)}
      <mesh position={[0, -0.16, 0.39]}><circleGeometry args={[0.12, 20]} /><meshBasicMaterial color="#0a0604" /></mesh>
      {phase === 'judge' && ball !== null && <mesh position={[0, -0.16, 0.38]}><sphereGeometry args={[0.1, 16, 12]} /><meshStandardMaterial color={BALLS[ball].color} emissive={BALLS[ball].color} emissiveIntensity={0.6} /></mesh>}
      <mesh position={[0.48, -0.45, 0.17]}><boxGeometry args={[0.2, 0.2, 0.08]} /><meshStandardMaterial color="#c02b20" emissive={phase === 'judge' ? '#ff3020' : '#401008'} /></mesh>
    </group>

    </>}
    {/* 奈落：斜面の下と手前は底の見えない穴 */}
    <mesh position={[0, -7, 2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[30, 30]} /><meshStandardMaterial color="#020101" /></mesh>
    <pointLight position={[0, -3, 6]} intensity={6} distance={9} color="#a02010" />
    {[-1, 1].map((side) => <mesh key={side} receiveShadow position={[side * (SLOPE_WIDTH / 2 + 0.8), 4, -1]}><boxGeometry args={[1, 16, 16]} /><meshStandardMaterial color="#262c31" roughness={0.7} /></mesh>)}
    <Torch position={[-2.9, 6, 1.5]} intensity={18} distance={16} />
    <Torch position={[2.9, 6, 1.5]} intensity={18} distance={16} />
    <Torch position={[-2.9, 10, -4]} intensity={14} distance={14} />
    <Torch position={[2.9, 10, -4]} intensity={14} distance={14} />

    <group position={[sim.x, sim.y, sim.z]} rotation={[lean, 0, 0]}>
      <Player speed={sim.mode === 'stand' ? sim.speed : 0} facing={onRope ? 0 : sim.facing} pose={pose} shirt={crewShirt(turn)} />
      {/* 腰のポシェットの玉 */}
      {ball !== null && (phase === 'choose' || phase === 'final') && <mesh position={[0.2, 0.95, 0.1]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial color={BALLS[ball].color} emissive={BALLS[ball].color} emissiveIntensity={0.4} /></mesh>}
    </group>
    {/* 足元の影 */}
    {(sim.mode === 'air' || sim.mode === 'stand') && <mesh position={[sim.x, Math.max(slopeYAt(sim.z, tilt), standingTop(sim)) + 0.02, sim.z]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.26, 20]} /><meshBasicMaterial color="#000000" transparent opacity={0.4} depthWrite={false} /></mesh>}
  </>
}

// 真下にある足場の上面（なければ -∞）。
function standingTop(sim: Sim) {
  let best = -Infinity
  LEDGES.forEach((_, index) => {
    if (sim.reveal[index] < 0.99 || sim.retract > 0) return
    const box = ledgeBox(index, sim.tilt)
    if (Math.abs(sim.x - box.x) <= box.w / 2 && sim.z >= box.back - 0.05 && sim.z <= box.front + 0.05 && box.top <= sim.y + 0.05) best = Math.max(best, box.top)
  })
  return best
}

export function FloorStage({ onEnd, onExit }: { onEnd: (result: StageResult) => void; onExit: () => void }) {
  const keys = useKeys()
  const sim = useRef<Sim>(freshSim())
  const [, setFrame] = useState(0)
  const [phase, setPhase] = useState<Phase>('rise')
  const phaseRef = useRef<Phase>('rise')
  const [time, setTime] = useState(CLIMB_TIME)
  const [questions] = useState(() => NORMA.flatMap((count, i) => {
    const pool = shuffle(floorQuestions.filter(q => q.zone === i + 1))
    // 第２ゾーンの後半で、読みの区切りを変える問題に移る。
    if (i === 1) return [pool.find(q => !q.split)!, pool.find(q => q.split)!]
    return pool.slice(0, count)
  }))
  const [finalQuestion] = useState(() => shuffleOptions(shuffle(floorFinalQuestions)[0]))
  const [asked, setAsked] = useState(0)
  const [zoneCorrect, setZoneCorrect] = useState(0)
  const [answer, setAnswer] = useState('')
  const [feedback, setFeedback] = useState('床が 30° まで傾いていく…')
  const [revealing, setRevealing] = useState(false)
  const revealingRef = useRef(false)
  const answerInput = useRef<HTMLInputElement>(null)
  const [quizOpen, setQuizOpen] = useState(false)
  const [lives, setLives] = useState(3)
  const [misses, setMisses] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [ball, setBall] = useState<number | null>(null)
  // 坂落ちの試練で外れた玉。次の挑戦者はもう選べない。
  const [outBalls, setOutBalls] = useState<number[]>([])
  const outBallsRef = useRef<number[]>([])
  // いま立っているゾーンの番号（0 はスタート台、1〜3 がクイズの足場）。
  const zone = useRef(0)
  const quizOpenRef = useRef(false)
  const livesRef = useRef(3)
  const missesRef = useRef(0)
  const correctRef = useRef(0)
  const askedRef = useRef(0)
  const zoneCorrectRef = useRef(0)
  const ballRef = useRef<number | null>(null)
  const elapsed = useRef(0)
  const climbClock = useRef(0)
  const finalClock = useRef(0)
  const phaseClock = useRef(0)
  const finished = useRef(false)
  const jumpLatch = useRef(false)
  const lastTap = useRef({ code: '', time: 0 })
  const warned = useRef(false)
  const feedbackReason = useRef('時間切れで足場が引っ込み、奈落へ落ちた')

  const goPhase = (next: Phase) => { phaseRef.current = next; phaseClock.current = 0; setPhase(next) }
  const end = (ending: 'clear' | 'gameover', reason: string) => {
    if (finished.current) return
    finished.current = true
    onEnd({ ending, reason, correct: correctRef.current, misses: missesRef.current, elapsed: elapsed.current })
  }
  const endRef = useRef(end)
  endRef.current = end

  const openQuiz = (on: boolean) => { quizOpenRef.current = on; setQuizOpen(on) }

  // 共通ワードの回答。誤答のペナルティはない（その間も床は傾き続ける）。
  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    if (!quizOpenRef.current || phaseRef.current !== 'climb' || revealingRef.current || !answer.trim()) return
    const question = questions[askedRef.current]
    setAnswer('')
    if (!matchesFloorAnswer(question, answer)) {
      soundManager.play('wrong')
      missesRef.current += 1; setMisses(missesRef.current)
      setFeedback('不正解。２枚とも同じ読みになるように、もう一度！')
      answerInput.current?.focus()
      return
    }
    soundManager.play('correct')
    correctRef.current += 1; setCorrect(correctRef.current)
    zoneCorrectRef.current += 1; setZoneCorrect(zoneCorrectRef.current)
    revealingRef.current = true
    setRevealing(true)
    setFeedback('正解！　' + question.reading)
  }

  useEffect(() => {
    if (!revealing || phase !== 'climb') return
    const timer = window.setTimeout(() => {
      if (phaseRef.current !== 'climb') return
      revealingRef.current = false
      setRevealing(false)
      askedRef.current += 1; setAsked(askedRef.current)
      if (zoneCorrectRef.current >= NORMA[zone.current - 1]) {
        openQuiz(false)
        zoneCorrectRef.current = 0; setZoneCorrect(0)
        if (zone.current === TOP) {
          setFeedback('ノルマ達成！ 傾きが止まった。坂落ちの試練へ')
          ballRef.current = null
          goPhase('choose')
        } else {
          soundManager.play('platform')
          setFeedback(`ノルマ達成！ 傾きが止まり、対岸に第${zone.current + 1}ゾーンの足場が出た。跳び移れ`)
        }
      } else {
        answerInput.current?.focus()
        setFeedback(`このゾーンはあと ${NORMA[zone.current - 1] - zoneCorrectRef.current} 問`)
      }
    }, questions[askedRef.current]?.split ? 2900 : 1900)
    return () => window.clearTimeout(timer)
  }, [revealing, phase])

  const chooseBall = (index: number) => {
    if (phaseRef.current !== 'choose' && phaseRef.current !== 'final') return
    if (!atBalls(sim.current) || outBallsRef.current.includes(index)) return
    ballRef.current = index
    setBall(index)
    soundManager.play('select')
    setFeedback(`${BALLS[index].name}の玉をポシェットへ。左下の金色の足場へ`)
    if (phaseRef.current === 'choose') goPhase('final')
  }

  // 助走（同じ方向キーを２回）と玉選び（1/2/3）、レリーフへの解答（E）は keydown で受ける。
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.repeat || (phaseRef.current === 'climb' && quizOpenRef.current)) return
      if (MOVE_KEYS.includes(event.code)) {
        const now = performance.now()
        if (lastTap.current.code === event.code && now - lastTap.current.time < 300 && sim.current.mode === 'stand' && !sim.current.dash) {
          sim.current.dash = true
          soundManager.play('dash')
        }
        lastTap.current = { code: event.code, time: now }
      }
      if (['Digit1', 'Digit2', 'Digit3'].includes(event.code)) chooseBall(Number(event.code.slice(-1)) - 1)
      if (event.code === 'KeyE') answerRelief()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  })

  const answerRelief = () => {
    const s = sim.current
    if (phaseRef.current !== 'final' || s.mode !== 'landing' || ballRef.current === null) return
    if (Math.abs(s.x - RELIEF.x) > 0.8 || s.ropeS > RELIEF.s + 1.1) return
    soundManager.play('key')
    setFeedback(`${BALLS[ballRef.current].name}の玉を口にはめ、ボタンを押した…`)
    goPhase('judge')
  }

  // 奈落に落ちたら次の挑戦者（残り人数）が、最後に立っていた足場から続ける。
  const loseLife = () => {
    soundManager.play('miss')
    livesRef.current -= 1
    setLives(livesRef.current)
    missesRef.current += 1
    setMisses(missesRef.current)
    if (livesRef.current <= 0) { endRef.current('gameover', '挑戦者が全員、奈落の底へ落ちた'); return }
    const s = sim.current
    const box = ledgeBox(s.lastLedge, s.tilt)
    Object.assign(s, { mode: 'stand', ledge: s.lastLedge, x: LEDGES[s.lastLedge].x, y: box.top, z: box.back + LEDGE_DEPTH * 0.5, vx: 0, vy: 0, vz: 0, dash: false, facing: Math.PI })
    setFeedback(`奈落に落ちた！ 次の挑戦者が${s.lastLedge === 0 ? 'スタート台' : `第${s.lastLedge}ゾーン`}から続ける（残り ${livesRef.current} 人）`)
  }

  useEffect(() => {
    let previous = performance.now()
    let frame = 0
    const tick = (now: number) => {
      if (finished.current) return
      const rawDt = Math.max(0, (now - previous) / 1000)
      const dt = Math.min(rawDt, 0.05)
      previous = now
      const s = sim.current
      const ph = phaseRef.current
      elapsed.current += rawDt
      phaseClock.current += rawDt

      // ── 残り時間 ──
      if (ph === 'rise') {
        // 平らな床が 30° まで傾く。そこから 10 分の計測が始まる。
        s.tilt = Math.min(START_TILT, s.tilt + dt * RISE_RATE)
        if (s.tilt >= START_TILT) {
          soundManager.play('go')
          setFeedback('床が 30° に。10 分以内に第１ゾーンの足場へ登れ')
          goPhase('climb')
        }
      } else if (ph === 'climb') {
        climbClock.current += rawDt
        const remaining = Math.max(0, CLIMB_TIME - climbClock.current)
        setTime(remaining)
        if (remaining <= 60 && !warned.current) { warned.current = true; soundManager.play('warning') }
        if (remaining <= 0) { soundManager.play('timeup'); setFeedback('時間切れ！ 足場が引っ込んだ'); goPhase('collapse') }
      } else if (ph === 'choose' || ph === 'final' || ph === 'drop') {
        finalClock.current += rawDt
        const remaining = Math.max(0, FINAL_TIME - finalClock.current)
        setTime(remaining)
        if (remaining <= 0) { soundManager.play('timeup'); setFeedback('時間切れ！ 足場が引っ込んだ'); goPhase('collapse') }
      }

      // ── 床の傾き ──
      if ((ph === 'climb' && quizOpenRef.current && !revealingRef.current) || ph === 'choose' || ph === 'final' || ph === 'drop') {
        s.tilt = Math.min(MAX_TILT, s.tilt + dt * (ph === 'climb' ? TILT_RATE : FINAL_TILT_RATE))
      } else if (ph === 'level') {
        // 正解：床が水平に戻る。
        s.tilt = Math.max(0, s.tilt - dt * 18)
        if (s.tilt <= 0 && phaseClock.current > 3) { endRef.current('clear', '正しい玉を捧げ、床が水平に戻った'); return }
      }
      // 次の足場がせり出す。
      s.reveal = s.reveal.map((value, index) => index <= zone.current + (quizOpenRef.current || ph !== 'climb' ? 0 : 1) ? Math.min(1, value + dt * 1.2) : value)
      if (ph === 'collapse') s.retract = Math.min(1, s.retract + dt * 3)
      // 最後の足場は第３ゾーンのノルマ達成後にせり出し、不正解では引っ込む。
      if (ph === 'drop') s.landing = Math.max(0, s.landing - dt * 3)
      else if (ph !== 'rise' && ph !== 'climb') s.landing = Math.min(1, s.landing + dt * 0.8)

      // ── 体の動き ──
      const lateral = Number(pressed(keys.current, 'KeyD', 'ArrowRight')) - Number(pressed(keys.current, 'KeyA', 'ArrowLeft'))
      const forward = Number(pressed(keys.current, 'KeyW', 'ArrowUp')) - Number(pressed(keys.current, 'KeyS', 'ArrowDown'))
      const jumpKey = pressed(keys.current, 'Space')
      const tiltRad = rad(s.tilt)

      if (s.mode === 'stand') {
        const box = ledgeBox(s.ledge, s.tilt)
        const canMove = ph === 'climb' && !quizOpenRef.current
        if (s.retract > 0.3) {
          s.mode = 'abyss'; s.vx = 0; s.vy = 0; s.vz = 0.6
        } else if (ph === 'choose' && jumpKey && !jumpLatch.current) {
          s.mode = 'rope'; s.ropeS = LEDGES[TOP].s + 0.2; s.vx = 0; s.dash = false
          soundManager.play('select')
        } else if (canMove) {
          if (lateral === 0 && forward === 0) s.dash = false
          const target = lateral * (s.dash ? DASH : WALK)
          s.vx += (target - s.vx) * Math.min(1, dt * 9)
          s.x = Math.max(-SLOPE_WIDTH / 2 + 0.25, Math.min(SLOPE_WIDTH / 2 - 0.25, s.x + s.vx * dt))
          s.speed = Math.abs(s.vx)
          if (Math.abs(s.vx) > 0.3) s.facing = s.vx > 0 ? Math.PI / 2 : -Math.PI / 2
          else s.facing = Math.PI
          if (jumpKey && !jumpLatch.current) {
            // 踏み切り：上へ、W なら斜め上の斜面方向へも。
            s.mode = 'air'
            s.vy = JUMP_UP
            s.vz = forward > 0 ? -JUMP_FORWARD : forward < 0 ? 1 : 0
            s.dash = false
            soundManager.play('jump')
          } else if (Math.abs(s.x - box.x) > box.w / 2 + 0.08) {
            // 足場の端から踏み外した：斜面に落ちて滑る。
            s.mode = 'slide'; s.s = LEDGES[s.ledge].s - 0.15; s.vs = 0; s.dash = false
          }
        } else {
          s.speed = 0
          s.vx = 0
          s.facing = Math.PI
        }
        if (s.mode === 'stand') { s.y = box.top; s.z = box.back + LEDGE_DEPTH * 0.5 }
      } else if (s.mode === 'air') {
        const prevY = s.y
        s.y += (s.vy - G * dt / 2) * dt
        s.vy -= G * dt
        s.vx += lateral * 1.6 * dt
        s.x = Math.max(-SLOPE_WIDTH / 2 + 0.25, Math.min(SLOPE_WIDTH / 2 - 0.25, s.x + s.vx * dt))
        s.z += s.vz * dt
        // 足場に着地。
        let landed = -1
        LEDGES.forEach((_, index) => {
          if (landed >= 0 || s.reveal[index] < 0.95 || s.retract > 0) return
          const box = ledgeBox(index, s.tilt)
          if (s.vy < 0 && prevY >= box.top - 0.02 && s.y <= box.top && Math.abs(s.x - box.x) <= box.w / 2 + 0.05 && s.z >= box.back - 0.25 && s.z <= box.front + 0.1) landed = index
        })
        if (landed >= 0) {
          s.mode = 'stand'; s.ledge = landed; s.lastLedge = landed; s.vx *= 0.3; s.vz = 0; s.vy = 0
          soundManager.play('land')
          if (ph === 'climb' && landed === zone.current + 1 && !quizOpenRef.current) {
            zone.current = landed
            openQuiz(true)
            setFeedback(`第${landed}ゾーン到達！ ノルマ ${NORMA[landed - 1]} 問。床がまた傾きだす`)
          }
        } else if (s.z <= HINGE.z && s.y <= slopeYAt(s.z, s.tilt)) {
          // 斜面に触れた：ここからは滑り落ちる。斜面に沿った速さだけが残る。
          s.mode = 'slide'
          s.s = (HINGE.z - s.z) / Math.cos(tiltRad)
          s.vs = s.vy * Math.sin(tiltRad) - s.vz * Math.cos(tiltRad)
          s.vx *= 0.5
          soundManager.play('land')
        } else if (s.y < HINGE.y - 3) {
          s.mode = 'abyss'
        }
      } else if (s.mode === 'slide') {
        const prevS = s.s
        s.vs -= G * (Math.sin(tiltRad) - SLIDE_FRICTION * Math.cos(tiltRad)) * dt
        s.s += s.vs * dt
        s.vx *= Math.exp(-dt * 2)
        s.x = Math.max(-SLOPE_WIDTH / 2 + 0.25, Math.min(SLOPE_WIDTH / 2 - 0.25, s.x + s.vx * dt))
        // 下の足場に引っかかる。
        let caught = -1
        LEDGES.forEach((ledge, index) => {
          if (caught >= 0 || s.reveal[index] < 0.95 || s.retract > 0) return
          if (s.vs < 0 && prevS >= ledge.s && s.s < ledge.s && Math.abs(s.x - ledge.x) <= ledge.w / 2) caught = index
        })
        if (caught >= 0) {
          s.mode = 'stand'; s.ledge = caught; s.lastLedge = caught; s.vx = 0; s.vs = 0
          soundManager.play('land')
          setFeedback(caught === 0 ? 'スタート台まで滑り落ちた！' : `第${caught}ゾーンの足場に引っかかった！`)
        } else if (s.s <= 0) {
          // 斜面の下端から奈落へ。
          s.mode = 'abyss'
          s.vy = s.vs * Math.sin(tiltRad); s.vz = -s.vs * Math.cos(tiltRad)
        } else {
          const p = slopePoint(s.s, s.tilt)
          s.y = p.y; s.z = p.z
        }
      } else if (s.mode === 'abyss') {
        s.vy -= G * dt
        s.y += s.vy * dt
        s.z += s.vz * dt
        s.abyssTime += dt
        if (s.abyssTime > 1.4) {
          s.abyssTime = 0
          if (ph === 'collapse') { endRef.current('gameover', feedbackReason.current); return }
          loseLife()
          if (ph === 'drop' && !finished.current) {
            // 次の挑戦者が上の足場から、残り時間で坂落ちの試練に挑み直す。
            ballRef.current = null
            setBall(null)
            goPhase('choose')
            setFeedback(`次の挑戦者が挑む（残り ${livesRef.current} 人）。外れた色の玉はもうない。Space でロープをつかめ`)
          }
        }
      } else if (s.mode === 'landing') {
        const p = slopePoint(LANDING.s, s.tilt)
        s.y = p.y; s.z = p.z + 0.6
        if (ph === 'collapse') { s.mode = 'abyss'; s.vy = 0; s.vz = 0.5 }
      } else if (s.mode === 'rope') {
        // ロープで斜面を下る。S で下り、W でゆっくり登り、A / D で横へ振る。
        const descend = Number(pressed(keys.current, 'KeyS', 'ArrowDown')) * 2.4 - Number(pressed(keys.current, 'KeyW', 'ArrowUp')) * 0.9
        s.ropeS = ph === 'choose' ? LEDGES[TOP].s : Math.max(LANDING.s, Math.min(LEDGES[TOP].s, s.ropeS - descend * dt))
        s.vx += (lateral * 2.2 - s.vx) * Math.min(1, dt * 4)
        s.x = Math.max(-LEDGE_X, Math.min(LEDGE_X, s.x + s.vx * dt))
        if (ph === 'final' && s.ropeS <= LANDING.s && Math.abs(s.x - LANDING.x) <= LEDGE_W / 2) {
          s.mode = 'landing'; s.vx = 0; s.x = LANDING.x - 0.2
          soundManager.play('land')
        }
        const p = slopePoint(s.ropeS, s.tilt)
        s.y = p.y + 0.05; s.z = p.z + 0.25
        if (ph === 'collapse') { s.mode = 'abyss'; s.vy = 0; s.vz = 0.5 }
      }
      jumpLatch.current = jumpKey

      // ── 判定の演出 ──
      if (ph === 'judge' && phaseClock.current > 1.6) {
        if (ballRef.current === finalQuestion.answer) {
          soundManager.play('correct')
          setFeedback(`正解！ ${finalQuestion.explanation} 床が水平に戻っていく`)
          goPhase('level')
        } else {
          soundManager.play('wrong')
          const wrong = ballRef.current as number
          outBallsRef.current = [...outBallsRef.current, wrong]
          setOutBalls(outBallsRef.current)
          if (livesRef.current > 1) {
            // 番組と同じく、落ちるのは答えた人だけ。制限時間内なら残った人が何度でも挑める。
            setFeedback(`不正解… ${BALLS[wrong].name}ではなかった。足場が引っ込む`)
            goPhase('drop')
          } else {
            feedbackReason.current = '坂落ちの試練で不正解。足場が引っ込み、奈落へ落ちた'
            setFeedback(`不正解… 正しい意味は「${finalQuestion.options[finalQuestion.answer]}」。足場が引っ込む`)
            goPhase('collapse')
          }
          s.mode = 'abyss'; s.vy = 0; s.vz = 0.5
        }
      }

      setFrame((value) => value + 1)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const s = sim.current
  // 番組の引きの画：斜面を手前斜め上から見下ろし、人物を追う。
  const low = s.mode === 'landing' || s.mode === 'rope' || phase === 'judge' || phase === 'level'
  const camera: Vec3 = low ? [s.x * 0.2 + 0.5, s.y + 5.5, s.z + 9.5] : s.mode === 'abyss' ? [s.x * 0.2 + 0.5, s.y + 7, s.z + 10] : [s.x * 0.2 + 0.6, s.y + 3.8, s.z + 10.5]
  const target: Vec3 = low ? [s.x * 0.5, s.y + 0.6, s.z - 2.5] : s.mode === 'abyss' ? [s.x, s.y, s.z] : [s.x * 0.4, s.y - 0.9, s.z - 2]
  const question = questions[asked]
  const phaseLabel = phase === 'rise' ? '床が傾いていく' : phase === 'climb' ? (quizOpen ? `第${zone.current}ゾーン · ノルマ ${zoneCorrect} / ${NORMA[zone.current - 1]}` : `第${zone.current + 1}ゾーンへ移動`) : phase === 'level' ? '床が水平に' : '坂落ちの試練'

  return <div className="play-screen">
    <div className="game-viewport"><GameCanvas camera={camera} target={target} follow={3.5} shake={phase === 'collapse' ? 0.5 : s.mode === 'slide' ? 0.25 : 0}>
      <FloorScene sim={s} phase={phase} ball={ball} out={outBalls} turn={3 - lives} />
    </GameCanvas></div>
    <Hud label="傾く床の間" time={time} correct={correct} misses={misses} warningAt={phase === 'climb' ? 60 : 20} phase={phaseLabel}>
      <CrewPill used={3 - lives} />
    </Hud>
    <div className="tilt-gauge" aria-label={`床の傾き ${s.tilt.toFixed(1)} 度`}><small>TILT</small><strong>{s.tilt.toFixed(1)}°</strong><i style={{ transform: `rotate(${-s.tilt}deg)` }} /></div>
    <button className="exit-button" onClick={onExit}>ステージ選択へ</button>

    {phase === 'climb' && quizOpen && question && <div className="challenge-panel floor-panel floor-quiz">
      <div className="eyebrow">共通ワードクイズ　／　第{zone.current}ゾーン　{asked + 1}問目</div>
      <div className="floor-pair">
        {question.descriptions.map((description, i) => {
          const tile = question.pair * 2 + i
          const rows = question.sheet ? 4 : 5
          const cut = question.split?.[i]
          return <figure key={tile}>
            <div role="img" aria-label={description} style={{
              backgroundImage: question.sheet ? 'url("./floor-pairs.png")' : 'url("./floor-clues.png")',
              backgroundSize: `400% ${rows * 100}%`,
              backgroundPosition: `${tile % 4 * 100 / 3}% ${Math.floor(tile / 4) * 100 / (rows - 1)}%`,
            }} />
            {revealing && <figcaption>{question.meanings[i]}{cut && <small>{question.reading.slice(0, cut)}｜{question.reading.slice(cut)}</small>}</figcaption>}
          </figure>
        })}
        <div className="floor-word">
          <h1>{question.split ? '区切りを変えると？' : '２枚に共通する読みは？'}</h1>
          <div className="floor-slots" aria-label={revealing ? question.reading : question.mask}>
            {[...question.mask].map((char, i) => {
              const blank = char === '□'
              const typed = floorKana(answer)
              const index = typed.length === question.reading.length ? i : question.mask.slice(0, i).split('□').length - 1
              return <span key={i} className={blank ? 'blank' : ''}>{revealing ? question.reading[i] : blank ? typed[index] : char}</span>
            })}
          </div>
          <form className="answer-form" onSubmit={submit}>
            <input ref={answerInput} autoFocus readOnly={revealing} aria-label="共通する言葉" value={answer} onChange={e => setAnswer(e.target.value)}
              maxLength={24} autoComplete="off" placeholder="空欄だけ・全文どちらでも可" />
            <button type="submit" disabled={revealing}>回答 ↵</button>
          </form>
        </div>
      </div>
      <div className="feedback" role="status">{feedback}</div>
    </div>}
    {phase === 'rise' && <div className="floor-hint">
      <strong>床が傾いていく… {s.tilt.toFixed(1)}°</strong>
      <span>30° になったら 10 分の計測が始まる。まずは第１ゾーンの足場まで登れ</span>
    </div>}
    {phase === 'climb' && !quizOpen && <div className="floor-hint">
      <strong>{s.dash ? '助走中！ W ＋ Space で斜め上へ跳べ' : s.mode === 'slide' ? '滑り落ちている！' : zone.current === 0 ? '左の第１ゾーンの足場へ跳び移れ' : `対岸の第${zone.current + 1}ゾーンへ跳び移れ`}</strong>
      <span>A / D で足場の上を走る · 同じ方向キーを２回で助走 · W を押しながら Space で斜め上へジャンプ</span>
      <small>{feedback}</small>
    </div>}
    {(phase === 'choose' || phase === 'final') && atBalls(s) && <div className="challenge-panel floor-panel">
      <div className="eyebrow">坂落ちの試練 · 言葉の本来の意味</div>
      <h1>{finalQuestion.prompt}</h1>
      <p>{ball === null ? '1 / 2 / 3 で玉を選べ' : BALLS[ball].name + 'の玉を入手！ A ＋ S で左下の足場へ'}</p>
      <div className="floor-options color-options">{finalQuestion.options.map((option, index) => <button key={option} disabled={outBalls.includes(index)} style={{ '--zone': BALLS[index].color, opacity: outBalls.includes(index) ? 0.35 : undefined } as React.CSSProperties} onClick={() => chooseBall(index)}><small>{index + 1} · {BALLS[index].name}{outBalls.includes(index) ? ' · ✕' : ''}</small>{option}</button>)}</div>
    </div>}
    {phase === 'choose' && !atBalls(s) && <div className="floor-hint">
      <strong>{s.mode === 'stand' ? 'Space でロープをつかめ' : 'D で右の台座へ移動'}</strong>
      <span>{finalQuestion.prompt}</span>
      <small>対岸で玉を選び、左下の金色の足場へ</small>
    </div>}
    {phase === 'final' && ball !== null && !atBalls(s) && <div className="floor-hint">
      <strong>{s.mode === 'landing' ? 'E で玉をはめて解答！' : '左下の金色の足場へ降りろ'}</strong>
      <span>{BALLS[ball].name}の玉　{finalQuestion.options[ball]}</span>
      {s.mode === 'rope' && <small>A で左へ · S で下へ · 台座に戻ると持ち替え可能</small>}
    </div>}
    {(phase === 'judge' || phase === 'level' || phase === 'collapse' || phase === 'drop') && <div className="escape-prompt"><strong style={phase === 'collapse' || phase === 'drop' ? { color: '#ff7a64' } : undefined}>{phase === 'judge' ? '判定…' : phase === 'level' ? '床が水平に戻る' : '足場が引っ込んだ'}</strong><span>{feedback}</span></div>}
  </div>
}
