import {prepareBites,cutBite,crumbMaterial} from './bite-surfaces.js'
import * as T from 'three'
import {world} from './geo.js'
import {scene,camera,U} from './main.js'
import {fromWorld,hide} from './contacts.js'
import {tableSound} from './sound.js'
import {propActions as actions,refreshContact} from './props.js'

const ray=new T.Raycaster(), hit=[], v=new T.Vector3(), end=new T.Vector3()
const goal=new T.Quaternion()
const ease=T.MathUtils.smoothstep, tilt=new T.Quaternion().setFromEuler(new T.Euler(.48,-.22,.09))
const sound={'marzipan pig':'snap','brunost toast':'bread',pepperkake:'crunch',riskrem:'chew'}
const bites={'marzipan pig':5,'brunost toast':4,pepperkake:2,riskrem:4}
const cast={h:.05}
let pivot=new T.Group()
let held
// One index span per serving, including its icing/garnish. Keep the original
// buffer intact for replay, and only upload the affected interval on pickup.
function pieceAt(o){
  const mesh=o.mesh
  mesh.updateMatrixWorld()
  ray.set(camera.position,camera.getWorldDirection(v))
  if(o.lastRay?.origin.equals(ray.ray.origin) && o.lastRay.direction.equals(ray.ray.direction)
      && o.lastPose.equals(mesh.matrixWorld))return o.lastHit
  ;(o.lastRay??=new T.Ray()).copy(ray.ray)
  ;(o.lastPose??=new T.Matrix4()).copy(mesh.matrixWorld)
  o.lastHit=-1
  hit.length=0
  ray.intersectObject(mesh,false,hit)
  if(!hit.length)return -1
  const index=hit[0].faceIndex*3
  for(let i=o.pieces.length-1;i>=0;i--)if(index>=o.pieces[i])return o.lastHit=i
  return -1
}
export function snackPrompt(o){
  if(!o.food || o.empty)return
  const i=pieceAt(o)
  if(i<0 || o.taken?.has(i))return
  actions.alternate=true
  actions.act=()=>take(o,i)
  return 'Pick up '+o.food
}
// Copy only vertices used by the selected piece, never the entire cabin.
function extract(g,ids){
  const sub=new T.BufferGeometry(),map=new Map()
  sub.setIndex(Array.from(ids,id=>{
    if(!map.has(id))map.set(id,map.size)
    return map.get(id)
  }))
  for(const [name,attr] of Object.entries(g.attributes)){
    const k=attr.itemSize,arr=new attr.array.constructor(map.size*k)
    for(const [from,to] of map)for(let j=0;j<k;j++)arr[to*k+j]=attr.array[from*k+j]
    const out=new T.BufferAttribute(arr,k,attr.normalized)
    if(attr.isFloat16BufferAttribute)out.isFloat16BufferAttribute=true
    sub.setAttribute(name,out)
  }
  sub.computeBoundingBox()
  return sub
}
const skins=new WeakMap()
function skin(source){
  if(!skins.has(source))skins.set(source,new T.ShaderMaterial({
    defines:source.defines,side:T.DoubleSide,uniforms:source.uniforms,
    vertexShader:source.vertexShader,fragmentShader:source.fragmentShader
  }))
  return skins.get(source)
}
function take(o,i){
  if(held || o.taken?.has(i))return
  const mesh=o.mesh,g=mesh.geometry,attr=g.index,first=o.pieces[i],last=o.pieces[i+1]??attr.count
  o.taken??=new Set()
  o.taken.add(i)
  o.lastRay=null
  o.original??=attr.array.slice()
  const part=extract(g,attr.array.subarray(first,last))
  attr.array.fill(attr.array[first],first,last)
  attr.addUpdateRange(first,last-first);attr.needsUpdate=true
  if(o.food==='riskrem')mesh.material.uniforms.emptyBowl.value=1
  if(o.food==='pepperkake')settle(o)
  if(o.food==='brunost toast')U.loafTaken.value=1
  if(o.food==='marzipan pig')U.pigTaken.value=1
  if(o.taken.size===o.pieces.length){
    o.empty=true
    o.fullHeight=o.h
    o.h=o.food==='riskrem'?.04:.025
    refreshContact(o)
    actions.soil(o)
  }
  hold(part,mesh,o.food,bites[o.food],i)
  held.plate=o
  held.originalOffset=pivot.position.clone().sub(world(...o.pos))
}
// The player's course uses the same bite order as the instanced dinner
// shader. Extract one component, leaving the two guest instances untouched.
export function dinnerBite(plate,pose,portion){
  const g=plate.geometry,course=g.attributes.course,ids=[]
  const number=Math.round((1-portion)*8)
  let first=-1
  for(let i=0;i<course.count;i++){
    const start=course.getZ(i),limit=course.getW(i)
    if(start<=number && limit>number && g.attributes.surface.getW(i)!==51 &&
       (first<0 || start>course.getZ(first))){
      first=i
      if(start===number && limit===number+1)break
    }
  }
  if(first<0)return false
  const x=course.getX(first),z=course.getY(first)
  for(let i=0;i<g.index.count;i+=3){
    const id=g.index.getX(i)
    if(course.getX(id)===x && course.getY(id)===z && course.getW(id)>number)
      ids.push(id,g.index.getX(i+1),g.index.getX(i+2))
  }
  if(!ids.length)return false
  const part=extract(g,ids)
  // Broad sides span several bites. Pick up only the remaining fraction.
  const remaining=1-ease(number,course.getZ(first),course.getW(first))
  if(remaining<1){
    const center=part.boundingBox.getCenter(v)
    part.translate(-center.x,-center.y,-center.z).scale(remaining,remaining,remaining)
      .translate(center.x,center.y,center.z)
    part.computeBoundingBox()
  }
  const source=new T.Mesh(g,plate.material)
  source.applyMatrix4(pose)
  hold(part,source,'dinner',1,number)
  return true
}
function hold(part,mesh,food,total,index){
  const center=part.boundingBox.getCenter(new T.Vector3())
  const key=({pepperkake:0,dinner:16,riskrem:32,"marzipan pig":33,"brunost toast":34})[food]+index
  const cuts=prepareBites(part,food,key,total)
  const piece=new T.Mesh(part,[skin(mesh.material),crumbMaterial()])
  piece.position.copy(center).negate()
  pivot.position.copy(mesh.localToWorld(center))
  pivot.quaternion.copy(mesh.quaternion)
  pivot.scale.copy(mesh.scale)
  pivot.visible=true
  pivot.add(piece)
  scene.add(pivot)
  const size=part.boundingBox.getSize(v).multiply(mesh.scale)
  held={piece,source:part,cuts,extent:size.length()*.5,height:size.y,start:pivot.position.clone(),rotation:pivot.quaternion.clone(),scale:mesh.scale.clone(),
    radius:.5*Math.max(size.x,size.z),food,total,count:0,lift:0,eating:0}
  hStart()
  tableSound(pivot.position,'ceramic')
}
function hStart(){
  actions.busy=true
  cast.h=held.height
}
export function moveServing(o){
  if(!o.serving)return
  const h=o.serving
  h.node.position.copy(world(...o.pos)).add(h.restOffset)
}
export function retrieveServing(o){
  actions.alternate=true
  actions.act=()=>{
    held=o.serving
    o.serving=null
    pivot=held.node
    held.lift=0
    held.start.copy(pivot.position)
    held.rotation.copy(pivot.quaternion)
    o.h=o.cleanHeight
    if(o.empty || !o.food)actions.soil(o)
    else refreshContact(o)
    hStart()
  }
  return 'Pick up '+o.serving.food
}
function putOn(o){
  const h=held
  h.placing=o
  h.time=0
  h.start.copy(pivot.position)
  h.fromRotation=pivot.quaternion.clone()
  const box=h.piece.geometry.boundingBox
  const offset=h.restOffset=new T.Vector3()
  if(o===h.plate && o.empty){
    offset.copy(h.originalOffset)
  }else{
    // Centre the remaining piece, not the original unbitten bounding box.
    box.getCenter(offset).add(h.piece.position).multiply(h.scale).applyQuaternion(h.rotation).negate()
    let top=o.food==='riskrem'?.011:.0096
    if(!o.empty && o.food==='pepperkake'){
      // The biscuits may have settled since pickup. Find the highest
      // remaining layer once, when the return is committed.
      const g=o.mesh.geometry,p=g.attributes.position
      const support=new T.Box3(),anchor=new T.Vector3()
      for(let i=0;i<o.pieces.length;i++){
        if(o.taken.has(i))continue
        const last=o.pieces[i+1]??g.index.count
        support.makeEmpty()
        for(let k=o.pieces[i];k<last;k++)
          support.expandByPoint(v.fromBufferAttribute(p,g.index.getX(k)))
        if(support.max.y*o.mesh.scale.y>top){
          top=support.max.y*o.mesh.scale.y
          support.getCenter(anchor)
        }
      }
      anchor.y=0
      offset.add(anchor.multiply(o.mesh.scale).applyQuaternion(o.mesh.quaternion))
    }
    offset.y=top-(box.min.y+h.piece.position.y)*h.scale.y
  }
}
function placeServing(h,dt){
  const o=h.placing
  h.time+=dt
  const f=ease(h.time,0,.39)
  pivot.position.lerpVectors(h.start,world(...o.pos).add(h.restOffset),f)
  pivot.position.y+=.07*Math.sin(Math.PI*f)
  pivot.quaternion.slerpQuaternions(h.fromRotation,h.rotation,f)
  fromWorld(cast,pivot.position,h.radius,h.radius,.3)
  if(f===1){
    hide(cast)
    h.node=pivot
    o.serving=h
    if(o!==h.plate){h.plate=o;h.originalOffset=h.restOffset.clone()}
    o.cleanHeight=o.h
    o.h=Math.max(o.h,h.restOffset.y+(h.piece.geometry.boundingBox.max.y+h.piece.position.y)*h.scale.y)
    refreshContact(o)
    h.placing=null
    held=null
    pivot=new T.Group()
    actions.busy=false
    tableSound(h.node.position,'ceramic')
  }
  return ''
}
// Re-seat upper biscuits when a lower one is taken. Evaluate support in
// plate space once per pickup. Shared vertex positions are restored on reset.
function settle(o){
  const {position:p,baked}=o.mesh.geometry.attributes
  o.originalY??=p.array.slice()
  o.originalAO??=baked.array.slice()
  const supports=[]
  for(let j=0;j<o.pieces.length;j++){
    if(o.taken.has(j))continue
    const ids=new Set(o.original.subarray(o.pieces[j],o.pieces[j+1]??o.original.length))
    const box=new T.Box3()
    for(const id of ids){
      p.array[id*3+1]=o.originalY[id*3+1]
      box.expandByPoint(v.fromBufferAttribute(p,id))
    }
    const height=box.min.y
    let bottom=.009*200000/32767
    for(const s of supports){
      const overlap=Math.min(box.max.x,s.max.x)-Math.max(box.min.x,s.min.x)
      const depth=Math.min(box.max.z,s.max.z)-Math.max(box.min.z,s.min.z)
      if(s.base<height-.026 && overlap>.084 && depth>.084)bottom=Math.max(bottom,s.base+s.dy+.055)
    }
    box.base=height
    box.dy=Math.min(0,bottom-height)
    for(const id of ids)p.setY(id,p.getY(id)+box.dy)
    supports.push(box)
  }
  for(let j=0;j<p.count;j++){
    v.fromBufferAttribute(p,j)
    let cover=0
    for(const b of supports){
      if(b.base+b.dy<v.y-.005)continue
      const d=Math.hypot((v.x-(b.min.x+b.max.x)*.5)/(b.max.x-b.min.x),(v.z-(b.min.z+b.max.z)*.5)/(b.max.z-b.min.z))
      cover=Math.max(cover,1-ease(d,.26,.58))
    }
    baked.setZ(j,Math.max(o.originalAO[3*j+2]/255,.96-.53*cover))
  }
  baked.needsUpdate=p.needsUpdate=true
}
function release(){
  if(!held)return
  pivot.remove(held.piece)
  pivot.removeFromParent()
  held.piece.geometry.dispose()
  hide(cast)
  held=null
  actions.busy=false
}
export function resetSnack(o){
  release()
  if(o.serving){
    held=o.serving
    pivot=held.node
    release()
    o.serving=null
    o.h=o.cleanHeight
  }
  if(!o.original)return
  const g=o.mesh.geometry
  g.index.array.set(o.original);g.index.needsUpdate=true
  if(o.originalY){
    g.attributes.position.array.set(o.originalY)
    g.attributes.baked.array.set(o.originalAO)
    g.attributes.position.needsUpdate=g.attributes.baked.needsUpdate=true
  }
  if(o.fullHeight)o.h=o.fullHeight
  o.lastRay=null
  if(o.food==='riskrem')o.mesh.material.uniforms.emptyBowl.value=0
  o.taken.clear();o.empty=false
  U.loafTaken.value=U.pigTaken.value=0
}
export function snackTick(dt,clean){
  if(!held)return
  const h=held
  if(h.placing)return placeServing(h,dt)
  h.lift+=dt
  const f=ease(h.lift,0,.42)
  if(h.eating){
    const before=h.eating
    h.eating+=dt
    if(before<.41 && h.eating>=.41){
      if(++h.count<h.total){
        const next=cutBite(h.source,h.cuts)
        h.piece.geometry.dispose()
        h.piece.geometry=next
      }
      tableSound(camera.position,sound[h.food]||'chew')
    }
    if(before<.69 && h.eating>=.69)tableSound(camera.position,'chew')
    if(h.eating>=1.05){
      if(h.count===h.total){release();return ''}
      h.eating=0
    }
  }
  const bite=ease(h.eating,0,.43)*(1-ease(h.eating,.55,.96))
  const fit=Math.max(.32,h.radius*1.38/(camera.aspect*Math.tan(camera.fov*Math.PI/360)))
  // Approach below the sightline, leaving enough depth for the entire
  // rotating bite even at the closest point of the animation.
  const mouth=camera.near+.006+h.extent
  end.set(.075*(1-bite),-.103*(1-bite)-(.052+h.extent*.75)*bite,-fit*(1-bite)-mouth*bite)
    .applyQuaternion(camera.quaternion).add(camera.position)
  pivot.position.lerpVectors(h.start,end,f);pivot.position.y+=.08*Math.sin(Math.PI*f)
  pivot.quaternion.copy(h.rotation).slerp(goal.copy(camera.quaternion).multiply(tilt),f)
  pivot.rotateX(bite*.46)
  pivot.visible=h.count<h.total
  if(pivot.visible){
    const depth=h.radius*(1-h.count/h.total)
    fromWorld(cast,pivot.position,h.radius,depth,.35)
  }else hide(cast)
  if(f<1||h.eating)return ''
  // A washed dish can accept a whole or partially eaten snack without
  // cloning it. Keep Eat as the default and expose serving as the G action.
  if(h.food!=='dinner'){
    // The source dish stays eligible even while dirty or holding other cookies.
    const plate=h.plate
    if(plate && !plate.serving){
      ray.set(camera.position,camera.getWorldDirection(v))
      const d=(plate.pos.y-camera.position.y)/ray.ray.direction.y
      if(d>0 && d<2.45 && ray.ray.at(d,end).distanceTo(world(...plate.pos))<Math.max(plate.w,plate.d)+.065)
        actions.serve=()=>putOn(plate)
    }
  }
  if(!actions.serve && h.food!=='dinner' && clean.size){
    ray.set(camera.position,camera.getWorldDirection(v))
    for(const o of clean){
      if(o.supportY!=null || o.dirty || o.serving || !o.empty || h.radius>o.w*.8)continue
      const d=(o.pos.y-camera.position.y)/ray.ray.direction.y
      if(d>0 && d<2.2 && ray.ray.at(d,end).distanceTo(world(...o.pos))<o.w*.93){
        actions.serve=()=>putOn(o)
        break
      }
    }
  }
  actions.act=()=>{h.eating=.001}
  return 'Eat'
}
