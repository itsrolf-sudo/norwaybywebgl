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
const events=[],stockMorningWine=()=>events.push('rack'),nightVisitor={endNight:()=>events.push('night')},refreshLighting=()=>events.push('light')
const endVisit=()=>events.push('visit'),stopGuestVoices=()=>events.push('voices'),finishFlybys=()=>events.push('birds')
let weatherStart=0,time=600
const listen=inside=>assert(inside&&morning)
${dawn}
function advance(t){${sleepBranch}}
illuminate(U,0)
const initial=JSON.stringify(U)
evening=1
illuminate(U,1)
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
    assert.equal(JSON.stringify(U),initial)
    assert.equal(weatherStart,time)
    assert(U.solar.value.y>0&&U.sunPower.value===1)
    if(tap)wakeFromBed()
  }
  if(morning&&lids.firstElementChild.style.transform==='translateY(-100%)'&&camera.position.y<1.01)
    openInBed=true
}
assert(openInBed&&!resting)
assert(camera.position.distanceTo(original)<1e-6&&camera.quaternion.angleTo(rotation)<1e-6)
assert.deepEqual(events,['visit','voices','birds','rack','night','light'])
assert.deepEqual(volumes,[true,false])
advanceEvening({active:true},{},.05)
assert(morning&&evening===0)
`)
for(const side of [-1,1])for(const fps of [20,30,60,120])for(const tap of [true,false])run(T,assert,side,1/fps,tap)
console.log('16 wake-up cases passed')

// A completed troll encounter remains latched. Restore the same deer once.
const deer=source('deer')
const tickDeer=source('main').match(/  updateDeer\?\.\(t,.*\)/)[0]
new Function('assert',`
const collider={},rounds=[collider],nightVisitor={hasSpawned:()=>true}
const model={},shadow={},points={},U={stagMatrix:{value:{makeScale:()=>({setPosition(){}})}}}
let hidden=false,last=0,castTime,blink,twitch,side,look
const updateDeer=${deer.slice(deer.indexOf('return (t, trollSpawned=false)'),deer.indexOf('    const d = camera.position.distanceTo(center)',deer.indexOf('return (t, trollSpawned=false)'))).trim().slice(7)}
  model.visible=shadow.visible=true
}
function draw(t,morning){${tickDeer}}
draw(10,false)
assert(hidden&&!model.visible&&!points.visible&&!rounds.length)
draw(20,true)
draw(21,true)
assert(!hidden&&model.visible&&shadow.visible&&last===-Infinity)
assert.deepEqual(rounds,[collider])
`)(assert)
