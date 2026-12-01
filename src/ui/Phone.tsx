import { useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { sms, t, timeLabel, type Language } from '../i18n'
import type { SmsKey } from '../sim/engine'
import type { SimController } from '../state/useSim'
import { Icon } from './Icon'
function scrollNewest(el: HTMLDivElement) {
  el.scrollTop = el.scrollHeight
  const bubble = el.lastElementChild
  if (bubble instanceof HTMLElement && bubble.offsetHeight > el.clientHeight - 8) {
    el.scrollTop += bubble.getBoundingClientRect().top - el.getBoundingClientRect().top - 4
  }
}
export function Phone({ lang, sim }: { lang: Language; sim: SimController }) {
  const body = useRef<HTMLDivElement>(null), thread = useRef<HTMLDivElement>(null)
  const previous = useRef(0)
  useEffect(() => {
    if (sim.smsPulse > 0 && sim.smsPulse !== previous.current && body.current) {
      const tween = gsap.fromTo(body.current, { x: -3 }, { x: 0, duration: 0.08, repeat: 5, yoyo: true, onComplete: () => { gsap.set(body.current, { x: 0 }) } })
      previous.current = sim.smsPulse
      return () => { tween.kill(); gsap.set(body.current, { x: 0 }) }
    }
    previous.current = sim.smsPulse
  }, [sim.smsPulse])
  const lastId = sim.messages[sim.messages.length - 1]?.id
  useLayoutEffect(() => {
    const el = thread.current
    if (!el) return
    scrollNewest(el)
    const bubble = el.lastElementChild
    if (bubble) {
      const tween = gsap.fromTo(bubble, { y: 15, opacity: 0 }, { y: 0, opacity: 1, duration: 0.45, ease: 'power2.out' })
      return () => { tween.kill() }
    }
  }, [lastId])
  useLayoutEffect(() => { const el = thread.current; if (el) scrollNewest(el) }, [lang, sim.replying])
  return <section className="phone-area">
    <div className="phone-label"><Icon name="sms" size={16}/><span>{t(lang, 'farmerPhone')}</span></div>
    <div className="phone" ref={body}>
      <div className="phone-notch"/><div className="phone-screen">
        <div className="phone-status"><b>{timeLabel(sim.state.time)}</b><span>Safaricom <Icon name="signal" size={12}/><span className="battery"/></span></div>
        <div className="phone-contact"><span className="back-chevron">‹</span><span className="contact-avatar"><img src="/mark-green.png" alt=""/></span><div><b>AngaWatch</b><span><span className="tiny-dot"/>{t(lang, 'smsOnly')}</span></div><Icon name="sms" size={18}/></div>
        <div className="sms-thread" ref={thread} role="log" aria-live="polite" aria-label={t(lang, 'messages')}>
          {sim.messages.length === 0 && <div className="empty-thread"><img src="/mark-green.png" alt=""/><b>{t(lang, 'awaiting')}</b><span>{t(lang, 'awaitingSub')}</span></div>}
          {sim.messages.map(message => <div key={message.id} className={'message-wrap ' + (message.outgoing ? 'outgoing' : 'incoming')}>
            <div className={'message ' + (message.key === 'blightHigh' ? 'urgent' : '')}>{message.outgoing ? message.key : sms(lang, message.key as SmsKey, message.params)}</div>
            <div className="message-meta">{timeLabel(message.time)} {!message.outgoing && <><Icon name="check" size={10}/>{t(lang, 'delivered')}</>}</div>
            {!message.outgoing && <div className="gsm-caption">{t(lang, 'gsm')}</div>}
          </div>)}
          {sim.replying && <div className="typing"><i/><i/><i/><span className="sr-only">{t(lang, 'sending')}</span></div>}
        </div>
        <div className="phone-replies"><span>{t(lang, 'reply')}</span><div><button disabled={sim.replying} onClick={() => sim.reply('HALI')}>HALI <small>{t(lang, 'status')}</small></button><button disabled={sim.replying} onClick={() => sim.reply('MSAADA')}>MSAADA <small>{t(lang, 'help')}</small></button></div></div>
        <div className="phone-home"/>
      </div>
    </div>
    <div className="sms-segments">{t(lang, 'smsNote')}</div>
  </section>
}
