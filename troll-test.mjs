import * as T from 'three'
import fs from 'node:fs'
import assert from 'node:assert/strict'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

// Use the shipped skin, clip and LOD in Node. Image transcoding and actual
// draws require a graphics context, so stub only these and file transport.
const b=fs.readFileSync('troll.glb'),len=b.readUInt32LE(12)
const j=JSON.parse(b.subarray(20,20+len))
assert.equal(j.images.length,3)
assert(j.images.every(img=>img.mimeType==='image/ktx2'))
delete j.textures;delete j.images;j.materials=[{}]
b.fill(32,20,20+len);b.write(JSON.stringify(j),20)
const lod=fs.readFileSync('troll.lod')
const U={exterior:{value:1},moonDir:{value:new T.Vector3(-.381,.373,-1).normalize()},trollMatrix:{value:new T.Matrix4()}}
for(const name of ['dusk','trollScale','trollDepth','trollFade'])U[name]={value:0}
U.trollWake={value:new T.Vector4()}
const cabinFrame=new T.Matrix4().makeRotationY(-.39).setPosition(6.32,0,-19.6)
let loads=0,draws=0
class Loader extends GLTFLoader{
  async loadAsync(){
    loads++
    return this.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
  }
}
class Basis{
  setWorkerLimit(){return this}
  detectSupport(){return this}
  dispose(){}
}
const gl={compileAsync:async()=>{},getRenderTarget(){},setRenderTarget(){},render(model){
  assert(!model.getObjectByName('Troll condensation').visible)
  draws++
  model.updateMatrixWorld()
  const {geometry,skeleton}=model.getObjectByProperty('isSkinnedMesh',true)
  assert.equal(geometry.index.count,9462*3)
  assert(geometry.index.array.every(i=>i<geometry.attributes.footing.count))
  skeleton.update()
  assert(skeleton.boneMatrices.every(Number.isFinite))
}}
const scene=new T.Scene(),camera=new T.PerspectiveCamera(46,2,.055,16500)
const code=fs.readFileSync('troll.js','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
const test=new Function('cabinFrame','T','U','camera','scene','gl','MeshoptDecoder','GLTFLoader','KTX2Loader','fetch',
  'const trackHeight=(x,z)=>-12+.2*(x+41),mountainBreath=()=>{},trollShadow="",resources={};'+code+';return {gazeTarget,hasSpawned,readyForSanta,hasDeparted,encounter,resetEncounter,center,ready:()=>pending}')(
  cabinFrame,T,U,camera,scene,gl,MeshoptDecoder,Loader,Basis,async()=>new Response(lod))
function tick(t,phase,face=true,guests){
  U.dusk.value=phase
  camera.lookAt(face?test.center:camera.position.clone().multiplyScalar(2).sub(test.center))
  camera.updateMatrixWorld()
  test.encounter(t,guests)
}
for(let cycle=0;cycle<3;cycle++){
  camera.position.set(6,1.7,-19)
  tick(0,0)
  tick(20,.85)
  await test.ready()
  assert.equal(scene.children.length,1)
  const model=scene.children[0], mesh=model.getObjectByProperty('isSkinnedMesh',true)
  tick(21,.999)
  assert(!test.readyForSanta(360))
  assert(!test.hasSpawned())
  tick(21.2,1)
  assert(!test.readyForSanta(360))
  assert(!test.hasSpawned())
  const sofa=[{active:true,lounge:true,settle:1},{active:true,lounge:true,settle:.95}]
  tick(21.5,1,true,sofa)
  assert(!test.readyForSanta(360))
  assert(!test.hasSpawned())
  sofa[1].settle=1
  tick(22,1,true,sofa)
  assert(!test.hasSpawned() && !model.visible)
  const outbound=[{active:true,p:{x:-1.826,z:2.076}},{active:true,p:{x:-3.19,z:1.319}}]
  tick(23,1,true,outbound)
  assert(!test.hasSpawned())
  outbound[0].patio=outbound[1].patio=true
  const second=outbound[cycle%2]
  second.p.z=.41
  tick(24,1,true,outbound)
  assert(!test.hasSpawned())
  second.p.z=.42
  tick(25,1,true,outbound)
  assert(test.hasSpawned())
  const vapor=model.getObjectByName('Troll condensation')
  const low=model.position.y
  const bent=model.getObjectByName('LeftLeg').quaternion.clone()
  const rise=[]
  const head=model.getObjectByName('Head')
  const face=mesh.material.uniforms.expression.value
  const forward=new T.Vector3(),ray=new T.Vector3()
  const toPatio=new T.Vector3(-2.5,1.35,1.6).applyMatrix4(cabinFrame)
  function gazeError(){
    forward.set(0,0,1).transformDirection(head.matrixWorld)
    return ray.copy(toPatio).sub(test.gazeTarget()).angleTo(forward)
  }
  const soles=['LeftFoot','RightFoot'].map(name=>model.getObjectByName(name))
  const plants=soles.map(()=>new T.Vector3())
  let blink=0,wake=0,turn=0,plume=false
  for(let k=1;k<=65;k++){
    const y=model.position.y
    tick(25+k/10,1,true,outbound)
    assert(model.visible && U.trollFade.value===1)
    assert(face.toArray().every(Number.isFinite))
    if(k===37){
      turn=gazeError()
      assert(turn>.32 && face.x<-.3,'eyes lead the turn')
    }
    if(k===40)soles.forEach((foot,i)=>foot.getWorldPosition(plants[i]))
    if(k>=40)soles.forEach((foot,i)=>{
      assert(foot.getWorldPosition(ray).distanceTo(plants[i])<.04,'sole moved during weight transfer')
    })
    blink=Math.max(blink,face.z)
    wake=Math.max(wake,U.trollWake.value.z)
    plume||=vapor.visible
    if(k<42)assert(!vapor.visible)
    assert(model.position.y>=y-.001)
    rise.push(model.position.y)
  }
  assert(blink>.9 && wake>.95 && plume && gazeError()<.05)
  assert.equal(U.trollWake.value.z,0)
  tick(31.65,1,true,outbound)
  assert(model.position.y>low+26)
  assert(test.gazeTarget().distanceTo(model.getObjectByName("Head").getWorldPosition(new T.Vector3()))<6)
  assert(bent.angleTo(model.getObjectByName('LeftLeg').quaternion)>.9)
  assert.equal(mesh.geometry.index.count,41816*3)
  assert(vapor.visible && vapor.count===9)
  assert(vapor.instanceMatrix.array.every(Number.isFinite))
  assert.equal(vapor.material.uniforms.trollFade,U.trollFade)
  const n=draws
  tick(33,1,false)
  assert(test.hasSpawned())
  assert(test.gazeTarget().y>0)
  assert(!vapor.visible&&!model.visible&&draws===n&&U.trollFade.value===0)
  camera.position.z=test.center.z-90
  tick(36,1)
  assert.equal(U.trollScale.value,.5)
  assert.equal(U.trollFade.value,1)
  // Initial entrance, patio departure, and a straggler on the doorstep.
  const pair=[{active:true,p:{z:-2}},{active:true,p:{z:-2}}]
  tick(37,1,true,pair)
  pair[0].returning=pair[1].returning=true
  const last=pair[cycle%2]
  last.p.z=-.1
  tick(113,1,true,pair)
  assert.equal(U.trollFade.value,1)
  assert(!test.hasDeparted())
  last.p.z=-.49
  const before=draws
  tick(120,1,cycle!==1,pair)
  assert(!test.hasDeparted())
  assert(!vapor.visible)
  assert.equal(model.visible,cycle!==1)
  last.p.z=1
  const knee=model.getObjectByName('LeftLeg').quaternion.clone()
  const start=model.position.y
  for(let k=1;k<=65;k++){
    const y=model.position.y
    tick(120+k/10,1,true,pair)
    assert(model.visible && U.trollFade.value===1)
    if(k>38)assert(!vapor.visible)
    if(k===10){
      const eye=ray.set(.029,-.044,.343).applyMatrix4(head.matrixWorld)
      forward.set(0,0,1).transformDirection(head.matrixWorld)
      assert(eye.sub(toPatio).negate().angleTo(forward)<.075,'broke eye contact too early')
    }
    assert(model.position.y<=y+.001)
    assert(Math.abs(model.position.y-rise[65-k])<1e-6)
    assert(!test.readyForSanta(120+k/10))
  }
  assert(knee.angleTo(model.getObjectByName('LeftLeg').quaternion)>.9)
  assert(model.position.y<start-26 && draws>before)
  tick(126.61,1,true,pair)
  assert(test.hasDeparted()&&!model.visible)
  assert.equal(U.trollWake.value.z,0)
  assert.equal(test.gazeTarget(),null)
  assert(!test.readyForSanta(128.60))
  assert(test.readyForSanta(128.62))
  const end=draws
  tick(360,1,true,pair)
  assert.equal(draws,end)
  assert(!vapor.visible && !model.visible && U.trollFade.value===0)
  assert(test.hasSpawned())
  test.resetEncounter()
  assert(!test.hasDeparted())
  assert(!test.readyForSanta(360))
  assert(!test.hasSpawned())
  assert(!model.visible&&U.trollFade.value===0)
}
// Compare different refresh rates, a moving target and two successive
// sessions with the original GLB already cached. No per-frame shadow pass.
const run=hz=>{
  const guests=[-1.8,-3.2].map(x=>({active:true,p:{x,z:1.4},patio:true,settle:1}))
  const head=scene.children[0].getObjectByName('Head')
  const knees=['LeftLeg','RightLeg'].map(name=>scene.children[0].getObjectByName(name))
  const bends=knees.map(()=>new T.Quaternion())
  const dest=new T.Vector3(),prev=new T.Quaternion(),cur=prev.clone()
  const forward=new T.Vector3()
  camera.position.set(3,1.65,-18)
  const start=draws
  for(let k=0;k<=12*hz;k++){
    const t=k/hz
    const walk=T.MathUtils.smoothstep(t,7,11)*6
    guests[0].p.x=walk-1.8
    guests[1].p.x=walk-3.2
    tick(t,1,true,guests)
    head.getWorldQuaternion(cur)
    for(const [i,knee] of knees.entries()){
      if(k>0)assert(bends[i].angleTo(knee.quaternion)<1.6/hz,'knee changed direction abruptly')
      bends[i].copy(knee.quaternion)
    }
    if(k>0)assert(prev.angleTo(cur)<1/hz,'abrupt head change')
    if(t>=6.6){
      dest.set(walk-2.5,1.3,1.4).applyMatrix4(cabinFrame)
      forward.set(0,0,1).applyQuaternion(cur)
      assert(dest.sub(test.gazeTarget()).angleTo(forward)<.063,'lost moving pair')
    }
    prev.copy(cur)
  }
  assert(draws-start<=362)
  test.resetEncounter()
  return cur
}
assert(run(30).angleTo(run(60))<.008)
const guests=[-1.8,-3.2].map(x=>({active:true,p:{x,z:1.4},patio:true}))
tick(0,1,true,guests)
tick(4.8,1,true,guests)
const model=scene.children[0],head=model.getObjectByName('Head')
const before=head.getWorldPosition(new T.Vector3())
for(const g of guests){g.returning=true;g.p.z=-1}
tick(4.81,1,true,guests)
assert(before.distanceTo(head.getWorldPosition(new T.Vector3()))<.1)
tick(9.63,1,true,guests)
assert(!model.visible && test.hasDeparted() && !test.readyForSanta(11.62))
assert.equal(loads,1)
console.log('Troll motion, grounded rise, guest tracking, breath, shadow budget, culling, early reversal, reset and Santa handoff passed')
