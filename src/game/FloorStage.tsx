import { useEffect, useRef, useState } from 'react'
import { CrewPill, GameCanvas, Hud, Player, crewNames, crewShirt, Segment, Torch, type Vec3 } from './components'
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
// 番組と同じく、左下の小さな足場（0 番、出題はない）から登り始め、右ちょい上の第１ゾーン、
// 左ちょい上の第２ゾーン、右上の第３ゾーンへと、左右の壁ぎわの角を交互に登る。
// 全員が上の段へ移った足場は引っ込むので、跳び移りに失敗するとそのまま奈落へ落ちる。
const LEDGE_W = 1.5
const LEDGE_X = SLOPE_WIDTH / 2 - LEDGE_W / 2
const LEDGES = [
  { s: 0.45, x: -LEDGE_X, w: LEDGE_W },
  { s: 2.4, x: LEDGE_X, w: LEDGE_W },
  { s: 4.5, x: -LEDGE_X, w: LEDGE_W },
  { s: 6.5, x: LEDGE_X, w: LEDGE_W },
] as const
const NORMA = [3, 2, 1] as const
// 問題番号はゾーンごとに 1 から数える。各ゾーンの最初の問題が、出題順の何番目か。
const ZONE_FIRST = [0, NORMA[0], NORMA[0] + NORMA[1]] as const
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
const BODY_HEIGHT = 1.75
// ロープ：上端の金具から斜面に沿って垂れる。下のレリーフの口に玉を入れ、隣のボタンで解答する。
// 玉の台は第３ゾーンの対岸、最後の足場は第３ゾーンの真下に出る。
const ROPE = { x: 1.6, s: 12.4 }
const LANDING = { x: LEDGE_X, s: 4.2 }
const RELIEF = { x: LANDING.x - 0.58, s: LANDING.s }
const BALL_X = -LEDGE_X
const BALLS = [
  { name: '赤', color: '#d84a3c' },
  { name: '青', color: '#3f7fd6' },
  { name: '黄', color: '#e6c040' },
] as const
const MOVE_KEYS = ['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']
// 挑戦者は 3 人（赤・青・黄）。最初は赤を操作し、残りの 2 人は COM が動かす。
const CREW = 3
// COM が跳び移りに失敗する割合。番組のように、仲間もときどき足を滑らせる。
const COM_FAIL = 0.15
const COM_LEAP_TIME = 1.05

const rad = (deg: number) => deg * Math.PI / 180
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
// 斜面上の点（下端からの距離 s）の、世界座標での高さと奥行き。
const slopePoint = (s: number, tilt: number) => ({ y: HINGE.y + s * Math.sin(rad(tilt)), z: HINGE.z - s * Math.cos(rad(tilt)) })
const slopeYAt = (z: number, tilt: number) => HINGE.y + (HINGE.z - z) * Math.tan(rad(tilt))
// 足場は斜面から水平に突き出す棚。上面の高さと、手前・奥の位置。
const ledgeBox = (index: number, tilt: number, out = 1) => {
  const ledge = LEDGES[index]
  const base = slopePoint(ledge.s, tilt)
  return { top: base.y, back: base.z, front: base.z + LEDGE_DEPTH * out, x: ledge.x, w: ledge.w }
}

// stand：足場の上、air：跳躍中、leap：COM の跳び移り（決まった軌道で動く）、slide：斜面を滑る、
// abyss：奈落へ落下中、rope：ロープにつかまる、landing：最後の足場の上、gone：脱落済み。
type Mode = 'stand' | 'air' | 'leap' | 'slide' | 'abyss' | 'rope' | 'landing' | 'gone'
type Phase = 'rise' | 'climb' | 'choose' | 'final' | 'judge' | 'drop' | 'level' | 'collapse'
type Leap = { from: Vec3; to: Vec3; t: number; target: number; fail: boolean; slideS: number }
type Body = {
  id: number
  mode: Mode
  x: number; y: number; z: number
  vx: number; vy: number; vz: number
  s: number; vs: number
  ledge: number
  lastLedge: number
  facing: number
  speed: number
  dash: boolean
  ropeS: number
  abyssTime: number
  // 足場が引っ込んで落ちた人。斜面を滑っても、もう下の足場には引っかからない。
  doomed: boolean
  // COM：次に動き出すまでの待ち時間と、跳び移りの軌道。
  wait: number
  leap: Leap | null
}
type World = {
  tilt: number
  reveal: number[]
  retract: number
  // 足場ごとの引っ込み具合（0〜1）。全員が上の段へ移ると引っ込む。
  hide: number[]
  // 坂落ちの試練の「最後の足場」のせり出し（0〜1）。
  landing: number
}

const freshBodies = (): Body[] => Array.from({ length: CREW }, (_, id) => {
  const box = ledgeBox(0, START_TILT)
  return {
    id, mode: 'stand', x: LEDGES[0].x + (id - 1) * 0.42, y: box.top, z: box.back + LEDGE_DEPTH * 0.5,
    vx: 0, vy: 0, vz: 0, s: 0, vs: 0, ledge: 0, lastLedge: 0, facing: Math.PI, speed: 0, dash: false,
    ropeS: ROPE.s, abyssTime: 0, doomed: false, wait: 0.8 + id * 0.7, leap: null,
  }
})
const freshWorld = (): World => ({ tilt: 0, reveal: [1, 1, 0, 0], hide: [0, 0, 0, 0], retract: 0, landing: 0 })
// 足場に乗れる（せり出しきっていて、引っ込んでいない）か。
const solid = (w: World, index: number) => w.reveal[index] >= 0.95 && w.retract === 0 && w.hide[index] === 0
const atBalls = (b: Body) => b.mode === 'rope' && b.x <= BALL_X + 0.65 && Math.abs(b.ropeS - LEDGES[TOP].s) < 0.8
// まだ動ける（落ちている最中でも脱落済みでもない）人。
const active = (b: Body) => b.mode !== 'gone' && b.mode !== 'abyss' && !b.doomed

function CrewMember({ body, tilt, carry }: { body: Body; tilt: number; carry: number | null }) {
  if (body.mode === 'gone') return null
  const tiltRad = rad(tilt)
  const onRope = body.mode === 'rope'
  const sliding = body.mode === 'slide'
  const pose = onRope ? 'hang' : sliding || body.mode === 'abyss' ? 'fall' : body.mode === 'air' || body.mode === 'leap' ? 'brace' : 'stand'
  // 斜面に沿ってすべる・ロープで下るときは、体を斜面と平行に近づける。
  const lean = sliding ? -(Math.PI / 2 - tiltRad) * 0.8 : onRope ? -tiltRad * 0.6 : 0
  // 滑っている間は、背中が斜面に埋まらないよう斜面の法線方向へ浮かせる。
  const lift = sliding ? 0.14 : 0
  return <group position={[body.x, body.y + lift * Math.cos(tiltRad), body.z + lift * Math.sin(tiltRad)]} rotation={[lean, 0, 0]}>
    <Player speed={body.mode === 'stand' ? body.speed : 0} facing={onRope ? 0 : body.facing} pose={pose} shirt={crewShirt(body.id)} />
    {/* 腰のポシェットの玉 */}
    {carry !== null && <mesh position={[0.2, 0.95, 0.1]}><sphereGeometry args={[0.07, 12, 10]} /><meshStandardMaterial color={BALLS[carry].color} emissive={BALLS[carry].color} emissiveIntensity={0.4} /></mesh>}
  </group>
}

function FloorScene({ world, bodies, ctrl, phase, ball, out }: { world: World; bodies: Body[]; ctrl: number; phase: Phase; ball: number | null; out: readonly number[] }) {
  const tilt = world.tilt
  const tiltRad = rad(tilt)
  const top = slopePoint(SLOPE_LENGTH, tilt)
  const ropeTop = slopePoint(ROPE.s + 0.3, tilt)
  const relief = slopePoint(RELIEF.s, tilt)
  const hero = bodies[ctrl]
  const onRope = hero.mode === 'rope'
  const ballDeck = slopePoint(LEDGES[TOP].s, tilt)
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
      const outness = world.reveal[index] * (1 - world.retract) * (1 - world.hide[index])
      if (outness < 0.02) return null
      const box = ledgeBox(index, tilt, outness)
      const depth = LEDGE_DEPTH * outness
      const lit = index === hero.ledge && phase === 'climb'
      return <group key={index}>
        <mesh castShadow receiveShadow position={[ledge.x, box.top - 0.09, box.back + depth / 2]}>
          <boxGeometry args={[ledge.w, 0.18, depth]} />
          <meshPhysicalMaterial color={lit ? '#ffe7b8' : '#dcd6cc'} roughness={0.2} clearcoat={0.8} emissive={lit ? '#3a2408' : '#000000'} />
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
      ? <Segment from={[ROPE.x, ropeTop.y + 0.1, ropeTop.z]} to={[hero.x, hero.y + 1.7, hero.z + 0.05]} radius={0.025} color="#c8b080" capsule={false} />
      : (() => {
        const low = slopePoint(LEDGES[TOP].s + 0.3, tilt)
        return <Segment from={[ROPE.x, ropeTop.y + 0.1, ropeTop.z]} to={[ROPE.x, low.y + 0.9, low.z + 0.1]} radius={0.025} color="#c8b080" capsule={false} />
      })()}

    {/* 坂落ちの試練の仕掛けは、第３ゾーンのノルマを達成してから出す（時間切れで引っ込むときには出さない） */}
    {(world.landing > 0.01 || (phase !== 'climb' && phase !== 'rise' && phase !== 'collapse')) && <>
      <group position={[BALL_X, ballDeck.y + 0.8, ballDeck.z + 0.35]}>
        <mesh><boxGeometry args={[1.5, 0.2, 0.65]} /><meshStandardMaterial color="#a87938" /></mesh>
        {BALLS.map((b, i) => ball !== i && !out.includes(i) && <mesh key={i} position={[(i - 1) * 0.44, 0.31, 0]}>
          <sphereGeometry args={[0.21, 24, 16]} /><meshStandardMaterial color={b.color} emissive={b.color} emissiveIntensity={0.6} />
        </mesh>)}
      </group>
      {/* 最後の足場：第３ゾーンのノルマ達成後にせり出し、不正解で引っ込む */}
      <mesh position={[LANDING.x, relief.y - 0.12, relief.z + 0.5 * world.landing * (1 - world.retract)]} scale={[1, 1, Math.max(0.001, world.landing * (1 - world.retract))]}>
        <boxGeometry args={[LEDGE_W, 0.24, 1]} /><meshStandardMaterial color="#ffcb61" emissive="#754312" />
      </mesh>
      {/* 下の顔のレリーフ：口に玉をはめ、隣の四角いボタンで解答 */}
      <group position={[RELIEF.x, relief.y + 0.75, relief.z + 0.25]}>
        <mesh castShadow><boxGeometry args={[1.3, 1.4, 0.3]} /><meshStandardMaterial {...masonry('sandstone', [1, 1])} /></mesh>
        <mesh position={[0, 0.08, 0.18]} scale={[1, 1.2, 0.5]}><sphereGeometry args={[0.45, 24, 18]} /><meshStandardMaterial color="#b89466" roughness={0.7} /></mesh>
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.16, 0.24, 0.4]}><sphereGeometry args={[0.06, 10, 8]} /><meshBasicMaterial color="#20140c" /></mesh>)}
        <mesh position={[0, -0.16, 0.39]}><circleGeometry args={[0.12, 20]} /><meshBasicMaterial color="#0a0604" /></mesh>
        {phase === 'judge' && ball !== null && <mesh position={[0, -0.16, 0.38]}><sphereGeometry args={[0.1, 16, 12]} /><meshStandardMaterial color={BALLS[ball].color} emissive={BALLS[ball].color} emissiveIntensity={0.6} /></mesh>}
        <mesh position={[-0.48, -0.45, 0.17]}><boxGeometry args={[0.2, 0.2, 0.08]} /><meshStandardMaterial color="#c02b20" emissive={phase === 'judge' ? '#ff3020' : '#401008'} /></mesh>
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

    {bodies.map((body) => <CrewMember key={body.id} body={body} tilt={tilt}
      carry={body.id === ctrl && ball !== null && (phase === 'choose' || phase === 'final') ? ball : null} />)}
    {/* 足元の影 */}
    {bodies.map((body) => (body.mode === 'air' || body.mode === 'stand' || body.mode === 'leap') && <mesh key={body.id} position={[body.x, Math.max(slopeYAt(body.z, tilt), standingTop(body, world)) + 0.02, body.z]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[0.26, 20]} /><meshBasicMaterial color="#000000" transparent opacity={0.4} depthWrite={false} /></mesh>)}
  </>
}

// 真下にある足場の上面（なければ -∞）。
function standingTop(body: Body, world: World) {
  let best = -Infinity
  LEDGES.forEach((_, index) => {
    if (world.reveal[index] < 0.99 || !solid(world, index)) return
    const box = ledgeBox(index, world.tilt)
    if (Math.abs(body.x - box.x) <= box.w / 2 && body.z >= box.back - 0.05 && body.z <= box.front + 0.05 && box.top <= body.y + 0.05) best = Math.max(best, box.top)
  })
  return best
}

export function FloorStage({ onEnd, onExit }: { onEnd: (result: StageResult) => void; onExit: () => void }) {
  const keys = useKeys()
  const world = useRef<World>(freshWorld())
  const bodies = useRef<Body[]>(freshBodies())
  // いま操作している挑戦者の番号。落ちたら残った仲間に移る。
  const ctrlRef = useRef(0)
  const [ctrl, setCtrl] = useState(0)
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
  const [, setLives] = useState(CREW)
  const [misses, setMisses] = useState(0)
  const [correct, setCorrect] = useState(0)
  const [ball, setBall] = useState<number | null>(null)
  // 坂落ちの試練で外れた玉。次の挑戦者はもう選べない。
  const [outBalls, setOutBalls] = useState<number[]>([])
  const outBallsRef = useRef<number[]>([])
  // いま挑んでいるゾーンの番号（0 は最初の足場、1〜3 がクイズの足場）。
  const zone = useRef(0)
  const quizOpenRef = useRef(false)
  const livesRef = useRef(CREW)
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

  const hero = () => bodies.current[ctrlRef.current]
  const goPhase = (next: Phase) => { phaseRef.current = next; phaseClock.current = 0; setPhase(next) }
  const end = (ending: 'clear' | 'gameover', reason: string) => {
    if (finished.current) return
    finished.current = true
    onEnd({ ending, reason, correct: correctRef.current, misses: missesRef.current, elapsed: elapsed.current })
  }
  const endRef = useRef(end)
  endRef.current = end
  // クイズ中は答えの欄に出るので、仲間の様子の知らせはクイズの外でだけ出す。
  const notice = (text: string) => { if (!quizOpenRef.current) setFeedback(text) }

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
      setFeedback('ヒント　' + question.hint)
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
    if (!atBalls(hero()) || outBallsRef.current.includes(index)) return
    ballRef.current = index
    setBall(index)
    soundManager.play('select')
    setFeedback(`${BALLS[index].name}の玉をポシェットへ。右下の金色の足場へ`)
    if (phaseRef.current === 'choose') goPhase('final')
  }

  // 助走（同じ方向キーを２回）と玉選び（1/2/3）、レリーフへの解答（E）は keydown で受ける。
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement || event.repeat || (phaseRef.current === 'climb' && quizOpenRef.current)) return
      if (MOVE_KEYS.includes(event.code)) {
        const now = performance.now()
        const h = hero()
        if (lastTap.current.code === event.code && now - lastTap.current.time < 300 && h.mode === 'stand' && !h.dash) {
          h.dash = true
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
    const h = hero()
    if (phaseRef.current !== 'final' || h.mode !== 'landing' || ballRef.current === null) return
    if (Math.abs(h.x - RELIEF.x) > 0.8 || h.ropeS > RELIEF.s + 1.1) return
    soundManager.play('key')
    setFeedback(`${BALLS[ballRef.current].name}の玉を口にはめ、ボタンを押した…`)
    goPhase('judge')
  }

  // 奈落の底まで落ちた人が脱落する。操作していた人なら、残った仲間のうち一番上にいる人に操作が移る。
  const loseMember = (b: Body) => {
    b.mode = 'gone'
    b.leap = null
    soundManager.play('miss')
    livesRef.current -= 1
    setLives(livesRef.current)
    missesRef.current += 1
    setMisses(missesRef.current)
    if (livesRef.current <= 0) { endRef.current('gameover', '挑戦者が全員、奈落の底へ落ちた'); return }
    if (b.id !== ctrlRef.current) {
      notice(`${crewNames[b.id]}が奈落へ落ちた…（残り ${livesRef.current} 人）`)
      return
    }
    const next = bodies.current.filter(active).sort((a, c) => c.ledge - a.ledge)[0]
      ?? bodies.current.find((other) => other.mode !== 'gone')
    if (!next) { endRef.current('gameover', '挑戦者が全員、奈落の底へ落ちた'); return }
    ctrlRef.current = next.id
    setCtrl(next.id)
    next.dash = false
    const where = next.ledge === 0 ? '最初の足場' : `第${next.ledge}ゾーン`
    if (phaseRef.current === 'drop') {
      // 次の挑戦者が上の足場から、残り時間で坂落ちの試練に挑み直す。
      ballRef.current = null
      setBall(null)
      goPhase('choose')
      setFeedback(`${crewNames[next.id]}が挑む（残り ${livesRef.current} 人）。外れた色の玉はもうない。${next.ledge === TOP ? 'Space でロープをつかめ' : '第３ゾーンまで登れ'}`)
    } else {
      setFeedback(`奈落に落ちた！ ${where}にいる${crewNames[next.id]}が続ける（残り ${livesRef.current} 人）`)
    }
  }

  // COM の仲間：操作している人のいる足場（坂落ちの試練では第３ゾーン）まで、一段ずつ跳び移って付いてくる。
  const comThink = (b: Body, dt: number, ph: Phase) => {
    const w = world.current
    const h = hero()
    const goal = ph === 'climb' ? Math.max(b.ledge, h.mode === 'stand' ? h.ledge : h.lastLedge)
      : ph === 'choose' || ph === 'final' || ph === 'judge' || ph === 'drop' ? TOP : b.ledge
    const cur = LEDGES[b.ledge]
    if (b.ledge >= goal || w.reveal[b.ledge + 1] < 0.99 || !solid(w, b.ledge + 1)) {
      // 待っている間は、足場の上で仲間と重ならない位置へ寄る。
      const spot = cur.x + (b.id - 1) * 0.42
      const dx = spot - b.x
      b.vx = Math.abs(dx) > 0.05 ? Math.sign(dx) * WALK * 0.6 : 0
      b.x += b.vx * dt
      b.speed = Math.abs(b.vx)
      b.facing = Math.abs(b.vx) > 0.1 ? (b.vx > 0 ? Math.PI / 2 : -Math.PI / 2) : Math.PI
      return
    }
    b.wait -= dt
    if (b.wait > 0) { b.speed = 0; b.facing = Math.PI; return }
    const next = b.ledge + 1
    const target = LEDGES[next]
    // 対岸に近い側の端まで助走してから跳ぶ。
    const edge = clamp(target.x, cur.x - cur.w / 2 + 0.2, cur.x + cur.w / 2 - 0.2)
    if (Math.abs(b.x - edge) > 0.06) {
      const dir = Math.sign(edge - b.x)
      b.vx = dir * DASH * 0.85
      b.x = dir > 0 ? Math.min(edge, b.x + b.vx * dt) : Math.max(edge, b.x + b.vx * dt)
      b.speed = Math.abs(b.vx)
      b.facing = dir > 0 ? Math.PI / 2 : -Math.PI / 2
      return
    }
    const dir = Math.sign(target.x - cur.x) || 1
    const fail = Math.random() < COM_FAIL
    const box = ledgeBox(next, w.tilt)
    let to: Vec3
    let slideS = 0
    if (fail) {
      // 跳び移りに失敗：足場の手前の斜面に落ちて滑る。
      slideS = target.s - 0.25
      const p = slopePoint(slideS, w.tilt)
      to = [target.x - dir * (target.w / 2 + 0.15 + Math.random() * 0.45), p.y, p.z]
    } else {
      to = [target.x - dir * 0.15 + (b.id - 1) * 0.2, box.top, box.back + LEDGE_DEPTH * 0.5]
    }
    b.mode = 'leap'
    b.leap = { from: [b.x, b.y, b.z], to, t: 0, target: next, fail, slideS }
    b.facing = dir > 0 ? Math.PI / 2 : -Math.PI / 2
    b.speed = 0
    soundManager.play('jump')
  }

  useEffect(() => {
    let previous = performance.now()
    let frame = 0
    const tick = (now: number) => {
      if (finished.current) return
      const rawDt = Math.max(0, (now - previous) / 1000)
      const dt = Math.min(rawDt, 0.05)
      previous = now
      const w = world.current
      const ph = phaseRef.current
      elapsed.current += rawDt
      phaseClock.current += rawDt

      // ── 残り時間 ──
      if (ph === 'rise') {
        // 平らな床が 30° まで傾く。そこから 10 分の計測が始まる。
        w.tilt = Math.min(START_TILT, w.tilt + dt * RISE_RATE)
        if (w.tilt >= START_TILT) {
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
        w.tilt = Math.min(MAX_TILT, w.tilt + dt * (ph === 'climb' ? TILT_RATE : FINAL_TILT_RATE))
      } else if (ph === 'level') {
        // 正解：床が水平に戻る。
        w.tilt = Math.max(0, w.tilt - dt * 18)
        if (w.tilt <= 0 && phaseClock.current > 3) { endRef.current('clear', '正しい玉を捧げ、床が水平に戻った'); return }
      }
      // 次の足場がせり出す。
      w.reveal = w.reveal.map((value, index) => index <= zone.current + (quizOpenRef.current || ph !== 'climb' ? 0 : 1) ? Math.min(1, value + dt * 1.2) : value)
      if (ph === 'collapse') w.retract = Math.min(1, w.retract + dt * 3)
      // 全員が上の段に立ったら、下の足場は引っ込む（跳んでいる・滑っている人がいる間は待つ）。
      const alive = bodies.current.filter(active)
      const lowest = alive.every(b => b.mode === 'stand' || b.mode === 'rope' || b.mode === 'landing')
        ? Math.min(...alive.map(b => b.mode === 'stand' ? b.ledge : TOP)) : 0
      w.hide = w.hide.map((value, index) => index < lowest ? Math.min(1, value + dt * 1.5) : value)
      // 最後の足場は第３ゾーンのノルマ達成後にせり出し、不正解では引っ込む。
      if (ph === 'drop') w.landing = Math.max(0, w.landing - dt * 3)
      else if (ph === 'choose' || ph === 'final' || ph === 'judge' || ph === 'level') w.landing = Math.min(1, w.landing + dt * 0.8)

      // ── 体の動き ──
      const lateral = Number(pressed(keys.current, 'KeyD', 'ArrowRight')) - Number(pressed(keys.current, 'KeyA', 'ArrowLeft'))
      const forward = Number(pressed(keys.current, 'KeyW', 'ArrowUp')) - Number(pressed(keys.current, 'KeyS', 'ArrowDown'))
      const jumpKey = pressed(keys.current, 'Space')
      const tiltRad = rad(w.tilt)

      for (const s of bodies.current) {
        if (finished.current) return
        const mine = s.id === ctrlRef.current
        if (s.mode === 'stand') {
          const box = ledgeBox(s.ledge, w.tilt)
          // 坂落ちの試練でも、第３ゾーンより下にいれば登って追いつける。
          const canMove = (ph === 'climb' && !quizOpenRef.current) || (ph === 'choose' && s.ledge !== TOP)
          if (w.retract > 0.3) {
            s.mode = 'abyss'; s.vx = 0; s.vy = 0; s.vz = 0.6
          } else if (!mine) {
            if (ph !== 'rise' && ph !== 'collapse' && ph !== 'level') comThink(s, dt, ph)
            else { s.speed = 0; s.facing = Math.PI }
          } else if (ph === 'choose' && s.ledge === TOP && jumpKey && !jumpLatch.current) {
            s.mode = 'rope'; s.ropeS = LEDGES[TOP].s + 0.2; s.vx = 0; s.dash = false
            soundManager.play('select')
          } else if (canMove) {
            if (lateral === 0 && forward === 0) s.dash = false
            const target = lateral * (s.dash ? DASH : WALK)
            s.vx += (target - s.vx) * Math.min(1, dt * 9)
            s.x = clamp(s.x + s.vx * dt, -SLOPE_WIDTH / 2 + 0.25, SLOPE_WIDTH / 2 - 0.25)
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
        } else if (s.mode === 'leap' && s.leap) {
          // COM の跳び移り：放物線を描いて対岸の足場へ。失敗なら手前の斜面へ落ちる。
          const leap = s.leap
          leap.t = Math.min(1, leap.t + dt / COM_LEAP_TIME)
          const u = leap.t
          const [x0, y0, z0] = leap.from
          const [x1, y1, z1] = leap.to
          s.x = x0 + (x1 - x0) * u
          s.z = z0 + (z1 - z0) * u
          s.y = y0 + (y1 - y0) * u + 4 * 1.05 * u * (1 - u)
          if (w.retract > 0.3) { s.leap = null; s.mode = 'abyss'; s.vy = 0; s.vz = 0.3 }
          else if (u >= 1) {
            s.leap = null
            soundManager.play('land')
            if (leap.fail) {
              s.mode = 'slide'; s.s = leap.slideS; s.vs = -0.8; s.vx = 0
              notice(`${crewNames[s.id]}が跳び移りに失敗！ 斜面を滑り落ちる`)
            } else {
              s.mode = 'stand'; s.ledge = leap.target; s.lastLedge = leap.target; s.vx = 0
              s.wait = 0.9 + Math.random() * 1.6
            }
          }
        } else if (s.mode === 'air') {
          const prevY = s.y
          s.y += (s.vy - G * dt / 2) * dt
          s.vy -= G * dt
          s.vx += (mine ? lateral : 0) * 1.6 * dt
          s.x = clamp(s.x + s.vx * dt, -SLOPE_WIDTH / 2 + 0.25, SLOPE_WIDTH / 2 - 0.25)
          s.z += s.vz * dt
          // 足場の真下から跳び上がったら、頭がぶつかって止まる（すり抜けない）。
          LEDGES.forEach((_, index) => {
            if (s.vy <= 0 || !solid(w, index)) return
            const box = ledgeBox(index, w.tilt)
            const under = box.top - 0.18
            if (prevY + BODY_HEIGHT <= under && s.y + BODY_HEIGHT > under && Math.abs(s.x - box.x) <= box.w / 2 && s.z >= box.back - 0.1 && s.z <= box.front) {
              s.y = under - BODY_HEIGHT; s.vy = 0
            }
          })
          // 足場に着地。
          let landed = -1
          LEDGES.forEach((_, index) => {
            if (landed >= 0 || !solid(w, index)) return
            const box = ledgeBox(index, w.tilt)
            if (s.vy < 0 && prevY >= box.top - 0.02 && s.y <= box.top && Math.abs(s.x - box.x) <= box.w / 2 + 0.05 && s.z >= box.back - 0.25 && s.z <= box.front + 0.1) landed = index
          })
          if (landed >= 0) {
            s.mode = 'stand'; s.ledge = landed; s.lastLedge = landed; s.vx *= 0.3; s.vz = 0; s.vy = 0
            soundManager.play('land')
            if (mine && ph === 'climb' && landed === zone.current + 1 && !quizOpenRef.current) {
              zone.current = landed
              openQuiz(true)
              setFeedback(`第${landed}ゾーン到達！ ノルマ ${NORMA[landed - 1]} 問。床がまた傾きだす`)
            }
          } else if (s.z <= HINGE.z && s.y <= slopeYAt(s.z, w.tilt)) {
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
          s.x = clamp(s.x + s.vx * dt, -SLOPE_WIDTH / 2 + 0.25, SLOPE_WIDTH / 2 - 0.25)
          // 下の足場に引っかかる（足場が引っ込んで落ちた人は、もう引っかからない）。
          let caught = -1
          if (!s.doomed) LEDGES.forEach((ledge, index) => {
            if (caught >= 0 || !solid(w, index)) return
            if (s.vs < 0 && prevS >= ledge.s && s.s < ledge.s && Math.abs(s.x - ledge.x) <= ledge.w / 2) caught = index
          })
          if (caught >= 0) {
            s.mode = 'stand'; s.ledge = caught; s.lastLedge = caught; s.vx = 0; s.vs = 0
            s.wait = 1 + Math.random()
            soundManager.play('land')
            const where = caught === 0 ? '最初の足場' : `第${caught}ゾーンの足場`
            if (mine) setFeedback(`${where}に引っかかった！`)
            else notice(`${crewNames[s.id]}は${where}に引っかかった`)
          } else if (s.s <= 0) {
            // 斜面の下端から奈落へ。
            s.mode = 'abyss'
            s.vy = s.vs * Math.sin(tiltRad); s.vz = -s.vs * Math.cos(tiltRad)
            s.y = HINGE.y; s.z = HINGE.z + 0.01
          } else {
            const p = slopePoint(s.s, w.tilt)
            s.y = p.y; s.z = p.z
          }
        } else if (s.mode === 'abyss') {
          s.vy -= G * dt
          s.y += s.vy * dt
          s.z += s.vz * dt
          if (s.z < HINGE.z - 0.05 && s.y < slopeYAt(s.z, w.tilt)) {
            // 斜面の上で足場を失った：斜面を突き抜けず、斜面に落ちてから下端まで滑り落ちる。
            s.mode = 'slide'
            s.doomed = true
            s.s = (HINGE.z - s.z) / Math.cos(tiltRad)
            s.vs = Math.min(-0.5, s.vy * Math.sin(tiltRad) - s.vz * Math.cos(tiltRad))
            const p = slopePoint(s.s, w.tilt)
            s.y = p.y; s.z = p.z
          } else {
            s.abyssTime += dt
            if (s.abyssTime > 1.4) {
              s.abyssTime = 0
              if (ph === 'collapse' && mine) { endRef.current('gameover', feedbackReason.current); return }
              loseMember(s)
            }
          }
        } else if (s.mode === 'landing') {
          const p = slopePoint(LANDING.s, w.tilt)
          s.y = p.y; s.z = p.z + 0.6
          if (ph === 'collapse') { s.mode = 'abyss'; s.vy = 0; s.vz = 0.5 }
        } else if (s.mode === 'rope') {
          // ロープで斜面を下る。S で下り、W でゆっくり登り、A / D で横へ振る。
          const descend = Number(pressed(keys.current, 'KeyS', 'ArrowDown')) * 2.4 - Number(pressed(keys.current, 'KeyW', 'ArrowUp')) * 0.9
          s.ropeS = ph === 'choose' ? LEDGES[TOP].s : clamp(s.ropeS - descend * dt, LANDING.s, LEDGES[TOP].s)
          s.vx += (lateral * 2.2 - s.vx) * Math.min(1, dt * 4)
          s.x = clamp(s.x + s.vx * dt, -LEDGE_X, LEDGE_X)
          if (ph === 'final' && s.ropeS <= LANDING.s && Math.abs(s.x - LANDING.x) <= LEDGE_W / 2) {
            s.mode = 'landing'; s.vx = 0; s.x = LANDING.x + 0.2
            soundManager.play('land')
          }
          const p = slopePoint(s.ropeS, w.tilt)
          s.y = p.y + 0.05; s.z = p.z + 0.25
          if (ph === 'collapse') { s.mode = 'abyss'; s.vy = 0; s.vz = 0.5 }
        }
      }
      jumpLatch.current = jumpKey

      // ── 判定の演出 ──
      if (ph === 'judge' && phaseClock.current > 1.6) {
        const s = hero()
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

  const w = world.current
  const s = bodies.current[ctrl]
  // 番組の引きの画：斜面を手前斜め上から見下ろし、操作している人を追う。
  const low = s.mode === 'landing' || s.mode === 'rope' || phase === 'judge' || phase === 'level'
  const camera: Vec3 = low ? [s.x * 0.2 + 0.5, s.y + 5.5, s.z + 9.5] : s.mode === 'abyss' ? [s.x * 0.2 + 0.5, s.y + 7, s.z + 10] : [s.x * 0.2 + 0.6, s.y + 3.8, s.z + 10.5]
  const target: Vec3 = low ? [s.x * 0.5, s.y + 0.6, s.z - 2.5] : s.mode === 'abyss' ? [s.x, s.y, s.z] : [s.x * 0.4, s.y - 0.9, s.z - 2]
  const question = questions[asked]
  const number = zone.current > 0 ? asked - ZONE_FIRST[zone.current - 1] + 1 : 1
  const phaseLabel = phase === 'rise' ? '床が傾いていく' : phase === 'climb' ? (quizOpen ? `第${zone.current}ゾーン · ノルマ ${zoneCorrect} / ${NORMA[zone.current - 1]}` : `第${zone.current + 1}ゾーンへ移動`) : phase === 'level' ? '床が水平に' : phase === 'collapse' ? '足場が引っ込んだ' : '坂落ちの試練'
  const nextLedge = LEDGES[Math.min(TOP, s.ledge + 1)]
  const nextSide = nextLedge.x > s.x ? '右' : '左'

  return <div className="play-screen">
    <div className="game-viewport"><GameCanvas camera={camera} target={target} follow={3.5} shake={phase === 'collapse' ? 0.5 : s.mode === 'slide' ? 0.25 : 0}>
      <FloorScene world={w} bodies={bodies.current} ctrl={ctrl} phase={phase} ball={ball} out={outBalls} />
    </GameCanvas></div>
    <Hud label="傾く床の間" time={time} correct={correct} misses={misses} warningAt={phase === 'climb' ? 60 : 20} phase={phaseLabel}>
      <CrewPill out={bodies.current.map((b) => b.mode === 'gone')} />
      <span className="key-pill">操作 <span style={{ color: crewShirt(ctrl) }}>●</span> {crewNames[ctrl]}</span>
    </Hud>
    <div className="tilt-gauge" aria-label={`床の傾き ${w.tilt.toFixed(1)} 度`}><small>TILT</small><strong>{w.tilt.toFixed(1)}°</strong><i style={{ transform: `rotate(${-w.tilt}deg)` }} /></div>
    <button className="exit-button" onClick={onExit}>ステージ選択へ</button>

    {phase === 'climb' && quizOpen && question && <div className="challenge-panel floor-panel floor-quiz">
      <div className="eyebrow">共通ワードクイズ　／　第{zone.current}ゾーン　第{number}問</div>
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
      <strong>床が傾いていく… {w.tilt.toFixed(1)}°</strong>
      <span>30° になったら 10 分の計測が始まる。まずは右の第１ゾーンの足場まで登れ</span>
    </div>}
    {phase === 'climb' && !quizOpen && <div className="floor-hint">
      <strong>{s.dash ? '助走中！ W ＋ Space で斜め上へ跳べ' : s.mode === 'slide' ? '滑り落ちている！' : s.ledge < zone.current ? `${nextSide}の第${s.ledge + 1}ゾーンへ登り直せ` : zone.current === 0 ? '右の第１ゾーンの足場へ跳び移れ' : `対岸（${nextSide}）の第${zone.current + 1}ゾーンへ跳び移れ`}</strong>
      <span>A / D で足場の上を走る · 同じ方向キーを２回で助走 · W を押しながら Space で斜め上へジャンプ</span>
      <small>{feedback}</small>
    </div>}
    {(phase === 'choose' || phase === 'final') && atBalls(s) && <div className="challenge-panel floor-panel">
      <div className="eyebrow">坂落ちの試練 · 言葉の本来の意味</div>
      <h1>{finalQuestion.prompt}</h1>
      <p>{ball === null ? '1 / 2 / 3 で玉を選べ' : BALLS[ball].name + 'の玉を入手！ D ＋ S で右下の足場へ'}</p>
      <div className="floor-options color-options">{finalQuestion.options.map((option, index) => <button key={option} disabled={outBalls.includes(index)} style={{ '--zone': BALLS[index].color, opacity: outBalls.includes(index) ? 0.35 : undefined } as React.CSSProperties} onClick={() => chooseBall(index)}><small>{index + 1} · {BALLS[index].name}{outBalls.includes(index) ? ' · ✕' : ''}</small>{option}</button>)}</div>
    </div>}
    {phase === 'choose' && !atBalls(s) && <div className="floor-hint">
      <strong>{s.mode === 'stand' ? (s.ledge === TOP ? 'Space でロープをつかめ' : `${nextSide}の第${s.ledge + 1}ゾーンへ登れ`) : 'A で左の台座へ移動'}</strong>
      <span>{finalQuestion.prompt}</span>
      <small>対岸で玉を選び、右下の金色の足場へ</small>
    </div>}
    {phase === 'final' && ball !== null && !atBalls(s) && <div className="floor-hint">
      <strong>{s.mode === 'landing' ? 'E で玉をはめて解答！' : '右下の金色の足場へ降りろ'}</strong>
      <span>{BALLS[ball].name}の玉　{finalQuestion.options[ball]}</span>
      {s.mode === 'rope' && <small>D で右へ · S で下へ · 台座に戻ると持ち替え可能</small>}
    </div>}
    {(phase === 'judge' || phase === 'level' || phase === 'collapse' || phase === 'drop') && <div className="escape-prompt"><strong style={phase === 'collapse' || phase === 'drop' ? { color: '#ff7a64' } : undefined}>{phase === 'judge' ? '判定…' : phase === 'level' ? '床が水平に' : '足場が引っ込んだ'}</strong><span>{feedback}</span></div>}
  </div>
}
