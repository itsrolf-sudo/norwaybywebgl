// Run the actual cabin batch, pickup, placement and reset without a renderer.
const T=require('three'),assert=require('node:assert/strict'),fs=require('fs')
const read=name=>fs.readFileSync(name+'.js','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
const V=(...args)=>new T.Vector3(...args)
const scene=new T.Scene(),camera=new T.PerspectiveCamera(60,1)
const {Batch,cabinFrame}=new Function('T','V','rand',
  read('geo').split('const vs =')[0]+';return {Batch,cabinFrame}')(T,V,()=>.5)
const a=new Batch(cabinFrame)
a.panels=[]
const [start,end]=new Function('T','a',read('marzipan')+';return marzipan(a)')(T,a)
assert.equal(start,0)
assert(end<=23255)
assert(a.i.every(i=>i>=0&&i<end))
assert([...a.p,...a.n,...a.a,...a.u].every(Number.isFinite))
const contacts=new Function('T','scene','U','cabinFrame',read('contacts')+
 ';return {project,hide,receivers}')(T,scene,{lamps:{value:[]}},cabinFrame)
contacts.receivers([[-6.85,-9.47,.9655,4.2,.75],[0,-8,3.8,1,1]])
const props=new Function('T','scene','camera','cabinFrame','project','hide','DEBUG',read('props')+
 ';return {items,record,mountProps,initContacts,updateProps,useProp,resetProps}')(T,scene,camera,cabinFrame,contacts.project,contacts.hide,false)
props.record(a,0,'marzipan pig')
const mesh=a.emit(new T.ShaderMaterial(),scene)
props.mountProps(a,mesh)
props.initContacts()
const [pig]=props.items
const anchor=scene.children.at(-1).geometry.attributes.anchor
assert(pig.home.distanceTo(V(-4.951,.9655,-9.59))<.0001)
assert(Math.abs(pig.w-.14)<.001&&Math.abs(pig.d-.14)<.001)
const tick=(place=false)=>props.updateProps(.5,pig.home,true,(_,w,d,out)=>place&&out.set(0,3.8,-8),()=>true)
camera.position.copy(pig.home).add(V(0,.55,.65)).applyMatrix4(cabinFrame)
camera.lookAt(pig.home.clone().applyMatrix4(cabinFrame))
for(let i=0;i<3;i++){
  assert.equal(tick(),'Pick up marzipan pig')
  props.useProp()
  assert.equal(anchor.getY(pig.shadowId),-100)
  assert.equal(tick(),'Aim at a clear surface')
  assert.equal(tick(true),'Place marzipan pig')
  props.useProp();tick()
  assert(Math.abs(anchor.getY(pig.shadowId)-3.8)<.001)
  assert(pig.detached)
  props.resetProps()
  assert(!pig.detached&&pig.pos.equals(pig.home))
  assert(Math.abs(anchor.getY(pig.shadowId)-.9655)<.001)
}
console.log('Dessert geometry, counter, pickup, upstairs placement, shadow and reset passed',end)
