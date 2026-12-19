const T=require('three'),assert=require('node:assert/strict'),fs=require('node:fs')
const main=fs.readFileSync('main.js','utf8')
const cycle=fs.readFileSync('evening.js','utf8').replaceAll('export ','')
const run=new Function('T','assert','shadowSize',cycle+'\n'+`
const V=(...v)=>new T.Vector3(...v),sun=V(-.52,.322,-1).normalize()
${main.match(/const light = new T\.OrthographicCamera[^\n]*/)[0]}
const camera={position:V()},treeLOD={updateTrees(){}}
const U={focusShadow:{value:0},solar:{value:sun},shadowPair:{value:new T.Vector2(0,1)},shadowStep:{value:86/shadowSize},shadowRise:{value:52/shadowSize}}
for(const k of ['skyRatio','diskDir','moonDir','sunTint','zenith','horizonLight','afterglow'])U[k]={value:V()}
U.moonDir.value.set(-.381,.373,-1).normalize()
for(const k of ['sunPower','penumbra','dusk'])U[k]={value:0}
for(const k of ['smat','priorMatrix'])U[k]={value:new T.Matrix4()}
let casts=0
function updateShadow(){casts++;assert(U.smat.value.elements.every(Number.isFinite))}
`+main.slice(main.indexOf('const shadowCenter'),main.indexOf('// Keep compressed media'))+`
// Mirrors and the main camera must still see objects excluded from static depth.
const near=new T.Group(),wall=new T.Mesh(),hinge=new T.Group(),leaf=new T.Mesh()
const glass=new T.Mesh()
glass.material.transparent=true
hinge.userData.liveShadow=true
leaf.layers.enable(1)
near.add(wall,glass,hinge)
hinge.add(leaf)
configureShadowLayers()
assert((light.far-light.near)/65535 < .0024)
assert((detailLight.far-detailLight.near)/65535 < .0018)
function aligned(matrix){
  const point=V().applyMatrix4(matrix)
  for(const c of [point.x,point.y]){
    const x=c*shadowSize*.5
    assert(Math.abs(x-Math.round(x))<1e-5)
  }
}
for(const camera of [light,detailLight]){
  assert(camera.layers.test(wall.layers))
  assert(!camera.layers.test(glass.layers))
  assert(!camera.layers.test(leaf.layers))
}
assert(leaf.layers.isEnabled(0)&&leaf.layers.isEnabled(1))
function advance(x){
  trackShadowCoverage(1/60)
  if(x!==U.dusk.value)setLightPhase(x)
  if(U.focusShadow.value>0)assert.equal(U.shadowPair.value.y,1)
  const {x:tile,y:mix}=U.shadowPair.value
  assert((tile===0||tile===1)&&mix>=0&&mix<=1)
}
for(let cycle=0;cycle<3;cycle++){
  camera.position.set(0,2,0)
  illuminate(U,0);refreshLighting()
  assert.equal(light.zoom,1)
  const count=casts
  for(let i=0;i<600;i++)advance(0)
  assert.equal(casts,count+1)
  assert.equal(U.focusShadow.value,1)
  camera.position.copy(cabinFocus)
  for(let i=0;i<100;i++)advance(0)
  assert.equal(casts,count+3)
  assert.equal(U.shadowStep.value,42/shadowSize)
  assert.equal(U.shadowRise.value,20/shadowSize)
  assert.equal((light.top-light.bottom)/light.zoom,20)
  // Small movements keep the close tile stationary. The moving sun
  // must reclaim it before a second projection is blended into the key.
  aligned(U.smat.value)
  aligned(U.priorMatrix.value)
  const held=U.priorMatrix.value.clone()
  for(let i=0;i<90;i++){
    camera.position.x=cabinFocus.x+.15*Math.sin(i)
    advance(0)
    assert(held.equals(U.priorMatrix.value))
  }
  assert.equal(casts,count+3)
  for(let i=1;i<=45;i++)advance(i*.0002)
  assert.equal(U.focusShadow.value,0)
  assert(endPhase>=.009)
  for(const phase of [0,.22,.35,1]){
  illuminate(U,phase);projectShadows()
  for(const x of [-10,10])for(const y of [0,7])for(const z of [-16,5]){
    const point=V(x,y,z).applyAxisAngle(V(0,1,0),-.39).add(V(6.32,0,-19.6))
    point.applyMatrix4(U.smat.value)
    assert(Math.max(Math.abs(point.x),Math.abs(point.y))<.87)
  }
  }
  illuminate(U,0);projectShadows()
  for(let i=0;i<=3000;i++){
    camera.position.z=-23+20*Math.sin(i*.004)
    advance(i/3000)
  }
  assert.equal(endPhase,1)
  for(let i=0;i<120;i++)advance(1)
  assert.equal(U.focusShadow.value,1)
  const nightCount=casts
  for(let i=0;i<600;i++)advance(1)
  assert.equal(casts,nightCount)
  assert.equal(U.shadowPair.value.y,1)
}
console.log(shadowSize,casts,'casts across three cycles')
`)
for(const size of [1536,3072])run(T,assert,size)
