const T=require('three'),assert=require('node:assert/strict'),fs=require('fs')
const scene=new T.Scene(),U={lamps:{value:[new T.Vector4(-7,2,-5,1)]},utensilEnds:{value:Array.from({length:8},()=>new T.Vector3())}}
const cabinFrame=new T.Matrix4().makeRotationY(-.39).setPosition(6.32,0,-19.6)
const world=(...p)=>new T.Vector3(...p).applyMatrix4(cabinFrame)
const read=p=>fs.readFileSync(p+'.js','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
const tools=Array.from({length:3},()=>({knife:[],fork:[],spoon:[]}))
const api=new Function('T','scene','U','cabinFrame','world','placeParts',
 read('contacts')+read('seating')+read('dining-motion')+
 '\nreturn {projectTool,initCutlery,project,vessel,hide,receivers,plateContact}')(T,scene,U,cabinFrame,world,tools)
api.receivers([[-6.943,-5.178,.786,1.095,2.968],[1,2,.92,2,2]])
api.initCutlery()
const geometry=scene.children[0].geometry,{anchor,foot}=geometry.attributes
assert.equal(geometry.instanceCount,18)
for(const seat of tools)for(const part of Object.values(seat)){
 const id=part.contact.handle.shadowId
 const x=anchor.getX(id)
 assert(Math.abs(anchor.getY(id)-.792)<1e-5)
 for(let j=0;j<=60;j++){
   const t=Math.sin(Math.PI*j/60)
   api.projectTool(part,new T.Matrix4().makeTranslation(.15*t,.32*t,0))
   assert(Math.abs(foot.getZ(id)-(.004+.32*t))<1e-4)
   if(j===30)assert(Math.abs(anchor.getX(id)-x)>.1)
 }
 assert.equal(anchor.getX(id),x)
}
const o={},q=new T.Quaternion(),z=new T.Vector3(0,0,1)
for(let j=0;j<100;j++){
 api.vessel(o,world(1,1.2,2),q.setFromAxisAngle(z,.9),.22,.046,.32)
 assert(anchor.getY(o.bodyShadow.shadowId)>0)
 api.hide(o)
 assert.equal(anchor.getY(o.shadowId),-100)
 assert.equal(anchor.getY(o.bodyShadow.shadowId),-100)
}
assert.equal(geometry.instanceCount,20)
for(const strength of [.49,-.51]){
 const item={}
 api.project(item,new T.Vector3(-7.247,.792,-5.128),.12,.09,strength)
 api.hide(item)
 assert.equal(anchor.getY(item.shadowId),-100)
 api.project(item,new T.Vector3(1,1.18,2),.12,.09,strength,true)
 assert(foot.getZ(item.shadowId)>.25)
 api.project(item,new T.Vector3(1,.92,2),.12,.09,strength)
 assert.equal(foot.getZ(item.shadowId),0)
 assert.equal(anchor.getX(item.shadowId),1)
}
console.log('Nine utensils, repeated vessel tilt and removal, round and rectangular contacts passed')

// Remove each layer in turn. Remaining books must move their own contacts,
// and a reset must restore all three without allocating duplicate shadows.
for(let layer=0;layer<3;layer++){
  const props=new Function('T','cabinFrame','project','hide','DEBUG',read('props')+
    '\nreturn {register,initContacts,resetProps,pick(o){target=o;useProp()}}')(T,cabinFrame,api.project,api.hide,false)
  const books=[0,1,2].map(i=>props.register('book',new T.Vector3(.112,.444+i*.04,-3.39),.16,.12,.04,()=>{}))
  props.initContacts()
  const count=geometry.instanceCount
  props.pick(books[layer])
  books.forEach(({shadowId},i)=>{
    const expected=i===layer?-100:.444+.04*(i>layer?i-1:i)
    assert(Math.abs(anchor.getY(shadowId)-expected)<1e-5)
  })
  props.resetProps()
  assert.equal(geometry.instanceCount,count)
  books.forEach(({shadowId},i)=>assert(Math.abs(anchor.getY(shadowId)-(.444+.04*i))<1e-5))
}
console.log('Book stack pickup, settlement and reset passed')

// A carried prop must use the same floor and rug heights as a dropped one.
// Its contact stays in one slot after repeated room and floor changes.
const carried={h:.34,scale:.5}
for(const [x,z,y] of [[-6.945,-5.134,.021],[.38,-3.69,.03],[-1.32,-12.96,.023],[.25,-8.386,3.1495],[-3.8,-7.2,3.128]]){
  const p=new T.Vector3(x,y+.55,z)
  api.project(carried,p,.22,.11,-.48,true,Math.PI/3)
  const id=carried.shadowId
  assert(Math.abs(anchor.getY(id)-y)<1e-5)
  assert(Math.abs(geometry.attributes.source.getW(id)-.17)<1e-5)
  assert(geometry.attributes.receiver.getW(id)>.22)
  api.hide(carried)
  assert.equal(anchor.getY(id),-100)
}
console.log('Carried object contact across both floors and rugs passed')
