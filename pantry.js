import {fromWorld,hide} from './contacts.js'
import {scene,U} from './main.js'
import { complete } from './checklist.js'
import {stockFridge} from './stock.js'
let showStock
import * as T from 'three'
import {world} from './geo.js'

const X=-4.245, Z=-9.09
const home=[-8.54,.9656,-9.312], shelf=[X,.96,-9.55]
const ease=t=>t*t*(3-2*t)
const phase=(t,a,b)=>ease(Math.max(0,Math.min(1,(t-a)/(b-a))))
const mix=(a,b,t)=>a+(b-a)*t
const hinges=[world(X-.459,0,Z),world(X+.459,0,Z)]
const originShelf=world(...shelf),origin=world(...home), point=new T.Vector3(), turn=new T.Matrix4()
let left,right,bag,shadow,stored=false,opened=false,action='',time=0,delay=0,carry=false
const pickup="Pick up ICA bag", store="Store ICA bag in fridge", putBack="Set bag on counter"
const open="Open fridge", close="Close fridge"
let clock=0, atShelf=false
// Share the cabin attributes, removing only these triangle ranges from the static draw.
export function mountPantry(mesh,ranges,rest,offset){
  const g=mesh.geometry, idx=g.index.array
  const parts=ranges.map(list=>{
    const geo=new T.BufferGeometry()
    for(const name in g.attributes) geo.setAttribute(name,g.attributes[name])
    const ids=[], bounds=new T.Box3()
    for(const [from,to] of list){
      for(let i=from;i<to;i++){
        ids.push(idx[i])
        bounds.expandByPoint(point.fromBufferAttribute(g.attributes.position,idx[i]))
      }
      rest.fill(0,from-offset,to-offset)
    }
    geo.setIndex(ids)
    geo.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
    const part=new T.Mesh(geo,mesh.material)
    part.userData.liveShadow=true
    part.matrixAutoUpdate=false
    mesh.parent.add(part)
    return part
  })
  ;[left,right,bag]=parts
  showStock=stockFridge(mesh.parent,right)
  scene.add(bag)
  shadow={}
  atShelf=stored; place(0)
  doors(0)
}
function pivot(mesh,base,dest,yaw,roll=0){
  mesh.matrix.makeTranslation(dest.x,dest.y,dest.z)
    .multiply(turn.makeRotationY(yaw)).multiply(turn.makeRotationZ(roll))
    .multiply(turn.makeTranslation(-base.x,-base.y,-base.z))
  mesh.matrixWorldNeedsUpdate=true
}
function doors(t){
  U.doorPose.value.y=Math.cos(1.56*t)
  U.doorPose.value.z=Math.sin(1.56*t)
  showStock(t>0)
  if(stored){
    bag.visible=t>0
    if(!bag.visible)hide(shadow)
    else fromWorld(shadow,originShelf,.224,.132,-.49,false)
  }
  pivot(left,hinges[0],hinges[0],-1.56*t)
  pivot(right,hinges[1],hinges[1],1.56*t)
}
const pose=new T.Vector3(), rotation=new T.Quaternion(), restRotation=new T.Quaternion()
const tilt=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-.32)
const up=new T.Vector3(0,1,0), size=new T.Vector3()
const translate=new T.Matrix4().makeTranslation(-origin.x,-origin.y,-origin.z)

// Run the same short reach forward or backward. Beyond the lip, blend into
// a first-person pose. Compress about the eye to preserve projected size
// while keeping the groceries on the player's side of nearby surfaces.
function place(t,camera){
  const base=atShelf?shelf:home
  const reach=phase(t,.36,1),lift=phase(t,0,.23),pull=phase(t,.12,.54)
  if(t<1){
    pose.copy(world(base[0],base[1]+.103*lift,mix(base[2],atShelf?-8.36:-8.72,pull)))
    restRotation.setFromAxisAngle(up,atShelf?-.19:0)
    rotation.copy(restRotation)
  }
  let scale=1
  if(reach>0){
    const halfHeight=Math.tan(camera.fov*Math.PI/360)
    const depth=Math.max(.72,.433/halfHeight,.345/(halfHeight*camera.aspect))
    scale=mix(1,.146/depth,reach)
    const bob=.006*Math.sin(clock*3.1)
    point.set(.012*Math.sin(clock*1.8),-.317-depth*halfHeight*.63+bob,-depth)
      .applyQuaternion(camera.quaternion).add(camera.position)
    rotation.copy(camera.quaternion).multiply(tilt)
    if(t===1)pose.copy(point)
    else{
      pose.lerp(point,reach)
      rotation.slerp(restRotation,1-reach)
    }
  }
  if(reach>0)pose.lerp(camera.position,1-scale)
  bag.matrix.compose(pose,rotation,size.setScalar(scale)).multiply(translate)
  bag.matrixWorldNeedsUpdate=true
  fromWorld(shadow,pose,.224,.132,-.49,t>0,atShelf?0:.19)
}
function doorArc(p){
  return Math.abs(p.x-X)<.735&&p.z< -8.37&&p.z> -10
}
export function pantryBlocks(p){
  return (opened||action===open||action===close||(action&&atShelf))&&doorArc(p)
}
export function pantryPrompt(p,camera,doorOnly=false){
  if(!bag||action||p.z> -6.13||p.z< -9.1||p.x> -1.4)return ''
  const view=camera.getWorldDirection(point)
  const aim=(x,y,z)=>world(x,y,z).sub(camera.position).normalize().dot(view)
  const distance=Math.hypot(p.x-home[0],p.z-home[2])
  if(!doorOnly&&!stored&&distance<3.15&&Math.abs(p.x-home[0])<1.82){
    const score=aim(home[0],1.25,home[2])
    // Give the tap priority only when looking directly at it.
    const tap=aim(-7.71,1.26,-9.51)
    if(score>(distance<1.65 ? .38 : .74)&&!(tap>.965&&tap>score))
      return carry?putBack:pickup
  }
  const near=Math.hypot(p.x-X,p.z-Z)
  if(near>2.85||Math.abs(p.x-X)>1.7||aim(X,1.33,Z)<(near<1.35 ? .35 : .69))return ''
  if(!opened&&doorArc(p))return 'Step back to open fridge'
  if(carry)return store
  return opened?close:open
}
export function groceryGuide(mark){
  if(stored)return
  if(carry || action===pickup || action===store){
    if(opened)mark(originShelf,.41,.28,.39,.235)
    else mark(fridgeFront,.478,.82,.135)
  }else mark(origin,.22,.26,.174,.247)
}
const fridgeFront=world(X,1.29,Z)
export function pantryFocus(label,mark){
  if(label===pickup || label===putBack) return mark(origin,.208,.245,.17,.226)
  if(label===store) return mark(world(...shelf),.22,.25,.2,.22)
  mark(world(X,1.29,Z),.515,.705,opened ? .53 : .09)
}
export function startPantry(label,sound){
  if(!label||action||label.startsWith('Step'))return
  if(label!==open&&label!==close){
    if(stored || (carry ? label!==store&&label!==putBack : label!==pickup))return
  }
  if(label===pickup)hide(shadow)
  action=label
  atShelf=label===store
  time=0
  delay=atShelf && !opened ? .92 : 0
  if(delay||label===open||label===close)sound(world(X,1.3,Z),'hinge')
  else sound(world(...(atShelf?shelf:home)),'paper')
}
export function updatePantry(dt,sound,camera){
  clock+=dt
  if(!action){
    if(carry)place(1,camera)
    return
  }
  const last=time
  time+=Math.min(dt,.06)
  if(action===open||action===close||delay){
    const opening=action!==close
    const f=phase(time,0,.92)
    if(last<.92)doors(opening?f:1-f)
    if(time<.92){
      if(carry)place(1,camera)
      return
    }
    opened=opening
    if(!delay){
      if(!opening)sound(world(X,1.3,Z),'seal')
      action=''
      return
    }
    if(last<delay)sound(world(...shelf),'paper')
  }
  const progress=Math.min(1,(time-delay)/(atShelf ? .93 : .68))
  const taking=action===pickup
  place(taking?progress:1-progress,camera)
  if(progress===1){
    carry=taking
    if(action===store){
      stored=true
      complete("groceries")
    }
    action=''
  }
}

export function handsBusy(){ return carry || !!action }

export function resetPantry(){
  stored=opened=carry=atShelf=false
  action=''
  time=delay=clock=0
  bag.visible=true
  place(0)
  doors(0)
}

export function storeGroceriesNow(){
  if(stored)return
  action=''
  carry=false
  stored=atShelf=true
  place(0)
  doors(opened?1:0)
}
