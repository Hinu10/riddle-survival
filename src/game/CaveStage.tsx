import { useEffect, useRef, useState } from 'react'
import { Quaternion, Vector3 } from 'three'
import { Dust, GameCanvas, Hud, Player, StoneFloor, StoneWall, Torch } from './components'
import { G, hingeAcceleration } from './physics'
import { caveRock, paintedFrieze } from './textures'
import { caveQuestions, shuffle, shuffleOptions, tabletSets } from './data'
import type { StageResult } from './MummyStage'
import { soundManager } from './sound'

type Phase = 'cave' | 'placing' | 'reward' | 'falling' | 'exit' | 'tablet' | 'gas'
type Vec3 = [number, number, number]
const QUESTION_TIME = 20
const TABLET_TIME = 90
const PLACE_TIME = 0.9
// 番組と同じく、不正解から 3 秒後に床が一気に全開する。
const FALL_DELAY = 3
const FALL_END = FALL_DELAY + 2.1
// 落とし戸は幅 0.9 m の板。蝶番を軸に重力で開く。
const DOOR_LENGTH = 0.9
const DOOR_MAX = Math.PI * 0.47
const EXIT_TIME = 2.2
const GAS_TIME = 2.6
const ORB_COLORS = ['#d9534a', '#4f8fd9', '#e3c04a'] as const
const ORB_NAMES = ['赤', '青', '黄'] as const
const ORB_X = [-0.95, 0, 0.95] as const
const ORB_Y = 0.92
const ALTAR_Z = -3.5
// 番組と同じく、洞窟 1・2 で 3 枚、洞窟 3 で 4 枚（うち 1 枚はダミー）。
const TABLET_REWARD = [3, 3, 4] as const
// うつぶせの挑戦者の顔の前にある「真実の台座」。
const PEDESTAL: Vec3 = [0, 0.62, -2.85]
const SKIN = '#d3a577'
const SHIRT = '#3c6973'
const PANTS = '#2a343d'

const TUNNEL_ROCKS = Array.from({ length: 34 }, (_, i) => {
  const side = i % 2 ? 1 : -1
  const row = Math.floor(i / 2)
  return {
    position: [side * (1.85 + (row % 3) * 0.22), 0.35 + (row % 3) * 0.42, -4.2 + row * 0.42] as Vec3,
    scale: 0.55 + ((i * 37) % 10) / 22,
    rotation: i * 0.7,
  }
})
// 天井から垂れる鍾乳石（石灰岩の洞窟で水が炭酸カルシウムを残してできる）。
const STALACTITES = Array.from({ length: 22 }, (_, i) => ({
  position: [((i * 37) % 9) / 2.2 - 2, 1.6, -4.3 + ((i * 53) % 13) * 0.33] as Vec3,
  length: 0.12 + ((i * 29) % 10) / 45,
  radius: 0.025 + ((i * 17) % 5) / 140,
}))
const CEILING_ROCKS = Array.from({ length: 14 }, (_, i) => ({
  position: [((i * 53) % 7) / 2.2 - 1.4, 1.5 + (i % 3) * 0.06, -4.2 + i * 0.26] as Vec3,
  scale: 0.35 + ((i * 29) % 10) / 30,
  rotation: i * 1.1,
}))

const UP = new Vector3(0, 1, 0)
function Limb({ from, to, radius, color }: { from: Vec3; to: Vec3; radius: number; color: string }) {
  const start = new Vector3(...from)
  const direction = new Vector3(...to).sub(start)
  const length = direction.length()
  const middle = start.clone().addScaledVector(direction, 0.5)
  const rotation = new Quaternion().setFromUnitVectors(UP, direction.normalize())
  return (
    <mesh castShadow position={middle.toArray()} quaternion={rotation}>
      <capsuleGeometry args={[radius, Math.max(0.01, length - radius * 2), 4, 10]} />
      <meshStandardMaterial color={color} roughness={0.8} />
    </mesh>
  )
}

// うつぶせで顔だけを上げ、右手を宝玉へ伸ばす挑戦者。位置は胸の下（落とし穴の中央）が原点。
function ProneFigure({ hand }: { hand: Vec3 }) {
  return (
    <group>
      <mesh castShadow position={[0, 0.3, -0.35]} rotation={[Math.PI / 2, 0, 0]}><capsuleGeometry args={[0.3, 0.85, 5, 12]} /><meshStandardMaterial color={SHIRT} roughness={0.8} /></mesh>
      {[-1, 1].map((side) => <Limb key={side} from={[side * 0.16, 0.2, 0.3]} to={[side * 0.2, 0.14, 1.35]} radius={0.15} color={PANTS} />)}
      <Limb from={[0, 0.42, -0.95]} to={[0, 0.55, -1.15]} radius={0.11} color={SKIN} />
      <group position={[0, 0.64, -1.25]}>
        <mesh castShadow><sphereGeometry args={[0.28, 18, 14]} /><meshStandardMaterial color={SKIN} /></mesh>
        <mesh position={[0, 0.1, 0.03]}><sphereGeometry args={[0.285, 18, 14, 0, Math.PI * 2, 0, 1.3]} /><meshStandardMaterial color="#2b211b" roughness={1} /></mesh>
        {[-1, 1].map((side) => <mesh key={side} position={[side * 0.1, 0.02, -0.25]}><sphereGeometry args={[0.04, 8, 6]} /><meshBasicMaterial color="#1b1410" /></mesh>)}
      </group>
      <Limb from={[-0.34, 0.42, -0.8]} to={[-0.42, 0.12, -1.65]} radius={0.1} color={SKIN} />
      <Limb from={[0.34, 0.42, -0.8]} to={hand} radius={0.1} color={SKIN} />
    </group>
  )
}

function CaveScene({ slot, phase, placed, placeProgress, verdict, floorOpen, fall }: {
  slot: number; phase: Phase; placed: number | null; placeProgress: number; verdict: 'correct' | 'wrong' | null; floorOpen: number; fall: number
}) {
  const angle = floorOpen
  const rock = caveRock([1, 1])
  const rockWide = caveRock([3, 3])
  // 宝玉と台座は世界座標、挑戦者は z = -1 を原点に置く。
  const bodyZ = -1
  const toLocal = ([x, y, z]: Vec3): Vec3 => [x, y, z - bodyZ]
  const orbPosition = (index: number): Vec3 => {
    if (placed !== index) return [ORB_X[index], ORB_Y, ALTAR_Z]
    const t = Math.min(1, Math.max(0, (placeProgress - 0.35) / 0.65))
    return [ORB_X[index] * (1 - t), ORB_Y + (PEDESTAL[1] + 0.13 - ORB_Y) * t + Math.sin(t * Math.PI) * 0.25, ALTAR_Z + (PEDESTAL[2] - ALTAR_Z) * t]
  }
  const rest: Vec3 = [0.45, 0.12, -1.6]
  const reach = phase === 'placing' ? Math.min(1, placeProgress / 0.35) : 0
  const handTarget = phase === 'placing' && placed !== null
    ? (placeProgress < 0.35 ? toLocal([ORB_X[placed], ORB_Y, ALTAR_Z + 0.15]) : toLocal(orbPosition(placed)))
    : phase === 'cave' ? toLocal([ORB_X[slot] * 0.7, 0.45, -2.75]) : rest
  const hand: Vec3 = phase === 'placing' && placeProgress < 0.35
    ? [rest[0] + (handTarget[0] - rest[0]) * reach, rest[1] + (handTarget[1] - rest[1]) * reach, rest[2] + (handTarget[2] - rest[2]) * reach]
    : handTarget
  return (
    <group>
      {/* 低い天井の狭い横穴 */}
      <mesh receiveShadow position={[0, 1.75, -1.6]}><boxGeometry args={[5, 0.3, 7]} /><meshStandardMaterial {...rockWide} bumpScale={0.06} color="#8a7f72" /></mesh>
      <mesh receiveShadow position={[0, 0.8, -4.4]}><boxGeometry args={[5, 2, 0.4]} /><meshStandardMaterial {...rockWide} bumpScale={0.06} /></mesh>
      {STALACTITES.map((item, index) => <mesh key={`st-${index}`} castShadow position={[item.position[0], item.position[1] - item.length / 2, item.position[2]]} rotation={[Math.PI, 0, 0]}>
        <coneGeometry args={[item.radius, item.length, 7]} /><meshStandardMaterial color="#b8a88e" roughness={0.35} />
      </mesh>)}
      {TUNNEL_ROCKS.map((rock, index) => <mesh key={index} castShadow position={rock.position} rotation={[rock.rotation, rock.rotation * 1.3, 0]} scale={rock.scale}>
        <dodecahedronGeometry args={[0.9, 1]} /><meshStandardMaterial {...rock} color={index % 3 ? '#c9bba8' : '#a89a88'} bumpScale={0.05} flatShading />
      </mesh>)}
      {CEILING_ROCKS.map((rock, index) => <mesh key={`ceiling-${index}`} position={rock.position} rotation={[rock.rotation, rock.rotation, 0]} scale={rock.scale}>
        <dodecahedronGeometry args={[0.6, 1]} /><meshStandardMaterial {...rock} color="#a89a88" bumpScale={0.05} flatShading />
      </mesh>)}

      {/* 落とし穴とその周りの床 */}
      <mesh receiveShadow position={[0, -0.15, 1.6]}><boxGeometry args={[5, 0.3, 2.2]} /><meshStandardMaterial {...rock} bumpScale={0.05} /></mesh>
      <mesh receiveShadow position={[0, -0.15, -3.5]}><boxGeometry args={[5, 0.3, 2]} /><meshStandardMaterial {...rock} bumpScale={0.05} /></mesh>
      <mesh position={[0, -24, -1]}><boxGeometry args={[1.8, 0.2, 3]} /><meshBasicMaterial color="#040303" /></mesh>
      {[-1, 1].map((side) => <mesh key={`pit-${side}`} position={[side * 0.92, -12, -1]}><boxGeometry args={[0.06, 24, 3]} /><meshStandardMaterial {...rock} color="#5a5048" /></mesh>)}
      {[-1, 1].map((side) => <mesh key={`edge-${side}`} receiveShadow position={[side * 1.7, -0.15, -1]}><boxGeometry args={[1.6, 0.3, 3]} /><meshStandardMaterial {...rock} bumpScale={0.05} /></mesh>)}
      {[-1, 1].map((side) => <group key={`door-${side}`} position={[side * 0.9, -0.15, -1]} rotation={[0, 0, side * angle]}>
        <mesh receiveShadow castShadow position={[-side * 0.45, 0, 0]}><boxGeometry args={[0.89, 0.26, 2.96]} /><meshStandardMaterial {...rock} color="#d8c8b0" bumpScale={0.04} /></mesh>
      </group>)}

      {/* 祭壇と宝玉 */}
      <mesh castShadow position={[0, 0.35, ALTAR_Z]}><boxGeometry args={[3, 0.7, 0.7]} /><meshStandardMaterial color="#8c7a62" roughness={0.9} /></mesh>
      {ORB_X.map((x, index) => <group key={x}>
        <mesh castShadow position={[x, 0.73, ALTAR_Z]}><cylinderGeometry args={[0.15, 0.19, 0.12, 10]} /><meshStandardMaterial color="#a48f72" /></mesh>
        <mesh castShadow position={orbPosition(index)}>
          <sphereGeometry args={[0.15, 24, 18]} />
          <meshStandardMaterial color={ORB_COLORS[index]} emissive={ORB_COLORS[index]} emissiveIntensity={phase === 'cave' && slot === index ? 1 : 0.3} roughness={0.25} metalness={0.2} />
        </mesh>
      </group>)}
      <mesh castShadow position={[PEDESTAL[0], PEDESTAL[1] / 2, PEDESTAL[2]]}><cylinderGeometry args={[0.18, 0.24, PEDESTAL[1], 12]} /><meshStandardMaterial color="#9d8a6e" /></mesh>
      <mesh position={[PEDESTAL[0], PEDESTAL[1] + 0.005, PEDESTAL[2]]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[0.09, 0.17, 24]} />
        <meshBasicMaterial color={verdict === 'correct' ? '#7ff0b5' : verdict === 'wrong' ? '#ff6b55' : '#d8bf8a'} />
      </mesh>
      {/* 祭壇わきの油皿の灯り */}
      <Torch position={[-1.85, 0.78, -3.5]} intensity={3.2} distance={5} mount={false} />
      <Torch position={[1.85, 0.78, -3.5]} intensity={3.2} distance={5} mount={false} />
      {[-1.85, 1.85].map((x) => <mesh key={`lamp-${x}`} position={[x, 0.72, -3.5]}><cylinderGeometry args={[0.1, 0.06, 0.06, 12]} /><meshStandardMaterial color="#7a5a3a" roughness={0.6} /></mesh>)}
      <pointLight position={[0, 1.1, 0.6]} intensity={1.6} distance={4} color="#ff9b45" />
      <Dust scale={[4, 1.4, 6]} position={[0, 0.9, -1.5]} count={60} />

      <group position={[0, -fall, bodyZ]} rotation={[Math.min(1, fall / 3) * 0.6, 0, 0]}>
        <ProneFigure hand={hand} />
      </group>
    </group>
  )
}

const SLOT_ROWS = [1.95, 1.3, 0.65] as const

// 洞窟を出た先の石版の間。正面の石壁の窪みに完成した熟語の石版がはまる。
function TabletRoom({ solvedCount, gas }: { solvedCount: number; gas: number }) {
  return (
    <group>
      <StoneFloor width={12} depth={12} />
      <StoneWall position={[0, 2.5, -3.2]} size={[9, 5, 0.6]} />
      {[-1, 1].map((side) => <StoneWall key={side} position={[side * 4.6, 2.5, 0]} size={[0.6, 5, 7]} />)}
      <mesh position={[0, 4.7, -2.89]}><planeGeometry args={[8.4, 0.5]} /><meshStandardMaterial {...paintedFrieze([4, 0.5])} /></mesh>
      <mesh position={[0, 3.2, -2.86]}><boxGeometry args={[3.2, 2.5, 0.1]} /><meshStandardMaterial color="#3e352c" roughness={0.9} /></mesh>
      {SLOT_ROWS.map((y, row) => [-0.85, 0, 0.85].map((x) => <mesh key={`${row}-${x}`} position={[x, y + 1.2, -2.78]}>
        <boxGeometry args={[0.6, 0.5, row < solvedCount ? 0.14 : 0.04]} />
        <meshStandardMaterial color={row < solvedCount ? '#d9c398' : '#2a231d'} emissive={row < solvedCount ? '#6b4f22' : '#000000'} emissiveIntensity={0.6} />
      </mesh>))}
      {/* 洞窟の出口 */}
      <mesh position={[-3.2, 0.7, -2.88]}><circleGeometry args={[0.75, 20, 0, Math.PI]} /><meshBasicMaterial color="#0b0807" /></mesh>
      <mesh position={[-3.2, 0.35, -2.88]}><planeGeometry args={[1.5, 0.7]} /><meshBasicMaterial color="#0b0807" /></mesh>
      <mesh castShadow position={[0, 0.5, -1]}><boxGeometry args={[3.4, 1, 0.9]} /><meshStandardMaterial color="#8c7a62" roughness={0.9} /></mesh>
      {Array.from({ length: 10 - solvedCount * 3 }, (_, index) => <mesh key={index} castShadow position={[-1.4 + index * 0.31, 1.03, -1 + (index % 2) * 0.12]} rotation={[-Math.PI / 2 + 0.25, 0, 0]}>
        <boxGeometry args={[0.26, 0.34, 0.06]} /><meshStandardMaterial color="#cdb68c" />
      </mesh>)}
      {[-3.6, 3.6].map((x) => <Torch key={`torch-${x}`} position={[x, 3, -2.6]} intensity={12} />)}
      {/* ガスの噴出口 */}
      {[-1, 1].map((side) => [0.6, 1.8].map((z) => <group key={`vent-${side}-${z}`} position={[side * 4.25, 0.5, z - 1.5]}>
        <mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.16, 0.16, 0.2, 12]} /><meshStandardMaterial color="#3a3a33" metalness={0.6} /></mesh>
        {/* 噴き出したガスは噴流として広がり、重いので床をはうように溜まる */}
        {gas > 0 && [0, 1, 2, 3].map((puff) => {
          const t = Math.max(0, gas * 1.3 - puff * 0.12)
          return <mesh key={puff} position={[-side * (0.3 + t * (1 + puff * 0.5)), 0.1 + t * 0.35 - puff * 0.05, (puff - 1.5) * t * 0.4]} scale={[0.25 + t * 1.6, 0.2 + t * 0.7, 0.25 + t * 1.4]}>
            <sphereGeometry args={[1, 16, 12]} /><meshStandardMaterial color="#a9c96e" transparent opacity={Math.min(0.35, 0.1 + t * 0.2)} depthWrite={false} roughness={1} />
          </mesh>
        })}
      </group>))}
      <Player position={[0, 0, 1.4]} />
    </group>
  )
}

type Tile = { id: number; char: string }

export function CaveStage({ onEnd, onExit }: { onEnd: (result: StageResult) => void; onExit: () => void }) {
  const [questions] = useState(() => shuffle(caveQuestions).slice(0, 3).map(shuffleOptions))
  const [tabletSet] = useState(() => tabletSets[Math.floor(Math.random() * tabletSets.length)])
  const [tiles] = useState<Tile[]>(() => shuffle([...tabletSet.words.join(''), tabletSet.dummy]).map((char, id) => ({ id, char })))
  const [phase, setPhase] = useState<Phase>('cave')
  const [caveIndex, setCaveIndex] = useState(0)
  const [time, setTime] = useState(QUESTION_TIME)
  const [slot, setSlot] = useState(1)
  const [placed, setPlaced] = useState<number | null>(null)
  const [placeProgress, setPlaceProgress] = useState(0)
  const [verdict, setVerdict] = useState<'correct' | 'wrong' | null>(null)
  const [countdown, setCountdown] = useState(FALL_DELAY)
  const [floorOpen, setFloorOpen] = useState(0)
  const [fall, setFall] = useState(0)
  const [gas, setGas] = useState(0)
  const [tablets, setTablets] = useState(0)
  const [hintUsed, setHintUsed] = useState(false)
  const [hintShown, setHintShown] = useState(false)
  const [selection, setSelection] = useState<number[]>([])
  const [solved, setSolved] = useState<{ word: string; tiles: number[] }[]>([])
  const [correct, setCorrect] = useState(0)
  const [misses, setMisses] = useState(0)
  const [feedback, setFeedback] = useState('A / D で宝玉を選び、E で手を伸ばして台座に置く')
  const [shakeCave, setShakeCave] = useState(0)
  const door = useRef({ angle: 0, velocity: 0 })
  const body = useRef({ drop: 0, velocity: 0 })
  const slotRef = useRef(1)
  const clock = useRef(0)
  const tabletClock = useRef(0)
  const totalElapsed = useRef(0)
  const correctRef = useRef(0)
  const missesRef = useRef(0)
  const failReason = useRef('')
  const warned = useRef(false)
  const finished = useRef(false)
  const transition = useRef<ReturnType<typeof setTimeout> | null>(null)
  const question = questions[caveIndex]
  const usedTiles = new Set(solved.flatMap((item) => item.tiles))
  const inCave = phase === 'cave' || phase === 'placing' || phase === 'reward' || phase === 'falling'

  const end = (ending: 'clear' | 'gameover', reason: string) => {
    if (finished.current) return
    finished.current = true
    onEnd({ ending, reason, correct: correctRef.current, misses: missesRef.current, elapsed: totalElapsed.current })
  }

  useEffect(() => () => { if (transition.current) clearTimeout(transition.current) }, [])

  const moveTo = (next: number) => {
    slotRef.current = Math.max(0, Math.min(2, next))
    setSlot(slotRef.current)
  }

  const place = (index: number) => {
    if (phase !== 'cave') return
    moveTo(index)
    soundManager.play('select')
    setPlaced(index)
    setPlaceProgress(0)
    setFeedback(`${ORB_NAMES[index]}の宝玉をつかんで台座へ…`)
    setPhase('placing')
  }

  const showHint = () => {
    if (phase !== 'cave' || hintUsed) return
    soundManager.play('select')
    setHintUsed(true)
    setHintShown(true)
  }

  const startFall = (reason: string, timeUp = false) => {
    failReason.current = reason
    soundManager.play(timeUp ? 'timeup' : 'wrong')
    setPhase('falling')
  }

  // 一瞬のキー入力も取りこぼさないよう、選ぶ・置く・サポートはフレームごとの判定ではなく keydown で受ける。
  const actions = useRef({ place, showHint, phase })
  actions.current = { place, showHint, phase }
  useEffect(() => {
    const down = (event: KeyboardEvent) => {
      if (event.repeat || actions.current.phase !== 'cave') return
      if (event.code === 'KeyA' || event.code === 'ArrowLeft') moveTo(slotRef.current - 1)
      else if (event.code === 'KeyD' || event.code === 'ArrowRight') moveTo(slotRef.current + 1)
      else if (['Digit1', 'Digit2', 'Digit3'].includes(event.code)) moveTo(Number(event.code.slice(-1)) - 1)
      else if (event.code === 'KeyE') actions.current.place(slotRef.current)
      else if (event.code === 'KeyH') actions.current.showHint()
    }
    window.addEventListener('keydown', down)
    return () => window.removeEventListener('keydown', down)
  }, [])

  useEffect(() => {
    clock.current = 0
    let previous = performance.now()
    let frame = 0
    const tick = (now: number) => {
      if (finished.current) return
      const rawDt = Math.max(0, (now - previous) / 1000)
      previous = now
      clock.current += rawDt
      totalElapsed.current += rawDt
      // 石版の試練の制限時間は、洞窟 3 の石版を手に入れて洞窟を出るところから数える。
      if (phase === 'exit' || phase === 'tablet') tabletClock.current += rawDt

      if (phase === 'cave') {
        const remaining = Math.max(0, QUESTION_TIME - clock.current)
        setTime(remaining)
        if (remaining <= 5 && !warned.current) { warned.current = true; soundManager.play('warning') }
        if (remaining <= 0) {
          missesRef.current += 1
          setMisses(missesRef.current)
          setFeedback(`時間切れ… 正解は${ORB_NAMES[question.answer]}「${question.options[question.answer]}」。${question.explanation}`)
          startFall('時間内に宝玉を置けず、床が開いた', true)
          return
        }
      } else if (phase === 'placing') {
        const progress = Math.min(1, clock.current / PLACE_TIME)
        setPlaceProgress(progress)
        if (progress >= 1) {
          if (placed === question.answer) {
            soundManager.play('correct')
            correctRef.current += 1
            setCorrect(correctRef.current)
            setVerdict('correct')
            setTablets((value) => value + TABLET_REWARD[caveIndex])
            setFeedback(`正解！ ${question.explanation} 石版 ×${TABLET_REWARD[caveIndex]} を獲得`)
            setPhase('reward')
          } else {
            missesRef.current += 1
            setMisses(missesRef.current)
            setVerdict('wrong')
            setFeedback(`不正解… 正解は${ORB_NAMES[question.answer]}「${question.options[question.answer]}」。${question.explanation}`)
            startFall('宝玉の色を間違え、床が開いた')
          }
          return
        }
      } else if (phase === 'reward') {
        if (clock.current >= 1.6) {
          setPlaced(null)
          setPlaceProgress(0)
          setVerdict(null)
          setHintShown(false)
          warned.current = false
          if (caveIndex === 2) {
            soundManager.play('key')
            setFeedback('洞窟を抜け出した… 石版の間へ')
            setTime(TABLET_TIME)
            setPhase('exit')
          } else {
            setCaveIndex((value) => value + 1)
            moveTo(1)
            setFeedback(`洞窟 ${caveIndex + 2}。A / D で宝玉を選び、E で置く`)
            setTime(QUESTION_TIME)
            setPhase('cave')
          }
          return
        }
      } else if (phase === 'falling') {
        const before = Math.ceil(FALL_DELAY - (clock.current - rawDt))
        const left = Math.max(0, FALL_DELAY - clock.current)
        if (Math.ceil(left) < before) soundManager.play(left <= 0 ? 'boom' : 'tick')
        setCountdown(left)
        if (clock.current >= FALL_DELAY) {
          // 留め金が外れると、落とし戸は α = 3g cosφ / 2L で開く。壁に当たると少し跳ね返る。
          const dtFall = Math.min(rawDt, 0.05)
          door.current.velocity += hingeAcceleration(DOOR_LENGTH, door.current.angle) * dtFall
          door.current.angle += door.current.velocity * dtFall
          if (door.current.angle >= DOOR_MAX) {
            if (door.current.velocity > 1) setShakeCave(0.9)
            door.current.angle = DOOR_MAX
            door.current.velocity = -door.current.velocity * 0.25
          }
          setFloorOpen(door.current.angle)
          // 支えを失った体は自由落下する。
          if (door.current.angle > 0.25) {
            body.current.velocity += G * dtFall
            body.current.drop += body.current.velocity * dtFall
            setFall(body.current.drop)
          }
          setShakeCave((value) => Math.max(0, value - dtFall * 2))
        }
        if (clock.current >= FALL_END) { end('gameover', failReason.current); return }
      } else if (phase === 'exit' || phase === 'tablet') {
        const remaining = Math.max(0, TABLET_TIME - tabletClock.current)
        setTime(remaining)
        if (phase === 'exit' && clock.current >= EXIT_TIME) {
          setFeedback('石版をクリックして３文字の熟語を３つ作れ。１枚はダミー')
          setPhase('tablet')
          return
        }
        if (remaining <= 10 && !warned.current) { warned.current = true; soundManager.play('warning') }
        if (remaining <= 0) {
          soundManager.play('timeup')
          setFeedback('時間切れ！ ガスが噴き出した')
          setPhase('gas')
          return
        }
      } else {
        setGas(Math.min(1, clock.current / 1.8))
        if (clock.current >= GAS_TIME) { end('gameover', '石版の試練が時間切れになり、ガスが噴き出した'); return }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [phase, caveIndex, onEnd])

  const pickTile = (id: number) => {
    if (phase !== 'tablet' || finished.current || usedTiles.has(id)) return
    if (selection.includes(id)) { setSelection(selection.filter((item) => item !== id)); return }
    const next = [...selection, id]
    if (next.length < 3) { soundManager.play('select'); setSelection(next); return }
    const word = next.map((item) => tiles[item].char).join('')
    setSelection([])
    if (tabletSet.words.includes(word) && !solved.some((item) => item.word === word)) {
      soundManager.play('correct')
      correctRef.current += 1
      setCorrect(correctRef.current)
      const nextSolved = [...solved, { word, tiles: next }]
      setSolved(nextSolved)
      setFeedback(`「${word}」完成！`)
      if (nextSolved.length === 3) {
        finished.current = true
        setFeedback('三つの熟語が揃った！ 秘宝の扉が開く')
        transition.current = setTimeout(() => onEnd({ ending: 'clear', reason: '三つの洞窟を越え、石版の試練を解いた', correct: correctRef.current, misses: missesRef.current, elapsed: totalElapsed.current }), 1100)
      }
    } else {
      soundManager.play('wrong')
      missesRef.current += 1
      setMisses(missesRef.current)
      setFeedback(`「${word}」は違う。組み直そう`)
    }
  }

  const phaseLabel = inCave ? `洞窟 ${caveIndex + 1} / 3 · 石版 ${tablets} / 10` : `石版の試練 · ${solved.length} / 3 熟語`
  const caveCamera: Vec3 = phase === 'falling' && countdown <= 0 ? [0.9, 1.3, 1.1] : [0.72, 1.32, 1.3]
  const caveTarget: Vec3 = phase === 'falling' && countdown <= 0 ? [0, -1.6, -1] : [-0.2, 0.05, -3.4]

  return (
    <div className="play-screen">
      <div className="game-viewport cave-viewport">
        {inCave
          ? <GameCanvas key="cave" camera={caveCamera} target={caveTarget} shake={shakeCave} fog={['#0b0907', 3, 11]} daylight={0.22} follow={4}>
            <CaveScene slot={slot} phase={phase} placed={placed} placeProgress={placeProgress} verdict={verdict} floorOpen={floorOpen} fall={fall} />
          </GameCanvas>
          : <GameCanvas key="room" camera={[0, 2.7, 6.4]} target={[0, 1.9, -1.5]} daylight={0.6}>
            <TabletRoom solvedCount={solved.length} gas={gas} />
          </GameCanvas>}
      </div>
      <Hud label="洞窟の間" time={time} correct={correct} misses={misses} phase={phaseLabel} warningAt={inCave ? 5 : 10}>
        <span className="key-pill">サポート {hintUsed ? '使用済み' : '残り 1'}</span>
      </Hud>
      <button className="exit-button" onClick={onExit}>ステージ選択へ</button>
      {phase === 'falling' && <div className="mummy-seal-banner cave-fall-banner" role="status">
        {countdown > 0 ? `床が開くまで ${Math.ceil(countdown)}` : '床が開いた…'}<small>{feedback}</small>
      </div>}
      {phase === 'exit' && <div className="cave-exit" role="status"><strong>洞窟を抜け出した</strong><span>石版 10 枚を手に石版の間へ。制限時間はもう始まっている</span></div>}
      {phase === 'gas' && <div className="cave-gas" aria-hidden="true" style={{ opacity: gas * 0.85 }} />}
      {(phase === 'cave' || phase === 'placing' || phase === 'reward') && <div className="challenge-panel cave-panel">
        <div className="eyebrow">CAVE {caveIndex + 1} · 三択 <span>正解の色の宝玉を真実の台座へ</span></div>
        <h1>{question.prompt}</h1>
        <div className="cave-orbs">{question.options.map((option, index) => <button key={option} className={slot === index ? 'active' : ''} disabled={phase !== 'cave'} style={{ '--orb': ORB_COLORS[index] } as React.CSSProperties} onClick={() => place(index)}>
          <i /><small>{index + 1} · {ORB_NAMES[index]}</small>{option}
        </button>)}</div>
        {hintShown && <p className="cave-hint">サポート：{question.hint}</p>}
        <div className="feedback" role="status">{feedback}{phase === 'cave' && !hintUsed && <button className="tablet-reset" onClick={showHint}>H · サポートを使う（1回）</button>}</div>
      </div>}
      {(phase === 'tablet' || phase === 'gas') && <div className="challenge-panel cave-panel">
        <div className="eyebrow">FINAL · 石版の試練 <span>３文字の熟語を３つ。１枚はダミー</span></div>
        <div className="tablet-words">{[0, 1, 2].map((index) => <div key={index} className={solved[index] ? 'filled' : ''}>{solved[index]?.word ?? (index === solved.length ? [0, 1, 2].map((i) => selection[i] !== undefined ? tiles[selection[i]].char : '・').join('') : '・・・')}</div>)}</div>
        <div className="tablet-tiles">{tiles.map((tile) => <button key={tile.id} disabled={phase !== 'tablet' || usedTiles.has(tile.id)} className={selection.includes(tile.id) ? 'selected' : ''} onClick={() => pickTile(tile.id)}>{tile.char}</button>)}</div>
        <div className="feedback" role="status">{feedback}{selection.length > 0 && phase === 'tablet' && <button className="tablet-reset" onClick={() => setSelection([])}>選び直す</button>}</div>
      </div>}
    </div>
  )
}
