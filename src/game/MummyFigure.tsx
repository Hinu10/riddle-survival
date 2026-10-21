import { useEffect, useMemo } from 'react'
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Vector3 } from 'three'

function wrapRadius(y: number): [number, number] {
  if (y < 1.15) return [0.41, 0.31]
  if (y < 2.42) return [0.72, 0.43]
  if (y < 2.79) return [0.34, 0.3]
  return [0.44, 0.52]
}

function Bandage({ progress }: { progress: number }) {
  const geometry = useMemo(() => {
    const result = new BufferGeometry()
    const height = Math.max(0, Math.min(1, progress)) * 3.37
    const turns = 15.5
    const steps = Math.max(2, Math.ceil(height * 85))
    const vertices: number[] = []
    const indices: number[] = []
    for (let i = 0; i <= steps; i++) {
      const y = 0.13 + height * i / steps
      const angle = (y - 0.13) / 3.37 * turns * Math.PI * 2
      const [rx, rz] = wrapRadius(y)
      const x = Math.sin(angle) * rx
      const z = Math.cos(angle) * rz + 0.16
      vertices.push(x, y - 0.095, z, x, y + 0.095, z)
      if (i < steps) {
        const n = i * 2
        indices.push(n, n + 1, n + 2, n + 1, n + 3, n + 2)
      }
    }
    result.setAttribute('position', new Float32BufferAttribute(vertices, 3))
    result.setIndex(indices)
    result.computeVertexNormals()
    return result
  }, [progress])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} castShadow><meshStandardMaterial color="#e8ddc7" roughness={0.94} side={DoubleSide} /></mesh>
}

function FeedBand({ progress }: { progress: number }) {
  if (progress <= 0.015 || progress >= 0.99) return null
  const y = 0.13 + progress * 3.37
  const from = new Vector3(-2.05, 3.09, 0.62)
  const to = new Vector3(0, y, 0.62)
  const middle = from.clone().add(to).multiplyScalar(0.5)
  return <mesh position={middle.toArray()} rotation={[0, 0, Math.atan2(to.y - from.y, to.x - from.x)]} castShadow>
    <boxGeometry args={[from.distanceTo(to), 0.16, 0.025]} />
    <meshStandardMaterial color="#f1e5cb" roughness={0.9} side={DoubleSide} />
  </mesh>
}

export function MummyFigure({ wrapped, retreat = 0 }: { wrapped: number; retreat?: number }) {
  return <group position={[0, 0.18, 0.72 - retreat * 0.8]}>
    <mesh castShadow position={[0, 1.75, 0.06]}><capsuleGeometry args={[0.38, 1.14, 10, 20]} /><meshStandardMaterial color="#425c63" roughness={0.93} /></mesh>
    <mesh castShadow position={[0, 2.44, 0.08]}><sphereGeometry args={[0.49, 24, 18]} /><meshStandardMaterial color="#526f73" roughness={0.9} /></mesh>
    {[-1, 1].map((side) => <group key={side}>
      <mesh castShadow position={[side * 0.23, 0.75, 0.05]}><capsuleGeometry args={[0.2, 1.06, 8, 16]} /><meshStandardMaterial color="#33454c" roughness={0.9} /></mesh>
      <mesh castShadow position={[side * 0.62, 1.94, 0.06]} rotation={[0, 0, side * 0.12]}><capsuleGeometry args={[0.15, 1.04, 8, 16]} /><meshStandardMaterial color="#bb8d6e" roughness={0.95} /></mesh>
      <mesh castShadow position={[side * 0.22, 0.14, 0.2]}><boxGeometry args={[0.32, 0.18, 0.62]} /><meshStandardMaterial color="#2c3439" roughness={0.85} /></mesh>
    </group>)}
    <mesh castShadow position={[0, 2.76, 0.14]}><cylinderGeometry args={[0.18, 0.19, 0.25, 16]} /><meshStandardMaterial color="#c69576" roughness={0.95} /></mesh>
    <mesh castShadow position={[0, 3.13, 0.17]}><sphereGeometry args={[0.39, 32, 24]} /><meshStandardMaterial color="#d5a17f" roughness={0.9} /></mesh>
    <mesh castShadow position={[0, 3.35, 0.14]} scale={[1.03, 0.48, 1.01]}><sphereGeometry args={[0.4, 28, 18]} /><meshStandardMaterial color="#262b31" roughness={1} /></mesh>
    {[-1, 1].map((side) => <group key={side}>
      <mesh position={[side * 0.155, 3.18, 0.505]}><sphereGeometry args={[0.045, 12, 10]} /><meshStandardMaterial color="#25232a" roughness={0.75} /></mesh>
      <mesh position={[side * 0.15, 3.25, 0.5]} rotation={[0, 0, side * 0.12]}><boxGeometry args={[0.16, 0.022, 0.025]} /><meshStandardMaterial color="#46382f" /></mesh>
      <mesh castShadow position={[side * 0.38, 3.1, 0.16]}><sphereGeometry args={[0.1, 12, 10]} /><meshStandardMaterial color="#c69576" /></mesh>
    </group>)}
    <mesh castShadow position={[0, 3.05, 0.565]} scale={[0.65, 1, 0.72]}><sphereGeometry args={[0.085, 12, 10]} /><meshStandardMaterial color="#bb896b" /></mesh>
    <mesh position={[0, 2.91, 0.53]}><boxGeometry args={[0.17, 0.028, 0.023]} /><meshStandardMaterial color="#6b4841" /></mesh>
    <Bandage progress={wrapped} />
    <FeedBand progress={wrapped} />
  </group>
}
