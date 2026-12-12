const sharp = require('sharp'),
  fs = require('fs'),
  z = require('zlib')
sharp(fs.readFileSync('fjell.rgb'), { raw: { width: 4096, height: 4096, channels: 3 } })
  .resize(3584)
  .jpeg({ quality: 73 })
  .toFile('fjell.jpg')
const h = new Float32Array(fs.readFileSync('ridge.bin').buffer)
const b = Int16Array.from(h, (v) => Math.round(v * 10))
fs.writeFileSync('map.gz', z.gzipSync(b))
