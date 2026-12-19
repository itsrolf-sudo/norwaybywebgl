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
    const w = Number(process.argv[2] || 320),
      p = await browser.newPage({
        viewport: { width: w, height: Math.round(w * 0.5625) },
      })
    p.on('console', (msg) => console.log(msg.text().slice(0, 2600)))
    p.on('pageerror', (msg) => console.log(msg))
    await p.goto(
      (process.env.BASE_URL || 'http://127.0.0.1:3741') +
        '/index.html?testphysics',
    )
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    await p.evaluate(async () => {
      const c = gl.domElement,
        g = gl.getContext()
      function sample() {
        const a = new Uint8Array(4)
        g.readPixels(
          c.width >> 1,
          c.height >> 1,
          1,
          1,
          g.RGBA,
          g.UNSIGNED_BYTE,
          a,
        )
        if (!(a[0] + a[1] + a[2])) throw Error('black frame')
        return a.join()
      }
      for (let i = 0; i < 5; i++) {
        go([0, 5, 3, 2, 6][i])
        camera.rotation.y += i * 0.21
        camera.position.x += i * 0.07
        U.roomLights.value.set(i % 2, i % 3 ? 0 : 1)
        const phase = [0, .002, .208, .61, 1][i]
        const lights = U.roomLights.value.clone()
        drawEvening(phase, i * .15)
        if (phase !== U.dusk.value || !U.roomLights.value.equals(lights)) throw Error('Light state changed')
        const sky = U.skyHistory.value
        const ray = V(.7, -.45, -1)
        const projected = ray.clone().applyMatrix3(U.viewRay.value).applyMatrix3(sky)
        if (!(projected.distanceTo(ray) < 1e-6)) throw Error('Sky projection drift')
        if (i === 0) {
          const stored = sky.clone()
          camera.rotation.y += .00001
          draw(.016)
          if (!sky.equals(stored)) throw Error('Lost subpixel sky cache')
          camera.rotation.y += .05
          draw(.032)
          if (sky.equals(stored)) throw Error('Reused stale sky after pan')
        }
        if (i === 1 && !(U.shadowPair.value.y > 0 && U.shadowPair.value.y < 1))
          throw Error('Expected a shadow interpolation')
        const before = sample()
        setTestScale([0.915, 0.83, 0.745, 0.66, 1][i])
        dispatchEvent(new Event('resize'))
        if (before !== sample()) throw Error('lost frame')
        if (g.getError()) throw Error('GL error')
        console.log('frame', i, c.width, before)
        countFrame()
      }
      const ext = g.getExtension('WEBGL_lose_context')
      if (ext) {
        const done = new Promise((resolve) =>
          c.addEventListener('webglcontextrestored', resolve, { once: true }),
        )
        c.addEventListener(
          'webglcontextlost',
          () => setTimeout(() => ext.restoreContext(), 200),
          { once: true },
        )
        ext.loseContext()
        await Promise.race([
          done,
          new Promise((_, fail) =>
            setTimeout(() => fail(Error('restore timeout')), 15000),
          ),
        ])
        drawEvening(1, 1)
        if (U.sunPower.value || U.dusk.value !== 1) throw Error('Night lost during restoration')
        console.log('restored', sample())
        if (g.getError()) throw Error('restore GL error')
      }
    })
    await p.setViewportSize({ width: 245, height: 385 })
    await p.evaluate(() => {
      drawEvening(1, 2)
      if (gl.domElement.width !== 245 || gl.domElement.height !== 385)
        throw Error(`portrait resize ${innerWidth}x${innerHeight} -> ${gl.domElement.width}x${gl.domElement.height}`)
    })
  } finally {
    await browser.close()
  }
})()
