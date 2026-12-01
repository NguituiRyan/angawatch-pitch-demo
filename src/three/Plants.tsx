import { useLayoutEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Color, DoubleSide, InstancedMesh, Object3D, MeshStandardMaterial } from 'three'
import gsap from 'gsap'
import { mulberry32 } from '../sim/rng'
import type { SimState } from '../sim/engine'
import { makeTexture } from './textures'
interface Placement { x: number; y: number; z: number; ry: number; rz: number; scale: number; shade: number }
export function Plants({ simRef, diseased }: { simRef: MutableRefObject<SimState>; diseased: boolean }) {
  const leafMesh = useRef<InstancedMesh>(null), stems = useRef<InstancedMesh>(null), stakes = useRef<InstancedMesh>(null)
  const fruits = useRef<InstancedMesh>(null), lesions = useRef<InstancedMesh>(null)
  const progress = useRef({ value: 0 }), lastProgress = useRef(-1)
  const texture = useMemo(() => makeTexture('leaf'), [])
  const data = useMemo(() => {
    const random = mulberry32(928), leaves: Placement[] = [], tomatoes: Placement[] = [], plants: Placement[] = []
    for (const x of [-2.85, -1, 1, 2.85]) for (let i = 0; i < 12; i++) {
      const z = -6.4 + i * 1.14, height = 1.75 + random() * 0.5
      plants.push({ x, z, y: height / 2 + 0.15, scale: height, ry: 0, rz: 0, shade: 0 })
      for (let j = 0; j < 30; j++) {
        const angle = j * 2.399
        leaves.push({ x: x + Math.cos(angle) * (0.2 + random() * 0.3), y: 0.4 + j / 30 * height,
          z: z + Math.sin(angle) * 0.4, ry: angle, rz: -0.5 + random(), scale: 0.65 + random() * 0.6, shade: random() })
      }
      for (let j = 0; j < 6; j++) tomatoes.push({ x: x + (random() - 0.5) * 0.65, y: 0.5 + random() * 1.2,
        z: z + (random() - 0.5) * 0.6, ry: 0, rz: 0, scale: 0.08 + random() * 0.035, shade: random() })
    }
    return { leaves, tomatoes, plants }
  }, [])
  useLayoutEffect(() => {
    const o = new Object3D(), color = new Color()
    data.plants.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z); o.scale.set(1, p.scale, 1); o.updateMatrix()
      stems.current?.setMatrixAt(i, o.matrix)
      o.position.set(p.x + 0.08, 1.55, p.z); o.scale.set(1, 1, 1); o.updateMatrix(); stakes.current?.setMatrixAt(i, o.matrix)
    })
    data.leaves.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z); o.rotation.set(-0.5, p.ry, p.rz); o.scale.setScalar(p.scale); o.updateMatrix()
      leafMesh.current?.setMatrixAt(i, o.matrix); leafMesh.current?.setColorAt(i, color.set(p.shade > 0.5 ? '#47752e' : '#668f3c'))
      o.position.y += 0.003; o.scale.setScalar(0.045); o.updateMatrix(); lesions.current?.setMatrixAt(i, o.matrix)
    })
    data.tomatoes.forEach((p, i) => {
      o.position.set(p.x, p.y, p.z); o.rotation.set(0, 0, 0); o.scale.setScalar(p.scale); o.updateMatrix()
      fruits.current?.setMatrixAt(i, o.matrix); fruits.current?.setColorAt(i, color.set(p.shade > 0.35 ? '#ce4c29' : '#93a645'))
    })
    for (const ref of [leafMesh, stems, stakes, fruits, lesions]) if (ref.current) ref.current.instanceMatrix.needsUpdate = true
    if (leafMesh.current?.instanceColor) leafMesh.current.instanceColor.needsUpdate = true
    if (fruits.current?.instanceColor) fruits.current.instanceColor.needsUpdate = true
  }, [data])
  useLayoutEffect(() => {
    const tween = gsap.to(progress.current, { value: diseased ? 1 : 0, duration: diseased ? 3 : 1.2, ease: 'none' })
    return () => { tween.kill() }
  }, [diseased])
  const color = useMemo(() => new Color(), [])
  const soilColor = useMemo(() => new Color(), [])
  const beds = useMemo(() => new MeshStandardMaterial({ color: '#655035', roughness: 1 }), [])
  const lesionDummy = useMemo(() => new Object3D(), [])
  useFrame(() => {
    if (beds) {
      const wet = Math.min(1, Math.max(0, (simRef.current.soilMoisturePct - 19) / 24))
      beds.color.copy(soilColor.set('#98724e').lerp(color.set('#4f3e2b'), wet))
    }
    if (Math.abs(progress.current.value - lastProgress.current) < 0.012) return
    lastProgress.current = progress.current.value
    data.leaves.forEach((p, i) => {
      const distance = Math.hypot(p.x + 1, (p.z - 2) * 0.65)
      const damaged = progress.current.value > 0 && distance < progress.current.value * 14
      lesionDummy.position.set(p.x, p.y + 0.025, p.z)
      lesionDummy.scale.setScalar(damaged ? 0.046 : 0)
      lesionDummy.updateMatrix()
      lesions.current?.setMatrixAt(i, lesionDummy.matrix)
      leafMesh.current?.setColorAt(i, color.set(damaged ? (p.shade > 0.55 ? '#50391f' : '#8a6330') : p.shade > 0.5 ? '#47752e' : '#668f3c'))
    })
    if (leafMesh.current?.instanceColor) leafMesh.current.instanceColor.needsUpdate = true
    if (lesions.current) { lesions.current.visible = progress.current.value > 0; lesions.current.instanceMatrix.needsUpdate = true }
  })
  return <group>
    {[-2.85, -1, 1, 2.85].map(x => <group key={x}>
      <mesh position={[x, 0.05, 0]} receiveShadow material={beds}><boxGeometry args={[1.25, 0.18, 14.2]}/></mesh>
      
      <mesh position={[x + 0.12, 0.17, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.018, 0.018, 14, 5]}/><meshStandardMaterial color="#242c23"/></mesh>
      <mesh position={[x, 2.85, 0]} rotation={[Math.PI / 2, 0, 0]}><cylinderGeometry args={[0.012, 0.012, 14, 4]}/><meshStandardMaterial color="#9a9d88"/></mesh>
    </group>)}
    <instancedMesh ref={stems} args={[undefined, undefined, data.plants.length]}><cylinderGeometry args={[0.022, 0.04, 1, 5]}/><meshStandardMaterial color="#698044"/></instancedMesh>
    <instancedMesh ref={stakes} args={[undefined, undefined, data.plants.length]}><cylinderGeometry args={[0.008, 0.008, 2.8, 4]}/><meshStandardMaterial color="#c9b992"/></instancedMesh>
    <instancedMesh ref={leafMesh} args={[undefined, undefined, data.leaves.length]}><planeGeometry args={[0.8, 0.48]}/><meshStandardMaterial map={texture} alphaTest={0.45} side={DoubleSide} roughness={0.9}/></instancedMesh>
    <instancedMesh ref={fruits} args={[undefined, undefined, data.tomatoes.length]}><sphereGeometry args={[1, 8, 6]}/><meshStandardMaterial roughness={0.55}/></instancedMesh>
    <instancedMesh ref={lesions} args={[undefined, undefined, data.leaves.length]} visible={false}><sphereGeometry args={[1, 4, 3]}/><meshStandardMaterial color="#362b19"/></instancedMesh>
  </group>
}
