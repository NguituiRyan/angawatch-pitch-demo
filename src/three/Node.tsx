import type { MeshStandardMaterial, PointLight, SpriteMaterial } from 'three'
import { useEffect, useMemo, useRef, useState, type MutableRefObject } from 'react'
import { Html, RoundedBox } from '@react-three/drei'
import { useFrame } from '@react-three/fiber'
import { AdditiveBlending, Color, Mesh, MeshBasicMaterial, QuadraticBezierCurve3, Vector3 } from 'three'
import gsap from 'gsap'
import { t, type Language, type UiKey } from '../i18n'
import type { SimState } from '../sim/engine'
import { makeTexture } from './textures'
import { Icon } from '../ui/Icon'
export function Node({ simRef, lang, smsPulse, presenter }: { simRef: MutableRefObject<SimState>; lang: Language; smsPulse: number; presenter: boolean }) {
  const solar = useMemo(() => makeTexture('solar'), [])
  const haloTexture = useMemo(() => makeTexture('fog'), [])
  const localLight = useRef<PointLight>(null), halo = useRef<SpriteMaterial>(null)
  const [hotspot, setHotspot] = useState<0 | 1 | 2 | null>(null)
  const [readings, setReadings] = useState({ t: '18.0', rh: 74, soil: 44 })
  const led = useRef<MeshStandardMaterial>(null), pulse = useRef<Mesh>(null), pulseMat = useRef<MeshBasicMaterial>(null), particle = useRef<Mesh>(null)
  const trailMat = useRef<MeshBasicMaterial>(null)
  const animation = useRef({ value: 1 }), lastUpdate = useRef(0)
  const arc = useMemo(() => new QuadraticBezierCurve3(new Vector3(0.22, 2.2, 0), new Vector3(1.5, 6, 0), new Vector3(8, 6.5, 0)), [])
  const color = useMemo(() => new Color(), [])
  useEffect(() => {
    if (!smsPulse) return
    animation.current.value = 0
    const tween = gsap.to(animation.current, { value: 1, duration: 1.6, ease: 'power1.out' })
    return () => { tween.kill() }
  }, [smsPulse])
  useFrame(({ clock }) => {
    const s = simRef.current
    color.set(s.risk === 'HIGH' ? '#E2603B' : s.risk === 'WATCH' ? '#E8A33D' : '#70b943')
    if (led.current) { led.current.color.copy(color); led.current.emissive.copy(color) }
    if (localLight.current) localLight.current.color.copy(color)
    if (halo.current) halo.current.color.copy(color)
    if (pulse.current) pulse.current.scale.setScalar(1 + animation.current.value * 8)
    if (pulseMat.current) { pulseMat.current.opacity = (1 - animation.current.value) * 0.7; pulseMat.current.color.copy(color) }
    if (trailMat.current) trailMat.current.opacity = (1 - animation.current.value) * 0.5
    if (particle.current) { particle.current.visible = animation.current.value < 0.99; particle.current.position.copy(arc.getPoint(animation.current.value)) }
    if (clock.elapsedTime - lastUpdate.current > 0.5) {
      lastUpdate.current = clock.elapsedTime
      setReadings({ t: s.airTempC.toFixed(1), rh: Math.round(s.humidityPct), soil: Math.round(s.soilMoisturePct) })
    }
  })
  return <group position={[0, 0, 2.2]}>
    <mesh position={[0, 0.7, 0]}><cylinderGeometry args={[0.045, 0.05, 1.4, 8]}/><meshStandardMaterial color="#9ca69b" metalness={0.65} roughness={0.4}/></mesh>
    <RoundedBox position={[0, 1.65, 0]} args={[0.62, 0.52, 0.3]} radius={0.055} smoothness={3}><meshStandardMaterial color="#f5f5e9" roughness={0.4}/></RoundedBox>
    <mesh position={[0.2, 2.03, 0]}><cylinderGeometry args={[0.025, 0.03, 0.43, 8]}/><meshStandardMaterial color="#333c35"/></mesh>
    <group position={[0, 2.14, -0.13]} rotation={[-0.35, 0, 0]}>
      <RoundedBox args={[0.85, 0.045, 0.65]} radius={0.02} smoothness={2}><meshStandardMaterial color="#bbc2b9" metalness={0.6} roughness={0.4}/></RoundedBox>
      <mesh position={[0, 0.026, 0]} rotation={[-Math.PI / 2, 0, 0]}><planeGeometry args={[0.77, 0.57]}/><meshStandardMaterial map={solar} roughness={0.32}/></mesh>
    </group>
    <mesh position={[0.17, 1.75, 0.16]}><sphereGeometry args={[0.052, 10, 8]}/><meshStandardMaterial ref={led} color="#70b943" emissive="#70b943" emissiveIntensity={4}/></mesh>
    <pointLight ref={localLight} position={[0.17, 1.75, 0.3]} color="#70b943" intensity={1.2} distance={2.2} decay={2}/>
    <sprite position={[0.17, 1.75, 0.22]} scale={[0.5, 0.5, 1]}><spriteMaterial ref={halo} map={haloTexture} transparent opacity={0.8} depthWrite={false} blending={AdditiveBlending} toneMapped={false}/></sprite>
    <mesh ref={pulse} position={[0.17, 1.75, 0.17]}><ringGeometry args={[0.05, 0.065, 28]}/><meshBasicMaterial ref={pulseMat} color="#70b943" transparent opacity={0} depthWrite={false}/></mesh>
    <mesh><tubeGeometry args={[arc, 32, 0.014, 4, false]}/><meshBasicMaterial ref={trailMat} color="#ABFCAC" transparent opacity={0} depthWrite={false}/></mesh>
    <mesh ref={particle} visible={false}><sphereGeometry args={[0.08, 8, 6]}/><meshBasicMaterial color="#ABFCAC"/></mesh>
    <mesh position={[0, 0.7, 0.05]} rotation={[0.1, 0, 0]}><cylinderGeometry args={[0.009, 0.009, 1.2, 4]}/><meshStandardMaterial color="#263d28"/></mesh>
    <Html position={[1.3, 3.7, 0]} center zIndexRange={[12, 0]} style={{ pointerEvents: 'none' }}><div className="node-readings"><span><i className="node-connection"/><b>AngaWatch</b></span><div><Icon name="thermo" size={12}/>{t(lang, 'sensorAir')}<strong>{readings.t}°C</strong></div><div><Icon name="drop" size={12}/>{t(lang, 'humidity')}<strong>{readings.rh}%</strong></div><div><Icon name="soil" size={12}/>{t(lang, 'sensorSoil')}<strong>{readings.soil}%</strong></div></div></Html>
    {!presenter && ([[-0.2, 1.6, 0.2], [0.15, 0.2, 0.2], [0.22, 2.25, 0]] as [number, number, number][]).map((position, i) => <Html key={i} position={position} center zIndexRange={[13, 0]}><button className="sensor-hotspot" aria-label={t(lang, (['sensorAir', 'sensorSoil', 'sensorBoard'] as UiKey[])[i])} aria-expanded={hotspot === i} onClick={() => setHotspot(hotspot === i ? null : i as 0 | 1 | 2)}>+</button>{hotspot === i && <div className="sensor-tooltip"><button onClick={() => setHotspot(null)} aria-label={t(lang, 'close')}><Icon name="close" size={12}/></button><b>{t(lang, 'nodeTitle')}</b><p>{t(lang, (['nodeAir', 'nodeSoil', 'nodeBoard'] as UiKey[])[i])}</p></div>}</Html>)}
  </group>
}
