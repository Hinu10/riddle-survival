import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Quaternion, Vector3 } from 'three'
import type { Group } from 'three'
import { linen } from './textures'

// 包帯は足元から頭へ、らせん状に巻き上がる。古代の巻き方の記録にならい、
// 一周ごとに前の段へ幅の半分ほど重ねる（帯幅 0.19 m、ピッチ約 0.11 m）。
const BAND_WIDTH = 0.19
const WRAP_START = 0.13
const WRAP_HEIGHT = 3.37
const TURNS = 30
const FIGURE_Z = 0.72

function wrapRadius(y: number): [number, number] {
  if (y < 1.15) return [0.41, 0.31]
  if (y < 2.42) return [0.72, 0.43]
  if (y < 2.79) return [0.34, 0.3]
  return [0.44, 0.52]
}

function Bandage({ progress }: { progress: number }) {
  const maps = linen([1, 1])
  const geometry = useMemo(() => {
    const result = new BufferGeometry()
    const height = Math.max(0, Math.min(1, progress)) * WRAP_HEIGHT
    const steps = Math.max(2, Math.ceil(height / WRAP_HEIGHT * TURNS * 40))
    const vertices: number[] = []
    const uvs: number[] = []
    const indices: number[] = []
    let length = 0
    let last: Vector3 | null = null
    for (let i = 0; i <= steps; i++) {
      const y = WRAP_START + height * i / steps
      const angle = (y - WRAP_START) / WRAP_HEIGHT * TURNS * Math.PI * 2
      const [rx, rz] = wrapRadius(y)
      // 一周ごとに約 1.5 mm ずつ外へ出し、隣の段と同じ深さで重なって光がちらつかないようにする。
      const grow = 1.01 + angle / (Math.PI * 2) * 0.0035
      const point = new Vector3(Math.sin(angle) * rx * grow, y, Math.cos(angle) * rz * grow + 0.16)
      if (last) length += point.distanceTo(last)
      last = point
      // 帯はらせんの傾きに合わせて少し斜めになる。
      vertices.push(point.x, y - BAND_WIDTH / 2, point.z, point.x, y + BAND_WIDTH / 2, point.z)
      uvs.push(length / 0.5, 0, length / 0.5, 1)
      if (i < steps) {
        const n = i * 2
        indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
      }
    }
    result.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    result.setAttribute('uv', new Float32BufferAttribute(uvs, 2))
    result.setIndex(indices)
    result.computeVertexNormals()
    return result
  }, [progress])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} castShadow receiveShadow><meshStandardMaterial {...maps} bumpScale={0.004} side={DoubleSide} /></mesh>
}

// 包帯を送り出す巻き取りロール。巻いた布の断面積は一定なので、
// 残りの半径は r = √(r芯² + (r満² − r芯²)(1 − 進み)) で細くなり、
// 一層（厚さ 2 mm）ほどくごとに 1 回転する。
const ROLL_CENTER = new Vector3(-2.05, 3.09, 0.68)
const ROLL_FULL = 0.45
const ROLL_CORE = 0.12
const CLOTH_THICKNESS = 0.002

export function rollRadius(progress: number) {
  const p = Math.max(0, Math.min(1, progress))
  return Math.sqrt(ROLL_CORE ** 2 + (ROLL_FULL ** 2 - ROLL_CORE ** 2) * (1 - p))
}

export function BandageRoll({ progress, retreat = 0 }: { progress: number; retreat?: number }) {
  const maps = linen([3, 1])
  const roll = useRef<Group>(null)
  const radius = rollRadius(progress)
  const spin = (ROLL_FULL - radius) / CLOTH_THICKNESS * Math.PI * 2
  const target = useRef(spin)
  target.current = spin
  // 回転は目標角へ追従させ、急に包帯が引かれたときも一瞬で回らないようにする（ロールの慣性）。
  useFrame((_, delta) => {
    if (!roll.current) return
    const current = roll.current.rotation.y
    roll.current.rotation.y = current + (target.current - current) * (1 - Math.exp(-delta * 12))
  })
  // 体側の付着点。体は z 方向へ後退することがある。
  const y = 0.18 + WRAP_START + Math.max(0, Math.min(1, progress)) * WRAP_HEIGHT
  const [rx] = wrapRadius(y - 0.18)
  const attach = new Vector3(-rx * 1.02, y, FIGURE_Z - retreat * 0.8 + 0.16)
  // ロールの円から体へ引いた接線の接点。
  const dx = attach.x - ROLL_CENTER.x
  const dz = attach.z - ROLL_CENTER.z
  const distance = Math.hypot(dx, dz)
  const base = Math.atan2(dz, dx)
  const offset = Math.acos(Math.min(1, radius / Math.max(distance, radius)))
  const leave = new Vector3(ROLL_CENTER.x + Math.cos(base + offset) * radius, ROLL_CENTER.y, ROLL_CENTER.z + Math.sin(base + offset) * radius)
  const direction = attach.clone().sub(leave)
  const length = direction.length()
  const middle = leave.clone().addScaledVector(direction, 0.5)
  const quaternion = new Quaternion().setFromUnitVectors(new Vector3(1, 0, 0), direction.normalize())
  const feeding = progress > 0.015 && progress < 0.995
  return <group>
    {/* 支柱と軸受 */}
    <mesh castShadow position={[ROLL_CENTER.x, ROLL_CENTER.y - 0.62, ROLL_CENTER.z]}><cylinderGeometry args={[0.035, 0.035, 0.9, 10]} /><meshStandardMaterial color="#5b4a36" metalness={0.5} roughness={0.5} /></mesh>
    <mesh castShadow position={[ROLL_CENTER.x, ROLL_CENTER.y + 0.34, ROLL_CENTER.z]}><cylinderGeometry args={[0.06, 0.06, 0.06, 12]} /><meshStandardMaterial color="#8c6a44" metalness={0.6} roughness={0.4} /></mesh>
    <group ref={roll} position={ROLL_CENTER.toArray()}>
      <mesh castShadow><cylinderGeometry args={[radius, radius, BAND_WIDTH * 1.4, 40]} /><meshStandardMaterial {...maps} bumpScale={0.003} /></mesh>
      {/* 回転が見えるよう、端面に巻き終わりの線 */}
      <mesh position={[radius * 0.55, BAND_WIDTH * 0.7 + 0.002, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[radius * 0.9, 0.012]} /><meshBasicMaterial color="#8a7653" /></mesh>
      <mesh><cylinderGeometry args={[ROLL_CORE * 0.9, ROLL_CORE * 0.9, BAND_WIDTH * 1.5, 16]} /><meshStandardMaterial color="#6d5236" roughness={0.8} /></mesh>
    </group>
    {feeding && <mesh castShadow position={middle.toArray()} quaternion={quaternion}>
      <boxGeometry args={[length, BAND_WIDTH * 0.9, 0.006]} />
      <meshStandardMaterial {...linen([Math.max(1, Math.round(length / 0.5)), 1])} side={DoubleSide} />
    </mesh>}
  </group>
}

export function MummyFigure({ wrapped, retreat = 0 }: { wrapped: number; retreat?: number }) {
  const body = useRef<Group>(null)
  // 拘束された人物は、息をし、時々もがく。
  useFrame((state) => {
    if (!body.current) return
    const t = state.clock.elapsedTime
    const struggle = Math.max(0, Math.sin(t * 0.9)) ** 8 * (1 - wrapped)
    body.current.rotation.z = Math.sin(t * 11) * 0.02 * struggle
    body.current.scale.set(1 + Math.sin(t * 1.7) * 0.008, 1, 1 + Math.sin(t * 1.7) * 0.012)
  })
  return <group position={[0, 0.18, FIGURE_Z - retreat * 0.8]}>
    <group ref={body}>
      <mesh castShadow position={[0, 1.75, 0.06]}><capsuleGeometry args={[0.38, 1.14, 10, 20]} /><meshStandardMaterial color="#425c63" roughness={0.93} /></mesh>
      <mesh castShadow position={[0, 2.44, 0.08]}><sphereGeometry args={[0.49, 24, 18]} /><meshStandardMaterial color="#526f73" roughness={0.9} /></mesh>
      {[-1, 1].map((side) => <group key={side}>
        <mesh castShadow position={[side * 0.23, 0.75, 0.05]}><capsuleGeometry args={[0.2, 1.06, 8, 16]} /><meshStandardMaterial color="#33454c" roughness={0.9} /></mesh>
        <mesh castShadow position={[side * 0.62, 1.94, 0.06]} rotation={[0, 0, side * 0.12]}><capsuleGeometry args={[0.15, 1.04, 8, 16]} /><meshStandardMaterial color="#bb8d6e" roughness={0.75} /></mesh>
        <mesh castShadow position={[side * 0.22, 0.14, 0.2]}><boxGeometry args={[0.32, 0.18, 0.62]} /><meshStandardMaterial color="#2c3439" roughness={0.85} /></mesh>
      </group>)}
      <mesh castShadow position={[0, 2.76, 0.14]}><cylinderGeometry args={[0.18, 0.19, 0.25, 16]} /><meshStandardMaterial color="#c69576" roughness={0.75} /></mesh>
      <mesh castShadow position={[0, 3.13, 0.17]}><sphereGeometry args={[0.39, 32, 24]} /><meshStandardMaterial color="#d5a17f" roughness={0.7} /></mesh>
      <mesh castShadow position={[0, 3.35, 0.14]} scale={[1.03, 0.48, 1.01]}><sphereGeometry args={[0.4, 28, 18]} /><meshStandardMaterial color="#262b31" roughness={1} /></mesh>
      {[-1, 1].map((side) => <group key={side}>
        <mesh position={[side * 0.155, 3.18, 0.505]}><sphereGeometry args={[0.045, 12, 10]} /><meshStandardMaterial color="#25232a" roughness={0.3} /></mesh>
        <mesh position={[side * 0.15, 3.25, 0.5]} rotation={[0, 0, side * 0.12]}><boxGeometry args={[0.16, 0.022, 0.025]} /><meshStandardMaterial color="#46382f" /></mesh>
        <mesh castShadow position={[side * 0.38, 3.1, 0.16]}><sphereGeometry args={[0.1, 12, 10]} /><meshStandardMaterial color="#c69576" /></mesh>
      </group>)}
      <mesh castShadow position={[0, 3.05, 0.565]} scale={[0.65, 1, 0.72]}><sphereGeometry args={[0.085, 12, 10]} /><meshStandardMaterial color="#bb896b" /></mesh>
      <mesh position={[0, 2.91, 0.53]}><boxGeometry args={[0.17, 0.028, 0.023]} /><meshStandardMaterial color="#6b4841" /></mesh>
      <Bandage progress={wrapped} />
    </group>
  </group>
}
