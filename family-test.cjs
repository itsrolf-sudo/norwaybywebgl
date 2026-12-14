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
      television.on = false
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
      if (family.some((g) => g.meal)) throw Error('Meal started before dialogue')
      window.portion = serveTest()
      wineState.fillTest()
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
    await p.waitForFunction(() => window.family[1].meal !== undefined, null, { timeout: 60000 })
    await p.evaluate(() => {
      const adults = family.slice(0, 2)
      for (let j = 0; j < 3500; j++) {
        advanceFamily(0.04, { x: 0, z: 0 }, 0, 0)
        if (adults.every((g) => g.meal.done)) break
      }
      if (
        family[2].meal ||
        !adults.every(
          (g) =>
            g.meal.done &&
            !g.meal.morsel.visible &&
            g.meal.arms.every((a) => a.joints.every((b) => Number.isFinite(b.quaternion.w))),
        )
      )
        throw Error('Invalid dinner completion or pose')
      if (portion.lengthSq() !== 0 || wineState.levels.join() !== '125,125,0,125,125,0')
        throw Error('Incorrect portions or glass levels')
    })
    await p.waitForFunction(()=>family[1].talking===5)
    await p.waitForFunction(()=>family[1].talking===null)
    await p.evaluate(()=>advanceFamily(.04,{x:0,z:0},0,0))
    await p.waitForFunction(()=>family[0].talking===6)
    await p.waitForFunction(()=>family[0].talking===null)
    await p.evaluate(()=>{
      for(let j=0;j<525;j++)advanceFamily(.04,{x:0,z:0},0,0)
      for(const on of [true,false,true,false]){
        television.on=on
        advanceFamily(.04,{x:0,z:0},0,0)
      }
    })
    await p.waitForFunction(()=>family[2].talking===7)
    await p.waitForFunction(()=>!family[2].pendingTV)
    await p.evaluate(()=>{
      for(const on of [true,false]){
        television.on=on
        advanceFamily(.04,{x:0,z:0},0,0)
      }
      if(family[2].pendingTV)throw Error('TV cooldown failed')
    })
  } finally {
    await browser.close()
  }
})()
