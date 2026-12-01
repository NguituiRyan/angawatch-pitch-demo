import { t, timeLabel, type Language } from '../i18n'
import type { SimState } from '../sim/engine'
import { Icon } from './Icon'
export function BlightClock({ state, lang }: { state: SimState; lang: Language }) {
  const count = state.coolHumidHours, fraction = Math.min(count / 10, 1)
  let filled = 0
  return <section className="blight-clock">
    <div className="clock-graphic"><svg viewBox="0 0 100 100" aria-hidden="true"><circle className="ring-track" cx="50" cy="50" r="43"/><circle className={'ring-fill risk-' + state.risk} cx="50" cy="50" r="43" strokeDasharray={270.18} strokeDashoffset={270.18 * (1 - fraction)}/></svg><div><b>{count}</b><span>/ 10</span></div></div>
    <div className="clock-detail"><div className="clock-heading"><h2><Icon name="eye" size={17}/>{t(lang, 'blightClock')}</h2><span>{t(lang, 'humidityRule')}</span></div>
      <div className="hour-cells" role="img" aria-label={count + ' / 10 ' + t(lang, 'counted')}>
        {state.hours.map((hour, i) => { if (hour.counted) filled++; return <div key={hour.time} title={timeLabel(hour.time) + ': ' + hour.humidity.toFixed(0) + '% RH, ' + hour.temp.toFixed(1) + '°C'} className={'hour-cell ' + (hour.counted ? filled >= 10 ? 'red' : filled >= 6 ? 'amber' : 'teal' : '')}><span>{i % 6 === 0 ? timeLabel(hour.time).slice(0, 2) : ''}</span></div> })}
      </div>
      <div className="clock-legend"><span><i/>{t(lang, 'counted')}</span><span><i className="amber"/>{t(lang, 'watchAt')}</span><span><i className="red"/>{t(lang, 'highAt')}</span><b>24h</b></div>
      <p>{t(lang, 'clockCaption')}</p>
    </div>
  </section>
}
