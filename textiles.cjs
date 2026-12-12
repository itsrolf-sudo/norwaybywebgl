const sharp = require('sharp')
;(async () => {
  for (const [i, name] of [
    'oak_veneer_01',
    'rock_face_03',
    'poly_wool_herringbone',
    'brown_leather',
    'wool_boucle',
  ].entries()) {
    let width = [1024, 1024, 768, 512, 768][i]
    let [grey, slope, rough] = await Promise.all(
      ['Diffuse', 'nor_gl', 'Rough'].map(async (t) => {
        let p = sharp('finish/' + name + '-' + t + '.jpg').resize(width, width)
        return (t === 'nor_gl' ? p : p.greyscale()).raw().toBuffer()
      }),
    )
    const stats = (b) => {
      let mean = b.reduce((s, x) => s + x, 0) / b.length
      return [mean, Math.sqrt(b.reduce((s, x) => s + (x - mean) ** 2, 0) / b.length)]
    }
    console.log(name, stats(grey), stats(slope.filter((_, i) => i % 3 === 0)), stats(rough))
    let [mid, sd] = stats(grey),
      [r, rd] = stats(rough)
    let a = Buffer.alloc(width * width * 3),
      clamp = (x) => Math.min(255, Math.max(0, x))
    for (let j = 0; j < grey.length; j++) {
      a[j * 3] = slope[3 * j]
      a[j * 3 + 1] = slope[3 * j + 1]
      a[j * 3 + 2] = clamp(128 + (36 * (grey[j] - mid)) / sd + (7 * (r - rough[j])) / rd)
    }
    await sharp(a, { raw: { width, height: width, channels: 3 } })
      .jpeg({ quality: 92, chromaSubsampling: '4:4:4' })
      .toFile(['joinery', 'schist', 'twill', 'hide', 'check'][i] + '.jpg')
  }
})()
