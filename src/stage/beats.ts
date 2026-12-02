// The pitch, beat by beat: where the camera goes, what the world does, what appears on screen,
// and what the speaker says (shown in the notes bar, N key).
import gsap from 'gsap'
import type { WorldState, SceneId } from './world'
import { MACRO, DATA, TEAM, ASK } from './world'
import * as sfx from './sfx'

export type V3 = [number, number, number]
export interface Shot { pos: V3; look: V3; fov?: number }
type Nums = Partial<Omit<WorldState, 'scene'>>
export interface Arrive {
  kind: 'fly' | 'cut'
  dur: number
  shot: Shot
  via?: V3[]
  from?: Shot // cut: where the camera starts after the flash
  flash?: string // cut: flash colour
  scene?: SceneId
  world?: Nums // tweened during a fly, set at a cut
  ease?: string
}
export interface Drift { orbit?: number; push?: number; bob?: number; maxT?: number }
export interface Ctx {
  el: HTMLElement
  $: (s: string) => HTMLElement
  $$: (s: string) => HTMLElement[]
  state: WorldState
  hud: HTMLElement
}
export interface Beat {
  id: string
  speaker: 'Ryan' | 'Gitahi' | 'Both'
  chapter: string
  notes: string[]
  hud: 0 | 1 | 2
  arrive: Arrive
  drift?: Drift
  enter: (c: Ctx) => gsap.core.Timeline
  steps?: ((c: Ctx) => gsap.core.Timeline)[]
  frame?: (c: Ctx) => void
  film?: boolean
  /** camera move that rides along with a step (index = step number, 1-based) */
  stepCam?: Record<number, { shot: Shot; dur?: number; drift?: Drift }>
}

const add = (o: THREE_V, x: number, y: number, z: number): V3 => [o.x + x, o.y + y, o.z + z]
type THREE_V = { x: number; y: number; z: number }
const M = (x: number, y: number, z: number) => add(MACRO, x, y, z)
const D = (x: number, y: number, z: number) => add(DATA, x, y, z)
const T = (x: number, y: number, z: number) => add(TEAM, x, y, z)
const A = (x: number, y: number, z: number) => add(ASK, x, y, z)

// ---------- motion helpers ----------
const EXPO = 'expo.out'
function up(tl: gsap.core.Timeline, els: gsap.TweenTarget, at: number, y = 36, stagger = 0.09) {
  tl.fromTo(els, { opacity: 0, y }, { opacity: 1, y: 0, duration: 0.8, ease: EXPO, stagger }, at)
}
function fadeIn(tl: gsap.core.Timeline, els: gsap.TweenTarget, at: number, d = 0.6) {
  tl.fromTo(els, { opacity: 0 }, { opacity: 1, duration: d, ease: 'power2.out' }, at)
}
function fadeOut(tl: gsap.core.Timeline, els: gsap.TweenTarget, at: number, d = 0.4) {
  tl.to(els, { opacity: 0, duration: d, ease: 'power2.in' }, at)
}
function lines(tl: gsap.core.Timeline, root: HTMLElement, at: number) {
  tl.fromTo(root.querySelectorAll('.line-mask > span'), { yPercent: 110 }, { yPercent: 0, duration: 0.9, ease: EXPO, stagger: 0.12 }, at)
}
function wipe(tl: gsap.core.Timeline, el: gsap.TweenTarget, at: number, d = 0.7) {
  tl.fromTo(el, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: d, ease: EXPO }, at)
}
function pop(tl: gsap.core.Timeline, el: gsap.TweenTarget, at: number) {
  tl.fromTo(el, { opacity: 0, scale: 0.7 }, { opacity: 1, scale: 1, duration: 0.55, ease: 'back.out(2)' }, at)
}
const fmt = (n: number, dec = 0) => n.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec })
function count(tl: gsap.core.Timeline, el: HTMLElement, from: number, to: number, at: number, d: number, pre = '', suf = '', dec = 0) {
  const o = { v: from }
  tl.fromTo(o, { v: from }, { v: to, duration: d, ease: 'power3.out', onUpdate: () => { el.textContent = pre + fmt(o.v, dec) + suf } }, at)
}
const call = (tl: gsap.core.Timeline, fn: () => void, at: number) => tl.call(fn, undefined, at)
const W = (tl: gsap.core.Timeline, s: WorldState, vars: Nums, at: number, d: number, ease = 'power1.inOut') => tl.to(s, { ...vars, duration: d, ease }, at)
const hudTo = (tl: gsap.core.Timeline, c: Ctx, o: number, at: number) => tl.to(c.hud, { opacity: o, duration: 0.5, ease: 'power2.out', overwrite: 'auto' }, at)

// ---------- the beats ----------
export const BEATS: Beat[] = [
  {
    id: 'title', speaker: 'Ryan', chapter: '', hud: 0,
    notes: ['(Walk up, smile, look at the room. Press → as you start to speak.)'],
    arrive: { kind: 'fly', dur: 2.5, shot: { pos: [36, 24, 42], look: [0, 6, -8], fov: 36 }, scene: 'farm',
      world: { hour: 21.2, rh: 74, temp: 19, blight: 0, cells: 0, vents: 0, fogOut: 0, fogAmt: 0.5, nodeRise: 0, explode: 0, ring: 0, arc: 0, beacons: 0, pulse: 1, flies: 1, fade: 0, soil: 36, drip: 0 } },
    drift: { orbit: 0.02, bob: 0.2 },
    enter: (c) => {
      const tl = gsap.timeline()
      tl.fromTo(c.$('.title-logo'), { opacity: 0, scale: 0.94, filter: 'blur(14px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.6, ease: EXPO }, 0.2)
      up(tl, c.$('.title-tag'), 0.9)
      fadeIn(tl, [c.$('.title-foot'), c.$('.title-hint')], 1.4, 1)
      return tl
    },
  },
  {
    id: 'night', speaker: 'Ryan', chapter: 'The problem', hud: 1,
    notes: ["Hi, we're AngaWatch, from Strathmore. It's 10 p.m. in a tomato greenhouse. The farmer is asleep, and inside, the humidity is climbing past 90%."],
    arrive: { kind: 'fly', dur: 5.2, via: [[18, 10, 26], [5, 2.6, 15.5], [0.3, 1.62, 10.0]], shot: { pos: [0.25, 1.52, 5.6], look: [-0.1, 1.25, -3], fov: 40 }, scene: 'farm',
      world: { hour: 21.75, rh: 77, temp: 18, pulse: 0, flies: 0.6, fogAmt: 1, blight: 0, nodeRise: 0, vents: 0, fogOut: 0, cells: 0 } },
    drift: { push: 0.11, maxT: 14, bob: 0.02 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.whoosh(4.6, 0.45, 180, 1400), 0)
      W(tl, c.state, { hour: 26.2 }, 1.0, 13, 'none')
      W(tl, c.state, { rh: 94 }, 1.2, 10)
      W(tl, c.state, { temp: 13.5 }, 1.2, 10)
      up(tl, c.$('.kicker'), 1.6)
      lines(tl, c.el, 1.9)
      return tl
    },
  },
  {
    id: 'blight', speaker: 'Ryan', chapter: 'The problem', hud: 0,
    notes: ["That's exactly what late blight needs. It spreads overnight, and the damage only shows days later."],
    arrive: { kind: 'cut', dur: 1.6, flash: '#020807', scene: 'macro', from: { pos: M(0.52, 0.86, 1.32), look: M(0.12, 0, 0), fov: 34 }, shot: { pos: M(0.34, 0.62, 0.95), look: M(0.12, 0, 0), fov: 34 }, world: { leaf: 0 } },
    drift: { push: 0.03, maxT: 9 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.impact(0.45), 0.3)
      W(tl, c.state, { leaf: 0.95 }, 0.9, 6.5, 'power1.inOut')
      up(tl, c.$('.kicker'), 0.7)
      lines(tl, c.el, 0.85)
      up(tl, [c.$('.lead'), c.$('.chip')], 1.3)
      return tl
    },
  },
  {
    id: 'loss', speaker: 'Ryan', chapter: 'The problem', hud: 0,
    notes: ["Blight causes 95.8% of pre-harvest tomato losses in Kenya. One tunnel's season is worth about 150,000 shillings, so farmers spray up to 40 times a season."],
    arrive: { kind: 'cut', dur: 1.8, flash: '#020807', scene: 'farm', from: { pos: [0.75, 1.95, 7.25], look: [-0.2, 0.95, -5], fov: 40 }, shot: { pos: [0.5, 1.75, 6.9], look: [-0.2, 0.9, -5], fov: 40 },
      world: { hour: 35.0, rh: 64, temp: 25, blight: 1, fogAmt: 0, pulse: 0, flies: 0, cells: 0, nodeRise: 0, vents: 0, fogOut: 0 } },
    drift: { push: 0.05, maxT: 14 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.impact(0.5), 0.35)
      wipe(tl, c.$('.loss-when .kicker'), 0.5)
      const s1 = c.$('.s1')
      up(tl, s1.querySelector('.num')!, 0.9)
      count(tl, s1.querySelector('.num') as HTMLElement, 0, 95.8, 0.9, 1.6, '', '%', 1)
      up(tl, [s1.querySelector('.stat-line')!, s1.querySelector('.src')!], 1.2)
      up(tl, c.$('.s2'), 3.6)
      call(tl, () => sfx.chime(1), 3.6)
      up(tl, c.$('.s3'), 5.6)
      call(tl, () => sfx.chime(2), 5.6)
      return tl
    },
  },
  {
    id: 'meet', speaker: 'Ryan', chapter: 'The solution', hud: 1,
    notes: ['What if the farmer knew at 2 a.m.? AngaWatch is a solar sensor node that watches the air all night.', 'A sensor, an ESP32 board and a 4G modem. About 18,000 shillings a kit.'],
    arrive: { kind: 'fly', dur: 4.2, via: [[0.45, 1.72, 4.6], [0.1, 1.68, 2.8]], shot: { pos: [-0.6, 1.6, 1.7], look: [0, 1.49, 0.6], fov: 31 }, scene: 'farm', world: { fogAmt: 0.6, explode: 0, ring: 0, arc: 0, cells: 0 }, ease: 'power2.inOut' },
    drift: { orbit: 0.035, maxT: 20 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.rewind(2.6), 0)
      W(tl, c.state, { rewind: 1 }, 0, 0.3, 'power2.out')
      W(tl, c.state, { hour: 18.6, blight: 0, rh: 72, temp: 22 }, 0.1, 2.6, 'power2.inOut')
      W(tl, c.state, { rewind: 0 }, 2.5, 0.5, 'power2.in')
      fadeIn(tl, c.$('.rewind-ui'), 0.1, 0.3)
      tl.fromTo(c.$('.rw-icon'), { x: 60 }, { x: -60, duration: 2.6, ease: 'none' }, 0.1)
      fadeOut(tl, c.$('.rewind-ui'), 2.6, 0.4)
      hudTo(tl, c, 0, 3.0)
      W(tl, c.state, { nodeRise: 1 }, 2.7, 1.5, 'power2.out')
      call(tl, () => sfx.impact(0.55), 4.1)
      fadeIn(tl, c.$('.scrim-left'), 3.6, 0.8)
      tl.fromTo(c.$('.meet-logo'), { opacity: 0, x: -40, filter: 'blur(10px)' }, { opacity: 1, x: 0, filter: 'blur(0px)', duration: 1.1, ease: EXPO }, 3.9)
      up(tl, c.$('.meet-title .lead'), 4.3)
      tl.set(c.$$('.tag, .meet-cost, .proto'), { opacity: 0 }, 0)
      return tl
    },
    stepCam: { 1: { shot: { pos: [0, 1.53, 2.1], look: [0, 1.45, 0.6], fov: 30 }, dur: 1.6, drift: { push: 0.01, maxT: 15 } } },
    steps: [(c) => {
      const tl = gsap.timeline()
      fadeOut(tl, [c.$('.meet-title'), c.$('.scrim-left')], 0, 0.4)
      W(tl, c.state, { explode: 1 }, 0.1, 1.3, 'power2.inOut')
      call(tl, () => sfx.whoosh(1.2, 0.3, 500, 2600), 0.1)
      c.$$('.tag').forEach((t, i) => { tl.fromTo(t, { opacity: 0, x: t.dataset.side === 'l' ? 30 : -30 }, { opacity: 1, x: 0, duration: 0.6, ease: EXPO }, 1.0 + i * 0.35); call(tl, () => sfx.chime(i, 0.08), 1.0 + i * 0.35) })
      up(tl, c.$('.meet-cost'), 2.6)
      up(tl, c.$('.proto'), 3.0)
      return tl
    }],
  },
  {
    id: 'clock', speaker: 'Ryan', chapter: 'The solution', hud: 2,
    notes: ['Every cool, damp hour fills one cell on the blight clock. At six, the farmer gets a heads-up. At ten, the real alert.'],
    arrive: { kind: 'fly', dur: 2.6, via: [[-0.1, 1.85, 3.0]], shot: { pos: [-0.25, 2.25, 3.7], look: [-1.05, 0.62, 0.1], fov: 40 }, scene: 'farm',
      world: { explode: 0, ring: 1, hour: 17.0, rh: 70, temp: 21, cells: 0, blight: 0, fogAmt: 0.35, nodeRise: 1, arc: 0, rewind: 0 } },
    drift: { orbit: 0.012, maxT: 20 },
    enter: (c) => {
      const tl = gsap.timeline()
      up(tl, c.$$('.block-l > *').slice(0, 4), 0.4)
      tl.fromTo(c.$$('.cs'), { opacity: 0, x: -20 }, { opacity: 0.35, x: 0, duration: 0.6, ease: EXPO, stagger: 0.1 }, 1.0)
      W(tl, c.state, { hour: 29.667 }, 0.8, 9.2, 'power1.inOut')
      W(tl, c.state, { rh: 96 }, 0.8, 4.2)
      W(tl, c.state, { temp: 14 }, 0.8, 5)
      const k = { v: 0 }
      let last = 0
      tl.fromTo(k, { v: 0 }, { v: 10, duration: 6.6, ease: 'none', onUpdate: () => {
        c.state.cells = k.v
        const n = Math.floor(k.v + 1e-6)
        if (n > last) { last = n; sfx.tick(n, n >= 10 ? 2 : n >= 6 ? 1 : 0) }
      } }, 2.6)
      tl.to(c.$('.cs-watch'), { opacity: 1, scale: 1.04, duration: 0.3, ease: 'back.out(3)' }, 2.6 + 3.96)
      call(tl, () => sfx.chime(4, 0.14), 2.6 + 3.96)
      tl.to(c.$('.cs-watch'), { scale: 1, duration: 0.3 }, 2.9 + 3.96)
      tl.to(c.$('.cs-high'), { opacity: 1, scale: 1.05, duration: 0.3, ease: 'back.out(3)' }, 9.2)
      call(tl, () => sfx.alert(), 9.2)
      tl.to(c.$('.cs-high'), { scale: 1, duration: 0.3 }, 9.5)
      W(tl, c.state, { arc: 1.0 }, 9.3, 1.6, 'power2.in')
      call(tl, () => sfx.whoosh(1.6, 0.3, 400, 3000), 9.3)
      return tl
    },
  },
  {
    id: 'sms', speaker: 'Ryan', chapter: 'The solution', hud: 0,
    notes: ['As a plain SMS. No app, no data, any phone.', 'And in Kiswahili.'],
    arrive: { kind: 'fly', dur: 2.6, via: [[2.2, 4.0, 3.2]], shot: { pos: [10, 9.5, 17], look: [3, 7.5, -6], fov: 40 }, scene: 'farm', world: { ring: 0, arc: 1.0, cells: 10, hour: 29.68, explode: 0 } },
    drift: { orbit: -0.01, bob: 0.05 },
    enter: (c) => {
      const tl = gsap.timeline()
      tl.set([c.$('.ph-sw'), c.$('.ph-lang'), c.$('.sw-chip')], { opacity: 0 }, 0)
      tl.set(c.$('.ph-en'), { opacity: 1 }, 0)
      tl.fromTo(c.$('.phone'), { opacity: 0, y: 160, rotate: -6 }, { opacity: 1, y: 0, rotate: 0, duration: 1.1, ease: EXPO }, 0.6)
      call(tl, () => sfx.buzz(), 1.2)
      tl.fromTo(c.$('.phone'), { x: 0 }, { keyframes: { x: [0, -6, 6, -6, 6, -5, 5, -3, 0] }, duration: 0.5, ease: 'none' }, 1.25)
      tl.fromTo(c.$('.ph-card'), { opacity: 0, y: -50 }, { opacity: 1, y: 0, duration: 0.6, ease: EXPO }, 1.4)
      fadeIn(tl, c.$('.scrim-right'), 1.4, 0.8)
      up(tl, c.$('.sms-cap .kicker'), 1.8)
      wipe(tl, c.$('.sms-cap .h1'), 2.0)
      up(tl, c.$('.sms-cap .lead'), 2.3)
      return tl
    },
    steps: [(c) => {
      const tl = gsap.timeline()
      tl.to(c.$('.ph-en'), { opacity: 0, duration: 0.25, ease: 'power2.in' }, 0)
      tl.fromTo(c.$('.ph-sw'), { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.45, ease: EXPO }, 0.2)
      pop(tl, c.$('.ph-lang'), 0.25)
      pop(tl, c.$('.sw-chip'), 0.4)
      call(tl, () => sfx.chime(3, 0.12), 0.2)
      return tl
    }],
  },
  {
    id: 'morning', speaker: 'Ryan', chapter: 'The solution', hud: 1,
    notes: ['The farmer opens the vents at six, and sprays once, at the right time.'],
    arrive: { kind: 'fly', dur: 3.4, via: [[8.4, 6, 12.4]], shot: { pos: [6.1, 1.45, 9.2], look: [3.6, 1.45, 0.5], fov: 42 }, scene: 'farm', world: { arc: 0, cells: 10, hour: 29.75, rh: 96, temp: 14, fogAmt: 1, vents: 0, fogOut: 0 } },
    drift: { push: 0.05, maxT: 12 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.whoosh(3.2, 0.35, 200, 1600), 0)
      W(tl, c.state, { hour: 31.4 }, 1.0, 10, 'none')
      W(tl, c.state, { vents: 1 }, 1.4, 2.8, 'power2.inOut')
      call(tl, () => sfx.whoosh(2.6, 0.18, 120, 700), 1.4)
      W(tl, c.state, { fogOut: 1 }, 1.8, 4.2, 'power1.inOut')
      W(tl, c.state, { rh: 71, temp: 19 }, 2.0, 4.2)
      tl.set(c.state, { cells: 0 }, 4.0)
      call(tl, () => sfx.chime(5, 0.12), 4.0)
      up(tl, c.$('.kicker'), 0.8)
      up(tl, c.$('.spray-old'), 1.2)
      tl.fromTo(c.$('.strike'), { scaleX: 0 }, { scaleX: 1, duration: 0.6, ease: 'power3.inOut' }, 3.0)
      tl.to(c.$('.spray-old'), { opacity: 0.45, duration: 0.5 }, 3.4)
      lines(tl, c.el, 3.4)
      return tl
    },
  },
  {
    id: 'soil', speaker: 'Ryan', chapter: 'The solution', hud: 0,
    notes: ['It watches the soil too, and says when to water, and for how long.', "And on a greenhouse that's already automated, AngaWatch switches it all on itself: the drip, the fans and vents, even the misters. Gitahi?"],
    arrive: { kind: 'fly', dur: 3.2, via: [[5.1, 1.45, 5.6]], shot: { pos: [2.55, 0.95, 4.9], look: [1.5, 0.25, 1.2], fov: 44 }, scene: 'farm',
      world: { hour: 34.0, rh: 60, temp: 24, cells: 0, fogAmt: 0, fogOut: 1, vents: 0.3, soil: 36, drip: 0, blight: 0, auto: 0, fans: 0, mist: 0 } },
    drift: { push: 0.03, maxT: 12 },
    // step 1: pull back down the tunnel to show a greenhouse that already has fans, vents, misters and drip
    stepCam: { 1: { shot: { pos: [0.35, 2.2, 3.6], look: [-1.3, 1.75, -7.5], fov: 50 }, dur: 2.4, drift: { push: 0.02, maxT: 12 } } },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.whoosh(3.0, 0.3, 200, 1500), 0)
      // the card grows as lines arrive, so it never sits half-empty
      tl.set([c.$('.drip-chip'), c.$('.sms-bubble'), c.$('.chip.ghost')], { opacity: 0, display: 'none' }, 0)
      tl.fromTo(c.$('.soil-card'), { opacity: 0, x: 80 }, { opacity: 1, x: 0, duration: 1.0, ease: EXPO }, 0.6)
      fadeIn(tl, c.$('.scrim-right'), 0.4, 0.8)
      W(tl, c.state, { soil: 21 }, 1.2, 4.2, 'power1.inOut')
      tl.set(c.$('.sms-bubble'), { clearProps: 'display' }, 4.59)
      up(tl, c.$('.sms-bubble'), 4.6)
      call(tl, () => sfx.buzz(), 4.6)
      tl.set(c.$('.chip.ghost'), { clearProps: 'display' }, 5.19)
      up(tl, c.$('.chip.ghost'), 5.2)
      return tl
    },
    steps: [(c) => {
      const tl = gsap.timeline()
      // the drip comes on by itself
      W(tl, c.state, { drip: 1 }, 0, 0.6)
      tl.set(c.$('.drip-chip'), { clearProps: 'display' }, 0.09)
      pop(tl, c.$('.drip-chip'), 0.1)
      call(tl, () => sfx.chime(2, 0.1), 0.1)
      W(tl, c.state, { soil: 34 }, 0.4, 3.0, 'power1.inOut')
      // already a smart greenhouse: AngaWatch switches the farm's own fans, vents and misters too
      tl.set(c.$('.auto-note'), { opacity: 0 }, 0)
      tl.to([c.$('.soil-card'), c.$('.scrim-right')], { opacity: 0, duration: 0.5, ease: 'power2.in' }, 1.0)
      fadeIn(tl, c.$('.auto-scrim'), 1.1, 0.8)
      W(tl, c.state, { auto: 1 }, 1.0, 1.4, 'power2.out')
      tl.fromTo(c.$('.auto-card'), { opacity: 0, x: -80 }, { opacity: 1, x: 0, duration: 1.0, ease: EXPO }, 1.4)
      const rows = c.$$('.auto-row')
      const flip = (i: number, at: number) => {
        tl.fromTo(rows[i].querySelector('.knob'), { x: 0 }, { x: 46, duration: 0.35, ease: 'power3.out' }, at)
        tl.fromTo(rows[i].querySelector('.fill'), { opacity: 0 }, { opacity: 1, duration: 0.3 }, at)
        tl.fromTo(rows[i].querySelector('.auto-tag'), { opacity: 0 }, { opacity: 1, duration: 0.3 }, at + 0.15)
        call(tl, () => sfx.chime(i + 2, 0.1), at)
      }
      flip(0, 2.3)
      W(tl, c.state, { vents: 1 }, 2.3, 2.4, 'power2.inOut')
      W(tl, c.state, { fans: 1 }, 2.3, 1.6, 'power2.in')
      call(tl, () => sfx.whoosh(2.2, 0.16, 120, 600), 2.3)
      flip(1, 3.3)
      W(tl, c.state, { mist: 1 }, 3.3, 0.8)
      flip(2, 4.2)
      up(tl, c.$('.auto-note'), 4.8)
      return tl
    }],
    frame: (c) => {
      const s = c.state.soil
      c.$('.soil-num').textContent = `${Math.round(s)}%`
      c.$('.soil-num').style.color = s < 25 ? '#e8a33d' : '#f4f1e8'
      c.$('.soil-fill').style.width = `${Math.max(2, s / 60 * 100)}%`
    },
  },
  {
    id: 'pays', speaker: 'Gitahi', chapter: 'The business', hud: 0,
    notes: ['Thanks, Ryan. Farmers pay 4,000 shillings a month per farm, kit included, by M-Pesa, plus 2,000 for each extra tunnel.', 'The kit costs us about 18,000 installed, so we make about 68% margin, and a kit pays for itself in about five months.'],
    arrive: { kind: 'fly', dur: 4.2, via: [[2.6, 4.2, 4.2], [12, 15, 22]], shot: { pos: [34, 21, 36], look: [-6, 2, -12], fov: 38 }, scene: 'farm',
      world: { hour: 33.5, rh: 62, drip: 0, soil: 34, vents: 1, fogOut: 1, fogAmt: 0, beacons: 0, flies: 0, pulse: 0, cells: 0, auto: 0, fans: 0, mist: 0 } },
    drift: { orbit: 0.018 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.whoosh(4.0, 0.45, 180, 2000), 0)
      tl.set(c.$$('.econ .tile'), { opacity: 0 }, 0)
      fadeIn(tl, c.$('.scrim-left'), 1.2, 1)
      up(tl, c.$('.kicker'), 1.4)
      up(tl, c.$('.price'), 1.6)
      count(tl, c.$('.price b'), 0, 4000, 1.6, 1.4, 'KES ')
      up(tl, c.$('.p2'), 2.6)
      up(tl, c.$('.p3'), 3.2)
      const b = { v: 0 }
      let last = 0
      tl.fromTo(b, { v: 0 }, { v: 10, duration: 3.0, ease: 'power1.inOut', onUpdate: () => {
        c.state.beacons = b.v
        const n = Math.floor(b.v + 0.02)
        if (n > last) { last = n; sfx.chime(n % 7, 0.06) }
      } }, 2.6)
      return tl
    },
    steps: [(c) => {
      const tl = gsap.timeline()
      c.$$('.econ .tile').forEach((t, i) => {
        up(tl, t, i * 0.25, 50)
        const b = t.querySelector('b') as HTMLElement
        count(tl, b, 0, Number(b.dataset.n), i * 0.25 + 0.1, 1.2, b.dataset.pre ?? '', b.dataset.suf ?? '')
        call(tl, () => sfx.chime(i + 2, 0.1), i * 0.25)
      })
      return tl
    }],
  },
  {
    id: 'market', speaker: 'Gitahi', chapter: 'The business', hud: 0,
    notes: ['There are about 50,000 greenhouse farmers in Kenya.', 'We start with farms that run 3 to 20 tunnels, then reach single tunnels through builders and SACCOs. We break even at 150 to 200 greenhouses.'],
    arrive: { kind: 'cut', dur: 3.0, flash: '#d9f5ea', scene: 'data', from: { pos: D(-14, 200, 175), look: D(-22, 0, -6), fov: 38 }, shot: { pos: D(-6, 66, 74), look: D(-23, 0, -6), fov: 38 }, world: { map: 0, dots: 0, team: 0, donut: 0, beacons: 0 }, ease: 'power3.out' },
    drift: { orbit: 0.012 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => { sfx.whoosh(1.8, 0.5, 300, 3200); sfx.riser(0.5) }, 0)
      tl.set(c.$$('.fn, .go-row .chip'), { opacity: 0 }, 0)
      W(tl, c.state, { map: 1 }, 0.4, 1.4, 'power2.out')
      W(tl, c.state, { dots: 1 }, 1.3, 3.6, 'power1.inOut')
      call(tl, () => sfx.riser(2.4), 1.3)
      fadeIn(tl, c.$('.scrim-left'), 0.8, 1)
      up(tl, c.$('.kicker'), 1.0)
      up(tl, c.$('.big-num'), 1.1)
      count(tl, c.$('.big-num'), 0, 50000, 1.1, 2.4)
      up(tl, c.$('.block-l > .stat-line'), 1.5)
      fadeIn(tl, c.$$('.map-label, .map-note'), 3.0, 0.8)
      return tl
    },
    steps: [(c) => {
      const tl = gsap.timeline()
      fadeOut(tl, c.$$('.map-label.water'), 0, 0.3)
      c.$$('.fn').forEach((f, i) => { tl.fromTo(f, { opacity: 0, x: -30 }, { opacity: 1, x: 0, duration: 0.6, ease: EXPO }, i * 0.3); call(tl, () => sfx.chime(i + 1, 0.08), i * 0.3) })
      up(tl, c.$$('.go-row .chip'), 1.2, 24, 0.15)
      return tl
    }],
  },
  {
    id: 'team', speaker: 'Gitahi', chapter: 'The team', hud: 0,
    notes: ["We're three Strathmore engineers. We built the hardware, the prediction engine and the app ourselves."],
    arrive: { kind: 'fly', dur: 3.6, via: [D(-60, 34, -30), T(6, 6, 30)], shot: { pos: T(0, 1.75, 9.2), look: T(0, 1.1, 0), fov: 34 }, scene: 'data', world: { map: 0, dots: 1, team: 0 }, ease: 'power2.inOut' },
    drift: { push: 0.04, maxT: 10, bob: 0.02 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.whoosh(3.4, 0.45, 220, 2400), 0)
      W(tl, c.state, { team: 1 }, 1.8, 1.8, 'power2.out')
      call(tl, () => sfx.impact(0.35), 2.0)
      up(tl, c.$$('.team-head > *'), 1.4)
      up(tl, c.$$('.name'), 2.6, 20, 0.15)
      up(tl, c.$$('.aw'), 3.1, 24, 0.12)
      return tl
    },
  },
  {
    id: 'ask', speaker: 'Gitahi', chapter: 'The ask', hud: 0,
    notes: ["We're raising 10,000 dollars, as a grant or a SAFE, to put AngaWatch into 10 tomato greenhouses for six months.", "We're looking for those first ten farms, and for co-ops, SACCOs and greenhouse builders to partner with."],
    arrive: { kind: 'fly', dur: 3.6, via: [T(10, 8, 20), A(-20, 10, 40)], shot: { pos: A(0.85, 5.8, 20.8), look: A(0.85, 5.8, 0), fov: 36 }, scene: 'data', world: { team: 0, donut: 0 }, ease: 'power2.inOut' },
    drift: { push: 0.05, maxT: 12 },
    enter: (c) => {
      const tl = gsap.timeline()
      call(tl, () => sfx.whoosh(3.4, 0.45, 220, 2400), 0)
      tl.set(c.$$('.miles, .seek'), { opacity: 0 }, 0)
      W(tl, c.state, { donut: 1 }, 2.4, 2.6, 'power2.out')
      call(tl, () => sfx.riser(1.6), 1.0)
      call(tl, () => sfx.impact(0.6), 2.6)
      tl.fromTo(c.$('.ask-center'), { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 1.0, ease: 'back.out(1.6)' }, 2.6)
      fadeIn(tl, c.$('.scrim-left'), 1.0, 1)
      up(tl, c.$$('.ask-col > .kicker, .ask-terms, .ask-what'), 3.0)
      c.$$('.fund').forEach((f, i) => { fadeIn(tl, f, 3.0 + i * 0.12, 0.5) })
      return tl
    },
    steps: [(c) => {
      const tl = gsap.timeline()
      fadeOut(tl, c.$('.ask-what'), 0, 0.3)
      tl.set(c.$('.miles'), { opacity: 1 }, 0.3)
      c.$$('.mile').forEach((m, i) => { tl.fromTo(m, { opacity: 0, x: -24 }, { opacity: 1, x: 0, duration: 0.6, ease: EXPO }, 0.3 + i * 0.3); call(tl, () => sfx.chime(i + 2, 0.09), 0.3 + i * 0.3) })
      tl.set(c.$('.seek'), { opacity: 1 }, 1.2)
      up(tl, c.$$('.seek .chip'), 1.3, 20, 0.12)
      return tl
    }],
  },
  {
    id: 'film', speaker: 'Gitahi', chapter: 'The ask', hud: 0, film: true,
    notes: ["Here's the same night, twice. (The film plays by itself for 60 seconds. Stand still and let it run.)"],
    arrive: { kind: 'fly', dur: 1.2, shot: { pos: A(0.85, 5.8, 23), look: A(0.85, 5.8, 0), fov: 36 }, scene: 'data', world: {} },
    enter: (c) => {
      const tl = gsap.timeline()
      tl.fromTo(c.$('.film-intro'), { opacity: 0, letterSpacing: '0.04em' }, { opacity: 1, letterSpacing: '-0.03em', duration: 1.2, ease: EXPO }, 0.2)
      W(tl, c.state, { fade: 1 }, 1.4, 0.8, 'power2.in')
      fadeOut(tl, c.$('.film-intro'), 1.8, 0.4)
      return tl
    },
  },
  {
    id: 'end', speaker: 'Both', chapter: '', hud: 0,
    notes: ['Thank you. (Stay on this card for questions. The QR opens the live demo.)'],
    arrive: { kind: 'cut', dur: 2.6, flash: '#000000', scene: 'farm', from: { pos: [40, 14, 44], look: [0, 6, -8], fov: 36 }, shot: { pos: [32, 22, 40], look: [0, 7.5, -8], fov: 36 },
      world: { hour: 30.35, rh: 70, temp: 17, blight: 0, cells: 0, vents: 1, fogOut: 1, fogAmt: 0.3, nodeRise: 1, explode: 0, ring: 0, arc: 0, beacons: 10, pulse: 1, flies: 0.3, fade: 0, drip: 0, soil: 34 } },
    drift: { orbit: 0.015 },
    enter: (c) => {
      const tl = gsap.timeline()
      fadeIn(tl, c.$('.end-scrim'), 0.2, 1.2)
      tl.fromTo(c.$('.end-logo'), { opacity: 0, scale: 0.95, filter: 'blur(12px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: 1.4, ease: EXPO }, 0.6)
      up(tl, c.$('.end-center > .h2'), 1.0)
      up(tl, [c.$('.qr'), ...c.$$('.end-info > *')], 1.4, 30, 0.08)
      return tl
    },
  },
]
