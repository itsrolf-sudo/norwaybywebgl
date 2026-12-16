const fs=require('fs'), assert=require('node:assert/strict')
const s=fs.readFileSync('family.js','utf8')
const cue=s.slice(s.indexOf('  if(dialogueStage===8'),s.indexOf('  // Undefined on first sitting'))
const sound=fs.readFileSync('sound.js','utf8')
const exchange=sound.slice(sound.indexOf('let responsePending'),sound.indexOf('  return queue')+14).replace('export ','')+'\n}'
const run=new (Object.getPrototypeOf(async()=>{}).constructor)('assert',`
let dialogueStage=8,clock=10,audioDay=1,queue=Promise.resolve(),voices=[],guests=[{settle:1,patio:true},{settle:.9,patio:true}]
const musicBus={gain:{setTargetAtTime(){}}},ctx={},preloadVoices=()=>{}
const played=[]
let finish
const line=(g,n)=>new Promise(r=>{played.push([guests.indexOf(g),n]);finish=r})
${exchange}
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
dialogueStage=8;guests=guests.map(()=>({settle:1,patio:true}))
tick();await flush()
const old=guests
audioDay++;dialogueStage=0;guests=[{},{}]
finish();await flush()
assert.equal(played.length,3)
assert(old.concat(guests).every(g=>g.riseAt==null))
console.log('Queue order, single dispatch, response completion and reset cancellation passed')
`)
run(assert)
