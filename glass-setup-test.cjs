// Exercise the actual glass and contact modules without a WebGL context.
const assert = require('node:assert/strict')
const T = require('three')
const scene = new T.Scene()
const V = (...args) => new T.Vector3(...args)
const camera=new T.PerspectiveCamera(65,1.6,.01,100)
const consumed=[]
const modules = {
  './props.js':{reserved:()=>false},
  './sound.js':{tableSound:()=>{}},
  './wine-vision.js':{finishSip:f=>consumed.push(f)},
  three: T,
  './main.js': { camera, scene, V, U: { lamps: { value: [] } } },
  './geo.js': { world: V, local: V, C:1, S:0, cabinFrame: new T.Matrix4(), surface: () => new T.MeshBasicMaterial() }
}
function load(name) {
  const code = require('esbuild').buildSync({entryPoints:[name],format:'cjs',write:false})
  const mod = {}
  new Function('module','require',code.outputFiles[0].text)(mod,key=>modules[key] || {})
  return modules[name]=mod.exports
}
const {places}=load('./seating.js')
load('./contacts.js')
load('./wine-bowl.js')
load('./wine-mesh.js')
const {wineLiquid}=load('./wine-liquid.js')
const api=load('./glass-carry.js')
const glasses=places.map(({side,row})=>{
  const x=-6.948+side*.166,z=-5.128+row*.941-side*.211
  return {x,z,base:V(x,.786,z),rim:V(x,1.006,z)}
})
const levels=[0,0,125]
const fluid=wineLiquid(glasses,levels,modules['./main.js'].U,scene,new T.MeshBasicMaterial(),api.spillFloor)
api.setupGlassware(glasses,levels,125,fluid.place)
const mesh=scene.children.find(o=>o.isInstancedMesh && o.count===3)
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

camera.position.set(-7,1.6,-5)
function frames(count){
  for(let i=0;i<count;i++){
    if(api.carryingGlass())api.updateGlass(1/60,camera.position)
    fluid.update(1/60,camera.position)
  }
}
api.pickGlass(2)
frames(60)
assert.equal(levels[2],125)
camera.rotation.x=1.31
frames(27)
camera.rotation.x=0
frames(60)
const partial=levels[2]
assert.ok(partial>0 && partial<125)
assert.deepEqual(consumed,[])
api.placementPoint().set(-7,.792,-4.7)
api.putGlass()
frames(120)
assert.equal(levels[2],partial)
assert.ok(!api.carryingGlass())
api.pickGlass(2)
frames(40)
api.sipGlass()
frames(43)
assert.ok(levels[2]>0 && levels[2]<partial)
frames(60)
assert.equal(levels[2],0)
assert.deepEqual(consumed,[partial/125])
console.log('Player tilt, partial spill, placement, pickup and actual sip amount passed')
