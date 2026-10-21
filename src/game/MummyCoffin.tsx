function smooth(value: number) {
  const t = Math.max(0, Math.min(1, value))
  return t * t * (3 - 2 * t)
}

export function coffinMotion(progress: number) {
  return {
    retreat: smooth((progress - 0.08) / 0.38),
    doors: smooth((progress - 0.38) / 0.42),
    seal: smooth((progress - 0.79) / 0.18),
  }
}

export function MummyCoffin({ progress }: { progress: number }) {
  const { doors, seal } = coffinMotion(progress)

  return <group position={[0, 0, -0.58]}>
    {[-1, 1].map((side) => <group key={side}>
      <mesh castShadow position={[side * 1.18, 2.08, 0.14]}><boxGeometry args={[0.32, 4.13, 1.05]} /><meshStandardMaterial color="#98784f" roughness={0.86} /></mesh>
      <mesh position={[side * 1.18, 2.08, 0.72]}><boxGeometry args={[0.14, 4.05, 0.08]} /><meshStandardMaterial color="#cba76c" metalness={0.24} roughness={0.68} /></mesh>
      <group position={[side * (1.86 - 1.26 * doors), 2.08, 1.4]}>
        <mesh castShadow><boxGeometry args={[1.2, 3.85, 0.18]} /><meshStandardMaterial color="#9b7b50" metalness={0.18} roughness={0.72} /></mesh>
        <mesh position={[0, 0, 0.105]}><boxGeometry args={[1.03, 3.65, 0.025]} /><meshStandardMaterial color="#b39260" metalness={0.18} roughness={0.83} /></mesh>
        {[-1.46, -0.84, -0.22, 0.4, 1.02].map((y) => <mesh key={y} position={[0, y, 0.125]}><boxGeometry args={[1.05, 0.065, 0.038]} /><meshStandardMaterial color="#ddbc7d" metalness={0.34} roughness={0.57} /></mesh>)}
        <mesh position={[-side * 0.52, 0, 0.15]}><boxGeometry args={[0.07, 3.73, 0.05]} /><meshStandardMaterial color="#efd098" metalness={0.35} roughness={0.57} /></mesh>
      </group>
    </group>)}
    <mesh castShadow position={[0, 4.08, 0.52]}><boxGeometry args={[2.7, 0.3, 1.42]} /><meshStandardMaterial color="#a7885a" roughness={0.84} /></mesh>
    <mesh castShadow position={[0, 0.05, 0.52]}><boxGeometry args={[2.7, 0.25, 1.42]} /><meshStandardMaterial color="#a7885a" roughness={0.84} /></mesh>
    {seal > 0.02 && <group position={[0, 3.06, 1.56]} scale={[seal, seal, seal]}>
      <mesh castShadow><sphereGeometry args={[0.49, 24, 18]} /><meshStandardMaterial color="#d8b671" metalness={0.38} roughness={0.56} /></mesh>
      <mesh position={[0, 0.33, -0.03]} scale={[1.45, 0.49, 0.7]}><sphereGeometry args={[0.49, 24, 18]} /><meshStandardMaterial color="#d4ae69" metalness={0.38} roughness={0.58} /></mesh>
      {[-1, 1].map((side) => <group key={side}>
        <mesh position={[side * 0.19, 0.08, 0.46]}><sphereGeometry args={[0.065, 12, 10]} /><meshStandardMaterial color="#273b3e" roughness={0.6} /></mesh>
        <mesh position={[side * 0.43, -0.19, 0.03]} rotation={[0, 0, side * 0.2]}><boxGeometry args={[0.13, 0.52, 0.16]} /><meshStandardMaterial color="#3a6870" roughness={0.68} /></mesh>
      </group>)}
      <mesh position={[0, -0.13, 0.47]}><boxGeometry args={[0.1, 0.24, 0.12]} /><meshStandardMaterial color="#bd9559" /></mesh>
      <mesh position={[0, -0.29, 0.44]}><boxGeometry args={[0.23, 0.035, 0.04]} /><meshStandardMaterial color="#755138" /></mesh>
    </group>}
  </group>
}
