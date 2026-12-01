import { useMemo, useRef, type MutableRefObject } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BackSide, Color, DirectionalLight, HemisphereLight, PointLight, PointsMaterial } from 'three'
import type { SimState } from '../sim/engine'
import { mulberry32 } from '../sim/rng'
import { daylightAt, goldenAt } from './lighting'

const vertexShader = 'varying vec3 skyDirection; void main(){skyDirection=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}'
const fragmentShader = [
  'uniform vec3 topColor; uniform vec3 bottomColor; varying vec3 skyDirection;',
  'void main(){float h=smoothstep(-0.05,0.65,normalize(skyDirection).y);',
  'gl_FragColor=vec4(mix(bottomColor,topColor,h),1.0);',
  '#include <colorspace_fragment>',
  '}',
].join('\n')

export function Sky({ simRef }: { simRef: MutableRefObject<SimState> }) {
  const { scene } = useThree()
  const key = useRef<DirectionalLight>(null), fill = useRef<HemisphereLight>(null), rim = useRef<DirectionalLight>(null), interior = useRef<PointLight>(null)
  const stars = useRef<PointsMaterial>(null)
  const colors = useMemo(() => ({
    top: new Color(), bottom: new Color(), light: new Color(),
    dayTop: new Color('#d7e4dd'), dayBottom: new Color('#e8eddf'),
    nightTop: new Color('#0d1f24'), nightBottom: new Color('#12302f'),
    goldTop: new Color('#dfc69f'), goldBottom: new Color('#f2d4ad'),
    sun: new Color('#fff6e8'), gold: new Color('#ffb46a'), moon: new Color('#9fc3d6'),
  }), [])
  const uniforms = useMemo(() => ({ topColor: { value: colors.top }, bottomColor: { value: colors.bottom } }), [colors])
  const positions = useMemo(() => {
    const random = mulberry32(2198), data: number[] = []
    for (let i = 0; i < 340; i++) {
      const angle = random() * Math.PI * 2, height = -8 + random() * 32, radius = 48 + random() * 20
      data.push(Math.cos(angle) * radius, height, Math.sin(angle) * radius)
    }
    return new Float32Array(data)
  }, [])
  useFrame(() => {
    const time = simRef.current.time, daylight = daylightAt(time), golden = goldenAt(time)
    const date = new Date(time), hour = date.getUTCHours() + date.getUTCMinutes() / 60
    colors.top.copy(colors.nightTop).lerp(colors.dayTop, daylight).lerp(colors.goldTop, golden * daylight)
    colors.bottom.copy(colors.nightBottom).lerp(colors.dayBottom, daylight).lerp(colors.goldBottom, golden * daylight)
    scene.background = colors.bottom
    if (key.current) {
      key.current.intensity = 0.38 + daylight * 2.11
      colors.light.copy(colors.sun).lerp(colors.gold, golden)
      key.current.color.copy(colors.moon).lerp(colors.light, Math.max(daylight, golden))
      key.current.position.set(Math.cos((hour - 6) / 24 * Math.PI * 2) * 12, 3 + daylight * (1 - golden) * 12 + (1 - daylight) * 7, 8)
    }
    if (fill.current) fill.current.intensity = 0.18 + daylight * 1.72
    if (rim.current) rim.current.intensity = 0.15 + daylight * 0.85
    if (interior.current) interior.current.intensity = (1 - daylight) * 0.8
    if (stars.current) stars.current.opacity = (1 - daylight) ** 3 * 0.9
  })
  return <>
    <mesh renderOrder={-100}>
      <sphereGeometry args={[95, 24, 16]}/>
      <shaderMaterial side={BackSide} depthWrite={false} uniforms={uniforms} toneMapped={false} vertexShader={vertexShader} fragmentShader={fragmentShader}/>
    </mesh>
    <points><bufferGeometry><bufferAttribute attach="attributes-position" args={[positions, 3]}/></bufferGeometry><pointsMaterial ref={stars} color="#dfe9ea" size={0.24} transparent opacity={0} depthWrite={false} toneMapped={false}/></points>
    <hemisphereLight ref={fill} args={['#d6e6ec', '#758462', 0.12]}/>
    <directionalLight ref={key} position={[-8, 10, 8]} intensity={0.24} color="#9fc3d6"/>
    <directionalLight ref={rim} position={[-8, 6, -8]} color="#9fc3d6" intensity={0.08}/>
    <pointLight ref={interior} position={[0, 3, 1]} color="#9fc3d6" intensity={0.65} distance={14} decay={2}/>
  </>
}
