const fs=require('fs')
require('esbuild').build({stdin:{contents:`
import {lodge} from './lodge.js'
import {gunzipSync} from 'node:zlib'
import {readFileSync} from 'node:fs'

const read=n=>gunzipSync(readFileSync(n+'.gz'))
const v=read('vinyl').readUInt16LE()
lodge(read('lamps').subarray(0,-v*3),undefined,read('circuits').subarray(2048*2848,-v),read('pepperkaker'))

import {obstructed} from './placement.js'
import {propSite,setupGlassware,releaseClear,blockedSite,clearPlacement,bottleBases} from './glass-carry.js'
import {world} from './geo.js'
import {camera,V,U} from './main.js'
import assert from 'node:assert/strict'
U.mealState={value:0}
setupGlassware([],[],125,()=>{})
const out=V()
function aim(x,z,y=.9655,r=.049){
  clearPlacement()
  const p=V(x,y+.7,z+.65)
  camera.position.copy(world(p.x,p.y,p.z))
  camera.lookAt(world(x,y,z))
  return propSite(p,r,r,out,.19)
}
for(const [x,z] of [[-8.38,-9.622],[-4.951,-9.263],[-5.07,-9.249]]){
  assert(obstructed(x,.9655,z,.045,.045,.16))
  assert(!aim(x,z) && blockedSite && !releaseClear())
}
assert(!aim(-4.951,-9.59)) // movable dessert
assert(aim(-8.21,-9.296) && releaseClear())
bottleBases.push(out.clone())
assert(!releaseClear() && blockedSite)
bottleBases.length=0
assert(aim(-8.21,-9.296) && releaseClear())
assert(!aim(-8.21,-9.11,.9655,.12))
assert(!aim(8.827,-12.596,.7665))
assert(aim(-6.49,-6.41,.786))
import {register,updateProps,useProp,carryingProp} from './props.js'
// Isolated shelf and table positions exercise the same player ray and
// release-time validation used for both keyboard and touch.
const books=[0,1,2].map(i=>register('book',V(20,.75+i*.04,20),.16,.12,.04,()=>{}))
const other=register('book',V(21,.75,20),.16,.12,.04,()=>{})
function look(q,dt=.5){
  clearPlacement()
  const p=V(q.x,q.y+.6,q.z+.48)
  camera.position.copy(world(...p))
  camera.lookAt(world(...q))
  return updateProps(dt,p,true,propSite,()=>true)
}
const top=books[2]
assert.equal(look(top.home),'Pick up book')
useProp()
assert.equal(look(other.home),'Place book')
assert(releaseClear())
bottleBases.push(V(21,.79,20))
assert(!releaseClear())
bottleBases.length=0
assert.equal(look(other.home),'Place book')
assert(releaseClear())
useProp();look(other.home)
assert(!carryingProp() && Math.abs(top.pos.y-.79)<1e-6 && top.pos.x===21)
assert.equal(look(top.pos),'Pick up book')
useProp()
assert.equal(look(top.home),'Place book')
assert(releaseClear())
useProp();look(top.home)
assert(top.pos.equals(top.home))
// Pull the bottom spine from the front, then reinsert it below the settled books.
const front=V(20,.77,20.52)
camera.position.copy(world(...front))
camera.lookAt(world(20,.77,20))
assert.equal(updateProps(.5,front,true,propSite,()=>true),'Pick up book')
useProp()
assert(Math.abs(top.pos.y-.79)<1e-6)
assert.equal(look(books[0].home),'Place book')
assert(releaseClear())
useProp();look(books[0].home)
assert(books.every(b=>b.pos.distanceTo(b.home)<1e-6))
const spine=register('book',V(22,1.6,20),.022,.12,.31,()=>{})
assert.equal(look(spine.home),'Pick up book')
useProp();assert.equal(look(spine.home),'Place book')
assert(releaseClear())
useProp();look(spine.home)
assert(spine.pos.equals(spine.home))
console.log("Book stacking, obstruction and original slots passed")
console.log("Static canisters, cheese, slicer, movable dessert, late obstruction, clearance, edge, basin and dining tests passed")
`,resolveDir:process.cwd()},platform:'node',define:{DEBUG:'false'},bundle:true,write:false,banner:{js:'const document={addEventListener(){}};'},plugins:[{name:'stub',setup(b){
 b.onResolve({filter:/^\.\/(main|checklist)\.js$/},()=>({path:require('path').resolve('dummy.js')}))
 b.onLoad({filter:/dummy.js$/},()=>({contents:fs.readFileSync('dummy.js','utf8').replace('() => new T.MeshBasicMaterial()', '(vs,fs,x)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:U,...x})').replace('U = {}','U = {saunaPlume:{value:new T.Vector4()},doorPose:{value:new T.Vector4()},fittings:{value:new T.Vector2()}}').replace('Object.assign(U, data)','Object.keys(data).forEach(k=>U[k]={value:data[k]})')}))
 b.onLoad({filter:/library.js$/},()=>({contents:'export function designLibrary(){}'}))
}}]}).then(r=>new Function('require',r.outputFiles[0].text)(require))