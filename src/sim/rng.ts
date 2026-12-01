export function mulberry32(seed: number): () => number {
  return () => {
    let v = seed += 0x6D2B79F5
    v = Math.imul(v ^ v >>> 15, v | 1)
    v ^= v + Math.imul(v ^ v >>> 7, v | 61)
    return ((v ^ v >>> 14) >>> 0) / 4294967296
  }
}
