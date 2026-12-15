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
      window.pose = (table) => {
        go(5)
        camera.position.copy(
          world(table ? -6.94 : -6.331, 1.66, table ? -6.55 : -8.29),
        )
        look(
          (0.016 - (table ? Math.PI - 0.39 : -0.39)) / 0.00221,
          (-0.124 + (table ? 0.54 : 0.56)) / 0.00217,
        )
        advance(0.016, 1)
        console.log(document.getElementById('label').textContent)
      }
      pose(false)
    })

    await p.keyboard.up('w')
    await p.keyboard.press('e')
    const tick = () =>
      p.evaluate(() => {
        for (let i = 0; i < 25; i++) advance(0.02, 1 + i * 0.02)
      })
    const check = async (state, label) => {
      const actual = await p.evaluate(() => [
        U.mealState.value,
        document.getElementById('label').textContent,
      ])
      if (actual[0] !== state || actual[1] !== label) throw Error(actual.join())
    }
    await tick()
    await check(1, 'Put plate back')
    await p.keyboard.press('e')
    await tick()
    await check(0, 'Pick up dinner plate')
    await p.keyboard.press('e')
    await tick()
    await p.evaluate(() => pose(true))
    await check(1, 'Serve all three plates')
    await p.evaluate(() => document.getElementById('action').click())
    await tick()
    await p.evaluate(() => {
      const dish = scene.getObjectByName('Juletallerken')
      if (
        U.mealState.value !== 2 ||
        dish.count !== 3 || !document.querySelector("[data-task=food].done") ||
        scene.getObjectByName('Original table settings').visible
      )
        throw Error('serving failed')
      draw(2)
      if (gl.getContext().getError()) throw Error('render error')
    })
  } finally {
    await browser.close()
  }
})()
