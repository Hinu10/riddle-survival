import { woodGrain } from './textures'

function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

// 重い木の扉は、一定の力で押されて加速しながら閉じ（位置は t² に比例）、
// ぶつかった瞬間に小さく跳ね返ってから止まる。
const DOOR_START = 0.38
const DOOR_LENGTH = 0.36
function heavyDoor(progress: number) {
  const t = (progress - DOOR_START) / DOOR_LENGTH
  if (t <= 0) return 0
  if (t < 1) return t * t
  const after = (t - 1) * DOOR_LENGTH * 4.3
  return 1 - 0.05 * Math.exp(-after * 4) * Math.abs(Math.sin(after * 18))
}

export function coffinMotion(progress: number) {
  const slamAt = DOOR_START + DOOR_LENGTH
  const sinceSlam = progress - slamAt
  return {
    retreat: smooth((progress - 0.08) / 0.3),
    doors: heavyDoor(progress),
    seal: smooth((progress - 0.8) / 0.16),
    // 扉が閉まった瞬間の衝撃。カメラの揺れに使う。
    impact: sinceSlam >= 0 ? Math.exp(-sinceSlam * 14) : 0,
  }
}

export function MummyCoffin({ progress }: { progress: number }) {
  const { doors, seal } = coffinMotion(progress)
  const wood = woodGrain([1, 3])

  return <group position={[0, 0, -0.58]}>
    {[-1, 1].map((side) => <group key={side}>
      <mesh castShadow receiveShadow position={[side * 1.18, 2.08, 0.14]}><boxGeometry args={[0.32, 4.13, 1.05]} /><meshStandardMaterial {...wood} color="#c9a06a" bumpScale={0.01} /></mesh>
      <mesh position={[side * 1.18, 2.08, 0.72]}><boxGeometry args={[0.14, 4.05, 0.08]} /><meshStandardMaterial color="#c9a45e" metalness={0.85} roughness={0.35} /></mesh>
      <group position={[side * (1.86 - 1.26 * doors), 2.08, 1.4]}>
        <mesh castShadow receiveShadow><boxGeometry args={[1.2, 3.85, 0.18]} /><meshStandardMaterial {...wood} color="#c29a62" bumpScale={0.01} /></mesh>
        <mesh position={[0, 0, 0.105]}><boxGeometry args={[1.03, 3.65, 0.025]} /><meshStandardMaterial {...wood} color="#d8b47a" bumpScale={0.008} /></mesh>
        {[-1.46, -0.84, -0.22, 0.4, 1.02].map((y) => <mesh key={y} position={[0, y, 0.125]}><boxGeometry args={[1.05, 0.065, 0.038]} /><meshStandardMaterial color="#d9b56a" metalness={0.85} roughness={0.3} /></mesh>)}
        <mesh position={[-side * 0.52, 0, 0.15]}><boxGeometry args={[0.07, 3.73, 0.05]} /><meshStandardMaterial color="#e6c37e" metalness={0.85} roughness={0.3} /></mesh>
      </group>
    </group>)}
    <mesh castShadow position={[0, 4.08, 0.52]}><boxGeometry args={[2.7, 0.3, 1.42]} /><meshStandardMaterial {...wood} color="#b88d58" /></mesh>
    <mesh castShadow receiveShadow position={[0, 0.05, 0.52]}><boxGeometry args={[2.7, 0.25, 1.42]} /><meshStandardMaterial {...wood} color="#b88d58" /></mesh>
    {seal > 0.02 && <group position={[0, 3.06, 1.56]} scale={[seal, seal, seal]}>
      <mesh castShadow><sphereGeometry args={[0.49, 24, 18]} /><meshStandardMaterial color="#d8b671" metalness={0.9} roughness={0.28} /></mesh>
      <mesh position={[0, 0.33, -0.03]} scale={[1.45, 0.49, 0.7]}><sphereGeometry args={[0.49, 24, 18]} /><meshStandardMaterial color="#d4ae69" metalness={0.9} roughness={0.3} /></mesh>
      {[-1, 1].map((side) => <group key={side}>
        <mesh position={[side * 0.19, 0.08, 0.46]}><sphereGeometry args={[0.065, 12, 10]} /><meshStandardMaterial color="#273b3e" roughness={0.3} /></mesh>
        <mesh position={[side * 0.43, -0.19, 0.03]} rotation={[0, 0, side * 0.2]}><boxGeometry args={[0.13, 0.52, 0.16]} /><meshStandardMaterial color="#2f5f6a" metalness={0.3} roughness={0.4} /></mesh>
      </group>)}
      <mesh position={[0, -0.13, 0.47]}><boxGeometry args={[0.1, 0.24, 0.12]} /><meshStandardMaterial color="#bd9559" metalness={0.8} roughness={0.35} /></mesh>
      <mesh position={[0, -0.29, 0.44]}><boxGeometry args={[0.23, 0.035, 0.04]} /><meshStandardMaterial color="#755138" /></mesh>
    </group>}
  </group>
}
