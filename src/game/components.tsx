import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Sparkles } from '@react-three/drei'
import { useEffect, useMemo, useRef } from 'react'
import type { ReactNode } from 'react'
import { ACESFilmicToneMapping, Group, PCFSoftShadowMap, PointLight, Quaternion, Vector3 } from 'three'
import type { Mesh, MeshBasicMaterial } from 'three'
import { masonry, paintedFrieze } from './textures'
import { soundManager } from './sound'
import { colors as crewNames, paint as crewPaint } from './wallGame'

export type Vec3 = [number, number, number]

// カメラは毎フレーム目標へなめらかに寄せ、shake（0〜1）の分だけ揺らす。
function CameraRig({ position, target, shake, follow }: { position: Vec3; target: Vec3; shake: number; follow: number }) {
  const { camera } = useThree()
  const look = useRef(new Vector3(...target))
  const first = useRef(true)
  useFrame((state, delta) => {
    const t = first.current ? 1 : 1 - Math.exp(-delta * follow)
    first.current = false
    const time = state.clock.elapsedTime
    const amount = shake * 0.12
    camera.position.lerp(new Vector3(...position), t)
    look.current.lerp(new Vector3(...target), t)
    camera.position.x += Math.sin(time * 37.1) * amount * 0.6 + Math.sin(time * 23.7) * amount * 0.4
    camera.position.y += Math.sin(time * 41.3 + 1) * amount * 0.5
    camera.lookAt(look.current)
  })
  return null
}

export function GameCanvas({ children, camera = [0, 7, 15], target = [0, 0, 0], shake = 0, follow = 6, fog = ['#140f0b', 14, 40], exposure = 1.05, daylight = 1, rim = true }: {
  children: ReactNode; camera?: Vec3; target?: Vec3; shake?: number; follow?: number; fog?: [string, number, number]; exposure?: number; daylight?: number; rim?: boolean
}) {
  return (
    <Canvas shadows={{ type: PCFSoftShadowMap }} gl={{ alpha: true, antialias: true, toneMapping: ACESFilmicToneMapping, toneMappingExposure: exposure }} camera={{ position: camera, fov: 47 }} dpr={[1, 1.7]}>
      <fog attach="fog" args={fog} />
      {/* 地下の空間なので、環境光は弱く、天井の明かり取りからの光と松明が主な光源 */}
      <hemisphereLight args={['#9fb2bf', '#3b2a1c', 0.42 * daylight]} />
      <ambientLight intensity={0.12} />
      {/* 舞台の奥から青と赤の逆光を当て、人物と仕掛けの輪郭を浮かせる */}
      {rim && <>
        <pointLight position={[-7, 5, -9]} intensity={38 * daylight} distance={26} decay={1.4} color="#3f7fd0" />
        <pointLight position={[7, 5, -9]} intensity={30 * daylight} distance={26} decay={1.4} color="#d0503a" />
      </>}
      <directionalLight position={[4, 14, 6]} intensity={1.9 * daylight} color="#ffe6c4" castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0004} shadow-normalBias={0.03} shadow-camera-left={-12} shadow-camera-right={12} shadow-camera-top={12} shadow-camera-bottom={-12} shadow-camera-far={45} />
      <CameraRig position={camera} target={target} shake={shake} follow={follow} />
      {children}
    </Canvas>
  )
}

// 油と獣脂を燃やす松明。色温度はおよそ 1900K（橙色）で、炎は不規則にゆらぐ。
export function Torch({ position, intensity = 14, distance = 11, mount = true }: { position: Vec3; intensity?: number; distance?: number; mount?: boolean }) {
  const light = useRef<PointLight>(null)
  const flame = useRef<Mesh>(null)
  const core = useRef<Mesh>(null)
  const seed = useMemo(() => position[0] * 3.1 + position[2] * 1.7, [position])
  useFrame((state) => {
    const t = state.clock.elapsedTime + seed
    const flicker = 0.82 + Math.sin(t * 9.3) * 0.07 + Math.sin(t * 23.1) * 0.05 + Math.sin(t * 3.7) * 0.06
    if (light.current) light.current.intensity = intensity * flicker
    if (flame.current) {
      flame.current.scale.set(1 + Math.sin(t * 17) * 0.08, flicker * 1.15, 1 + Math.cos(t * 13) * 0.08)
      flame.current.rotation.z = Math.sin(t * 5.1) * 0.12
    }
    if (core.current) (core.current.material as MeshBasicMaterial).opacity = 0.75 + Math.sin(t * 29) * 0.15
  })
  return (
    <group position={position}>
      {mount && <>
        <mesh castShadow position={[0, -0.32, -0.1]} rotation={[0.35, 0, 0]}><cylinderGeometry args={[0.035, 0.05, 0.62, 8]} /><meshStandardMaterial color="#3a2a1c" roughness={0.9} /></mesh>
        <mesh position={[0, -0.02, -0.02]}><cylinderGeometry args={[0.08, 0.06, 0.12, 10, 1, true]} /><meshStandardMaterial color="#2d2a27" metalness={0.7} roughness={0.5} side={2} /></mesh>
      </>}
      <mesh ref={flame} position={[0, 0.16, 0]}>
        <coneGeometry args={[0.085, 0.36, 10, 1, true]} />
        <meshBasicMaterial color="#ff8a2a" transparent opacity={0.85} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={core} position={[0, 0.1, 0]}>
        <sphereGeometry args={[0.055, 10, 8]} />
        <meshBasicMaterial color="#ffe2a0" transparent toneMapped={false} />
      </mesh>
      <pointLight ref={light} position={[0, 0.25, 0.15]} intensity={intensity} distance={distance} decay={1.6} color="#ff9b4a" />
    </group>
  )
}

// 明かりの中に漂うほこり。
export function Dust({ scale = [14, 5, 14], position = [0, 2.5, 0], count = 160 }: { scale?: Vec3; position?: Vec3; count?: number }) {
  return <Sparkles count={count} scale={scale} position={position} size={1.6} speed={0.12} opacity={0.35} color="#f3d9ae" noise={0.6} />
}

export function StoneFloor({ width = 16, depth = 18, kind = 'limestone' as 'limestone' | 'sandstone' | 'granite' }) {
  const maps = masonry(kind, [width / 3, depth / 3])
  return (
    <mesh receiveShadow position={[0, -0.15, 0]}>
      <boxGeometry args={[width, 0.3, depth]} />
      <meshStandardMaterial {...maps} bumpScale={0.025} color="#ffffff" />
    </mesh>
  )
}

export function StoneWall({ position, size, kind = 'limestone', rotation = [0, 0, 0] }: { position: Vec3; size: Vec3; kind?: 'limestone' | 'sandstone' | 'granite'; rotation?: Vec3 }) {
  const maps = masonry(kind, [Math.max(size[0], size[2]) / 3, size[1] / 3])
  return (
    <mesh castShadow receiveShadow position={position} rotation={rotation}>
      <boxGeometry args={size} />
      <meshStandardMaterial {...maps} bumpScale={0.03} />
    </mesh>
  )
}

// 二点を結ぶ円柱（腕・脚・ロープなど）。
const UP = new Vector3(0, 1, 0)
export function Segment({ from, to, radius, color, capsule = true }: { from: Vec3; to: Vec3; radius: number; color: string; capsule?: boolean }) {
  const start = new Vector3(...from)
  const direction = new Vector3(...to).sub(start)
  const length = direction.length()
  const middle = start.clone().addScaledVector(direction, 0.5)
  const rotation = new Quaternion().setFromUnitVectors(UP, direction.clone().normalize())
  return (
    <mesh castShadow position={middle.toArray()} quaternion={rotation}>
      {capsule
        ? <capsuleGeometry args={[radius, Math.max(0.01, length - radius * 2), 4, 10]} />
        : <cylinderGeometry args={[radius, radius, length, 8]} />}
      <meshStandardMaterial color={color} roughness={0.85} />
    </mesh>
  )
}

const SKIN = '#c99a74'
const SHIRT = '#4a6a6f'
const PANTS = '#3a3f44'
const BOOTS = '#2a2420'

// 挑戦者 3 人の服の色（壁の間の赤・青・黄と同じ）。何番目の挑戦者かで決まる。
export const crewShirt = (turn: number) => crewPaint[Math.max(0, Math.min(crewPaint.length - 1, turn))]

export { crewNames }

// HUD の「挑戦者」表示。脱落した人を ○、残りの人をそれぞれの色の ● で示す。
// used は先頭から何人が脱落したか。順番どおりに脱落しないときは out で一人ずつ指定する。
export function CrewPill({ used = 0, out }: { used?: number; out?: readonly boolean[] }) {
  return <span className="key-pill">挑戦者 {crewPaint.map((color, index) => (out ? out[index] : index < used)
    ? <span key={index} aria-label={`${crewNames[index]}（脱落）`}>○</span>
    : <span key={index} style={{ color }} aria-label={crewNames[index]}>●</span>)}</span>
}

// 身長およそ 1.75 m の人型。関節ごとに回転でき、歩行周期・ぶら下がり・身構えの姿勢を取る。
// speed は移動の速さ（m/s）、pose は姿勢、lean は体の前後の傾き。
export function Player({ position = [0, 0, 0], speed = 0, pose = 'stand', lean = 0, facing = Math.PI, shirt = SHIRT }: { position?: Vec3; speed?: number; pose?: 'stand' | 'hang' | 'brace' | 'fall'; lean?: number; facing?: number; shirt?: string }) {
  const phase = useRef(0)
  const parts = useRef<Record<string, Group | null>>({})
  const set = (name: string) => (node: Group | null) => { parts.current[name] = node }
  const live = useRef({ speed, pose, lean })
  live.current = { speed, pose, lean }
  useFrame((state, delta) => {
    const { speed: v, pose: p, lean: l } = live.current
    // 歩幅およそ 0.75 m。周期の進みは速さに比例する。
    phase.current += delta * Math.abs(v) / 0.75 * Math.PI
    const s = Math.sin(phase.current)
    const amp = Math.min(1, Math.abs(v) / 2.4)
    const breathe = Math.sin(state.clock.elapsedTime * 1.6) * 0.012
    const r = parts.current
    const swing = (name: string, x: number, z = 0) => { const node = r[name]; if (node) { node.rotation.x = x; node.rotation.z = z } }
    // 回転の符号：x 軸まわりで負が前方向（体の正面は +z）。膝は正で後ろへ曲がる。
    if (p === 'hang') {
      swing('shoulderL', -Math.PI * 0.92, 0.12); swing('shoulderR', -Math.PI * 0.92, -0.12)
      swing('elbowL', -0.2); swing('elbowR', -0.2)
      const kick = Math.sin(state.clock.elapsedTime * 3) * 0.15
      swing('hipL', -0.35 + kick); swing('hipR', -0.2 - kick); swing('kneeL', 0.6); swing('kneeR', 0.45)
    } else if (p === 'fall') {
      const flail = Math.sin(state.clock.elapsedTime * 11)
      swing('shoulderL', -2.2 + flail * 0.4, 0.6); swing('shoulderR', -2.2 - flail * 0.4, -0.6)
      swing('elbowL', -0.6); swing('elbowR', -0.6)
      swing('hipL', -0.5 + flail * 0.3); swing('hipR', -0.2 - flail * 0.3); swing('kneeL', 0.9); swing('kneeR', 0.7)
    } else {
      const brace = p === 'brace' ? 1 : 0
      swing('shoulderL', s * 0.55 * amp - brace * 0.5, 0.06 + brace * 0.15)
      swing('shoulderR', -s * 0.55 * amp - brace * 0.5, -0.06 - brace * 0.15)
      swing('elbowL', -0.2 - Math.max(0, s) * 0.5 * amp - brace * 0.5)
      swing('elbowR', -0.2 - Math.max(0, -s) * 0.5 * amp - brace * 0.5)
      swing('hipL', -s * 0.5 * amp - brace * 0.45)
      swing('hipR', s * 0.5 * amp - brace * 0.45)
      swing('kneeL', Math.max(0, Math.sin(phase.current + 0.6)) * 0.9 * amp + brace * 0.8)
      swing('kneeR', Math.max(0, -Math.sin(phase.current + 0.6)) * 0.9 * amp + brace * 0.8)
    }
    if (r.body) {
      r.body.position.y = (p === 'stand' ? Math.abs(Math.cos(phase.current)) * 0.035 * amp : 0) - (p === 'brace' ? 0.12 : 0)
      r.body.rotation.x = l + (p === 'stand' ? amp * 0.08 : 0)
    }
    if (r.chest) r.chest.scale.set(1 + breathe, 1 + breathe * 0.5, 1 + breathe)
  })
  const leg = (side: number, name: 'L' | 'R') => (
    <group ref={set(`hip${name}`)} position={[side * 0.1, 0.92, 0]}>
      <mesh castShadow position={[0, -0.22, 0]}><capsuleGeometry args={[0.075, 0.3, 4, 10]} /><meshStandardMaterial color={PANTS} roughness={0.9} /></mesh>
      <group ref={set(`knee${name}`)} position={[0, -0.45, 0]}>
        <mesh castShadow position={[0, -0.2, 0]}><capsuleGeometry args={[0.062, 0.3, 4, 10]} /><meshStandardMaterial color={PANTS} roughness={0.9} /></mesh>
        <mesh castShadow position={[0, -0.43, 0.05]}><boxGeometry args={[0.11, 0.08, 0.26]} /><meshStandardMaterial color={BOOTS} roughness={0.8} /></mesh>
      </group>
    </group>
  )
  const arm = (side: number, name: 'L' | 'R') => (
    <group ref={set(`shoulder${name}`)} position={[side * 0.21, 1.42, 0]}>
      <mesh castShadow position={[0, -0.14, 0]}><capsuleGeometry args={[0.052, 0.2, 4, 10]} /><meshStandardMaterial color={shirt} roughness={0.9} /></mesh>
      <group ref={set(`elbow${name}`)} position={[0, -0.29, 0]}>
        <mesh castShadow position={[0, -0.13, 0]}><capsuleGeometry args={[0.042, 0.2, 4, 10]} /><meshStandardMaterial color={SKIN} roughness={0.75} /></mesh>
        <mesh castShadow position={[0, -0.29, 0]}><sphereGeometry args={[0.048, 10, 8]} /><meshStandardMaterial color={SKIN} roughness={0.75} /></mesh>
      </group>
    </group>
  )
  return (
    <group position={position} rotation={[0, facing, 0]}>
      <group ref={set('body')}>
        <group ref={set('chest')}>
          <mesh castShadow position={[0, 1.2, 0]} scale={[1, 1, 0.68]}><capsuleGeometry args={[0.17, 0.36, 6, 14]} /><meshStandardMaterial color={shirt} roughness={0.92} /></mesh>
          <mesh castShadow position={[0, 0.94, 0]} scale={[1, 0.7, 0.75]}><sphereGeometry args={[0.165, 14, 10]} /><meshStandardMaterial color={PANTS} roughness={0.9} /></mesh>
        </group>
        <mesh castShadow position={[0, 1.52, 0]}><cylinderGeometry args={[0.05, 0.055, 0.1, 10]} /><meshStandardMaterial color={SKIN} /></mesh>
        <group position={[0, 1.65, 0.01]}>
          <mesh castShadow scale={[0.88, 1, 0.95]}><sphereGeometry args={[0.115, 20, 16]} /><meshStandardMaterial color={SKIN} roughness={0.7} /></mesh>
          <mesh position={[0, 0.035, -0.012]} scale={[0.93, 0.85, 1]}><sphereGeometry args={[0.118, 18, 12, 0, Math.PI * 2, 0, 1.6]} /><meshStandardMaterial color="#231a14" roughness={1} /></mesh>
          {[-1, 1].map((side) => <mesh key={side} position={[side * 0.038, 0.005, 0.1]}><sphereGeometry args={[0.012, 8, 6]} /><meshBasicMaterial color="#1a1310" /></mesh>)}
          <mesh position={[0, -0.02, 0.112]}><sphereGeometry args={[0.016, 8, 6]} /><meshStandardMaterial color={SKIN} /></mesh>
        </group>
        {leg(-1, 'L')}{leg(1, 'R')}
        {arm(-1, 'L')}{arm(1, 'R')}
      </group>
    </group>
  )
}

// 柱と壁、彩色した帯、松明のある神殿の部屋。
export function TempleRoom({ size = 16, backWall = true, torches = true }: { size?: number; backWall?: boolean; torches?: boolean }) {
  const half = size / 2
  const frieze = paintedFrieze([3, 1])
  return (
    <group>
      <StoneFloor width={size} depth={size + 2} />
      {backWall && <>
        <StoneWall position={[0, 3, -half - 0.6]} size={[size + 1, 6, 0.8]} />
        <mesh receiveShadow position={[0, 4.35, -half - 0.19]}><planeGeometry args={[size - 1, 1.1]} /><meshStandardMaterial {...frieze} bumpScale={0.02} /></mesh>
      </>}
      {[-half + 1.4, half - 1.4].map((x) => [-half + 1.4, half - 1.4].map((z) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <StoneWall position={[0, 0.15, 0]} size={[1.25, 0.3, 1.25]} kind="sandstone" />
          <mesh castShadow receiveShadow position={[0, 2.35, 0]}>
            <cylinderGeometry args={[0.44, 0.5, 4.1, 16]} />
            <meshStandardMaterial {...masonry('sandstone', [2, 1.4])} bumpScale={0.03} />
          </mesh>
          <StoneWall position={[0, 4.6, 0]} size={[1.25, 0.4, 1.25]} kind="sandstone" />
        </group>
      )))}
      {torches && [-half + 1.4, half - 1.4].map((x) => <Torch key={x} position={[x + Math.sign(-x) * 0.55, 3.1, -half + 1.4]} />)}
      <Dust scale={[size, 5, size]} />
    </group>
  )
}

const formatTime = (time: number) => {
  const total = Math.ceil(time)
  return total >= 60 ? `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}` : String(total).padStart(2, '0')
}

export function Hud({ label, time, correct, misses, phase, warningAt = 5, children }: { label: string; time: number; correct: number; misses: number; phase?: string; warningAt?: number; children?: ReactNode }) {
  const second = Math.ceil(time)
  const lastSecond = useRef(second)
  // 残り10秒からは一秒ごとに秒読みの音を鳴らし、BGM を速める。
  useEffect(() => {
    if (second !== lastSecond.current && second <= 10 && second > 0 && second < lastSecond.current) soundManager.play('tick')
    lastSecond.current = second
    soundManager.setUrgency(second <= 10 ? 1 : second <= 20 ? 0.35 : 0)
  }, [second])
  useEffect(() => () => soundManager.setUrgency(0), [])
  const danger = time <= Math.max(warningAt, 10) && time > 0
  return (
    <>
      {danger && <div className="danger-vignette" aria-hidden="true" />}
      <div className="hud">
        <div className="hud-left"><small>STAGE</small><strong>{label}</strong>{phase && <span>{phase}</span>}</div>
        <div className={`timer ${time <= warningAt ? 'danger' : ''}`}><small>TIME</small><strong key={time <= 10 ? second : 'steady'}>{formatTime(time)}</strong></div>
        <div className="hud-score"><span>正解 <b>{correct}</b></span><span>ミス <b>{misses}</b></span>{children}</div>
      </div>
    </>
  )
}
