// AngaWatch Stage: the controller. Keys and clickers move through BEATS; the 3D world, overlays,
// sound and the closing film all follow from here.
import '@fontsource/poppins/400.css'
import '@fontsource/poppins/500.css'
import '@fontsource/poppins/600.css'
import '@fontsource/poppins/700.css'
import '@fontsource/poppins/800.css'
import './stage.css'
import gsap from 'gsap'
import * as THREE from 'three'
import { createWorld, clamp, lerp, type WorldState } from './world'
import { BEATS, type Beat, type Ctx, type Shot, type V3 } from './beats'
import * as sfx from './sfx'

const BASE = location.protocol === 'file:' ? '' : '/stage/'
const asset = (p: string) => (p.startsWith('data:') ? p : BASE + p)
document.querySelectorAll<HTMLImageElement>('img[data-src]').forEach((im) => { im.src = asset(im.dataset.src!) })

const $ = <T extends HTMLElement = HTMLElement>(s: string) => document.querySelector(s) as T
const canvas = $<HTMLCanvasElement>('#world')
const stage = $('#stage'), hud = $('#hud'), flash = $('#flash'), black = $('#black'), notes = $('#notes'), help = $('#help'), toastEl = $('#toast')
const video = $<HTMLVideoElement>('#film')
const params = new URLSearchParams(location.search)

// ---------- world ----------
let world: ReturnType<typeof createWorld>
try {
  world = createWorld(canvas, asset)
} catch (e) {
  document.body.innerHTML = '<div style="padding:60px;font:24px Poppins,sans-serif;color:#f4f1e8">This laptop could not start 3D graphics (WebGL). Play the film instead: <b>film.mp4</b>.</div>'
  throw e
}
const state: WorldState = world.state
if (params.get('q') === 'low') world.setQuality(false)

// ---------- stage scaling ----------
let S = 1, OX = 0, OY = 0
function fit() {
  const w = window.innerWidth, h = window.innerHeight
  S = Math.min(w / 1920, h / 1080); OX = (w - 1920 * S) / 2; OY = (h - 1080 * S) / 2
  stage.style.transform = `translate(${OX}px, ${OY}px) scale(${S})`
  world.resize()
}
window.addEventListener('resize', fit)
fit()

// ---------- HUD ----------
const cellsWrap = $('#hud-cells')
cellsWrap.innerHTML = Array.from({ length: 10 }, () => '<div class="cell"></div>').join('') + '<em><b id="hud-count">0</b>/10 blight hours</em>'
const cellEls = Array.from(cellsWrap.querySelectorAll<HTMLElement>('.cell'))
const hudClock = $('#hud-clock'), hudRh = $('#hud-rh'), hudTemp = $('#hud-temp'), hudRisk = $('#hud-risk'), hudCount = $('#hud-count')
const fmtClock = (h: number) => { const hh = ((Math.floor(h) % 24) + 24) % 24; const mm = Math.floor((h - Math.floor(h)) * 60); return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}` }
function updateHud() {
  if (Number(hud.style.opacity || 0) <= 0.001) return
  hudClock.textContent = fmtClock(state.hour)
  hudRh.textContent = `${Math.round(state.rh)}%`
  hudTemp.textContent = `${Math.round(state.temp)}°C`
  const c = Math.floor(state.cells + 1e-6)
  hudCount.textContent = String(c)
  cellEls.forEach((el, i) => {
    const on = c > i
    el.style.background = on ? (i >= 9 ? '#e2603b' : i >= 5 ? '#e8a33d' : '#abfcac') : 'rgba(244,241,232,0.1)'
    el.style.borderColor = on ? 'transparent' : 'rgba(244,241,232,0.45)'
  })
  const risk = c >= 10 ? 'HIGH' : c >= 6 ? 'WATCH' : 'LOW'
  if (hudRisk.textContent !== risk) { hudRisk.textContent = risk; hudRisk.className = 'risk ' + risk.toLowerCase() }
}

// ---------- camera ----------
const v3 = (a: V3) => new THREE.Vector3(a[0], a[1], a[2])
const camNow = { pos: new THREE.Vector3(36, 24, 42), look: new THREE.Vector3(0, 6, -8), fov: 36 }
const base = { pos: camNow.pos.clone(), look: camNow.look.clone(), fov: 36 }
type Trans = { curve: THREE.CatmullRomCurve3; look0: THREE.Vector3; look1: THREE.Vector3; fov0: number; fov1: number; u: number }
let trans: Trans | null = null
let transTween: gsap.core.Tween | null = null
let arrivedAt = 0
const drift = { w: 0 }
let driftOverride: import('./beats').Drift | null = null
function setBase(s: Shot) { base.pos.copy(v3(s.pos)); base.look.copy(v3(s.look)); base.fov = s.fov ?? 38 }
function fly(s: Shot, via: V3[], dur: number, ease = 'power2.inOut') {
  setBase(s)
  const pts = [camNow.pos.clone(), ...via.map(v3), base.pos.clone()]
  if (pts[0].distanceTo(pts[pts.length - 1]) < 1e-4 && pts.length === 2) pts[0].add(new THREE.Vector3(0, 1e-3, 0))
  trans = { curve: new THREE.CatmullRomCurve3(pts, false, 'centripetal'), look0: camNow.look.clone(), look1: base.look.clone(), fov0: camNow.fov, fov1: base.fov, u: 0 }
  drift.w = 0
  transTween?.kill()
  transTween = gsap.to(trans, { u: 1, duration: dur, ease, onComplete: () => { trans = null; arrivedAt = performance.now() / 1000; gsap.to(drift, { w: 1, duration: 2.5, ease: 'power1.inOut' }) } })
}
function snapCam(s: Shot) { setBase(s); camNow.pos.copy(base.pos); camNow.look.copy(base.look); camNow.fov = base.fov }
const tmpV = new THREE.Vector3()
function updateCamera(t: number) {
  if (trans) {
    const u = clamp(trans.u)
    camNow.pos.copy(trans.curve.getPointAt(u))
    camNow.look.lerpVectors(trans.look0, trans.look1, u)
    camNow.fov = lerp(trans.fov0, trans.fov1, u)
  } else {
    const d = driftOverride ?? beat().drift ?? {}, w = drift.w, dt = Math.min(t - arrivedAt, d.maxT ?? 1e9)
    camNow.pos.copy(base.pos); camNow.look.copy(base.look); camNow.fov = base.fov
    if (d.push) { tmpV.subVectors(base.look, base.pos).normalize(); camNow.pos.addScaledVector(tmpV, d.push * dt * w) }
    if (d.orbit) {
      const a = d.orbit * dt * w, dx = camNow.pos.x - base.look.x, dz = camNow.pos.z - base.look.z
      camNow.pos.x = base.look.x + dx * Math.cos(a) - dz * Math.sin(a)
      camNow.pos.z = base.look.z + dx * Math.sin(a) + dz * Math.cos(a)
    }
    if (d.bob) { camNow.pos.x += Math.sin(t * 0.43) * d.bob * w; camNow.pos.y += Math.sin(t * 0.31 + 1) * d.bob * 0.6 * w }
  }
  const c = world.cam
  c.px = camNow.pos.x; c.py = camNow.pos.y; c.pz = camNow.pos.z; c.lx = camNow.look.x; c.ly = camNow.look.y; c.lz = camNow.look.z; c.fov = camNow.fov
}

// ---------- beats ----------
let cur = 0, stepIdx = 0
let tls: gsap.core.Timeline[] = []
let pending: gsap.core.Tween[] = []
let worldTween: gsap.core.Tween | null = null
const sections = new Map<string, HTMLElement>()
BEATS.forEach((b) => sections.set(b.id, $('#b-' + b.id)))
const beat = () => BEATS[cur]
const ctxFor = (b: Beat): Ctx => {
  const el = sections.get(b.id)!
  return {
    el, state, hud,
    $: (s: string) => el.querySelector(s) as HTMLElement,
    $$: (s: string) => Array.from(el.querySelectorAll<HTMLElement>(s)),
  }
}
const CHAPTERS = ['The problem', 'The solution', 'The business', 'The team', 'The ask']
function chrome(b: Beat) {
  const ch = $('#chapter'), n = CHAPTERS.indexOf(b.chapter)
  ch.innerHTML = n >= 0 ? `<b>0${n + 1}</b>${b.chapter}` : ''
  gsap.to(ch, { opacity: n >= 0 && !b.film ? 1 : 0, duration: 0.5 })
  gsap.to('#brand', { opacity: b.id === 'title' || b.id === 'end' || b.film ? 0 : 0.9, duration: 0.6 })
  gsap.to(hud, { opacity: b.hud ? 1 : 0, duration: 0.5 })
  cellsWrap.classList.toggle('show', b.hud === 2)
  gsap.to('#progress', { width: `${(cur / (BEATS.length - 1)) * 100}%`, duration: 0.8, ease: 'power2.inOut' })
  gsap.to('#credit', { opacity: b.film ? 0 : b.id === 'title' || b.id === 'end' ? 0.9 : 0.45, duration: 0.6 })
  renderNotes()
}
function clearSection(el: HTMLElement) {
  gsap.killTweensOf(el.querySelectorAll('*'))
  gsap.set([el, ...Array.from(el.querySelectorAll('*'))], { clearProps: 'opacity,transform,clipPath,filter,visibility,letterSpacing,display' })
}
function hideSection(id: string, fast = false) {
  const el = sections.get(id)!
  gsap.to(el, { opacity: 0, duration: fast ? 0 : 0.35, ease: 'power2.in', onComplete: () => { if (beat().id !== id) { el.classList.remove('on'); clearSection(el) } } })
}
function killRunning() {
  tls.forEach((t) => t.kill()); tls = []
  pending.forEach((p) => p.kill()); pending = []
  worldTween?.kill(); worldTween = null
  gsap.killTweensOf(state)
  gsap.killTweensOf(flash)
}
const later = (d: number, fn: () => void) => { pending.push(gsap.delayedCall(d, fn)) }

function runOverlay(b: Beat, upTo: number, instant: boolean) {
  const el = sections.get(b.id)!
  clearSection(el)
  el.classList.add('on'); gsap.set(el, { opacity: 1 })
  const c = ctxFor(b)
  const t0 = b.enter(c); tls.push(t0)
  for (let s = 1; s <= upTo; s++) { const ts = b.steps![s - 1](c); tls.push(ts); if (!instant) ts.pause(0) }
  // Fast-forward with callbacks on (counters and state writes run) but sound off.
  if (instant) { sfx.setQuiet(true); tls.forEach((t) => t.progress(1)); sfx.setQuiet(false) }
}
function camFor(b: Beat, step: number) {
  let r: { shot: Shot; drift?: import('./beats').Drift } = { shot: b.arrive.shot }
  for (let s = 1; s <= step; s++) if (b.stepCam?.[s]) r = b.stepCam[s]
  return r
}
function setScene(s: Beat) { if (s.arrive.scene) state.scene = s.arrive.scene }
const numericOnly = (o: Partial<WorldState>) => { const r: Record<string, number> = {}; for (const [k, v] of Object.entries(o)) if (typeof v === 'number') r[k] = v; return r }

function go(i: number, step = 0, backward = false) {
  i = clamp(i, 0, BEATS.length - 1)
  const prevId = beat().id
  killRunning()
  if (prevId !== BEATS[i].id) hideSection(prevId)
  if (BEATS[i].id !== prevId || backward) stopFilm(false)
  cur = i; stepIdx = step
  driftOverride = null
  const b = BEATS[i], a = b.arrive
  chrome(b)
  if (!backward) {
    if (a.kind === 'fly') {
      setScene(b)
      worldTween = gsap.to(state, { ...numericOnly(a.world ?? {}), duration: a.dur * 0.9, ease: 'power1.inOut' })
      fly(a.shot, a.via ?? [], a.dur, a.ease)
      runOverlay(b, 0, false)
    } else {
      flash.style.background = a.flash ?? '#000'
      gsap.to(flash, { opacity: 1, duration: 0.35, ease: 'power2.in' })
      sfx.whoosh(0.7, 0.35, 900, 3000)
      later(0.36, () => {
        setScene(b)
        gsap.set(state, numericOnly(a.world ?? {}))
        snapCam(a.from ?? a.shot)
        fly(a.shot, [], a.dur, a.ease ?? 'power2.out')
        gsap.to(flash, { opacity: 0, duration: 0.7, ease: 'power2.out' })
        runOverlay(b, 0, false)
      })
    }
    if (b.film) later(2.4, startFilm)
  } else {
    // Going back: compute where this beat (and step) ends, then glide there.
    const before = { ...state }
    Object.assign(state, a.world ?? {})
    setScene(b)
    runOverlay(b, step, true)
    const after = { ...state }
    Object.assign(state, before)
    const sceneChange = after.scene !== before.scene
    const endCam = camFor(b, step), endShot = endCam.shot
    driftOverride = endCam.drift ?? null
    if (sceneChange) {
      flash.style.background = a.flash ?? '#000'
      gsap.to(flash, { opacity: 1, duration: 0.25 })
      later(0.26, () => { Object.assign(state, after); snapCam(a.from ?? endShot); fly(endShot, [], 1.2, 'power2.out'); gsap.to(flash, { opacity: 0, duration: 0.5 }) })
    } else {
      worldTween = gsap.to(state, { ...numericOnly(after), duration: 1.1, ease: 'power2.inOut' })
      fly(endShot, [], 1.2, 'power2.inOut')
    }
  }
  sfxUnlock()
}
function next() {
  if (filmOn) { if (skipArmed) endFilm(); else { skipArmed = true; toast('Press → again to skip the film'); later(2.5, () => { skipArmed = false }) } return }
  const b = beat()
  if (b.steps && stepIdx < b.steps.length) {
    stepIdx++
    const t = b.steps[stepIdx - 1](ctxFor(b)); tls.push(t)
    const sc = b.stepCam?.[stepIdx]
    if (sc) { driftOverride = sc.drift ?? null; fly(sc.shot, [], sc.dur ?? 1.6, 'power2.inOut') }
    renderNotes()
    return
  }
  if (cur < BEATS.length - 1) { if (cur === 0 && !startedAt) startedAt = performance.now(); go(cur + 1) }
}
function prev() {
  if (filmOn) { stopFilm(true); go(cur, 0, true); return }
  if (stepIdx > 0) go(cur, stepIdx - 1, true)
  else if (cur > 0) go(cur - 1, BEATS[cur - 1].steps?.length ?? 0, true)
}

// ---------- the closing film ----------
let filmOn = false, skipArmed = false
video.src = asset('film.mp4')
video.addEventListener('ended', () => { if (filmOn) endFilm() })
video.addEventListener('error', () => { if (beat().film) toast('Film file not found. Put film.mp4 next to this page.') })
function startFilm() {
  filmOn = true; skipArmed = false
  sfx.setSuspended(true)
  video.currentTime = 0
  video.style.visibility = 'visible'
  gsap.to(video, { opacity: 1, duration: 0.5 })
  video.play().catch((e: Error) => { toast('The film could not start: ' + e.message + '. Click once, then press → .'); filmOn = false })
}
function stopFilm(fade: boolean) {
  if (!filmOn && video.style.visibility !== 'visible') return
  filmOn = false
  sfx.setSuspended(false)
  gsap.to(video, { opacity: 0, duration: fade ? 0.6 : 0.3, onComplete: () => { video.pause(); video.style.visibility = 'hidden' } })
}
function endFilm() {
  filmOn = false
  sfx.setSuspended(false)
  go(cur + 1)
  gsap.to(video, { opacity: 0, duration: 1.0, delay: 0.3, onComplete: () => { video.pause(); video.style.visibility = 'hidden' } })
}

// ---------- notes, toast, help ----------
let startedAt = 0
function renderNotes() {
  const b = beat(), nx = BEATS[cur + 1]
  const total = 1 + (b.steps?.length ?? 0)
  notes.querySelector('.who')!.innerHTML = `${b.speaker}<small>Beat ${cur + 1}/${BEATS.length} · click ${stepIdx + 1}/${total}</small>`
  notes.querySelector('.say')!.textContent = b.notes[stepIdx] ?? ''
  const meta = notes.querySelector('.meta')!
  meta.innerHTML = `<b id="timer">0:00</b>${nx ? 'Next: ' + (nx.chapter || nx.id) + ' · ' + nx.speaker : 'End'}`
  updateTimer()
}
function updateTimer() {
  const el = document.getElementById('timer'); if (!el) return
  const s = startedAt ? Math.floor((performance.now() - startedAt) / 1000) : 0
  el.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
  el.style.color = s > 225 ? '#ff7b52' : s > 200 ? '#e8a33d' : '#f4f1e8'
}
setInterval(updateTimer, 500)
let toastT: gsap.core.Tween | null = null
function toast(msg: string) {
  toastEl.textContent = msg
  toastT?.kill(); gsap.set(toastEl, { opacity: 1 })
  toastT = gsap.to(toastEl, { opacity: 0, duration: 0.6, delay: 2.4 })
}

// ---------- input ----------
let unlocked = false
function sfxUnlock() { if (!unlocked) { unlocked = true; sfx.audioUnlock() } }
async function toggleFullscreen() {
  try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen(); else await document.exitFullscreen() } catch { toast('Full screen was blocked by the browser') }
}
let blackOn = false
window.addEventListener('keydown', (e) => {
  sfxUnlock(); wake()
  if (e.ctrlKey || e.metaKey || e.altKey) return
  const k = e.key
  if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter'].includes(k)) { e.preventDefault(); next() }
  else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace'].includes(k)) { e.preventDefault(); prev() }
  else if (k === 'f' || k === 'F' || k === 'F5') { e.preventDefault(); void toggleFullscreen() }
  else if (k === 'b' || k === 'B' || k === '.') { blackOn = !blackOn; gsap.to(black, { opacity: blackOn ? 1 : 0, duration: 0.4 }) }
  else if (k === 'm' || k === 'M') toast(sfx.toggleMute() ? 'Sound effects off' : 'Sound effects on')
  else if (k === 'n' || k === 'N') notes.classList.toggle('on')
  else if (k === 'q' || k === 'Q') { const hi = !world.quality.bloom; world.setQuality(hi); toast(hi ? 'Full graphics' : 'Lighter graphics (no bloom or shadows)') }
  else if (k === 'h' || k === 'H' || k === '?') help.classList.toggle('on')
  else if (k === 'Escape') help.classList.remove('on')
  else if (k === 'Home') go(0, 0, true)
  else if (k === 'End') go(BEATS.length - 1, 0, true)
})
window.addEventListener('pointerdown', (e) => {
  sfxUnlock(); wake()
  if ((e.target as HTMLElement).closest('a')) return
  if (e.button !== 0) return
  if (e.clientX < window.innerWidth * 0.15) prev(); else next()
})
let idleT = 0
window.addEventListener('pointermove', () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = window.setTimeout(() => document.body.classList.add('idle'), 2000) })
let lock: { release: () => Promise<void> } | null = null
async function wake() {
  if (lock) return
  try { lock = await (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock.request('screen') } catch { lock = null }
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { lock = null; void wake() } })

// ---------- frame loop ----------
const ap = { x: 0, y: 0, z: 0 }
const align = new WeakMap<HTMLElement, number[]>()
function alignOf(a: HTMLElement) {
  let v = align.get(a)
  if (!v) { const cs = getComputedStyle(a); v = ['--ax', '--ay', '--dx', '--dy'].map((k) => Number(cs.getPropertyValue(k)) || 0); align.set(a, v) }
  return v
}
function updateAnchors() {
  const el = sections.get(beat().id)!
  el.querySelectorAll<HTMLElement>('.anchor').forEach((a) => {
    const o = world.anchors[a.dataset.anchor!]; if (!o) return
    world.project(o, ap)
    const [ax, ay, dx, dy] = alignOf(a)
    a.style.left = `${((ap.x - OX) / S - ax * a.offsetWidth + dx).toFixed(1)}px`
    a.style.top = `${((ap.y - OY) / S - ay * a.offsetHeight + dy).toFixed(1)}px`
    a.style.visibility = ap.z > 1 ? 'hidden' : ''
  })
}
// Render scale from a one-time GPU benchmark at load (behind the black fade-in). Timing frames with a
// forced GPU sync measures real cost even where the browser caps animation at 30 fps (battery saver).
// Cost model: fixed + perPixel * scale^2, solved from two runs, then the largest scale that fits ~16 ms.
const forced = Number(params.get('scale'))
let renderScale = 1
let costModel: { fixed: number; perPx: number; pixels: number } | null = null
function benchScale() {
  const gl = world.renderer.getContext(), px = new Uint8Array(4)
  const batch = (n: number) => {
    const t0 = performance.now()
    for (let i = 0; i < n; i++) { world.frame(1 + i / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px) }
    return (performance.now() - t0) / n
  }
  const run = () => { batch(4); return Math.min(batch(5), batch(5)) } // warm up, then best of two
  world.setScale(1); const a = run()
  world.setScale(0.6); const b = run()
  const perPx = Math.max(0.01, (a - b) / 0.64), fixed = Math.max(0, a - perPx)
  costModel = { fixed, perPx, pixels: window.innerWidth * window.innerHeight }
  console.info('[stage] bench ms', a.toFixed(1), b.toFixed(1))
}
function pickScale() {
  if (forced > 0) renderScale = Math.min(1, Math.max(0.4, forced))
  else if (costModel) {
    const r = (window.innerWidth * window.innerHeight) / costModel.pixels
    const s = Math.sqrt(Math.max(0, 18 - costModel.fixed) / (costModel.perPx * r))
    renderScale = Math.min(1, Math.max(0.5, Math.floor(s * 20) / 20))
  }
  world.setScale(renderScale)
  console.info('[stage] render scale', renderScale)
}
window.addEventListener('resize', pickScale)
let frames = 0
function loop(now: number) {
  const t = now / 1000
  if (!filmOn || video.paused) {
    updateCamera(t)
    world.frame(t)
    updateHud()
    updateAnchors()
    const b = beat(); if (b.frame) b.frame(ctxFor(b))
  }
  if (++frames === 3) gsap.to(black, { opacity: 0, duration: 1.2, ease: 'power2.out' })
  requestAnimationFrame(loop)
}

// ---------- start ----------
gsap.set(black, { opacity: 1 })
const startIdx = (() => { const p = params.get('beat'); if (!p) return 0; const n = Number(p); return Number.isFinite(n) ? n : Math.max(0, BEATS.findIndex((b) => b.id === p)) })()
const startStep = Number(params.get('step') ?? 0)
world.compile()
if (startIdx > 0) {
  const b = BEATS[startIdx]
  cur = startIdx
  Object.assign(state, b.arrive.world ?? {}); setScene(b)
  const sc = camFor(b, startStep); snapCam(sc.shot); driftOverride = sc.drift ?? null
  chrome(b)
  runOverlay(b, startStep, true)
  stepIdx = startStep
  arrivedAt = performance.now() / 1000; drift.w = params.get('still') ? 0 : 1
} else {
  snapCam(BEATS[0].arrive.shot)
  Object.assign(state, BEATS[0].arrive.world ?? {})
  chrome(BEATS[0])
  runOverlay(BEATS[0], 0, false)
  arrivedAt = performance.now() / 1000
  gsap.to(drift, { w: 1, duration: 3 })
}
if (params.get('notes')) notes.classList.add('on')
if (params.get('debug')) Object.assign(window, { __stage: { state, go, snap: (pos: V3, look: V3, fov = 38) => { trans = null; snapCam({ pos, look, fov }); drift.w = 0 }, world } })
document.fonts.ready.then(() => {
  if (!(forced > 0)) { updateCamera(performance.now() / 1000); try { benchScale() } catch (e) { console.warn(e) } }
  pickScale()
  requestAnimationFrame(loop)
})
