import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Color, DirectionalLight, HemisphereLight } from 'three'
import type { SimState } from '../sim/engine'
export function Sky({ simRef }: { simRef: MutableRefObject<SimState> }) {
  const { scene } = useThree()
  const key = useRef<DirectionalLight>(null), fill = useRef<HemisphereLight>(null)
  const colors = useMemo(() => ({ day: new Color('#e8eddf'), night: new Color('#244d50'), golden: new Color('#e9ddbb'), current: new Color(), sun: new Color('#fff1d1'), moon: new Color('#a8d4d4') }), [])
  useFrame(() => {
    const time = new Date(simRef.current.time), hour = time.getUTCHours() + time.getUTCMinutes() / 60
    const daylight = Math.max(0, Math.min(1, (hour - 5.5) / 1.5, (19 - hour) / 1.5))
    const golden = (hour >= 6 && hour <= 8) || (hour >= 17 && hour <= 18.5)
    colors.current.copy(colors.night).lerp(golden ? colors.golden : colors.day, daylight)
    scene.background = colors.current
    if (key.current) { key.current.intensity = 0.9 + daylight * 1.6; key.current.color.copy(colors.moon).lerp(colors.sun, daylight); key.current.position.x = Math.cos((hour - 6) / 24 * Math.PI * 2) * 12 }
    if (fill.current) fill.current.intensity = 1.1 + daylight * 0.8
  })
  return <><hemisphereLight ref={fill} args={['#ecf4e6', '#7e8a65', 1.5]}/><directionalLight ref={key} position={[9, 14, 8]} intensity={2}/><directionalLight position={[-8, 6, -8]} color="#c1deda" intensity={1}/><pointLight position={[0, 3, 1]} color="#ffeed3" intensity={7} distance={14} decay={2}/></>
}
