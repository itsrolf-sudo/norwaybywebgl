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
      ;['cat', 'food', 'wine', 'groceries'].forEach((x) => checkTask(x))
    })
    await p.waitForFunction(() => window.family, null, { timeout: 65000 })
    const lines = []
    p.on('console', (msg) => {
      if (msg.text().startsWith('guest-line ')) lines.push(msg.text().split(' ').slice(1).map(Number))
    })
    await p.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }))
      go(5)
      window.walkTick = (j) => {
        const yaw = family.map((g) => g.yaw)
        advance(1 / 60, j / 60, pet.p)
        family.forEach((g, i) => {
          if (!Number.isFinite(g.yaw) || Math.abs(g.yaw - yaw[i]) > 0.05) throw Error('Abrupt guest turn')
        })
      }
      let j = 0
      while (family[0].p.z > 0 && j < 2100) walkTick(++j)
      if (j === 2100) throw Error('No doorway crossing')
    })
    await p.waitForTimeout(600)
    await p.evaluate(async () => {
      if (guestMusicBus.gain.value > 0.7) throw Error('Music did not duck')
      let peaks = [0, 0]
      for (let j = 0; j < 340; j++) {
        walkTick(j)
        for (let i = 0; i < 2; i++) peaks[i] = Math.max(peaks[i], family[i].voice.x)
        await new Promise((r) => setTimeout(r, 16))
      }
      if (peaks.some((x) => x < 0.1)) throw Error('Speech animation missing')
      for (let j = 0; j < 2100; j++) walkTick(j)
      if (!family.every((g) => g.settle === 1)) throw Error('Seating incomplete')
      camera.position.copy(world(-6.94, 1.1, -1.93))
      camera.lookAt(world(-6.94, 0.94, -4.18))
      draw(52)
    })
    await p.waitForTimeout(12100)
    // The boy calls down for pepperkaker directly after the seated exchange.
    const arrival = [0, 1, 2, 3, 34]
    if (
      lines.length !== arrival.length ||
      lines.some(
        ([id, start, duration, z, settle], i) =>
          id !== arrival[i] ||
          (i && start < lines[i - 1][1] + lines[i - 1][2] + (id === 34 ? 0 : 0.18)) ||
          (i >= 2 && settle !== 1) ||
          (!i && Math.abs(z) > 0.1),
      )
    )
      throw Error(JSON.stringify(lines))
    if (await p.evaluate(() => guestMusicBus.gain.value < 0.96)) throw Error('Music did not recover')
    const bump = async () => {
      await p.evaluate(() => {
        go(3)
        camera.position.copy(world(-0.98, 4.79, -8.34))
        look((-2.933 + 0.39) / 0.00221, 0)
        walkTick(0)
      })
      await p.keyboard.down('w')
      await p.evaluate(() => {
        for (let j = 0; j < 70; j++) walkTick(j)
        console.log('contact', local(camera.position.x, 0, camera.position.z).toArray().join(','))
      })
      await p.keyboard.up('w')
      await p.evaluate(async () => {
        let peak=0
        const boy=family[2]
        for(let j=0;j<110;j++){
          advanceFamily(.02,{x:-.98,z:-8.34},3.13,0)
          if(boy.talking===4) peak=Math.max(peak,boy.voice.x)
          await new Promise(r=>setTimeout(r,20))
        }
        if (peak<.1 || boy.voice.x>.01) throw Error('Boy speech or release missing')
      })
    }
    await bump()
    await p.evaluate(() => {
      for (let j = 0; j < 30; j++) walkTick(j)
    })
    await bump()
    if (lines.length !== arrival.length+2 || lines.slice(arrival.length).some(([id, , , , settle]) => id !== 4 || settle !== 1))
      throw Error('Bump response count')
    console.log('Arrival, dining and sofa dialogue passed')
  } finally {
    await browser.close()
  }
})()
