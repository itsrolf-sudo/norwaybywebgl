import * as T from 'three'
import {world} from './geo.js'

const key='norway.ica.shelf', X=-4.245, Z=-9.09
const home=[-8.54,.9656,-9.312], shelf=[X,.96,-9.55]
const ease=t=>t*t*(3-2*t)
const phase=(t,a,b)=>ease(Math.max(0,Math.min(1,(t-a)/(b-a))))
const mix=(a,b,t)=>a+(b-a)*t
const hinges=[world(X-.459,0,Z),world(X+.459,0,Z)]
const origin=world(...home), point=new T.Vector3(), turn=new T.Matrix4()
let left,right,bag,shadow,stored=false,opened=false,action='',time=0,delay=0,carry=false
const transfer=5.6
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
    part.matrixAutoUpdate=false
    mesh.parent.add(part)
    return part
  })
  ;[left,right,bag]=parts
  const pixels=new Uint8Array(64*64*4)
  for(let i=0;i<4096;i++){
    const edge=Math.max(Math.abs(i%64-31.5),Math.abs((i>>6)-31.5))
    pixels[4*i+3]=Math.round(118*(1-phase(edge,19,31)))
  }
  const map=new T.DataTexture(pixels,64,64)
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  shadow=new T.Mesh(new T.PlaneGeometry(.54,.31),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  mesh.parent.add(shadow)
  try{stored=localStorage.getItem(key)==='1'}catch{}
  doors(0)
  place(stored?transfer:0)
}
function pivot(mesh,base,dest,yaw,roll=0){
  mesh.matrix.makeTranslation(dest.x,dest.y,dest.z)
    .multiply(turn.makeRotationY(yaw)).multiply(turn.makeRotationZ(roll))
    .multiply(turn.makeTranslation(-base.x,-base.y,-base.z))
  mesh.matrixWorldNeedsUpdate=true
}
function doors(t){
  pivot(left,hinges[0],hinges[0],-1.56*t)
  pivot(right,hinges[1],hinges[1],1.56*t)
}
function place(t){
  // Lift clear of the slab before drawing forward. Pass outside both door arcs.
  const lift=phase(t,0,.52),out=phase(t,.27,1.36),across=phase(t,1.16,4.36),
    inside=phase(t,4.2,5.28),down=phase(t,5.12,transfer)
  const x=mix(home[0],X,across),z=mix(mix(home[2],-8.22,out),shelf[2],inside)
  const sway=Math.sin(across*Math.PI*2)
  const y=mix(mix(home[1],1.135,lift),shelf[1],down)+.013*sway
  pivot(bag,origin,world(x,y,z),-.19*across+.032*sway,.029*sway)
  shadow.visible=t<.52||t>5.12
  shadow.material.opacity=1-lift+down
  shadow.position.copy(world(...(t<1?home:shelf)))
  shadow.position.y+=.002
  shadow.rotation.set(-Math.PI/2,(t<1?.19:0)-.39,0,'YXZ')
}
function pathBlocked(p){
  return p.x> -9.02&&p.x< -3.76&&p.z< -7.77&&p.z> -10
}
export function pantryBlocks(p){
  if(carry&&pathBlocked(p))return true
  return (opened||action)&&Math.abs(p.x-X)<.735&&p.z< -8.37&&p.z> -10
}
export function pantryPrompt(p,camera){
  if(!bag||action||p.z> -6.4||p.z< -9.1||p.x> -1.72)return ''
  const view=camera.getWorldDirection(point)
  const aim=(x,y,z)=>world(x,y,z).sub(camera.position).normalize().dot(view)
  const near=Math.hypot(p.x-X,p.z-Z)<2.52
  const counterRange=Math.hypot(p.x-home[0],p.z-home[2])
  const atBag=!stored&&counterRange<2.6&&aim(-8.54,1.18,-9.31)>Math.cos(Math.atan2(.39,counterRange))
  if(opened&&near){
    const handle=Math.max(aim(X-.51,1.38,-8.67),aim(X+.51,1.38,-8.67))
    if(handle>.91&&handle>aim(X,1.19,-9.55))return 'Close fridge'
  }
  if(!atBag&&(!near||aim(X,1.33,Z)<.79))return ''
  if(opened&&(!stored||aim(X,1.19,-9.55)<.981)&&!atBag)return 'Close fridge'
  if(!atBag&&!stored)return Math.abs(p.x-X)<.735&&p.z< -8.37?'Step back':'Open fridge'
  if(pathBlocked(p))return 'Step back to move groceries'
  return stored?'Return ICA bag to counter':'Store ICA bag in fridge'
}
export function startPantry(label,sound){
  if(!label||action||label.startsWith('Step'))return
  action=label
  carry=label.includes('ICA')
  time=0
  delay=opened?0:.95
  if(delay||!carry)sound(world(X,1.3,Z),'hinge')
  else sound(world(...(stored?shelf:home)),'paper')
}
export function updatePantry(dt,sound){
  if(!action)return
  const last=time
  time+=Math.min(dt,.06)
  if(!carry||delay){
    const opening=action!=='Close fridge'
    const f=phase(time,0,.92)
    if(last<.92)doors(opening?f:1-f)
    if(time<.92)return
    opened=opening
    if(!carry){
      if(!opening)sound(world(X,1.3,Z),'seal')
      action=''
      return
    }
  }
  if(time<delay)return
  if(last<delay)sound(world(...(stored?shelf:home)),'paper')
  const t=Math.min(transfer,time-delay)
  place(stored?transfer-t:t)
  if(last-delay<5.18&&t>=5.18)sound(world(...(stored?home:shelf)),'paper')
  if(t>=transfer){
    stored=!stored
    try{localStorage.setItem(key,stored?'1':'0')}catch{}
    carry=false
    action=''
  }
}
