// AngaWatch Stage: the 3D world behind the live pitch.
// One scene graph with three sets: the farm (hero tunnel, crop, node), the leaf macro, and the "data space"
// (Kenya map, team, use of funds). Everything visible is derived from `state` + `cam` every frame, so the
// presenter can jump forwards and backwards and the world always lands in the same place.
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { KENYA, LAKE, HUBS } from './kenya'

export type SceneId = 'farm' | 'macro' | 'data'
export interface WorldState {
  scene: SceneId
  hour: number; rh: number; temp: number
  blight: number; leaf: number; cells: number
  vents: number; fogOut: number; fogAmt: number
  nodeRise: number; explode: number; ring: number; arc: number
  soil: number; drip: number; auto: number; fans: number; mist: number
  beacons: number; pulse: number; flies: number
  map: number; dots: number; team: number; donut: number
  rewind: number; fade: number; bloom: number
}
export interface Cam { px: number; py: number; pz: number; lx: number; ly: number; lz: number; fov: number }

export const defaultState = (): WorldState => ({
  scene: 'farm', hour: 21.2, rh: 74, temp: 19, blight: 0, leaf: 0, cells: 0, vents: 0, fogOut: 0, fogAmt: 0.5,
  nodeRise: 0, explode: 0, ring: 0, arc: 0, soil: 36, drip: 0, auto: 0, fans: 0, mist: 0, beacons: 0, pulse: 1, flies: 1,
  map: 0, dots: 0, team: 0, donut: 0, rewind: 0, fade: 0, bloom: 1,
})

// ---------- small maths ----------
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
export const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const inv = (a: number, b: number, x: number) => clamp((x - a) / (b - a))
const smooth = (k: number) => k * k * (3 - 2 * k)
const ease = (k: number) => (k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2)
function mulberry32(a: number) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const col = (hex: string) => new THREE.Color(hex)
const mixCol = (a: THREE.Color, b: THREE.Color, k: number) => a.clone().lerp(b, clamp(k))
function table(keys: [number, number][], x: number) {
  if (x <= keys[0][0]) return keys[0][1]
  for (let i = 1; i < keys.length; i++) if (x <= keys[i][0]) return lerp(keys[i - 1][1], keys[i][1], (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))
  return keys[keys.length - 1][1]
}
function tableCol(keys: [number, string][], x: number) {
  if (x <= keys[0][0]) return col(keys[0][1])
  for (let i = 1; i < keys.length; i++) if (x <= keys[i][0]) return col(keys[i - 1][1]).lerp(col(keys[i][1]), (x - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]))
  return col(keys[keys.length - 1][1])
}
function hash2(x: number, y: number) { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s) }
function vnoise(x: number, y: number) {
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf)
  return lerp(lerp(hash2(xi, yi), hash2(xi + 1, yi), u), lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u), v)
}
function fbm(x: number, y: number) { let s = 0, a = 0.5, f = 1; for (let i = 0; i < 5; i++) { s += a * vnoise(x * f, y * f); f *= 2; a *= 0.5 } return s }
export function terrainHeight(x: number, z: number) {
  const d = Math.hypot(x, z + 10)
  const near = smooth(inv(55, 240, d)), far = smooth(inv(260, 700, d))
  return near * (fbm(x / 80 + 3, z / 80) * 46 - 9) + far * 70 * fbm(x / 210 + 9, z / 210 + 4)
}

export const MACRO = new THREE.Vector3(0, -600, 0)
export const DATA = new THREE.Vector3(0, -1500, 0)
export const TEAM = DATA.clone().add(new THREE.Vector3(-150, 0, -210))
export const ASK = DATA.clone().add(new THREE.Vector3(150, 0, -230))
export const NODE = new THREE.Vector3(0, 0, 0.6)
export const NODE_HEAD = new THREE.Vector3(0, 1.47, 0.6)
export const MAP_S = 9
export const geo = (lon: number, lat: number, y = 0) => new THREE.Vector3((lon - 37.9) * MAP_S, y, -(lat - 0.4) * MAP_S).add(DATA)
export const TUNNELS: [number, number][] = [[0, 0], [12, 0], [-12, 0], [24, 0], [-24, 0], [0, -21], [12, -21], [-12, -21], [24, -21], [-24, -21]]
export const FUNDS: { pct: number; label: string; color: string }[] = [
  { pct: 35, label: 'Agronomist and field team', color: '#abfcac' },
  { pct: 32, label: '15 kits and v2 R&D', color: '#3fc5b0' },
  { pct: 12, label: 'Field work and sales', color: '#a8c16f' },
  { pct: 11, label: 'Reserve', color: '#e8c36a' },
  { pct: 6, label: 'Company and IP', color: '#8fb7ff' },
  { pct: 4, label: 'Cloud and SMS', color: '#f07a55' },
]

/** `size` lets a page that sizes the canvas itself (the scroll site) report it; the stage uses the window. */
export function createWorld(canvas: HTMLCanvasElement, asset: (p: string) => string, size: () => { w: number; h: number } = () => ({ w: window.innerWidth, h: window.innerHeight })) {
  const state = defaultState()
  const cam: Cam = { px: 34, py: 26, pz: 40, lx: 0, ly: 0, lz: -6, fov: 38 }

  // ---------- renderer + post ----------
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  scene.fog = new THREE.FogExp2(0x16302f, 0.01)
  const fog = scene.fog as THREE.FogExp2
  const camera = new THREE.PerspectiveCamera(38, 16 / 9, 0.01, 2600)

  const rt = new THREE.WebGLRenderTarget(16, 16, { type: THREE.HalfFloatType, samples: 0 })
  const composer = new EffectComposer(renderer, rt)
  composer.addPass(new RenderPass(scene, camera))
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.82)
  { const set = bloom.setSize.bind(bloom); bloom.setSize = (bw: number, bh: number) => set(Math.max(2, Math.round(bw / 2)), Math.max(2, Math.round(bh / 2))) }
  composer.addPass(bloom)
  composer.addPass(new OutputPass())
  const grade = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, time: { value: 0 }, rewind: { value: 0 }, fade: { value: 0 }, vignette: { value: 0.55 }, grain: { value: 0.035 }, res: { value: new THREE.Vector2(1920, 1080) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float time, rewind, fade, vignette, grain; uniform vec2 res; varying vec2 vUv;
      float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      // FXAA (Lottes, simple 5-tap variant): smooths edges now that the scene renders without MSAA
      vec3 fxaa(vec2 uv, vec2 px){
        vec3 nw = texture2D(tDiffuse, uv + vec2(-1.0, -1.0) * px).rgb, ne = texture2D(tDiffuse, uv + vec2(1.0, -1.0) * px).rgb;
        vec3 sw = texture2D(tDiffuse, uv + vec2(-1.0, 1.0) * px).rgb, se = texture2D(tDiffuse, uv + vec2(1.0, 1.0) * px).rgb;
        vec3 m = texture2D(tDiffuse, uv).rgb, L = vec3(0.299, 0.587, 0.114);
        float lNW = dot(nw, L), lNE = dot(ne, L), lSW = dot(sw, L), lSE = dot(se, L), lM = dot(m, L);
        float lMin = min(lM, min(min(lNW, lNE), min(lSW, lSE))), lMax = max(lM, max(max(lNW, lNE), max(lSW, lSE)));
        if (lMax - lMin < max(0.0312, lMax * 0.125)) return m;
        vec2 d = vec2(-((lNW + lNE) - (lSW + lSE)), ((lNW + lSW) - (lNE + lSE)));
        float red = max((lNW + lNE + lSW + lSE) * 0.03125, 0.0078125);
        d = clamp(d / (min(abs(d.x), abs(d.y)) + red), -8.0, 8.0) * px;
        vec3 a = 0.5 * (texture2D(tDiffuse, uv + d * (1.0 / 3.0 - 0.5)).rgb + texture2D(tDiffuse, uv + d * (2.0 / 3.0 - 0.5)).rgb);
        vec3 b = a * 0.5 + 0.25 * (texture2D(tDiffuse, uv - d * 0.5).rgb + texture2D(tDiffuse, uv + d * 0.5).rgb);
        float lB = dot(b, L);
        return (lB < lMin || lB > lMax) ? a : b;
      }
      void main(){
        vec2 uv = vUv;
        float band = hash(vec2(floor(uv.y * 40.0), floor(time * 24.0)));
        uv.x += rewind * (0.004 * sin(uv.y * 90.0 + time * 50.0) + (band > 0.92 ? 0.02 : 0.0));
        vec2 dir = uv - 0.5;
        vec3 c;
        if (rewind > 0.01) {
          float ab = rewind * 0.012;
          c = vec3(texture2D(tDiffuse, uv + dir * ab).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv - dir * ab).b);
        } else {
          c = fxaa(uv, 1.0 / res);
        }
        c *= 1.0 - rewind * 0.22 * step(0.5, fract(uv.y * res.y * 0.25));
        c = mix(c, vec3(dot(c, vec3(0.299, 0.587, 0.114))) * vec3(0.85, 1.0, 1.05), rewind * 0.4);
        float v = smoothstep(0.95, 0.25, length(dir * vec2(1.0, 0.85)));
        c *= mix(1.0, v, vignette);
        c += (hash(uv * res + fract(time * 7.13) * 91.0) - 0.5) * grain;
        c *= 1.0 - fade;
        gl_FragColor = vec4(c, 1.0);
      }`,
  })
  composer.addPass(grade)

  // ---------- canvas textures ----------
  function canvasTex(w: number, h: number, draw: (c: CanvasRenderingContext2D, w: number, h: number) => void, srgb = true, repeat: [number, number] | null = null) {
    const c = document.createElement('canvas'); c.width = w; c.height = h
    draw(c.getContext('2d')!, w, h)
    const tex = new THREE.CanvasTexture(c)
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace
    if (repeat) { tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(repeat[0], repeat[1]) }
    tex.anisotropy = 8
    return tex
  }
  function noiseFill(ctx: CanvasRenderingContext2D, w: number, h: number, base: string, spread: number, seed: number, blobs = 9000, rmax = 3) {
    const r = mulberry32(seed)
    ctx.fillStyle = base; ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < blobs; i++) {
      const l = Math.floor((r() - 0.5) * spread)
      ctx.fillStyle = l > 0 ? `rgba(255,255,255,${(l / 255).toFixed(3)})` : `rgba(0,0,0,${(-l / 255).toFixed(3)})`
      ctx.beginPath(); ctx.arc(r() * w, r() * h, 0.6 + r() * rmax, 0, Math.PI * 2); ctx.fill()
    }
  }
  const grassTex = canvasTex(512, 512, (c, w, h) => noiseFill(c, w, h, '#5f6e3e', 70, 11, 14000, 2.5), true, [140, 140])
  const soilTex = canvasTex(512, 512, (c, w, h) => noiseFill(c, w, h, '#5a3f2a', 80, 12, 12000, 2), true, [2, 20])
  const floorTex = canvasTex(512, 512, (c, w, h) => noiseFill(c, w, h, '#7a6247', 60, 13, 12000, 2), true, [4, 8])
  const plasticTex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h)
    const r = mulberry32(14)
    for (let i = 0; i < 260; i++) {
      c.strokeStyle = `rgba(150,160,150,${0.04 + r() * 0.07})`; c.lineWidth = 0.6 + r() * 1.8
      const x = r() * w; c.beginPath(); c.moveTo(x, 0)
      c.bezierCurveTo(x + (r() - 0.5) * 40, h * 0.3, x + (r() - 0.5) * 40, h * 0.7, x + (r() - 0.5) * 30, h); c.stroke()
    }
  }, true, [3, 1])
  const netTex = canvasTex(256, 256, (c, w, h) => {
    c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(40,52,40,0.85)'; c.lineWidth = 1
    for (let i = 0; i <= w; i += 6) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); c.beginPath(); c.moveTo(0, i); c.lineTo(w, i); c.stroke() }
  }, true, [60, 8])
  const solarTex = canvasTex(512, 340, (c, w, h) => {
    c.fillStyle = '#c9cfd4'; c.fillRect(0, 0, w, h)
    const cols = 6, rows = 4, pad = 10, gw = (w - pad * 2) / cols, gh = (h - pad * 2) / rows
    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const g = c.createLinearGradient(0, pad + y * gh, 0, pad + (y + 1) * gh); g.addColorStop(0, '#1d2f5a'); g.addColorStop(1, '#12203f')
      c.fillStyle = g; c.fillRect(pad + x * gw + 2, pad + y * gh + 2, gw - 4, gh - 4)
    }
  })
  const softTex = canvasTex(256, 256, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2)
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.45, 'rgba(255,255,255,0.45)'); g.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = g; c.fillRect(0, 0, w, h)
  }, false)
  const loader = new THREE.TextureLoader()
  const loadTex = (p: string) => { const t = loader.load(asset(p)); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }
  const coverTex = loadTex('img/node-cover.png')

  // ---------- sky (follows the camera) ----------
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: col('#2d4b5a') }, horizon: { value: col('#f2a65a') }, bottom: { value: col('#2a2a22') },
      sunDir: { value: new THREE.Vector3(-1, 0.1, -0.3) }, sunCol: { value: col('#ffb46a') }, sunAmt: { value: 1 },
      moonDir: { value: new THREE.Vector3(0.4, 0.6, -0.6) }, moonAmt: { value: 0 },
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: `
      uniform vec3 top, horizon, bottom, sunDir, sunCol, moonDir; uniform float sunAmt, moonAmt; varying vec3 vDir;
      void main(){
        vec3 d = normalize(vDir); float h = d.y;
        vec3 c = h > 0.0 ? mix(horizon, top, pow(clamp(h,0.0,1.0), 0.5)) : mix(horizon, bottom, clamp(-h*5.0,0.0,1.0));
        float s = clamp(dot(d, normalize(sunDir)), 0.0, 1.0);
        c += sunCol * (pow(s, 1400.0) * 8.0 + pow(s, 10.0) * 0.28) * sunAmt;
        float m = clamp(dot(d, normalize(moonDir)), 0.0, 1.0);
        c += vec3(0.85, 0.9, 0.95) * smoothstep(0.99955, 0.99975, m) * moonAmt * 1.6;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), skyMat)
  sky.renderOrder = -10
  scene.add(sky)
  const starGeo = new THREE.BufferGeometry()
  {
    const r = mulberry32(31), p: number[] = []
    for (let i = 0; i < 1400; i++) {
      const u = r() * Math.PI * 2, y = 0.04 + r() * 0.96, rad = Math.sqrt(1 - y * y)
      p.push(Math.cos(u) * rad * 950, y * 950, Math.sin(u) * rad * 950)
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
  }
  const starMat = new THREE.PointsMaterial({ color: 0xe8f0ff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false })
  const stars = new THREE.Points(starGeo, starMat)
  scene.add(stars)

  // ---------- lights ----------
  const hemi = new THREE.HemisphereLight(0xcfe3f0, 0x3a2f22, 0.6)
  const sun = new THREE.DirectionalLight(0xffb46a, 2.2)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 140 })
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02
  const moon = new THREE.DirectionalLight(0x9fc3d6, 0)
  moon.position.set(20, 40, -25)
  scene.add(hemi, sun, sun.target, moon)

  // ================= FARM =================
  const farm = new THREE.Group(); scene.add(farm)
  {
    const g = new THREE.PlaneGeometry(1800, 1800, 150, 150)
    g.rotateX(-Math.PI / 2)
    const pa = g.attributes.position
    for (let i = 0; i < pa.count; i++) pa.setY(i, terrainHeight(pa.getX(i), pa.getZ(i)))
    g.computeVertexNormals()
    const ground = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: grassTex, color: 0xb9c2a4, roughness: 1 }))
    ground.receiveShadow = true
    farm.add(ground)
  }
  // trees on the hills
  {
    const r = mulberry32(5), N = 420
    const foliage = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), new THREE.MeshStandardMaterial({ color: 0x2f4a26, roughness: 1, flatShading: true }), N)
    const trunks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 0.18, 1, 5), new THREE.MeshStandardMaterial({ color: 0x3b2c1e, roughness: 1 }), N)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3()
    let n = 0
    while (n < N) {
      const a = r() * Math.PI * 2, d = 42 + Math.pow(r(), 0.7) * 330
      const x = Math.cos(a) * d, z = Math.sin(a) * d - 10
      if (Math.abs(x) < 34 && z > -36 && z < 14) continue
      const y = terrainHeight(x, z), h = 3 + r() * 5, w = 1.6 + r() * 2.2
      m.compose(p.set(x, y + h * 0.35, z), q.identity(), s.set(1, h * 0.7, 1)); trunks.setMatrixAt(n, m)
      m.compose(p.set(x, y + h * 0.75, z), q.setFromEuler(new THREE.Euler(0, r() * 6, 0)), s.set(w, w * (0.7 + r() * 0.5), w)); foliage.setMatrixAt(n, m)
      n++
    }
    farm.add(foliage, trunks)
  }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(8, 15), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 1 }))
  floor.rotation.x = -Math.PI / 2; floor.position.y = 0.005; floor.receiveShadow = true
  farm.add(floor)

  function arch(n = 28) {
    const pts: [number, number][] = [[-4, 2.2]]
    const cx = 1.28, cy = 2.2, r = 2.72, a1 = Math.atan2(2.4, -1.28)
    for (let i = 1; i <= n; i++) { const a = (a1 * i) / n; pts.push([-(cx + r * Math.cos(a)), cy + r * Math.sin(a)]) }
    for (let i = n - 1; i >= 0; i--) { const a = (a1 * i) / n; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]) }
    return pts
  }
  const ARCH = arch()
  const FULL: [number, number][] = [[-4, 0], ...ARCH, [4, 0]]
  function extrude(points: [number, number][], z0: number, z1: number) {
    const pos: number[] = [], uv: number[] = [], idx: number[] = []
    let len = 0; const L = [0]
    for (let i = 1; i < points.length; i++) { len += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]); L.push(len) }
    points.forEach((p, i) => { pos.push(p[0], p[1], z0, p[0], p[1], z1); uv.push(L[i] / len, 0, L[i] / len, 1) })
    for (let i = 0; i < points.length - 1; i++) { const a = i * 2, b = a + 1, c = a + 2, d = a + 3; idx.push(a, c, b, b, c, d) }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
    g.setIndex(idx); g.computeVertexNormals()
    return g
  }
  const plasticMat = new THREE.MeshStandardMaterial({ color: 0xf1f4ee, map: plasticTex, transparent: true, opacity: 0.34, roughness: 0.38, metalness: 0, side: THREE.DoubleSide, depthWrite: false, emissive: 0xdfe8d8, emissiveIntensity: 0 })
  plasticMat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
      'float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0), 2.2);\ndiffuseColor.a = clamp(diffuseColor.a * (0.55 + 2.2 * fres), 0.0, 0.9);\n#include <opaque_fragment>')
  }
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x9aa39a, roughness: 0.45, metalness: 0.6 })
  const netMat = new THREE.MeshStandardMaterial({ map: netTex, transparent: true, opacity: 0.55, side: THREE.DoubleSide, depthWrite: false, roughness: 1 })
  const roofGeo = extrude(ARCH, -7.5, 7.5)
  const shape = new THREE.Shape()
  FULL.forEach((p, i) => (i ? shape.lineTo(p[0], p[1]) : shape.moveTo(p[0], p[1])))
  const door = new THREE.Path(); door.moveTo(-0.6, 0); door.lineTo(0.6, 0); door.lineTo(0.6, 2.1); door.lineTo(-0.6, 2.1); door.lineTo(-0.6, 0)
  shape.holes.push(door)
  const endGeo = new THREE.ShapeGeometry(shape, 12)
  const hoopPath = new THREE.CurvePath<THREE.Vector3>()
  for (let i = 1; i < FULL.length; i++) hoopPath.add(new THREE.LineCurve3(new THREE.Vector3(FULL[i - 1][0] * 0.996, FULL[i - 1][1] * 0.996, 0), new THREE.Vector3(FULL[i][0] * 0.996, FULL[i][1] * 0.996, 0)))
  const hoopGeo = new THREE.TubeGeometry(hoopPath, 56, 0.028, 5, false)
  function buildTunnel(hero: boolean) {
    const g = new THREE.Group()
    const roof = new THREE.Mesh(roofGeo, plasticMat); roof.renderOrder = 3; g.add(roof)
    for (const sx of [-4, 4]) {
      const sk = new THREE.Mesh(new THREE.PlaneGeometry(15, 0.6), plasticMat)
      sk.rotation.y = Math.PI / 2; sk.position.set(sx, 0.3, 0); sk.renderOrder = 3; g.add(sk)
      const net = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.6), netMat)
      net.rotation.y = Math.PI / 2; net.position.set(sx * 0.999, 1.4, 0); net.renderOrder = 2; g.add(net)
      if (!hero) { const panel = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.6), plasticMat); panel.rotation.y = Math.PI / 2; panel.position.set(sx, 1.4, 0); panel.renderOrder = 3; g.add(panel) }
    }
    for (const z of [-7.5, 7.5]) {
      const wall = new THREE.Mesh(endGeo, plasticMat); wall.position.z = z; wall.renderOrder = 3; g.add(wall)
      if (hero) for (const dx of [-0.6, 0.6]) { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 2.1, 8), steelMat); post.position.set(dx, 1.05, z); post.castShadow = true; g.add(post) }
    }
    for (let z = -7.5; z <= 7.51; z += 2.5) { const hoop = new THREE.Mesh(hoopGeo, steelMat); hoop.position.z = z; hoop.castShadow = hero; g.add(hoop) }
    for (const [x, y] of [[0, 4.58], [-4, 2.2], [4, 2.2], [-2.6, 3.95], [2.6, 3.95]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 15, 6), steelMat)
      p.rotation.x = Math.PI / 2; p.position.set(x * 0.995, y * 0.995, 0); g.add(p)
    }
    return g
  }
  farm.add(buildTunnel(true))
  const vents: { sx: number; panel: THREE.Mesh; roll: THREE.Mesh }[] = []
  for (const sx of [-4, 4]) {
    const panel = new THREE.Mesh(new THREE.PlaneGeometry(15, 1.6), plasticMat); panel.rotation.y = Math.PI / 2; panel.renderOrder = 3
    const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 15, 12), new THREE.MeshStandardMaterial({ color: 0xdfe6dc, roughness: 0.4, transparent: true, opacity: 0.85 }))
    roll.rotation.x = Math.PI / 2; roll.castShadow = true
    farm.add(panel, roll); vents.push({ sx, panel, roll })
  }
  function setVents(v: number) {
    for (const { sx, panel, roll } of vents) {
      const h = Math.max(0.001, 1.6 * (1 - v))
      panel.scale.y = h / 1.6; panel.position.set(sx * 1.001, 2.2 - h / 2, 0)
      roll.position.set(sx * 1.012, 0.6 + 1.6 * v, 0)
    }
  }
  const cropMass = new THREE.MeshStandardMaterial({ color: 0x3a6a2a, roughness: 0.95 })
  const cropRowGeo = new THREE.CapsuleGeometry(0.36, 12.6, 6, 12); cropRowGeo.rotateX(Math.PI / 2)
  for (const [x, z] of TUNNELS.slice(1)) {
    const n = buildTunnel(false)
    for (const bx of [-3, -1.55, 1.55, 3]) { const m = new THREE.Mesh(cropRowGeo, cropMass); m.scale.set(1, 2.2, 1); m.position.set(bx, 0.95, 0); n.add(m) }
    n.position.set(x, 0, z); farm.add(n)
  }

  // ---------- the crop ----------
  const BEDS = [-3.0, -1.55, 1.55, 3.0]
  const bedMat = new THREE.MeshStandardMaterial({ map: soilTex, roughness: 1 })
  const dripMat = new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.6 })
  for (const bx of BEDS) {
    const bed = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.18, 13.8), bedMat); bed.position.set(bx, 0.09, 0); bed.receiveShadow = true; farm.add(bed)
    const drip = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 13.8, 6), dripMat); drip.rotation.x = Math.PI / 2; drip.position.set(bx + 0.12, 0.19, 0); farm.add(drip)
    const wire = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 14.5, 4), steelMat); wire.rotation.x = Math.PI / 2; wire.position.set(bx, 2.25, 0); farm.add(wire)
  }
  const rng = mulberry32(42)
  const plants: { x: number; z: number; h: number }[] = []
  for (const bx of BEDS) for (let z = -6.45; z <= 6.46; z += 0.46) plants.push({ x: bx + (rng() - 0.5) * 0.06, z: z + (rng() - 0.5) * 0.06, h: 1.5 + rng() * 0.4 })
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e3 = new THREE.Euler(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3()
  const stems = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.011, 0.016, 1, 5), new THREE.MeshStandardMaterial({ color: 0x4f7a32, roughness: 0.8 }), plants.length)
  plants.forEach((p, i) => { m4.compose(v3.set(p.x, 0.18 + p.h / 2, p.z), q.setFromEuler(e3.set((rng() - 0.5) * 0.05, 0, (rng() - 0.5) * 0.05)), s3.set(1, p.h, 1)); stems.setMatrixAt(i, m4) })
  stems.castShadow = true; farm.add(stems)
  {
    const p: number[] = []
    plants.forEach((pl) => p.push(pl.x, 0.2, pl.z, pl.x, 2.25, pl.z))
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3))
    farm.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xd8cfb4, transparent: true, opacity: 0.55 })))
  }
  const leafShape = new THREE.Shape()
  leafShape.moveTo(0, 0); leafShape.bezierCurveTo(0.04, 0.055, 0.15, 0.065, 0.23, 0); leafShape.bezierCurveTo(0.15, -0.065, 0.04, -0.055, 0, 0)
  const leafGeo = new THREE.ShapeGeometry(leafShape, 5); leafGeo.rotateX(-Math.PI / 2)
  { const pa = leafGeo.attributes.position; for (let i = 0; i < pa.count; i++) { const x = pa.getX(i), z = pa.getZ(i); pa.setY(i, -0.55 * x * x + 0.9 * z * z) } leafGeo.computeVertexNormals() }
  const LPP = 78
  const leaves = new THREE.InstancedMesh(leafGeo, new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.62, metalness: 0 }), plants.length * LPP)
  leaves.castShadow = true; leaves.receiveShadow = true
  type Leaf = { x: number; y: number; z: number; yaw: number; pitch: number; roll: number; scale: number; th: number; healthy: THREE.Color; dead: THREE.Color; yellow: THREE.Color }
  const leafData: Leaf[] = []
  const INFECT = [[-1.55, -3.2], [1.55, 2.4], [-3.0, 4.6]]
  plants.forEach((p) => {
    for (let k = 0; k < LPP; k++) {
      const f = k / LPP, y = 0.32 + f * (p.h - 0.05), yaw = k * 2.39996 + rng() * 0.5, reach = 0.03 + rng() * 0.09
      const scale = lerp(1.95, 0.95, f) * (0.8 + rng() * 0.45), pitch = -0.25 + rng() * 0.45, roll = (rng() - 0.5) * 0.8
      let dmin = 9; for (const [ix, iz] of INFECT) dmin = Math.min(dmin, Math.hypot(p.x - ix, p.z - iz))
      const th = clamp(dmin / 7.5 + (rng() - 0.5) * 0.25 + (1 - f) * -0.12, 0.02, 0.98)
      leafData.push({ x: p.x + Math.cos(yaw) * reach, y, z: p.z + Math.sin(yaw) * reach, yaw, pitch, roll, scale, th,
        healthy: new THREE.Color().setHSL(0.27 + rng() * 0.05, 0.42 + rng() * 0.2, 0.25 + rng() * 0.12),
        dead: new THREE.Color().setHSL(0.07 + rng() * 0.04, 0.45 + rng() * 0.2, 0.16 + rng() * 0.1), yellow: new THREE.Color().setHSL(0.13, 0.5, 0.38) })
    }
  })
  let lastBlight = -1
  function setBlight(b: number) {
    const key = Math.round(b * 200); if (key === lastBlight) return; lastBlight = key
    const c = new THREE.Color()
    leafData.forEach((L, i) => {
      const k = smooth(inv(L.th - 0.1, L.th + 0.1, b * 1.15)), droop = k * 1.1
      m4.compose(v3.set(L.x, L.y - k * 0.04, L.z), q.setFromEuler(e3.set(L.roll, -L.yaw, L.pitch - droop, 'YZX')), s3.setScalar(L.scale * (1 - k * 0.25)))
      leaves.setMatrixAt(i, m4)
      if (k < 0.5) c.copy(L.healthy).lerp(L.yellow, k * 1.2); else c.copy(L.yellow).lerp(L.dead, (k - 0.5) * 2)
      leaves.setColorAt(i, c)
    })
    leaves.instanceMatrix.needsUpdate = true; leaves.instanceColor!.needsUpdate = true
  }
  setBlight(0); farm.add(leaves)
  const fruitList: { x: number; y: number; z: number; r: number; ripe: boolean; rot: boolean }[] = []
  plants.forEach((p) => {
    for (let tr = 0; tr < 3; tr++) {
      const ty = 0.42 + tr * 0.3 + rng() * 0.08, ang = rng() * Math.PI * 2
      for (let k = 0; k < 5; k++) {
        const a = ang + (k - 2) * 0.35
        const ripe = tr === 0 ? rng() < 0.75 : tr === 1 ? rng() < 0.35 : rng() < 0.08
        fruitList.push({ x: p.x + Math.cos(a) * 0.09, y: ty - Math.abs(k - 2) * 0.03, z: p.z + Math.sin(a) * 0.09, r: 0.03 + rng() * 0.014, ripe, rot: rng() < 0.4 })
      }
    }
  })
  const fruits = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 9), new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0 }), fruitList.length)
  fruits.castShadow = true
  let lastFruit = -1
  function setFruit(b: number) {
    const key = Math.round(b * 100); if (key === lastFruit) return; lastFruit = key
    const red = col('#c8361e'), orange = col('#d9692a'), green = col('#7fa83a'), rotten = col('#4a3520'), c = new THREE.Color()
    fruitList.forEach((f, i) => {
      m4.compose(v3.set(f.x, f.y, f.z), q.identity(), s3.set(f.r, f.r * 0.92, f.r)); fruits.setMatrixAt(i, m4)
      c.copy(f.ripe ? (f.r > 0.038 ? red : orange) : green)
      if (f.rot) c.lerp(rotten, smooth(inv(0.45, 0.9, b)))
      fruits.setColorAt(i, c)
    })
    fruits.instanceMatrix.needsUpdate = true; fruits.instanceColor!.needsUpdate = true
  }
  setFruit(0); farm.add(fruits)

  // drip irrigation: droplets along the near drip line
  const dripPts = new THREE.BufferGeometry()
  const DRIPS = 240
  dripPts.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DRIPS * 3), 3))
  const dripMatP = new THREE.PointsMaterial({ map: softTex, color: 0x8fd8ff, size: 0.05, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  const drips = new THREE.Points(dripPts, dripMatP); farm.add(drips)

  // smart-greenhouse equipment: only shown when the farm already has automation that AngaWatch can switch
  const equip = new THREE.Group(); equip.visible = false; farm.add(equip)
  const fanFrameMat = new THREE.MeshStandardMaterial({ color: 0x27302d, roughness: 0.5, metalness: 0.45 })
  const fanBladeMat = new THREE.MeshStandardMaterial({ color: 0xc9d2cc, roughness: 0.3, metalness: 0.75 })
  const fanBlurMat = new THREE.MeshBasicMaterial({ color: 0xc9d2cc, transparent: true, opacity: 0, depthWrite: false })
  const fanGlowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(2.4), transparent: true, opacity: 0, toneMapped: false })
  const fanUnits: THREE.Group[] = [], fanRotors: THREE.Group[] = []
  for (const fx of [-2.3, 2.3]) {
    const f = new THREE.Group(); f.position.set(fx, 2.75, -7.4)
    const back = new THREE.Mesh(new THREE.CircleGeometry(0.62, 40), new THREE.MeshBasicMaterial({ color: 0x0b1210 })); back.position.z = -0.04; f.add(back)
    for (const [w, h, x, y] of [[1.44, 0.1, 0, 0.67], [1.44, 0.1, 0, -0.67], [0.1, 1.44, 0.67, 0], [0.1, 1.44, -0.67, 0]]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.14), fanFrameMat); bar.position.set(x, y, 0); f.add(bar)
    }
    const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.045, 8, 48), fanFrameMat); f.add(shroud)
    const glow = new THREE.Mesh(new THREE.TorusGeometry(0.69, 0.02, 6, 48), fanGlowMat); f.add(glow)
    const rotor = new THREE.Group(); rotor.position.z = 0.02
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.08, 16), fanFrameMat); hub.rotation.x = Math.PI / 2; rotor.add(hub)
    for (let k = 0; k < 5; k++) {
      const arm = new THREE.Group(); arm.rotation.z = (k / 5) * Math.PI * 2
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.5, 0.015), fanBladeMat); blade.position.y = 0.32; blade.rotation.y = 0.45; arm.add(blade)
      rotor.add(arm)
    }
    const blur = new THREE.Mesh(new THREE.CircleGeometry(0.58, 40), fanBlurMat); blur.position.z = 0.05; rotor.add(blur)
    f.add(rotor); equip.add(f); fanUnits.push(f); fanRotors.push(rotor)
  }
  let fanAng = 0, lastFanT = 0
  // overhead misting lines above the two inner beds
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x1d2522, roughness: 0.6 })
  const pipes: THREE.Mesh[] = [], NOZ: [number, number][] = []
  for (const mx of [-1.55, 1.55]) {
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 13.6, 6), pipeMat); pipe.rotation.x = Math.PI / 2; pipe.position.set(mx, 3.45, 0)
    equip.add(pipe); pipes.push(pipe)
    for (let k = 0; k < 8; k++) NOZ.push([mx, -6.1 + k * 1.75])
  }
  const MIST_PER = 14, MISTN = NOZ.length * MIST_PER
  const mistGeo = new THREE.BufferGeometry()
  mistGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(MISTN * 3), 3))
  mistGeo.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(MISTN * 3), 3))
  const mistMat = new THREE.PointsMaterial({ map: softTex, size: 0.32, vertexColors: true, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  const mistPts = new THREE.Points(mistGeo, mistMat); mistPts.frustumCulled = false; equip.add(mistPts)

  // damp air
  const fogSprites: { s: THREE.Sprite; base: THREE.Vector3; ph: number; sp: number; side: number }[] = []
  {
    const r = mulberry32(77)
    for (let i = 0; i < 70; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xdfe9ea, transparent: true, opacity: 0, depthWrite: false, fog: false }))
      const base = new THREE.Vector3((r() - 0.5) * 7.0, 0.4 + r() * 3.2, (r() - 0.5) * 14)
      const sc = 2.4 + r() * 2.8; s.scale.set(sc, sc * 0.7, 1); s.renderOrder = 2
      farm.add(s); fogSprites.push({ s, base, ph: r() * 6.28, sp: 0.15 + r() * 0.25, side: base.x >= 0 ? 1 : -1 })
    }
  }

  // ---------- the AngaWatch node ----------
  const node = new THREE.Group(); node.position.copy(NODE); farm.add(node)
  const galv = new THREE.MeshStandardMaterial({ color: 0xa9b0ac, roughness: 0.45, metalness: 0.7 })
  const postPivot = new THREE.Group(); node.add(postPivot)
  { const post = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.42, 12), galv); post.castShadow = true; post.position.y = 0.71; postPivot.add(post) }
  const head = new THREE.Group(); head.position.y = 1.47; node.add(head)
  const white = new THREE.MeshStandardMaterial({ color: 0xf3f4f1, roughness: 0.42 })
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.16, 0.08, 4, 0.014), white); body.castShadow = true; head.add(body)
  const cover = new THREE.Mesh(new THREE.BoxGeometry(0.222, 0.162, 0.014), [white, white, white, white, new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.4 }), white])
  cover.position.z = 0.047; cover.castShadow = true; head.add(cover)
  const ledMat = new THREE.MeshStandardMaterial({ color: 0x111111, emissive: 0x6fd46f, emissiveIntensity: 3 })
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.0065, 16, 12), ledMat); led.position.set(0.085, 0.058, 0.0075); cover.add(led)
  const ledLight = new THREE.PointLight(0x6fd46f, 0, 1.4, 2); ledLight.position.set(0.085, 0.058, 0.06); cover.add(ledLight)
  const nodeKey = new THREE.SpotLight(0xfff1dc, 0, 6, 0.5, 0.6, 1.2); nodeKey.position.set(-1.6, 2.7, 2.4); nodeKey.target.position.copy(NODE_HEAD)
  const nodeRim = new THREE.SpotLight(0xbfe6ff, 0, 6, 0.6, 0.7, 1.2); nodeRim.position.set(1.4, 2.2, -1.2); nodeRim.target.position.copy(NODE_HEAD)
  farm.add(nodeKey, nodeKey.target, nodeRim, nodeRim.target)
  const panelGrp = new THREE.Group(); panelGrp.position.set(0, 0.16, -0.01); head.add(panelGrp)
  { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.09, 8), galv); b.position.y = -0.045; panelGrp.add(b) }
  { const pb = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.012, 0.2), [galv, galv, new THREE.MeshStandardMaterial({ map: solarTex, roughness: 0.25, metalness: 0.3 }), galv, galv, galv]); pb.rotation.x = 0.35; pb.castShadow = true; panelGrp.add(pb) }
  { const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.008, 0.14, 10), new THREE.MeshStandardMaterial({ color: 0x1b1b1b, roughness: 0.5 })); ant.position.set(0.09, 0.15, -0.02); head.add(ant) }
  const sensorGrp = new THREE.Group(); sensorGrp.position.set(-0.06, -0.15, 0); head.add(sensorGrp)
  for (let i = 0; i < 4; i++) { const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.03 - i * 0.002, 0.034 - i * 0.002, 0.008, 20), white); disc.position.y = -i * 0.014; disc.castShadow = true; sensorGrp.add(disc) }
  { const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.08, 6), new THREE.MeshStandardMaterial({ color: 0x111111 })); cable.position.y = 0.045; sensorGrp.add(cable) }
  const pcbMat = new THREE.MeshStandardMaterial({ color: 0x1f6b3a, roughness: 0.5 }), chipMat = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.4 }), canMat = new THREE.MeshStandardMaterial({ color: 0xc9ccd0, roughness: 0.25, metalness: 0.9 })
  const esp = new THREE.Group(); head.add(esp)
  {
    esp.add(new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.004, 0.07), pcbMat))
    const can = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.007, 0.03), canMat); can.position.set(0.025, 0.005, 0); esp.add(can)
    for (const [x, z, w] of [[-0.03, 0.015, 0.018], [-0.02, -0.02, 0.012], [0.0, 0.022, 0.01]]) { const c = new THREE.Mesh(new THREE.BoxGeometry(w, 0.004, w), chipMat); c.position.set(x, 0.004, z); esp.add(c) }
  }
  const modem = new THREE.Group(); head.add(modem)
  {
    modem.add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.004, 0.055), new THREE.MeshStandardMaterial({ color: 0x1d4f6b, roughness: 0.5 })))
    const sim = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.005, 0.022), canMat); sim.position.set(-0.012, 0.004, 0.008); modem.add(sim)
    const chip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.004, 0.022), chipMat); chip.position.set(0.02, 0.004, -0.008); modem.add(chip)
  }
  const battery = new THREE.Group(); head.add(battery)
  {
    battery.add(new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.012, 0.045), chipMat))
    for (const z of [-0.0105, 0.0105]) { const cell = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0092, 0.065, 16), new THREE.MeshStandardMaterial({ color: 0xe887a6, roughness: 0.35 })); cell.rotation.z = Math.PI / 2; cell.position.set(0, 0.011, z); battery.add(cell) }
  }
  function setExplode(e: number) {
    // Exploded view laid out for a frontal camera: cover slides left, boards stand up and fan out right.
    const k = ease(clamp(e))
    cover.position.set(-0.27 * k, 0, 0.047 + 0.1 * k)
    panelGrp.position.set(0, 0.16 + 0.1 * k, -0.01)
    esp.position.set(0.25 * k, 0.03 + 0.04 * k, 0.1 * k); esp.rotation.x = (Math.PI / 2) * k
    modem.position.set(0.02 + 0.23 * k, -0.01 - 0.11 * k, 0.1 * k); modem.rotation.x = (Math.PI / 2) * k
    battery.position.set(-0.02 - 0.2 * k, -0.02 - 0.12 * k, 0.03 + 0.06 * k); battery.rotation.x = (Math.PI / 2) * k
    sensorGrp.position.set(-0.06 + 0.06 * k, -0.15 - 0.11 * k, 0.03 * k)
    esp.visible = modem.visible = battery.visible = k > 0.02
  }
  setExplode(0)
  // signal arc from the antenna through the roof
  const arcCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.09, 1.69, 0.58), new THREE.Vector3(0.25, 2.6, 0.4), new THREE.Vector3(0.8, 4.4, -0.3),
    new THREE.Vector3(2.6, 8.5, -3.5), new THREE.Vector3(7, 16, -10), new THREE.Vector3(16, 30, -22), new THREE.Vector3(40, 60, -60),
  ])
  const ARC_SEG = 300, ARC_RAD = 6
  const arcGeo = new THREE.TubeGeometry(arcCurve, ARC_SEG, 0.02, ARC_RAD, false)
  const arcMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(2.2), transparent: true, opacity: 0.95, fog: false, toneMapped: false })
  const arcMesh = new THREE.Mesh(arcGeo, arcMat); arcMesh.renderOrder = 5; farm.add(arcMesh)
  const arcHead = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), new THREE.MeshBasicMaterial({ color: new THREE.Color('#eaffea').multiplyScalar(3), fog: false, toneMapped: false })); farm.add(arcHead)
  function setArc(p: number) {
    arcMesh.visible = arcHead.visible = p > 0.001 && p < 1.2
    arcGeo.setDrawRange(0, Math.floor(ARC_SEG * clamp(p)) * ARC_RAD * 6)
    arcHead.position.copy(arcCurve.getPointAt(clamp(p, 0, 0.999)))
    arcHead.scale.setScalar(1 + clamp(p) * 5)
    arcMat.opacity = 0.95 * (1 - inv(1.0, 1.2, p))
  }
  // blight clock: 10 floor segments around the node
  const ringGrp = new THREE.Group(); ringGrp.position.set(NODE.x, 0.03, NODE.z); farm.add(ringGrp)
  const ringSegs: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = []
  {
    const seg = (Math.PI * 2) / 10, gap = 0.05
    for (let i = 0; i < 10; i++) {
      const g = new THREE.RingGeometry(0.72, 0.98, 24, 1, Math.PI / 2 - (i + 1) * seg + gap, seg - gap * 2)
      g.rotateX(-Math.PI / 2)
      const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, fog: false, side: THREE.DoubleSide }))
      m.renderOrder = 4; ringGrp.add(m); ringSegs.push(m)
    }
    const outline = new THREE.Mesh(new THREE.RingGeometry(1.04, 1.06, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(1.4), transparent: true, depthWrite: false, toneMapped: false, fog: false }))
    outline.renderOrder = 4; ringGrp.add(outline)
  }
  // title pulse rings around the hero tunnel, beacons over every tunnel, fireflies
  const pulses: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>[] = []
  for (let i = 0; i < 3; i++) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 128).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(1.8), transparent: true, depthWrite: false, toneMapped: false, fog: false }))
    m.position.y = 0.08; m.renderOrder = 4; farm.add(m); pulses.push(m)
  }
  const beamMat = (k: number) => new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: THREE.DoubleSide,
    uniforms: { op: { value: 0 }, c: { value: new THREE.Color('#abfcac') }, k: { value: k } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'uniform float op; uniform vec3 c; varying vec2 vUv; void main(){ float a = pow(1.0 - vUv.y, 2.2) * op; gl_FragColor = vec4(c * a * 1.6, a); }',
  })
  const beacons = TUNNELS.map(([x, z], i) => {
    const g = new THREE.Group(); g.position.set(x, 0, z)
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 46, 20, 1, true), beamMat(i)); beam.position.y = 4.7 + 23; beam.renderOrder = 6
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.32, 20, 14), new THREE.MeshBasicMaterial({ color: new THREE.Color('#d8ffd9').multiplyScalar(2.6), transparent: true, toneMapped: false, fog: false })); orb.position.y = 5.3
    const halo = new THREE.Mesh(new THREE.RingGeometry(5.8, 6.1, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(1.6), transparent: true, depthWrite: false, toneMapped: false, fog: false })); halo.position.y = 0.1; halo.scale.set(1, 1, 1.55)
    g.add(beam, orb, halo); farm.add(g)
    return { g, beam, orb, halo }
  })
  const flyGeo = new THREE.BufferGeometry(); const FLIES = 180
  const flyBase: number[] = []
  { const r = mulberry32(19); for (let i = 0; i < FLIES; i++) flyBase.push((r() - 0.5) * 80, 0.4 + r() * 4, (r() - 0.5) * 70 - 8, r() * 6.28, 0.3 + r() * 0.6) }
  flyGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(FLIES * 3), 3))
  const flyMat = new THREE.PointsMaterial({ map: softTex, color: new THREE.Color('#e4ffb8').multiplyScalar(2), size: 0.28, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })
  farm.add(new THREE.Points(flyGeo, flyMat))

  // ================= MACRO (leaf) =================
  const macro = new THREE.Group(); macro.position.copy(MACRO); scene.add(macro)
  const LW = 2048, LH = 1280
  const leafCanvas = document.createElement('canvas'); leafCanvas.width = LW; leafCanvas.height = LH
  const leafCtx = leafCanvas.getContext('2d')!
  const leafMapTex = new THREE.CanvasTexture(leafCanvas); leafMapTex.colorSpace = THREE.SRGBColorSpace; leafMapTex.anisotropy = 8
  function leafPath(ctx: CanvasRenderingContext2D) {
    const cx = LW * 0.5, cy = LH * 0.5, L = LW * 0.47, Wd = LH * 0.42
    ctx.beginPath()
    for (let i = 0; i <= 400; i++) {
      const a = (i / 400) * Math.PI * 2, u = Math.cos(a), v = Math.sin(a)
      const half = Wd * Math.sqrt(Math.max(0, 1 - u * u)) * (1 - 0.32 * u) * Math.pow((1 - u) / 2 + 0.02, 0.06)
      const serr = 1 + 0.028 * Math.abs(((i * 0.13) % 1) - 0.5) * 2
      const x = cx + L * u, y = cy + v * half * serr
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y)
    }
    ctx.closePath()
  }
  const veinCanvas = document.createElement('canvas'); veinCanvas.width = LW; veinCanvas.height = LH
  {
    const c = veinCanvas.getContext('2d')!
    c.fillStyle = '#000'; c.fillRect(0, 0, LW, LH)
    const cx = LW * 0.5, cy = LH * 0.5, L = LW * 0.47
    c.strokeStyle = '#fff'; c.lineCap = 'round'
    c.lineWidth = 16; c.beginPath(); c.moveTo(cx - L, cy); c.quadraticCurveTo(cx, cy - 20, cx + L, cy - 4); c.stroke()
    for (let k = 1; k <= 9; k++) {
      const u = -0.85 + k * 0.17, x0 = cx + L * u, y0 = cy - 10 * (1 - u * u)
      for (const s of [-1, 1]) { c.lineWidth = 7 - k * 0.4; c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo(x0 + 120, y0 + s * 150, x0 + 260, y0 + s * (330 - k * 12)); c.stroke() }
    }
    const r = mulberry32(55); c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,0.12)'
    for (let i = 0; i < 2400; i++) { const x = r() * LW, y = r() * LH; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 18, y + (r() - 0.5) * 18); c.stroke() }
  }
  const veinTex = new THREE.CanvasTexture(veinCanvas)
  const lesionSeeds = [{ u: 0.12, v: -0.18, R: 300, start: 0.0 }, { u: -0.18, v: 0.22, R: 240, start: 0.15 }, { u: 0.34, v: 0.16, R: 200, start: 0.3 }]
  let lastLesion = -1
  function drawLeaf(p: number) {
    const key = Math.round(p * 150); if (key === lastLesion) return; lastLesion = key
    const c = leafCtx, cx = LW * 0.5, cy = LH * 0.5
    c.clearRect(0, 0, LW, LH); c.save(); leafPath(c); c.clip()
    const g = c.createLinearGradient(0, 0, LW, LH); g.addColorStop(0, '#4f8f35'); g.addColorStop(0.5, '#6aa843'); g.addColorStop(1, '#58933a')
    c.fillStyle = g; c.fillRect(0, 0, LW, LH)
    c.globalAlpha = 0.26; c.drawImage(veinCanvas, 0, 0); c.globalAlpha = 1
    c.globalCompositeOperation = 'multiply'; c.fillStyle = 'rgba(160,200,120,0.6)'; c.fillRect(0, 0, LW, LH); c.globalCompositeOperation = 'source-over'
    lesionSeeds.forEach((S, si) => {
      const k = clamp((p - S.start) / (1 - S.start)); if (k <= 0) return
      const r0 = S.R * Math.pow(k, 0.8), x = cx + S.u * LW * 0.47, y = cy + S.v * LH * 0.42
      const rr = mulberry32(90 + si), harm = [rr(), rr(), rr()]
      const blob = (rad: number) => {
        c.beginPath()
        for (let i = 0; i <= 90; i++) {
          const a = (i / 90) * Math.PI * 2, w = 1 + 0.16 * Math.sin(a * 3 + harm[0] * 6) + 0.1 * Math.sin(a * 5 + harm[1] * 6) + 0.07 * Math.sin(a * 9 + harm[2] * 6)
          const px = x + Math.cos(a) * rad * w, py = y + Math.sin(a) * rad * w * 0.8
          if (i) c.lineTo(px, py); else c.moveTo(px, py)
        }
        c.closePath()
      }
      const halo = c.createRadialGradient(x, y, r0 * 0.6, x, y, r0 * 1.5); halo.addColorStop(0, 'rgba(201,176,74,0.75)'); halo.addColorStop(1, 'rgba(201,176,74,0)')
      c.fillStyle = halo; blob(r0 * 1.5); c.fill()
      c.fillStyle = 'rgba(74,74,34,0.92)'; blob(r0); c.fill()
      c.fillStyle = 'rgba(46,28,16,0.95)'; blob(r0 * 0.72); c.fill()
      c.fillStyle = 'rgba(30,18,10,0.9)'; blob(r0 * 0.4); c.fill()
      if (k > 0.25) {
        const sp = mulberry32(140 + si); c.fillStyle = `rgba(235,240,230,${0.35 * smooth(inv(0.25, 0.7, k))})`
        for (let i = 0; i < 260; i++) { const a = sp() * Math.PI * 2, d = r0 * (0.9 + sp() * 0.28); c.beginPath(); c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d * 0.8, 2 + sp() * 4, 0, Math.PI * 2); c.fill() }
      }
    })
    c.restore(); leafMapTex.needsUpdate = true
  }
  drawLeaf(0)
  const leafPlane = new THREE.PlaneGeometry(2.0, 1.25, 140, 90); leafPlane.rotateX(-Math.PI / 2)
  const leafHeight = (x: number, z: number) => { const u = x / 1.0, v = z / 0.625; return 0.1 * v * v - 0.1 * u * u - 0.03 * Math.exp(-(v * v) / 0.004) + 0.006 * Math.sin(u * 11 + v * 4) }
  { const pa = leafPlane.attributes.position; for (let i = 0; i < pa.count; i++) pa.setY(i, leafHeight(pa.getX(i), pa.getZ(i))); leafPlane.computeVertexNormals() }
  const bigLeaf = new THREE.Mesh(leafPlane, new THREE.MeshStandardMaterial({ map: leafMapTex, bumpMap: veinTex, bumpScale: 2.5, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.5 }))
  bigLeaf.receiveShadow = true; macro.add(bigLeaf)
  {
    const r = mulberry32(66)
    const dewMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.02, transmission: 1, thickness: 0.03, ior: 1.33, metalness: 0, clearcoat: 1 })
    for (let i = 0; i < 34; i++) {
      const x = (r() - 0.45) * 1.2, z = (r() - 0.5) * 0.6, rad = 0.008 + r() * 0.02
      const d = new THREE.Mesh(new THREE.SphereGeometry(rad, 20, 14), dewMat); d.scale.y = 0.65; d.position.set(x, leafHeight(x, z) + rad * 0.5, z); macro.add(d)
    }
  }
  {
    const back = new THREE.Mesh(new THREE.PlaneGeometry(14, 9), new THREE.MeshBasicMaterial({ fog: false, map: canvasTex(512, 320, (c, w, h) => {
      const g = c.createRadialGradient(w * 0.55, h * 0.45, 10, w * 0.5, h * 0.5, w * 0.7); g.addColorStop(0, '#1f3a26'); g.addColorStop(1, '#08130d'); c.fillStyle = g; c.fillRect(0, 0, w, h)
      const r = mulberry32(8)
      for (let i = 0; i < 26; i++) { const x = r() * w, y = r() * h, rad = 14 + r() * 40; const gg = c.createRadialGradient(x, y, 0, x, y, rad); gg.addColorStop(0, `rgba(80,130,70,${0.12 + r() * 0.15})`); gg.addColorStop(1, 'rgba(80,130,70,0)'); c.fillStyle = gg; c.fillRect(x - rad, y - rad, rad * 2, rad * 2) }
    }) }))
    back.position.set(0.6, -1.6, -2.6); back.lookAt(new THREE.Vector3(0.3, 0.5, 1.0).add(MACRO)); macro.add(back)
  }
  const macroKey = new THREE.DirectionalLight(0xbfd8ff, 0); macroKey.position.set(-2, 3, 1.5); macroKey.castShadow = true; macroKey.shadow.mapSize.set(1024, 1024)
  const macroRim = new THREE.DirectionalLight(0xffd9a0, 0); macroRim.position.set(2, 0.6, -2)
  macro.add(macroKey, macroKey.target, macroRim, macroRim.target)

  // ================= DATA SPACE =================
  const data = new THREE.Group(); data.position.copy(DATA); scene.add(data)
  const dataHemi = new THREE.HemisphereLight(0x5fa89a, 0x050d0c, 0)
  const dataKey = new THREE.DirectionalLight(0xdff6ee, 0); dataKey.position.set(-40, 90, 60)
  data.add(dataKey, dataKey.target); scene.add(dataHemi)
  {
    const g = new THREE.CircleGeometry(520, 96); g.rotateX(-Math.PI / 2)
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, fog: false,
      uniforms: { op: { value: 1 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
      fragmentShader: `uniform float op; varying vec2 vP;
        void main(){
          vec2 q = vP / 6.0; vec2 g = abs(fract(q - 0.5) - 0.5) / fwidth(q);
          float line = 1.0 - min(min(g.x, g.y), 1.0);
          vec2 q2 = vP / 30.0; vec2 g2 = abs(fract(q2 - 0.5) - 0.5) / fwidth(q2);
          float line2 = 1.0 - min(min(g2.x, g2.y), 1.0);
          float d = length(vP); float fade = 1.0 - smoothstep(40.0, 470.0, d);
          vec3 base = vec3(0.012, 0.045, 0.042);
          vec3 c = base + vec3(0.32, 0.85, 0.62) * (line * 0.10 + line2 * 0.22) * fade;
          gl_FragColor = vec4(c, op * 0.9);
        }`,
    })
    const fl = new THREE.Mesh(g, m); fl.renderOrder = -1; data.add(fl)
  }
  const dustGeo = new THREE.BufferGeometry(); const DUST = 1400; const dustBase: number[] = []
  { const r = mulberry32(23); for (let i = 0; i < DUST; i++) dustBase.push((r() - 0.5) * 640, r() * 90, (r() - 0.5) * 640 - 120, r() * 6.28) }
  dustGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(DUST * 3), 3))
  const dustMat = new THREE.PointsMaterial({ map: softTex, color: new THREE.Color('#9fe9c9'), size: 0.7, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })
  const dust = new THREE.Points(dustGeo, dustMat); data.add(dust)

  // Kenya map
  const mapGrp = new THREE.Group(); data.add(mapGrp)
  const toLocal = (lon: number, lat: number, y = 0) => geo(lon, lat, y).sub(DATA)
  {
    const sh = new THREE.Shape(); KENYA.forEach(([lo, la], i) => { const x = (lo - 37.9) * MAP_S, y = (la - 0.4) * MAP_S; if (i) sh.lineTo(x, y); else sh.moveTo(x, y) })
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1.4, bevelEnabled: true, bevelSize: 0.25, bevelThickness: 0.25, bevelSegments: 2 }); g.rotateX(-Math.PI / 2)
    const land = new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ color: 0x14473d, roughness: 0.75, metalness: 0.1, emissive: 0x061f1a, emissiveIntensity: 1, transparent: true }), new THREE.MeshStandardMaterial({ color: 0x0a2a24, roughness: 0.9, transparent: true })])
    mapGrp.add(land)
    const pts = KENYA.map(([lo, la]) => toLocal(lo, la, 1.72)); pts.push(pts[0].clone())
    const path = new THREE.CurvePath<THREE.Vector3>(); for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]))
    const edge = new THREE.Mesh(new THREE.TubeGeometry(path, 600, 0.16, 6, false), new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(1.7), transparent: true, toneMapped: false, fog: false }))
    mapGrp.add(edge)
    const lake = new THREE.Shape(); LAKE.forEach(([lo, la], i) => { const x = (lo - 37.9) * MAP_S, y = (la - 0.4) * MAP_S; if (i) lake.lineTo(x, y); else lake.moveTo(x, y) })
    const lg = new THREE.ShapeGeometry(lake); lg.rotateX(-Math.PI / 2)
    const lm = new THREE.Mesh(lg, new THREE.MeshBasicMaterial({ color: 0x14506a, transparent: true, opacity: 0.85, fog: false })); lm.position.y = 0.3; mapGrp.add(lm)
  }
  type Dot = { p: THREE.Vector3; h: number; delay: number }
  const dotsList: Dot[] = []
  {
    const r = mulberry32(88), nai = toLocal(36.82, -1.29)
    const gauss = () => { let s = 0; for (let i = 0; i < 4; i++) s += r(); return (s - 2) / 1.15 }
    for (const hub of HUBS) for (let i = 0; i < hub.w * 3; i++) {
      const p = toLocal(hub.lon + gauss() * 0.22, hub.lat + gauss() * 0.18, 1.7)
      dotsList.push({ p, h: 1.2 + r() * r() * 7 + hub.w * 0.25, delay: p.distanceTo(nai) / 70 })
    }
  }
  const dotMesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.13, 0.13, 1, 8).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(1.1), toneMapped: false, transparent: true, fog: false }), dotsList.length)
  mapGrp.add(dotMesh)
  const dotGlow = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.6, 1.6).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: softTex, color: new THREE.Color('#abfcac').multiplyScalar(0.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }), dotsList.length)
  mapGrp.add(dotGlow)
  let lastDots = -1
  function setDots(k: number) {
    const key = Math.round(k * 300); if (key === lastDots) return; lastDots = key
    dotsList.forEach((d, i) => {
      const g = ease(clamp((k * 1.6 - d.delay) / 0.35))
      m4.compose(d.p, q.identity(), s3.set(g > 0 ? 1 : 0.0001, Math.max(0.0001, d.h * g), g > 0 ? 1 : 0.0001)); dotMesh.setMatrixAt(i, m4)
      m4.compose(v3.copy(d.p).setY(1.75), q.identity(), s3.setScalar(Math.max(0.0001, g))); dotGlow.setMatrixAt(i, m4)
    })
    dotMesh.instanceMatrix.needsUpdate = true; dotGlow.instanceMatrix.needsUpdate = true
  }
  setDots(0)
  const anchors: Record<string, THREE.Object3D> = {}
  const anchorAt = (key: string, parent: THREE.Object3D, p: THREE.Vector3) => { const o = new THREE.Object3D(); o.position.copy(p); parent.add(o); anchors[key] = o }
  anchorAt('nairobi', mapGrp, toLocal(36.82, -1.29, 2))
  anchorAt('mombasa', mapGrp, toLocal(39.66, -4.04, 2))
  anchorAt('victoria', mapGrp, toLocal(32.9, -1.3, 0.5))
  anchorAt('mtkenya', mapGrp, toLocal(37.3, 0.4, 2))
  anchors.solar = panelGrp; anchors.sensor = sensorGrp; anchors.esp = esp; anchors.modem = modem

  // team: three cut-out portraits on glowing plinths
  const teamGrp = new THREE.Group(); teamGrp.position.copy(TEAM).sub(DATA); data.add(teamGrp)
  const TEAMX = [-2.9, 0, 2.9]
  const team = ['img/neema.webp', 'img/ryan.webp', 'img/gitahi.webp'].map((src, i) => {
    const tex = loadTex(src)
    const g = new THREE.Group(); g.position.x = TEAMX[i]; teamGrp.add(g)
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.02, depthWrite: true, fog: false })
    const p = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), mat); p.position.y = 1.3
    const refl = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0.12, depthWrite: false, fog: false })); refl.scale.y = -1; refl.position.y = -1.3
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: new THREE.Color('#2f9f86'), transparent: true, opacity: 0.5, depthWrite: false, fog: false })); glow.scale.set(4.2, 4.2, 1); glow.position.set(0, 1.5, -0.4)
    const disc = new THREE.Mesh(new THREE.RingGeometry(0.95, 1.02, 96).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(2), transparent: true, depthWrite: false, toneMapped: false, fog: false })); disc.position.y = 0.02; disc.scale.z = 0.5
    g.add(glow, refl, p, disc)
    anchorAt('team' + i, g, new THREE.Vector3(0, -0.2, 0.3))
    return { g, mat, refl, glow, disc }
  })
  // use of funds: an extruded donut
  const askGrp = new THREE.Group(); askGrp.position.copy(ASK).sub(DATA); data.add(askGrp)
  const donutGrp = new THREE.Group(); donutGrp.position.set(3.6, 5.8, 0); askGrp.add(donutGrp)
  const sectors: { mesh: THREE.Mesh; mat: THREE.MeshStandardMaterial; mid: number }[] = []
  {
    let a = Math.PI / 2; const R = 5.0, r = 3.25, gap = 0.035
    for (const f of FUNDS) {
      const sweep = (f.pct / 100) * Math.PI * 2, a0 = a - sweep + gap / 2, a1 = a - gap / 2
      const sh = new THREE.Shape(); sh.moveTo(Math.cos(a0) * R, Math.sin(a0) * R); sh.absarc(0, 0, R, a0, a1, false); sh.lineTo(Math.cos(a1) * r, Math.sin(a1) * r); sh.absarc(0, 0, r, a1, a0, true)
      const g = new THREE.ExtrudeGeometry(sh, { depth: 0.8, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 64 }); g.translate(0, 0, -0.4)
      const mat = new THREE.MeshStandardMaterial({ color: f.color, emissive: f.color, emissiveIntensity: 0.28, roughness: 0.35, metalness: 0.15, transparent: true })
      const mesh = new THREE.Mesh(g, mat); donutGrp.add(mesh)
      const mid = (a0 + a1) / 2
      sectors.push({ mesh, mat, mid })
      anchorAt('fund' + sectors.length, mesh, new THREE.Vector3(Math.cos(mid) * (R + 0.9), Math.sin(mid) * (R + 0.9), 0.4))
      a -= sweep
    }
    const halo = new THREE.Mesh(new THREE.TorusGeometry(5.55, 0.025, 8, 160), new THREE.MeshBasicMaterial({ color: new THREE.Color('#abfcac').multiplyScalar(1.6), transparent: true, toneMapped: false, fog: false }))
    donutGrp.add(halo)
    sectors.push({ mesh: halo, mat: halo.material as unknown as THREE.MeshStandardMaterial, mid: 0 })
  }
  anchorAt('donut', donutGrp, new THREE.Vector3(0, 0, 0.5))
  const askLight = new THREE.PointLight(0xdff6ee, 0, 40, 1.4); askLight.position.set(-2, 9, 9); askGrp.add(askLight)

  // ---------- per-frame application ----------
  const ELEV: [number, number][] = [[0, -40], [5.0, -14], [5.7, -6], [6.0, -2], [6.4, 1.5], [7.0, 7], [8.0, 18], [12, 64], [16, 32], [17.5, 13], [18.0, 7], [18.4, 3], [18.75, 0.2], [19.2, -5], [20, -16], [24, -40]]
  let expo = 1
  function lightsFor(hour: number) {
    const h = ((hour % 24) + 24) % 24
    const elev = table(ELEV, h), morning = h < 12
    const az = morning ? lerp(0.15, 1.2, h / 12) : lerp(1.9, Math.PI - 0.15, (h - 12) / 6.8)
    const er = (elev * Math.PI) / 180
    const dir = new THREE.Vector3(Math.cos(er) * Math.cos(az), Math.sin(er), -Math.cos(er) * Math.sin(az) * 0.35).normalize()
    const night = smooth(inv(2, -12, elev)), golden = smooth(inv(22, 4, elev)) * (1 - night)
    sun.position.copy(dir).multiplyScalar(60); sun.target.position.set(0, 0, 0)
    sun.intensity = clamp(elev / 6 + 0.25) * lerp(3.0, 2.4, golden)
    sun.color.copy(mixCol(col('#fff3e2'), col('#ff9c52'), golden))
    hemi.color.copy(mixCol(mixCol(col('#cfe3f0'), col('#d9b79a'), golden), col('#36586a'), night))
    hemi.groundColor.copy(mixCol(col('#3a2f22'), col('#10140f'), night))
    hemi.intensity = lerp(lerp(0.75, 0.6, golden), 0.8, night)
    moon.intensity = 0.6 * night
    starMat.opacity = night * 0.9
    skyMat.uniforms.sunDir.value.copy(dir); skyMat.uniforms.sunAmt.value = clamp((elev + 4) / 6)
    skyMat.uniforms.sunCol.value.copy(mixCol(col('#fff1d6'), col('#ff9a4a'), golden)); skyMat.uniforms.moonAmt.value = night
    const top = tableCol([[-20, '#081619'], [-6, '#10282e'], [0, '#22404b'], [8, '#2f5468'], [25, '#4f86ad'], [60, '#4a86b6']], elev)
    const hor = tableCol([[-20, '#132a2a'], [-6, '#3a3a3c'], [0, '#c77a4a'], [5, '#f2a65a'], [14, '#efc79a'], [30, '#cfe0e6'], [60, '#d6e6ec']], elev)
    skyMat.uniforms.top.value.copy(top); skyMat.uniforms.horizon.value.copy(hor)
    skyMat.uniforms.bottom.value.copy(mixCol(col('#2f3826'), col('#0c120d'), night))
    fog.color.copy(hor.clone().lerp(top, 0.35)); fog.density = lerp(0.0055, 0.009, night)
    plasticMat.emissiveIntensity = 0.08 * night
    expo = lerp(lerp(1.0, 1.1, golden), 1.6, night)
    return { night, golden }
  }
  const tmp = new THREE.Vector3()
  const vpos = new THREE.Vector3(), vlook = new THREE.Vector3()
  let aspect = 16 / 9

  function frame(time: number) {
    const s = state
    const inFarm = s.scene === 'farm', inMacro = s.scene === 'macro', inData = s.scene === 'data'
    farm.visible = inFarm; macro.visible = inMacro; data.visible = inData
    sky.visible = stars.visible = inFarm

    // camera (keeps the 16:9 horizontal framing on narrower screens)
    vpos.set(cam.px, cam.py, cam.pz); vlook.set(cam.lx, cam.ly, cam.lz)
    const f = (cam.fov * Math.PI) / 180
    camera.fov = aspect >= 16 / 9 ? cam.fov : (2 * Math.atan(Math.tan(f / 2) * (16 / 9) / aspect) * 180) / Math.PI
    camera.position.copy(vpos); camera.lookAt(vlook); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true)
    sky.position.copy(camera.position); stars.position.copy(camera.position)

    let bloomK = 0.5
    hemi.intensity = 0; sun.intensity = 0; moon.intensity = 0; dataHemi.intensity = 0; dataKey.intensity = 0; askLight.intensity = 0
    macroKey.intensity = 0; macroRim.intensity = 0
    if (inFarm) {
      const L = lightsFor(s.hour)
      sun.castShadow = quality.shadows
      // blight + crop
      setBlight(s.blight); setFruit(s.blight); setVents(s.vents)
      // soil moisture tints the beds (dry soil reads pale)
      const wet = inv(14, 40, s.soil)
      bedMat.color.setRGB(lerp(1.75, 0.8, wet), lerp(1.55, 0.78, wet), lerp(1.3, 0.76, wet))
      // node
      const rise = s.nodeRise
      node.visible = rise > 0.001
      postPivot.scale.set(1, Math.max(0.001, smooth(inv(0, 0.75, rise))), 1)
      head.position.y = 1.47 + (1 - ease(inv(0.7, 1.0, rise))) * 0.6
      head.visible = rise > 0.7
      setExplode(s.explode)
      const c = s.cells
      const lc = col(c >= 10 ? '#e2603b' : c >= 6 ? '#e8a33d' : '#6fd46f')
      ledMat.emissive.copy(lc); ledLight.color.copy(lc)
      const blink = c >= 10 ? 0.6 + 0.4 * Math.cos(time * 9) : 1
      ledMat.emissiveIntensity = 3.4 * blink; ledLight.intensity = (0.08 + L.night * 0.22) * blink
      nodeKey.intensity = 9 * rise * (s.ring > 0.5 ? 0.6 : 1); nodeRim.intensity = 6 * rise
      setArc(s.arc)
      // blight clock ring
      ringGrp.visible = s.ring > 0.001
      ringGrp.scale.setScalar(lerp(0.6, 1, ease(s.ring)))
      ringSegs.forEach((m, i) => {
        const on = clamp(c - i)
        const hue = i >= 9 ? '#e2603b' : i >= 5 ? '#e8a33d' : '#abfcac'
        m.material.color.copy(col('#abfcac').multiplyScalar(0.45).lerp(col(hue).multiplyScalar(1.3), on))
        m.material.opacity = s.ring * lerp(0.16, 1, on)
      });
      (ringGrp.children[10] as THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>).material.opacity = s.ring * 0.6
      // damp air
      const dens = smooth(inv(82, 96, s.rh)) * s.fogAmt, out = s.fogOut
      const fogCol = mixCol(col('#e9eee9'), col('#62797e'), L.night).lerp(col('#ffe1b8'), L.golden * 0.6)
      for (const fs of fogSprites) {
        const drift = Math.sin(time * fs.sp + fs.ph)
        fs.s.position.set(fs.base.x + drift * 0.25 + fs.side * out * (5.5 + Math.abs(fs.base.x)), fs.base.y + Math.cos(time * fs.sp * 0.7 + fs.ph) * 0.12 + out * 0.6, fs.base.z + drift * 0.35)
        fs.s.material.opacity = 0.17 * dens * Math.pow(1 - out, 0.8)
        fs.s.material.color.copy(fogCol)
      }
      // irrigation droplets
      dripMatP.opacity = s.drip * 0.9
      if (s.drip > 0.01) {
        const pa = dripPts.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < DRIPS; i++) {
          const z = -6.4 + (Math.floor(i / 4) / (DRIPS / 4)) * 12.8, ph = (time * 1.3 + i * 0.37) % 1
          pa.setXYZ(i, BEDS[i % 4] + 0.12 + Math.sin(i * 7.1) * 0.02, 0.19 - ph * 0.02, z)
        }
        pa.needsUpdate = true
      }
      // smart-greenhouse equipment: fans spin, misters spray
      equip.visible = s.auto > 0.001
      if (equip.visible) {
        const k = Math.max(0.001, ease(clamp(s.auto)))
        fanUnits.forEach((f) => f.scale.setScalar(k * 1.25)); pipes.forEach((p) => (p.scale.y = k))
        fanAng += Math.min(0.1, Math.max(0, time - lastFanT)) * s.fans * 15
        fanRotors.forEach((r) => (r.rotation.z = fanAng))
        fanBlurMat.opacity = s.fans * 0.3; fanGlowMat.opacity = s.fans
        mistMat.opacity = s.mist * 0.7
        if (s.mist > 0.01) {
          const pa = mistGeo.attributes.position as THREE.BufferAttribute, ca = mistGeo.attributes.color as THREE.BufferAttribute
          for (let i = 0; i < MISTN; i++) {
            const n = NOZ[Math.floor(i / MIST_PER)], j = i % MIST_PER
            const ph = (((time * 0.55 + j / MIST_PER + n[1] * 0.13) % 1) + 1) % 1
            const a = j * 2.399 + n[1] * 1.7, r = 0.04 + ph * 0.7
            pa.setXYZ(i, n[0] + Math.cos(a) * r, 3.4 - ph * 1.3 - ph * ph * 0.3, n[1] + Math.sin(a) * r)
            const b = Math.sin(Math.PI * Math.min(1, ph * 1.1))
            ca.setXYZ(i, b * 0.88, b * 0.94, b)
          }
          pa.needsUpdate = true; ca.needsUpdate = true
        }
      }
      lastFanT = time
      // pulse rings, beacons, fireflies
      pulses.forEach((m, i) => {
        const k = (time / 5 + i / 3) % 1
        const r = 5 + 44 * ease(k)
        m.scale.set(r, 1, r * 1.35); m.material.opacity = s.pulse * Math.pow(1 - k, 1.6) * 0.75
        m.visible = s.pulse > 0.001
      })
      beacons.forEach((b, i) => {
        const k = ease(clamp(s.beacons - i)); b.g.visible = k > 0.001
        ;(b.beam.material as THREE.ShaderMaterial).uniforms.op.value = k * (0.55 + 0.1 * Math.sin(time * 2 + i))
        ;(b.orb.material as THREE.MeshBasicMaterial).opacity = k
        b.orb.scale.setScalar(0.6 + 0.4 * k + 0.08 * Math.sin(time * 3 + i))
        ;(b.halo.material as THREE.MeshBasicMaterial).opacity = k * 0.7
      })
      flyMat.opacity = s.flies * L.night * 0.95
      if (flyMat.opacity > 0.01) {
        const pa = flyGeo.attributes.position as THREE.BufferAttribute
        for (let i = 0; i < FLIES; i++) {
          const b = i * 5, ph = flyBase[b + 3], sp = flyBase[b + 4]
          pa.setXYZ(i, flyBase[b] + Math.sin(time * sp + ph) * 1.5, flyBase[b + 1] + Math.sin(time * sp * 1.7 + ph * 2) * 0.5, flyBase[b + 2] + Math.cos(time * sp * 0.8 + ph) * 1.5)
        }
        pa.needsUpdate = true
      }
      bloomK = lerp(0.4, 0.75, L.night)
    }
    if (inMacro) {
      drawLeaf(s.leaf)
      macroKey.intensity = 3.2; macroRim.intensity = 1.6
      hemi.intensity = 0.35; hemi.color.set(0x6f8fa6); hemi.groundColor.set(0x1a1a12)
      fog.density = 0; expo = 1.05; bloomK = 0.3
    }
    if (inData) {
      dataHemi.intensity = 1.1; dataKey.intensity = 1.5; askLight.intensity = 30 * s.donut
      fog.color.set(0x041613); fog.density = 0.0042; expo = 1.15; bloomK = 0.6
      renderer.setClearColor(0x041613, 1)
      // map
      mapGrp.visible = s.map > 0.001
      mapGrp.position.y = (1 - ease(s.map)) * -6
      mapGrp.traverse((o) => { const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined; if (m) (Array.isArray(m) ? m : [m]).forEach((mm) => { mm.transparent = true; mm.opacity = s.map }) })
      setDots(s.dots)
      // dust drift
      const pa = dustGeo.attributes.position as THREE.BufferAttribute
      for (let i = 0; i < DUST; i++) { const b = i * 4; pa.setXYZ(i, dustBase[b] + Math.sin(time * 0.1 + dustBase[b + 3]) * 3, dustBase[b + 1] + Math.sin(time * 0.17 + dustBase[b + 3] * 2) * 1.5, dustBase[b + 2] + Math.cos(time * 0.08 + dustBase[b + 3]) * 3) }
      pa.needsUpdate = true
      // team
      team.forEach((t, i) => {
        const k = ease(clamp(s.team * 2.2 - i * 0.45))
        t.g.visible = k > 0.001
        t.g.position.y = (1 - k) * -2.8
        t.mat.opacity = k; (t.refl.material as THREE.MeshBasicMaterial).opacity = 0.12 * k; t.glow.material.opacity = 0.5 * k * (0.85 + 0.15 * Math.sin(time * 1.5 + i))
        ;(t.disc.material as THREE.MeshBasicMaterial).opacity = k
      })
      // donut
      donutGrp.visible = s.donut > 0.001
      donutGrp.rotation.set(-0.12 + Math.sin(time * 0.25) * 0.05, -0.28 + Math.sin(time * 0.31) * 0.08, 0)
      sectors.forEach((sec, i) => {
        const k = ease(clamp((s.donut - i * 0.07) / 0.5))
        sec.mesh.scale.setScalar(lerp(0.5, 1, k)); sec.mesh.position.z = (1 - k) * -4
        sec.mesh.rotation.z = (1 - k) * 0.9
        sec.mat.opacity = k
      })
    } else renderer.setClearColor(0x000000, 1)

    // post
    renderer.toneMappingExposure = expo
    bloom.strength = bloomK * s.bloom * (quality.bloom ? 1 : 0)
    bloom.enabled = quality.bloom
    grade.uniforms.time.value = time
    grade.uniforms.rewind.value = s.rewind
    grade.uniforms.fade.value = s.fade
    composer.render()
  }

  const quality = { shadows: true, bloom: true, dpr: 1 }
  // render scale < 1 draws fewer pixels and lets CSS upscale the canvas (dynamic resolution)
  let renderScale = 1
  function resize() {
    const { w, h } = size(), pr = quality.dpr * renderScale
    aspect = w / h
    renderer.setPixelRatio(pr)
    renderer.setSize(w, h, false)
    composer.setPixelRatio(pr)
    composer.setSize(w, h)
    camera.aspect = aspect
    grade.uniforms.res.value.set(w * pr, h * pr)
  }
  function setQuality(hi: boolean) {
    quality.shadows = hi; quality.bloom = hi; quality.dpr = hi ? Math.min(window.devicePixelRatio || 1, 1.25) : 1
    renderer.shadowMap.enabled = hi
    resize()
  }
  function setScale(s: number) { renderScale = s; resize() }
  function project(o: THREE.Object3D, out: { x: number; y: number; z: number }) {
    o.getWorldPosition(tmp); tmp.project(camera)
    const { w, h } = size()
    out.x = (tmp.x * 0.5 + 0.5) * w; out.y = (-tmp.y * 0.5 + 0.5) * h; out.z = tmp.z
    return out
  }
  // warm every shader once so the first visit to each set doesn't stutter
  function compile() {
    farm.visible = macro.visible = data.visible = true
    mapGrp.visible = donutGrp.visible = ringGrp.visible = node.visible = arcMesh.visible = true
    renderer.compile(scene, camera)
  }
  resize()
  return { state, cam, frame, resize, setQuality, setScale, project, anchors, compile, renderer, quality, debug: { composer, rt, bloom, scene, camera } }
}
export type World = ReturnType<typeof createWorld>
