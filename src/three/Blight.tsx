import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Mesh, MeshBasicMaterial } from 'three'
import gsap from 'gsap'
export function Blight({ active }: { active: boolean }) {
  const ring = useRef<Mesh>(null), material = useRef<MeshBasicMaterial>(null)
  const animation = useRef({ progress: 0 })
  useEffect(() => {
    animation.current.progress = 0
    if (!active) return
    const tween = gsap.to(animation.current, { progress: 1, duration: 3, ease: 'none' })
    return () => { tween.kill() }
  }, [active])
  useFrame(() => {
    if (ring.current) ring.current.scale.setScalar(1 + animation.current.progress * 12)
    if (material.current) material.current.opacity = active ? (1 - animation.current.progress) * 0.55 : 0
  })
  return <mesh ref={ring} position={[-1, 0.2, 2]} rotation={[-Math.PI / 2, 0, 0]}><ringGeometry args={[0.94, 1, 48]}/><meshBasicMaterial ref={material} color="#E2603B" transparent opacity={0} depthWrite={false}/></mesh>
}
