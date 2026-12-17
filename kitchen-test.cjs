// Exercise the real serving meshes, rays and interaction state without WebGL.
const assert=require('node:assert/strict'),T=require('three'),fs=require('node:fs')
const read=n=>require('node:zlib').gunzipSync(fs.readFileSync(n+'.gz'))
const v=(...p)=>new T.Vector3(...p),scene=new T.Scene(),camera=new T.PerspectiveCamera()
const U={pigTaken:{value:0},loafTaken:{value:0},lamps:{value:[]},lunchBase:{value:v()}}
const mocks={three:T,'./main.js':{scene,camera,U,V:v,rand:()=>.5,near:scene,
  mat:(vertexShader,fragmentShader,extra)=>new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:U,...extra})},
  './sound.js':{tableSound(){}},'./taps.js':{taps:[{on:false,drain:v()}]},'./checklist.js':{prepared:()=>false,complete(){}}}
function load(name,extra=''){
  const key='./'+name+'.js'
  const source=fs.readFileSync(name+'.js','utf8')+extra
  const mod={}
  new Function('module','require','DEBUG',require('esbuild').transformSync(source,{format:'cjs'}).code)(mod,k=>mocks[k]||require(k),false)
  return mocks[key]=name==="bite-surfaces"?{...mod.exports}:mod.exports
}
for(const name of ['troll-shadow','speaker-scale','crystal','finishes','shaders','geo','contacts','seating','dinner','props','kitchen-sink','bite-surfaces','snacks','washing','marzipan','matpakke','riskrem','cookie-plate']){
  load(name,name==='props'?'\nexport {items}':name==='dinner'?'\nexport {plate,playerFood}\nexport function serveNow(){crockery={};settings={};action=serve;useMeal()}':'')
}
const recipes=new Map(),api=mocks['./bite-surfaces.js']
if(process.env.BAKE_BITES){
  const {bake}=load('bake-bites'),prepare=api.prepareBites
  api.prepareBites=(g,food,key,total)=>{
    const data=bake(g,total)
    const header=new Uint16Array([key,data.length&65535,data.length>>>16])
    const bytes=Buffer.concat([Buffer.from(header.buffer),Buffer.from(data.buffer)])
    recipes.set(key,bytes)
    api.installBites(bytes)
    return prepare(g,food,key)
  }
}else api.installBites(read('bites'))
const {world,local,Batch,cabinFrame,surface}=mocks['./geo.js']
const {items,register,record,mountProps,initContacts,updateProps,useProp,resetProps,propActions:hooks,carryingProp}=mocks['./props.js']
const a=new Batch(cabinFrame);a.panels=[]
mocks['./marzipan.js'].marzipan(a)
record(a,0,'pig',{food:'marzipan pig',pieces:[a.pigEnd]})
const start=a.i.length
mocks['./matpakke.js'].matpakke(a,.316,3.581,-7.838)
record(a,start,'sandwich plate',{food:'brunost toast',pieces:[a.sandwichEnd-start]})
const source=a.emit(surface({LODGE:1}),scene)
mountProps(a,source)
const cookies=mocks['./cookie-plate.js'].cookiePlate(read('pepperkaker'),surface({LODGE:1,MOVED_PROP:1}))
const add=(mesh,food,x,y,z)=>{
  mesh.position.copy(world(x,y,z));scene.add(mesh)
  return register(food,v(x,y,z),.14,.14,.065,p=>mesh.position.copy(p),{food,mesh,pieces:mesh.userData.pieces})
}
const tray=add(cookies,'pepperkake',-.04,3.581,-7.875)
const bowl=add(mocks['./riskrem.js'].riskrem(),'riskrem',1.097,.502,-14.922)
mocks['./washing.js'].installWashing()
initContacts()
const tap=mocks['./taps.js'].taps[0]
function aim(x,y,z,d=.65){
  camera.position.copy(world(x,Math.min(y+.68,y>3?4.55:1.7),z+d))
  camera.lookAt(world(x,y,z));camera.updateMatrixWorld()
}
function tick(t=.05){
  return updateProps(t,local(...camera.position),true,()=>false,()=>true)
}
// Count directed edge uses after welding UV seams by exact position.
function verifySolid(){
 const mesh=scene.children.find(o=>o.isGroup&&o.children[0]?.geometry?.attributes.crumbKind).children[0]
 const g=mesh.geometry,p=g.attributes.position,idx=g.index.array
 const map=new Map(), edges=new Map(),keys=[]
 for(let i=0;i<p.count;i++){
   let k=p.getX(i)+','+p.getY(i)+','+p.getZ(i)
   if(!map.has(k))map.set(k,i)
   keys.push(map.get(k))
 }
 for(let i=0;i<idx.length;i+=3)for(let j=0;j<3;j++){
   let a=keys[idx[i+j]],b=keys[idx[i+(j+1)%3]]
   if(a===b)continue
   const key=Math.min(a,b)*p.count+Math.max(a,b)
   edges.set(key,(edges.get(key)||0)+(a>b?1:-1))
 }
 assert(idx.length>0 && idx.every(i=>i<p.count))
 assert([...edges.values()].every(x=>x===0),'Open boundary or flipped face')
 assert.equal(g.groups.reduce((sum,r)=>sum+r.count,0),idx.length)
 if(process.env.SHADERS){
   const m=mesh.material[1]
   fs.writeFileSync('../bite-crumb.json',JSON.stringify([m.vertexShader,m.fragmentShader]))
 }
}
function eat(n){
  for(let bite=0;bite<n;bite++){
    assert.equal(tick(.5),'Eat')
    verifySolid()
    useProp()
    assert.equal(tick(.44),'')
    tick(.64)
  }
  assert(!carryingProp())
}
function wash(o,first){
  assert(o.empty && o.dirty)
  aim(...o.pos)
  assert.equal(tick(),'Pick up dirty plate');useProp()
  aim(-7.711,.835,-9.51,.94)
  assert.equal(tick(.5),'Place in sink');useProp();tick(.5)
  if(first){assert.equal(tick(),'Turn tap on');useProp()}
  assert(tap.on)
  assert.equal(tick(),'Wash Plate');useProp()
  for(let i=0;i<72;i++)tick()
  assert(!o.dirty)
  assert.equal(tick(),'Pick up clean plate');useProp()
  aim(-6.84,1.87,-9.5,1.23)
  if(first){assert.equal(tick(.5),'Open cabinet');useProp()}
  assert.equal(tick(.7),'Store clean plate');useProp();tick(.5)
  assert(o.storageHidden)
}
function take(o,n){
  aim(...o.pos)
  assert.equal(tick(),'Pick up '+o.food)
  useProp()
  if(process.env.SHADERS){
    const m=scene.children.at(-1).children[0].material[0]
    fs.writeFileSync('../bite-'+o.food+'.json',JSON.stringify([m.vertexShader,m.fragmentShader]))
  }
  eat(n)
}
// Return to the unwashed original dish, then retrieve the same bitten mesh.
function returnBite(o,remaining){
  assert.equal(tick(.5),'Eat')
  useProp();tick(.44);tick(.64)
  aim(...o.pos)
  assert.equal(tick(),'Eat')
  assert(hooks.serve)
  useProp(true);tick(.5)
  assert.equal(o.serving.count,1)
  assert(!carryingProp())
  verifySolid()
  assert.equal(tick(),'Pick up '+o.food)
  useProp()
  assert(!o.serving)
  eat(remaining)
}
for(const [o,n] of [[items[0],4],[items[1],3],[bowl,3]]){
  aim(...o.pos)
  assert.equal(tick(),'Pick up '+o.food)
  useProp()
  returnBite(o,n)
  resetProps()
}
take(items[0],5);wash(items[0],true)
take(items[1],4);wash(items[1],false)
assert(items[1].pos.y>items[0].pos.y+.024)
aim(-6.841,2.21,-9.52,1.25)
assert.equal(tick(),'Close cabinet');useProp();tick(.75)
assert.equal(tick(),'Open cabinet');useProp();tick(.75)
aim(-6.841,1.79,-9.52,1.25)
assert.equal(tick(),'Retrieve clean plate');useProp()
assert(!items[1].storageHidden&&items[0].storageHidden)
// Return the washed plate to the counter and transfer a half-eaten cookie.
const clean=items[1]
const drop=()=>updateProps(.5,clean.home,true,(_,w,d,out)=>out.copy(clean.home),()=>true)
aim(...clean.home)
drop();useProp();drop()
assert(!carryingProp()&&!clean.dirty)
const centre=new T.Box3()
for(const id of cookies.geometry.index.array.subarray(tray.pieces.at(-1)))
  centre.expandByPoint(v().fromBufferAttribute(cookies.geometry.attributes.position,id))
aim(...local(...cookies.localToWorld(centre.getCenter(v()))),.015)
assert.equal(tick(),'Pick up pepperkake')
useProp();assert.equal(tick(.45),'Eat');useProp();tick(.44);tick(.64)
aim(...clean.home)
assert.equal(tick(),'Eat')
assert(hooks.serve)
useProp(true);tick(.5)
assert.equal(clean.serving.count,1)
assert(clean.serving.piece.geometry.groups[1].count>0)
assert.equal(tick(),'Pick up pepperkake')
useProp();eat(1)
assert(clean.dirty&&!clean.serving)
assert.equal(tray.taken.size,1)
resetProps()
assert(!items[0].empty&&!items[1].empty)
take(bowl,4)
assert.equal(bowl.mesh.material.uniforms.emptyBowl.value,1)
for(let i=0;i<tray.pieces.length;i++){
  const j=tray.pieces.length-1-i
  const box=new T.Box3()
  for(const id of cookies.geometry.index.array.subarray(tray.pieces[j],tray.pieces[j+1]))
    box.expandByPoint(v().fromBufferAttribute(cookies.geometry.attributes.position,id))
  const center=cookies.localToWorld(box.getCenter(v()))
  aim(...local(...center),.015)
  assert.equal(tick(),'Pick up pepperkake')
  useProp()
  assert.equal(tray.taken.size,i+1)
  if(!i)returnBite(tray,1)
  else eat(2)
}
assert(tray.empty)
for(const id of tray.original.subarray(0,tray.pieces[0]))
  assert(cookies.geometry.attributes.baked.getZ(id)>.95)
resetProps()
assert.equal(bowl.mesh.material.uniforms.emptyBowl.value,0)
assert(!tray.empty&&tray.taken.size===0)
assert.deepEqual(cookies.geometry.index.array,tray.original)
console.log('Food servings, individual cookies, sink, wash, storage, retrieval and reset passed')
const dinner=mocks['./dinner.js']
dinner.counterDinner(read('dinner'),mocks['./geo.js'],scene,{value:0})
dinner.mountMeals(register,local,()=>{},()=>{},hooks)
const states=dinner.plate.material.uniforms.biteLighting.value.image.data
assert.equal(states.length,3112*2*8)
// Each of the 72 central well vertices should recover its light on the final bite.
for(let j=1440;j<1512;j++){
  const offset=2*(3112*7+j)
  assert(states[offset]>100 && states[offset+1]>225)
}
dinner.serveNow()
const guest=items.at(-3),woman=items.at(-2),player=items.at(-1)
for(const o of [guest,woman]){
  aim(...o.home)
  assert.equal(dinner.updateMeal(camera,.05,true,()=>{}),'')
  assert.equal(tick(),'')
}
aim(...player.home)
for(let i=0;i<8;i++){
  assert.equal(dinner.updateMeal(camera,.05,true,()=>{}),'Pick up a bite')
  dinner.useMeal(()=>{})
  if(process.env.SHADERS && i===0){
    const m=scene.children.at(-1).children[0].material[0]
    fs.writeFileSync('../bite-dinner.json',JSON.stringify([m.vertexShader,m.fragmentShader]))
  }
  assert.equal(dinner.playerFood.value,1-(i+1)/8)
  eat(1)
}
assert(player.dirty)
assert.deepEqual(dinner.portions.toArray(),[1,1])
resetProps();dinner.resetDinner()
assert(!player.dirty && dinner.playerFood.value===1)
console.log('Eight bites, guest reservations and restored dinner passed')

if(process.env.BAKE_BITES){
  assert.equal(recipes.size,22)
  fs.writeFileSync('bites.gz',require('node:zlib').gzipSync(Buffer.concat([...recipes.values()]),{level:9}))
}
