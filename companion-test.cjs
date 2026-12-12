const {chromium} = require('playwright-core')
;(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader'],
  })
  try {
    const page = await browser.newPage({viewport:{width:640,height:360}})
    page.on('pageerror', console.error)
    await page.goto((process.argv[2] || 'http://127.0.0.1:3741') + '/index.html?testphysics')
    await page.waitForFunction(()=>window.ready && window.pet,null,{timeout:90000})
    console.log(await page.evaluate(()=>{
      const toes = ['LeftFront','RightFront','LeftHind','RightHind'].map(
        name => pet.model.getObjectByName(name+'ToeBase'))
      const actual = pet.p.clone()
      function checkPose(){
        toes.forEach((bone,index)=>{
          bone.getWorldPosition(actual)
          if(!(actual.distanceTo(U.catJoints.value[index]) < 1e-6))
            throw Error('Out-of-sync shadow for '+bone.name)
        })
      }
      const arrivals=[]
      for(const [x,y,z] of [[-2.97,3.13,-7.28],[3.9,3.13,-8.14],[1.9,0,-11.6],[-5.6,0,-7.86],[.2,0,-1.2]]){
        camera.position.copy(world(x,y+1.66,z))
        let reached=false
        for(let i=0;i<1500;i++){
          const last=pet.p.clone()
          pet.update(1/30)
          checkPose()
          if(last.distanceTo(pet.p)>.15) throw Error('Discontinuous movement')
          if(Math.hypot(x-pet.p.x,z-pet.p.z,y-pet.p.y)<1.14){
            arrivals.push([x,z,i/30])
            reached=true
            break
          }
        }
        if(!reached) throw Error('Unreachable destination '+[x,y,z])
      }
      for(let i=0;i<180;i++){pet.update(1/60); checkPose()}
      return arrivals
    }))
  } finally { await browser.close() }
})()
