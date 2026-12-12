const { chromium } = require('playwright-core')
;(async () => {
  const browser = await chromium.launch({
    executablePath: '/usr/bin/chromium',
    args: [
      '--no-sandbox',
      '--enable-unsafe-swiftshader',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--disable-dev-shm-usage',
    ],
  })
  try {
    const w = Number(process.argv[2] || 1000),
      p = await browser.newPage({ viewport: { width: w, height: Math.round(w * 0.5625) } })
    p.on('console', (msg) => console.log(msg.text().slice(0, 2600)))
    p.on('pageerror', (msg) => console.log(msg))
    await p.goto('http://127.0.0.1:3741/index.html?testphysics')
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    const fs = require('fs')
    async function capture(name) {
      let source = await p.evaluate(() => document.getElementById('view').toDataURL('image/png'))
      fs.writeFileSync(name + '.png', Buffer.from(source.split(',')[1], 'base64'))
    }
    for (const id of process.argv.slice(4)) {
      const [i, x, y, z, pitch, yaw] = {
        skis: [1, 4, 1.54, 1.58, -0.033, -0.39],
        side: [1, 5.36, 1.55, 0.969, -0.04, 0.672],
        posters: [2, 2.19, 1.62, -7.91, -0.009, -1.913],
        landscape: [6, 0.49, 1.61, -13.246, -0.006, 2.47],
        bedroom: [6],
        bedside: [6, 0.22, 1.25, -11.12, -0.115, 0.549],
        panorama: [6, -1.22, 1.49, -11.05, -0.062, -0.427],
        reverse: [6, -0.85, 1.55, -15.65, -0.113, -2.504],
        entry: [2, 3.91, 1.65, -7.37, -0.082, -0.32],
        room: [2, -1.14, 1.637, -1.01, 0.063, -0.697],
        den: [2, -1.46, 1.47, -0.85, -0.096, -0.754],
        table: [2, -5.25, 1.62, -2.2, -0.119, 0.016],
        terrace: [1, -2.8, 1.65, 3.74, 0.241, -0.91],
        front: [1, 1.35, 1.586, 5.08, 0.257, -0.566],
        library: [2, 1.46, 1.597, -4.774, 0.033, -0.56],
        loft: [3, 3.15, 4.58, -6.93, -0.165, 0.71],
        deck: [1, -2.1, 1.6, 3.81, -0.079, 0.63],
        sofa: [2, -1.78, 1.336, -2.362, -0.215, -1.69],
        dine: [2, -5.82, 1.545, -3.19, -0.316, 0.002],
        hearth: [2],
        trail: [0],
        lookout: [4],
      }[id]
      await p.evaluate(
        ([i, x, y, z, pitch, yaw]) => {
          go(i)
          advance(0.05, 9)
          if (x !== undefined) {
            camera.position.copy(world(x, y, z))
            camera.rotation.set(pitch, yaw, 0, 'YXZ')
          }
          draw(9)
        },
        [i, x, y, z, pitch, yaw],
      )
      await capture(process.argv[3] + id)
    }
  } finally {
    await browser.close()
  }
})()
