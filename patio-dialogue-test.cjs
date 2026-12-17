const fs=require('fs'), assert=require('node:assert/strict')
const s=fs.readFileSync('family.js','utf8')
const cue=s.slice(s.indexOf('  if(dialogueStage===8'),s.indexOf('  // Undefined on first sitting'))
const sound=fs.readFileSync('sound.js','utf8')
const exchange=sound.slice(sound.indexOf('let responsePending'),sound.indexOf('  return queue')+14).replace('export ','')+'\n}'
const motionCode=fs.readFileSync('dining-motion.js','utf8')
const schedule=motionCode.slice(motionCode.indexOf('function schedule'),motionCode.indexOf('export function startDining'))
const refill=motionCode.slice(motionCode.indexOf('  if (m.seconds'),motionCode.indexOf('  const speaking ='))
const run=new (Object.getPrototypeOf(async()=>{}).constructor)('assert',`
let dialogueStage=8,clock=10,audioDay=1,queue=Promise.resolve(),voices=[],guests=[{settle:1,patio:true},{settle:.9,patio:true}]
const musicBus={gain:{setTargetAtTime(){}}},ctx={},preloadVoices=()=>{}
const played=[]
let finish
const delays=[]
const line=(g,n,delay)=>new Promise(r=>{delays.push(delay);played.push([guests.indexOf(g),n]);finish=r})
${exchange}
const foodUnits=8,sips=4
${schedule}
function resumeGesture(m){${refill}}
const guestSeats=[0,1],capacity=125,levels=[62.5,125,125]
let held=0,motion=null
const carryingGlass=i=>held===i,servingGuest=()=>!!motion,restoreGuestGlasses=()=>{}
${fs.readFileSync('wine-service.js','utf8').split('export function resumeWine')[1].split('function refillGuest')[0].replace(/^/, 'function resumeWine')}
function tick(){
const [man,woman]=guests
${cue}
}
const flush=()=>new Promise(r=>setImmediate(r))
tick();await flush();assert.equal(played.length,0)
guests[1].settle=1
for(let i=0;i<50;i++)tick()
await flush()
assert.deepEqual(played,[[1,16]])
finish();await flush()
assert.deepEqual(played,[[1,16],[0,17]])
assert(guests.every(g=>g.riseAt==null))
clock=18
finish();await flush()
assert.deepEqual(guests.map(g=>g.riseAt),[18,18.58])
tick();await flush()
assert.equal(played.length,2)
guests.forEach((g,seat)=>{g.returning=true;g.meal={seat,food:8,wine:4,seconds:true,done:true,departed:true,done:true,secondPlate:true}})
guests[1].settle=.8
tick()
assert(guests.every(g=>g.meal.departed))
held=-1;motion={id:1};guests[1].settle=1
tick()
assert.equal(guests[0].meal.newWine,.5)
assert(guests[1].meal.departed)
motion=null;resumeGesture(guests[0].meal)
assert(guests[0].meal.sip && guests[0].meal.wine===2)
tick();tick()
assert.equal(guests[1].meal.newWine,1)
assert.equal(guests[0].meal.newWine,false)
assert.equal(dialogueStage,11)
resumeGesture(guests[1].meal)
assert(guests[1].meal.sip && guests[1].meal.wine===0)
dialogueStage=8;guests=guests.map(()=>({settle:1,patio:true}))
tick();await flush()
const old=guests
audioDay++;dialogueStage=0;guests=[{},{}]
finish();await flush()
assert.equal(played.length,3)
assert(old.concat(guests).every(g=>g.riseAt==null))
guests.push({})
let dancing=true
const landing=()=>exchange([guests[2],guests[1]],23,()=>dancing)
landing();await flush()
assert.deepEqual(played.slice(3),[[2,23]])
finish();await flush()
assert.deepEqual(played.slice(3),[[2,23],[1,24]])
assert.equal(delays.at(-1),.26)
finish();await flush()
landing();await flush()
dancing=false
finish();await flush()
assert.deepEqual(played.slice(5),[[2,23]])
console.log('Queue order, single dispatch, response completion and reset cancellation passed')
`)
run(assert)
