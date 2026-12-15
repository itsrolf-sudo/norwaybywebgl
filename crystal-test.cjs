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
    const w = Number(process.argv[2] || 660),
      p = await browser.newPage({
        viewport: { width: w, height: Math.round(w * 0.5625) },
      })
    const errors=[]
    p.on('console', msg=>{if(msg.type()==='error')errors.push(msg.text())})
    p.on('pageerror', error=>errors.push(error.message))
    await p.goto((process.env.BASE_URL ?? 'http://127.0.0.1:3741') + '/index.html?testphysics')
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })

    const fs = require('fs')
    const out = fs.mkdtempSync(require('path').join(require('os').tmpdir(),'cabin-glass-'))
    console.log('Glass comparison frames in',out)
    // Empty foreground glass, two filled glasses, no selection highlight.
    await p.evaluate(()=>{go(5);advance(.02,1,pet.p);serveTest();wineState.fillTest(2);U.focusPoint.value.w=0})
    for(const [i,phase,k] of [[0,0,1],[1,.62,1],[2,1,1],[3,1,0]]){
      const image=await p.evaluate(([i,x,k])=>{
        U.roomLights.value.set(k,k)
        camera.position.copy(world(-7.47,1.036,-4.82))
        camera.lookAt(wineState.glasses[2].base.clone().add(V(0,.12,0)))
        drawEvening(x,13)
        if(gl.getContext().getError())throw Error("WebGL error")
        return gl.domElement.toDataURL()
      },[i,phase,k])
      fs.writeFileSync(out+'/'+['day','dusk','night','candles'][i]+'.png',Buffer.from(image.split(',')[1],'base64'))
    }
    if(errors.length)throw Error(errors.join("\n"))
  }finally{await browser.close()}
})()
