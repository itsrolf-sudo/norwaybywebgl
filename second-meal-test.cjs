const assert=require('node:assert/strict')
const src=require('fs').readFileSync('dining-motion.js','utf8')
// Extract just the completed-gesture branch. The pose solver's return
// value belongs to the animation caller, not this simulated meal loop.
const completion=src.match(/^  if \(t >= gestureDuration\) \{[^]*?^  \}/m)[0]
const run=new Function('m','Math',`
const foodUnits=8,sips=4,gestureDuration=6.1,i=m.seat
${src.slice(src.indexOf('const portionSize'),src.indexOf('const foodUnits'))}
${src.slice(src.indexOf('function schedule'),src.indexOf('export function startDining'))}
schedule(m)
const cues=[]
let eating=0,drinking=0,bites=0,swallows=0
while(!m.done){
  if(m.paused){
    cues.push([m.paused,bites,m.food])
    if(m.paused==='second')m.secondBitePlayed=true
    if(m.paused==='middle')m.midPlayed=true
    m.paused=false
  }
  if(bites+swallows>=10)throw Error("stalled")
  const sip=m.sip, t=gestureDuration, seconds=(t-m.t)/m.speed
  if(sip){drinking+=seconds;swallows++}else{eating+=seconds;bites++}
  ${completion}
}
return {eating,drinking,bites,swallows,cues}`)
for(const seat of [0,1]){
 const math=Object.create(Math,{random:{value:()=>.5}})
 const meal=(secondPlate,wine)=>run({seat,food:0,wine,nextSip:1+seat,secondPlate},math)
 const a=meal(false,0),b=meal(true,0)
 assert.equal(a.bites,4);assert.equal(b.bites,2)
 assert.equal(b.swallows,2);assert.equal(b.drinking,a.drinking)
 assert.equal(meal(true,4).eating,b.eating)
 const halfway=['middle',3,4]
 assert.deepEqual(a.cues,seat?[halfway]:[['second',2,2],halfway])
 assert.deepEqual(b.cues,[])
 assert(a.eating<.7*(seat?30.19:27.08))
 assert(b.eating>8 && b.eating<9 && b.eating<a.eating)
 assert.equal(a.swallows,2)
 assert.equal(meal(true,2).swallows,1)
 assert.equal(meal(true,3.5).swallows,1)
 assert(Math.abs(2*b.drinking-(seat?23.53448276:21.66666667))<1e-6)
 console.log({seat,first:a.eating,second:b.eating,wine:b.drinking})
}
