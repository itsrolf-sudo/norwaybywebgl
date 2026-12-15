import * as T from 'three'
import {scene,camera,U} from './main.js'
import {local,world,cabinFrame} from './geo.js'
import {prepared} from './checklist.js'
import {diners} from './dinner.js'

const materials=new WeakMap()
const items=[], inv=cabinFrame.clone().invert()
const boxRay=new T.Ray()
const v=()=>new T.Vector3(), point=v(), dir=v(), from=v(), to=v(), focus=v(), aim=v()
let held, target, phase='', elapsed=0, place=false
export const carryingProp=()=>!!held
export const reserved=i=>i<2 && prepared() && !diners[i]?.departed
export function register(label,pos,w,d,h,move,options={}){
  const item={label,pos:pos.clone(),home:pos.clone(),w,d,h,move,...options}
  items.push(item)
  return item
}
export function record(batch,start,label='book',options={}){
  ;(batch.props??=[]).push({start,end:batch.i.length,first:batch.i[start],label,options})
}
// Keep untouched objects in a single index buffer. Only a picked object
// needs an independent transform. All vertex attributes remain shared.
export function mountProps(batch,mesh){
  mesh.updateMatrix()
  const g=mesh.geometry, src=g.index.array, indices=[], transform=mesh.matrix.clone()
  const basis=inv.clone().multiply(transform)
  const shared=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(g.attributes))shared.setAttribute(name,attr)
  const bounds=new T.Box3()
  for(const {start,end,first,label,options} of batch.props||[]){
    if(src[start]!==first || end>src.length || end===start)continue
    const begin=indices.length, box=new T.Box3()
    for(let k=start;k<end;k++){
      const id=src[k]
      indices.push(id)
      box.expandByPoint(point.fromBufferAttribute(g.attributes.position,id).applyMatrix4(basis))
    }
    src.fill(first,start,end)
    const mid=box.getCenter(v()),dim=box.getSize(v())
    mid.y=box.min.y
    const home=mid.clone().applyMatrix4(cabinFrame)
    bounds.union(box)
    let obj
    if(label==="salad bowl"||label==="sandwich plate")options.contact=true
    const count=end-start
    const item=register(label,mid,dim.x/2,dim.z/2,dim.y,(pos,reset)=>{
      if(!obj && reset)return
      const attr=shared.index
      if(!obj){
        const sub=new T.BufferGeometry()
        for(const [name,a] of Object.entries(g.attributes))sub.setAttribute(name,a)
        sub.setIndex(new T.BufferAttribute(attr.array.slice(begin,begin+count),1))
        sub.boundingSphere=box.clone().applyMatrix4(basis.clone().invert()).getBoundingSphere(new T.Sphere())
        const source=mesh.material
        if(!materials.has(source))materials.set(source,new T.ShaderMaterial({
          vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,
          uniforms:source.uniforms,defines:{...source.defines,MOVED_PROP:1},side:source.side
        }))
        obj=new T.Mesh(sub,materials.get(source))
        obj.applyMatrix4(transform)
        scene.add(obj)
      }
      if(obj.visible===reset || !item.detached){
        if(reset)attr.array.set(obj.geometry.index.array,begin)
        else attr.array.fill(first,begin,begin+count)
        attr.addUpdateRange(begin,count);attr.needsUpdate=true
      }
      item.detached=!reset
      obj.visible=!reset
      if(!reset)obj.position.setFromMatrixPosition(transform).add(pos).sub(home)
    },options)
  }
  if(!indices.length)return
  shared.setIndex(indices)
  shared.boundingSphere=bounds.applyMatrix4(basis.clone().invert()).getBoundingSphere(new T.Sphere())
  const group=new T.Mesh(shared,mesh.material)
  batch.mounted=group
  group.applyMatrix4(transform)
  scene.add(group)
}
export function initContacts(){
  for(const o of items)if(o.contact)refreshContact(o)
}
function active(o){return !o.active||o.active()||(o.changed&&o.label==='plate')}
function overlap(o,x,z,w,d){
  return Math.abs(o.pos.x-x)<o.w+w+.004 && Math.abs(o.pos.z-z)<o.d+d+.004
}
export function occupied(x,y,z,w,d){
  return items.some(o=>o!==held && active(o) && Math.abs(o.pos.y-y)<.18 && overlap(o,x,z,w,d))
}
function sync(o,reset=false){
  if(o.label==="sandwich plate")U.lunchBase.value.copy(o.pos)
  o.move(point.copy(o.pos).applyMatrix4(cabinFrame),reset)
  contact(o,active(o) && (!reset || o.contact) && held!==o)
}
let shadows
const stamp=new T.Matrix4()
function contact(o,visible){
  if(!shadows){
    shadows=new T.InstancedMesh(shadowGeo,shadowMat,items.length)
    shadows.count=0;shadows.frustumCulled=false
    scene.add(shadows)
  }
  if(o.slot===undefined)o.slot=shadows.count++
  if(visible){
    stamp.makeScale(o.w*2.2,1,o.d*2.2).setPosition(o.pos.x,o.pos.y+.001,o.pos.z).premultiply(cabinFrame)
  }else stamp.makeScale(0,0,0)
  shadows.setMatrixAt(o.slot,stamp)
  shadows.instanceMatrix.needsUpdate=true
}
export function refreshContact(o){
  contact(o,active(o)&&held!==o)
}
const shadowGeo=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
const shadowMat=new T.ShaderMaterial({transparent:true,depthWrite:false,
 vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
 fragmentShader:'varying vec2 st;void main(){gl_FragColor=vec4(.02,.012,.01,.44*(1.-smoothstep(.17,.5,length(st-.5))));}'})
export function resetProps(){
  held=target=null;phase='';place=false
  for(const o of items){
    o.pos.copy(o.home)
    if(o.changed)sync(o,true)
    o.changed=false
    if(o.contact)refreshContact(o)
  }
}
export function propFocus(mark){
  if(held&&place)return mark(focus,held.w,.024,held.d)
  if(target)mark(focus,target.w+.01,target.h*.55+.01,target.d+.01)
}
export function useProp(){
  if(phase)return
  if(held){
    if(!place)return
    phase='lower'
  }else if(target){
    held=target;target=null
    held.changed=true
    phase='lift'
    contact(held,false)
    // Settle the remaining stack when a lower volume is removed.
    if(held.label==='book' && held.h<.09 && held.pos.distanceToSquared(held.home)<.08){
      for(const o of items)if(o!==held && ((o.label==='book'&&o.h<.09)||o.label==='bowl'||o.label==='pen') && o.home.y>held.home.y && o.home.distanceToSquared(o.pos)<.08 &&
        o.pos.y>held.pos.y+.009 && o.pos.y<held.pos.y+.26 &&
        Math.abs(o.pos.x-held.pos.x)<.09 && Math.abs(o.pos.z-held.pos.z)<.09){
        o.pos.y-=held.h;o.changed=true;sync(o)
      }
    }
  }else return
  from.copy(held.pos);elapsed=0;place=false
}
export function updateProps(dt,p,free,site,reachable){
  target=null;place=false
  for(const o of items)if(o.changed && o.seat!=null && reserved(o.seat)){
    if(o===held){held=null;phase=''}
    o.pos.copy(o.home);sync(o,true);o.changed=false
  }
  if(held){
    elapsed+=dt
    const o=held, down=phase==='lower'
    if(!down){
      const dist=Math.max(.42,(o.w+.04)/Math.tan(camera.fov*Math.PI/360)/camera.aspect,o.d+.27)
      to.set(.06,-.115-o.h*.45,-dist).applyQuaternion(camera.quaternion).add(camera.position).applyMatrix4(inv)
    }
    const t=T.MathUtils.smoothstep(elapsed,0,.39)
    o.pos.lerpVectors(from,to,t);o.pos.y+=.105*Math.sin(t*Math.PI)
    if(t===1){
      phase=''
      if(down)held=null
    }
    sync(o)
    if(!held)return ''
    if(!phase && site(p,o.w,o.d,aim)){
      to.copy(aim);focus.copy(to).applyMatrix4(cabinFrame);place=true
      return 'Place '+o.label
    }
    return 'Aim at a clear surface'
  }
  if(!free)return ''
  camera.getWorldDirection(dir)
  let best=2.45
  const ray=boxRay.set(point.copy(camera.position).applyMatrix4(inv),dir.transformDirection(inv))
  for(const o of items){
    if(o.supported || !active(o) || (o.seat!=null && reserved(o.seat)))continue
    const a=o.pos
    if(a.distanceToSquared(ray.origin)>7.4)continue
    box.min.set(a.x-o.w-.009,a.y-.006,a.z-o.d-.009)
    box.max.set(a.x+o.w+.009,a.y+o.h+.006,a.z+o.d+.009)
    if(!ray.intersectBox(box,aim))continue
    const dist=aim.distanceTo(ray.origin)
    if(dist>=best || !reachable(p,a.x,a.z,a.y,true))continue
    target=o;best=dist
  }
  if(!target)return ''
  focus.copy(target.pos).applyMatrix4(cabinFrame);focus.y+=target.h*.5
  return 'Pick up '+target.label
}
const box=new T.Box3()
if(DEBUG)window.props={items,useProp,get held(){return held},get target(){return target}}
