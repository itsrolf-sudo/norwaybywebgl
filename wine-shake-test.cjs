const fs=require('fs'),T=require('three'),assert=require('node:assert/strict')
const src=fs.readFileSync('wine-service.js','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
const fluid={}
new Function('module','require',require('esbuild').buildSync({
  stdin:{contents:"export {wineLiquid} from './wine-liquid.js';export {surfaceHeight,servingML} from './wine-bowl.js'",resolveDir:process.cwd()},
  format:'cjs',bundle:true,external:['three'],write:false
}).outputFiles[0].text)(fluid,require)
const run=new Function('fluid','T','assert','fps',`
const {wineLiquid,surfaceHeight,servingML}=fluid,spillFloor=()=>0
const V=(...p)=>new T.Vector3(...p), world=V, camera=new T.PerspectiveCamera(62,1.6,.01,100),scene=new T.Scene(),U={}, cabinFrame=new T.Matrix4(),places=[{side:1,row:0},{side:-1,row:0},{side:1,row:1}],guestSeats=[0,1],eveningWine=[125,750,0,0,0],plateScore=0,glassTarget=()=>-1,bottleNames=['Lukas','Utne','Aga','Lofoten','Jølster'],bottles=Array.from({length:5},()=>{let m=new T.Object3D();m.material={uniforms:{fill:{value:0}}};return m}),bottleBases=[],bin={position:V(),open:false,angle:1},diners=[],consuming=false,common='',crystal='',C=1,S=0
const noop=()=>{}, setupGlassware=noop,restoreGuestGlasses=noop,wineSplash=noop,binSound=noop,vessel=noop,hide=noop,resetGlasses=noop,carryingGlass=()=>false,propSite=()=>true,reserved=()=>false,DEBUG=false
const beatsHeard=[],bottleShake=(pos,f,wet)=>beatsHeard.push(wet)
`+src+`
bottles.forEach((b,i)=>b.position.set(-4.59,1.74-i*.11,-5.32))
init()
const g=glasses[0],p=V(-7,0,-5)
camera.position.copy(g.rim).add(V(0,.61,.85));camera.lookAt(g.rim)
let discarded=0
const tick=(bin=false)=>updateWine(1/fps,p,true,bin,()=>discarded++)
held=0
assert.match(tick(),/Pour glass/)
assert.deepEqual(remaining,eveningWine);remaining[0]=1
useWine()
assert.equal(motion.kind,'pour')
for(let f=0;f<3*fps&&motion?.kind==="pour";f++)tick()
assert.equal(remaining[0],0)
assert.equal(levels[0],1)
assert(shakingWine())
assert.deepEqual(beatsHeard,[])
for(let cycle=0;cycle<2;cycle++){
 if(cycle){
   for(let f=0;f<fps*3;f++)tick()
   assert.equal(motion,null)
   assert.match(tick(),/Try pouring/)
   useWine()
 }
 let bursts=0,prev=false,inverted=false
 for(let f=0;f<2.45*fps;f++){
  tick();if(cycle&&motion)useWine()
  if(drops.visible&&!prev)bursts++
  prev=drops.visible
  if(V(0,1,0).applyQuaternion(bottles[0].quaternion).y<-.998)inverted=true
 }
 assert(inverted);assert.equal(bursts,cycle?0:3);assert.equal(motion,null);assert.equal(held,0);assert.equal(levels[0],1); assert.equal(remaining[0],0)
}
assert.deepEqual(beatsHeard,[true,true,true,false,false,false])
camera.lookAt(camera.position.clone().add(V(1,0,0)));assert(!tick())
assert.equal(tick(true),'Discard empty bottle');useWine()
for(let f=0;f<2*fps&&motion;f++)tick(true)
assert.equal(discarded,1);assert.equal(held,-1)
remaining.fill(0)
assert(wineExhausted())
placed[1]=true
bottles[1].position.setScalar(0)
stockMorningWine()
assert.equal(levels[0],1)
assert(!residue.some(Boolean)&&!placed.some(Boolean))
assert.deepEqual(remaining,Array(5).fill(750))
served=true
function finish(){
  for(let f=0;f<5*fps&&motion;f++)tick()
  assert(!motion)
}
for(let i=0;i<5;i++){
  const rack=homes[i].p
  camera.position.set(-5.6,1.66,-5.32);camera.lookAt(rack)
  assert.match(tick(),/750 ml/)
  useWine();finish();assert.equal(held,i)
  levels[0]=0
  camera.position.copy(g.rim).add(V(0,.61,.85));camera.lookAt(g.rim)
  assert.match(tick(),/Refill glass/)
  useWine();finish()
  assert.equal(levels[0],125);assert(Math.abs(remaining[i]-625)<1e-6)
  camera.position.set(-5.6,1.66,-5.32);camera.lookAt(rack)
  assert.equal(tick(),'Return bottle to rack')
  useWine();finish();assert.equal(held,-1)
}
resetWine()
assert.deepEqual(bottles.map(b=>b.visible),[true,true,false,false,false])
assert.deepEqual(remaining,eveningWine)
assert(!residue.some(Boolean));assert.equal(remaining[0],125)
`)
for(const fps of [24,30,60,120])run(fluid.exports,T,assert,fps)
