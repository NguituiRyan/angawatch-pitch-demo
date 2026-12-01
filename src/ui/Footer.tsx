import { t, type Language } from '../i18n'
export function Footer({ lang }: { lang: Language }) { return <footer><span>{t(lang, 'simulated')}</span><span className="footer-credit">{t(lang, 'latitude')}</span><a href="https://rytrix.co.ke" target="_blank" rel="noopener">Built by Rytrix</a></footer> }
