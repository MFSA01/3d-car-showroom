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

/**
 * Nomor bay besar untuk dinding depan tiap ruang. Sengaja redup (bukan
 * papan nama) supaya terbaca sebagai cat semprot di dinding gudang.
 */
export function makeStencilTexture(number) {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, size, size)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = 'rgba(236, 230, 219, 0.26)'
  ctx.font = '600 300px "Libre Franklin", Helvetica, Arial, sans-serif'
  ctx.fillText(String(number ?? ''), size / 2, size / 2 + 14)

  ctx.strokeStyle = 'rgba(236, 230, 219, 0.14)'
  ctx.lineWidth = 6
  ctx.strokeRect(24, 24, size - 48, size - 48)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/** Cetak arsip untuk ruang 02: profil 911 satu garis di atas bidang gelap. */
export function makePrintTexture() {
  const w = 512
  const h = 384
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#191612')
  bg.addColorStop(1, '#0e0c0b')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Garis horizon tipis.
  ctx.strokeStyle = 'rgba(236, 230, 219, 0.12)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(40, 292)
  ctx.lineTo(w - 40, 292)
  ctx.stroke()

  // Profil mobil: satu goresan, seperti sketsa desain.
  ctx.strokeStyle = 'rgba(236, 230, 219, 0.62)'
  ctx.lineWidth = 3
  ctx.lineJoin = 'round'
  ctx.beginPath()
  ctx.moveTo(96, 292)
  ctx.quadraticCurveTo(104, 246, 140, 238)
  ctx.lineTo(196, 232)
  ctx.quadraticCurveTo(238, 168, 292, 166)
  ctx.quadraticCurveTo(348, 164, 378, 226)
  ctx.lineTo(414, 234)
  ctx.quadraticCurveTo(432, 240, 430, 292)
  ctx.stroke()

  // Roda.
  ctx.beginPath()
  ctx.arc(176, 292, 34, Math.PI, 0)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(356, 292, 34, Math.PI, 0)
  ctx.stroke()

  ctx.fillStyle = 'rgba(236, 230, 219, 0.4)'
  ctx.font = '400 17px "Libre Franklin", Helvetica, Arial, sans-serif'
  ctx.textAlign = 'left'
  ctx.fillText('911 TURBO S · STUTTGART', 96, 336)

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/** Poster era 80-an untuk ruang 03. */
export function makePosterTexture() {
  const w = 384
  const h = 512
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#131110'
  ctx.fillRect(0, 0, w, h)

  // Diagonal tipis khas poster teknis delapan puluhan.
  ctx.strokeStyle = 'rgba(236, 230, 219, 0.07)'
  ctx.lineWidth = 14
  for (let i = -h; i < w + h; i += 46) {
    ctx.beginPath()
    ctx.moveTo(i, 0)
    ctx.lineTo(i + h, h)
    ctx.stroke()
  }

  ctx.fillStyle = '#c4161c'
  ctx.fillRect(36, 40, 46, 8)

  ctx.fillStyle = 'rgba(236, 230, 219, 0.9)'
  ctx.font = '400 168px "Libre Caslon Display", "Times New Roman", serif'
  ctx.textAlign = 'left'
  ctx.fillText('84', 32, 226)

  ctx.fillStyle = 'rgba(236, 230, 219, 0.55)'
  ctx.font = '500 19px "Libre Franklin", Helvetica, Arial, sans-serif'
  ctx.fillText('TURIN', 36, 292)
  ctx.fillText('THE WEDGE', 36, 320)

  ctx.strokeStyle = 'rgba(236, 230, 219, 0.18)'
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(36, 352)
  ctx.lineTo(w - 36, 352)
  ctx.stroke()

  // Siluet baji: satu trapesium landai.
  ctx.fillStyle = 'rgba(236, 230, 219, 0.14)'
  ctx.beginPath()
  ctx.moveTo(56, 456)
  ctx.lineTo(120, 406)
  ctx.lineTo(316, 402)
  ctx.lineTo(340, 456)
  ctx.closePath()
  ctx.fill()

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

/** Sprite bulat lembut untuk butiran debu (32², dirasterisasi sekali). */
export function makeDustTexture() {
  const size = 32
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.45, 'rgba(255,255,255,0.55)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const texture = new CanvasTexture(canvas)
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = false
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
