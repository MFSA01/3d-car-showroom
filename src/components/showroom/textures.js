import { CanvasTexture, LinearFilter, RepeatWrapping, SRGBColorSpace } from 'three'

/** Soft contact shadow, drawn once and reused under every car. */
export function makeShadowTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(0,0,0,1)')
  g.addColorStop(0.42, 'rgba(0,0,0,0.62)')
  g.addColorStop(0.72, 'rgba(0,0,0,0.2)')
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = false
  return texture
}

/** Subtle plaster grain for the room walls, generated procedurally. */
export function makeWallTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#808080'
  ctx.fillRect(0, 0, size, size)

  const image = ctx.getImageData(0, 0, size, size)
  const data = image.data
  for (let i = 0; i < data.length; i += 4) {
    const n = (Math.random() - 0.5) * 26
    data[i] += n
    data[i + 1] += n
    data[i + 2] += n
  }
  ctx.putImageData(image, 0, 0)

  // Faint vertical trowel streaks, like the reference's plaster walls.
  ctx.globalAlpha = 0.05
  for (let i = 0; i < 90; i += 1) {
    const x = Math.random() * size
    ctx.strokeStyle = Math.random() > 0.5 ? '#ffffff' : '#000000'
    ctx.lineWidth = 0.5 + Math.random() * 1.5
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + (Math.random() - 0.5) * 14, size)
    ctx.stroke()
  }
  ctx.globalAlpha = 1

  const texture = new CanvasTexture(canvas)
  texture.wrapS = texture.wrapT = RepeatWrapping
  texture.repeat.set(4, 2)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/** Engraved brand lettering for the hall's end wall. */
export function makeLetteringTexture(lines) {
  const w = 1024
  const h = 1024
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, w, h)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  const [title, sub, small] = lines
  ctx.fillStyle = 'rgba(236,230,219,0.9)'
  ctx.font = '400 128px "Libre Caslon Display", "Times New Roman", serif'
  ctx.fillText(title, w / 2, h / 2 - 40)

  ctx.fillStyle = 'rgba(236,230,219,0.45)'
  ctx.font = '400 34px "Libre Franklin", Helvetica, Arial, sans-serif'
  if (sub) ctx.fillText(sub.toUpperCase(), w / 2, h / 2 + 70)
  if (small) {
    ctx.fillStyle = 'rgba(236,230,219,0.28)'
    ctx.font = '400 26px "Libre Franklin", Helvetica, Arial, sans-serif'
    ctx.fillText(small.toUpperCase(), w / 2, h / 2 + 128)
  }

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  texture.needsUpdate = true
  return texture
}
