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
    const lines = []
    p.on('console', (msg) => {
      if (msg.text().startsWith('guest-line ')) lines.push(msg.text().split(' ').slice(1).map(Number))
    })
    await p.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }))
      go(5)
      let j = 0
      while (family[0].p.z > 0 && j < 1200) advance(0.033, ++j * 0.033, pet.p)
      if (j === 1200) throw Error('No doorway crossing')
    })
    await p.waitForTimeout(600)
    await p.evaluate(async () => {
      if (guestMusicBus.gain.value > 0.7) throw Error('Music did not duck')
      let peaks = [0, 0]
      for (let j = 0; j < 170; j++) {
        advance(0.033, j * 0.033, pet.p)
        for (let i = 0; i < 2; i++) peaks[i] = Math.max(peaks[i], family[i].voice.x)
        await new Promise((r) => setTimeout(r, 32))
      }
      if (peaks.some((x) => x < 0.1)) throw Error('Speech animation missing')
      for (let j = 0; j < 1100; j++) advance(0.033, j * 0.033, pet.p)
      if (!family.every((g) => g.settle === 1)) throw Error('Seating incomplete')
      camera.position.copy(world(-6.94, 1.1, -1.93))
      camera.lookAt(world(-6.94, 0.94, -4.18))
      draw(52)
    })
    await p.waitForTimeout(11200)
    if (
      lines.length !== 4 ||
      lines.some(
        ([id, start, duration, z, settle], i) =>
          id !== i ||
          (i && start < lines[i - 1][1] + lines[i - 1][2] + 0.18) ||
          (i >= 2 && settle !== 1) ||
          (!i && Math.abs(z) > 0.1),
      )
    )
      throw Error(JSON.stringify(lines))
    if (await p.evaluate(() => guestMusicBus.gain.value < 0.96)) throw Error('Music did not recover')
    console.log('Arrival and dining dialogue passed')
  } finally {
    await browser.close()
  }
})()
