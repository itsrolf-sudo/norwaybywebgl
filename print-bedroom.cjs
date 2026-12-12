// Panoramic woodcut above the headboard, rendered on textured paper.
const sharp = require('sharp')
let state = 1619
function random() {
  return (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
}
let w = 1600,
  h = 668
let s =
  '<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="668"><rect width="100%" height="100%" fill="#ede0c7"/><circle cx="1000" cy="204" r="121" fill="#b95834"/>'
for (let k = 0; k < 7; k++) {
  let y = new Float32Array(2049)
  y[0] = 185 + random() * 200
  y[2048] = 185 + random() * 200
  for (let i = 1024; i >= 1; i /= 2)
    for (let j = i; j < 2048; j += 2 * i)
      y[j] = (y[j - i] + y[j + i]) / 2 + (random() - 0.5) * Math.pow(i, 0.78) * 2.12
  let path = 'M0 668'
  let c = ['c4b8a5', 'aaa69b', '919892', '6e7d7a', '465858', '2a4042', '172d31'][k]
  for (let j = 0; j <= w; j++) {
    let top = 226 + k * 55 + (y[j] - 260) * 0.45 + Math.sin(j * 0.005 + k * 1.9) * 73
    path += ' L' + j + ' ' + ~~top
    if (k >= 4 && random() < 0.23) {
      let l = (k - 3) * Math.pow(random(), 3) * 23
      path += 'l2 -' + ~~l + ' l2 ' + ~~l
    }
  }
  s += '<path d="' + path + ' L1600 668Z" fill="#' + c + '"/>'
}
for (let [x, y] of [
  [567, 181],
  [602, 154],
  [488, 148],
  [639, 116],
  [699, 135],
])
  s += '<path d="M' + x + ' ' + y + 'q8 -12 23 -11q-18 5 -23 17q-9 -9 -21 -9q9 -3 21 3" fill="#2c3538"/>'
sharp(Buffer.from(s + '</svg>'))
  .removeAlpha()
  .raw()
  .toBuffer()
  .then((b) => {
    for (let j = 0; j < b.length; j += 3) {
      let d = 26 * (random() - 0.5) + 4 * Math.sin(Math.floor(j / 3 / w) * 2)
      for (let i = 0; i < 3; i++) b[j + i] = Math.max(0, Math.min(255, b[j + i] + d))
    }
    return sharp(b, { raw: { width: w, height: h, channels: 3 } })
      .jpeg({ quality: 91 })
      .toFile('mountain-print.jpg')
  })
