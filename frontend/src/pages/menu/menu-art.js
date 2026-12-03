const palettes = [
  ['#a97662', '#6a2937', '#211416'],
  ['#c58972', '#842d3b', '#2d1520'],
  ['#c6a477', '#76523b', '#2d1c19'],
  ['#a5a078', '#535c40', '#1c2421'],
]

export function createMenuArt(index) {
  const surface = document.createElement('canvas')
  const size = 768
  surface.width = surface.height = size
  const brush = surface.getContext('2d')
  if (!brush) return surface

  const tone = index ? 1 + (index - 1) % (palettes.length - 1) : 0
  const [light, mid, dark] = palettes[tone]
  const wash = brush.createRadialGradient(465, 268, 12, 396, 384, 610)
  wash.addColorStop(0, light)
  wash.addColorStop(.37, mid)
  wash.addColorStop(.86, dark)
  brush.fillStyle = wash
  brush.fillRect(0, 0, size, size)

  const fold = brush.createLinearGradient(220, 0, 570, size)
  fold.addColorStop(0, 'rgba(32, 15, 13, .6)')
  fold.addColorStop(.65, 'rgba(32, 15, 13, .08)')
  fold.addColorStop(1, 'rgba(32, 15, 13, .52)')
  brush.fillStyle = fold
  brush.beginPath()
  brush.moveTo(180 + tone * 42, 0)
  brush.lineTo(size, 0)
  brush.lineTo(size, size)
  brush.lineTo(36 + tone * 42, size)
  brush.fill()

  brush.strokeStyle = 'rgba(255, 226, 183, .28)'
  brush.lineWidth = 1.3
  for (let ring = 0; ring < 4; ring++) {
    brush.beginPath()
    brush.ellipse(385, 387, 123 + ring * 13, 188 + ring * 13, (tone - 1.5) * .27, 0, Math.PI * 2)
    brush.stroke()
  }

  brush.strokeStyle = 'rgba(255, 236, 207, .065)'
  brush.lineWidth = 1
  for (let x = -size; x < size; x += 6) {
    brush.beginPath()
    brush.moveTo(x, 0)
    brush.lineTo(x + 264, size)
    brush.stroke()
  }
  return surface
}
