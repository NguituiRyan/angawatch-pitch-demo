import { useCallback, useEffect, useRef, useState } from 'react'
import { Simulator, type Params, type SimState, type SmsKey } from '../sim/engine'
import { SCENARIOS, type ScenarioId } from '../sim/scenarios'
export interface Message { id: string; time: number; key: SmsKey | 'HALI' | 'MSAADA'; params: Params; outgoing?: boolean }
export type Speed = 0.6 | 1.5 | 3
const DWELLS: Record<string, number> = { blightWatch: 5, blightHigh: 8, vents: 5, sprayed: 4, blightClear: 3 }
function snapshot(s: SimState): SimState { return { ...s, events: [...s.events], hours: [...s.hours], history: [...s.history] } }
export function useSim() {
  const [initialEngine] = useState(() => new Simulator())
  const engine = useRef(initialEngine)
  const simRef = useRef(engine.current.state)
  const [state, setState] = useState(() => snapshot(engine.current.state))
  const [messages, setMessages] = useState<Message[]>([])
  const [paused, setPaused] = useState(false)
  const [speed, setSpeed] = useState<Speed>(1.5)
  const [replying, setReplying] = useState(false)
  const pausedRef = useRef(false), speedRef = useRef<Speed>(1.5)
  const startup = useRef(2), dwell = useRef(0), debt = useRef(0), seen = useRef(0), generation = useRef(0)
  const replyTimer = useRef<ReturnType<typeof setTimeout>>()
  const replyBusy = useRef(false), smsSerial = useRef(0)
  const [smsPulse, setSmsPulse] = useState(0)
  const choose = useCallback((id: ScenarioId) => {
    engine.current = new Simulator(id)
    simRef.current = engine.current.state
    generation.current++
    clearTimeout(replyTimer.current)
    replyBusy.current = false
    setReplying(false)
    startup.current = id === 'calm' ? 2 : 0.6
    dwell.current = debt.current = seen.current = 0
    pausedRef.current = false
    setPaused(false)
    setState(snapshot(simRef.current))
    setMessages([])
    setSmsPulse(0)
  }, [])
  const togglePaused = useCallback(() => { pausedRef.current = !pausedRef.current; setPaused(pausedRef.current) }, [])
  const changeSpeed = useCallback((next: Speed) => { speedRef.current = next; setSpeed(next) }, [])
  const reset = useCallback(() => choose(engine.current.state.scenario), [choose])
  const reply = useCallback((key: 'HALI' | 'MSAADA') => {
    if (replyBusy.current) return
    replyBusy.current = true
    const currentGeneration = generation.current, id = ++smsSerial.current
    setMessages(m => [...m, { id: 'farmer-' + id, key, params: {}, time: simRef.current.time, outgoing: true }])
    setReplying(true)
    replyTimer.current = setTimeout(() => {
      if (currentGeneration !== generation.current) return
      setMessages(m => [...m, { id: 'reply-' + id, key: key === 'HALI' ? 'status' : 'help', params: engine.current.params(), time: simRef.current.time }])
      setSmsPulse(p => p + 1)
      replyBusy.current = false
      setReplying(false)
    }, 1200)
  }, [])
  useEffect(() => {
    let frame = 0, previous = performance.now(), lastPaint = 0
    const tick = (now: number) => {
      // Returning from a background tab never skips a story beat.
      const dt = Math.min((now - previous) / 1000, 1)
      previous = now
      if (!pausedRef.current && !document.hidden) {
        if (startup.current > 0) startup.current -= dt
        else if (dwell.current > 0) dwell.current -= dt
        else if (!engine.current.state.finished) {
          debt.current += dt * 60 / speedRef.current * SCENARIOS[simRef.current.scenario].acceleration
          while (debt.current >= 1) {
            engine.current.step()
            debt.current--
            const events = engine.current.state.events
            if (events.length > seen.current) {
              const fresh = events.slice(seen.current)
              seen.current = events.length
              const incoming: Message[] = []
              for (const event of fresh) {
                if (event.type === 'sms') {
                  incoming.push({ id: 'event-' + generation.current + '-' + event.id, key: event.key as SmsKey, params: event.params, time: event.time })
                  setSmsPulse(p => p + 1)
                }
                if (simRef.current.scenario === 'blight') dwell.current = Math.max(dwell.current, DWELLS[event.key] ?? 0)
              }
              if (incoming.length) setMessages(m => [...m, ...incoming])
              if (dwell.current > 0) { debt.current = 0; break }
            }
          }
          simRef.current = engine.current.state
        }
      }
      if (now - lastPaint >= 120) { setState(snapshot(simRef.current)); lastPaint = now }
      frame = requestAnimationFrame(tick)
    }
    const onVisibility = () => { previous = performance.now(); debt.current = 0 }
    document.addEventListener('visibilitychange', onVisibility)
    frame = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(frame); clearTimeout(replyTimer.current); document.removeEventListener('visibilitychange', onVisibility) }
  }, [])
  return { state, simRef, messages, paused, speed, replying, smsPulse, choose, reset, togglePaused, changeSpeed, reply }
}
export type SimController = ReturnType<typeof useSim>
