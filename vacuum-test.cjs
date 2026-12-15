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
    await p.goto(
      (process.env.BASE_URL ?? 'http://127.0.0.1:3741') +
        '/index.html?testphysics',
    )
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    await p.keyboard.press('w')
    await p.evaluate(() => {
      go(6)
      camera.position.copy(world(0.59, 1.66, -11.72))
      look((0.643 - Math.PI + 0.39) / 0.00221, 0.79 / 0.00217)
      advance(0.016, 1)
      if (document.getElementById('label').textContent !== 'Start MATRIX')
        throw Error('missing prompt')
    })
    await p.keyboard.press('e')
    await p.evaluate(() => {
      if (!vacuum.running) throw Error('activation')
      for (let i = 0; i < 90; i++) runVacuum(0.04, null, null, () => false)
      advance(0.016, 2)
      if (document.getElementById('label').textContent !== 'Stop MATRIX')
        throw Error('stop prompt')
    })
    await p.evaluate(() => document.getElementById('action').click())
    await p.evaluate(() => {
      const r = vacuum.cycle,
        before = [r.x, r.z, r.yaw].join()
      runVacuum(0.04, null, null, () => false)
      if (vacuum.running || before !== [r.x, r.z, r.yaw].join())
        throw Error('stop')
    })
    // Mute before accelerating time so the simulation does not schedule hours of audio.
    await p.keyboard.press('m')
    await p.keyboard.press('e')
    await p.evaluate(() => {
      const r = vacuum.cycle
      const rooms = new Set()
      for (let i = 0; i < 90000 && vacuum.running; i++) {
        runVacuum(
          0.04,
          i > 300 && i < 900 ? { x: 3.95, z: -10 } : null,
          i > 1100 && i < 1500 ? { x: 1, y: 0, z: -13 } : null,
          () => false,
        )
        if (Math.hypot(Math.max(0, Math.abs(r.x + .716) - .235), Math.max(0, Math.abs(r.z + 10.55) - .235)) < .175)
          throw Error("Vacuum crossed the scratcher footprint")
        if (Math.hypot(r.x + 0.075, r.z + 10.55) < 0.485)
          throw Error("Vacuum crossed the cat bed footprint")
        rooms.add(r.z < -10.2 ? 'bed' : r.x < -5 ? 'kitchen' : 'living')
        if (r.x > -4.5 && r.x < -3.49 && r.z < -1.98 && r.z > -6.49)
          throw Error('stair')
      }
      if (
        rooms.size !== 3 ||
        r.remaining ||
        r.skipped ||
        r.phase !== 'charging' ||
        r.x !== 0.59 ||
        r.z !== -10.55 ||
        r.yaw !== 0
      )
        throw Error('coverage or docking')
      console.log('Cleaned and docked', r.size)
    })
  } finally {
    await browser.close()
  }
})()
