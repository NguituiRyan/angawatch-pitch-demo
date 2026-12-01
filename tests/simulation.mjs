import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const ts = require('typescript')
const cache = new Map()
function load(file) {
  file = path.resolve(file)
  if (cache.has(file)) return cache.get(file).exports
  const mod = { exports: {} }; cache.set(file, mod)
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  new Function('require', 'module', 'exports', code)(name => name.startsWith('.') ? load(path.resolve(path.dirname(file), name + '.ts')) : require(name), mod, mod.exports)
  return mod.exports
}
const { Simulator } = load('src/sim/engine.ts')
const risk = load('src/sim/risk.ts')
const { SCENARIOS } = load('src/sim/scenarios.ts')
const { sms, riskWord, t } = load('src/i18n.ts')
assert.equal(risk.countsAsBlightHour(10, 90), true)
assert.equal(risk.countsAsBlightHour(26, 90), true)
for (const [temp, rh] of [[9.9, 95], [26.1, 95], [20, 89.9]]) assert.equal(risk.countsAsBlightHour(temp, rh), false)
for (const [hours, value] of [[0,'LOW'], [5,'LOW'], [6,'WATCH'], [9,'WATCH'], [10,'HIGH']]) assert.equal(risk.riskForHours(hours), value)
assert.equal(risk.riskForHours(10, true), 'LOW')
for (const id of Object.keys(SCENARIOS)) {
  const a = new Simulator(id), b = new Simulator(id)
  a.step(SCENARIOS[id].duration); b.step(SCENARIOS[id].duration)
  assert.deepEqual(a.state, b.state, id + ' must be deterministic')
  assert.equal(a.state.finished, true)
  assert.ok(a.state.hours.length <= 24)
  assert.ok(a.state.history.every(p => p.time >= a.state.time - 48 * 3600000))
  const expected = { calm: ['allClear'], blight: ['blightWatch','blightHigh','vents','sprayed','blightClear'], dry: ['drySoil','irrigation','recovered'], nutrients: ['lowNutrients','fertiliser','recovered'], heat: ['heat','vents','recovered'] }[id]
  assert.deepEqual(a.state.events.map(e => e.key), expected, id + ' event order and cooldown')
  assert.equal(a.state.risk, 'LOW', id + ' recovers to LOW')
  if (id === 'blight') {
    const at = Object.fromEntries(a.state.events.map(e => [e.key, new Date(e.time).toISOString().slice(11,16)]))
    assert.deepEqual(at, { blightWatch:'01:40', blightHigh:'05:40', vents:'06:00', sprayed:'08:40', blightClear:'10:00' })
    assert.equal(a.state.protectedCrop, true)
  }
  console.log(id + ': ' + a.state.events.map(e => e.key + ' ' + new Date(e.time).toISOString().slice(11,16)).join(' > '))
}
const night = new Simulator('blight')
night.step(12 * 60 + 40)
assert.equal(night.state.coolHumidHours, 10)
assert.equal(night.state.risk, 'HIGH')
assert.equal(night.state.ventsOpen, false)
const params = night.params()
for (const key of ['allClear','blightWatch','blightHigh','blightClear','drySoil','lowNutrients','heat','status','help']) {
  for (const lang of ['EN','SW']) { const message = sms(lang, key, params); assert.ok(message.length > 30); assert.equal(message.includes('{'), false) }
}
assert.ok(sms('SW','status',params).includes('JUU'))
assert.equal(riskWord('SW','WATCH'),'TAHADHARI')
assert.equal(t('SW','soil'),'Unyevu wa udongo')
const keys = Object.keys(cache.get(path.resolve('src/i18n.ts')).exports)
assert.ok(keys.includes('sms'))
const before = JSON.stringify(night.state)
sms('SW', 'blightHigh', params); sms('EN', 'blightHigh', params)
assert.equal(JSON.stringify(night.state), before, 'translation cannot mutate the simulation')
console.log('PASS: five full stories, boundary conditions, deterministic replay, cooldowns and bilingual rendering.')
