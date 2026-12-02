// Procedural sound design (Web Audio): no files, no licences. Quiet by default; M toggles.
let ctx: AudioContext | null = null
let master: GainNode | null = null
let noise: AudioBuffer | null = null
let muted = false

export function audioUnlock() {
  if (ctx) { if (ctx.state === 'suspended') void ctx.resume(); return }
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
  if (!AC) return
  ctx = new AC()
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5
  const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 4
  master.connect(comp).connect(ctx.destination)
  noise = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
  const d = noise.getChannelData(0)
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1
}
export function toggleMute() { muted = !muted; if (master && ctx) master.gain.setTargetAtTime(muted ? 0 : 0.5, ctx.currentTime, 0.05); return muted }
export function setSuspended(on: boolean) { if (!master || !ctx) return; master.gain.setTargetAtTime(on || muted ? 0 : 0.5, ctx.currentTime, 0.05) }
let quiet = false
/** Silences everything while the controller fast-forwards a beat (jumping back or to a beat). */
export function setQuiet(on: boolean) { quiet = on }
const ready = () => !!(ctx && master && noise && !muted && !quiet)

function env(g: GainNode, t0: number, a: number, peak: number, hold: number, r: number) {
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(peak, t0 + a)
  g.gain.setValueAtTime(peak, t0 + a + hold)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + a + hold + r)
}
/** Air moving past the camera: band-passed noise that sweeps up and back down. */
export function whoosh(dur = 1.4, vol = 0.5, f0 = 260, f1 = 2400) {
  if (!ready()) return
  const c = ctx!, t = c.currentTime
  const src = c.createBufferSource(); src.buffer = noise
  const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 0.9
  bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur * 0.55); bp.frequency.exponentialRampToValueAtTime(f0 * 1.2, t + dur)
  const g = c.createGain(); env(g, t, dur * 0.45, vol, 0, dur * 0.55)
  const pan = c.createStereoPanner(); pan.pan.setValueAtTime(-0.6, t); pan.pan.linearRampToValueAtTime(0.6, t + dur)
  src.connect(bp).connect(g).connect(pan).connect(master!)
  src.start(t, Math.random() * 1.2, dur + 0.1)
}
/** Low thump for cuts and big reveals. */
export function impact(vol = 0.7) {
  if (!ready()) return
  const c = ctx!, t = c.currentTime
  const o = c.createOscillator(); o.type = 'sine'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.5)
  const g = c.createGain(); env(g, t, 0.01, vol, 0.05, 0.9)
  o.connect(g).connect(master!); o.start(t); o.stop(t + 1.1)
  const n = c.createBufferSource(); n.buffer = noise
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900
  const gn = c.createGain(); env(gn, t, 0.005, vol * 0.35, 0, 0.25)
  n.connect(lp).connect(gn).connect(master!); n.start(t, 0.3, 0.4)
}
/** Tape-rewind: a falling pitch warble with chatter. */
export function rewind(dur = 2.2) {
  if (!ready()) return
  const c = ctx!, t = c.currentTime
  const o = c.createOscillator(); o.type = 'sawtooth'
  o.frequency.setValueAtTime(900, t); o.frequency.exponentialRampToValueAtTime(160, t + dur)
  const lfo = c.createOscillator(); lfo.frequency.value = 18; const lg = c.createGain(); lg.gain.value = 60; lfo.connect(lg).connect(o.frequency)
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1800
  const g = c.createGain(); env(g, t, 0.08, 0.09, dur - 0.4, 0.3)
  o.connect(lp).connect(g).connect(master!); o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1)
  whoosh(dur, 0.35, 1800, 300)
}
/** Soft glassy tick, one per blight hour. */
export function tick(i = 0, warn = 0) {
  if (!ready()) return
  const c = ctx!, t = c.currentTime
  const o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = warn > 1 ? 520 : warn > 0 ? 700 : 880 + i * 30
  const g = c.createGain(); env(g, t, 0.004, 0.16, 0, 0.16)
  o.connect(g).connect(master!); o.start(t); o.stop(t + 0.25)
}
/** Two-tone alert for HIGH risk. */
export function alert() {
  if (!ready()) return
  const c = ctx!, t = c.currentTime
  ;[0, 0.18].forEach((dt, k) => {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = k ? 660 : 880
    const g = c.createGain(); env(g, t + dt, 0.01, 0.22, 0.08, 0.3)
    o.connect(g).connect(master!); o.start(t + dt); o.stop(t + dt + 0.5)
  })
}
/** Phone vibrating on a table: two buzz bursts. */
export function buzz() {
  if (!ready()) return
  const c = ctx!, t = c.currentTime
  ;[0, 0.55].forEach((dt) => {
    const o = c.createOscillator(); o.type = 'square'; o.frequency.value = 150
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 420
    const g = c.createGain(); env(g, t + dt, 0.02, 0.22, 0.32, 0.06)
    o.connect(lp).connect(g).connect(master!); o.start(t + dt); o.stop(t + dt + 0.45)
  })
}
/** Gentle chime for reveals (pitch steps up with i). */
export function chime(i = 0, vol = 0.12) {
  if (!ready()) return
  const c = ctx!, t = c.currentTime
  const notes = [523.25, 587.33, 659.25, 783.99, 880, 987.77, 1046.5]
  const f = notes[i % notes.length]
  ;[1, 2.01].forEach((m, k) => {
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f * m
    const g = c.createGain(); env(g, t, 0.006, k ? vol * 0.25 : vol, 0, 1.2)
    o.connect(g).connect(master!); o.start(t); o.stop(t + 1.3)
  })
}
/** Rising noise into a reveal. */
export function riser(dur = 1.6) {
  if (!ready()) return
  const c = ctx!, t = c.currentTime
  const src = c.createBufferSource(); src.buffer = noise
  const hp = c.createBiquadFilter(); hp.type = 'bandpass'; hp.Q.value = 2
  hp.frequency.setValueAtTime(300, t); hp.frequency.exponentialRampToValueAtTime(5000, t + dur)
  const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.08)
  src.connect(hp).connect(g).connect(master!); src.start(t, 0.5, dur + 0.1)
}
