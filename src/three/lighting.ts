import { MathUtils } from 'three'

/** Continuous daylight envelope. The 05:40 HIGH beat is still moonlit. */
export function daylightAt(time: number): number {
  const date = new Date(time), hour = date.getUTCHours() + date.getUTCMinutes() / 60
  return MathUtils.smoothstep(hour, 5.95, 8) * (1 - MathUtils.smoothstep(hour, 17, 19))
}
export function goldenAt(time: number): number {
  const date = new Date(time), hour = date.getUTCHours() + date.getUTCMinutes() / 60
  return Math.max(Math.exp(-((hour - 6.9) ** 2)), Math.exp(-(((hour - 17.9) / 1.1) ** 2))) * MathUtils.smoothstep(daylightAt(time), 0, 0.2)
}
