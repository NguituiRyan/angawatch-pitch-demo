export type ScenarioId = 'calm' | 'blight' | 'dry' | 'nutrients' | 'heat'
export interface Targets { temp: number; humidity: number; soil: number; ec: number }
export interface Scenario { id: ScenarioId; startHour: number; duration: number; acceleration: number; seed: number }
export const SCENARIOS: Record<ScenarioId, Scenario> = {
  calm: { id: 'calm', startHour: 7, duration: 1440, acceleration: 1, seed: 81 },
  blight: { id: 'blight', startHour: 17, duration: 17 * 60, acceleration: 1, seed: 92 },
  dry: { id: 'dry', startHour: 7, duration: 48 * 60, acceleration: 3, seed: 103 },
  nutrients: { id: 'nutrients', startHour: 7, duration: 12 * 1440, acceleration: 18, seed: 114 },
  heat: { id: 'heat', startHour: 12, duration: 6 * 60, acceleration: 0.5, seed: 125 },
}
function curve(x: number, points: readonly (readonly [number, number])[]): number {
  if (x <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const [end, value] = points[i], [start, previous] = points[i - 1]
    if (x <= end) return previous + (value - previous) * ((x - start) / (end - start))
  }
  return points[points.length - 1][1]
}
export function targets(id: ScenarioId, minute: number): Targets {
  const h = minute / 60
  switch (id) {
    case 'blight': return {
      temp: curve(h, [[0, 24], [3, 19], [6, 14], [13, 15], [17, 24]]),
      humidity: curve(h, [[0, 70], [2, 87.5], [2.666, 92.5], [6, 96], [13, 96], [14, 81], [15, 78], [17, 73]]),
      soil: curve(h, [[0, 42], [13, 38], [17, 37]]), ec: 2.0,
    }
    case 'dry': return { temp: 25 + 3 * Math.sin(h / 24 * Math.PI * 2), humidity: 60,
      soil: curve(h, [[0, 42], [34, 19], [36, 19], [40, 43], [48, 41]]), ec: 2.0 }
    case 'nutrients': return { temp: 23 + 3 * Math.sin(h / 24 * Math.PI * 2), humidity: 67,
      soil: 41 + 2 * Math.sin(h / 12), ec: curve(h, [[0, 2.2], [240, 0.9], [244, 0.9], [264, 2.1], [288, 2.0]]) }
    case 'heat': return { temp: curve(h, [[0, 29], [2, 37], [2.5, 37], [4, 29], [6, 27]]),
      humidity: 57, soil: 40 - h / 2, ec: 2.0 }
    default: return { temp: curve(h % 24, [[0, 18], [7, 27], [12, 23], [18, 18], [24, 18]]),
      humidity: 65 + 9 * Math.cos(h / 12 * Math.PI), soil: 44 - (h % 24) / 6, ec: 2.0 }
  }
}
