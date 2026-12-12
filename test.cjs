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
    await p.goto('http://127.0.0.1:3741/index.html?test')
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    console.log(
      await p.evaluate(() => {
        let t = 0,
          d = []
        scene.traverse((o) => {
          if (o.geometry) {
            let count =
              ((o.geometry.index?.count || o.geometry.attributes.position.count) * (o.count ?? 1)) / 3
            t += count
            if (count > 10000) d.push(count)
          }
        })
        return [t, d]
      }),
    )
    await p.keyboard.press('v')
    await p.waitForTimeout(800)
    let name = process.argv[3] || 'view'
    await p.screenshot({ path: name + '.png', timeout: 160000 })
    for (let line of process.argv.slice(4)) {
      let [key, ...cmd] = line.split('=')
      await p.evaluate(cmd.join('='))
      await p.screenshot({ path: key + '.png', timeout: 160000 })
    }
  } finally {
    await browser.close()
  }
})()
