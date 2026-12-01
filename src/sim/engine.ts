import { mulberry32 } from './rng'
import { SCENARIOS, targets, type ScenarioId } from './scenarios'
import { countsAsBlightHour, riskForHours, DRY_SOIL_THRESHOLD, LOW_EC_THRESHOLD, HEAT_THRESHOLD_C, type Risk } from './risk'
export type SmsKey = 'allClear' | 'blightWatch' | 'blightHigh' | 'blightClear' | 'drySoil' | 'lowNutrients' | 'heat' | 'status' | 'help'
export type ActionKey = 'vents' | 'sprayed' | 'irrigation' | 'fertiliser' | 'recovered'
export type Params = Record<string, string | number>
export interface SimEvent { id: number; time: number; type: 'sms' | 'action'; key: SmsKey | ActionKey; risk: Risk; params: Params }
export interface HourCell { time: number; counted: boolean; temp: number; humidity: number }
export interface Sample { time: number; temp: number; humidity: number; soil: number; ec: number }
export interface SimState {
  scenario: ScenarioId; time: number; elapsed: number; airTempC: number; humidityPct: number
  soilMoisturePct: number; soilEcMsCm: number; ventsOpen: boolean; sprayedAt: number | null
  coolHumidHours: number; risk: Risk; events: SimEvent[]; hours: HourCell[]; history: Sample[]
  irrigating: boolean; protectedCrop: boolean; finished: boolean
}
const DAY = 1440
export class Simulator {
  state: SimState
  private random: () => number
  private id = 0
  private sent = new Set<string>()
  private tempSum = 0
  private humiditySum = 0
  private samples = 0
  constructor(scenario: ScenarioId = 'calm') {
    const config = SCENARIOS[scenario]
    this.random = mulberry32(config.seed)
    const values = targets(scenario, 0), time = Date.UTC(2026, 11, 1, config.startHour)
    this.state = {
      scenario, time, elapsed: 0, airTempC: values.temp, humidityPct: values.humidity,
      soilMoisturePct: values.soil, soilEcMsCm: values.ec, ventsOpen: false, sprayedAt: null,
      coolHumidHours: 0, risk: 'LOW', events: [], hours: [], history: [],
      irrigating: false, protectedCrop: false, finished: false,
    }
    // Simulated pre-roll gives all charts a full 48-hour context on load.
    for (let h = -48; h <= 0; h++) this.state.history.push({ time: time + h * 3600000,
      temp: values.temp + Math.sin(h / 4) * 2, humidity: values.humidity + Math.sin(h / 5) * 3,
      soil: values.soil + Math.sin(h / 8), ec: values.ec + Math.sin(h / 8) * 0.05 })
    for (let h = -23; h <= 0; h++) this.state.hours.push({ time: time + h * 3600000, counted: false, temp: 22, humidity: 65 })
  }
  private emit(key: SmsKey | ActionKey, type: 'sms' | 'action' = 'sms', risk: Risk = this.state.risk) {
    if (this.sent.has(key)) return
    this.sent.add(key)
    this.state.events.push({ id: ++this.id, key, type, risk, time: this.state.time, params: this.params() })
  }
  params(): Params {
    const s = this.state
    return { t: s.airTempC.toFixed(1), rh: Math.round(s.humidityPct), soil: Math.round(s.soilMoisturePct),
      ec: s.soilEcMsCm.toFixed(1), h: s.coolHumidHours, risk: s.risk,
      riskSw: { LOW: 'CHINI', WATCH: 'TAHADHARI', HIGH: 'JUU' }[s.risk] }
  }
  step(minutes = 1): SimState {
    for (let i = 0; i < minutes && !this.state.finished; i++) this.minute()
    return this.state
  }
  private minute() {
    const s = this.state
    s.elapsed++
    s.time += 60000
    const v = targets(s.scenario, s.elapsed), noise = this.random() - 0.5
    s.airTempC = v.temp + noise * 0.12
    s.humidityPct = Math.min(100, Math.max(0, v.humidity + noise * 0.3))
    s.soilMoisturePct = v.soil + noise * 0.1
    s.soilEcMsCm = v.ec + noise * 0.006
    this.tempSum += s.airTempC
    this.humiditySum += s.humidityPct
    this.samples++
    // Buckets close at :40 in the night script. Only complete 60-minute means count.
    const offset = s.scenario === 'blight' ? 20 : 0
    if ((s.elapsed + offset) % 60 === 0) {
      const temp = this.tempSum / this.samples, humidity = this.humiditySum / this.samples
      s.hours.push({ time: s.time, counted: this.samples === 60 && countsAsBlightHour(temp, humidity), temp, humidity })
      s.hours = s.hours.filter(h => h.time > s.time - DAY * 60000).slice(-24)
      this.tempSum = this.humiditySum = this.samples = 0
    }
    s.coolHumidHours = s.hours.filter(h => h.counted && h.time > s.time - DAY * 60000).length
    if (s.scenario === 'blight') {
      if (s.elapsed >= 13 * 60 && !s.ventsOpen) { s.ventsOpen = true; this.emit('vents', 'action') }
      if (s.elapsed >= 15 * 60 + 40 && !s.sprayedAt) { s.sprayedAt = s.time; this.emit('sprayed', 'action') }
      if (s.elapsed >= 17 * 60 && s.sprayedAt && s.humidityPct < 80) s.protectedCrop = true
    }
    s.risk = riskForHours(s.coolHumidHours, s.protectedCrop)
    if (s.scenario === 'calm' && s.elapsed === 1) this.emit('allClear')
    if (s.risk === 'WATCH') this.emit('blightWatch')
    if (s.risk === 'HIGH') this.emit('blightHigh')
    if (s.protectedCrop) this.emit('blightClear')
    if (s.scenario === 'dry') {
      if (s.soilMoisturePct <= DRY_SOIL_THRESHOLD) this.emit('drySoil', 'sms', 'WATCH')
      if (s.elapsed >= 36 * 60 && s.elapsed < 40 * 60) { s.irrigating = true; this.emit('irrigation', 'action') }
      else s.irrigating = false
      if (s.elapsed >= 40 * 60) this.emit('recovered', 'action', 'LOW')
      s.risk = s.soilMoisturePct <= DRY_SOIL_THRESHOLD ? 'WATCH' : 'LOW'
    }
    if (s.scenario === 'nutrients') {
      if (s.soilEcMsCm <= LOW_EC_THRESHOLD) this.emit('lowNutrients', 'sms', 'WATCH')
      if (s.elapsed >= 244 * 60) this.emit('fertiliser', 'action')
      if (s.elapsed >= 264 * 60) this.emit('recovered', 'action', 'LOW')
      s.risk = s.soilEcMsCm <= LOW_EC_THRESHOLD ? 'WATCH' : 'LOW'
    }
    if (s.scenario === 'heat') {
      if (s.airTempC >= HEAT_THRESHOLD_C) this.emit('heat', 'sms', 'HIGH')
      if (s.elapsed >= 2.5 * 60 && !s.ventsOpen) { s.ventsOpen = true; this.emit('vents', 'action') }
      if (s.elapsed >= 4 * 60) this.emit('recovered', 'action', 'LOW')
      s.risk = s.airTempC >= HEAT_THRESHOLD_C ? 'HIGH' : 'LOW'
    }
    if (s.elapsed % 15 === 0) {
      s.history.push({ time: s.time, temp: s.airTempC, humidity: s.humidityPct, soil: s.soilMoisturePct, ec: s.soilEcMsCm })
      s.history = s.history.filter(p => p.time >= s.time - 48 * 3600000)
    }
    // Firmware-style hysteresis clears each cooldown after the condition clears.
    if (s.soilMoisturePct > DRY_SOIL_THRESHOLD + 2) this.sent.delete('drySoil')
    if (s.soilEcMsCm > LOW_EC_THRESHOLD + 0.1) this.sent.delete('lowNutrients')
    if (s.airTempC < HEAT_THRESHOLD_C - 1) this.sent.delete('heat')
    s.finished = s.elapsed >= SCENARIOS[s.scenario].duration
  }
}
