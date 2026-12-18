const assert=require('node:assert/strict')
const {buildSync}=require('esbuild')
const mod={}
const js=buildSync({entryPoints:['coverage.js'],bundle:true,format:'cjs',write:false}).outputFiles[0].text
new Function('module',js)(mod)
const {cleaner}=mod.exports
const step=r=>r.advance(.04,null,null,()=>false)
function until(r,condition,limit=20000){
  while(!condition() && limit-->0)step(r)
  assert(condition(),r.phase+' remaining '+r.remaining)
}
for(const interrupt of [false,true]){
  const r=cleaner([])
  r.setCleaning(true)
  until(r,()=>r.remaining<r.size-60)
  step(r)
  const {x,z,remaining}=r
  r.setCleaning(false)
  until(r,()=>interrupt?Math.hypot(r.x-x,r.z-z)>1:r.phase==='charging')
  assert.equal(r.remaining,remaining)
  if(!interrupt)assert.deepEqual([r.x,r.z,r.yaw],[.59,-10.55,0])
  r.setCleaning(true)
  until(r,()=>r.phase==='clean')
  assert(Math.hypot(r.x-x,r.z-z)<.16)
  assert.equal(r.remaining,remaining)
  until(r,()=>r.phase==='charging',250000)
  assert.equal(r.remaining,0)
  assert.equal(r.skipped,0)
}
const r=cleaner([])
step(r)
r.setCleaning(false)
until(r,()=>r.phase==='charging')
assert.equal(r.remaining,r.size)
r.setCleaning(true)
until(r,()=>r.remaining<r.size-5)
console.log('Interrupted departure, mid-return restart, docked restart and full coverage passed')
const fs=require('fs'),T=require('three')
const code=fs.readFileSync('vacuum.js','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
const api=new Function('cleaner','T',`
const V=()=>new T.Vector3(),obstacles=[],camera=new T.Object3D(),chassis=new T.Object3D(),
rotors=[new T.Object3D(),new T.Object3D()],U={robotPose:{value:V()}},
world=(...p)=>new T.Vector3(...p),vacuumSound=()=>{}
let events=0
const complete=()=>events++
${code}
return {vacuum,toggleVacuum,resetVacuum,events:()=>events,frame:()=>runVacuum(.04,null,null,()=>false)}
`)(cleaner,T)
api.frame()
assert(api.vacuum.running)
const cycle=api.vacuum.cycle
for(let i=0;i<240;i++)api.frame()
const left=cycle.remaining
api.toggleVacuum()
for(let i=0;i<800;i++)api.frame()
assert.equal(cycle.phase,'charging')
assert.equal(cycle.remaining,left)
api.toggleVacuum()
assert.equal(api.vacuum.cycle,cycle)
for(let i=0;i<1200;i++)api.frame()
assert(cycle.remaining<left)
assert.equal(api.events(),0)
api.resetVacuum()
assert.equal(api.vacuum.cycle,null)
api.frame()
assert(api.vacuum.running && api.vacuum.cycle!==cycle)
