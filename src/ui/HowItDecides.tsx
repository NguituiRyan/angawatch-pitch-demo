import { t, type Language } from '../i18n'
import { Icon, type IconName } from './Icon'
export function HowItDecides({ lang }: { lang: Language }) {
  return <section className="how-card card"><div className="how-title"><h2>{t(lang, 'how')}</h2><span>{t(lang, 'separate')}</span></div><div className="how-steps">{(['sense', 'decide', 'alert'] as const).map((step, i) => <div className="how-step" key={step}><span className="step-icon"><Icon name={(['sensor', 'chip', 'sms'] as IconName[])[i]} size={20}/></span><div><b>{t(lang, step)}</b><p>{t(lang, (step + 'Text') as 'senseText' | 'decideText' | 'alertText')}</p></div>{i < 2 && <Icon name="arrow" size={16}/>}</div>)}</div></section>
}
