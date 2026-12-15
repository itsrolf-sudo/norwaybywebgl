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
      const pose=(x,z,tx,ty,tz,up=false)=>{go(up?3:5);camera.position.copy(world(x,up?4.785:1.66,z));camera.lookAt(world(tx,ty,tz));look(((up?-2.933:.016)-camera.rotation.y)/.00221,((up?-.237:-.124)-camera.rotation.x)/.00217)}
      const tick=(n=1)=>{for(let j=0;j<n;j++)advance(.025,j*.025,pet.p);return document.getElementById('label').textContent}
      const hit=(k='e')=>{window.dispatchEvent(new KeyboardEvent('keydown',{key:k}));window.dispatchEvent(new KeyboardEvent('keyup',{key:k}))}
      const anchor=scene.getObjectByName("Movable surface shadows").geometry.attributes.anchor
      const f=floorTest
      const assert=(condition,msg)=>{if(!condition)throw Error(msg)}
      const grounded=o=>assert(Math.abs(anchor.getY(o.shadowId)-o.y)+Math.abs(anchor.getX(o.shadowId)-o.x)+Math.abs(anchor.getZ(o.shadowId)-o.z)<.0001,'contact '+o.label)
      assert(f.items.length===19&&f.routes.length>100,'missing cabin items or guest routes')
      const pickup=o=>{
        const msg=tick()
        assert(f.target===o,'target '+o.label+' got '+msg)
        hit()
        assert(f.held===o&&anchor.getY(o.shadowId)<-99,'pickup shadow')
      }
      const place=o=>{
        const msg=tick(26)
        assert(f.valid&&f.ghost.visible,'invalid '+o.label+' '+msg)
        hit()
        tick(50)
        assert(!f.held&&!f.awake.size,'physics sleeping')
        grounded(o)
      }
      for(const i of [0,17,18]){
        const o=f.items[i]
        pose(o.x,-11.67,o.x,o.h*.54,o.z)
        pickup(o)
        pose(1.5,-12,1.45,0,-13.45)
        tick(26)
        if(i===0)hit('r')
        else document.getElementById('sip').click()
        place(o)
        assert(Math.abs(o.yaw-o.home.yaw-Math.PI/12)<.001,'rotate')
        console.log('moved',o.label,o.x,o.y,o.z)
        assert(pet.nav.path({x:1.5,z:-12,y:0},{x:1.5,z:-15,y:0}).every(c=>Math.abs(c.x-o.x)>o.block.w||Math.abs(c.z-o.z)>o.block.d),'cat route')
        pickup(o)
        restartDay()
        assert(!f.held&&o.x===o.home.x,'reset in hand')
        grounded(o)
      }
      // Cover every wrapped mesh, including the low boxes behind the front row.
      for(const o of f.items.filter(item=>item.gift)){
        let found=false
        angles: for(const height of [.8,.57,.38,.93])for(const dx of [0,-.55,.55,-1,1,-1.42,1.42]){
          pose(o.x+dx,-8.11,o.x,o.y+o.h*height,o.z+o.d*.5)
          tick()
          if(f.target===o){found=true;break angles}
        }
        assert(found,'inaccessible present '+f.items.indexOf(o))
        pickup(o)
        restartDay()
      }
      console.log("Picked up all 16 presents")
      const gift=f.items[1]
      pose(-1.87,-8.1,-1.87,.15,-9.59)
      pickup(gift)
      pose(-3.99,-1,-3.99,0,-2.14)
      tick(35)
      assert(!f.valid,'stair placement')
      hit()
      assert(f.held===gift,'invalid release')
      for(const i of [2,3]){
        assert(f.items[i].y===gift.home.y,'floating stack')
        grounded(f.items[i])
      }
      pose(-.9,-9.19,-.9,3.13,-7.95,true)
      place(gift)
      assert(gift.y>=3.12,'loft height')
      capture()
      pickup(gift)
      pose(-1.1,-8.1,-1.1,0,-9.13)
      tick(30)
      assert(!f.valid,'occupied floor')
      restartDay()
      for(const o of f.items){
        grounded(o)
        assert(o.y===o.home.y&&o.parent===o.initial,'reset stack')
      }
      console.log('Stack fall, loft drop, pickup, contacts and reset passed')
      pose(-1.87,-8.1,-1.87,.15,-9.59)
      tick();capture()
      U.roomLights.value.set(0,0);drawEvening(1,6)
      if(gl.getContext().getError())throw Error('WebGL failed')
      return frames
    })
    if(process.env.CAPTURE)frames.forEach((data,i)=>require('fs').writeFileSync(process.env.CAPTURE+i+'.png',Buffer.from(data.split(',')[1],'base64')))
  }finally{await browser.close()}
})()
