// Independent print masks in a spare 192 px square of the cabin atlas.
// Red: embroidered crystal. Green: engraved spruce. Blue: foil craquelure.
export function printMasks(c) {
  c.save()
  c.translate(1496, 1437)
  c.beginPath()
  c.rect(-96, -96, 192, 192)
  c.clip()
  c.fillStyle = 'black'
  c.fillRect(-96, -96, 192, 192)
  c.globalCompositeOperation = 'lighter'
  c.lineCap = 'round'
  let seed = 451
  const r = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  function stroke(x, y, u, v, w) {
    c.lineWidth = w
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(u, v)
    c.stroke()
  }
  c.strokeStyle = '#f00'
  c.save()
  for (let j = 0; j < 6; j++) {
    c.rotate(Math.PI / 3)
    stroke(0, 0, 0, 81, 3.1)
    for (let s of [-1, 1]) {
      stroke(0, 18, s * 13, 23, 2.7)
      stroke(s * 13, 23, s * 15, 9, 2)
      for (let i = 0; i < 3; i++) {
        const y = 30 + i * 13,
          d = 22 - 4 * i
        stroke(0, y, s * d, y + d, 2.8)
        stroke(s * d * 0.64, y + d * 0.64, s * d * 0.62, y + d, 1.8)
      }
      stroke(s * 7, 71, s * 7, 72, 3)
    }
    stroke(0, 83, 0, 84, 6)
  }
  c.restore()
  c.strokeStyle = '#0f0'
  stroke(0, -85, 0, 89, 3)
  for (let j = 0; j < 16; j++)
    for (let s of [-1, 1]) {
      const y = -85 + 8.1 * j,
        len = (10 + j * 3.34) * (0.8 + r() * 0.35)
      const bend = 11 + r() * 16
      for (let i = 1; i < 17; i++) {
        const t = i / 16,
          u = s * t * len,
          v = y + bend * t * (2 - t)
        stroke(u, v, u - (s * len) / 16, v - (bend * (2 - 2 * t)) / 16, 2.6 - 1.39 * t)
        for (const k of [-1, 1])
          stroke(u, v, u + s * (2 + r() * 5), v + k * (2 + r() * 8) + 3 * (1 - t), 1.15)
      }
    }
  for (let i = 0; i < 135; i++) {
    let x = r() * 224 - 112,
      y = r() * 224 - 112,
      ang = r() * 6.28
    c.strokeStyle = 'rgba(0,0,255,' + (0.21 + r() * 0.51) + ')'
    for (let j = 0; j < 6; j++) {
      const u = x + Math.cos(ang) * 10,
        v = y + Math.sin(ang) * 10
      stroke(x, y, u, v, 0.54 + r() * 0.7)
      x = u
      y = v
      ang += r() - 0.5
    }
  }
  c.restore()
}
