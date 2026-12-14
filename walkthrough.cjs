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
    console.log(
      await p.evaluate(() => {
        let result = []
        function place(x, z) {
          let v = camera.position,
            current = local(v.x, 0, v.z),
            target = world(x, 0, z),
            dis = Math.hypot(current.x - x, current.z - z)
          let n = Math.ceil(dis / 0.028)
          for (let k = 0; k < n; k++) {
            advance(0.016, (k + 1) * 0.016)
            let frac = 1 / (n - k)
            move((target.x - v.x) * frac, (target.z - v.z) * frac)
          }
          current = local(v.x, 0, v.z)
          result.push([
            [x, z].join(' '),
            [current.x, current.z, getFeet()].map((n) => n.toFixed(2)).join(' '),
            Math.hypot(current.x - x, current.z - z) < 0.01,
          ])
        }
        for (let i = 0; i < 7; i++) {
          go(i)
          let v = camera.position
          result.push([i, explorer.allowed(v.x, v.z)])
        }
        go(0)
        for (let point of [
          [3.8, 6.14],
          [3.8, 3.01],
          [0.006, 1.49],
          [0, -1.417],
          [0, -2.4],
          [0, -1.33],
          [-3.121, -1.432],
          [-4.18, -1.527],
          [-4.18, -7.41],
          [-2.51, -7.38],
          [-4.18, -7.4],
          [-4.18, -1.37],
          [-4.18, -1.7],
          [-5.98, -1.72],
          [-6.61, -2.921],
        ])
          place(...point)
        go(2)
        for (let point of [
          [1.54, -1.15],
          // Pass the A9 on the sofa side before turning toward the switch.
          [3.39, -1.15],
          [3.39, -1.94],
          [3.96, -5.4],
          [3.93, -6.8],
          [3.93, -10.65],
          [2.18, -11.19],
          [0.59, -11.81],
          [0.59, -14.24],
          // Approach the desk along the clear side of the chair.
          [-0.72, -14.95],
          [0.23, -14.95],
          [0.37, -15.67],
          [0.59, -14.19],
          [0.59, -11.18],
          [3.93, -11.04],
          [3.93, -9.12],
          [3.39, -1.94],
          [3.39, -1.17],
        ])
          place(...point)
        go(6)
        for (let [x, z] of [
          [3.93, -1.15],
          [-1.49, -14.94],
          [-1.85, -15.67],
          [-2, -13],
          [0, -12.96],
          [1, -16.45],
          [4.26, -12.65],
          [2.86, -10.12],
        ]) {
          let q = world(x, 0, z)
          result.push(['blocked', x, z, !explorer.allowed(q.x, q.z)])
        }
        go(0)
        for (const [x,z] of [[-17,0],[14,0],[0,-24],[2,25],[-5,17],[9,17]]) {
          const q = world(x,0,z)
          if (explorer.onProperty({x,z}) || explorer.allowed(q.x,q.z)) throw Error('Boundary leak')
        }
        move(0,20)
        if (camera.position.z > 3.3) throw Error('Walked past trail end')
        if (result.some(row => !row.at(-1))) throw Error(JSON.stringify(result))
        return result
      }),
    )
    await p.evaluate(() => {
      const levels = () => U.roomLights.value.toArray().join()
      if (levels() !== '1,1') throw Error('Both rooms should start lit')
      for (const [kitchen, expected] of [[false, '0,1'], [true, '0,0'], [false, '1,0'], [true, '1,1']]) {
        go(2)
        camera.position.copy(world(kitchen ? -8.15 : 3.96, 1.66, kitchen ? -8.35 : -5.4))
        if (!explorer.allowed(camera.position.x, camera.position.z)) throw Error('Blocked switch')
        look((kitchen ? -1 : 1) * Math.PI / 2 / .00221, .29 / .00217)
        advance(.01, 1)
        const action = document.getElementById('action')
        if (!action.textContent.includes(kitchen ? 'kitchen lights' : 'living room lights'))
          throw Error('Missing switch prompt')
        if (kitchen) action.click()
        else dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }))
        for (let i = 0; i < 15; i++) advance(1 / 60, 2 + i / 60)
        if (levels() !== expected || U.fire2.value !== 1) throw Error('Room lighting leaked')
      }
    })
    await p.keyboard.press('1')
    await p.keyboard.down('w')
    console.log(
      await p.evaluate(() => {
        const before = U.tracks.value.image.data.slice()
        let grooves = 0
        for (let i = 0; i < before.length; i += 4) if (before[i + 3] < 255) grooves++
        if (grooves < 500) throw Error('Missing kicksled tracks')
        for (let i = 0; i < 41; i++) advance(0.025, i * 0.025)
        let count = 0
        let b = U.tracks.value.image.data
        for (let i = 0; i < b.length; i += 4) if (b[i] > before[i]) count++
        if (!count) throw Error("Missing new footprints")
        return { position: camera.position.toArray(), pixelsInSnow: count }
      }),
    )
    await p.keyboard.up('w')
    await p.keyboard.press('3')
    await p.evaluate(() => {
      // Use the right aisle to avoid the lounge chair and Christmas tree.
      for (const [x,z] of [[1.51,-1.26], [1.51,-4.89], [.12,-4.89]]) {
        const target = world(x,0,z)
        move(target.x-camera.position.x, target.z-camera.position.z)
      }
      look(0, 265)
      advance(0.016, 2)
    })
    if (!(await p.locator('#action').textContent()).includes('Extinguish fireplace'))
      throw Error('Missing fireplace prompt')
    await p.keyboard.press('e')
    console.log(
      await p.evaluate(() => {
        for (let i = 0; i < 19; i++) advance(0.063, 4 + i * 0.063)
        if (U.fire2.value > .01 || U.roomLights.value.x !== 1) throw Error('Fire did not extinguish independently')
        return [U.fire2.value, camera.position.toArray()]
      }),
    )
    await p.keyboard.press('e')
    console.log(
      await p.evaluate(() => {
        for (let i = 0; i < 19; i++) advance(0.063, 6 + i * 0.063)
        if (U.fire2.value < .99) throw Error('Fire did not relight')
        return [U.fire2.value]
      }),
    )
  } finally {
    await browser.close()
  }
})()
