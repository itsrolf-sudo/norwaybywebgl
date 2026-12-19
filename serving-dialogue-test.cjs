const assert = require('node:assert/strict')
const { buildSync } = require('esbuild')
const { servingDialogue } = requireModule('serving-dialogue.js')
const { speech } = requireModule('speech.js')
function requireModule(file) {
  const exports = {}
  const js = buildSync({entryPoints:[file],format:'cjs',write:false}).outputFiles[0].text
  new Function('module',js)(exports)
  return exports.exports
}
async function test(){
  const pair = [0,1].map(i=>({i,settle:1,meal:{food:7,done:false,t:2}}))
  const [man,woman]=pair
  const lines=[]
  let release, end
  function exchange([g], id, valid) {
    assert.equal(id,12+g.i)
    assert(!end,'duplicate pending request')
    return new Promise(resolve=>{
      end=()=>{end=null;resolve()}
      release=()=>{if(valid())lines.push(id);else end()}
    })
  }
  let update=servingDialogue(exchange)
  const at=t=>update(pair,t)
  at(30)
  assert(!end)
  async function play(t){
    at(t);release();end();await Promise.resolve()
  }
  // A final sip is still scheduled. No need to wait for wine or the other plate.
  Object.assign(woman.meal,{food:8,t:-.5})
  at(31);release()
  Object.assign(man.meal,{food:8,done:true})
  at(32);end();await Promise.resolve()
  await play(33)
  assert.deepEqual(lines,[13,12])
  at(47.53);assert(!end)
  assert.equal(woman.meal.checkItem,'plate')
  assert.equal(woman.meal.checkUntil,48)
  at(47.99);assert(!end)
  woman.meal.done=true
  at(48);woman.meal.newFood=true
  release();await Promise.resolve()
  await play(49)
  assert.deepEqual(lines,[13,12,12])
  man.meal.done=false
  at(64);assert(!end)
  man.meal.done=true
  await play(65)
  man.meal.secondPlate=true
  at(90);assert(!end)
  update=servingDialogue(exchange)
  man.meal.secondPlate=woman.meal.newFood=false
  await play(0);await play(1)
  assert.deepEqual(lines.slice(-2),[12,13])
  at(16);man.meal.departed=woman.meal.departed=true
  release();await Promise.resolve()
  at(50);assert(!end)
  assert.equal(lines.length,6)
  for(const id of [12,13,14,15,16,17]){
    const pcm=require('node:child_process').execFileSync('ffmpeg',['-v','error','-i',
      'guest-'+id+'.mp3','-ar','16000','-ac','1','-f','s16le','-'])
    const env=Buffer.from(speech[id],'base64')
    assert(Math.abs(env.length/200-pcm.length/32000)<.021)
    assert(Math.max(...env.filter((_,i)=>i%4===0))>85)
    console.log(id,pcm.length/32000,'s',env.length/4,'facial frames')
  }
  console.log('Cadence, turn order, queued cancellation, wine pause and reset passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
