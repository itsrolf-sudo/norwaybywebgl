// Exercise the actual GLBs and depth-pass state without a browser.
const T=require('three'), assert=require('node:assert/strict'), fs=require('node:fs')
function load(file){
  const build=require('esbuild').buildSync({entryPoints:[file+'.js'],format:'cjs',write:false})
  const mod={}
  new Function('module','require',build.outputFiles[0].text)(mod,require)
  return mod.exports
}
const {guestGeometry,guestUniforms,setGuestCasters,renderGuestShadows,loseGuestAtlas}=load('guest-shadows')
const {stampHoof,trackHeight,initBootprints,plantCrossing,printPlayer,printBoot,resetBootprints,updateBootprints}=load('guest-prints')
const v=(...args)=>new T.Vector3(...args)
const origin=new T.Matrix4().makeRotationY(-.39).setPosition(6.32,0,-19.6)
const inverse=origin.clone().invert()
const U=Object.fromEntries(Object.entries({...guestUniforms(null),skyRatio:v(.048,.086,.156),tm:0,solar:v(-.4,.33,-1).normalize(),
  lamps:[new T.Vector4(3,1.7,1,1)],roomLights:new T.Vector2(1,1),fire1:1,fire2:1,dusk:0,sunPower:1
}).map(([key,value])=>[key,{value}]))
const scene=new T.Scene(),camera=new T.PerspectiveCamera()
const grid=new T.BufferAttribute(new Float32Array(267*267*3),3)
const span=x=>x*(.105+.000057*x*x)
for(let j=0;j<267;j++)for(let i=0;i<267;i++)grid.setXYZ(j*267+i,span(i-133),0,span(j-133)-10)
initBootprints(scene,U,grid,266)
const prints=scene.children[0]
printPlayer(0,0,0,1,0)
printPlayer(0,-.68,0,-1,.3)
printPlayer(1,-31,Math.PI/2,1,.6)
assert.equal(prints.geometry.instanceCount,3)
const soles=prints.geometry.attributes
assert.ok(soles.shoe.getX(0)>0 && soles.shoe.getX(1)<0)
assert.ok(soles.shoe.getW(0)<-.99 && soles.shoe.getZ(2)<-.99)
assert.deepEqual([soles.grid.getZ(0),soles.grid.getZ(1)],[-4,4])
resetBootprints()
// Hooves share the snow grid, but player footsteps must not evict them.
const tracks=scene.getObjectByName('Moose tracks')
assert.equal(trackHeight(-3,-6),0)
stampHoof(v(-3,0,-6),v(-1,0,0),1,true)
for(let i=0;i<120;i++)printPlayer(0,0,0,1,2)
updateBootprints(180,v())
assert.equal(tracks.geometry.instanceCount,1)
assert.equal(tracks.geometry.attributes.grid.getZ(0),5)
assert.equal(prints.geometry.instanceCount,0)
resetBootprints()
assert.equal(tracks.geometry.instanceCount,0)
async function rig(i) {
  const {MeshoptDecoder}=await import('three/addons/libs/meshopt_decoder.module.js')
  const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js')
  const b=fs.readFileSync('family'+i+'.glb')
  const length=b.readUInt32LE(12),doc=JSON.parse(b.subarray(20,20+length))
  // Test the shipped skin, bones and animations without decoding textures.
  delete doc.textures
  delete doc.images
  doc.materials=[{}]
  b.fill(32,20,20+length)
  b.write(JSON.stringify(doc),20)
  const {scene:model,animations}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
    .parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
  const mesh=model.getObjectByProperty('isSkinnedMesh',true)
  const high=mesh.geometry,indices=fs.readFileSync('family'+i+'.lod')
  const {low,depthMesh}=guestGeometry(high,indices.buffer.slice(indices.byteOffset,indices.byteOffset+indices.byteLength),MeshoptDecoder)
  assert.ok(depthMesh.index.count<48000)
  const ids=new Set(depthMesh.index.array)
  const bonesByIndex=mesh.skeleton.bones
  if(i<2){
    // A successful GLB decode can still leave unbound fingers or a stale
    // motion clip. Check both retargeted clips against the loaded skeleton.
    const names=new Set(bonesByIndex.map(b=>b.name))
    assert.equal(names.size,52)
    for(const [name,seconds] of [['human_000056',35/30],['human_000089',31/30]]){
      const motion=animations.find(a=>a.name===name)
      assert.ok(motion && Math.abs(motion.duration-seconds)<1e-5)
      const targets=new Set(motion.tracks.map(k=>k.name))
      for(const bone of names)assert.ok(targets.has(bone+'.quaternion'),name+' missing '+bone)
      assert.ok(targets.has('Hips.position'))
    }
    const {skinWeight,skinIndex,position}=high.attributes
    const hipsIndex=bonesByIndex.findIndex(b=>b.name==='Hips')
    const weights=new T.Vector4(),ids=new T.Vector4()
    for(let k=0;k<skinWeight.count;k++){
      weights.fromBufferAttribute(skinWeight,k)
      ids.fromBufferAttribute(skinIndex,k)
      assert.ok(Math.abs(weights.manhattanLength()-1)<1e-5)
      assert.ok(Math.max(ids.x,ids.y,ids.z,ids.w)<bonesByIndex.length)
      // Stray pelvis weights in the supplied blonde hair pull strands
      // away from the skull as the seated guest turns to speak.
      if(i===1 && position.getY(k)*mesh.scale.y+mesh.position.y>1.60){
        for(let j=0;j<4;j++)if(weights.getComponent(j)>0)
          assert.notEqual(ids.getComponent(j),hipsIndex,'hair bound to hips')
      }
    }
  }
  const pos=high.attributes.position
  const key=k=>[pos.getX(k),pos.getY(k),pos.getZ(k)].join(',')
  const coords=new Set(Array.from(ids,key))
  // UV splits may share one silhouette vertex.
  for(const k of high.index.array){
    if(bonesByIndex[high.attributes.skinIndex.getX(k)].name.includes('Hand'))assert.ok(ids.has(k)||coords.has(key(k)))
  }
  const scale=[.965,.9,.72][i]
  model.scale.multiplyScalar(scale)
  const root=new T.Group(),body=new T.Group()
  root.applyMatrix4(origin)
  root.add(body)
  body.add(model)
  const p=body.position.set(3,0,12)
  body.rotation.y=Math.PI
  const mixer=new T.AnimationMixer(model),clip=animations.find(c=>c.name==='human_000089')
  const hips=clip.tracks.find(t=>t.name==='Hips.position'),stride=hips.values.at(-1)-hips.values[2]
  for(let k=2;k<hips.values.length;k+=3)hips.values[k]-=stride*hips.times[(k-2)/3]/clip.duration
  mixer.clipAction(clip).play()
  const bones=name=>['Left','Right'].map(side=>model.getObjectByName(side+name))
  return {i,mesh,body,seat:v(0,.48,0),settle:0,low,depthMesh,high,p,scale,mixer,clip,animations,legs:bones('Foot').map(b=>[null,null,b]),
    toes:bones('ToeBase'),active:true,castVisible:true,shadowTime:1,poseVersion:1,
    bounds:new T.Sphere(p.clone().applyMatrix4(origin).add(v(0,.8,0)),1.25)}
}
async function run(){
  for(const hz of [25,30,60,120]){
    const hits=[]
    for(let k=0;k<4*hz;k++){
      const side=plantCrossing(k/hz,(k+1)/hz)
      if(side>=0)hits.push(side)
    }
    assert.deepEqual(hits,[0,1,0,1,0,1,0,1])
    assert.equal(plantCrossing(.39,.39),-1)
  }
  const family=await Promise.all([0,1,2].map(rig))
  for(const g of family){
    for(const side of [0,1]){
      g.mixer.setTime(g.clip.duration*(side?.89:.39))
      printBoot(g,side,inverse,1)
      const index=2*g.i+side
      assert.equal(prints.geometry.instanceCount,index+1)
      const {shoe,grid}=prints.geometry.attributes
      assert.equal(grid.getZ(index),(side?-1:1)*(g.i+1))
      assert.ok(shoe.getW(index)<-.8)
      const at=v(shoe.getX(index),0,shoe.getY(index))
      assert.ok(at.distanceTo(g.legs[side][2].getWorldPosition(v()))<.18)
    }
    g.p.z=4
    printBoot(g,0,inverse,1)
    g.p.z=12
    assert.equal(prints.geometry.instanceCount,2*(g.i+1))
  }
  for(let k=0;k<160;k++)printBoot(family[0],k%2,inverse,2)
  assert.equal(prints.geometry.instanceCount,96)
  updateBootprints(3,v(100,0,100))
  assert.equal(prints.visible,false)
  updateBootprints(4,v(4,0,-10))
  assert.equal(prints.visible,true)
  updateBootprints(160,v())
  assert.equal(prints.geometry.instanceCount,0)
  printBoot(family[2],1,inverse,1)
  resetBootprints()
  assert.equal(prints.visible,false)
  assert.equal(prints.geometry.instanceCount,0)
  const prior={}, passes=[]
  let propCount=0
  let target=prior
  const renderer={
    getRenderTarget:()=>target,setRenderTarget:t=>target=t,
    render(list,lens){
      const mesh=list.children[0]
      propCount=list.children.length-1
      assert.ok(mesh.isSkinnedMesh && list.overrideMaterial.isMeshDepthMaterial)
      assert.ok(target.scissor.equals(target.viewport))
      mesh.skeleton.update()
      passes.push([target.viewport.y,target.viewport.z,mesh.geometry.index.count/3])
      assert.ok(mesh.skeleton.boneMatrices.every(Number.isFinite))
      const q=mesh.getVertexPosition(0,v()).applyMatrix4(mesh.matrixWorld).project(lens)
      assert.ok(Math.abs(q.z)<1 && Math.abs(q.x)<1 && Math.abs(q.y)<1)
    }}
  const draw=limited=>renderGuestShadows(renderer,U,camera,limited)
  camera.position.copy(family[0].bounds.center)
  for(const limited of [false,true]){
    const n=limited?320:512
    setGuestCasters(family)
    passes.length=0
    draw(limited)
    assert.equal(target,prior)
    assert.deepEqual(passes.map(p=>p.slice(0,2)),[[0,n],[n,n],[2*n,n]])
    assert.equal(U.guestActive.value,1)
    draw(limited)
    assert.equal(passes.length,3)
    const g=family[1]
    const old=g.mesh.skeleton.boneMatrices.slice()
    g.mixer.stopAllAction()
    g.mixer.clipAction(g.animations.find(c=>c.name==='human_000056')).play()
    g.mixer.setTime(.6+Number(limited))
    g.shadowTime+=.033
    g.poseVersion++
    draw(limited)
    assert.equal(passes.length,4)
    assert.notDeepEqual(old,g.mesh.skeleton.boneMatrices)
    assert.ok(U.guestFeet.value.every(v=>v.toArray().every(Number.isFinite)))
    const day=U.guestMatrix.value[1].clone()
    U.solar.value.set(-.38,.37,-1).normalize()
    U.dusk.value=1
    U.sunPower.value=0
    g.shadowTime+=1
    g.meal={held:[new T.Mesh(),new T.Mesh()],morsel:{visible:false}}
    draw(limited)
    assert.equal(propCount,2)
    assert.ok(!day.equals(U.guestMatrix.value[1]))
    g.meal.held=null
    const outside=g.p.clone()
    g.p.set(-1,0,-3)
    g.settle=1
    g.bounds.center.copy(g.p).applyMatrix4(origin).add(v(0,.8,0))
    camera.position.copy(g.bounds.center)
    g.shadowTime++
    draw(limited)
    assert.equal(propCount,0)
    assert.equal(U.guestRest.value[1].w,1)
    const lit=U.guestCenter.value[1].w
    const sample=g.mesh.material.userData.incident={fill:v(),local:v(),axis:v()}
    draw(limited)
    const bright=sample.fill.length()
    U.roomLights.value.set(.5,.5)
    draw(limited)
    const dim=sample.fill.length()
    assert(dim<bright)
    U.roomLights.value.set(0,0)
    draw(limited)
    assert(sample.fill.length()<dim)
    const fire=sample.local.length()
    U.roomLights.value.set(0,0)
    U.fire2.value=0
    g.shadowTime++
    draw(limited)
    assert.ok(U.guestCenter.value[1].w<lit)
    assert(sample.local.length()<fire)
    // Probe the same actor along the stair slope and through the slider.
    const probe=(x,y,z)=>{
      g.p.set(x,y,z)
      draw(limited)
      return sample.fill.clone()
    }
    for(const path of [t=>[0,0,t-.5],t=>[-4,3.125*t,-1.98-4.5*t]]){
      let prev=probe(...path(0))
      for(let i=1;i<=100;i++){
        const next=probe(...path(i/100))
        assert(next.distanceTo(prev)<.06)
        prev=next
      }
    }
    const dark=probe(0,0,10)
    U.torchLocal={value:[v(.7,1.6,10)]}
    U.torchLights={value:[new T.Vector4(0,0,0,1)]}
    assert(probe(0,0,10).x>dark.x)
    assert(sample.local.x>sample.local.z)
    U.torchLocal=null
    g.p.set(-1,0,-3)
    g.castVisible=false
    draw(limited)
    assert.equal(U.guestCenter.value[1].w,0)
    g.castVisible=true
    g.meal=null
    g.settle=0
    g.p.copy(outside)
    g.bounds.center.copy(family[0].bounds.center)
    camera.position.copy(g.bounds.center)
    U.solar.value.set(-.4,.33,-1).normalize()
    U.sunPower.value=U.fire2.value=1
    U.roomLights.value.set(1,1)
    U.dusk.value=0
    camera.position.z+=11
    draw(limited)
    assert.equal(passes.at(-1)[1],n/2)
    assert.ok(passes.at(-1)[2]<12000)
    assert.equal(g.mesh.geometry,g.high)
    camera.position.z+=24
    draw(limited)
    assert.equal(U.guestActive.value,0)
    camera.position.copy(g.bounds.center)
    setGuestCasters(null)
    draw(limited)
    assert.equal(U.guestActive.value,0)
    loseGuestAtlas()
    console.log('Tile',n,'casts [row, resolution, triangles]',JSON.stringify(passes))
  }
}
run().catch(e=>{console.error(e);process.exitCode=1})
