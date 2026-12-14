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
      p = await browser.newPage({
        viewport: { width: w, height: Math.round(w * 0.5625) },
      })
    p.on('console', (msg) => console.log(msg.text().slice(0, 2600)))
    p.on('pageerror', (msg) => console.log(msg))
    await p.goto((process.env.BASE_URL ?? 'http://127.0.0.1:3741') + '/index.html?testphysics')
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    await p.keyboard.press('w')
    await p.evaluate(() => {
      go(5)
      ;['cat', 'food', 'wine', 'vacuum', 'music', 'groceries', 'lights'].forEach((x) => checkTask(x))
    })
    await p.waitForFunction(() => window.family, null, { timeout: 65000 })
    await p.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }))
      for (let j = 0; j < 1550; j++) {
        advance(0.033, j * 0.033, pet.p)
        if (j === 1000) {
          go(3)
          camera.position.copy(world(-2.48, 4.8, -9.48))
        }
      }
      if (family.some((g) => g.settle !== 1 || !Number.isFinite(g.legs[0][0].quaternion.w)))
        throw Error(JSON.stringify(family.map((g) => [g.p, g.settle])))
      console.log('All seated')
    })
    for (const [n, x, y, z] of [
      [0, -6.94, 1.46, -1.06],
      [2, -1.62, 4.32, -7.65],
    ]) {
      await p.evaluate(
        ([n, x, y, z]) => {
          camera.position.copy(world(x, y, z))
          camera.lookAt(family[n].bounds.center)
          advanceFamily(0.04, local(camera.position.x, 0, camera.position.z), 0, 0)
          draw(45)
        },
        [n, x, y, z],
      )
      await p.screenshot({ path: '../guests' + n + '.png' })
    }
  } finally {
    await browser.close()
  }
})()
