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
      if (eveningPhase() !== 0) throw Error('Early sunset')
      go(5)
      ;['cat', 'food', 'wine', 'vacuum', 'music', 'groceries', 'lights'].forEach((x) => checkTask(x))
    })
    await p.waitForFunction(() => window.family, null, { timeout: 65000 })
    await p.evaluate(() => {
      window.dispatchEvent(new KeyboardEvent('keyup', { key: 'w' }))
      const player={x:3,z:-13}
      camera.position.copy(world(3,1.66,-13))
      const boy=family[2]
      let placed=false
      for(let i=0;i<1450;i++){
        if(!placed && boy.inside){
          pet.p.set(-4,1.61,-4.3)
          placed=true
        }
        advanceFamily(.033,player,0,1,pet.p)
        pet.update(.033,performance.now(),guestInWay,family)
        if(boy.inside && boy.wait>.12)throw Error('Boy had to wait for cat')
      }
      if(!placed || family.some(g=>g.settle!==1))throw Error('Blocked on arrival')
      console.log('Arrived')
      camera.position.copy(world(3,1.66,-13))
      for(const [name,start,end,cat] of [
        ['down',V(-3,3.13,-7.4),V(-2,0,-1.4),V(-4,1.61,-4.3)],
        ['up',V(-2,0,-1.4),V(-3,3.13,-7.4),V(-4,1.61,-4.3)],
        ['kitchen',V(-2,0,-1.4),V(-6.3,0,-3.3),V(-4,0,-1.6)],
        ['bedroom',V(3.9,0,-8),V(3.9,0,-12),V(3.9,0,-10)]
      ]){
        const route=pet.nav.path(start,end)
        if(!route.length)throw Error('Unreachable')
        const actor={active:true,p:start,route,target:end,seat:end,settle:0}
        pet.reset()
        camera.position.copy(world(3,1.66,-13))
        pet.p.copy(cat)
        for(let i=0;i<600 && route.length;i++){
          const prev=pet.p.clone()
          pet.update(.033,performance.now(),null,[actor])
          if(prev.distanceTo(pet.p)>.15)throw Error('Cat jumped')
          const next=route[0]
          start.lerp(next,Math.min(1,.026/start.distanceTo(next)))
          if(start.distanceTo(next)<.001)route.shift()
          if(start.distanceTo(pet.p)<.42)throw Error('Conflict '+name+' '+i)
        }
        if(route.length)throw Error('Stair timeout')
        const refuge=pet.p.clone()
        camera.position.copy(world(name==="up"?2:-1,1.66,-3))
        actor.settle=1
        for(let j=0;j<100;j++)pet.update(.033,performance.now(),null,[actor])
        if(pet.p.distanceTo(refuge)<.4)throw Error('Cat did not resume '+name)
        console.log('Clear',name)
      }
      // Simultaneous traffic in the main passage, with the cat on the centerline.
      pet.reset()
      pet.p.set(0,0,-1.44)
      const pair=[[-2,0,-1.44],[0,0,-3]].map(([x,y,z],i)=>{
        const p=V(x,y,z), target=i?V(0,0,-.4):V(1.8,0,-1.44)
        return {active:true,p,target,seat:target,route:pet.nav.path(p,target),settle:0}
      })
      for(let i=0;i<220;i++){
        pet.update(.033,performance.now(),null,pair)
        for(const g of pair){
          if(!g.route.length){g.settle=1;continue}
          const n=g.route[0]
          g.p.lerp(n,Math.min(1,.023/g.p.distanceTo(n)))
          if(g.p.distanceTo(n)<.001)g.route.shift()
          if(g.p.distanceTo(pet.p)<.41)throw Error('Crossing conflict')
        }
      }
      if(pair.some(g=>g.route.length))throw Error('Crossing timeout')
      console.log('Clear simultaneous traffic')
    })
  }finally{await browser.close()}
})()
