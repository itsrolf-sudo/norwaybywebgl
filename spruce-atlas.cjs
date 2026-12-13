// Four juvenile Norway spruce shoots, lit across the individual needle ridges.
// Run with node spruce-atlas.cjs to regenerate the shared cutout texture.
const sharp = require('sharp')
let seed = 777
const rand = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
let svg = '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="1024">'
for (let j = 0; j < 4; j++) {
  const y = (x) => 128 + j * 256 + Math.sin(0.011 * x + j * 2) * 6
  svg += '<path d="M3 ' + y(3)
  for (let x = 10; x < 470; x += 10) svg += ' L' + x + ' ' + y(x)
  svg += '" fill="none" stroke="#75502b" stroke-width="9"/>'
  for (let layer = 0; layer < 3; layer++) {
    for (let i = 0; i < 47; i++)
      for (let side of [-1, 1]) {
        const x = 9 + i * 9.2 + rand() * 7,
          b = y(x) + side * (rand() * 6 - 3)
        const d = side * (0.85 + rand() * 0.38) * (1 - layer * 0.32) * Math.min(1, (486 - x) / 126)
        const u = Math.min(504, x + 25 + rand() * 55 + x * 0.075),
          v = b + (65 + rand() * 24) * d
        const w = 1.9 + rand() * 1.56,
          mid = (x + u) * 0.5 - rand() * 6,
          h = (b + v) * 0.5
        const light = 0.47 + rand() * 0.52 + x * 0.00033 + layer * 0.056
        svg +=
          '<path fill="rgb(' +
          Math.floor(73 * light) +
          ',' +
          Math.floor((105 + j * 4) * light) +
          ',' +
          Math.floor(43 * light) +
          ')" d="M' +
          x +
          ' ' +
          b +
          ' Q' +
          (mid - w * 1.65) +
          ' ' +
          (h + w * side) +
          ' ' +
          u +
          ' ' +
          v +
          ' Q' +
          (mid + w * 1.65) +
          ' ' +
          (h - w * side) +
          ' ' +
          x +
          ' ' +
          b +
          '"/>'
        svg +=
          '<path stroke="#ccda70" opacity=".37" stroke-width="1.3" fill="none" d="M' +
          (mid - w * 0.32) +
          ' ' +
          (h + w * 0.2 * side) +
          ' L' +
          u +
          ' ' +
          v +
          '"/>'
      }
  }
}
sharp(Buffer.from(svg + '</svg>'))
  .webp({ quality: 91, alphaQuality: 90 })
  .toFile('spruce-tips.webp')
