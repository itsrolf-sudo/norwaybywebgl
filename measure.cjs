const { chromium } = require('playwright-core')
const fs = require('fs')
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
    const folder = process.argv[2] || '.'
    const p = await browser.newPage({ viewport: { width: 512, height: 288 } })
    p.on('console', (m) => {
      if (m.type() === 'error') console.error(m.text())
    })
    p.on('pageerror', console.error)
    const html = fs
      .readFileSync(folder + '/index.html', 'utf8')
    if (!html.includes('countFrame:')) throw Error('Use unminified build')
    await p.route('**/index.html*', (r) => r.fulfill({ contentType: 'text/html', body: html }))
    await p.goto('http://127.0.0.1:3741/' + folder + '/index.html?testphysics')
    await p.waitForFunction(() => window.ready, null, { timeout: 120000 })
    const result = []
    for (let [name, id] of [
      ['trail', 0],
      ['fjord', 4],
      ['lounge', 2],
      ['bedroom', 6],
    ]) {
      const info = await p.evaluate((id) => {
        go(id)
        const ctx = gl.getContext(),
          pixel = new Uint8Array(4),
          samples = []
        gl.info.autoReset = false
        const render = (t) => {
          gl.info.reset()
          draw(t)
          ctx.readPixels(0, 0, 1, 1, ctx.RGBA, ctx.UNSIGNED_BYTE, pixel)
        }
        render(0)
        for (let i = 0; i < 6; i++) {
          const start = performance.now()
          camera.rotation.y += 0.004
          render(2 + i / 60)
          countFrame()
          samples.push(Math.round(performance.now() - start))
        }
        return {
          samples,
          mean: Math.round(samples.reduce((s, x) => s + x, 0) / 6),
          calls: gl.info.render.calls,
          triangles: gl.info.render.triangles,
        }
      }, id)
      result.push({ name, ...info })
      console.log(name, info)
    }
    fs.writeFileSync(folder + '/times.json', JSON.stringify(result, null, 2))
  } finally {
    await browser.close()
  }
})()
