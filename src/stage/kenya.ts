// Kenya outline (Natural Earth 1:110m, public domain) and a simplified Lake Victoria, as [lon, lat].
export const KENYA: [number, number][] = [
  [40.993, -0.858], [41.585, -1.683], [40.885, -2.083], [40.638, -2.5], [40.263, -2.573], [40.121, -3.278],
  [39.8, -3.681], [39.605, -4.347], [39.202, -4.677], [37.767, -3.677], [37.699, -3.097], [34.073, -1.06],
  [33.904, -0.95], [33.894, 0.11], [34.18, 0.515], [34.672, 1.177], [35.036, 1.906], [34.596, 3.054],
  [34.479, 3.556], [34.005, 4.25], [34.62, 4.847], [35.298, 5.506], [35.817, 5.338], [35.817, 4.777],
  [36.159, 4.448], [36.855, 4.448], [38.121, 3.599], [38.437, 3.589], [38.671, 3.616], [38.893, 3.501],
  [39.559, 3.422], [39.855, 3.839], [40.768, 4.257], [41.172, 3.919], [41.855, 3.919], [40.981, 2.785],
]
export const LAKE: [number, number][] = [
  [34.0, -0.05], [34.4, -0.15], [34.8, -0.3], [34.6, -0.5], [34.1, -0.9], [33.95, -1.2], [34.05, -1.6],
  [33.8, -2.0], [33.4, -2.3], [32.9, -2.5], [32.3, -2.6], [31.8, -2.3], [31.6, -1.6], [31.75, -0.8],
  [32.0, -0.2], [32.4, 0.1], [32.9, 0.25], [33.4, 0.35], [33.9, 0.1],
]
// Places where greenhouse tomato growing clusters (illustrative weights, highlands first).
export const HUBS: { name: string; lon: number; lat: number; w: number }[] = [
  { name: 'Kiambu', lon: 36.83, lat: -1.03, w: 10 }, { name: 'Nairobi', lon: 36.82, lat: -1.29, w: 5 },
  { name: 'Nakuru', lon: 36.07, lat: -0.3, w: 9 }, { name: 'Naivasha', lon: 36.43, lat: -0.72, w: 8 },
  { name: 'Kajiado', lon: 36.78, lat: -1.85, w: 7 }, { name: 'Machakos', lon: 37.26, lat: -1.52, w: 6 },
  { name: 'Nyeri', lon: 36.95, lat: -0.42, w: 6 }, { name: "Murang'a", lon: 37.15, lat: -0.72, w: 5 },
  { name: 'Kirinyaga', lon: 37.3, lat: -0.5, w: 5 }, { name: 'Meru', lon: 37.65, lat: 0.05, w: 6 },
  { name: 'Nanyuki', lon: 37.07, lat: 0.01, w: 5 }, { name: 'Embu', lon: 37.45, lat: -0.53, w: 4 },
  { name: 'Eldoret', lon: 35.27, lat: 0.51, w: 4 }, { name: 'Kericho', lon: 35.28, lat: -0.37, w: 3 },
  { name: 'Kisii', lon: 34.77, lat: -0.68, w: 3 }, { name: 'Kitale', lon: 35.0, lat: 1.02, w: 3 },
  { name: 'Loitokitok', lon: 37.5, lat: -2.9, w: 2 }, { name: 'Kitui', lon: 38.01, lat: -1.37, w: 2 },
  { name: 'Narok', lon: 35.87, lat: -1.08, w: 2 }, { name: 'Kakamega', lon: 34.75, lat: 0.28, w: 2 },
  { name: 'Mombasa', lon: 39.66, lat: -4.04, w: 2 }, { name: 'Taveta', lon: 37.68, lat: -3.4, w: 2 },
]
