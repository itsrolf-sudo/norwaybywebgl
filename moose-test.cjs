// Drive the shipped skeleton on a sloped snowfield without a WebGL context.
const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('three')
const V=(...a)=>new T.Vector3(...a)
const code=require('esbuild').buildSync({entryPoints:['moose.js'],format:'cjs',write:false}).outputFiles[0].text
async function test(hz){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(48,1.6,.055,16500)
  camera.position.set(0,2.45,0)
  const hits=[],sounds=[],ground=(x,z)=>.19*x+.03*z
  const gl={compileAsync:async()=>{},initTexture:()=>{}}
  const modules={
    './main.js':{scene,camera,gl,V,U:{}},
    './deer.js':{wildlifeShadow:()=>({cast(){},clear(){},dispose(){}})},
    './land.js':{ground},
    './companion.js':{cabinSkin(){}},
    './guest-prints.js':{trackHeight:ground,stampHoof(p,d,t){
      assert.ok(Math.abs(ground(p.x,p.z)-p.y)<.001)
      hits.push([p.x,p.z,t])
    }},
    './sound.js':{mooseSound(p,breath){if(!breath)sounds.push(p.clone())}},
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
  await prepareMoose(b.buffer,fs.readFileSync('moose.lod').buffer)
  const model=scene.getObjectByName('Moose crossing')
  c.approach(0,0,0,.1,.1)
  c.update(.08,.08)
  assert.equal(hits.length,0)
  c.approach(0,0,0,-.1,.1)
  for(let i=1;i<=6*hz;i++){
    c.update(1/hz,i/hz)
    if(i===hz)assert.ok(model.visible && model.position.x>0)
    if(i===2*hz)assert.ok(model.position.x<0)
  }
  assert.equal(scene.children.length,0)
  assert.ok(hits.length>=16 && sounds.length>10)
  const nHits=hits.length
  c.approach(0,0,0,-.1,.1)
  c.update(.08,7)
  assert.equal(hits.length,nHits)
  return hits
}
;(async()=>{
 const baseline=await test(60)
 for(const hz of [20,30,120]){
   const hits=await test(hz)
   for(let i=0;i<16;i++)for(let j=0;j<3;j++)assert.ok(Math.abs(hits[i][j]-baseline[i][j])<.001)
 }
 console.log('Moose crossing, contact timing, slope, one-shot and cleanup passed')
})().catch(e=>{console.error(e);process.exitCode=1})
