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
    for(let day=0; day<3; day++){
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
await p.evaluate(side=>{
 window.ticks=n=>{for(let j=0;j<n;j++)advance(.04,100+j*.04,pet.p)}
 window.aimBed=side=>{
   go(6);camera.position.copy(world(-1.6,1.66,-12.96+side*1.65))
   look((.643-(side===1?-.39:Math.PI-.39))/.00221,(-.149+.58)/.00217)
   ticks(2); console.log("aim",label.textContent, camera.position.toArray().join())
 }
 aimBed(side)
 if(label.textContent==="Go to sleep")throw Error("early")
 wineState.remaining[0]=0
 wineState.bottles[0].visible=false
 wineState.glasses[2].base.x=999
 U.roomLights.value.set(0,0)
 U.wineVision.value.x=1
 family[0].meal.done=true;ticks(2)
 if(label.textContent==="Go to sleep")throw Error("early one")
 family[1].meal.done=true;ticks(2)
 console.log("after",label.textContent)
 if(label.textContent!=="Go to sleep")throw Error("missing")
 action.click()
 ticks(105);draw(1)
 console.log('pillow',camera.position.toArray().join(),document.body.className)
},day%2 ? -1 : 1)
await p.keyboard.press('1')
await p.evaluate(()=>{ticks(16);draw(1)})

await p.evaluate(()=>{ticks(70);draw(1)})
await p.evaluate(()=>{
 const assert=(test,name)=>{if(!test)throw Error(name)}
 assert(document.body.classList.contains('sleeping'),'closed')
 assert(camera.position.distanceTo(V(0,2.45,0))<.01,'spawn')
 assert(eveningPhase()===0 && U.dusk.value===0,'daylight')
 assert(!family.some(g=>g.active||g.meal||g.settle||g.body.visible),'family')
 assert(!window.santa && !rounds.some(o=>Math.hypot(o.x-world(2.27,0,7.46).x,o.z-world(2.27,0,7.46).z)<.01),'Santa returned')
 assert(!document.querySelector('[data-task].done') && !document.querySelector('#checklist').hidden,'checklist')
 assert(!wineState.levels.some(Boolean)&&wineState.remaining.every(x=>x===750),'wine')
 assert(U.mealState.value===0&&scene.getObjectByName('Original table settings').visible,'food')
 assert(wineState.bottles[0].visible && wineState.glasses[2].base.x!==999,'props')
 assert(U.roomLights.value.x===1&&U.roomLights.value.y===1&&!U.wineVision.value.x,'lighting and vision')
 assert(television.on && !vacuum.running && !vacuum.cycle,'devices')
 console.log("reset",scene.children.length,rounds.length,gl.info.memory.geometries)
 const counts=[scene.children.length,rounds.length]
 if(window.counts)assert(counts.join()===window.counts.join(),'duplicate objects')
 window.counts=counts
})
if(day)await p.touchscreen.tap(100,100)
else await p.keyboard.press('e')
await p.evaluate(()=>{ticks(85);if(document.body.classList.contains('sleeping'))throw Error('wake');console.log('awake')})
}
}finally{await browser.close()}})()
