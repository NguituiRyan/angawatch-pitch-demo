import { t, type Language, type UiKey } from '../i18n'
import type { ScenarioId } from '../sim/scenarios'
import type { SimController, Speed } from '../state/useSim'
import { Icon, type IconName } from './Icon'
const scenarios: { id: ScenarioId; label: UiKey; sub: UiKey; icon: IconName }[] = [
  { id: 'calm', label: 'calm', sub: 'calmSub', icon: 'sun' },
  { id: 'blight', label: 'blight', sub: 'blightSub', icon: 'moon' },
  { id: 'dry', label: 'dry', sub: 'drySub', icon: 'drop' },
  { id: 'nutrients', label: 'nutrients', sub: 'nutrientsSub', icon: 'leaf' },
  { id: 'heat', label: 'heat', sub: 'heatSub', icon: 'thermo' },
]
export function ScenarioDock({ lang, sim, onPresenter }: { lang: Language; sim: SimController; onPresenter: () => void }) {
  return <section className="scenario-dock"><div className="dock-heading"><h2>{t(lang, 'scenarios')}</h2><p>{t(lang, 'scenarioHint')}</p></div>
    <div className="scenario-buttons">{scenarios.map((item, index) => <button key={item.id} className={'scenario-button ' + (sim.state.scenario === item.id ? 'selected' : '')} aria-pressed={sim.state.scenario === item.id} onClick={() => sim.choose(item.id)}><span className="scenario-icon"><Icon name={item.icon} size={18}/></span><span><b>{t(lang, item.label)}</b><small>{t(lang, item.sub)}</small></span><kbd>{index + 1}</kbd></button>)}</div>
    <div className="speed-control"><span>{t(lang, 'speed')}</span><div>{([3, 1.5, 0.6] as Speed[]).map((value, index) => <button key={value} aria-pressed={sim.speed === value} onClick={() => sim.changeSpeed(value)} title={'1h / ' + value + 's'}>{t(lang, (['slow', 'normalSpeed', 'fast'] as const)[index])}</button>)}</div></div>
    <div className="transport"><button onClick={sim.togglePaused} title="Space"><Icon name={sim.paused ? 'play' : 'pause'} size={13}/>{t(lang, sim.paused ? 'play' : 'pause')}</button><button onClick={sim.reset} title="R"><Icon name="reset" size={13}/>{t(lang, 'reset')} <kbd>R</kbd></button></div>
    <button className="presenter-button" onClick={onPresenter}><Icon name="expand" size={13}/>{t(lang, 'presenter')}<kbd>P</kbd></button>
  </section>
}
