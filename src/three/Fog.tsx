import { useEffect, useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame } from '@react-three/fiber'
import { Sprite, SpriteMaterial, Group } from 'three'
import { mulberry32 } from '../sim/rng'
import type { SimState } from '../sim/engine'
import { makeTexture } from './textures'
import { daylightAt } from './lighting'
export function Fog({ simRef }: { simRef: MutableRefObject<SimState> }) {
  const group = useRef<Group>(null), refs = useRef<(Sprite | null)[]>([]), ventAge = useRef(0)
  const texture = useMemo(() => makeTexture('fog'), [])
  const material = useMemo(() => new SpriteMaterial({ map: texture, transparent: true, opacity: 0, depthWrite: false, color: '#dfe9ea', toneMapped: false }), [texture])
  useEffect(() => () => { material.dispose(); texture.dispose() }, [material, texture])
  const points = useMemo(() => {
    const random = mulberry32(600)
    return Array.from({ length: 40 }, () => ({ x: (random() - 0.5) * 6.5, y: 0.4 + random() * 2.4, z: (random() - 0.5) * 13, phase: random() * 6.28, scale: 2.8 + random() * 2.2 }))
  }, [])
  useFrame(({ clock }, delta) => {
    const state = simRef.current, night = 1 - daylightAt(state.time)
    material.opacity = Math.max(0, Math.min(1, (state.humidityPct - 80) / 16)) * (0.34 + night * 0.42)
    if (group.current) group.current.visible = material.opacity > 0.002
    ventAge.current = state.ventsOpen ? Math.min(10, ventAge.current + Math.min(delta, 0.1)) : 0
    const time = clock.elapsedTime
    refs.current.forEach((sprite, i) => {
      if (!sprite) return
      const point = points[i], side = point.x < 0 ? -1 : 1
      sprite.position.x = point.x + Math.sin(time * 0.16 + point.phase) * 0.3 + side * ventAge.current * 0.55
      sprite.position.y = point.y + Math.cos(time * 0.12 + point.phase) * 0.13 + ventAge.current * 0.035
      sprite.position.z = point.z + Math.sin(time * 0.11 + point.phase) * 0.18
    })
  })
  return <group ref={group}>{points.map((p, i) => <sprite key={i} ref={el => { refs.current[i] = el }} material={material} position={[p.x, p.y, p.z]} scale={[p.scale, p.scale * 0.62, 1]}/>)}</group>
}
