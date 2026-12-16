const assert=require('node:assert/strict'),fs=require('node:fs'),T=require('three')
const read=name=>fs.readFileSync(name+'.js','utf8').replace(/^import .*$/gm,'').replaceAll('export ','')
const scene=new T.Scene(),camera=new T.PerspectiveCamera(65,1.5)
const V=(...args)=>new T.Vector3(...args)
const cabinFrame=new T.Matrix4().makeRotationY(-.39).setPosition(6.32,0,-19.6)
const world=(...p)=>V(...p).applyMatrix4(cabinFrame)
const data=require('node:zlib').gunzipSync(fs.readFileSync('pepperkaker.gz'))
const plate=new Function('T','data',read('cookie-plate')+';return cookiePlate(data,new T.MeshBasicMaterial())')(T,data)
const g=plate.geometry
assert(g.index.array.every(i=>i<g.attributes.position.count))
for(const a of Object.values(g.attributes)){
  assert.equal(a.count,g.attributes.position.count)
  if(a.isFloat16BufferAttribute)assert(a.array.every(x=>Number.isFinite(T.DataUtils.fromHalfFloat(x))))
}
const box=new T.Box3().setFromObject(plate)
assert(Math.abs(box.min.y)<1e-5 && box.max.y<.043 && box.max.y>.038)
assert(Math.abs(box.max.x-.14)<.0001)
const U={lamps:{value:[]}}
const contacts=new Function('T','scene','U','cabinFrame',read('contacts')+
 ';return {project,hide,receivers}')(T,scene,U,cabinFrame)
contacts.receivers([[.138,-7.855,3.581,.802,.542],[-6.85,-9.47,.9655,4.2,.75]])
const props=new Function('T','scene','camera','cabinFrame','project','hide','DEBUG',read('props')+
 ';return {register,initContacts,updateProps,useProp,resetProps,occupied}')(T,scene,camera,cabinFrame,contacts.project,contacts.hide,false)
const home=V(-.04,3.581,-7.875),counter=V(-6.6,.9655,-9.42)
plate.position.copy(world(...home))
const tray=props.register('pepperkaker',home,.14,.14,.043,p=>plate.position.copy(p))
props.initContacts()
const anchor=scene.children.at(-1).geometry.attributes.anchor
assert(!props.occupied(.316,3.581,-7.838,.13,.13))
assert(props.occupied(...home,.14,.14))
function move(from,to){
  camera.position.copy(world(...from)).add(V(0,.65,.6))
  camera.lookAt(world(...from))
  const tick=(place=false)=>props.updateProps(.5,from,true,(_,w,d,out)=>place&&out.copy(to),()=>true)
  assert.equal(tick(),'Pick up pepperkaker')
  props.useProp()
  assert.equal(anchor.getY(tray.shadowId),-100)
  assert.equal(tick(),'Aim at a clear surface')
  assert.equal(tick(true),'Place pepperkaker')
  props.useProp();tick()
  assert(plate.position.distanceTo(world(...to))<1e-5)
  assert(Math.abs(anchor.getY(tray.shadowId)-to.y)<1e-5)
}
move(home,counter);move(counter,home);move(home,counter)
props.resetProps()
assert(plate.position.distanceTo(world(...home))<1e-5)
assert(Math.abs(anchor.getY(tray.shadowId)-home.y)<1e-5)
console.log('Plate bounds, sandwich clearance, pickup, kitchen and loft placement, contact and reset passed')
