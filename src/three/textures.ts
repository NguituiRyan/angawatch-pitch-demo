import { CanvasTexture, SRGBColorSpace } from 'three'
export function makeTexture(kind: 'leaf' | 'solar' | 'fog'): CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = kind === 'fog' ? 64 : 128
  const c = canvas.getContext('2d')!
  if (kind === 'fog') {
    const gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    gradient.addColorStop(0, 'rgba(223,233,234,.5)')
    gradient.addColorStop(0.4, 'rgba(223,233,234,.22)')
    gradient.addColorStop(1, 'rgba(223,233,234,0)')
    c.fillStyle = gradient; c.fillRect(0, 0, 64, 64)
  } else if (kind === 'solar') {
    c.fillStyle = '#1d3341'; c.fillRect(0, 0, 128, 128)
    for (let x = 4; x < 124; x += 24) for (let y = 4; y < 124; y += 30) {
      c.fillStyle = (x + y) % 3 === 0 ? '#2a4557' : '#223c50'
      c.fillRect(x, y, 22, 28)
      c.strokeStyle = '#64818d'; c.lineWidth = 0.7; c.strokeRect(x, y, 22, 28)
      c.beginPath(); c.moveTo(x + 7, y); c.lineTo(x + 7, y + 28); c.stroke()
    }
  } else {
    c.fillStyle = '#f3f8df'
    c.beginPath(); c.moveTo(3, 64)
    c.bezierCurveTo(35, 0, 75, 5, 125, 64)
    c.bezierCurveTo(72, 120, 35, 128, 3, 64); c.fill()
    c.strokeStyle = '#8d9a6a'; c.lineWidth = 2
    c.beginPath(); c.moveTo(6, 64); c.lineTo(119, 64); c.stroke()
    for (let x = 25; x < 105; x += 20) {
      c.beginPath(); c.moveTo(x, 64); c.lineTo(x + 13, 35); c.moveTo(x, 64); c.lineTo(x + 13, 93); c.stroke()
    }
  }
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
