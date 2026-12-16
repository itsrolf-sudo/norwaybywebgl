import {project,hide} from './contacts.js'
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
// Optional handlers installed with the kitchen. All actions share one
// held slot and the same placement ray, including the mobile action button.
export const propActions={}
export const carryingProp=()=>!!held || !!propActions.busy
const plateReserved=i=>reserved(i) && !diners[i]?.wineOnly
export const reserved=i=>i<2 && prepared() && !diners[i]?.departed
export function record(batch,start,label='book',options={}){
  ;(batch.props??=[]).push({start,end:batch.i.length,first:batch.i[start],label,options})
}
export function register(label,pos,w,d,h,move,options={}){
  const item={label,pos:pos.clone(),home:pos.clone(),w,d,h,move,contact:true,...options}
  items.push(item)
  return item
}
function movableMaterial(source){
  if(!materials.has(source))materials.set(source,new T.ShaderMaterial({
    vertexShader:source.vertexShader,fragmentShader:source.fragmentShader,
    uniforms:source.uniforms,defines:{...source.defines,MOVED_PROP:1},side:source.side
  }))
  return materials.get(source)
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
    if(options.animated)continue // The guest rig drives these shared vertices.
    let obj
    const count=end-start
    if(options.food){
      const sub=new T.BufferGeometry()
      for(const [name,attr] of Object.entries(g.attributes))sub.setAttribute(name,attr)
      sub.setIndex(new T.BufferAttribute(new Uint32Array(indices.slice(begin)),1))
      indices.length=begin
      sub.boundingSphere=box.clone().applyMatrix4(basis.clone().invert()).getBoundingSphere(new T.Sphere())
      obj=new T.Mesh(sub,movableMaterial(mesh.material))
      obj.applyMatrix4(transform)
      scene.add(obj)
      register(label,mid,dim.x/2,dim.z/2,dim.y,pos=>obj.position.setFromMatrixPosition(transform).add(pos).sub(home),{...options,mesh:obj})
      continue
    }
    const item=register(label,mid,dim.x/2,dim.z/2,dim.y,(pos,reset)=>{
      if(!obj && reset)return
      const attr=shared.index
      if(!obj){
        const sub=new T.BufferGeometry()
        for(const [name,a] of Object.entries(g.attributes))sub.setAttribute(name,a)
        sub.setIndex(new T.BufferAttribute(attr.array.slice(begin,begin+count),1))
        sub.boundingSphere=box.clone().applyMatrix4(basis.clone().invert()).getBoundingSphere(new T.Sphere())
        obj=new T.Mesh(sub,movableMaterial(mesh.material))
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
export function occupied(x,y,z,w,d,h=.22){
  return items.some(o=>o!==held && active(o) && o.pos.y<y+h+.005 && o.pos.y+o.h>y-.003 && overlap(o,x,z,w,d))
}
function sync(o,reset=false){
  if(o.label==="sandwich plate")U.lunchBase.value.copy(o.pos)
  o.move(point.copy(o.pos).applyMatrix4(cabinFrame),reset)
  refreshContact(o)
  propActions.moved?.(o)
}
function contact(o,visible){
  if(!visible)return hide(o)
  const book=o.label==='book'||o.label==='pen'
  const ratio=book?1:o.label==='gløgg'?.54:.85
  project(o,o.pos,o.w*ratio,o.d*ratio,book?-.51:.49,o===held,0,o.supportY)
}
export function refreshContact(o){
  contact(o,active(o))
}
export function refreshSettings(){
  for(const o of items)if(o.active)refreshContact(o)
}
export function resetProps(){
  insertion=null
  held=target=null;phase='';place=false
  propActions.reset?.(items)
  for(const o of items){
    o.pos.copy(o.home)
    if(o.label==="book")o.supportY=undefined
    if(o.changed)sync(o,true)
    o.changed=false
    if(o.contact)refreshContact(o)
  }
}
export function propFocus(mark){
  if(propActions.focus)return propActions.focus(mark)
  if(held&&place)return mark(focus,held.w,.024,held.d)
  if(target)mark(focus,target.w+.01,target.h*.55+.01,target.d+.01)
}
const flatBook=o=>o.label==='book' && o.h<.09
const sameColumn=(a,b)=>Math.abs(a.x-b.x)<.075 && Math.abs(a.z-b.z)<.075
let insertion=null
function stackAbove(base){
  const above=[]
  let top=base.pos.y+base.h
  for(;;){
    const next=items.find(o=>o!==held && !above.includes(o) &&
      (flatBook(o)||o.label==='bowl'||o.label==='pen') &&
      sameColumn(o.pos,base.pos) && Math.abs(o.pos.y-top)<.009)
    if(!next)return above
    above.push(next)
    top=next.pos.y+next.h
  }
}
// Aim at the solid cover or the vacant original slot, including vertical spines.
export function bookSnap(out,clear){
  insertion=null
  if(held?.label!=='book')return null
  const h=held, home=h.home
  camera.getWorldDirection(dir)
  boxRay.set(point.copy(camera.position).applyMatrix4(inv),dir.transformDirection(inv))
  let nearest=2.45, support=null, original=false
  function test(o,p,isHome){
    const pad=isHome?.024:.012
    box.min.set(p.x-o.w-pad,p.y-pad,p.z-o.d-pad)
    box.max.set(p.x+o.w+pad,p.y+o.h+pad,p.z+o.d+pad)
    if(!boxRay.intersectBox(box,focus))return
    const distance=focus.distanceTo(point)
    if(distance>=nearest && !(isHome && distance<2.45 && support && sameColumn(support.pos,home)))return
    nearest=distance
    original=isHome
    support=o
  }
  const flat=flatBook(h)
  let elevated=false,under=false
  if(flat)for(const o of items){
    if(o===h||!flatBook(o))continue
    if(sameColumn(home,o.home)&&Math.abs(o.home.y+o.h-home.y)<.009)elevated=true
    if(sameColumn(home,o.pos)&&Math.abs(o.pos.y+o.h-home.y)<.009)under=true
    if(o.w>=h.w*.55 && o.d>=h.d*.55)test(o,o.pos,false)
  }
  if(!elevated||under)test(h,home,true)
  if(!support)return null
  if(original)out.copy(home)
  else {out.copy(support.pos);out.y+=support.h}
  // A lower original volume can slide back under its settled neighbours.
  const lift=original && flat ? items.filter(o=>o!==h && sameColumn(o.home,home) &&
    (flatBook(o)||o.label==='bowl'||o.label==='pen') && o.home.y>home.y &&
    sameColumn(o.pos,o.home) && Math.abs(o.pos.y+h.h-o.home.y)<.008) : []
  const vacant=(item,p)=>!items.some(o=>o!==h && !lift.includes(o) && active(o) &&
    o.pos.y<p.y+item.h-.002 && o.pos.y+o.h>p.y+.002 &&
    Math.abs(o.pos.x-p.x)<item.w+o.w-.001 && Math.abs(o.pos.z-p.z)<item.d+o.d-.001 &&
    !(original && o.pos.equals(o.home)))
  if(!vacant(h,out)||!clear(out,h,original))return false
  for(const o of lift){
    const p=point.copy(o.pos);p.y+=h.h
    if(!vacant(o,p)||!clear(p,o,true))return false
  }
  insertion=lift
  return true
}
export function useProp(plateOnly=false){
  if(phase)return
  if(plateOnly && propActions.serve){
    const put=propActions.serve
    propActions.serve=propActions.act=null
    put()
    return
  }
  if(!plateOnly && propActions.act){
    propActions.serve=null
    const action=propActions.act
    propActions.act=null
    action()
    return
  }
  if(propActions.busy)return
  if(held){
    if(!place)return
    if(held.label==='book' && insertion){
      for(const o of insertion){
        o.pos.y+=held.h
        o.supportY=o.pos.y
        o.changed=true
        sync(o)
      }
      insertion=null
    }
    phase='lower'
    propActions.lower?.(held)
  }else if(target){
    held=target;target=null
    propActions.lift?.(held)
    held.changed=true
    phase='lift'
    contact(held,false)
    held.supportY=undefined
    if(flatBook(held)){
      const above=stackAbove(held)
      for(const o of above){
        o.pos.y-=held.h
        o.changed=true
        o.supportY=o.pos.y
        sync(o)
      }
    }
  }else return
  from.copy(held.pos);elapsed=0;place=false
}
export function updateProps(dt,p,free,site,reachable){
  target=null;place=false
  for(const o of items)if(o.changed && o.seat!=null && plateReserved(o.seat)){
    if(o===held){held=null;phase=''}
    o.pos.copy(o.home);sync(o,true);o.changed=false
  }
  const message=propActions.tick?.(dt,free,held,phase)
  if(message!=null)return message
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
      if(down){if(o.label==='book')o.supportY=o.pos.y;held=null}
    }
    propActions.path?.(o,down,t)
    sync(o)
    if(!held){propActions.landed?.(o);return ''}
    if(!phase && propActions.site){
      const message=propActions.site(o,aim)
      if(message){
        if(propActions.destination){to.copy(aim);focus.copy(to).applyMatrix4(cabinFrame);place=true}
        return message
      }
    }
    if(!phase && site(p,o.w,o.d,aim,o.h)){
      to.copy(aim);focus.copy(to).applyMatrix4(cabinFrame);place=true
      return 'Place '+o.label
    }
    return 'Aim at a clear surface'
  }
  if(!free)return ''
  if(propActions.retrieve){
    target=propActions.retrieve
    focus.copy(target.pos).applyMatrix4(cabinFrame);focus.y+=target.h*.5
    return 'Retrieve clean plate'
  }
  camera.getWorldDirection(dir)
  let best=2.45
  const ray=boxRay.set(point.copy(camera.position).applyMatrix4(inv),dir.transformDirection(inv))
  for(const o of items){
    if(o.supported || o.storageHidden || !active(o) || (o.seat!=null && plateReserved(o.seat)))continue
    const a=o.pos
    if(a.distanceToSquared(ray.origin)>7.4)continue
    box.min.set(a.x-o.w-.009,a.y-.006,a.z-o.d-.009)
    box.max.set(a.x+o.w+.009,a.y+o.h+.006,a.z+o.d+.009)
    if(!ray.intersectBox(box,aim))continue
    const dist=aim.distanceTo(ray.origin)
    if(dist>=best || !reachable(p,a.x,a.z,a.y,true))continue
    target=o;best=dist
  }
  if(!target)return propActions.empty?.() || ''
  focus.copy(target.pos).applyMatrix4(cabinFrame);focus.y+=target.h*.5
  return propActions.aim?.(target) || 'Pick up '+target.label
}
const box=new T.Box3()
if(DEBUG)window.props={items,useProp,get held(){return held},get target(){return target}}
