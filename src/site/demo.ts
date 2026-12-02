// "Run a night yourself": the AngaWatch simulator with touch controls. It drives its own panel and,
// while the chapter is on screen, the 3D greenhouse behind it (time of day, damp air, vents, drip, blight clock).
import { Simulator, type Params, type SmsKey } from '../sim/engine'
import { SCENARIOS, type ScenarioId } from '../sim/scenarios'
import { sms, t, riskWord, timeLabel, dayLabel, interpolate, type Language, type UiKey } from '../i18n'
import type { Nums } from './story'

interface Msg { id: number; key: SmsKey | 'HALI' | 'MSAADA'; params: Params; time: number; out?: boolean }
// Seconds to hold on an event so a visitor can read the message before time moves on.
const DWELL: Partial<Record<string, number>> = { allClear: 2.5, blightWatch: 4, blightHigh: 6, vents: 3, sprayed: 3, blightClear: 3, drySoil: 4, irrigation: 2, heat: 4, recovered: 2 }
const PACE = { normal: 1.5, fast: 0.6 } // real seconds per simulated hour
const START = Date.UTC(2026, 11, 1)
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x))

export function createDemo(root: HTMLElement) {
  const q = <T extends HTMLElement = HTMLElement>(s: string) => root.querySelector(s) as T
  const el = {
    time: q('#d-time'), day: q('#d-day'), risk: q('#d-risk'), air: q('#d-air'), rh: q('#d-rh'), soil: q('#d-soil'),
    cells: q('#d-cells'), count: q('#d-count'), reason: q('#d-reason'), feed: q('#d-feed'), empty: q('#d-empty'),
    play: q<HTMLButtonElement>('#d-play'), restart: q<HTMLButtonElement>('#d-restart'), speed: q<HTMLButtonElement>('#d-speed'),
    bar: q('#d-bar'), action: q('#d-action'), langBtns: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-lang]')),
    scen: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-scenario]')), replies: Array.from(root.querySelectorAll<HTMLButtonElement>('[data-reply]')),
  }
  el.cells.innerHTML = Array.from({ length: 10 }, () => '<i></i>').join('')
  const cellEls = Array.from(el.cells.children) as HTMLElement[]

  let sim = new Simulator('blight')
  let lang: Language = 'EN'
  let running = false, started = false, active = false, fast = false
  let startup = 0, dwell = 0, debt = 0, seen = 0, gen = 0, serial = 0, paint = 0
  let msgs: Msg[] = []
  let replyTimer: ReturnType<typeof setTimeout> | undefined
  let vents = 0, drip = 0

  function choose(id: ScenarioId, autoplay = true) {
    sim = new Simulator(id)
    gen++; clearTimeout(replyTimer)
    startup = 0.8; dwell = debt = seen = 0
    msgs = []; el.feed.querySelectorAll('.bubble').forEach((b) => b.remove())
    el.action.classList.remove('on')
    running = autoplay
    el.scen.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.scenario === id)))
    render(true)
  }

  function bubble(m: Msg) {
    const b = document.createElement('div')
    b.className = 'bubble' + (m.out ? ' out' : '') + (m.key === 'blightHigh' || m.key === 'heat' ? ' hot' : m.key === 'blightWatch' || m.key === 'drySoil' ? ' warm' : '')
    b.dataset.id = String(m.id)
    fill(b, m)
    el.feed.appendChild(b)
    requestAnimationFrame(() => b.classList.add('show'))
    const all = el.feed.querySelectorAll('.bubble')
    if (all.length > 4) all[0].remove()
    el.feed.scrollTop = el.feed.scrollHeight
  }
  function fill(b: HTMLElement, m: Msg) {
    const text = m.out ? m.key : sms(lang, m.key as SmsKey, m.params)
    b.innerHTML = `<span class="meta">${m.out ? (lang === 'EN' ? 'You' : 'Wewe') : 'AngaWatch'} · ${timeLabel(m.time)}</span>`
    b.appendChild(document.createTextNode(text))
  }
  function push(m: Omit<Msg, 'id'>) { const full = { ...m, id: ++serial }; msgs.push(full); bubble(full) }

  function showAction(key: string, time: number) {
    el.action.innerHTML = `<b>${timeLabel(time)}</b> ${t(lang, key as UiKey)}`
    el.action.classList.remove('on'); void el.action.offsetWidth; el.action.classList.add('on')
  }

  function step(dt: number) {
    if (!running || !active || document.hidden) return
    if (startup > 0) { startup -= dt; return }
    if (dwell > 0) { dwell -= dt; return }
    const s = sim.state
    if (s.finished) { running = false; render(true); return }
    debt += (dt * 60) / (fast ? PACE.fast : PACE.normal) * SCENARIOS[s.scenario].acceleration
    while (debt >= 1) {
      sim.step(); debt--
      const ev = sim.state.events
      if (ev.length > seen) {
        for (const e of ev.slice(seen)) {
          if (e.type === 'sms') push({ key: e.key as SmsKey, params: e.params, time: e.time })
          else showAction(e.key, e.time)
          dwell = Math.max(dwell, DWELL[e.key] ?? 0)
        }
        seen = ev.length
        if (dwell > 0) { debt = 0; break }
      }
    }
  }

  function reply(key: 'HALI' | 'MSAADA') {
    if (el.replies.some((b) => b.disabled)) return
    el.replies.forEach((b) => (b.disabled = true))
    const g = gen
    push({ key, params: {}, time: sim.state.time, out: true })
    replyTimer = setTimeout(() => {
      el.replies.forEach((b) => (b.disabled = false))
      if (g !== gen) return
      push({ key: key === 'HALI' ? 'status' : 'help', params: sim.params(), time: sim.state.time })
    }, 1200)
  }

  function render(force = false) {
    const now = performance.now()
    if (!force && now - paint < 120) return
    paint = now
    const s = sim.state
    el.time.textContent = timeLabel(s.time)
    el.day.textContent = dayLabel(lang, s.time)
    el.risk.textContent = riskWord(lang, s.risk)
    el.risk.className = 'risk risk-' + s.risk
    el.air.textContent = s.airTempC.toFixed(1) + '°C'
    el.rh.textContent = Math.round(s.humidityPct) + '%'
    el.soil.textContent = Math.round(s.soilMoisturePct) + '%'
    const h = s.coolHumidHours
    cellEls.forEach((c, i) => { c.className = i < h ? (h >= 10 ? 'on high' : h >= 6 ? 'on watch' : 'on') : '' })
    el.count.textContent = String(Math.min(h, 10))
    const reason: UiKey = s.protectedCrop ? 'protected' : s.scenario === 'dry' && s.risk !== 'LOW' ? 'dryReason'
      : s.scenario === 'heat' && s.risk !== 'LOW' ? 'heatReason' : h > 0 ? 'reason' : 'healthy'
    el.reason.textContent = reason === 'reason' ? (lang === 'EN' ? 'blight hours tonight' : 'saa za baa usiku huu') : interpolate(t(lang, reason), { h })
    el.bar.style.transform = `scaleX(${clamp(s.elapsed / SCENARIOS[s.scenario].duration)})`
    el.empty.style.display = msgs.length ? 'none' : ''
    const label = s.finished ? (lang === 'EN' ? 'Replay' : 'Rudia') : running ? t(lang, 'pause') : t(lang, 'play')
    el.play.querySelector('span')!.textContent = label
    el.play.dataset.state = s.finished ? 'done' : running ? 'run' : 'stop'
    el.speed.querySelector('span')!.textContent = fast ? (lang === 'EN' ? 'Fast' : 'Haraka') : (lang === 'EN' ? 'Normal' : 'Kawaida')
  }

  // controls
  el.scen.forEach((b) => b.addEventListener('click', () => { started = true; choose(b.dataset.scenario as ScenarioId) }))
  el.play.addEventListener('click', () => {
    started = true
    if (sim.state.finished) choose(sim.state.scenario)
    else { running = !running; render(true) }
  })
  el.restart.addEventListener('click', () => { started = true; choose(sim.state.scenario) })
  el.speed.addEventListener('click', () => { fast = !fast; render(true) })
  el.replies.forEach((b) => b.addEventListener('click', () => reply(b.dataset.reply as 'HALI' | 'MSAADA')))
  el.langBtns.forEach((b) => b.addEventListener('click', () => {
    lang = b.dataset.lang as Language
    el.langBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)))
    el.feed.querySelectorAll<HTMLElement>('.bubble').forEach((node) => { const m = msgs.find((x) => String(x.id) === node.dataset.id); if (m) fill(node, m) })
    render(true)
  }))
  choose('blight', false)

  return {
    /** the chapter is on screen: start the blight night the first time, pause when it leaves */
    setActive(on: boolean) {
      if (on === active) return
      active = on
      if (on && !started) { started = true; running = true; startup = 1.2 }
    },
    tick(dt: number) {
      step(dt)
      const s = sim.state
      vents += ((s.ventsOpen ? 1 : 0) - vents) * clamp(dt * 1.5)
      drip += ((s.irrigating ? 1 : 0) - drip) * clamp(dt * 2)
      render()
    },
    world(): Nums {
      const s = sim.state
      return {
        hour: (s.time - START) / 3600000, rh: s.humidityPct, temp: s.airTempC, cells: Math.min(10, s.coolHumidHours),
        fogAmt: clamp((s.humidityPct - 72) / 22) * (1 - 0.7 * vents), vents, fogOut: vents, soil: s.soilMoisturePct, drip, blight: 0,
      }
    },
  }
}
export type Demo = ReturnType<typeof createDemo>
