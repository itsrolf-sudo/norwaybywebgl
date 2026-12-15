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
    await p.waitForFunction(() => window.ready, null, { timeout: 180000 })
    await p.keyboard.press('w')
    await p.evaluate(() => {
      if (eveningPhase() !== 0) throw Error('Early sunset')
      go(5)
      advance(.033,0,pet.p);wineState.fillTest()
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
      console.log('All seated', eveningPhase())
console.log(family.map(g=>[g.p.x,g.p.z,g.anchor.x,g.anchor.z].join()).join(";"));serveTest()})
await p.waitForFunction(()=>family[1].meal!==undefined,null,{timeout:85000})
await p.evaluate(()=>{
 window.ticks=n=>{for(let j=0;j<n;j++)advance(.04,100+j*.04,pet.p)}
 window.aimBed=side=>{
   go(6);camera.position.copy(world(-1.6,1.66,-12.96+side*1.65))
   look((.643-(side===1?-.39:Math.PI-.39))/.00221,(-.149+.58)/.00217)
   ticks(2); console.log("aim",label.textContent, camera.position.toArray().join())
 }
 aimBed(1)
 if(label.textContent==="Go to sleep")throw Error("early")
 family[0].meal.done=true;ticks(2)
 if(label.textContent==="Go to sleep")throw Error("early one")
 family[1].meal.done=true;ticks(2)
 console.log("after",label.textContent)
 if(label.textContent!=="Go to sleep")throw Error("missing")
 action.click()
 ticks(105);draw(1)
 console.log('pillow',camera.position.toArray().join(),document.body.className)
})
await p.keyboard.press('1')
await p.evaluate(()=>{ticks(16);draw(1)})

await p.evaluate(()=>{ticks(70);draw(1)})
await p.evaluate(()=>{
 const pos=local(camera.position.x,0,camera.position.z)
 if(Math.abs(pos.x+1.89)>.01 || Math.abs(camera.position.y-.993)>.01 || !document.body.classList.contains('sleeping'))throw Error('pillow')
})
await p.keyboard.press("e")
await p.evaluate(()=>{ticks(120);if(document.body.classList.contains("sleeping"))throw Error("wake");aimBed(-1);if(label.textContent!=="Go to sleep")throw Error("other side");action.click();ticks(185);console.log("other OK")})
await p.touchscreen.tap(100,100)
await p.evaluate(()=>{ticks(120);if(document.body.classList.contains('sleeping'))throw Error('touch wake')})
}finally{await browser.close()}})()
