const assert = require('node:assert/strict')
const {Vector3} = require('three')
const js = require('esbuild').buildSync({entryPoints:['guidance.js'],format:'cjs',write:false})
const api = {}
new Function('module',js.outputFiles[0].text)(api)
const {updateGuidance, queueDisposal, playDisposal}=api.exports

async function test(){
  const out=new Vector3()
  const diners=[{food:7},{food:8,wine:2},{food:8}]
  updateGuidance(out,diners,false,0)
  assert(out.y>0 && !out.x && !out.z)
  diners[0].food=8
  diners[1].newFood=true
  updateGuidance(out,diners,true,.75)
  assert(out.x===out.z && out.x>.91 && out.x<.93 && !out.y)
  diners[0].secondPlate=true
  updateGuidance(out,diners,true,1.5)
  assert(!out.x && !out.y && out.z>.29 && out.z<.31)
  updateGuidance(out,[],false,0)
  assert.equal(out.length(),0)

  const man={active:true,p:{z:1}}
  let finish
  const starts=[]
  function speak([g],id,valid,at){
    assert.equal(id,11)
    assert.equal(g,man)
    starts.push(at)
    return new Promise(resolve=>{finish=resolve})
  }
  const advance=()=>playDisposal(man,speak)
  queueDisposal(man,0)
  advance()
  assert.equal(starts.length,0)
  man.p.z=-.1
  queueDisposal(man,1)
  queueDisposal(man,2)
  advance();advance()
  assert.deepEqual(starts,[1.5])
  finish();await Promise.resolve()
  man.meal={t:3,sip:true}
  advance()
  assert.equal(starts.length,1)
  man.meal.t=5
  advance()
  assert.equal(man.meal.paused,'bin')
  finish();await Promise.resolve()
  assert(!man.meal.paused)
  man.meal.done=man.meal.departed=man.lounge=true
  man.talking=14
  queueDisposal(man,5)
  advance()
  assert.equal(starts.length,2)
  man.talking=null
  advance();advance()
  finish();await Promise.resolve()
  advance()
  assert.deepEqual(starts,[1.5,2.5,5.5])
  console.log('Independent plates, pulse, disposal count, walking, sipping and sofa passed')
}
test().catch(e=>{console.error(e);process.exitCode=1})
