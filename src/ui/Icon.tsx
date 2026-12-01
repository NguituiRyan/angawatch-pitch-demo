import type { CSSProperties } from 'react'
export type IconName = 'sun' | 'moon' | 'drop' | 'leaf' | 'thermo' | 'signal' | 'expand' | 'play' | 'pause' | 'reset' | 'check' | 'sms' | 'sensor' | 'chip' | 'wind' | 'close' | 'arrow' | 'eye' | 'soil'
const paths: Record<IconName, React.ReactNode> = {
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></>,
  moon: <path d="M20.8 13.1A9 9 0 0 1 10.9 3.2 9 9 0 1 0 20.8 13.1Z"/>,
  drop: <path d="M12 3C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-12Zm-3 12a3 3 0 0 0 3 3"/>,
  leaf: <><path d="M20 3c1 10-2 17-10 17-9 0-10-13 10-17Z"/><path d="m5 22 10-13M9 17l-1-5m4 2 5 1"/></>,
  thermo: <><path d="M9 14V5a3 3 0 0 1 6 0v9a5 5 0 1 1-6 0Z"/><path d="M12 8v10m5-12h3m-3 4h3"/></>,
  signal: <><path d="M3 18v3m5-7v7m5-12v12m5-17v17" strokeWidth="3"/></>,
  expand: <path d="M8 3H3v5m13-5h5v5M3 16v5h5m8 0h5v-5"/>,
  play: <path d="m9 5 11 7-11 7Z" fill="currentColor" stroke="none"/>,
  pause: <><path d="M8 5v14m8-14v14" strokeWidth="4"/></>,
  reset: <><path d="M3 10a9 9 0 1 1 2 8M3 3v7h7"/></>,
  check: <path d="m5 12 4 4L19 6"/>,
  sms: <><path d="M5 3h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H9l-6 3V5a2 2 0 0 1 2-2Z"/><path d="M7 8h10M7 12h7"/></>,
  sensor: <><circle cx="12" cy="12" r="2"/><path d="M7 7a7 7 0 0 0 0 10m10-10a7 7 0 0 1 0 10M4 4a11 11 0 0 0 0 16M20 4a11 11 0 0 1 0 16"/></>,
  chip: <><rect x="6" y="6" width="12" height="12" rx="3"/><path d="M9 1v5m6-5v5M9 18v5m6-5v5M1 9h5m-5 6h5m12-6h5m-5 6h5"/><path d="M10 10h4v4h-4Z"/></>,
  wind: <><path d="M3 8h12a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h6a3 3 0 1 1-3 3"/></>,
  close: <path d="m6 6 12 12M6 18 18 6"/>,
  arrow: <path d="M4 12h16m-6-6 6 6-6 6"/>,
  eye: <><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
  soil: <><path d="M3 9h18M5 14h2m4 0h2m4 0h2M3 19h3m4 0h3m4 0h4M12 9V3m-4 1 4 3 4-3"/></>,
}
export function Icon({ name, size = 20, style, className = '' }: { name: IconName; size?: number; style?: CSSProperties; className?: string }) {
  return <svg className={className} style={style} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>
}
