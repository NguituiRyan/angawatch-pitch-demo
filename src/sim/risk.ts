export type Risk = 'LOW' | 'WATCH' | 'HIGH'
// Field-calibratable thresholds, illustrative values for this simulated farm.
export const HUMIDITY_THRESHOLD = 90
export const MIN_BLIGHT_TEMP_C = 10
export const MAX_BLIGHT_TEMP_C = 26
export const WATCH_HOURS = 6
export const HIGH_HOURS = 10
export const DRY_SOIL_THRESHOLD = 25
export const LOW_EC_THRESHOLD = 1.2
export const HEAT_THRESHOLD_C = 35
export const VENTILATION_DROP_PCT = 15
export function countsAsBlightHour(temp: number, humidity: number): boolean {
  return humidity >= HUMIDITY_THRESHOLD && temp >= MIN_BLIGHT_TEMP_C && temp <= MAX_BLIGHT_TEMP_C
}
export function riskForHours(hours: number, protectedCrop = false): Risk {
  if (protectedCrop) return 'LOW'
  return hours >= HIGH_HOURS ? 'HIGH' : hours >= WATCH_HOURS ? 'WATCH' : 'LOW'
}
