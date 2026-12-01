import { t, timeLabel, dayLabel, type Language } from '../i18n'
import type { SimState } from '../sim/engine'
import { Icon } from './Icon'
export function TopBar({ lang, state, onLanguage, onFullscreen }: { lang: Language; state: SimState; onLanguage: () => void; onFullscreen: () => void }) {
  const hour = new Date(state.time).getUTCHours()
  return <header className="topbar">
    <div className="brand"><img src="/lockup-green.png" alt="AngaWatch" /><span>{t(lang, 'intelligence')}</span></div>
    <div className="farm-heading"><div className="farm-chip"><Icon name="leaf" size={15}/>{t(lang, 'farm')}</div><span>{t(lang, 'demo')}</span></div>
    <div className="top-actions">
      <div className="sim-time"><Icon name={hour < 6 || hour >= 18 ? 'moon' : 'sun'} size={23}/><span>{dayLabel(lang, state.time)} <b>{timeLabel(state.time)}</b></span></div>
      <div className="language-switch" aria-label={t(lang, 'language')}><button aria-pressed={lang === 'EN'} onClick={() => lang !== 'EN' && onLanguage()}>EN</button><span>|</span><button aria-pressed={lang === 'SW'} onClick={() => lang !== 'SW' && onLanguage()}>SW</button></div>
      <button className="icon-button fullscreen" onClick={onFullscreen} title={t(lang, 'fullscreen') + ' (F)'} aria-label={t(lang, 'fullscreen')}><Icon name="expand" size={19}/></button>
    </div>
  </header>
}
