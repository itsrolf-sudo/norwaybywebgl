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
  const pair = [0,1].map(i=>({i,settle:1,meal:{done:true}}))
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
  man.meal.seconds=woman.meal.seconds=true
  at(31);at(45.99)
  assert(!end)
  at(46);release();end();await Promise.resolve()
  at(61);release();end();await Promise.resolve()
  assert.deepEqual(lines,[12,13])
  // Queued behind a different conversation, then plated before playback.
  at(76);at(91)
  man.meal.newFood=true
  release();await Promise.resolve()
  assert.deepEqual(lines,[12,13])
  at(91);release();end();await Promise.resolve()
  man.meal.newFood=false
  man.meal.secondPlate=true
  woman.meal.done=false
  at(106)
  assert(!end,'drinking')
  woman.meal.done=true
  at(108);release();end();await Promise.resolve()
  assert.deepEqual(lines,[12,13,13,13])
  woman.meal.newFood=true
  at(150)
  assert(!end)
  update=servingDialogue(exchange)
  man.meal.secondPlate=woman.meal.newFood=false
  at(0);at(14.99);assert(!end)
  at(15);release();end()
  assert.equal(lines.at(-1),12)
  for(const id of [12,13,14,15,16,17]){
    const pcm=require('node:child_process').execFileSync('ffmpeg',['-v','error','-i',
      'guest-'+id+'.mp3','-ar','16000','-ac','1','-f','s16le','-'])
    const env=Buffer.from(speech[id],'base64')
    assert(Math.abs(env.length/150-pcm.length/32000)<.021)
    assert(Math.max(...env.filter((_,i)=>i%3===0))>85)
    console.log(id,pcm.length/32000,'s',env.length/3,'facial frames')
  }
  console.log('Cadence, turn order, queued cancellation, wine pause and reset passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
