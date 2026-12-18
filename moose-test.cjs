// Drive the shipped skeleton on a sloped snowfield without a WebGL context.
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('three')
const V=(...a)=>new T.Vector3(...a)
const code=require('esbuild').buildSync({entryPoints:['moose.js'],format:'cjs',write:false}).outputFiles[0].text
const birds={}
new Function('module','require',require('esbuild').buildSync({entryPoints:['valley-flock.js'],format:'cjs',write:false}).outputFiles[0].text)(birds,id=>id==='three'?T:{common:''})
async function test(hz,follow=false){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1.6,.055,16500)
  camera.position.set(0,2.45,0)
  const calls=[],locations=[],loads=[]
  const hits=[],sounds=[],ground=(x,z)=>.19*x+.03*z
  const gl={compileAsync:async()=>{},initTexture:()=>{}}
  const U={solar:{value:V(-.52,.322,-1).normalize()},stagDepth:{value:null},
    stagMatrix:{value:new T.Matrix4()},mooseShade:{value:0},
    hoofContact:{value:Array.from({length:4},()=>new T.Vector4())}}
  let casts=0, target=null
  gl.getRenderTarget=()=>target
  gl.setRenderTarget=t=>target=t
  const v=V(),m=new T.Matrix4()
  gl.render=(casters,light)=>{
    casts++
    assert.equal(target.width,384)
    assert.equal(casters.children.length,1)
    casters.updateMatrixWorld(true)
    const mesh=casters.getObjectByProperty('isSkinnedMesh',true)
    assert(mesh.geometry.index.count<30000)
    m.multiplyMatrices(light.projectionMatrix,light.matrixWorldInverse).multiply(mesh.matrixWorld)
    // Cover antler tips and moving boots, including the tracked downhill run.
    if(hz===60 && casts%5===1){
      for(let j=0;j<mesh.geometry.attributes.position.count;j++){
        mesh.getVertexPosition(j,v).applyMatrix4(m)
        assert(Math.max(Math.abs(v.x),Math.abs(v.y))<.97,'shadow crop '+v.toArray())
      }
    }
  }
  const shadow=fs.readFileSync('deer.js','utf8').split('export function wildlifeShadow')[1]
  const wildlifeShadow=new Function('T','scene','gl','U','return function wildlifeShadow'+shadow)(T,scene,gl,U)
  const modules={
    './main.js':{scene,camera,gl,V,U},
    './deer.js':{wildlifeShadow},
    './land.js':{ground},
    './companion.js':{cabinSkin(){}},
    './guest-prints.js':{trackHeight:ground,stampHoof(p,d,t){
      assert.ok(Math.abs(ground(p.x,p.z)-p.y)<.001)
      hits.push([p.x,p.z,t])
    }},
    './sound.js':{
      loadWildlifeCall:async file=>file,
      playWildlifeCall(buffer,p){
        if(buffer==='flock-call.mp3'){
          launches.push(steps)
          return {active:true,move(v){track.push(v.clone())}}
        }
        calls.push(p.clone())
        return {active:true,move(pos){locations.push(pos.clone())}}
      },
      mooseSound(p,breath,force){if(!breath){loads.push(force);sounds.push(p.clone())}}
    },
    'three/addons/loaders/KTX2Loader.js':{KTX2Loader:class{
      setWorkerLimit(){return this} detectSupport(){return this} dispose(){}
    }}
  }
  const mod={}
  new Function('module','require',code)(mod,id=>modules[id]||require(id))
  const {prepareMoose,crossSnowfield:c}=mod.exports
  const b=fs.readFileSync('moose.glb'),n=b.readUInt32LE(12)
  const doc=JSON.parse(b.subarray(20,20+n))
  delete doc.textures
  delete doc.images
  doc.materials=[{}]
  b.fill(32,20,20+n)
  b.write(JSON.stringify(doc),20)
  const sky=new T.Scene(), valley=birds.exports.valleyFlock(sky,{})
  const launches=[],track=[]
  let first,steps=0
  await prepareMoose(b.buffer,fs.readFileSync('moose.lod').buffer,(height,sound)=>{
    const fly=valley.snowfield(height,sound)
    return t=>{ first??=steps; return fly(t) }
  })
  const flock=sky.getObjectByName('Snowfield ravens')
  assert.equal(flock.geometry,sky.getObjectByName('Valley ravens').geometry)
  assert.equal(flock.count,4)
  const powder=scene.children.find(o=>o.isPoints)
  assert(powder.geometry.isInstancedBufferGeometry)
  const model=scene.getObjectByName('Moose crossing')
  c.approach(0,0,0,.1,.1)
  c.update(.08,.08)
  assert.equal(hits.length,0)
  assert.equal(calls.length,0)
  c.approach(0,0,0,-.1,.1)
  assert.ok(model.position.x>12 && model.position.z<-11)
  for(let i=1;i<=Math.ceil((follow?12:6)*hz/.7);i++){
    if(follow && i<=Math.ceil(11*hz/.7))camera.lookAt(model.position)
    else camera.rotation.set(0,0,0)
    steps=i
    const before=casts
    c.update(1/hz,i/hz)
    assert(casts-before<=1)
    if(model.parent && model.visible && model.position.distanceTo(camera.position)<29){
      assert.equal(casts,before+1)
      assert(U.mooseShade.value>0)
    }
    if(i<hz)assert.equal(first,undefined)
    if(i===hz)assert.equal(first,hz)
    if(i===2*hz)assert(flock.position.x<0 && flock.position.y>3)
    assert(flock.parent && flock.instanceMatrix.array.every(Number.isFinite))
    if(i===1)assert.equal(calls.length,1)
    if(sounds.length && model.parent){
      const k=sounds.length-1, uniforms=powder.material.uniforms
      const burst=uniforms.hits.value[k%8]
      assert.ok(Math.abs(burst.w-hits[k][2])<.001)
      assert.equal(uniforms.kicks.value[k%8].z,loads[k])
      assert.ok(powder.geometry.instanceCount<=8)
      if(i/hz-burst.w<.05){
        const leg=['LeftFront','RightFront','LeftHind','RightHind'][k%4]
        const p=model.getObjectByName(leg+'ToeBase').getWorldPosition(V())
        const error=Math.hypot(p.x-burst.x,p.y-burst.y-.061,p.z-burst.z)
        assert.ok(error<.01,leg+" stance error "+error+" at "+hz+" Hz")
      }
    }
    if(i===Math.ceil(hz/.7))assert.ok(model.visible && model.position.x>0 && model.position.z<-12)
    if(follow && i===Math.ceil(11*hz/.7))assert.equal(model.parent,scene)
    const {x,z}=model.position
    const across=(x-6.32)*Math.cos(.39)+(z+19.6)*Math.sin(.39)
    const out=(z+19.6)*Math.cos(.39)-(x-6.32)*Math.sin(.39)
    if(across>2.175 && across<5.429)assert.ok(out>6.5 && out<7.6)
    if(across>-9 && across<2.175)assert.ok(out>4.9 && out<7.3)
    if(i===Math.ceil(2*hz/.7))assert.ok(model.position.x<0)
  }
  assert.equal(scene.children.length,0)
  assert.equal(U.mooseShade.value,0)
  assert.equal(U.stagDepth.value,null)
  assert.ok(hits.length>=16 && sounds.length>10)
  assert.ok(Math.abs(hits[0][2]-2.25/(30*.7))<.001,"first strike at 70% speed")
  assert(flock.position.x < -45)
  for(let i=0;i<145;i++)c.update(1,20+i)
  assert.equal(flock.parent,null)
  assert.equal(sky.children.length,1)
  const nHits=hits.length
  c.approach(0,0,0,-.1,.1)
  c.update(.08,7)
  assert.equal(hits.length,nHits)
  assert.equal(calls.length,1)
  assert.ok(calls[0].distanceTo(locations.at(-1))>25)
  assert.ok(Math.max(...loads)-Math.min(...loads)>.12)
  sounds.forEach((p,i)=>assert.ok(Math.hypot(p.x-hits[i][0],p.z-hits[i][1])<.001))
  assert.deepEqual(launches,[hz])
  assert(track[0].x>0 && track[2*hz].x<0)
  assert(track[4*hz].length()>2*track[0].length())
  return hits
}
;(async()=>{
 await test(60,true)
 const baseline=await test(60)
 for(const hz of [20,30,120]){
   const hits=await test(hz)
   for(let i=0;i<16;i++)for(let j=0;j<3;j++)assert.ok(Math.abs(hits[i][j]-baseline[i][j])<.001)
 }
 console.log('Moose crossing, contact timing, slope, one-shot and cleanup passed')
})().catch(e=>{console.error(e);process.exitCode=1})
