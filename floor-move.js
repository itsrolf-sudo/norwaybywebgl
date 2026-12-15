import * as T from 'three'
import {scene,camera,U} from './main.js'
import {cabinFrame,world,obstacles,surface} from './geo.js'
import {floorItems as items,changed} from './floor-data.js'
import {hide,project} from './contacts.js'
import {navigation} from './companion.js'
import {movingFamily} from './family.js'
import {blockedByDoor} from './bath-view.js'
import {saunaBlocks} from './sauna.js'
import {yarnTarget} from './yarn.js'

const {abs,sin,cos,min,max,hypot,PI}=Math
const V=()=>new T.Vector3(),inv=cabinFrame.clone().invert()
const eye=V(),dir=V(),aim=V(),hand=V(),start=V()
const ray=new T.Ray(),box=new T.Box3(),hit=V(),normal=V()
const ghost=new T.Mesh(new T.BoxGeometry(),new T.MeshBasicMaterial({
  transparent:true,depthWrite:false,opacity:.23
}))
const outline=new T.LineSegments(new T.EdgesGeometry(ghost.geometry),new T.LineBasicMaterial({transparent:true,opacity:.76}))
ghost.add(outline)
let target,held,valid,angle,elapsed,startYaw,startScale,rot,mat,shared
const awake=new Set()
export const carryingFloor=()=>!!held
export function rotateFloor(){if(held&&!held.lower){angle+=PI/12;valid=false}}
function extent(o,t=o.yaw){
  const c=abs(cos(t)),s=abs(sin(t))
  return [(c*o.w+s*o.d)/2,(s*o.w+c*o.d)/2]
}
function collider(o){
  const [w,d]=extent(o)
  Object.assign(o.block,{x:o.x,z:o.z,w,d,low:o.y,hi:o.y+o.h,portable:true})
}
// Keep untouched parcels in one batch. Detach index ranges on demand only.
function detach(o){
  if(!o.geometry||o.detached)return
  if(!o.node){
    const g=new T.BufferGeometry()
    g.attributes={...o.geometry.attributes}
    g.setIndex(new T.BufferAttribute(o.indices,1))
    g.boundingSphere=new T.Sphere(world(o.home.x,o.home.y+o.h/2,o.home.z),hypot(o.w,o.d,o.h)*.65)
    o.node=new T.Mesh(g,mat)
    o.node.matrixAutoUpdate=false
    scene.add(o.node)
  }
  shared.array.fill(o.indices[0],o.offset,o.offset+o.indices.length)
  shared.addUpdateRange(o.offset,o.indices.length);shared.needsUpdate=true
  o.detached=o.node.visible=true
}
function display(o,scale=1){
  if(!o.node||o.geometry&&!o.detached)return
  const m=o.node.matrix
  m.makeRotationY(o.yaw-.39).scale(normal.setScalar(scale)).setPosition(world(o.x,o.y,o.z))
  if(o.geometry)m.multiply(o.reverse)
  o.node.matrixWorldNeedsUpdate=true
}
function shadow(o,ground){
  const strength=o.label==='cat bed'?.54:-.53
  project(o,o,o.w*.49*o.scale,o.d*.49*o.scale,strength,ground!==o.y,o.yaw,ground)
}
export function setupFloor(){
  if(shared)return
  mat=surface({LODGE:1,MOVED_PROP:1,PORTABLE:1},{side:T.FrontSide})
  const g=new T.BufferGeometry()
  g.attributes={...items[0].geometry.attributes}
  shared=new T.BufferAttribute(new Uint32Array(items.reduce((s,o)=>s+(o.indices?.length||0),0)),1)
  g.setIndex(shared)
  g.boundingSphere=new T.Sphere(world(-.5,.5,-9.6),2.6)
  scene.add(new T.Mesh(g,mat),ghost)
  let offset=0
  for(const o of items){
    const {x,y,z,yaw}=o
    o.home={x,y,z,yaw}
    o.gift=o.label==='present'
    o.parent=o.support==null?null:items[1+o.support]
    o.initial=o.parent
    o.block={}
    obstacles.push(o.block)
    o.mass=(o.gift?.24+o.w*o.d*o.h*14:o.label==='suitcase'?7:3)
    if(o.geometry){
      o.offset=offset
      offset+=o.indices.length
      o.reverse=new T.Matrix4().makeRotationY(yaw-.39).setPosition(world(x,y,z)).invert()
    }else{
      scene.add(o.node)
      o.node.matrixAutoUpdate=false
      for(const level of o.node.levels)level.object.material=mat
    }
  }
  resetFloor()
  protectRoutes()
}
export function resetFloor(){
  if(!shared)return
  held=target=null;ghost.visible=false;awake.clear()
  for(const o of items){
    Object.assign(o,o.home,{parent:o.initial,lower:false,pull:false,spin:0,scale:1})
    if(o.geometry){
      shared.array.set(o.indices,o.offset)
      if(o.node)o.node.visible=false
      o.detached=false
    }
    display(o);collider(o);shadow(o,o.y)
  }
  shared.clearUpdateRanges();shared.needsUpdate=true
  changed()
}
function floorY(x,z,upper){
  if(upper)return abs(x-.25)<2.376&&abs(z+8.386)<1.027?3.1495:3.128
  if(x>5)return .002
  if(abs(x-.38)<2.46&&abs(z+3.69)<1.86)return .03
  if(abs(x+1.32)<1.82&&abs(z+12.96)<1.98)return .023
  if(abs(x+6.945)<1.59&&abs(z+5.134)<1.98)return .021
  return -.0015
}
function inside(x,z,upper){
  if(upper)return x> -4.29&&x<4.29&&z> -9.92&&z< -6.63
  if(z< -10.15)return z> -16.44&&x> -3.19&&x<4.94||x>5.1&&x<9.16&&z< -10.33&&z> -15.03
  return z<-.15&&x> -9.05&&x<4.87&&(x> -4.88||z< -1.12)||x>5.31&&x<7.57&&z< -7.51&&z> -10
}
function overlap(x,z,w,d,b,pad=.022){
  const dx=x-b.x,dz=z-b.z
  if(!b.clearance)return abs(dx)<w+b.w+pad&&abs(dz)<d+b.d+pad
  const c=abs(b.c),s=abs(b.s)
  return abs(dx)<w+c*b.w+s*b.d+pad&&abs(dz)<d+s*b.w+c*b.d+pad&&
    abs(dx*b.c-dz*b.s)<b.w+w*c+d*s+pad&&abs(dx*b.s+dz*b.c)<b.d+w*s+d*c+pad
}
function clear(x,z,y,w,d,o){
  for(const b of obstacles)if(b!==o.block&&b.low<y+o.h+.025&&b.hi>y+.018&&overlap(x,z,w,d,b))return false
  return true
}
const routes=[]
function protectRoutes(){
  const nav=navigation(1.55)
  const entry={x:0,y:0,z:-.48}
  for(const x of [-7.55,-6.34]){
    const chair={x,y:0,z:-3.36}
    routes.push(...nav.path(entry,chair),...nav.path(chair,{x:1.6,z:x<-7?-2.88:-4.08,y:0},n=>n.y>0))
  }
  routes.push(...nav.path(entry,{x:-.96,y:3.13,z:-8.64}))
}
// Apply the same constraints to the ghost and to every free-flight step.
// Reserve a continuous corridor through the stair landings and dining area.
function fits(o,x,z,y,w,d,upper,p,cat){

  for(const dx of [-w,w])for(const dz of [-d,d]){
    const c={x:x+dx,z:z+dz}
    if(!inside(c.x,c.z,upper)||abs(floorY(c.x,c.z,upper)-y)>.009||blockedByDoor(c)||saunaBlocks(c))return false
  }
  const near=(a,r)=>abs(x-a.x)<w+r&&abs(z-a.z)<d+r
  if(near(p,.26)||cat&&abs(cat.y-y)<.65&&near(cat,.39))return false
  if(!upper){
    if(x+w> -4.82&&x-w< -3.2&&z+d> -6.78&&z-d< -1.53)return false
    if(abs(x+4.245)<w+.74&&z-d< -8.37||abs(x+8.1)<w+.36&&abs(z+1.76)<d+.34||
       abs(x-3.95)<w+.7&&abs(z+10.06)<d+.45||abs(x-5)<w+.58&&abs(z+10.9)<d+.55||
       abs(x-5.7)<w+.57&&abs(z+10.21)<d+.5||abs(x-.59)<w+.25&&abs(z+10.62)<d+.53)return false
    const robot=U.robotPose.value
    if(abs(x-robot.x)<w+.24&&abs(z-robot.y)<d+.24)return false
  }else{
    if(x-w< -3.3&&z+d> -7.23)return false
    // The reading lamp has a circular plinth outside the furniture grid.
    if(hypot(max(0,abs(x-2.973)-w),max(0,abs(z+8.519)-d))<.29)return false
  }
  const ball=yarnTarget()
  if(ball&&abs(y-ball.y)<.3&&near(ball,.09))return false
  if(!clear(x,z,y,w,d,o))return false
  for(const c of routes)if(abs(c.y-y)<.6&&near(c,.285))return false
  for(const g of movingFamily()||[])if(g.active){
    if(abs(g.p.y-y)<1.1&&near(g.p,.45))return false
    for(const c of g.route)if(abs(c.y-y)<.7&&near(c,.29))return false
  }
  return true
}
function candidate(o,p,feet,cat){
  const upper=feet>3
  if(dir.y>-.15||feet>.05&&!upper||feet<-.05)return false
  const t=((upper?3.13:0)-eye.y)/dir.y
  const reach=min(2.48,t)
  aim.copy(eye).addScaledVector(dir,reach)
  const {x,z}=aim,[w,d]=extent(o,angle)
  const y=aim.y=floorY(x,z,upper)
  ghost.visible=true
  ghost.position.copy(world(x,y+.012,z))
  ghost.rotation.y=angle-.39
  ghost.scale.set(o.w,.024,o.d)
  if(t>2.95||!inside(p.x,p.z,upper))return false
  return fits(o,x,z,y,w,d,upper,p,cat)&&!occluded(t)
}
function occluded(distance){
  for(const b of obstacles){
    if(b.portable||b.hi-b.low<.5)continue
    box.min.set(b.x-b.w,b.low,b.z-b.d);box.max.set(b.x+b.w,b.hi,b.z+b.d)
    if(ray.intersectBox(box,hit)&&hit.distanceTo(eye)<distance-.03)return true
  }
  return false
}
function release(o,base,thrown){
  detach(o)
  o.parent=null;o.base=base;o.v=0;o.bounces=0
  o.speed=thrown?.27/Math.sqrt(o.mass):0
  o.spin=thrown?Math.sign(dir.x||1)*.24/Math.sqrt(o.mass):0
  o.dx=dir.x;o.dz=dir.z
  awake.add(o)
}
function integrate(o,dt,p,cat){
  // Bound displacement on slow frames. Integrate only moving packages.
  for(let left=min(dt,.1);left>0;){
    const t=min(left,1/90)
    left-=t
    if(o.speed||o.spin){
      const x=o.x+o.dx*o.speed*t,z=o.z+o.dz*o.speed*t,yaw=o.yaw+o.spin*t
      const [w,d]=extent(o,yaw),upper=o.base>3
      if(floorY(x,z,upper)===o.base&&fits(o,x,z,o.base,w,d,upper,p,cat)){
        o.x=x;o.z=z;o.yaw=yaw
      }else{
        o.speed*=-.12;o.spin*=-.18
        if(abs(o.speed)<.01)o.speed=o.spin=0
      }
    }
    o.v-=9.81*t
    o.y+=o.v*t
    if(o.y>o.base)continue
    o.y=o.base
    const grip=(o.base>0.01&&o.base<3||o.base>3.14)?.72:.46
    const impulse=grip*(abs(o.v)+9.81*t)
    o.speed=Math.sign(o.speed)*max(0,abs(o.speed)-impulse)
    o.spin=Math.sign(o.spin)*max(0,abs(o.spin)-impulse)
    o.v=-o.v*(o.gift?.145:.035)
    if(++o.bounces>2||o.v<.12)o.v=0
    if(!o.v&&!o.speed&&!o.spin){awake.delete(o);changed();break}
  }
  display(o);collider(o);shadow(o,o.base)
}
export function useFloor(){
  if(held){
    if(!valid||elapsed<.38||held.lower)return
    held.lower=true;held.dest=aim.clone()
    start.set(held.x,held.y,held.z)
    startYaw=held.yaw;startScale=held.scale
    const [w,d]=extent(held,angle)
    Object.assign(held.block,{x:aim.x,z:aim.z,low:aim.y,hi:aim.y+held.h,w,d})
    changed()
    elapsed=0;valid=false;ghost.visible=false
  }else if(target){
    const o=held=target
    target=null;elapsed=0;valid=false
    start.set(o.x,o.y,o.z);angle=rot=startYaw=o.yaw
    o.block.hi=-10;hide(o);detach(o)
    o.extract=o.pull=items.some(child=>child.parent===o)
    o.parent=null;changed()
  }
}
export function floorFocus(mark){
  if(target)mark(world(target.x,target.y+target.h/2,target.z),target.w*.56,target.h*.56,target.d*.56)
}
export function updateFloor(dt,p,feet,cat,free){
  ghost.visible=false;target=null
  if(!shared)return ''
  for(const o of awake)integrate(o,dt,p,cat)
  if(!held&&!free)return ''
  eye.copy(camera.position).applyMatrix4(inv)
  camera.getWorldDirection(dir).transformDirection(inv)
  ray.set(eye,dir)
  if(!held){
    let best=2.72
    for(const o of items){
      if(awake.has(o)||abs(o.x-p.x)>3.3||abs(o.z-p.z)>3.3)continue
      const b=o.block
      box.min.set(o.x-b.w,o.y,o.z-b.d);box.max.set(o.x+b.w,o.y+o.h,o.z+b.d)
      if(ray.intersectBox(box,hit)){
        const dist=hit.distanceTo(eye)
        if(dist<best&&!occluded(dist)){best=dist;target=o}
      }
    }
    return target?'Pick up '+target.label:''
  }
  const o=held,lower=o.lower
  const duration=lower?.32:.38+o.mass*.012
  elapsed+=dt
  const t=T.MathUtils.smoothstep(elapsed,0,duration)
  rot+= (angle-rot)*(1-Math.exp(-dt*14))
  const size=min(1,.35/max(o.h,o.w,o.d),camera.aspect*.39/hypot(o.w,o.d))
  if(lower){
    hand.copy(o.dest);hand.y+=o.gift?.27:.018
    o.scale=startScale+(1-startScale)*t
    o.yaw=startYaw+(angle-startYaw)*t
  }else{
    hand.set(.095,-.095-o.h*size*.5,-.66).applyQuaternion(camera.quaternion).add(camera.position).applyMatrix4(inv)
    o.scale=1+(size-1)*t;o.yaw=startYaw+(rot-startYaw)*t
  }
  o.x=start.x+(hand.x-start.x)*t;o.z=start.z+(hand.z-start.z)*t
  // Pull a supporting parcel horizontally clear before lifting it.
  if(o.pull&&t>=.55){
    for(const child of items)if(child.parent===o)release(child,start.y,false)
    o.pull=false
  }
  const lift=o.extract&&!lower?T.MathUtils.smoothstep(t,.5,1):t
  o.y=start.y+(hand.y-start.y)*lift+.09*sin(lift*PI)
  display(o,o.scale)
  const base=floorY(o.x,o.z,feet>3)
  if(o.y>=base&&o.y-base<1.7&&inside(o.x,o.z,feet>3))shadow(o,base)
  else hide(o)
  if(lower){
    if(t===1){
      o.lower=false;held=null
      release(o,o.dest.y,o.gift);collider(o);changed()
    }
    return 'Setting down '+o.label
  }
  valid=t===1&&candidate(o,p,feet,cat)
  ghost.material.color.setHex(valid?0x88e6aa:0xff8252)
  outline.material.color.copy(ghost.material.color)
  return valid?(o.gift?'Drop present':'Place '+o.label):'Aim at clear floor'
}
if(DEBUG)window.floorTest={items,ghost,awake,get held(){return held},get valid(){return valid},get target(){return target},routes}
