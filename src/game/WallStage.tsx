import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import type { Group, Mesh } from 'three'
import { GameCanvas, Hud, Player, Segment } from './components'
import { BALL_RADIUS, RAIL_LENGTH, RAIL_MAX, RAIL_MIN, RAIL_START_Z, RAIL_TOP, TUBE_MOUTH_Y, TUBE_RADIUS, TUBE_Z, railPoint } from './physics'
import { castIron } from './textures'
import { useKeys } from './useKeys'
import type { StageResult } from './MummyStage'
import { WallGame, colors, paint, type Ball } from './wallGame'

const PANEL_WIDTH = 2.1
export function WallStage({ onEnd, onExit }: { onEnd: (result: StageResult) => void; onExit: () => void }) {
  const keys = useKeys()
  const [game] = useState(() => new WallGame())
  const [, redraw] = useState(0)
  useEffect(() => {
    let previous = performance.now()
    let frame = 0
    const down = (e: KeyboardEvent) => { if (!e.repeat) game.input(e.code) }
    const tick = (now: number) => {
      game.tick(Math.max(0, now - previous) / 1000, keys.current)
      previous = now
      if (game.result) {
        onEnd({ ...game.result, correct: game.correct, misses: game.misses, elapsed: game.elapsed })
        return
      }
      redraw(now)
      frame = requestAnimationFrame(tick)
    }
    window.addEventListener('keydown', down)
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); window.removeEventListener('keydown', down) }
  }, [game, keys, onEnd])

  const { phase, inQuiz, gap, answers, team, question, active, playerZ, unlocked, held, turned } = game
  const select = phase === 'select'
  const reveal = phase === 'reveal'
  const rail = phase === 'rail'
  const status = inQuiz ? select ? '挑戦者を選択' : `全員正解 ${game.points} / 3` :
    `${colors[active]} · ${rail ? '鉄球の試練' : phase === 'closed' ? '脱落' : '安全地帯へ'}`
  return <div className="play-screen wall-game">
    <div className="game-viewport">
      <GameCanvas camera={inQuiz ? [0, 3.6, 7.4] : rail ? [1.9, 2.3, 0.6] : [0, 2.25, playerZ + 3.5]}
        target={inQuiz ? [0, 1.3, 0] : rail ? [0, 0.85, 0] : [0, 1.1, playerZ - 2]}
        shake={phase === 'closed' ? 0.5 : 0} rim={false} fog={['#0d0c0b', 8, 30]}>
        {inQuiz ? <>
          <WallCorridor />
          {[-1, 1].map(side => <SideCrusher key={side} side={side} gap={gap} />)}
          {team.map((id, i) => <group key={id} position={[(i - (team.length - 1) / 2) * Math.min(1.1, gap / team.length), 0, 0]}
            scale={[Math.min(0.51, gap / team.length / PANEL_WIDTH), 1, 1]}>
            <FacePanel lever={answers[i] ?? null} reaction={reveal ? answers[i] === question.answer ? 'good' : 'bad' : 'idle'} squeeze={1 - gap / 3.6} />
            <mesh position={[0, 2.42, 0.62]}><boxGeometry args={[1.8, 0.12, 0.05]} /><meshBasicMaterial color={paint[id]} /></mesh>
          </group>)}
        </> : rail ? <>
          <WallCorridor />
          <RailRig halfGap={game.width} ball={game.ball} />
        </> : <>
          <WallCorridor length={23} back={-14} />
          {[-1, 1].map(side => <group key={side} position={[side * (2.25 - game.closing * 1.55), 0, -5]}><SlidingWall side={side} length={11} /></group>)}
          <mesh position={[0, 0.02, -11]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[4, 2]} /><meshStandardMaterial color="#5cd9bd" emissive="#168b7d" /></mesh>
          <Player position={[0, 0, playerZ]} speed={game.walk} facing={Math.PI} shirt={paint[active]} />
        </>}
      </GameCanvas>
    </div>
    <Hud label="壁の間" time={game.remaining} correct={game.correct} misses={game.misses} phase={status}>
      <span className="key-pill">解錠 {unlocked}/3 · 生還 {game.saved}人</span>
    </Hud>
    <button className="exit-button" onClick={onExit}>ステージ選択へ</button>
    {inQuiz && <div className="challenge-panel wall-panel">
      <div className="eyebrow">{select ? '壁停止 · 鉄球の試練' : `ひらめき二択 · LEVEL ${question.level}`}<span style={{ color: gap <= 0.8 ? '#ff655a' : undefined }}>壁の幅 {Math.ceil(gap * 100)} cm</span></div>
      <div className="wall-track"><i style={{width: gap / 3.6 * 100 + '%', background: gap <= 0.8 ? '#ff655a' : undefined}} /></div>
      {select ? <>
        <h1>誰が挑む？　数字キーで選択</h1>
        <p>30秒で鉄球を入れ、鍵を回して安全地帯へ。解錠は脱落しても有効。</p>
        {team.map(id => <button className="wall-member" key={id} style={{color: paint[id]}} onClick={() => game.input('Digit' + (id + 1))}>{id + 1}　{colors[id]}</button>)}
      </> : <>
        <h1>{question.prompt}</h1>
        <div className="choice-row">{question.options.map((opt, i) => <div key={i} className={reveal && i === question.answer ? 'pulled' : ''}>
          {i ? 'D →' : 'A ←'}<span>{opt}</span></div>)}</div>
        <div className="wall-votes">{team.map((id, i) => <b key={id} style={{color: paint[id]}}>{colors[id]}　{reveal ? (answers[i] ? '右' : '左') + (answers[i] === question.answer ? ' ○' : ' ×') : i < answers.length ? '回答済' : i === answers.length ? '◀ 回答中' : '待機'}</b>)}</div>
        <div className="feedback" role="status">{reveal ? game.feedback : '左から順に A / D で1人ずつ回答。全員正解で1点、3点で壁が停止！'}</div>
      </>}
    </div>}
    {rail && <div className="wall-locks" aria-label="宝箱の鍵">{[0, 1, 2].map(i =>
      <span key={i} className={i < unlocked ? 'open' : ''}>{i < unlocked ? '✓' : i + 1}</span>)}</div>}
    {rail && <div className="challenge-panel compact-panel">
      <div className="eyebrow">手持ち {held}本　今回の解錠 {turned}本　{game.needed > 1 ? `残り${game.needed}本が目標` : '鉄球の試練'}</div>
      <h1>{held ? 'E で鍵を回す' : turned ? 'W / ↑ 長押しで安全地帯へ' : '鉄球を青い筒に落とせ'}</h1>
      <p>D で広げて前進、A で狭めて減速。緑の範囲で転がし、筒の手前でさらに広げて落とす。解錠後は W で走る。</p>
      <div className="rail-meter"><span>A 狭い</span><div><i style={{left: (game.width - RAIL_MIN) / (RAIL_MAX - RAIL_MIN) * 100 + '%'}} /></div><span>広い D</span></div>
      <div className="feedback" role="status">{game.feedback}</div>
    </div>}
    {!rail && !inQuiz && <div className="escape-prompt"><strong>{phase === 'safe' ? '生還！' : phase === 'closed' ? '時間切れ・脱落' : 'W / ↑ で走れ'}</strong>
      <span>{phase === 'escape' ? `安全地帯まで ${Math.ceil(10 + playerZ)} m` : `${colors[active]}の解錠 ${turned}本 · 合計 ${unlocked}/3`}</span></div>}
  </div>
}

function RailRig({ halfGap, ball }: { halfGap: number; ball: Ball }) {
  const iron = castIron([1, 1])
  const end = railPoint(RAIL_LENGTH, halfGap)
  const steel = <meshStandardMaterial color="#9aa3a6" metalness={0.9} roughness={0.3} />
  return <group>
    {[-1, 1].map(side => <group key={side}>
      <Segment from={[side * 0.028, RAIL_TOP, RAIL_START_Z]} to={[side * (halfGap + 0.008), RAIL_TOP + 0.04, end.z]} radius={0.008} color="#c4cbce" capsule={false} />
      <mesh position={[side * 0.28, 0.75, 0]}><boxGeometry args={[0.008, 1.5, 1.9]} /><meshStandardMaterial color="#a1ecff" transparent opacity={0.12} depthWrite={false} /></mesh>
      {[-0.94, 0.94].map(z => <Segment key={z} from={[side * 0.28, 0, z]} to={[side * 0.28, 1.5, z]} radius={0.012} color="#94a5b5" capsule={false} />)}
    </group>)}
    {/* 球が出てくる赤い筒（上から一つずつ落ちてくる） */}
    <group position={[0, RAIL_TOP, RAIL_START_Z - 0.02]}>
      <mesh castShadow position={[0, 0.41, 0]}><cylinderGeometry args={[0.09, 0.09, 0.5, 28, 1, true]} /><meshStandardMaterial color="#c8322a" roughness={0.4} side={2} /></mesh>
      <mesh position={[0, 0.16, 0]}><cylinderGeometry args={[0.1, 0.1, 0.02, 28]} /><meshStandardMaterial color="#8f2019" roughness={0.5} /></mesh>
      <mesh castShadow position={[0, 0.07, -0.16]}><boxGeometry args={[0.36, 0.14, 0.18]} />{steel}</mesh>
    </group>
    <mesh visible={ball.mode !== 'out'} castShadow position={[0, ball.y, ball.z]} rotation={[ball.spin, 0, 0]}>
      <sphereGeometry args={[BALL_RADIUS, 32, 24]} />
      <meshStandardMaterial {...iron} metalness={0.6} roughness={0.35} bumpScale={0.001} color="#b8bec4" />
    </mesh>
    {/* 受けの青い筒 */}
    <group position={[0, 0, TUBE_Z]}>
      <mesh castShadow receiveShadow position={[0, TUBE_MOUTH_Y / 2, 0]}><cylinderGeometry args={[TUBE_RADIUS + 0.02, TUBE_RADIUS + 0.03, TUBE_MOUTH_Y, 32, 1, true]} /><meshStandardMaterial color="#2b67c4" roughness={0.4} side={2} /></mesh>
      <mesh position={[0, TUBE_MOUTH_Y - 0.01, 0]} rotation={[-Math.PI / 2, 0, 0]}><circleGeometry args={[TUBE_RADIUS, 32]} /><meshBasicMaterial color="#05070c" /></mesh>
      <mesh position={[0, TUBE_MOUTH_Y, 0]} rotation={[-Math.PI / 2, 0, 0]}><torusGeometry args={[TUBE_RADIUS + 0.02, 0.012, 10, 40]} /><meshStandardMaterial color="#cfd6de" metalness={0.8} roughness={0.3} /></mesh>
    </group>
  </group>
}

const SKIN = '#c99a74'

// 通路の中央に立つ石の顔はめ板。挑戦者は板の後ろに立ち、穴から顔と両手を出してレバーを握る。
// lever は引いたレバー（0 = 左 / A、1 = 右 / B）、reaction は正誤の表情、squeeze は壁の近さ（0〜1）。
function FacePanel({ lever, reaction, squeeze }: { lever: 0 | 1 | null; reaction: 'idle' | 'good' | 'bad'; squeeze: number }) {
  const head = useRef<Group>(null)
  const mouth = useRef<Mesh>(null)
  const lids = useRef<Mesh[]>([])
  const levers = useRef<(Group | null)[]>([])
  const live = useRef({ lever, reaction, squeeze })
  live.current = { lever, reaction, squeeze }
  useFrame((state, delta) => {
    const t = state.clock.elapsedTime
    const { lever: l, reaction: r, squeeze: q } = live.current
    if (head.current) {
      // 不正解で小刻みに震え、壁が近いほど左右を見回す。
      const tremble = r === 'bad' ? Math.sin(t * 60) * 0.025 : 0
      head.current.rotation.y = Math.sin(t * (0.8 + q * 2.4)) * (0.12 + q * 0.3) + tremble
      head.current.rotation.z = r === 'good' ? Math.sin(t * 9) * 0.08 : 0
      head.current.position.y = 1.78 + (r === 'good' ? Math.abs(Math.sin(t * 9)) * 0.02 : 0)
    }
    if (mouth.current) {
      const open = r === 'bad' ? 1.9 : r === 'good' ? 1.3 : 0.5 + q * 0.7
      mouth.current.scale.y += (open - mouth.current.scale.y) * Math.min(1, delta * 12)
      mouth.current.scale.x = r === 'good' ? 1.6 : 1
    }
    const blink = (t % 3.4) < 0.12 ? 1 : 0.08
    for (const lid of lids.current) if (lid) lid.scale.y = blink
    levers.current.forEach((node, index) => {
      if (!node) return
      const target = l === index ? -1.0 : 0
      node.rotation.x += (target - node.rotation.x) * Math.min(1, delta * 14)
    })
  })
  const bronze = <meshStandardMaterial color="#a8834f" metalness={0.85} roughness={0.35} />
  return <group position={[0, 0, 0.6]}>
    {/* 板：花崗岩。顔の穴と両手の穴の周りは青銅の縁 */}
    <mesh castShadow receiveShadow position={[0, 1.5, -0.2]}><boxGeometry args={[PANEL_WIDTH, 3, 0.36]} /><meshStandardMaterial color="#8b847a" roughness={0.6} /></mesh>
    {/* 板の縁の鉄枠 */}
    {[-1, 1].map((side) => <mesh key={`f${side}`} position={[side * (PANEL_WIDTH / 2 - 0.03), 1.5, -0.01]}><boxGeometry args={[0.06, 3, 0.04]} /><meshStandardMaterial color="#3b3a38" metalness={0.85} roughness={0.45} /></mesh>)}
    <mesh position={[0, 2.97, -0.01]}><boxGeometry args={[PANEL_WIDTH, 0.06, 0.04]} /><meshStandardMaterial color="#3b3a38" metalness={0.85} roughness={0.45} /></mesh>
    <mesh scale={[1.75, 1, 1]} position={[0, 1.76, -0.01]}><torusGeometry args={[0.19, 0.035, 10, 36]} />{bronze}</mesh>
    {[-1, 1].map((side) => <mesh key={side} position={[side * 0.55, 1.3, -0.01]}><torusGeometry args={[0.1, 0.03, 8, 24]} />{bronze}</mesh>)}
    <mesh scale={[1.75, 1, 1]} position={[0, 1.76, -0.019]}><circleGeometry args={[0.19, 32]} /><meshBasicMaterial color="#0a0706" /></mesh>
    {[-1, 1].map((side) => <mesh key={`h${side}`} position={[side * 0.55, 1.3, -0.019]}><circleGeometry args={[0.1, 24]} /><meshBasicMaterial color="#0a0706" /></mesh>)}
    {/* 顔 */}
    <group scale={[1.75, 1, 1]} ref={head} position={[0, 1.78, 0.02]}>
      <mesh castShadow scale={[0.88, 1, 0.95]}><sphereGeometry args={[0.13, 24, 18]} /><meshStandardMaterial color={SKIN} roughness={0.7} /></mesh>
      <mesh position={[0, 0.04, -0.015]} scale={[0.95, 0.85, 1]}><sphereGeometry args={[0.134, 20, 14, 0, Math.PI * 2, 0, 1.55]} /><meshStandardMaterial color="#231a14" roughness={1} /></mesh>
      {[-1, 1].map((side) => <group key={side} position={[side * 0.043, 0.012, 0.112]}>
        <mesh><sphereGeometry args={[0.019, 10, 8]} /><meshStandardMaterial color="#f4efe6" roughness={0.4} /></mesh>
        <mesh position={[0, 0, 0.012]}><sphereGeometry args={[0.01, 8, 6]} /><meshBasicMaterial color="#1a1310" /></mesh>
        <mesh ref={(node) => { if (node) lids.current[side > 0 ? 1 : 0] = node }} position={[0, 0.012, 0.006]}><boxGeometry args={[0.045, 0.03, 0.02]} /><meshStandardMaterial color={SKIN} /></mesh>
        <mesh position={[0, 0.045, 0.006]} rotation={[0, 0, side * (reaction === 'bad' ? -0.35 : 0.12)]}><boxGeometry args={[0.04, 0.008, 0.01]} /><meshStandardMaterial color="#231a14" /></mesh>
      </group>)}
      <mesh position={[0, -0.02, 0.128]}><sphereGeometry args={[0.017, 8, 6]} /><meshStandardMaterial color={SKIN} /></mesh>
      <mesh ref={mouth} position={[0, -0.062, 0.113]} scale={[1, 0.5, 1]}><sphereGeometry args={[0.022, 12, 8]} /><meshBasicMaterial color="#4a1712" /></mesh>
    </group>
    {/* 両手とレバー */}
    {[-1, 1].map((side, index) => <group key={`lever${side}`} position={[side * 0.55, 1.3, 0]}>
      <Segment from={[0, 0, -0.05]} to={[0, -0.02, 0.16]} radius={0.042} color={SKIN} />
      <group ref={(node) => { levers.current[index] = node }} position={[0, -0.04, 0.2]}>
        <mesh position={[0, -0.14, 0]}><cylinderGeometry args={[0.025, 0.025, 0.3, 10]} />{bronze}</mesh>
        <mesh position={[0, 0, 0]}><sphereGeometry args={[0.055, 14, 10]} /><meshStandardMaterial color={SKIN} roughness={0.75} /></mesh>
      </group>
      {/* レバーの上の灯：左は金（A）、右は青緑（B） */}
      <mesh position={[0, 0.78, 0.02]}><sphereGeometry args={[0.07, 16, 12]} /><meshStandardMaterial color={index === 0 ? '#d9a54f' : '#4fb7c0'} emissive={index === 0 ? '#d9a54f' : '#4fb7c0'} emissiveIntensity={lever === index ? 3 : 0.25} toneMapped={false} /></mesh>
      <mesh position={[0, 0.64, 0.0]}><planeGeometry args={[0.16, 0.12]} /><meshBasicMaterial color={index === 0 ? '#d9a54f' : '#4fb7c0'} /></mesh>
    </group>)}
    {lever !== null && <pointLight position={[lever === 0 ? -0.55 : 0.55, 2, 0.5]} intensity={4} distance={3} color={lever === 0 ? '#ffc061' : '#61e3ff'} />}
    <pointLight position={[0, 2.4, 1.6]} intensity={1.5} distance={4} color="#ffd9a8" />
  </group>
}

// 壁の間の通路：磨いた暗い床、天井、上からの照明、奥の鉄格子とその向こうの明かり。絵柄は入れない。
function WallCorridor({ length = 16, back = -6.1 }: { length?: number; back?: number }) {
  const lamps = Array.from({ length: Math.ceil(length / 4.5) }, (_, i) => back + 1.8 + i * 4.5)
  return <group>
    <mesh receiveShadow position={[0, -0.05, back + length / 2]}>
      <boxGeometry args={[12, 0.1, length]} />
      <meshPhysicalMaterial color="#3d3935" roughness={0.32} clearcoat={0.5} clearcoatRoughness={0.2} />
    </mesh>
    {/* 床の目地：大きな石板の継ぎ目だけ */}
    {Array.from({ length: Math.floor(length / 2) }, (_, i) => <mesh key={i} position={[0, 0.002, back + 1 + i * 2]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[12, 0.015]} /><meshBasicMaterial color="#1f1c1a" /></mesh>)}
    <mesh position={[0, 4.75, back + length / 2]} rotation={[Math.PI / 2, 0, 0]}><planeGeometry args={[12, length]} /><meshStandardMaterial color="#151413" roughness={0.9} /></mesh>
    {/* 天井の照明：細長い灯具から下へ */}
    {lamps.map((z) => <group key={z} position={[0, 4.68, z]}>
      <mesh><boxGeometry args={[1.6, 0.08, 0.22]} /><meshBasicMaterial color="#ffe2b0" toneMapped={false} /></mesh>
      <pointLight position={[0, -0.3, 0]} intensity={16} distance={8} decay={1.5} color="#ffdcae" />
    </group>)}
    {/* 奥：暗い奥まった壁と鉄格子、その向こうの明かり */}
    <mesh position={[0, 2.4, back - 1.2]}><planeGeometry args={[12, 5]} /><meshStandardMaterial color="#1b1917" roughness={1} /></mesh>
    <pointLight position={[0, 2.2, back - 0.8]} intensity={10} distance={6} color="#ffb070" />
    {Array.from({ length: 11 }, (_, index) => <mesh key={`bar-${index}`} castShadow position={[-4 + index * 0.8, 2.35, back]}>
      <cylinderGeometry args={[0.045, 0.045, 4.7, 10]} /><meshStandardMaterial color="#2e2d2b" metalness={0.9} roughness={0.5} />
    </mesh>)}
    {[0.1, 4.6].map((y) => <mesh key={y} position={[0, y, back]}><boxGeometry args={[8.4, 0.14, 0.14]} /><meshStandardMaterial color="#2e2d2b" metalness={0.9} roughness={0.5} /></mesh>)}
  </group>
}

// クイズ中に左右から迫る壁。挑戦者の並ぶ短い区画だけを挟み、外側の油圧の押し棒が壁を内へ押し出す。
// 正面のカメラから壁の端面と押し棒が見えるので、横から潰されに来ることが読み取れる。
const CRUSH_DEPTH = 3
const CRUSH_Z = -0.55
const RAM_BASE = 5.4
function SideCrusher({ side, gap }: { side: number; gap: number }) {
  const center = side * (gap / 2 + 0.45)
  const outer = center + side * 0.45
  const steel = <meshStandardMaterial color="#4a4d50" metalness={0.85} roughness={0.4} />
  return <group>
    <group position={[center, 0, CRUSH_Z]}><SlidingWall side={side} length={CRUSH_DEPTH} /></group>
    {/* 外側の押し棒：根元の筒は動かず、磨いた棒だけが壁と一緒に伸びる */}
    {[0.75, 2.35, 3.95].flatMap(y => [-0.85, 0.85].map(dz => <group key={`${y}${dz}`}>
      <Segment from={[side * RAM_BASE, y, CRUSH_Z + dz]} to={[outer, y, CRUSH_Z + dz]} radius={0.06} color="#c9ced2" capsule={false} />
      <Segment from={[side * (RAM_BASE + 1.6), y, CRUSH_Z + dz]} to={[side * RAM_BASE, y, CRUSH_Z + dz]} radius={0.13} color="#2c2e30" capsule={false} />
      <mesh position={[outer + side * 0.04, y, CRUSH_Z + dz]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 0.08, 20]} />{steel}</mesh>
    </group>))}
    {/* 押し棒の根元を受ける奥の鉄の枠 */}
    <mesh position={[side * (RAM_BASE + 1.7), 2.35, CRUSH_Z]}><boxGeometry args={[0.25, 4.7, CRUSH_DEPTH]} />{steel}</mesh>
    {/* 床の溝：壁が横へ動く向きを示す */}
    {[-1.2, 1.2].map(dz => <mesh key={dz} position={[side * 3.6, 0.003, CRUSH_Z + dz]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[4.6, 0.06]} /><meshBasicMaterial color="#141210" /></mesh>)}
  </group>
}

// 迫る壁の一枚。内側（通路側）の面に縦の継ぎ目を入れて、動きが読み取れるようにする。
function SlidingWall({ side, length = 13 }: { side: number; length?: number }) {
  const face = -side * 0.451
  return <group>
    <mesh castShadow receiveShadow position={[0, 2.35, 0]}><boxGeometry args={[0.9, 4.7, length]} /><meshStandardMaterial color="#8b847a" roughness={0.62} /></mesh>
    {Array.from({ length: Math.floor(length / 1.6) }, (_, i) => <mesh key={i} position={[face, 2.35, -length / 2 + 0.8 + i * 1.6]}><boxGeometry args={[0.004, 4.7, 0.025]} /><meshBasicMaterial color="#3a3631" /></mesh>)}
    {[0.12, 4.6].map((y) => <mesh key={y} position={[face, y, 0]}><boxGeometry args={[0.03, 0.16, length]} /><meshStandardMaterial color="#3b3a38" metalness={0.85} roughness={0.45} /></mesh>)}
  </group>
}
