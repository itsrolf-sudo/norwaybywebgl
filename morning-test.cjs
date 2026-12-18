const T=require('three'), assert=require('node:assert/strict')
const source=name=>require('fs').readFileSync(name+'.js','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
const explore=source('explore')
const sleepBranch=explore.slice(explore.indexOf('  if(resting) {'),explore.indexOf('\n  else {',explore.indexOf('  if(resting) {')))
const dawn=source('main').match(/function morningLight\(\)\{[^}]+\}/)[0]
const run=new Function('T','assert','side','dt','tap',`
const {Vector3}=T,world=(...args)=>new Vector3(...args),camera=new T.PerspectiveCamera()
const sm=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
const volumes=[],sleepVolume=v=>volumes.push(v)
const lids={firstElementChild:{style:{}},lastElementChild:{style:{}}}
const document={getElementById:()=>lids,body:{classList:{add(){},remove(){}}}}
${source('sleep')}
${source('evening').replaceAll('keys','skyKeys')}
const U={}
for(const key of 'zenith horizonLight skyRatio afterglow diskDir moonDir solar sunTint sunPower dusk penumbra'.split(' ')) U[key]={value:new Vector3()}
let weatherDirty=false,cacheTime=20,yaw,pitch,feet,height,keys,birdsPending=true
const events=[],nightVisitor={endNight:()=>events.push('night')},refreshLighting=()=>events.push('light')
const endVisit=()=>events.push('visit'),stopGuestVoices=()=>events.push('voices'),finishFlybys=()=>events.push('birds')
const listen=(inside,t,day)=>assert(inside&&day)
${dawn}
function advance(t){${sleepBranch}}
evening=1
camera.position.set(-1.6,1.66,-12.96+side*1.65)
camera.rotation.set(-.55,side>0?-.39:Math.PI-.39,0,'YXZ')
const original=camera.position.clone(),rotation=camera.quaternion.clone()
lieDown(side)
let openInBed=false
for(let t=0;t<20&&resting;t+=dt){
  const before=morning
  advance(t)
  if(!before&&morning){
    for(const lid of Object.values(lids))assert.equal(lid.style.transform,'translateY(0%)')
    assert(weatherDirty&&cacheTime===-1&&!birdsPending)
    assert.equal(U.dusk.value,0)
    assert(U.solar.value.y>0&&U.sunPower.value===1)
    if(tap)wakeFromBed()
  }
  if(morning&&lids.firstElementChild.style.transform==='translateY(-100%)'&&camera.position.y<1.01)
    openInBed=true
}
assert(openInBed&&!resting)
assert(camera.position.distanceTo(original)<1e-6&&camera.quaternion.angleTo(rotation)<1e-6)
assert.deepEqual(events,['visit','voices','birds','night','light'])
assert.deepEqual(volumes,[true,false])
advanceEvening({active:true},{},.05)
assert(morning&&evening===0)
`)
for(const side of [-1,1])for(const fps of [20,30,60,120])for(const tap of [true,false])run(T,assert,side,1/fps,tap)
console.log('16 wake-up cases passed')
