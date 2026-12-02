// angawatch.rytrix.co.ke: the scroll film for anyone who scans the QR. One fixed 3D greenhouse (the same world
// as the pitch stage) sits behind the page; scrolling moves the camera and the night forward, chapter by chapter.
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/500.css'
import '@fontsource/poppins/600.css'
import '@fontsource/poppins/700.css'
import '@fontsource/poppins/800.css'
import './site.css'
import gsap from 'gsap'
import * as THREE from 'three'
import { createWorld, defaultState, type World, type WorldState } from '../stage/world'
import { CHAPTERS, type Chapter, type Shot, type V3 } from './story'
import { createDemo } from './demo'

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T
const $$ = <T extends HTMLElement = HTMLElement>(s: string) => Array.from(document.querySelectorAll<T>(s))
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
const smooth = (k: number) => k * k * (3 - 2 * k)
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
const asset = (p: string) => (p.startsWith('data:') || p.startsWith('/') ? p : '/stage/' + p)

const canvas = $<HTMLCanvasElement>('#world')
const size = () => ({ w: canvas.clientWidth || window.innerWidth, h: canvas.clientHeight || window.innerHeight })
const phone = () => size().w < size().h

// ---------- resolve the story: every key gets a full world state and a shot ----------
type Full = Omit<WorldState, 'scene'>
interface RKey { t: number; shot: Shot; full: Full }
interface RChapter { ch: Chapter; keys: RKey[] }
const NUM = Object.keys(defaultState()).filter((k) => k !== 'scene') as (keyof Full)[]
const story: RChapter[] = (() => {
  const base = defaultState() as WorldState
  let cur: Full = { ...base }
  let shot: Shot = CHAPTERS[0].keys[0].shot!
  return CHAPTERS.map((ch) => ({
    ch,
    keys: ch.keys.map((k) => {
      cur = { ...cur, ...(k.world as Partial<Full>) }
      if (k.shot) shot = k.shot
      return { t: k.t, shot, full: { ...cur } }
    }),
  }))
})()
const demoIdx = CHAPTERS.findIndex((c) => c.live)

function lerpShot(a: Shot, b: Shot, k: number): Shot {
  return { pos: a.pos.map((v, i) => lerp(v, b.pos[i], k)) as V3, look: a.look.map((v, i) => lerp(v, b.look[i], k)) as V3, fov: lerp(a.fov, b.fov, k) }
}
function lerpFull(a: Full, b: Full, k: number): Full {
  const o = {} as Full
  for (const n of NUM) o[n] = lerp(a[n], b[n], k)
  return o
}
function sample(rc: RChapter, t: number): { shot: Shot; full: Full } {
  const ks = rc.keys
  if (t <= ks[0].t) return ks[0]
  for (let i = 1; i < ks.length; i++) {
    if (t <= ks[i].t) {
      const a = ks[i - 1], b = ks[i], k = smooth((t - a.t) / Math.max(1e-6, b.t - a.t))
      return { shot: lerpShot(a.shot, b.shot, k), full: lerpFull(a.full, b.full, k) }
    }
  }
  return ks[ks.length - 1]
}
// Catmull-Rom through the via points, so fly-ins swing round the tunnel instead of through its roof
function path(pts: V3[], u: number): V3 {
  if (pts.length === 2) return pts[0].map((v, i) => lerp(v, pts[1][i], u)) as V3
  const n = pts.length - 1, x = clamp(u) * n, i = Math.min(n - 1, Math.floor(x)), f = x - i
  const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(n, i + 2)]
  return p1.map((_, j) => {
    const a = p0[j], b = p1[j], c = p2[j], d = p3[j]
    return 0.5 * (2 * b + (-a + c) * f + (2 * a - 5 * b + 4 * c - d) * f * f + (-a + 3 * b - 3 * c + d) * f * f * f)
  }) as V3
}

// ---------- layout: where each chapter sits on the page ----------
const secs = CHAPTERS.map((c) => document.getElementById('c-' + c.id)!)
let tops: number[] = [], heights: number[] = [], V = window.innerHeight
function measure() {
  const stick = $('.stick')
  V = stick ? stick.offsetHeight : window.innerHeight
  tops = secs.map((s) => s.getBoundingClientRect().top + window.scrollY)
  heights = secs.map((s) => s.offsetHeight)
}
type Loc = { kind: 'hold'; i: number; t: number } | { kind: 'between'; i: number; k: number }
function locate(y: number): Loc {
  if (y <= tops[0]) return { kind: 'hold', i: 0, t: 0 }
  for (let i = 0; i < secs.length; i++) {
    const holdEnd = tops[i] + Math.max(0, heights[i] - V)
    if (y <= holdEnd) return { kind: 'hold', i, t: clamp((y - tops[i]) / Math.max(1, heights[i] - V)) }
    if (i < secs.length - 1 && y < tops[i + 1]) return { kind: 'between', i, k: clamp((y - holdEnd) / Math.max(1, tops[i + 1] - holdEnd)) }
  }
  return { kind: 'hold', i: secs.length - 1, t: 1 }
}

// ---------- world ----------
let world: World | null = null
let camera: THREE.PerspectiveCamera | null = null
try {
  world = createWorld(canvas, asset, size)
  camera = world.debug.camera as THREE.PerspectiveCamera
} catch (e) {
  console.warn('[site] 3D unavailable', e)
  document.body.classList.add('no-3d')
}
const demo = createDemo($('#c-demo'))
const state = world ? world.state : (defaultState() as WorldState)

interface View { shot: Shot; scene: WorldState['scene']; full: Full; cutFade: number; rewind: number; focus: [number, number]; zoom: number; dolly: number; w: number[] }
const focusOf = (c: Chapter): [number, number] => (phone() ? c.focusM ?? [0, 0.2] : c.focusD ?? [0, 0])
const zoomOf = (c: Chapter) => c.zoomM ?? 0.8
const dollyOf = (c: Chapter) => c.dollyM ?? 1
function view(loc: Loc): View {
  const w = new Array(story.length).fill(0)
  if (loc.kind === 'hold') {
    const rc = story[loc.i], s = sample(rc, loc.t)
    w[loc.i] = 1
    return { shot: s.shot, scene: rc.ch.scene, full: s.full, cutFade: 0, rewind: 0, focus: focusOf(rc.ch), zoom: zoomOf(rc.ch), dolly: dollyOf(rc.ch), w }
  }
  const a = story[loc.i], b = story[loc.i + 1], k = loc.k
  w[loc.i] = 1 - k; w[loc.i + 1] = k
  const from = a.keys[a.keys.length - 1], to = b.keys[0]
  if (a.ch.scene !== b.ch.scene) {
    // a cut between sets: fade to black, swap, fade up
    const first = k < 0.5, side = first ? from : to, ch = first ? a.ch : b.ch
    return { shot: side.shot, scene: ch.scene, full: side.full, cutFade: smooth(1 - Math.abs(k * 2 - 1)), rewind: 0, focus: focusOf(ch), zoom: zoomOf(ch), dolly: dollyOf(ch), w }
  }
  const e = smooth(k)
  const pos = path([from.shot.pos, ...(b.ch.via ?? []), to.shot.pos], e)
  const shot: Shot = { pos, look: from.shot.look.map((v, i) => lerp(v, to.shot.look[i], e)) as V3, fov: lerp(from.shot.fov, to.shot.fov, e) }
  const fa = focusOf(a.ch), fb = focusOf(b.ch)
  return {
    shot, scene: b.ch.scene, full: lerpFull(from.full, to.full, e), cutFade: 0, rewind: b.ch.rewind ? Math.sin(Math.PI * k) * 0.85 : 0,
    focus: [lerp(fa[0], fb[0], e), lerp(fa[1], fb[1], e)], zoom: lerp(zoomOf(a.ch), zoomOf(b.ch), e), dolly: lerp(dollyOf(a.ch), dollyOf(b.ch), e), w,
  }
}

function setCamera(v: View, time: number) {
  if (!world || !camera) return
  const { w, h } = size(), aspect = w / h
  let fov = v.shot.fov
  let [px, py, pz] = v.shot.pos
  const [lx, ly, lz] = v.shot.look
  if (aspect < 1) {
    // phones: keep part of the stage's 16:9 framing, then undo the world's own widening.
    // Past ~78 degrees the picture warps, so pull the camera back instead (where the chapter allows it).
    const h16 = 2 * Math.atan(Math.tan(rad(fov) / 2) * (16 / 9)) * v.zoom, cap = rad(78)
    let want = 2 * Math.atan(Math.tan(h16 / 2) / aspect)
    if (want > cap) {
      const got = 2 * Math.atan(Math.tan(cap / 2) * aspect)
      const f = Math.min(v.dolly, Math.tan(h16 / 2) / Math.tan(got / 2))
      px = lx + (px - lx) * f; py = ly + (py - ly) * f; pz = lz + (pz - lz) * f
      want = cap
    }
    fov = deg(2 * Math.atan(Math.tan(want / 2) * aspect * (9 / 16)))
  }
  const dist = Math.hypot(px - lx, py - ly, pz - lz), d = reduced ? 0 : 0.012 * dist
  Object.assign(world.cam, {
    px: px + Math.sin(time * 0.21) * d, py: py + Math.sin(time * 0.17 + 1) * d * 0.6, pz: pz + Math.cos(time * 0.13) * d,
    lx, ly, lz, fov,
  })
  camera.setViewOffset(w, h, v.focus[0] * w, v.focus[1] * h, w, h)
}

// ---------- overlays ----------
const hud = $('#hud'), hudClock = $('#hud-clock'), hudRh = $('#hud-rh'), hudTemp = $('#hud-temp'), hudRisk = $('#hud-risk'), hudCount = $('#hud-count'), hudSms = $('#hud-sms')
$('#hud-cells').insertAdjacentHTML('afterbegin', Array.from({ length: 10 }, () => '<i></i>').join(''))
const hudCells = $$('#hud-cells i')
const fmtClock = (hr: number) => { const hh = ((Math.floor(hr) % 24) + 24) % 24, mm = Math.floor((hr - Math.floor(hr)) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` }
let lastSms = ''
function updateHud(weight: number, cleared: boolean) {
  hud.style.opacity = weight.toFixed(3)
  hud.style.visibility = weight < 0.01 ? 'hidden' : ''
  if (weight < 0.01) return
  hudClock.textContent = fmtClock(state.hour)
  hudRh.textContent = Math.round(state.rh) + '%'
  hudTemp.textContent = Math.round(state.temp) + '°C'
  const c = Math.floor(state.cells + 1e-6)
  hudCount.textContent = String(c)
  hudCells.forEach((el, i) => { el.className = i < c ? (cleared ? 'on' : c >= 10 ? 'on high' : c >= 6 ? 'on watch' : 'on') : '' })
  const risk = cleared ? 'LOW' : c >= 10 ? 'HIGH' : c >= 6 ? 'WATCH' : 'LOW'
  hudRisk.textContent = risk; hudRisk.className = 'risk risk-' + risk
  const msg = cleared ? 'SMS sent · Vents open, blight risk back to LOW' : c >= 10 ? 'SMS sent · Blight risk HIGH, Tunnel 2' : c >= 6 ? 'SMS sent · Blight WATCH, Tunnel 2' : ''
  if (msg !== lastSms) { lastSms = msg; hudSms.textContent = msg; hudSms.classList.toggle('on', !!msg) }
}

// labels pinned to parts of the 3D world
const labels = $$('.anchor')
const tmp = new THREE.Vector3()
function updateLabels(w: number[]) {
  if (!world || !camera) return
  const { w: W, h: H } = size()
  for (const el of labels) {
    const ci = CHAPTERS.findIndex((c) => c.id === el.dataset.ch)
    const gate = el.dataset.gate as keyof Full | undefined
    const k = (ci >= 0 ? w[ci] : 0) * (gate ? clamp((state[gate] - 0.35) / 0.5) : 1)
    const o = world.anchors[el.dataset.anchor!]
    if (k < 0.02 || !o) { el.style.opacity = '0'; continue }
    o.getWorldPosition(tmp); tmp.project(camera)
    if (tmp.z > 1) { el.style.opacity = '0'; continue }
    el.style.opacity = k.toFixed(3)
    el.style.transform = `translate(${((tmp.x * 0.5 + 0.5) * W).toFixed(1)}px, ${((-tmp.y * 0.5 + 0.5) * H).toFixed(1)}px)`
  }
}

// per-chapter details that follow the scroll
const smsPhone = $('#sms-phone'), strike = $('#morning-strike'), soilNum = $('#soil-num'), soilFill = $('#soil-fill'), soilSms = $('#soil-sms'), dripChip = $('#drip-chip')
const autoRows = $$('.auto-row')
let smsLangTouched = false
$$('[data-smslang]').forEach((b) => b.addEventListener('click', () => { smsLangTouched = true; setSmsLang(b.dataset.smslang!) }))
function setSmsLang(l: string) {
  smsPhone.dataset.lang = l
  $$('[data-smslang]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.smslang === l)))
}
function localT(loc: Loc, id: string) {
  const i = CHAPTERS.findIndex((c) => c.id === id)
  if (loc.kind === 'hold') return loc.i === i ? loc.t : loc.i > i ? 1 : 0
  return loc.i >= i ? 1 : loc.i + 1 === i ? 0 : 0
}
function updateDetails(loc: Loc) {
  if (!smsLangTouched) setSmsLang(localT(loc, 'sms') > 0.55 ? 'sw' : 'en')
  strike.style.setProperty('--k', clamp((localT(loc, 'morning') - 0.1) / 0.35).toFixed(3))
  const soil = state.soil
  soilNum.textContent = Math.round(soil) + '%'
  soilFill.style.transform = `scaleX(${clamp(soil / 60).toFixed(3)})`
  soilFill.classList.toggle('dry', soil < 25)
  soilSms.classList.toggle('on', localT(loc, 'soil') > 0.4)
  dripChip.classList.toggle('on', state.drip > 0.5 && localT(loc, 'soil') > 0.5)
  const ta = localT(loc, 'auto')
  autoRows.forEach((r, i) => r.classList.toggle('on', ta > [0.36, 0.61, 0.8][i]))
}

// sections fade their text in as they arrive; numbers count up the first time
const counted = new Set<Element>()
function countUp(root: Element) {
  root.querySelectorAll<HTMLElement>('[data-count]').forEach((el) => {
    if (counted.has(el)) return
    counted.add(el)
    const to = Number(el.dataset.count), dec = Number(el.dataset.dec ?? 0), pre = el.dataset.pre ?? '', suf = el.dataset.suf ?? ''
    const o = { v: 0 }
    gsap.to(o, { v: to, duration: reduced ? 0 : 1.6, ease: 'power3.out', onUpdate: () => { el.textContent = pre + o.v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf } })
  })
}
secs.forEach((s) => s.querySelectorAll<HTMLElement>('.rv').forEach((el, i) => el.style.setProperty('--i', String(i))))
function updateSections(y: number) {
  const vh = window.innerHeight
  secs.forEach((s, i) => {
    const top = tops[i] - y, bottom = top + heights[i]
    const on = top < vh * 0.62 && bottom > vh * 0.3
    if (on !== s.classList.contains('in')) { s.classList.toggle('in', on); if (on) countUp(s) }
  })
}

// ---------- header, progress, jumps ----------
const header = $('#top'), progress = $('#progress'), flash = $('#flash')
function jump(id: string) {
  const target = document.getElementById(id)
  if (!target) return
  gsap.fromTo(flash, { opacity: 1 }, { opacity: 0, duration: 0.7, ease: 'power2.out', delay: 0.05 })
  window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY, behavior: 'instant' as ScrollBehavior })
}
$$<HTMLAnchorElement>('a[data-jump]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); jump(a.dataset.jump!) }))
$('#scroll-cue').addEventListener('click', () => window.scrollTo({ top: tops[1], behavior: reduced ? 'auto' : 'smooth' }))

// the film: big play button, pause when it leaves the screen
const film = $<HTMLVideoElement>('#film'), filmPlay = $('#film-play')
filmPlay.addEventListener('click', () => { film.controls = true; void film.play(); filmPlay.classList.add('gone') })
film.addEventListener('play', () => filmPlay.classList.add('gone'))
new IntersectionObserver(([e]) => { if (!e.isIntersecting && !film.paused) film.pause() }, { threshold: 0.2 }).observe(film)

// ---------- quality: draw fewer pixels on phones and when frames run slow ----------
let scale = phone() ? 0.8 : 1
const maxScale = scale
let perfSum = 0, perfN = 0, lowered = false
function adaptQuality(dt: number) {
  if (!world) return
  perfSum += dt; perfN++
  if (perfN < 90) return
  const avg = perfSum / perfN
  perfSum = perfN = 0
  if (avg > 0.045) {
    if (scale > 0.55) { scale = Math.max(0.5, scale - 0.1); world.setScale(scale) }
    else if (!lowered) { lowered = true; world.setQuality(false) }
  } else if (avg < 0.014 && scale < maxScale) { scale = Math.min(maxScale, scale + 0.05); world.setScale(scale) }
}

// ---------- the loop ----------
let yCur = window.scrollY, last = performance.now(), frames = 0, drawnFade = -1
let lastW = 0, lastH = 0
function resize() {
  const { w, h } = size()
  if (w === lastW && Math.abs(h - lastH) < 2) { measure(); return }
  lastW = w; lastH = h
  measure()
  world?.resize()
}
window.addEventListener('resize', resize)
window.addEventListener('orientationchange', () => setTimeout(resize, 250))

function loop(now: number) {
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  const y = window.scrollY
  if (Math.abs(y - yCur) > V * 2.2) yCur = y // long jumps cut instead of sweeping through every chapter
  else yCur += (y - yCur) * (reduced ? 1 : 1 - Math.exp(-dt * 6))
  const loc = locate(yCur), v = view(loc)

  const demoW = v.w[demoIdx] ?? 0
  demo.setActive(demoW > 0.5)
  demo.tick(dt)
  let full = v.full
  if (demoW > 0) { const live = demo.world(); full = { ...full }; for (const n of Object.keys(live) as (keyof Full)[]) full[n] = lerp(full[n], live[n]!, demoW) }
  Object.assign(state, full)
  state.scene = v.scene
  state.fade = Math.max(full.fade, v.cutFade)
  state.rewind = v.rewind

  if (world) {
    setCamera(v, now / 1000)
    // the film chapter is black: stop drawing once the black frame is on screen
    if (state.fade < 0.999 || drawnFade < 0.999) {
      world.frame(now / 1000)
      drawnFade = state.fade
      adaptQuality(dt)
    }
    if (++frames === 3) document.body.classList.add('ready')
  }
  updateHud(CHAPTERS.reduce((s, c, i) => s + (c.hud ? v.w[i] : 0), 0), localT(loc, 'morning') > 0.62 && localT(loc, 'soil') === 0)
  updateLabels(v.w)
  updateDetails(loc)
  updateSections(y)
  header.classList.toggle('solid', y > V * 0.6)
  const docH = document.documentElement.scrollHeight - window.innerHeight
  progress.style.transform = `scaleX(${clamp(y / Math.max(1, docH)).toFixed(4)})`
  requestAnimationFrame(loop)
}

function start() {
  measure()
  const { w, h } = size(); lastW = w; lastH = h
  // words first: the headline reveals while the GPU compiles the greenhouse underneath the veil
  updateSections(window.scrollY)
  const w3 = world
  if (!w3) { document.body.classList.add('ready'); requestAnimationFrame(loop); return }
  w3.setScale(scale)
  Object.assign(state, story[0].keys[0].full)
  requestAnimationFrame(() => requestAnimationFrame(() => {
    try { w3.compile() } catch (e) { console.warn(e) }
    requestAnimationFrame(loop)
  }))
}
document.fonts.ready.then(() => requestAnimationFrame(start))
