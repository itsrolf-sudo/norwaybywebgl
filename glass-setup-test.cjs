// Exercise the actual glass and contact modules without a WebGL context.
const assert = require('node:assert/strict')
const T = require('three')
const scene = new T.Scene()
const V = (...args) => new T.Vector3(...args)
const modules = {
  three: T,
  './main.js': { scene, V, U: { lamps: { value: [] } } },
  './geo.js': { world: V, cabinFrame: new T.Matrix4(), surface: () => new T.MeshBasicMaterial() }
}
function load(name) {
  const code = require('esbuild').buildSync({entryPoints:[name],format:'cjs',write:false})
  const mod = {}
  new Function('module','require',code.outputFiles[0].text)(mod,key=>modules[key] || {})
  return modules[name]=mod.exports
}
const {places}=load('./seating.js')
load('./contacts.js')
const api=load('./glass-carry.js')
const glasses=places.map(({side,row})=>{
  const x=-6.948+side*.166,z=-5.128+row*.941-side*.211
  return {x,z,base:V(x,.786,z),rim:V(x,1.006,z)}
})
api.setupGlassware(glasses,[0,0,0],125,()=>{})
const mesh=scene.children.find(o=>o.isInstancedMesh)
const matrix=new T.Matrix4()
function check(){
  assert(mesh.visible && mesh.count===3 && mesh.geometry.index.count>0)
  glasses.forEach(({base,shadowId},i)=>{
    mesh.getMatrixAt(i,matrix)
    assert(V().setFromMatrixPosition(matrix).distanceTo(base)<1e-5)
    assert(Number.isInteger(shadowId))
  })
}
check()
api.moveGuestGlass(0,new T.Matrix4().makeTranslation(0,.3,0))
api.resetGlasses()
check()
console.log('All three glass instances and contacts initialized and reset')
