import { t, type Language, type UiKey } from '../i18n'
import type { Sample, SimState } from '../sim/engine'
import { Sparkline } from './Sparkline'
import { Icon, type IconName } from './Icon'
const configs: { key: keyof Omit<Sample, 'time'>; label: UiKey; icon: IconName; color: string; unit: string; band: [number, number]; domain: [number, number] }[] = [
  { key: 'temp', label: 'air', icon: 'thermo', color: '#006A62', unit: '°C', band: [18, 28], domain: [10, 40] },
  { key: 'humidity', label: 'humidity', icon: 'drop', color: '#4C7027', unit: '%', band: [55, 80], domain: [40, 100] },
  { key: 'soil', label: 'soil', icon: 'soil', color: '#3C8DBC', unit: '%', band: [35, 55], domain: [10, 65] },
  { key: 'ec', label: 'ec', icon: 'leaf', color: '#8A6440', unit: 'mS/cm', band: [1.5, 2.5], domain: [0, 3] },
]
export function Readings({ state, lang }: { state: SimState; lang: Language }) {
  const current: Sample = { time: state.time, temp: state.airTempC, humidity: state.humidityPct, soil: state.soilMoisturePct, ec: state.soilEcMsCm }
  return <section className="readings" aria-label={t(lang, 'last48')}>{configs.map(config => {
    const values = [...state.history.map(s => s[config.key]), current[config.key]]
    const delta = current[config.key] - (state.history[state.history.length - 5]?.[config.key] ?? current[config.key])
    return <article className="reading-tile" key={config.key} style={{ '--reading-color': config.color } as React.CSSProperties}>
      <div className="reading-label"><Icon name={config.icon} size={13}/><span>{t(lang, config.label)}</span></div>
      <div className="reading-value"><b>{config.key === 'humidity' || config.key === 'soil' ? Math.round(current[config.key]) : current[config.key].toFixed(1)}</b><span>{config.unit}</span><small title={t(lang, 'last48')}>{delta >= 0 ? '↗' : '↘'}{Math.abs(delta).toFixed(1)}</small></div>
      <Sparkline values={values} band={config.band} domain={config.domain} color={config.color} label={t(lang, config.label) + ', ' + t(lang, 'last48') + ', ' + t(lang, 'normal')}/>
      <span className={config.key === 'ec' ? 'addon-tag' : 'chart-period'}>{t(lang, config.key === 'ec' ? 'addon' : 'last48')}</span>
    </article>
  })}</section>
}
