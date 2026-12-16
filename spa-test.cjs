// Exercise the real controls, camera track, water envelopes and prop transforms.
const assert=require('node:assert/strict'),fs=require('node:fs')
const test=require('esbuild').build({
  stdin:{contents:`
    export * from './badestamp.js'
    export * from './spa-model.js'
    export {sanitarySet} from './sanitary.js'
    export {Batch,world,local,opaque} from './geo.js'
    export {camera,scene,near} from './main.js'
    `,resolveDir:process.cwd()},
  platform:'node',bundle:true,write:false,define:{DEBUG:'false'},
  plugins:[{name:'test',setup(b){
    b.onResolve({filter:/^\.\/main\.js$/},()=>({path:require('path').resolve('dummy.js')}))
    b.onLoad({filter:/dummy.js$/},()=>({contents:fs.readFileSync('dummy.js','utf8')
      .replace('() => new T.MeshBasicMaterial()', '(vs,fs,x)=>new T.ShaderMaterial({vertexShader:vs,fragmentShader:fs,uniforms:U,...x})')}))
    b.onLoad({filter:/badestamp\.js$/},()=>({contents:fs.readFileSync('badestamp.js','utf8')+'\nexport {water,model,held,pump}'}))
    b.onLoad({filter:/sound\.js$/},()=>({contents:'export const pantrySound=()=>{},runningWater=()=>()=>{},switchClick=()=>{},tableSound=()=>{},walkSound=()=>{}'}))
  }}]
})
test.then(r=>{
  const mod={}
  new Function('module','require',r.outputFiles[0].text)(mod,require)
  const api=mod.exports
  api.installSpa(api.opaque)
  const {model,water,world,local,camera,scene,near,waterline,knob,X,Z,spaBlocks,useSpa,updateSpa,spaMotion}=api
  const pool=near.children.find(m=>m.geometry?.type==='RingGeometry')
  assert(pool)
  function checkWater(){
    // The basin tapers from a 60 x 83 mm radius to 108 x 154 mm.
    const h=pool.position.y
    const t=Math.min(1,Math.max(0,(h-.24)/.054))
    const u=Math.min(1,Math.max(0,(h-.294)/.046))
    const v=Math.max(0,(h-.34)/.041)
    assert(Math.abs(pool.scale.x-(.061+.026*t+.022*u+.012*v))<.001)
    assert(Math.abs(pool.scale.z-(.084+.041*t+.030*u+.013*v))<.001)
    assert(pool.scale.z<.643-.445)
  }
  checkWater()
  const p=camera.position
  const {Raycaster}=require('three')
  const fixture=new api.Batch()
  api.sanitarySet(fixture)
  const T=require('three')
  const toilet=new T.Mesh(fixture.geo(),new T.MeshBasicMaterial({side:T.DoubleSide}))
  for(const x of [6.231,6.449]){
    const hits=new Raycaster(new T.Vector3(x,1,-10.627),new T.Vector3(0,-1,0)).intersectObject(toilet)
    const metal=hits.find(h=>toilet.geometry.attributes.surface.getW(h.face.a)===58)
    assert(metal && hits[0].point.y-metal.point.y>.017)
    assert.equal(toilet.geometry.attributes.surface.getW(hits[0].face.a),57)
  }
  function leafHit(outside=false){
    model.door.updateMatrixWorld(true)
    const eye=world(8.45,1.4,outside?-16:-14)
    const target=world(8.45,1.4,outside?-14:-16)
    return new Raycaster(eye,target.sub(eye).normalize()).intersectObject(model.door,false)[0]
  }
  for(const outside of [false,true]){
    const hit=leafHit(outside)
    assert(hit)
    assert.equal(local(...hit.point.toArray()).z < -15.313,outside)
    assert.equal(model.door.geometry.attributes.baked.getY(hit.face.a),-1)
  }
  function tick(frames=1,move=0){
    let label
    while(frames--){
      spaMotion(1/60,move,0)
      const loc=local(...p.toArray())
      label=updateSpa(loc,1/60,true,loc.z>-15.15)
    }
    return label
  }
  function interact(at,label){
    camera.lookAt(at)
    assert.equal(tick(),label)
    useSpa()
    useSpa() // a duplicate click with a consumed action must do nothing
  }
  p.copy(world(5.86,1.65,-13.47))
  interact(world(5.84,2.25,-14.18),'Turn shower on')
  tick(40)
  interact(world(5.88,1.06,-14.91),'Turn shower off')
  interact(world(5.84,2.25,-14.18),'Turn shower on')
  p.copy(world(6.32,1.65,-11.87))
  interact(world(6.34,.767,-10.473),'Flush toilet')
  for(let frame=0;frame<300;frame++){
    assert.equal(tick(),'')
    checkWater()
  }
  assert.equal(tick(5),'Flush toilet')
  interact(world(6.34,.36,-10.835),'Flush toilet')
  api.resetSpa()
  assert.equal(tick(),'Flush toilet')
  p.copy(world(5.86,1.65,-13.47))
  camera.lookAt(world(5.84,2.25,-14.18))
  assert.equal(tick(),'Turn shower on')
  p.copy(world(8.36,1.66,-14))
  assert(spaBlocks({x:8.45,z:-15.3}))
  interact(world(8.45,1,-15.31),'Open spa door')
  tick(89)
  assert(!leafHit() && !leafHit(true))
  assert(!spaBlocks({x:8.45,z:-15.3}))
  p.copy(world(8.45,1.66,-15.31))
  interact(world(7.48,1,-15.31),'Close spa door')
  tick(90)
  assert(!spaBlocks({x:8.45,z:-15.3}))
  p.copy(world(X,1.65,Z+2.14))
  assert.equal(api.pump,true)
  interact(knob,'Turn hot tub off')
  tick(98)
  assert(water.spa.y>0 && water.spa.y<1 && !water.spa.x)
  const path=p.clone()
  p.copy(world(1,1.66,-3))
  tick(600)
  assert.deepEqual(water.spa.toArray(),[0,0,0,0])
  p.copy(path)
  interact(waterline,'Climb in and relax')
  const prev=p.clone()
  for(let i=0;i<135;i++){
    tick()
    assert(p.distanceTo(prev)<.07)
    assert(p.y>1.19)
    prev.copy(p)
  }
  assert.equal(api.bathing,'sit')
  assert(water.impact.w>0)
  tick(170)
  assert(!water.impact.w)
  tick(20,1)
  assert(water.impact.w>0)
  interact(knob,'Turn hot tub on')
  tick(330)
  assert.deepEqual(water.spa.toArray(),[1,1,1,1])
  interact(waterline,'Exit hot tub')
  tick(131)
  assert.equal(api.bathing,false)
  assert(!spaBlocks(local(...p.toArray())))
  for(const item of model.towels){
    p.copy(world(X+1.25,1.65,Z+1.67))
    interact(item.home.clone().add(world(0,item.hang?-.176:.068,0).sub(world(0,0,0))),item.hang?'Pick up hanging towel':'Pick up rolled towel')
    assert.equal(api.held,item)
    tick(60)
    assert(item.mesh.position.distanceTo(item.home)>.15)
    interact(item.home,item.hang?'Hang towel back':'Return rolled towel')
    tick(60)
    assert(item.mesh.position.equals(item.home))
  }
  api.resetSpa()
  assert(leafHit() && leafHit(true))
  assert.equal(api.outsideSlide,0)
  assert.equal(api.pump,true)
  assert(!api.towelInHand())
  console.log('Spa door, safety reversal, jets, cool-down, climb, bench, exit, towels and reset passed')
})
