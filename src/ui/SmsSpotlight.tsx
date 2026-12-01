import { useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { sms, t, timeLabel, riskWord, type Language } from '../i18n'
import type { Message } from '../state/useSim'
import type { SmsKey } from '../sim/engine'
import type { Risk } from '../sim/risk'

interface Props { message?: Message; lang: Language; enabled: boolean; presenter: boolean }
function levelFor(key: Message['key']): Risk {
  if (key === 'blightHigh' || key === 'heat') return 'HIGH'
  if (['blightWatch', 'drySoil', 'lowNutrients'].includes(key)) return 'WATCH'
  return 'LOW'
}
export function SmsSpotlight({ message, lang, enabled, presenter }: Props) {
  const card = useRef<HTMLElement>(null)
  // Language changes only re-render the template, they never restart the five-second timer.
  useLayoutEffect(() => {
    const element = card.current
    if (!element) return
    if (!message || !enabled) {
      const exit = gsap.to(element, { autoAlpha: 0, x: -32, duration: 0.25, ease: 'power2.in' })
      return () => { exit.kill() }
    }
    const timeline = gsap.timeline()
    timeline.fromTo(element, { autoAlpha: 0, x: -48, y: 12 }, { autoAlpha: 1, x: 0, y: 0, duration: 0.45, ease: 'power3.out' })
    if (!presenter) timeline.to(element, { autoAlpha: 0, x: -48, duration: 0.35, ease: 'power2.in' }, '+=5')
    return () => { timeline.kill() }
  }, [message?.id, enabled, presenter])
  const level = message ? levelFor(message.key) : 'LOW'
  return <aside ref={card} className={'sms-spotlight spotlight-' + level} data-message-key={message?.key} aria-hidden={!enabled || !message}>
    <div className="spotlight-heading"><span><strong>AngaWatch</strong><b>{riskWord(lang, level)}</b></span><time>{message && timeLabel(message.time)}</time></div>
    <p className="spotlight-message">{message && sms(lang, message.key as SmsKey, message.params)}</p>
    <div className="spotlight-caption">{t(lang, 'spotlightNetwork')}</div>
  </aside>
}
