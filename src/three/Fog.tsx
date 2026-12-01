import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sprite, SpriteMaterial, Group } from 'three'
import { mulberry32 } from '../sim/rng'
import type { SimState } from '../sim/engine'
import { makeTexture } from './textures'
export function Fog({ simRef }: { simRef: MutableRefObject<SimState> }) {
  const group = useRef<Group>(null)
  const refs = useRef<(Sprite | null)[]>([])
  const texture = useMemo(() => makeTexture('fog'), [])
  const material = useMemo(() => new SpriteMaterial({ map: texture, transparent: true, opacity: 0, depthWrite: false, color: '#e1eee2' }), [texture])
  const points = useMemo(() => {
    const random = mulberry32(600)
    return Array.from({ length: 40 }, () => ({ x: (random() - 0.5) * 6.5, y: 0.4 + random() * 2.4, z: (random() - 0.5) * 13, phase: random() * 6.28, scale: 2.8 + random() * 2.2 }))
  }, [])
  useFrame(({ clock }) => {
    material.opacity = Math.max(0, Math.min(0.27, (simRef.current.humidityPct - 80) / 16 * 0.27))
    if (group.current) group.current.visible = material.opacity > 0.002
    const time = clock.elapsedTime
    refs.current.forEach((sprite, i) => { if (sprite) { sprite.position.x = points[i].x + Math.sin(time * 0.16 + points[i].phase) * 0.3; sprite.position.y = points[i].y + Math.cos(time * 0.12 + points[i].phase) * 0.13 } })
  })
  return <group ref={group}>{points.map((p, i) => <sprite key={i} ref={el => { refs.current[i] = el }} material={material} position={[p.x, p.y, p.z]} scale={[p.scale, p.scale * 0.62, 1]}/>)}</group>
}
