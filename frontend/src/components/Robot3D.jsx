import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

const D = THREE.MathUtils.damp
const body = { color: '#4ee08b', metalness: 0.15, roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.1, emissive: '#1c9a51', emissiveIntensity: 0.35 }
const glow = (c) => ({ color: c, emissive: c, emissiveIntensity: 1.6, toneMapped: false })

// PatchBot is built from primitives, so every part (head, eyes, mouth, arms, body) can move on its own.
function Bot({ mode, talking }) {
  const m = useRef(mode); m.current = mode
  const tk = useRef(talking); tk.current = talking
  const root = useRef(), head = useRef(), armR = useRef(), armL = useRef(), eyes = useRef(), smile = useRef(), mouth = useRef(), pupils = useRef()
  const blink = useRef(0)
  const eyeM = useMemo(() => new THREE.MeshStandardMaterial({ color: '#77e7a6', emissive: '#43de84', emissiveIntensity: 1.6, toneMapped: false }), [])
  const chips = useRef([])

  useFrame((s, dt) => {
    const t = s.clock.elapsedTime, k = 9, md = m.current
    const P = { y: Math.sin(t * 1.6) * 0.06, ry: 0, rz: 0, x: 0, hx: 0, hy: Math.sin(t * 0.7) * 0.12, hz: 0, rx: [0.15, 0.2], lx: [0.15, -0.2], eyeY: 1, look: 0, frown: false, red: false }
    if (md === 'wave') { P.rx = [0, 2.3 + Math.sin(t * 9) * 0.35]; P.hz = 0.08 }
    if (md === 'thinking' || md === 'explaining') { P.rx = [-1.25, 0.45]; P.hz = 0.16; P.look = 0.05; P.hy = 0.25 }
    if (md === 'investigating') { P.rx = [-0.2, 1.5]; P.hy = 0.35 + Math.sin(t * 2) * 0.05 }
    if (md === 'working') { P.rx = [-1.15 + Math.sin(t * 15) * 0.14, 0.3]; P.lx = [-1.15 + Math.sin(t * 15 + 3) * 0.14, -0.3]; P.hx = 0.18; P.y = 0 }
    if (md === 'reviewing') { P.hy = Math.sin(t * 1.8) * 0.55; P.rx = [-1.2, 0.35] }
    if (md === 'warning') { P.x = Math.sin(t * 34) * 0.035; P.frown = true; P.red = true; P.rx = [0, 0.7]; P.lx = [0, -0.7]; P.hx = 0.1 }
    if (md === 'success') { P.y = Math.abs(Math.sin(t * 6)) * 0.4; P.rx = [0, 2.6]; P.lx = [0, -2.6]; P.eyeY = 0.45 }
    if (md === 'dance') { P.x = Math.sin(t * 5) * 0.28; P.y = Math.abs(Math.sin(t * 5)) * 0.22; P.rz = Math.sin(t * 5) * 0.16; P.rx = [0, 1.9 + Math.sin(t * 10) * 0.7]; P.lx = [0, -(1.9 + Math.sin(t * 10 + Math.PI) * 0.7)]; P.hz = Math.sin(t * 5) * 0.2 }
    if (md === 'spin') { P.y = 0.1; P.ry = t * 4; P.rx = [0, 1.2]; P.lx = [0, -1.2] }
    const r = root.current
    r.position.y = D(r.position.y, P.y, k, dt); r.position.x = D(r.position.x, P.x, k, dt); r.rotation.z = D(r.rotation.z, P.rz, k, dt)
    r.rotation.y = md === 'spin' ? P.ry : D(r.rotation.y, 0, 4, dt)
    head.current.rotation.x = D(head.current.rotation.x, P.hx, k, dt); head.current.rotation.y = D(head.current.rotation.y, P.hy, k, dt); head.current.rotation.z = D(head.current.rotation.z, P.hz, k, dt)
    armR.current.rotation.x = D(armR.current.rotation.x, P.rx[0], k, dt); armR.current.rotation.z = D(armR.current.rotation.z, P.rx[1], k, dt)
    armL.current.rotation.x = D(armL.current.rotation.x, P.lx[0], k, dt); armL.current.rotation.z = D(armL.current.rotation.z, P.lx[1], k, dt)
    // blink every few seconds
    blink.current -= dt; if (blink.current < -0.14) blink.current = 2.6 + Math.random() * 2
    const bl = blink.current < 0 ? 0.1 : 1
    eyes.current.scale.y = D(eyes.current.scale.y, P.eyeY * bl, 30, dt)
    pupils.current.position.y = D(pupils.current.position.y, P.look, k, dt)
    eyeM.color.set(P.red ? '#ff5470' : '#77e7a6'); eyeM.emissive.set(P.red ? '#ff1f4b' : '#43de84')
    // mouth: smile or frown, opens while speaking
    const open = tk.current ? 0.5 + 0.5 * Math.sin(t * 18) : 0
    smile.current.scale.setScalar(open > 0.15 ? 0.001 : 1); smile.current.rotation.z = P.frown ? 0 : Math.PI
    mouth.current.scale.set(1, 0.001 + open, 1)
    chips.current.forEach((c, i) => { if (!c) return; const a = t * 0.5 + i * (Math.PI / 2); c.position.set(Math.cos(a) * 1.55, 0.3 + Math.sin(t * 1.2 + i) * 0.1, Math.sin(a) * 0.9 - 0.2); c.rotation.y = -a + Math.PI / 2 })
  })

  return <group>
    <group ref={root}>
      {/* body and chest shield */}
      <mesh position={[0, -0.55, 0]} scale={[1, 1.1, 0.85]}><sphereGeometry args={[0.52, 40, 40]} /><meshPhysicalMaterial {...body} /></mesh>
      <mesh position={[0, -0.5, 0.42]}><circleGeometry args={[0.14, 32]} /><meshStandardMaterial {...glow('#35db7a')} /></mesh>
      <mesh position={[0, -0.5, 0.425]}><torusGeometry args={[0.17, 0.018, 12, 40]} /><meshStandardMaterial {...glow('#68e49c')} /></mesh>
      {/* arms pivot at the shoulder */}
      {[[armR, 0.62], [armL, -0.62]].map(([ref, x], i) => <group key={i} ref={ref} position={[x, -0.3, 0]}>
        <mesh position={[0, -0.25, 0]}><capsuleGeometry args={[0.1, 0.3, 8, 16]} /><meshPhysicalMaterial {...body} /></mesh>
        <mesh position={[0, -0.55, 0]}><sphereGeometry args={[0.13, 24, 24]} /><meshPhysicalMaterial {...body} color="#74e7a4" /></mesh></group>)}
      {/* head */}
      <group ref={head} position={[0, 0.6, 0]}>
        <mesh scale={[1.1, 1, 1]}><sphereGeometry args={[0.62, 48, 48]} /><meshPhysicalMaterial {...body} color="#51e08d" emissive="#21b65f" emissiveIntensity={0.45} /></mesh>
        <mesh position={[0, 0.02, 0.4]} scale={[1.18, 0.9, 0.62]}><sphereGeometry args={[0.46, 40, 40]} /><meshPhysicalMaterial color="#1a3a27" metalness={0.4} roughness={0.08} clearcoat={1} /></mesh>
        <group ref={eyes} position={[0, 0.1, 0.62]}>
          {[-0.2, 0.2].map(x => <group key={x} position={[x, 0, 0]}>
            <mesh scale={[1, 1.15, 0.5]} material={eyeM}><sphereGeometry args={[0.1, 24, 24]} /></mesh>
            <mesh position={[0.03, 0.04, 0.05]}><sphereGeometry args={[0.028, 12, 12]} /><meshBasicMaterial color="#ffffff" /></mesh></group>)}
        </group>
        <group ref={pupils} position={[0, 0, 0]} />
        <mesh ref={smile} position={[0, -0.12, 0.64]}><torusGeometry args={[0.1, 0.018, 10, 24, Math.PI]} /><meshStandardMaterial {...glow('#91ecb7')} /></mesh>
        <mesh ref={mouth} position={[0, -0.14, 0.64]}><sphereGeometry args={[0.07, 16, 16]} /><meshStandardMaterial color="#0f2317" emissive="#35db7a" emissiveIntensity={0.5} /></mesh>
        {/* headphones and antenna */}
        {[-0.7, 0.7].map(x => <group key={x} position={[x, 0, 0]}><mesh rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.19, 0.19, 0.14, 32]} /><meshPhysicalMaterial {...body} color="#48df87" /></mesh>
          <mesh position={[x > 0 ? 0.08 : -0.08, 0, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.12, 0.12, 0.03, 32]} /><meshStandardMaterial {...glow('#35db7a')} /></mesh></group>)}
        <mesh position={[0, 0, 0]}><torusGeometry args={[0.7, 0.03, 12, 48, Math.PI]} /><meshPhysicalMaterial {...body} color="#48df87" /></mesh>
        <mesh position={[0, 0.72, 0]}><cylinderGeometry args={[0.022, 0.022, 0.22, 12]} /><meshStandardMaterial color="#8bd8ab" /></mesh>
        <mesh position={[0, 0.86, 0]}><sphereGeometry args={[0.07, 20, 20]} /><meshStandardMaterial {...glow('#35db7a')} /></mesh>
      </group>
    </group>
    {/* projection base and floating panels */}
    <mesh position={[0, -1.35, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.95, 0.025, 12, 80]} /><meshStandardMaterial {...glow('#35db7a')} /></mesh>
    <mesh position={[0, -1.38, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[1.25, 0.018, 12, 80]} /><meshStandardMaterial {...glow('#68e49c')} /></mesh>
    <mesh position={[0, -0.55, 0]}><cylinderGeometry args={[0.5, 1.0, 1.7, 40, 1, true]} /><meshBasicMaterial color="#35db7a" transparent opacity={0.07} side={THREE.DoubleSide} depthWrite={false} /></mesh>
    {[0, 1, 2, 3].map(i => <mesh key={i} ref={el => (chips.current[i] = el)}><planeGeometry args={[0.34, 0.24]} /><meshBasicMaterial color={['#35db7a', '#68e49c', '#51e08d', '#34d399'][i]} transparent opacity={0.55} side={THREE.DoubleSide} /></mesh>)}
  </group>
}

export default function Robot3D({ mode = 'idle', talking = false }) {
  return <Canvas camera={{ position: [0, -0.05, 5.3], fov: 38 }} dpr={[1, 2]} gl={{ alpha: true, antialias: true }}>
    <ambientLight intensity={0.9} />
    <directionalLight position={[2, 3, 4]} intensity={2.2} />
    <pointLight position={[-3, 1, 2]} intensity={25} color="#35db7a" />
    <pointLight position={[3, -1, 2]} intensity={25} color="#68e49c" />
    <Bot mode={mode} talking={talking} />
    <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={Math.PI / 2.6} maxPolarAngle={Math.PI / 1.8} />
  </Canvas>
}
