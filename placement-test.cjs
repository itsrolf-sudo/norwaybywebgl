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
console.log("Static canisters, cheese, slicer, movable dessert, late obstruction, clearance, edge, basin and dining tests passed")
`,resolveDir:process.cwd()},platform:'node',define:{DEBUG:'false'},bundle:true,write:false,banner:{js:'const document={addEventListener(){}};'},plugins:[{name:'stub',setup(b){
 b.onResolve({filter:/^\.\/(main|checklist)\.js$/},()=>({path:require('path').resolve('dummy.js')}))
 b.onLoad({filter:/dummy.js$/},()=>({contents:fs.readFileSync('dummy.js','utf8').replace('() => new T.MeshBasicMaterial()', '(vs,fs,x)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:U,...x})').replace('U = {}','U = {saunaPlume:{value:new T.Vector4()},doorPose:{value:new T.Vector4()},fittings:{value:new T.Vector2()}}').replace('Object.assign(U, data)','Object.keys(data).forEach(k=>U[k]={value:data[k]})')}))
 b.onLoad({filter:/library.js$/},()=>({contents:'export function designLibrary(){}'}))
}}]}).then(r=>new Function('require',r.outputFiles[0].text)(require))