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
    p.setDefaultNavigationTimeout(150000)
    await p.goto((process.env.BASE_URL||'http://127.0.0.1:5082')+'/index.html?testphysics')
    await p.waitForFunction(() => window.ready, null, { timeout: 90000 })
    const frames=await p.evaluate(()=>{
      const frames=[]
      const capture=()=>{U.focusPoint.value.w=0;draw(4);frames.push(gl.domElement.toDataURL())}
      const pose=(x,z,tx,ty,tz)=>{go(5);camera.position.copy(world(x,1.66,z));camera.lookAt(world(tx,ty,tz));look((.016-camera.rotation.y)/.00221,(-.124-camera.rotation.x)/.00217)}
      const tick=(n=1)=>{for(let j=0;j<n;j++)advance(.025,j*.025,pet.p);return document.getElementById('label').textContent}
      const hit=(k='e')=>{window.dispatchEvent(new KeyboardEvent('keydown',{key:k}));window.dispatchEvent(new KeyboardEvent('keyup',{key:k}))}
      const log=[]
      const shadows=scene.getObjectByName("Movable surface shadows").geometry
      const anchor=shadows.attributes.anchor
      function check(item,hidden=false){
        const i=item.shadowId
        if(i==null)throw Error("unregistered")
        if(hidden?anchor.getY(i)>-99:Math.abs(item.pos.x-anchor.getX(i))+Math.abs(item.pos.y-anchor.getY(i))+Math.abs(item.pos.z-anchor.getZ(i))>.001)throw Error('shadow '+item.label)
      }
      const cup=props.items.find(o=>o.label==='coffee cup')
      pose(-.22,-2.6,-.156,.50,-3.705);log.push(tick());check(cup);capture();hit();check(cup,true)
      pose(-.15,-2.6,-.189,.444,-3.23);log.push(tick(23));hit();log.push(tick(22),cup.pos.toArray());check(cup);pose(-.22,-2.6,-.156,.50,-3.705);capture();pose(-.15,-2.6,-.189,.444,-3.23);tick();hit()
      pose(-.22,-2.6,-.156,.444,-3.705);log.push(tick(23));hit();log.push(tick(22),cup.pos.toArray())
      check(cup);serveTest();playerFood.value=.625
      pose(-8.04,-5.1,-7.247,.812,-5.128);log.push(tick());hit('g')
      pose(-6.39,-8.52,-6.33,.966,-9.36);log.push(tick(22));hit();log.push(tick(21),playerFood.value)
      wineState.fillTest()
      const g=wineState.glasses[2]
      pose(-8,-4.93,g.x,.951,g.z);log.push(tick());hit()
      pose(.15,-2.58,.15,.444,-3.79);log.push(tick(24));hit();log.push(tick(24),g.base.y,wineState.levels[2])
      log.push([playerFood.value,g.base.y,wineState.levels[2],cup.home.distanceTo(cup.pos),props.items.length])
      if(Math.abs(anchor.getY(g.shadowId)-.444)>.001)throw Error("glass")
      log.push(shadows.instanceCount)
      console.log(JSON.stringify(log));draw(4);U.roomLights.value.set(0,0);drawEvening(1,6);if(gl.getContext().getError())throw Error('WebGL failed')
      return frames
    })
    if(process.env.CAPTURE)frames.forEach((data,i)=>require('fs').writeFileSync(process.env.CAPTURE+i+'.png',Buffer.from(data.split(',')[1],'base64')))
  }finally{await browser.close()}
})()
