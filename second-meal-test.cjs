const assert=require('node:assert/strict')
const src=require('fs').readFileSync('dining-motion.js','utf8')
const run=new Function('m','Math',`
const foodUnits=8,sips=4,gestureDuration=6.1,i=m.seat
${src.slice(src.indexOf('const portionSize'),src.indexOf('const foodUnits'))}
${src.slice(src.indexOf('function schedule'),src.indexOf('export function startDining'))}
schedule(m)
let eating=0,drinking=0,bites=0,swallows=0
while(!m.done){
  if(m.paused || bites+swallows>=10)throw Error("stalled")
  const sip=m.sip, t=gestureDuration, seconds=(t-m.t)/m.speed
  if(sip){drinking+=seconds;swallows++}else{eating+=seconds;bites++}
  ${src.slice(src.indexOf('  if (t >= gestureDuration)'),src.indexOf('export function resetCutlery')).trim().slice(0,-1)}
}
return {eating,drinking,bites,swallows}`)
for(const seat of [0,1]){
 const math=Object.create(Math,{random:{value:()=>.5}})
 const meal=(secondPlate,wine)=>run({seat,food:0,wine,nextSip:1+seat,secondPlate,midPlayed:!secondPlate,secondBitePlayed:!secondPlate},math)
 const a=meal(false,0),b=meal(true,0)
 assert.equal(a.bites,5);assert.equal(b.bites,2)
 assert.equal(b.swallows,4);assert.equal(b.drinking,a.drinking)
 assert.equal(meal(true,4).eating,b.eating)
 assert(Math.abs(b.eating/a.eating-.30)<.025)
 console.log({seat,first:a.eating,second:b.eating,wine:b.drinking})
}
