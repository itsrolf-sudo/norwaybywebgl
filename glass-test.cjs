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
    const p = await browser.newPage({
      hasTouch:true,viewport:{width:360,height:680},
      })
    p.on('console', (msg) => console.log(msg.text().slice(0, 2600)))
    p.on('pageerror', (msg) => console.log(msg))
    await p.goto((process.env.BASE_URL ?? 'http://127.0.0.1:3741') + '/index.html?testphysics')
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    await p.keyboard.press('w')
    await p.evaluate(() => {
      go(5)
      advance(.04,0,pet.p)
      window.portion=serveTest()
      wineState.fillTest()
      // Seat reservations start only when the checklist is complete.
      for (const item of ['cat','groceries','food','wine']) checkTask(item)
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
      window.glass = (i) => {
        let s = i < 3 ? -1 : 1,
          z = -5.128 + ((i % 3) - 1) * 0.941 - s * 0.211
        aimAt(-6.948 + s * 1.57, z - 0.3, -6.948 + s * 0.166, 1.006, z)
      }
    })
    const press = async (n) => {
      await p.tap('#action')
      await p.evaluate((n) => ticks(n), n)
    }


    await p.evaluate(()=>{
      for(const i of [0,1,3,4,2,5]){
        glass(i)
        if((label.textContent==='Pick up glass')!==(i===1)) throw Error('guest '+i)
      }
      glass(1)
    })
    await press(20)
    await p.evaluate(()=>{
      aimAt(.48,-2.55,.112,.444,-3.39)
      if(label.textContent==='Put down glass')throw Error('book')
      aimAt(.48,-2.55,.95,.444,-3.3)
      if(label.textContent==='Put down glass')throw Error('edge')
      aimAt(-8.518,-4.276,-7.114,.786,-3.976)
      if(label.textContent==='Put down glass')throw Error('occupied')
      aimAt(1.1,-14.2,1.21,.502,-15.11)
      if(label.textContent!=='Put down glass')throw Error('bedroom')
      draw(1)
    })
    await p.tap('#sip')
    await p.evaluate(()=>{ticks(42);if(wineState.levels[2]!==0)throw Error('sip')})
    await press(20)
    await p.evaluate(()=>{const g=wineState.glasses[2];aimAt(1.1,-14.2,g.x,g.base.y+.169,g.z)})
    await press(20)
    await p.evaluate(()=>{if(!document.querySelector("#sip").hidden)throw Error("empty glass still drinkable")})
    await p.evaluate(()=>{
      const now=performance.now.bind(performance)
      performance.now=()=>now()+3000
      draw(2)
      console.log('volume and intensity',wineState.levels.join(),U.wineVision.value.x)
      if(wineState.levels[2]!==0||U.wineVision.value.x!==.25)throw Error('empty or intensity')
    })
    await p.evaluate(()=>aimAt(1.1,-14.2,1.21,.502,-15.11))
    await press(20)
    await p.evaluate(()=>{if(wineState.carryingGlass())throw Error('empty glass stuck')})
  }finally{await browser.close()}
})()
