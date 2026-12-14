const { chromium } = require('playwright-core')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
  })
  try {
    const page = await browser.newPage({ viewport: { width: 416, height: 234 } })
    const errors = []
    page.on('pageerror', (e) => errors.push(e.message))
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text())
    })
    await page.goto((process.argv[2] || 'http://127.0.0.1:3741') + '/index.html?testphysics')
    await page.waitForFunction(() => window.ready && window.pet, null, { timeout: 90000 })
    console.log(
      await page.evaluate(() => {
        go(6)
        const point = () => local(camera.position.x, 0, camera.position.z)
        const pass = (x, z) => {
          const q = world(x, 0, z)
          return explorer.allowed(q.x, q.z)
        }
        let frames = 0
        function tick() {
          advance(1 / 60, ++frames / 60)
        }
        function walk(x, z) {
          const to = world(x, 0, z),
            eye = camera.position
          for (let i = 0; i < 250; i++) {
            tick()
            const dx = to.x - eye.x,
              dz = to.z - eye.z,
              d = Math.hypot(dx, dz)
            if (d < 0.005) return
            const f = Math.min(1, 0.03 / d)
            move(dx * f, dz * f)
          }
          throw Error('Blocked going to ' + [x, z] + ' from ' + point().toArray())
        }
        function check(ok, label) {
          if (!ok) throw Error(label)
        }
        check(!pass(4.98, -10.9), 'door should start shut')
        walk(3.73, -10.9)
        walk(5.9, -10.9)
        walk(5.71, -10.9)
        const wait = n => { for(let i=0;i<n;i++)tick() }
        const toggle = label => {
          tick()
          check(document.getElementById('label').textContent===label,label)
          document.getElementById('action').click()
        }
        look((.643-Math.PI+.39)/.00221, 0)
        check(!pass(5.71,-10.08) && !sauna.state.power,'sauna closed and cold')
        toggle('Open sauna door')
        wait(60)
        walk(5.71,-10.08)
        toggle('Close sauna door')
        wait(60)
        check(pass(5.71,-10.08),'obstructed door should reopen')
        walk(5.71,-9.25)
        check(!pass(5.72,-7.98) && !pass(6.76,-8.9),'heater and seat collision')
        toggle('Turn sauna on')
        wait(90)
        check(sauna.state.heat>0 && sauna.state.heat<1,'warmup')
        wait(300)
        draw(8)
        check(U.saunaPlume.value.w===1,'heat visible')
        toggle('Turn sauna off')
        wait(60)
        check(sauna.state.heat>0 && sauna.state.heat<1,'cooldown')
        look(Math.PI/.00221,0)
        toggle('Close sauna door')
        wait(60)
        check(!pass(5.71,-10.08),'closed from inside')
        toggle('Open sauna door')
        wait(60)
        walk(5.71,-10.9)
        look(-Math.PI/.00221,0)
        toggle('Close sauna door')
        wait(360)
        check(!pass(5.71,-10.08) && sauna.state.heat===0,'exit and cool')
        walk(5.9, -14.24)
        for (let i = 0; i < 55; i++) tick()
        check(!pass(4.98, -10.9), 'door should have closed')
        check(!pass(6.72, -14), 'glass wall')
        check(!pass(6.27, -13.08), 'glass return')
        walk(5.9, -12.45)
        walk(7.84, -12.45)
        walk(8.15, -11.54)
        check(!pass(8.66, -11.54), 'vanity')
        walk(8, -13.29)
        check(!pass(8, -14), 'tub')
        walk(7.1, -12.07)
        let captures = 0
        const drawScene = gl.render.bind(gl)
        gl.render = (s, c) => {
          if (s === scene && c !== camera) captures++
          return drawScene(s, c)
        }
        function face(x, z, t) {
          camera.lookAt(world(x, 1.6, z))
          draw(t)
        }
        face(9.1, -12, 10)
        check(captures === 1, 'visible mirror')
        face(9.1, -12, 11)
        check(captures === 1, 'static view should reuse the image')
        walk(7.2, -11.95)
        face(9.1, -12, 12)
        check(captures === 2, 'moving view should refresh')
        // Approach the doorway around the projecting toilet bowl.
        walk(5.86, -11.42)
        walk(5.86, -11.18)
        face(5, -11, 13)
        check(captures === 2, 'mirror behind camera')
        walk(5.88, -10.9)
        walk(3.25, -10.9)
        walk(2, -11.18)
        for (let i = 0; i < 50; i++) tick()
        face(9.1, -11.96, 14)
        check(!pass(4.98, -10.9) && captures === 2, 'closed room culling')
        const route = pet.nav.path(pet.p, { x: 7.1, y: 0, z: -12 })
        check(route.length && route.at(-1).x > 6.8, 'cat path')
        return { frames, captures, catPath: route.length }
      }),
    )
    if (errors.length) throw Error(errors.join('\n'))
  } finally {
    await browser.close()
  }
})()
