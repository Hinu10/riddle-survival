import { Canvas, useThree } from '@react-three/fiber'
import { useEffect } from 'react'
import type { ReactNode } from 'react'

function CameraTarget({ target }: { target: [number, number, number] }) {
  const { camera } = useThree()
  const [x, y, z] = target
  useEffect(() => { camera.lookAt(x, y, z); camera.updateProjectionMatrix() }, [camera, x, y, z])
  return null
}

export function GameCanvas({ children, camera = [0, 7, 15], target }: { children: ReactNode; camera?: [number, number, number]; target?: [number, number, number] }) {
  return (
    <Canvas shadows gl={{ alpha: true }} camera={{ position: camera, fov: 47 }} dpr={[1, 1.7]}>
      <fog attach="fog" args={['#101b24', 16, 42]} />
      <ambientLight intensity={1.25} />
      <directionalLight position={[5, 12, 7]} intensity={2.4} castShadow shadow-mapSize={[1024, 1024]} />
      <pointLight position={[-5, 6, -4]} intensity={28} color="#d3a977" />
      {target && <CameraTarget target={target} />}
      {children}
    </Canvas>
  )
}

export function StoneFloor({ width = 16, depth = 18 }: { width?: number; depth?: number }) {
  return (
    <group>
      <mesh receiveShadow position={[0, -0.15, 0]}>
        <boxGeometry args={[width, 0.3, depth]} />
        <meshStandardMaterial color="#8e7d67" roughness={0.95} />
      </mesh>
      {Array.from({ length: Math.floor(width / 2) }, (_, i) => (
        <mesh key={i} position={[-width / 2 + 1 + i * 2, 0.012, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[0.025, depth]} />
          <meshBasicMaterial color="#574f46" />
        </mesh>
      ))}
      {Array.from({ length: Math.floor(depth / 2) }, (_, i) => (
        <mesh key={i} position={[0, 0.013, -depth / 2 + 1 + i * 2]} rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[width, 0.025]} />
          <meshBasicMaterial color="#574f46" />
        </mesh>
      ))}
    </group>
  )
}

export function Player({ position = [0, 0, 0], wrapped = 0 }: { position?: [number, number, number]; wrapped?: number }) {
  return (
    <group position={position}>
      <mesh castShadow position={[0, 1.55, 0]}>
        <sphereGeometry args={[0.32, 18, 14]} />
        <meshStandardMaterial color="#d3a577" />
      </mesh>
      <mesh castShadow position={[0, 0.85, 0]}>
        <capsuleGeometry args={[0.35, 0.65, 5, 12]} />
        <meshStandardMaterial color="#3c6973" roughness={0.8} />
      </mesh>
      {[-1, 1].map((side) => (
        <group key={side}>
          <mesh castShadow position={[side * 0.48, 0.98, 0]} rotation={[0, 0, side * 0.18]}>
            <capsuleGeometry args={[0.12, 0.48, 4, 8]} />
            <meshStandardMaterial color="#d3a577" />
          </mesh>
          <mesh castShadow position={[side * 0.17, 0.23, 0]}>
            <capsuleGeometry args={[0.15, 0.37, 4, 8]} />
            <meshStandardMaterial color="#2a343d" />
          </mesh>
        </group>
      ))}
      {Array.from({ length: Math.ceil(wrapped * 13) }, (_, i) => (
        <mesh key={i} position={[0, 0.12 + i * 0.145, 0]} rotation={[0, i * 0.75, 0.07]}>
          <cylinderGeometry args={[i > 9 ? 0.36 : 0.44, i > 9 ? 0.36 : 0.44, 0.11, 18, 1, true]} />
          <meshStandardMaterial color="#e8d9b4" side={2} roughness={1} />
        </mesh>
      ))}
    </group>
  )
}

export function TempleRoom() {
  return (
    <group>
      <StoneFloor />
      {[-6.6, 6.6].map((x) => [-6.6, 6.6].map((z) => (
        <group key={`${x}-${z}`} position={[x, 0, z]}>
          <mesh castShadow position={[0, 2.2, 0]}>
            <cylinderGeometry args={[0.43, 0.52, 4.4, 8]} />
            <meshStandardMaterial color="#ad9676" roughness={1} />
          </mesh>
          <mesh castShadow position={[0, 4.4, 0]}>
            <boxGeometry args={[1.2, 0.5, 1.2]} />
            <meshStandardMaterial color="#9c8569" />
          </mesh>
        </group>
      )))}
      <mesh position={[0, 3.5, -7.35]}><boxGeometry args={[5, 0.25, 0.25]} /><meshStandardMaterial color="#d5b88a" /></mesh>
    </group>
  )
}

export function Hud({ label, time, correct, misses, phase, warningAt = 5, children }: { label: string; time: number; correct: number; misses: number; phase?: string; warningAt?: number; children?: ReactNode }) {
  return (
    <div className="hud">
      <div className="hud-left"><small>STAGE</small><strong>{label}</strong>{phase && <span>{phase}</span>}</div>
      <div className={`timer ${time <= warningAt ? 'danger' : ''}`}><small>TIME</small><strong>{Math.ceil(time).toString().padStart(2, '0')}</strong></div>
      <div className="hud-score"><span>正解 <b>{correct}</b></span><span>ミス <b>{misses}</b></span>{children}</div>
    </div>
  )
}
