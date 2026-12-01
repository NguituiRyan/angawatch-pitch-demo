import { useId } from 'react'
export function Sparkline({ values, band, domain, color, label }: { values: number[]; band: [number, number]; domain: [number, number]; color: string; label: string }) {
  const id = useId().replace(/:/g, '')
  const y = (n: number) => 39 - Math.min(1, Math.max(0, (n - domain[0]) / (domain[1] - domain[0]))) * 34
  const coords = values.map((n, i) => [(i / Math.max(1, values.length - 1)) * 180, y(n)])
  const path = coords.map(([x, yy], i) => (i ? 'L' : 'M') + x.toFixed(1) + ',' + yy.toFixed(1)).join(' ')
  const last = coords[coords.length - 1] ?? [180, 20]
  return <svg className="sparkline" viewBox="0 0 184 44" preserveAspectRatio="none" role="img" aria-label={label}>
    <defs><linearGradient id={id} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".14"/><stop offset="100%" stopColor={color} stopOpacity="0"/></linearGradient></defs>
    <rect x="0" width="184" y={y(band[1])} height={Math.max(1, y(band[0]) - y(band[1]))} fill={color} opacity=".07"/>
    <path d={path + 'L180,44L0,44Z'} fill={'url(#' + id + ')'}/>
    <path d={path} fill="none" stroke={color} strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round"/>
    <circle cx={last[0]} cy={last[1]} r="2.5" fill={color}/>
  </svg>
}
