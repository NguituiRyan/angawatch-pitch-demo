import type { Mesh } from 'three'
import { memo, Component, useEffect, useMemo, useRef, type ElementRef, type MutableRefObject, type ReactNode } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ContactShadows, OrbitControls } from '@react-three/drei'
import { BufferGeometry, CatmullRomCurve3, DoubleSide, Float32BufferAttribute, Shape, Vector3 } from 'three'
import gsap from 'gsap'
import type { SimState } from '../sim/engine'
import { t, type Language } from '../i18n'
import { Plants } from './Plants'
import { Node } from './Node'
import { Fog } from './Fog'
import { Sky } from './Sky'
import { Blight } from './Blight'
function archCurve() {
  return new CatmullRomCurve3([new Vector3(-4, 0, 0), new Vector3(-4, 1.5, 0), new Vector3(-3.5, 2.7, 0), new Vector3(-2, 3.9, 0), new Vector3(0, 4.6, 0), new Vector3(2, 3.9, 0), new Vector3(3.5, 2.7, 0), new Vector3(4, 1.5, 0), new Vector3(4, 0, 0)])
}
function Structure({ ghost = false }: { ghost?: boolean }) {
  const curve = useMemo(archCurve, [])
  const roof = useMemo(() => {
    const roofCurve = new CatmullRomCurve3([new Vector3(-4, 1.5, 0), new Vector3(-3.5, 2.7, 0), new Vector3(-2, 3.9, 0), new Vector3(0, 4.6, 0), new Vector3(2, 3.9, 0), new Vector3(3.5, 2.7, 0), new Vector3(4, 1.5, 0)])
    const points = roofCurve.getPoints(40), positions: number[] = [], indices: number[] = []
    points.forEach(p => { positions.push(p.x, p.y, -7.5, p.x, p.y, 7.5) })
    for (let i = 0; i < 40; i++) { const a = i * 2; indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) }
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3)); geometry.setIndex(indices); geometry.computeVertexNormals()
    return geometry
  }, [])
  const wall = useMemo(() => {
    const shape = new Shape(), points = curve.getPoints(60)
    shape.moveTo(-4, 0); points.forEach(p => shape.lineTo(p.x, p.y)); shape.lineTo(-4, 0)
    return shape
  }, [curve])
  return <group>
    {[-7.5, -5, -2.5, 0, 2.5, 5, 7.5].map(z => <mesh key={z} position={[0, 0, z]}><tubeGeometry args={[curve, 48, ghost ? 0.035 : 0.045, 5, false]}/><meshStandardMaterial color={ghost ? '#a9b1a0' : '#9aaba0'} metalness={0.55} roughness={0.4}/></mesh>)}
    <mesh geometry={roof} renderOrder={2}><meshStandardMaterial color="#eff3e7" transparent opacity={ghost ? 0.35 : 0.22} emissive="#abcbd0" emissiveIntensity={ghost ? 0.01 : 0.08} side={DoubleSide} roughness={0.6} depthWrite={false}/></mesh>
    {[-7.5, 7.5].map(z => <group key={z} position={[0, 0, z]}>
      <mesh renderOrder={1}><shapeGeometry args={[wall]}/><meshStandardMaterial color="#edf1e3" transparent opacity={ghost ? 0.24 : 0.09} emissive="#abcbd0" emissiveIntensity={0.04} side={DoubleSide} depthWrite={false}/></mesh>
      {!ghost && <><mesh position={[-0.8, 1.2, 0]}><boxGeometry args={[0.045, 2.4, 0.045]}/><meshStandardMaterial color="#98a699"/></mesh><mesh position={[0.8, 1.2, 0]}><boxGeometry args={[0.045, 2.4, 0.045]}/><meshStandardMaterial color="#98a699"/></mesh><mesh position={[0, 2.4, 0]}><boxGeometry args={[1.65, 0.045, 0.045]}/><meshStandardMaterial color="#98a699"/></mesh></>}
    </group>)}
    {[-4, 0, 4].map((x, i) => <mesh key={x} position={[x, i === 1 ? 4.6 : 1.5, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.028, 0.028, 15, 5]}/><meshStandardMaterial color="#a0ada1" metalness={0.5}/></mesh>)}
  </group>
}
function Vents({ simRef }: { simRef: MutableRefObject<SimState> }) {
  const progress = useRef({ value: 0 }), previous = useRef(false), cloth = useRef<(Mesh | null)[]>([]), rolls = useRef<(Mesh | null)[]>([])
  useFrame(() => {
    if (previous.current !== simRef.current.ventsOpen) {
      previous.current = simRef.current.ventsOpen
      gsap.to(progress.current, { value: previous.current ? 1 : 0, duration: 1.5, overwrite: true, ease: 'power2.inOut' })
    }
    cloth.current.forEach(mesh => { if (mesh) { mesh.scale.y = 1 - progress.current.value * 0.94; mesh.position.y = 0.85 + progress.current.value * 0.56 } })
    rolls.current.forEach(mesh => { if (mesh) { mesh.position.y = 0.24 + progress.current.value * 1.18; mesh.rotation.z = progress.current.value * Math.PI * 4 } })
  })
  useEffect(() => () => { gsap.killTweensOf(progress.current) }, [])
  return <group>{[-4.01, 4.01].map((x, i) => <group key={x}>
    <mesh position={[x, 0.85, 0]} rotation={[0, Math.PI / 2, 0]}><planeGeometry args={[15, 1.25]}/><meshStandardMaterial color="#4c604c" transparent opacity={0.14} side={DoubleSide} depthWrite={false}/></mesh>
    <mesh ref={el => { cloth.current[i] = el }} position={[x * 1.002, 0.85, 0]} rotation={[0, Math.PI / 2, 0]} renderOrder={2}><planeGeometry args={[15, 1.2]}/><meshStandardMaterial color="#e8efdb" transparent opacity={0.2} emissive="#abcbd0" emissiveIntensity={0.06} side={DoubleSide} depthWrite={false}/></mesh>
    <mesh ref={el => { rolls.current[i] = el }} position={[x, 0.24, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.07, 0.07, 15, 6]}/><meshStandardMaterial color="#c4cdb8"/></mesh>
  </group>)}</group>
}
function Camera({ highPulse, paused }: { highPulse: number; paused: boolean }) {
  const { camera } = useThree(), controls = useRef<ElementRef<typeof OrbitControls>>(null), quietUntil = useRef(0), focus = useRef(false)
  useEffect(() => {
    if (!controls.current) return
    if (!highPulse) { camera.position.set(12, 9.5, 13); controls.current.target.set(0, 1.4, 0); controls.current.update(); return }
    const position = camera.position.clone(), target = controls.current.target.clone(), orbit = controls.current
    focus.current = true
    const timeline = gsap.timeline({ onComplete: () => { focus.current = false } })
    timeline.to(camera.position, { x: 8, y: 7.5, z: 10, duration: 1.5, ease: 'power2.inOut' }, 0)
    timeline.to(orbit.target, { x: 0, y: 1.5, z: 1.8, duration: 1.5 }, 0)
    timeline.to(camera.position, { x: position.x, y: position.y, z: position.z, duration: 1.8, ease: 'power2.inOut' }, 4)
    timeline.to(orbit.target, { x: target.x, y: target.y, z: target.z, duration: 1.8 }, 4)
    return () => { timeline.kill(); focus.current = false }
  }, [highPulse, camera])
  useFrame(() => { if (controls.current) controls.current.autoRotate = !paused && !focus.current && performance.now() > quietUntil.current })
  return <OrbitControls ref={controls} makeDefault target={[0, 1.4, 0]} autoRotate autoRotateSpeed={0.22} enablePan={false} minDistance={12} maxDistance={34} minPolarAngle={0.35} maxPolarAngle={Math.PI / 2.2} onStart={() => { quietUntil.current = performance.now() + 9000; gsap.killTweensOf(camera.position) }} onEnd={() => { quietUntil.current = performance.now() + 6000 }}/>
}
interface Props { simRef: MutableRefObject<SimState>; lang: Language; smsPulse: number; highPulse: number; diseased: boolean; paused: boolean; presenter: boolean }
class SceneBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  render() { return this.state.failed ? this.props.fallback : this.props.children }
}
function GreenhouseScene(props: Props) {
  const fallback = <div className="scene-fallback"><img src="/mark-green.png" alt="AngaWatch"/><p>{t(props.lang, 'webgl')}</p></div>
  return <div className="three-viewport" aria-label={t(props.lang, 'farmView')}><SceneBoundary fallback={fallback}><Canvas camera={{ position: [12, 9.5, 13], fov: 39, near: 0.1, far: 150 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }} fallback={fallback}>
    <Sky simRef={props.simRef}/>
    <mesh position={[0, -0.2, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[70, 70]}/><meshStandardMaterial color="#b4bf96" roughness={1}/></mesh>
    <mesh position={[0, -0.08, 0]}><boxGeometry args={[10.2, 0.18, 17.4]}/><meshStandardMaterial color="#b9ab87" roughness={1}/></mesh>
    <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[8, 15]}/><meshStandardMaterial color="#aa9c78" roughness={1}/></mesh>
    <group position={[-20, -0.12, -10]} scale={0.8}><Structure ghost/></group><group position={[-30, -0.12, 7]} scale={0.8}><Structure ghost/></group>
    <Plants simRef={props.simRef} diseased={props.diseased}/>
    <Structure/><Vents simRef={props.simRef}/><Fog simRef={props.simRef}/>
    <Node simRef={props.simRef} lang={props.lang} smsPulse={props.smsPulse} presenter={props.presenter}/>
    <Blight active={props.diseased}/>
    <ContactShadows position={[0, -0.04, 0]} scale={32} opacity={0.3} blur={2.5} far={7} resolution={256} frames={1} color="#253824"/>
    <Camera highPulse={props.highPulse} paused={props.paused}/>
  </Canvas></SceneBoundary></div>
}

export const Greenhouse = memo(GreenhouseScene)
