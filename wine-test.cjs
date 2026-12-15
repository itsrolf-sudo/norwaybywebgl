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
        hasTouch:true, viewport: { width: w, height: Math.round(w * 0.5625) },
      })
    p.on('console', (msg) => console.log(msg.text().slice(0, 2600)))
    p.on('pageerror', (msg) => console.log(msg))
    await p.goto((process.env.BASE_URL ?? 'http://127.0.0.1:3741') + '/index.html?testphysics')
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    await p.keyboard.press('w')
    await p.keyboard.up('w')
    await p.evaluate(() => {
      window.ticks = (n) => {
        for (let i = 0; i < n; i++) advance(0.04, 1 + i * 0.04)
      }
      window.aimAt = (x, z, X, Y, Z) => {
        go(5)
        camera.position.copy(world(x, 1.66, z))
        look(
          (0.016 - Math.atan2(x - X, z - Z) + 0.39) / 0.00221,
          (-0.124 - Math.atan2(Y - 1.66, Math.hypot(x - X, z - Z))) / 0.00217,
        )
        ticks(2)
        console.log(document.getElementById('label').textContent)
      }
      window.rack = (i) => aimAt(-5.48, -5.32, -4.589, 1.74 - i * 0.11, -5.32)
      window.glass = (i) => {
        let s = i < 3 ? -1 : 1,
          z = -5.128 + ((i % 3) - 1) * 0.941 - s * 0.211
        aimAt(-6.948 + s * 1.57, z - 0.3, -6.948 + s * 0.166, 1.006, z)
      }
    })
    const press = async (n) => {
      await p.keyboard.press('e')
      await p.evaluate((n) => ticks(n), n)
    }
    for (const [x, target, label] of [
      [-7.92, -8.54, 'Pick up ICA bag'],
      [-4.245, -4.245, 'Store ICA bag in fridge'],
      [-4.245, -4.245, 'Close fridge'],
      [-4.245, -4.245, 'Open fridge'],
      [-4.245, -4.245, 'Close fridge'],
    ]) {
      await p.evaluate(
        ([x, target, label]) => {
          aimAt(x, x < -7 ? -8.29 : -7.45, target, 1.25, -9.31)
          if (document.getElementById('label').textContent !== label) throw Error(label)
        },
        [x, target, label],
      )
      await press(55)
    }
    for (let i = 1; i < 5; i++) {
      await p.evaluate((i) => rack(i), i)
      await press(20)
      await p.evaluate((i) => {
        if (!document.getElementById('label').textContent.includes('Return')) throw Error('pickup ' + i)
      }, i)
      await press(20)
    }
    await p.evaluate(() => rack(0))
    await press(20)
    await p.evaluate(() => glass(3))
    await press(50)
    await p.evaluate(() => {
      console.log(wineState.levels)
      camera.position.copy(world(-6.22, 1.34, -6.69))
      camera.lookAt(world(-6.75, 1.037, -6.28))
    })
    await p.evaluate(() => {
      draw(3)
      if (gl.getContext().getError()) throw Error('pour render')
    })
    await press(20)
    await p.evaluate(() => {
      const amount = wineState.levels[3]
      if (!(amount > 0 && amount < 125) || Math.abs(wineState.remaining[0] + amount - 750) > 0.001)
        throw Error('interrupted pour')
    })
    for (let i of [3, 4, 5, 0, 1, 2]) {
      await p.evaluate((i) => {
        aimAt(-6.95, -7.4, -6.49, 0.79, -6.41)
        if (
          !!document.querySelector("[data-task=wine].done") !== (i<3) ||
          document.getElementById("label").textContent.includes("Set bottle") !== (i<3)
        )
          throw Error('incorrect service threshold')
      },i)
      if (i === 0) {
        await press(20)
        await p.evaluate(() => {
          if (!wineState.placed[0] || wineState.guestSeats.join() !== '3,5') throw Error('Reservation or bottle placement')
          for (const id of [3, 4, 5]) {
            glass(id)
            if ((document.getElementById('label').textContent === 'Pick up glass') !== (id === 4))
              throw Error('Incorrect glass access ' + id)
          }
          aimAt(-6.95, -7.4, -6.948, .927, -6.33)
        })
        await press(20)
      }
      await p.evaluate((i) => glass(i), i)
      await press(100)
    }
    await p.evaluate(() => {
      if (
        !document.querySelector('[data-task=wine].done') ||
        !document.querySelector('[data-task=groceries].done') ||
        wineState.levels.some((v) => v !== 125) ||
        wineState.remaining[0] !== 0
      )
        throw Error('fill levels')
      aimAt(-6.95, -7.4, -6.95, 0.79, -5.7)
    })
    await press(20)
    await p.evaluate(() => {
      if (wineState.placed[0]) throw Error('Empty bottle placed')
      rack(0)
    })
    await press(22)
    await p.evaluate(() => {
      aimAt(-4.96,-7.55,-4.01,.54,-6.775)
      if (document.getElementById('label').textContent !== 'Discard empty bottle') throw Error('Missing disposal')
    })
    await p.locator('#action').tap()
    await press(30)
    await p.evaluate(() => {
      if (wineState.bottles[0].visible || wineState.placed[0]) throw Error('Discard failed')
      rack(0)
      if (document.getElementById('label').textContent.includes('Lukas')) throw Error('Duplicate')
      rack(1)
      if (!document.getElementById('label').textContent.includes('Utne')) throw Error('Hand still busy')
    })
    await p.reload()
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    await p.evaluate(() => {
      go(5)
      advance(0.02, 1)
      if (
        wineState.placed.some(Boolean) ||
        wineState.levels.some((ml) => ml !== 0) ||
        wineState.remaining[0] !== 750
      )
        throw Error('restore')
      console.log('Levels reset')
    })
  } finally {
    await browser.close()
  }
})()
