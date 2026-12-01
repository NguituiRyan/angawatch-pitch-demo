import { useCallback, useEffect, useRef, useState } from 'react'
import { Greenhouse } from './three/Greenhouse'
import { TopBar } from './ui/TopBar'
import { Phone } from './ui/Phone'
import { SmsSpotlight } from './ui/SmsSpotlight'
import { BlightClock } from './ui/BlightClock'
import { Readings } from './ui/Readings'
import { ScenarioDock } from './ui/ScenarioDock'
import { HowItDecides } from './ui/HowItDecides'
import { AlertLog } from './ui/AlertLog'
import { Footer } from './ui/Footer'
import { Icon } from './ui/Icon'
import { useSim } from './state/useSim'
import { t, interpolate, riskWord, type Language, type UiKey } from './i18n'
import type { ScenarioId } from './sim/scenarios'
import type { SimState } from './sim/engine'
export default function App() {
  const sim = useSim(), { state } = sim
  const [lang, setLang] = useState<Language>('EN')
  const [presenter, setPresenter] = useState(false)
  const [spotlights, setSpotlights] = useState(true)
  const [cursorQuiet, setCursorQuiet] = useState(false)
  const [diseased, setDiseased] = useState(false)
  const [rewound, setRewound] = useState(false)
  const resumeAfterWhatIf = useRef(false)
  const counterfactual = useRef<SimState>(state)
  counterfactual.current = { ...state, time: state.time + 3 * 86400000, humidityPct: 96, ventsOpen: false, sprayedAt: null, protectedCrop: false, coolHumidHours: 10, risk: 'HIGH' }
  const display = diseased ? counterfactual.current : state
  useEffect(() => {
    if (!rewound) return
    const timer = setTimeout(() => setRewound(false), 4500)
    return () => clearTimeout(timer)
  }, [rewound])
  const toggleLanguage = useCallback(() => setLang(l => l === 'EN' ? 'SW' : 'EN'), [])
  const togglePresenter = useCallback(() => setPresenter(p => !p), [])
  const fullscreen = useCallback(() => {
    if (document.fullscreenElement) { void document.exitFullscreen().catch(() => {}) }
    else if (document.documentElement.requestFullscreen) { void document.documentElement.requestFullscreen().catch(() => {}) }
  }, [])
  const canWhatIf = state.scenario === 'blight' && state.events.some(e => e.key === 'blightHigh')
  const whatIf = useCallback(() => {
    if (!canWhatIf) return
    if (!diseased) {
      resumeAfterWhatIf.current = !sim.paused
      if (!sim.paused) sim.togglePaused()
      setDiseased(true); setRewound(false)
    } else {
      setDiseased(false); setRewound(true)
      if (resumeAfterWhatIf.current && sim.paused) sim.togglePaused()
    }
  }, [canWhatIf, diseased, sim.paused, sim.togglePaused])
  useEffect(() => {
    if (state.elapsed === 0) { setDiseased(false); setRewound(false); resumeAfterWhatIf.current = false }
  }, [state.elapsed])
  useEffect(() => { document.documentElement.lang = lang === 'EN' ? 'en' : 'sw' }, [lang])
  useEffect(() => {
    const handle = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.altKey || event.metaKey || event.repeat) return
      if (event.target instanceof HTMLElement && (event.target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(event.target.tagName))) return
      const key = event.key.toLowerCase()
      if ('12345'.includes(key) && key.length === 1) {
        event.preventDefault(); sim.choose((['calm', 'blight', 'dry', 'nutrients', 'heat'] as ScenarioId[])[Number(key) - 1])
      } else if (key === ' ') { event.preventDefault(); sim.togglePaused() }
      else if (key === 'r') sim.reset()
      else if (key === 'l') toggleLanguage()
      else if (key === 'p') togglePresenter()
      else if (key === 's') setSpotlights(on => !on)
      else if (key === 'f') fullscreen()
      else if (key === 'x') whatIf()
      else if (key === 'escape') setPresenter(false)
    }
    window.addEventListener('keydown', handle)
    return () => window.removeEventListener('keydown', handle)
  }, [sim.choose, sim.reset, sim.togglePaused, toggleLanguage, togglePresenter, fullscreen, whatIf])
  useEffect(() => {
    if (!presenter) { setCursorQuiet(false); return }
    let timer: ReturnType<typeof setTimeout>
    const move = () => { setCursorQuiet(false); clearTimeout(timer); timer = setTimeout(() => setCursorQuiet(true), 1800) }
    move(); window.addEventListener('pointermove', move)
    return () => { clearTimeout(timer); window.removeEventListener('pointermove', move) }
  }, [presenter])
  const reason: UiKey = diseased ? 'reason' : state.protectedCrop ? 'protected' : state.scenario === 'dry' && state.risk !== 'LOW' ? 'dryReason' :
    state.scenario === 'nutrients' && state.risk !== 'LOW' ? 'nutrientReason' : state.scenario === 'heat' && state.risk !== 'LOW' ? 'heatReason' :
    state.coolHumidHours > 0 ? 'reason' : 'healthy'
  const spotlightMessage = [...sim.messages].reverse().find(message => !message.outgoing)
  const action = [...state.events].reverse().find(e => e.type === 'action')
  const stages: { label: UiKey; active: boolean }[] = [
    { label: 'stageDay', active: state.elapsed >= 0 }, { label: 'stageDamp', active: state.humidityPct >= 90 || state.coolHumidHours > 0 },
    { label: 'stageWatch', active: state.events.some(e => e.key === 'blightWatch') }, { label: 'stageHigh', active: canWhatIf },
    { label: 'stageVents', active: state.ventsOpen }, { label: 'stageSafe', active: state.protectedCrop },
  ]
  return <div className={'app ' + (presenter ? 'presenter ' : '') + (cursorQuiet ? 'quiet-cursor' : '')}>
    <TopBar lang={lang} state={display} onLanguage={toggleLanguage} onFullscreen={fullscreen}/>
    <main className="console">
      <section className={'greenhouse-card card ' + (diseased ? 'crop-lost' : '')}>
        <div className="scene-area">
          <Greenhouse simRef={diseased ? counterfactual : sim.simRef} lang={lang} smsPulse={sim.smsPulse} highPulse={sim.messages.filter(message => message.key === 'blightHigh').length} diseased={diseased} paused={sim.paused} presenter={presenter}/>
          <SmsSpotlight message={spotlightMessage} lang={lang} enabled={spotlights} presenter={presenter}/>
          <div className="view-top"><div className="risk-group"><div className={'risk-badge risk-' + display.risk}><span/>{riskWord(lang, display.risk)}<Icon name={display.risk === 'LOW' ? 'check' : 'eye'} size={13}/></div><p>{interpolate(t(lang, reason), { h: display.coolHumidHours })}</p></div><div className="tunnel-tag"><Icon name="leaf" size={15}/>{t(lang, 'tunnel')}<span>8 × 15 m</span></div></div>
          <div className="scene-wordmark"><span className="live-dot"/>{t(lang, 'live')}<span>·</span><Icon name="sun" size={13}/>{t(lang, 'solar')}</div>
          <span className="drag-hint"><Icon name="eye" size={13}/>{t(lang, 'drag')}</span>
          {action && !diseased && !rewound && <div className="action-toast" key={action.id}><Icon name={action.key === 'vents' ? 'wind' : 'check'} size={18}/><span>{t(lang, action.key as UiKey)}</span><b>{new Date(action.time).toISOString().slice(11, 16)}</b></div>}
          {state.scenario === 'nutrients' && <div className="calcium-note">{t(lang, 'calcium')}</div>}
          {(diseased || rewound) && <div className={'what-if-caption ' + (diseased ? 'lost' : 'saved')}><Icon name={diseased ? 'leaf' : 'check'} size={20}/>{t(lang, diseased ? 'lost' : 'saved')}</div>}
          {canWhatIf && <button className="what-if-button" onClick={whatIf}><kbd>X</kbd>{t(lang, diseased ? 'rewind' : 'whatIf')}</button>}
        </div>
        {state.scenario === 'blight' && <div className="story-progress" aria-label={t(lang, 'story')}>{stages.map(stage => <span key={stage.label} className={stage.active ? 'reached' : ''}><i/>{t(lang, stage.label)}</span>)}</div>}
        <BlightClock state={display} lang={lang}/>
      </section>
      <aside className="right-column"><div className="right-top"><Phone lang={lang} sim={sim}/><ScenarioDock lang={lang} sim={sim} onPresenter={togglePresenter}/></div><Readings state={display} lang={lang}/></aside>
    </main>
    <div className="support-row"><HowItDecides lang={lang}/><AlertLog state={state} lang={lang}/></div>
    <div className="bottom-line"><span className="keyboard-hint">{t(lang, 'keyHint')}</span><span className="sim-status"><i className={sim.paused ? 'paused' : ''}/>{t(lang, state.finished ? 'complete' : sim.paused ? 'paused' : 'running')}{['dry', 'nutrients'].includes(state.scenario) && <small> · {t(lang, 'accelerated')}</small>}</span></div>
    <Footer lang={lang}/>
    {presenter && <button className="exit-presenter" onClick={togglePresenter}><Icon name="close" size={15}/>{t(lang, 'exitPresenter')}<kbd>P</kbd></button>}
  </div>
}
