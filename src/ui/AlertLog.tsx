import { riskWord, t, timeLabel, type Language, type UiKey } from '../i18n'
import type { SimState } from '../sim/engine'
import { Icon } from './Icon'
export function AlertLog({ state, lang }: { state: SimState; lang: Language }) {
  const events = [...state.events].filter(e => e.type === 'sms').reverse()
  return <section className="alert-log card"><div className="log-heading"><h2>{t(lang, 'alertLog')}</h2><span>{String(events.length).padStart(2, '0')}</span></div><div className="log-list" role="log">{events.length === 0 ? <p className="quiet-log"><Icon name="check" size={16}/>{t(lang, 'noAlerts')}</p> : events.map(event => <div className="log-row" key={event.id}><span>{timeLabel(event.time)}</span><Icon name={event.key === 'blightClear' || event.key === 'allClear' ? 'check' : 'sms'} size={13}/><b>{t(lang, event.key as UiKey)}</b><span className="log-tunnel">{t(lang, 'tunnel')}</span><span className={'log-risk risk-' + event.risk}>{riskWord(lang, event.risk)}</span><small>SMS · {lang}</small></div>)}</div></section>
}
