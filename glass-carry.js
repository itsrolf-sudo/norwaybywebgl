import {diners} from './dinner.js'
import {occupied,reserved} from './props.js'
import { playerSeats as ids, playerSeat, placeIndex } from './seating.js'
import * as T from 'three'
import { camera, scene, U, V } from './main.js'
import { world, local, C, S, surface as glassMaterial, obstacles } from './geo.js'
import { tableSound } from './sound.js'
import { finishSip } from './wine-vision.js'

// Cabin-local tops, usable widths and depths. Last column describes fixed
// objects as circles or rectangles (half extents), before glass clearance.
const dining = [
  [-6.948,-5.078,.14,.254],[-6.938,-5.501,.042],[-6.938,-4.639,.042],
  ...[-6.33,-6.12,-5.95,-4.23,-4.02].map(z=>[-6.948,z,.048])
]
for (const s of [-1,1]) for (let row=-1;row<=1;row++) {
  const z=-5.128+row*.941
  const seat=placeIndex(s,row)
  if(seat<0)continue
  dining.push([-6.948+s*.299,z,.153,0,seat])
  dining.push([-6.948+s*.299,z+s*.274,.104,.052])
  for (const u of [-.198,.19,.231]) dining.push([-6.948+s*.35,z-s*u,.084,.019])
}
const tops = [
  [-6.943,-5.178,.786,1.073,2.946,dining],
  [.288,-3.48,.444,1.348,.862,[[.68,-3.615,.13],[.723,-3.258,.052]]],
  [.138,-7.855,3.581,.802,.542,[]],
  [1.003,-15.058,.502,.674,0,[[.929,-15.106,.053]]],
  [-2.719,-11.53,.574,.489,.686,[[-2.66,-11.698,.05]]],
  [-2.719,-14.39,.574,.489,.686,[[-2.762,-14.432,.102]]],
  [4.548,-15.066,.7825,.714,1.801,[[4.73,-14.761,.09,.2],[4.554,-14.501,.108]]],
  [-1.425,-15.658,.76,2.35,.75,[[-1.52,-15.84,.48,.16],[-1.489,-15.526,.48,.205]]]
]
const smooth=(t,a=0,b=1)=>T.MathUtils.smoothstep(t,a,b)
const pose=new T.Matrix4(), transform=new T.Matrix4(), shadowPose=new T.Matrix4()
const q=new T.Quaternion(), rot=new T.Euler(), scale=V(), pos=V(), point=V(), dir=V()
const last=V(), forward=V(), destination=V()
let glassMesh, shadows, glasses, levels, capacity, shape
let id=-1, state='', time=0, phase=0, sway=0, speed=0, from=0
export const carryingGlass=()=>id>=0
export const canSip=()=>id>=0 && !state && levels[id]>0 && (playerSeat(id)||diners[id]?.departed)

export function setupGlassware(items, amounts, ml, reshape) {
  glasses=items; levels=amounts; capacity=ml; shape=reshape
  // Millimetres. Spend rings on the tight changes of curvature, leaving
  // the straight stem and foot slopes as single spans. Third value is
  // optical thickness, interpolated independently of the surface normal.
  const profile=[
    [0,0,1],[36,0,1],[37.4,.55,1],[38,1.8,1],[37.5,3,1],[36,3.6,1],
    [13,6.4,1],[8,7.8,1],[5.4,10,1],[4.1,13,1],[3.8,18,1],
    [3.8,82,1],[4.3,86,1],[6,89,1],[9,91,.88],[18,94,.46],
    [26,97.5,.15],[32,101,0],[38.1,106,0],[42.8,113,0],
    [45.5,121,0],[46.8,130,0],[47.1,142,0],[46.6,154,0],
    [45.5,166,0],[43.7,180,0],[38.1,215,0],[38,219.25,.32],
    [37.78,219.78,.85],[37.25,220,1],[36.72,219.78,.95],
    [36.5,219.25,.6],[36.55,218,0]
  ]
  const segments=48
  const geo=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x*.001,y*.001)),segments)
  const surface=new T.BufferAttribute(new Float32Array(geo.attributes.position.count*4),4)
  // Unit tangent bisectors avoid weighting normals towards the longer
  // neighbouring span. Both sides of the azimuth seam use the same angle.
  const slopes=profile.slice(1).map(([x,y],k)=>new T.Vector2(y-profile[k][1],profile[k][0]-x).normalize())
  profile.forEach(([, ,thickness],k)=>{
    const normal=(slopes[k-1]||slopes[0]).clone().add(slopes[k]||slopes[k-1]).normalize()
    for(let j=0;j<=segments;j++){
      const i=j*profile.length+k,t=(j%segments)*2*Math.PI/segments
      geo.attributes.normal.setXYZ(i,normal.x*Math.sin(t),normal.y,normal.x*Math.cos(t))
      surface.setXYZW(i,1,1,1,8+thickness)
    }
  })
  geo.setAttribute('surface',surface)
  const crystal=glassMaterial({WINDOW:1,STEMWARE:1},{transparent:true,depthWrite:false,forceSinglePass:true})
  glassMesh=new T.InstancedMesh(geo,crystal,items.length)
  const disk=new T.PlaneGeometry(.145,.145).rotateX(-Math.PI/2)
  shadows=new T.InstancedMesh(disk,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:'varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st; void main(){float r=length(st-.5);gl_FragColor=vec4(.025,.012,.009,.32*(1.-smoothstep(.13,.49,r)));}'
  }),items.length)
  glassMesh.frustumCulled=shadows.frustumCulled=false
  glassMesh.renderOrder=2
  scene.add(glassMesh,shadows)
  for(let i=0;i<items.length;i++) {
    glasses[i].homeX=glasses[i].x; glasses[i].homeZ=glasses[i].z
    glasses[i].base.y=.792
    glasses[i].rim.y=1.012
    rest(i)
  }
}
export function moveGuestGlass(i,transform){
  pose.identity().setPosition(glasses[i].base).premultiply(transform)
  glassMesh.setMatrixAt(i,pose)
  glassMesh.instanceMatrix.needsUpdate=true
}
function rest(i){
  const p=glasses[i].base
  glassMesh.setMatrixAt(i,pose.identity().setPosition(p))
  shadows.setMatrixAt(i,shadowPose.makeTranslation(p.x,p.y+.001,p.z))
  shadows.instanceMatrix.needsUpdate=glassMesh.instanceMatrix.needsUpdate=true
  shape(i,0)
}
export function reachable(p,x,z,y,shelf=false) {
  if(!shelf && (camera.position.y<y+.24 || camera.position.y-y>2.15))return false
  for(const o of obstacles){
    if(Math.abs(o.x-x)<o.w && Math.abs(o.z-z)<o.d)continue
    if(o.hi<y+.28 || o.low>camera.position.y || o.hi-o.low<1.3 || (o.w<.4 && o.d<.4))continue
    const dx=x-p.x||1e-8,dz=z-p.z||1e-8
    const u=(o.x-p.x)/dx,v=(o.z-p.z)/dz,w=o.w/Math.abs(dx),d=o.d/Math.abs(dz)
    if(Math.max(0,u-w,v-d)<Math.min(1,u+w,v+d))return false
  }
  return true
}
export function glassTarget(p,best){
  if(!glasses||id>=0)return -1
  camera.getWorldDirection(dir)
  let selected=-1
  for(let i=0;i<glasses.length;i++){
    if(reserved(i))continue
    const g=glasses[i]
    point.copy(g.base).sub(camera.position)
    if(point.lengthSq()>5.3)continue
    point.y+=.169
    const score=point.normalize().dot(dir)
    if(score>best && reachable(p,g.x,g.z,g.base.y)){
      selected=i; best=score
    }
  }
  return selected
}

export const placementPoint=()=>destination
const yarnTops=[...tops,[-6.85,-9.47,.9655,4.2,.75,[
  [-8.54,-9.312,.21,.19],[-7.711,-9.51,.37,.29],[-6.9,-9.44,.21,.24],
  [-6.32,-9.76,.26,.08],[-5.635,-9.466,.465,.315]
]]]
export const yarnRest=V(0,-10,0)
export function yarnSite(p,out){
  camera.getWorldDirection(dir)
  return site(p,.083,out)
}
export function propSite(p,w,d,out){
  camera.getWorldDirection(dir)
  return site(p,w,out,d,true)
}
export const bottleBases=[]
export function restoreGuestGlasses(){
  for(let i=0;i<2;i++){
    const g=glasses[i]
    if(!reserved(i) || (id!==i && g.x===g.homeX && g.z===g.homeZ))continue
    if(id===i){id=-1;state=''}
    g.x=g.homeX;g.z=g.homeZ
    g.base.copy(world(g.x,.792,g.z));g.rim.copy(g.base);g.rim.y+=.22
    rest(i)
  }
}
function site(p,r=.052,out=destination,rz=r,prop=false){
  if(dir.y>-.13)return false
  for(const [cx,cz,y,width,depth,props] of yarnTops){
    const t=(y-camera.position.y)/dir.y
    if(t<=0||t>2.22)continue
    const hitX=p.x+t*(dir.x*C+dir.z*S),hitZ=p.z+t*(dir.z*C-dir.x*S)
    if(Math.abs(hitX-cx)>width/2+.025 || Math.abs(hitZ-cz)>(depth||width)/2+.025)continue
    // Search outward only on the targeted top, using each object's footprint.
    for(let k=0;k<37;k++){
    const offset=.032*Math.sqrt(k)
    const snap=k===0 && props===dining && r===.155 && Math.hypot(hitX+7.247,hitZ+5.128)<.15
    const x=snap?-7.247:hitX+offset*Math.cos(k*2.4),z=snap?-5.128:hitZ+offset*Math.sin(k*2.4)
    const dx=Math.abs(x-cx),dz=Math.abs(z-cz)
    if(depth ? dx+r>width*.5||dz+rz>depth*.5 : Math.hypot(dx+r,dz+rz)>width*.5)continue
    if(props.some(([a,b,w,d,seat])=>seat===2 && U.mealState.value===2 ? false : d ? Math.abs(x-a)<w+r&&Math.abs(z-b)<d+rz : Math.hypot(Math.max(0,Math.abs(x-a)-r),Math.max(0,Math.abs(z-b)-rz))<w))continue
    if(glasses.some((g,i)=>i!==id&&((Math.abs(g.base.y-y)<.23&&Math.abs(x-g.x)<r+.052&&Math.abs(z-g.z)<rz+.052)||(i<2&&props===dining&&Math.abs(x-g.homeX)<r+.052&&Math.abs(z-g.homeZ)<rz+.052))))continue
    if((prop||out===destination) && Math.abs(y-yarnRest.y)<.16 && Math.hypot(x-yarnRest.x,z-yarnRest.z)<Math.max(r,rz)+.078)continue
    if(occupied(x,y,z,r,rz)||bottleBases.some(b=>b&&Math.abs(y-b.y)<.1&&Math.abs(x-b.x)<r+.049&&Math.abs(z-b.z)<rz+.049))continue
    if(!reachable(p,x,z,y))continue
    let h=y
    if(props===dining){
      const matX=Math.abs(x+6.948)-.299
      const matZ=z+5.128-.941*Math.round((z+5.128)/.941)
      if(Math.abs(matX)<.196 && Math.abs(matZ)<.2965)h+=.006
    }
    if(out===destination)destination.copy(world(x,h,z))
    else out.set(x,h,z)
    return true
    }
    return false
  }
  return false
}

export function pickGlass(i){
  if(id>=0||reserved(i))return
  id=i; state='lift'; time=speed=sway=0
  last.copy(camera.position)
  camera.getWorldDirection(forward)
  shadows.setMatrixAt(id,shadowPose.makeScale(0,0,0))
  shadows.instanceMatrix.needsUpdate=true
}
export function sipGlass(){
  if(!canSip())return
  state='sip';time=0;from=levels[id]
}
export function putGlass(){
  if(id>=0&&!state){state='lower';time=0}
}
export function updateGlass(dt,p){
  const g=glasses[id], prev=time
  time+=dt
  camera.getWorldDirection(dir)
  const turn=forward.z*dir.x-forward.x*dir.z
  sway=T.MathUtils.damp(sway,T.MathUtils.clamp(turn/Math.max(dt,.001),-2,2),6,dt)
  speed=T.MathUtils.damp(speed,Math.min(1,camera.position.distanceTo(last)/Math.max(.001,dt*2)),7,dt)
  forward.copy(dir);last.copy(camera.position)
  phase+=dt*(1.7+6.8*speed)
  const sip=state==='sip'
  const raise=sip?smooth(time,0,.49)*(1-smooth(time,.98,1.52)):0
  const tilt=sip?smooth(time,.32,.75)*(1-smooth(time,.9,1.26)):0
  if(sip){
    if(prev<.59&&time>=.59)tableSound(camera.position,'sip')
    levels[id]=from*(1-smooth(time,.49,.93))
    if(prev<.93&&time>=.93)finishSip(from/capacity,performance.now()*.001)
    if(time>=1.52)state=''
  }
  const lift=state==='lift'?smooth(time,0,.52):state==='lower'?1-smooth(time,0,.51):1
  const half=.19*Math.tan(camera.fov*Math.PI/360)
  const size=half*Math.min(3.52,camera.aspect*6.35)
  const wobble=(.008+.024*speed)*Math.sin(phase)
  q.setFromEuler(rot.set(.09+tilt*(.85+.31*(1-from/capacity)),0,-sway*.019+wobble))
  // Rotate about the near lip, then bring that lip towards the camera.
  pos.set(0,-.22,.037).applyQuaternion(q).multiplyScalar(size)
  pos.add(point.set((.63*Math.min(camera.aspect,1.75)-.018*sway+wobble)*half,
    half*(-.355+.017*Math.sin(phase*2)*speed),-.19).lerp(dir.set(0,-.28*half,-.114),raise))
  pos.applyQuaternion(camera.quaternion).add(camera.position)
  q.premultiply(camera.quaternion)
  const base=state==='lower'?destination:g.base
  pos.lerp(base,1-lift)
  pos.y+=.17*Math.sin(lift*Math.PI)
  q.slerp(identity,1-lift)
  pose.compose(pos,q,scale.setScalar(1+(size-1)*lift))
  glassMesh.setMatrixAt(id,pose)
  glassMesh.instanceMatrix.needsUpdate=true
  if(levels[id]||sip){
    transform.makeTranslation(-g.base.x,-g.base.y,-g.base.z).premultiply(pose)
    shape(id,.16+speed*.42+Math.abs(sway)*.16,transform)
  }
  if(state==='lower'&&lift===0){
    g.base.copy(destination);g.rim.copy(destination);g.rim.y+=.22
    const c=local(destination.x,0,destination.z)
    g.x=c.x;g.z=c.z
    rest(id);tableSound(g.base,'glass')
    id=-1;state=''
    return
  }
  if(state==='lift'&&lift===1)state=''
  if(!state){
    dir.copy(forward)
    if(site(p))return 'put'
    if(canSip())return 'sip'
  }
}
const identity=new T.Quaternion()

export function resetGlasses(){
  id=-1
  state=''
  time=phase=sway=speed=from=0
  glasses.forEach((g,i)=>{
    g.x=g.homeX
    g.z=g.homeZ
    g.base.copy(world(g.x,.792,g.z))
    g.rim.copy(g.base)
    g.rim.y=1.012
    rest(i)
  })
}
