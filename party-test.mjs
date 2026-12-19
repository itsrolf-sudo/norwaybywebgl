// Headless integration of the shipped skins, clips, navigation and event.
// Substitute texture upload, audio playback and the post-patio starting poses.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFLoader as Loader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
const read = (file) =>
  fs
    .readFileSync(file + '.js', 'utf8')
    .replace(/^import .*$/gm, '')
    .replace(/^export /gm, '')
const obstacles = JSON.parse(fs.readFileSync('party-floor.json'))
const nav = read('companion').split('export async function companion')[0].split('async function companion')[0]
const events = []
let ready
class GLTFLoader extends Loader {
  async loadAsync(name) {
    const b = fs.readFileSync(name),
      len = b.readUInt32LE(12)
    const j = JSON.parse(b.subarray(20, 20 + len))
    if (name === 'party.glb') assert(j.images.every((i) => i.mimeType === 'image/ktx2'))
    delete j.textures
    delete j.images
    j.materials = [{}]
    b.fill(32, 20, 20 + len)
    b.write(JSON.stringify(j), 20)
    const gltf = await this.parseAsync(b.buffer.slice(b.byteOffset, b.byteOffset + b.length), '')
    if (name === 'party.glb') setImmediate(ready)
    return gltf
  }
}
const simulate = new (Object.getPrototypeOf(async () => {}).constructor)(
  'T',
  'GLTFLoader',
  'MeshoptDecoder',
  'fs',
  'assert',
  'obstacles',
  'events',
  'scenario',
  `
let titles=0,cancelled=0
const document={getElementById(id){
  assert.equal(id,'endTitle')
  assert(guests.every(g=>g.gone))
  return {decode:async()=>{},animate(frames,ms){
    titles++
    assert.deepEqual(frames.map(f=>f.offset*ms),[0,2000,8000,10000])
    return {cancel(){cancelled++}}
  }}
}}
const DEBUG=false, resources=new Proxy({},{get:(_,k)=>k}),fetch=async name=>new Response(fs.readFileSync(name))
const noop=()=>{},gl={compileAsync:noop,initTexture:noop},scene=new T.Scene(),camera=new T.PerspectiveCamera(72,1.8,.05,500)
class KTX2Loader{setWorkerLimit(){return this} detectSupport(){return this} dispose(){}}
const U={roomLights:{value:{x:1,y:1}},tm:{value:0}}
const floorItems=[],revision=0,rounds=[],a9Scale=1.38,ground=()=>-.86,television={on:true}
const world=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(cabinFrame)
const local=(x,y,z)=>new T.Vector3(x,y,z).applyMatrix4(cabinFrame.clone().invert())
const cabinFrame=new T.Matrix4().makeRotationY(-.39).setPosition(6.32,0,-19.6)
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),sm=(a,b,x)=>clamp((x-a)/(b-a))**2*(3-2*clamp((x-a)/(b-a)))
const navigation=(()=>{${nav};return navigation})()
let mealDriver
let heavySteps=0
function walkSound(wood,position,force=0){
 if(force>.6){
   assert(wood && guests[0].watch==='speaker' && party.dancing())
   heavySteps++
 }
}
const guestBreath=()=>noop,cabinSkin=noop,voicePose=g=>g.sample?.()||0,advanceEvening=noop,playDisposal=noop,dine=(...args)=>{assert(!party.replying);return mealDriver?.(...args)},servingDialogue=()=>noop,guestGlassEmpty=()=>outOfWine,wineExhausted=()=>outOfWine
const speakerTime=()=>speakerOn ? clock-200+(scenario.on?32.85:0) : 0
let speakerOn=scenario.on,speakerStops=0,starts=0
const toggleSpeaker=()=>{
 if(speakerOn){speakerOn=false;speakerStops++;return}
 speakerOn=true;starts++
}
let outOfWine=false,finishLine,finishReply,replyEnd
const exchange=(people,id,valid)=>{
 if(outOfWine && valid && !valid())return
 if(id===30)assert.deepEqual(people.map(g=>g.i),[0,1])
 if(id===31){
   assert(guests.slice(0,2).every(g=>g.leaving && g.p.z<0))
   assert(clock-events.at(-1)[0]-2.77<=dt+.0001)
 }
 if(id===38){
   assert.deepEqual(people,[guests[0]])
   assert(guests[0].leaving && guests[0].p.z>0 && guests[1].talking==null)
   assert(events.at(-1)[1]===36 && abs(clock-events.at(-1)[0]-11.076)<3*dt)
 }
 if(id===36){
   assert(guests[1].leaving && guests[1].p.z>=.42)
   assert.deepEqual(people.map(g=>g.i),[1])
 }
 if(id===37){
   assert.deepEqual(people.map(g=>g.i),[2])
   assert(guests[2].leaving && guests[2].p.y===0 && guests[2].p.z< -1.8)
 }
 events.push([clock,id,people.map(g=>g.i)])
 if(id===32)return new Promise(resolve=>{finishReply=()=>{if(clock>=replyEnd){finishReply=null;resolve()}};replyEnd=clock+9.2})
 if(outOfWine){
   assert(!finishLine)
   people[0].talking=id
   const end=clock+(id===38?4.284:id===36?11.076:id===37?3.239:[4.83,3.79,2.77,2.77,3.97][id-27])
   return new Promise(resolve=>{finishLine=()=>{
     if(clock>=end){people[0].talking=null;finishLine=null;resolve(people.length>1?exchange(people.slice(1),id+1):undefined)}
   }})
 }
}
${read('speech')}
${read('sound').slice(read('sound').indexOf('function sample(data'),read('sound').indexOf('async function line('))}
${read('guest-prints')}
${read('seating')}
${read('patio-route')}
${read('vaughn').split('const { sin')[0]}
const {guestGeometry,shadowInView,setGuestCasters}=(()=>{${read('guest-shadows')};return {guestGeometry,shadowInView,setGuestCasters}})()
const {christmasVisit,poseSanta}=(()=>{${read('party')};return {christmasVisit,poseSanta}})()
${read('serving-dialogue').slice(read('serving-dialogue').indexOf('function wineDialogue'))}
${read('dining-motion').slice(read('dining-motion').indexOf('function leaveSetting'),read('dining-motion').indexOf('function resetCutlery'))}
${read('mouth-shapes')}
${read('mouth')}
${read('bang-weights')}
const keyVisibility=""
${read("lid-depth")}
${read("lashes")}
${read("fibre-roots")}
${read("groom")}
${read("facial-detail")}
${read('family')}
await prepare()
requested=true;dialogueStage=11;clock=200
for(const g of guests){
 g.active=g.inside=true;g.settle=1;g.anchor=g.target.clone();g.route=[]
 g.p.copy(g.seat);g.p.y=g.anchor.y
 if(g.i!==2){
  g.returning=true
  g.meal={arms:g.performArms.map((joints,j)=>{
    const fingers=['Index','Middle','Ring','Pinky','Thumb'].flatMap(d=>[1,2,3].map(n=>{
      const bone=g.model.getObjectByName((j?'Right':'Left')+'Hand'+d+n)
      assert(g.pose.some(entry=>entry.bone===bone))
      return [bone]
    }))
    return {joints,fingers}
  }),done:true,wineOnly:true,spine:g.model.getObjectByName('Spine'),morsel:new T.Mesh()}
 }
}
// Check the layered pose on the actual rigs during walking, standing, stairs,
// reaching the speaker and sitting again, including lower update rates.
function assertGuestPose(g) {
 const face=g.mesh.userData.expression.value
 assert(Number.isFinite(g.voice.art.lengthSq()+g.mesh.userData.muscles.lengthSq()+g.mesh.userData.affect.value.lengthSq()))
 assert(Math.abs(face.x)<=1 && Math.abs(face.y)<=1)
 assert(Number.isFinite(face.lengthSq()+g.mesh.userData.gaze.value.lengthSq()+g.voice.lengthSq()))
 assert(face.w>=0 && face.w<=1 && g.blink.value>=0 && g.blink.value<=1)
 for(const {bone} of g.pose){
   assert(abs(bone.quaternion.lengthSq()-1)<.00025, 'Invalid joint '+g.i+' '+bone.name)
 }
}
// Test-only vertical intersection against skinned trouser triangles. Bucket
// hand vertices so this checks fingertips as well as the heel of the palm.
function checkLap(g,resting=[true,true]){
 const mesh=g.mesh, {index,attributes}=g.high
 g.body.updateWorldMatrix(true,true)
 mesh.updateMatrixWorld()
 const frame=g.body.matrixWorld.clone().invert().multiply(mesh.matrixWorld)
 const leg=[], cells=new Map(), gap=[Infinity,Infinity],rail=[Infinity,Infinity]
 const bin=x=>Math.floor(x*40)
 for(const id of new Set(index.array)){
   const name=mesh.skeleton.bones[attributes.skinIndex.getX(id)].name
   if(/Leg/.test(name))leg[id]=mesh.getVertexPosition(id,new T.Vector3()).applyMatrix4(frame)
   if(!/Hand/.test(name))continue
   const j=name.startsWith('Left')?0:1
   const p=mesh.getVertexPosition(id,new T.Vector3()).applyMatrix4(frame)
   if(g.patio && abs(p.x)>.304 && abs(p.x)<.44 && p.z>-.486 && p.z<.354)
     rail[j]=min(rail[j],p.y-.60)
   if(resting[j])assert(p.x*(j?-1:1)>.005,'Hands crossed '+[g.i,g.settle,name])
   const cell=bin(p.z)*128+bin(p.x)
   if(!cells.has(cell))cells.set(cell,[])
   cells.get(cell).push({p,j})
 }
 const ray=new T.Ray(new T.Vector3(),new T.Vector3(0,-1,0)),hit=new T.Vector3()
 for(let n=0;n<index.count;n+=3){
   const a=leg[index.getX(n)],b=leg[index.getX(n+1)],c=leg[index.getX(n+2)]
   if(!a || !b || !c)continue
   for(let x=bin(min(a.x,b.x,c.x));x<=bin(max(a.x,b.x,c.x));x++){
     for(let z=bin(min(a.z,b.z,c.z));z<=bin(max(a.z,b.z,c.z));z++){
       const group=cells.get(z*128+x)
       if(!group)continue
       for(const {p,j} of group){
         ray.origin.set(p.x,2,p.z)
         if(ray.intersectTriangle(a,b,c,false,hit))gap[j]=min(gap[j],p.y-hit.y)
       }
     }
   }
 }
 for(let j=0;j<2;j++){
   const info=[g.i,j,g.lounge,g.patio,g.settle,gap[j]]
   assert(gap[j]>=-.0005,'Hand penetrated trousers '+info)
   if(g.patio)assert(rail[j]>=0,'Hand through patio armrest '+[...info,rail[j],g.reseat])
   if(g.patio && g.freeSide===j && g.reseat>0){
     if(g.reseat===1)assert(rail[j]<.009,'Idle palm off armrest '+[...info,rail[j]])
   }else if(resting[j] && g.settle===1)assert(gap[j]<.018,'Unsupported hand '+info)
 }
}
if(scenario.dining){
 // Exercise the production solver on both GLBs. Carry the tip and
 // handle endpoints through the same transform as the rendered batch.
 const V=(...p)=>new T.Vector3(...p),diners=[],portions=new T.Vector2()
 const sounds=[]
 const placeParts=[],glass=new T.Matrix4(),tableSound=(_,kind)=>sounds.push(kind),wineCaster=()=>new T.BufferGeometry()
 let ml
 const moveGuestGlass=(i,pose)=>glass.copy(pose)
 const drink=(i,amount)=>{assert(amount<=ml+1e-6);ml=amount}
 function tool(pt,heel,neck){
   const rest=[...pt.toArray(),...heel.toArray(),...neck.toArray()]
   return [rest,[0,1,0]].map(v=>({attr:new T.BufferAttribute(new Float32Array(v),3),first:0,rest:v}))
 }
 const {startDining,dine:motion}=(()=>{
   const {sipAngle,servingML}=(()=>{${read('wine-bowl')};return {sipAngle,servingML}})()
   ${read('dining-motion')}
   return {startDining,dine}
 })()
 mealDriver=motion
 const player=point(3,-2),p=V(),lip=V()
 frustum.intersectsSphere=()=>true
 for(const g of guests.slice(0,2)){
   const {i,side}=g
   const at=(x,y,z)=>world(-6.948+side*x,y,-4.187+side*z)
   const utensil=(end,x)=>tool(at(end,.801,x),at(.423,.801,x),at(.277,.801,x))
   const fork=utensil(.2065,.198),knife=utensil(.193,-.19)
   placeParts[i]={fork,knife}
   const rim=at(.166+.03725,1.006,-.211)
   camera.position.copy(world(-6.95,1.2,-3.3))
   g.yaw=-side*PI/2
   g.p.y=g.anchor.y=.021
   g.meal=null
   startDining(g)
   const m=g.meal,mesh=g.mesh,ids=[]
   const index=g.high.attributes.skinIndex
   const {ids:bounds,aperture,hinge,baseCount}=mesh.userData.mouth
   const {position,uv,skinWeight}=g.high.attributes
   const surfaces=new Set()
   for(let k=bounds.x;k<position.count;k++){
     assert.equal(mesh.skeleton.bones[index.getX(k)],g.head)
     assert.equal(skinWeight.getX(k),1)
     if(k>=bounds.y)surfaces.add(Math.round(10*uv.getX(k)))
     else if((k-bounds.x)%2===0){
       // Upper and lower edges must be identical before articulation.
       assert.equal(p.fromBufferAttribute(position,k).distanceTo(lip.fromBufferAttribute(position,k+1)),0)
       assert.equal(uv.getX(k),uv.getX(k+1))
       assert.equal(uv.getY(k),uv.getY(k+1))
     }
   }
   assert.equal(surfaces.size,8)
   for(const id of g.high.index.array)assert(id<position.count)
   assert(g.high.index.count-baseCount<9000)
   for(let k=0;k<index.count;k++)
     if(/Hand|ForeArm/.test(mesh.skeleton.bones[index.getX(k)].name))ids.push(k)
   for(const sip of [false,true]){
     Object.assign(m,{sip,t:0,speed:1,food:0,wine:sip?2:0,offset:0,rhythm:0,paused:false})
     ml=.5
     let left=0,right=0,chewAngle=0,swallow=0,lookedUp=false,cheekL=0,cheekR=0
     for(let k=1;k<=184;k++){
       clock+=1/30
       update(g,1/30,player,0,1)
       assertGuestPose(g)
       const t=k/30
       if(k===34){
         assert(mesh.userData.convergence.value>.63,'Focus on the setting')
         assert(mesh.userData.gaze.value.y<0,'Downward gaze during reach')
       }
       if(k===100)assert(mesh.userData.convergence.value<.15,'Release focus at the lips')
       if(sip && t>=2.92 && t<=3.47){
         assert(m.seal>=.53 && !m.lick)
         lip.copy(g.lipPoint).applyMatrix4(g.head.matrixWorld)
         assert(p.copy(rim).applyMatrix4(glass).distanceTo(lip)<.004)
         assert(g.voice.z>.45)
       }
       if(!sip && t>=3.26 && t<=3.53){
         lip.copy(g.lipPoint).applyMatrix4(g.head.matrixWorld)
         assert(p.fromBufferAttribute(fork[0].attr,0).distanceTo(lip)<.011)
         assert(m.morsel.visible)
       }
       const gap=aperture.x+aperture.y
       swallow=max(swallow,hinge.w)
       if(t>3.74 && t<(sip?4.1:4.57) && g.focusWeight>.65 && g.lookPoint.y>1.08)lookedUp=true
       cheekL=min(cheekL,mesh.userData.nuance.z)
       cheekR=max(cheekR,mesh.userData.nuance.z)
       if(!sip && t>3.22 && t<3.34){
         assert(gap>8 && gap<14)
         assert.equal(g.high.drawRange.count,g.high.index.count)
       }
       if(sip && t>2.95 && t<3.45)assert(gap>0 && gap<4 && aperture.z<20)
       if(!sip && t>3.8 && t<4.75){
         assert(g.voice.press.value>.82)
         assert.equal(gap,0)
         assert.equal(g.high.drawRange.count,baseCount)
         left=min(left,hinge.y)
         right=max(right,hinge.y)
         chewAngle=max(chewAngle,hinge.x)
       }
       if([3,12,92,169,180,183].includes(k))checkLap(g,[sip,false])
       const nearRim=!sip && ((k>=23 && k<=42) || (k>=138 && k<=160))
       if(k%3===0 || nearRim || k===100){
         scene.updateMatrixWorld(true)
         if(!sip && (k===60 || k===100)){
           for(const [hand,tool] of [['LeftHand',fork],['RightHand',knife]]){
             const attr=tool[0].attr
             const line=new T.Line3(V().fromBufferAttribute(attr,1),V().fromBufferAttribute(attr,2))
             const contact=V(),digits=new Set()
             for(const id of ids){
               const name=mesh.skeleton.bones[index.getX(id)].name
               if(!name.startsWith(hand) || name===hand)continue
               mesh.getVertexPosition(id,p).applyMatrix4(mesh.matrixWorld)
               if(line.closestPointToPoint(p,true,contact).distanceTo(p)<.0135)
                 digits.add(name.slice(0,-1))
             }
             assert(digits.size>=2,'Loose utensil '+[i,hand,k,...digits])
           }
         }
         for(const id of ids){
           mesh.getVertexPosition(id,p).applyMatrix4(mesh.matrixWorld).applyMatrix4(toCabin)
           if(p.y>.786 && p.y<.812 && Math.hypot(p.x+6.948-side*.299,p.z+4.187)<.153)
             assert.fail('Hand in plate '+[i,sip,k,id,...p.toArray()])
           if(p.y>.683 && p.y<.786 && abs(p.x+6.943)<.5475 && abs(p.z+5.178)<1.484)
             assert.fail('Hand through table '+[i,sip,k,id,...p.toArray()])
         }
       }
     }
     assert(swallow>.94 && hinge.w<.001)
     assert(lookedUp,'Glance across the table between contacts')
     if(!sip)assert(cheekL<-.1 && cheekR>.1,'Cheeks alternate while chewing')
     if(!sip)assert(left<-.45 && right>.45 && chewAngle>.027)
     if(sip){
       assert.equal(ml,0)
       assert(p.copy(rim).applyMatrix4(glass).distanceTo(rim)<1e-6)
     }else{
       assert.equal(portions.getComponent(i),.875)
       for(const part of [fork,knife])assert(p.fromBufferAttribute(part[0].attr,0).distanceTo(V(...part[0].rest))<1e-5)
     }
     assert(!m.held && !m.morsel.visible)
   }
   // Force the occasional lip sweep, including a sip. Check both the
   // actual tongue uniform and the aperture on each guest's own rig.
   for(const sip of [false,true]){
     Object.assign(m,{t:4.57,speed:1,sip,rhythm:.055,offset:-.012,
       food:0,wine:0,secondPlate:false,done:false,paused:false})
     ml=1
     const sweep=mesh.userData.mouth.sweep
     let peak=0,left=0,right=0,recover=0
     for(let k=0;k<90;k++){
       clock+=1/60
       update(g,1/60,player,0,1)
       recover=max(recover,g.social.rest.ease)
       if(sweep.x>0){
         assert(!m.seal && !m.morsel.visible)
         assert(aperture.x+aperture.y<4.5)
         peak=max(peak,sweep.x)
         left=min(left,sweep.y)
         right=max(right,sweep.y)
       }
     }
     assert(peak>.95 && left<-.14 && right>.14 && recover>.22)
     assert.equal(sweep.lengthSq(),0)
   }
   // Sample fast second helpings and slower forkfuls at different frame
   // rates. Count actual audio callbacks and inspect the final lip frame.
   for(const [food,speed,hz,rhythm] of [[1,1.34,60,-.089],[2,1.43,30,0],[4,1.57,24,.089]]){
     Object.assign(m,{food,t:0,speed,rhythm,offset:rhythm/4,sip:false,wine:0,done:false,
       secondPlate:food===4,paused:false})
     sounds.length=0
     let last=1,peak=0,seen=0,swallowed=false,recovered=false
     const dt=1/hz
     for(let k=0;k<6.3*hz/speed;k++){
       clock+=dt
       update(g,dt,player,0,1)
       const t=m.t
       if(t<0 || m.food!==food)break
       const amount=portions.getComponent(i)
       assert(amount<=last && amount>=0)
       last=amount
       if(t>=3.26 && t<3.53){
         lip.copy(g.lipPoint).applyMatrix4(g.head.matrixWorld)
         assert(p.fromBufferAttribute(fork[0].attr,0).distanceTo(lip)<.011)
         assert(m.morsel.visible)
         seen++
       }
       if(t>3.55)assert(!m.morsel.visible)
       if(t>3.74 && t<4.91){
         assert.equal(aperture.x+aperture.y,0)
         peak=max(peak,abs(hinge.y))
       }
       if(m.swallow>.93)swallowed=true
       if(m.recovery>.93 && swallowed)recovered=true
     }
     assert(seen>1 && peak>.68 && recovered)
     assert.deepEqual(sounds,['cut','cut','chew','chew','cut'])
     assert.equal(m.food,food+(food===1?1:food))
     assert.equal(last,1-m.food/8)
     assert(!m.held && !m.morsel.visible)
   }
   // With live meal IK a successful pour may arrive in the middle of a
   // fork contact. Hold the nod until it leaves the lips, then greet once.
   Object.assign(m,{food:4,t:0,speed:1,offset:0,rhythm:0,sip:false,wine:4,
     secondPlate:false,paused:false,done:false,seconds:true})
   for(let k=1;k<=182;k++){
     clock+=1/30
     if(k===98){m.pours=1;m.newWine=.5}
     update(g,1/30,player,0,1)
     if(k===100){
       assert(g.social.table.ackPending && !g.social.table.thanks)
       lip.copy(g.lipPoint).applyMatrix4(g.head.matrixWorld)
       assert(p.fromBufferAttribute(fork[0].attr,0).distanceTo(lip)<.011)
     }
     if(k===164){
       assert(g.social.table.thanks>.9 && !g.social.table.ackPending)
       assert(g.lookPoint.distanceTo(camera.position)<.002)
     }
   }
   assert.equal(g.social.table.checked,'plate')
 }
 console.log('Dining hand clearance, lip targets, chewing, portions, sip volume and release passed')
 return
}
if(scenario.hair){
 assert.equal(guests[2].hair,null)
 for(const g of guests.slice(0,2)){
   const {locks}=g.hair,m=g.mesh,{position,skinWeight,skinIndex}=g.high.attributes
   assert.equal(locks.length,g.i?11:5)
   // Raised strands share the scan palette and facial controls. No duplicate
   // animation state, depth casting or strand work on the child guest.
   assert.equal(guests[2].mesh.userData.fibres,undefined)
   const strands=m.userData.fibres
   assert.equal(strands.parent,m.parent)
   assert.equal(strands.skeleton,m.skeleton)
   assert.equal(strands.material.uniforms.hinge.value,m.userData.mouth.hinge)
   assert.equal(strands.material.uniforms.expression,m.userData.expression)
   assert.equal(strands.material.uniforms.muscles.value,m.userData.muscles)
   assert.equal(strands.castShadow,false)
   const geo=strands.geometry, attr=geo.attributes
   const total=geo.index.count/12
   assert(total>600 && total<1800)
   assert.equal(attr.position.count,total*6)
   const active=new Set()
   let left=0,right=0,upperLip=0
   for(let k=0;k<total*6;k+=6){
     let weight=0
     for(let slot=0;slot<4;slot++){
       const w=attr.skinWeight.getComponent(k,slot)
       weight+=w
       if(w>0)active.add(strands.skeleton.bones[attr.skinIndex.getComponent(k,slot)].name)
     }
     assert(Math.abs(weight-1)<.0001)
     const x=attr.position.getX(k)/64,y=attr.position.getY(k)/64
     if(y>75 && y<96 && attr.tipData.getW(k)<125){
       if(x<0)left++
       else right++
     }
     if(y>6 && y<19 && Math.abs(x)<30)upperLip++
   }
   assert(left>65 && right>65)
   if(g.i){
     for(const k of [1,6,10])assert(active.has('Hair_'+k),'Missing lock '+k)
   }else assert(upperLip>65)
   const preview=new T.PerspectiveCamera(48,1.7,.055,60)
   const visible=new T.Frustum().setFromProjectionMatrix(preview.projectionMatrix)
   const target=new T.Vector3(0,0,-.3)
   updateGroom(strands,target,preview,visible,1080)
   assert(strands.visible && geo.drawRange.count===geo.index.count)
   let prev=geo.index.count
   for(const distance of [.7,1,1.4,1.9,2.4]){
     target.z=-distance
     updateGroom(strands,target,preview,visible,720)
     assert(geo.drawRange.count<=prev && geo.drawRange.count%12===0)
     prev=geo.drawRange.count
   }
   assert(!strands.visible)
   target.z=.6
   updateGroom(strands,target,preview,visible,1080)
   assert(!strands.visible)

   // Both draw LODs share the same two alignment lanes. The hand tag is
   // disjoint from the welded scalp field and never extends into the eyes.
   const {scanPosition,scanNormal,normal}=g.high.attributes
   assert.equal(scanPosition.data,position.data)
   assert.equal(scanNormal.data,normal.data)
   assert.equal(g.low.attributes.scanPosition,scanPosition)
   assert.equal(g.low.attributes.scanNormal,scanNormal)
   const base=new T.Vector3()
   let scalp=0,hands=0
   for(let k=0;k<m.userData.mouth.ids.x;k++){
     const u=scanPosition.getW(k)
     if(u===1){
       hands++
       assert(m.skeleton.bones[skinIndex.getX(k)].name.includes('Hand'))
     }
     if(u<=1 || (Math.round(scanNormal.getW(k)*32767)&65535)<4096)continue
     scalp++
     base.fromBufferAttribute(position,k).multiply(m.scale).add(m.position)
     const depth=base.z-mouthDepth[g.i],height=base.y-mouthHeight[g.i]
     assert(abs(base.x)>.052 || height>.104 || depth<-.13,'Scalp mask on face')
     assert(height>-.08,'Scalp mask on clothes')
   }
   assert(scalp>2000 && hands>500)
   assert.equal(g.low.attributes.skinWeight,skinWeight)
   assert.equal(g.depthMesh.attributes.skinIndex,skinIndex)
   const moving=[],bun=[],tips=[],posed=new T.Vector3()
   const bind=m.skeleton.boneInverses[m.skeleton.bones.indexOf(g.head)].clone().multiply(m.bindMatrix)
   const first=m.skeleton.bones.indexOf(locks[0].bone)
   for(let k=0;k<position.count;k++){
     if(skinIndex.getY(k)<first)continue
     const sum=skinWeight.getX(k)+skinWeight.getY(k)+skinWeight.getZ(k)+skinWeight.getW(k)
     assert(abs(sum-1)<1e-6)
     base.fromBufferAttribute(position,k).multiply(m.scale).add(m.position)
     const y=base.y-mouthHeight[g.i]
     if(g.i && skinIndex.getY(k)===first+10){
       assert(y>.097 && base.z<mouthDepth[1]-.166,'Bun weights extend onto the head')
       bun.push(k)
       continue
     }
     moving.push(k)
     if(g.i){
       assert(abs(base.x)>.054 && y<.105 && y>-.052)
       if(y<-.040)tips.push(k)
     }else{
       const forelock=base.x<-.052 && y>.104 && base.z>mouthDepth[0]-.012
       if(forelock && y<.115)tips.push(k)
       assert(forelock || abs(base.x)>.08 || y>.141 || base.z<mouthDepth[0]-.202)
     }
   }
   assert(moving.length>600)
   function displacement(ids=moving){
     scene.updateMatrixWorld(true)
     const frame=g.head.matrixWorld.clone().invert().multiply(m.matrixWorld)
     let peak=0
     for(const id of ids){
       base.fromBufferAttribute(position,id).applyMatrix4(bind)
       m.getVertexPosition(id,posed).applyMatrix4(frame)
       peak=max(peak,base.distanceTo(posed))
     }
     return peak
   }
   assert(displacement()<1e-6)
   if(g.i)assert(bun.length>500 && displacement(bun)<1e-6 && m.skeleton.bones.length<=64)
   g.body.visible=true
   const axes=g.mesh.userData.headAxes
   // Isolate a seated 4.3 degree nod. Measure skinned vertices in the
   // head frame so head travel alone cannot satisfy the motion thresholds.
   const zones=g.i?[[],[],[],[]]:[[],[],[],[],[]]
   for(const id of moving){
     base.fromBufferAttribute(position,id).multiply(m.scale).add(m.position)
     const {x}=base, y=base.y-mouthHeight[g.i], z=base.z-mouthDepth[g.i]
     if(g.i){
       if(y<-.038)zones[x<0?0:1].push(id)
       if(abs(x)>.081 && y>.025 && y<.040)zones[2].push(id)
       if(abs(x)>.081 && y>.051 && y<.063)zones[3].push(id)
     }else{
       if(x<-.052 && y>.104 && y<.115 && z>-.012)zones[0].push(id)
       if(abs(x)>.104)zones[x<0?1:2].push(id)
       if(y>.181)zones[3].push(id)
       if(z<-.246)zones[4].push(id)
     }
   }
   g.p.z=-2
   g.eyePosition.set(0,1.6,0)
   for(let j=0;j<=49;j++){
     const pitch=.075*sm(.35,.76,j/60)
     axes.set(1,0,0,0,cos(pitch),-sin(pitch),0,sin(pitch),cos(pitch))
     moveHair(g,1/60,1)
   }
   // Millimetres from the original scan. Cover both bangs, mid-length
   // and temples, or the curl, left/right waves, crown and nape.
   const nod=g.i?[54.4,52,17.3,5.9]:[5.09,1.63,2.34,.97,.35]
   zones.forEach((ids,j)=>{
     const mm=1000*displacement(ids)
     assert(abs(mm-nod[j])<nod[j]*.15,'Subtle nod '+[g.i,j,mm])
   })
   const swingAt=hz=>{
     restHair(g.hair)
     g.p.z=-2
     for(let j=0;j<=hz;j++){
       clock=j/hz
       const angle=.62*sm(.4,.86,clock)
       axes.set(cos(angle),0,sin(angle),0,1,0,-sin(angle),0,cos(angle))
       g.eyePosition.set(.2*sm(.4,.86,clock),1.6,0)
       moveHair(g,1/hz,1)
     }
     return locks.map(s=>s.angle.clone())
   }
   const high=swingAt(120)
   for(const hz of [60,30]){
     const low=swingAt(hz)
     for(let j=0;j<locks.length;j++)assert(low[j].distanceTo(high[j])<.018)
   }
   assert(locks[0].angle.distanceTo(locks[g.i?5:1].angle)>.0001)
   for(let j=0;j<120;j++)moveHair(g,1/60,1)
   assert(displacement()<.0001)
   // Turn about a stationary head, with no translation or wind. Check
   // real tip travel and lag on both sides, including after yaw stops.
   axes.identity()
   g.eyePosition.set(0,1.6,0)
   restHair(g.hair)
   let peak=0
   let bunPeak=0
   const sides=[0,0]
   for(let j=0;j<=30;j++){
     const yaw=.55*sm(0,30,j)
     axes.set(cos(yaw),0,sin(yaw),0,1,0,-sin(yaw),0,cos(yaw))
     moveHair(g,1/60,1)
     peak=max(peak,displacement(tips))
     if(g.i)bunPeak=max(bunPeak,displacement(bun))
     for(let n=0;n<2;n++)sides[n]=max(sides[n],locks[g.i?5*n+3:n].angle.length())
   }
   assert(peak>(g.i?.078:.015) && peak<(g.i?.098:.023),'Head turn '+[g.i,peak])
   if(g.i)assert(bunPeak>.010 && bunPeak<.024,'Bun rotation '+bunPeak)
   assert(sides.every(v=>v>.12))
   const trailing=locks[g.i?3:4].angle.clone()
   for(let j=0;j<(g.i?18:10);j++)moveHair(g,1/60,1)
   assert(trailing.dot(locks[g.i?3:4].angle)<0 && displacement(tips)>.0015)
   for(let j=0;j<120;j++)moveHair(g,1/60,1)
   assert(displacement()<.0001)
   if(g.i)assert(displacement(bun)<.0001)
   // A sustained forward lean should swing the tips even after all
   // acceleration dies away. Straightening must release them smoothly.
   const lean=.39
   axes.set(1,0,0,0,cos(lean),-sin(lean),0,sin(lean),cos(lean))
   for(let j=0;j<90;j++)moveHair(g,1/60,1)
   if(g.i){
     for(const j of [0,5]){
       const sign=j?1:-1
       assert(locks[j].bone.quaternion.angleTo(locks[j].rest)<.12 && locks[j+1].angle.x<-.27)
       assert(locks[j+2].angle.x<-.60 && sign*locks[j+2].angle.z>.25)
       assert(locks[j+4].angle.x<-.85)
     }
     assert(abs(locks[3].angle.x-locks[8].angle.x)>.01)
     assert(displacement()>.081 && displacement()<.101)
   }else{
     assert(locks[4].angle.x<-.14)
     assert(locks[4].angle.length()>2*locks[1].angle.length())
   }
   // Check the skinned end vertices in scan space. An animated joint
   // alone does not guarantee that the fine hair is actually bound to it.
   assert(tips.length>8)
   scene.updateMatrixWorld(true)
   const frame=bind.clone().invert().multiply(g.head.matrixWorld.clone().invert()).multiply(m.matrixWorld)
   for(const id of tips){
     base.fromBufferAttribute(position,id)
     m.getVertexPosition(id,posed).applyMatrix4(frame)
     const travel=(posed.z-base.z)*m.scale.z
     assert(travel>(g.i?.062:.014) && travel<(g.i?.09:.022),'Tip travel '+[g.i,id,travel])
   }
   if(g.i){
     // Measure skinned hair, not just joint angles. Sample the temple,
     // cheek and jaw independently so a tip-only deformation cannot pass.
     for(const sign of [-1,1]){
       for(const [height,minimum] of [[.055,.0027],[.028,.014],[0,.032]]){
         let count=0,forward=0,outward=0
         for(const id of moving){
           base.fromBufferAttribute(position,id)
           if((base.x*m.scale.x+m.position.x)*sign<.081 ||
              abs(base.y*m.scale.y+m.position.y-mouthHeight[1]-height)>.007)continue
           m.getVertexPosition(id,posed).applyMatrix4(frame)
           count++
           forward+=(posed.z-base.z)*m.scale.z
           outward+=sign*(posed.x-base.x)*m.scale.x
         }
         assert(count>4 && forward/count>minimum && outward>0,
           'Bend at '+[height,sign,count,forward/count,outward/count])
       }
     }
   }
   // A long frame must not reset the hair to the scalp or add an impulse.
   const bent=displacement(tips)
   moveHair(g,.14,1)
   assert(g.hair.live && abs(displacement(tips)-bent)<.0001)
   axes.identity()
   moveHair(g,1/60,1)
   assert(locks[g.i?3:4].angle.x<-.04)
   for(let j=0;j<120;j++)moveHair(g,1/60,1)
   assert(displacement()<.0001)
   g.p.z=2
   for(let j=0;j<80;j++){
     clock+=1/60
     U.tm.value=clock
     moveHair(g,1/60,1)
     if(!j)assert(g.hair.exposure<.1)
   }
   assert(g.hair.exposure>.99)
   const outside=displacement()
   assert(outside>(g.i?.062:.024) && outside<(g.i?.105:.038))
   const wind=locks[g.i?3:4].angle.clone()
   for(let j=0;j<120;j++){
     U.tm.value+=1/60
     moveHair(g,1/60,1)
   }
   assert(wind.distanceTo(locks[g.i?3:4].angle)>.003)
   moveHair(g,1/60,8.95)
   assert(displacement()<.0001)
   g.p.z=-2
   for(let j=0;j<150;j++)moveHair(g,1/60,1)
   assert(g.hair.exposure<.001 && displacement()<.0001)
   if(g.i){
     // No body or head movement on the patio. Measure variation around
     // the mean position so a constant wind deflection cannot pass.
     restHair(g.hair)
     g.p.z=1.32
     g.eyePosition.copy(world(-3.19,1.17,1.32))
     axes.setFromMatrix4(new T.Matrix4().makeRotationY(-1.122))
     const groups=[zones[0],zones[1],bun.filter(id=>{
       base.fromBufferAttribute(position,id).multiply(m.scale).add(m.position)
       return base.z<mouthDepth[1]-.275
     })]
     const mean=groups.map(()=>new T.Vector3()),variance=[0,0,0]
     const center=new T.Vector3(),matrix=new T.Matrix4()
     for(let n=0;n<840;n++){
       U.tm.value=n/60
       moveHair(g,1/60,1)
       if(n<120 || n%4)continue
       scene.updateMatrixWorld(true)
       matrix.copy(g.head.matrixWorld).invert().multiply(m.matrixWorld)
       groups.forEach((ids,i)=>{
         center.setScalar(0)
         for(const id of ids)center.add(m.getVertexPosition(id,posed).applyMatrix4(matrix))
         center.divideScalar(ids.length)
         mean[i].add(center)
         variance[i]+=center.lengthSq()
       })
     }
     const rms=variance.map((v,i)=>Math.sqrt(v/180-mean[i].divideScalar(180).lengthSq()))
     assert(rms[0]>.035 && rms[1]>.029 && rms[2]>.004,'Still patio breeze '+rms)
     // Place the free segment in the shoulder capsule on each side.
     for(const start of [0,5]){
       const side=start?1:-1
       for(let j=start;j<start+5;j++){
         const s=locks[j]
         s.angle.set(.08,0,-side*.06)
         s.rate.set(1,0,-side)
         s.position.setFromMatrixPosition(g.neck.matrixWorld)
         poseLock(g,s,j,1)
         if(j>=start+2)assert(s.angle.x<0 && side*s.angle.z>0 && s.rate.lengthSq()===0)
       }
     }
   }
   restHair(g.hair)
   assert(!g.hair.live && displacement()<1e-6 && displacement(bun)<1e-6)
 }
 console.log('Hair skin, subtle nod, root anchoring, 30/60/120 Hz turns, lean, settling, bun and patio gusts, LOD and reset passed')
 return
}
if(scenario.entry){
 const player=point(-1,-3.6)
 frustum.intersectsSphere=()=>true
 camera.position.copy(world(player.x,1.58,player.z))
 const pair=guests.slice(0,2)
 for(const g of pair){
   g.p.set(0,0,-.42);g.active=g.inside=false;g.anchor=g.meal=null;g.returning=false;g.settle=0
   g.route=[point(0,-.48)]
 }
 for(let k=0;k<435;k++){
   clock+=1/30
   pair[0].talking=k<79?0:null
   pair[1].talking=k>=90 && k<163?1:null
   for(const g of pair){
     if(k<50*g.i)continue
     update(g,1/30,player,0,1)
     assertGuestPose(g)
     if(k===100)assert.notEqual(pair[0].arrival.subject,pair[1].arrival.subject)
     if(g.arrival?.warm>.1)g.noticed=true
     if(g.anchor && g.settle<1 && k%4===0){
       const mesh=g.mesh
       g.body.updateWorldMatrix(true,true)
       mesh.updateMatrixWorld()
       const frame=toCabin.clone().multiply(mesh.matrixWorld)
       const v=new T.Vector3()
       for(let id=0;id<mesh.geometry.attributes.position.count;id++){
         mesh.getVertexPosition(id,v).applyMatrix4(frame)
         if(v.y<.683 || v.y>.786 || abs(v.z+5.178)>1.484)continue
         if(abs(v.x+6.943)<.5475)assert.fail('Arrival table intersection '+[g.i,k,id,...v.toArray()])
       }
     }
   }
 }
 for(const g of pair){
   assert.equal(g.settle,1)
   assert(g.noticed && g.arrival.chair && g.arrival.finished)
   assert(g.arrival.used&1,'missed tree')
   checkLap(g)
 }
 assert(pair.some(g=>g.arrival.used&32))
 resetFamily()
 assert(guests.every(g=>!g.arrival))
 console.log('Opening exchange, staggered glances, chair approach, table clearance and reset passed')
 return
}
if(scenario.legs){
 // Run the real route rather than seeding a standing pose. Different
 // approach distances leave a different walk key underneath the pivot.
 const g=guests[1], player=point(10,-1),mesh=g.mesh
 const {position,skinIndex,skinWeight}=g.high.attributes
 const v=new T.Vector3(),lower=[]
 for(let id=0;id<position.count;id++){
   v.fromBufferAttribute(position,id).multiply(mesh.scale).add(mesh.position).multiplyScalar(g.scale)
   if(v.y<.73)lower.push(id)
   if(v.y>.04 || v.z>-.06)continue
   const name=v.x>0?'LeftFoot':'RightFoot'
   for(let i=0;i<4;i++)if(skinWeight.getComponent(id,i))
     assert.equal(mesh.skeleton.bones[skinIndex.getComponent(id,i)].name,name,'Heel pulled by shin')
 }
 frustum.intersectsSphere=()=>true
 camera.position.copy(world(0,1,-3))
 g.returning=false
 g.meal.departed=true
 for(const [hz,start] of [[60,.28],[30,0],[24,.83]]){
   const dt=1/hz
   g.travel=start
   g.settle=g.speed=g.turnRate=g.rest=g.yaw=0
   g.patio=g.rising=false
   g.riseAt=g.shins=null
   g.p.set(-6.12,0,-3.34)
   leaveTable(g)
   let previous,exit
   for(let k=0;k<20*hz;k++){
     clock+=dt
     if(g.settle===1 && !g.riseAt)g.riseAt=clock+.65
     update(g,dt,player,0,1)
     if(g.patio)exit??=clock
     if(clock-exit>.72)break
     if(!exit && distance(g.p,g.seat)>1.3)continue
     g.body.updateWorldMatrix(true,true)
     const local=g.body.matrixWorld.clone().invert()
     const joints=g.legs.flat().map(b=>b.getWorldQuaternion(new T.Quaternion()))
     if(previous && g.settle>0)for(const [i,q] of joints.entries())
       assert(q.angleTo(previous[i])<7*dt,'Joint snap on sofa '+[hz,k,i])
     previous=joints
     for(const [j,leg] of g.legs.entries()){
       const [hip,knee,ankle]=leg.map(b=>new T.Vector3().setFromMatrixPosition(b.matrixWorld).applyMatrix4(local))
       const axis=v.subVectors(ankle,hip).normalize()
       const pole=knee.clone().sub(hip)
       pole.addScaledVector(axis,-pole.dot(axis))
       assert(pole.z>.01 && abs(pole.x)<.5*pole.z,'Invalid knee plane '+[hz,k,j])
       assert((j?-1:1)*ankle.x>.015,'Crossed ankle')
       assert(abs(hip.distanceTo(knee)+knee.distanceTo(ankle)-g.legSpan[j])<1e-5)
     }
     if(k%4===0 && g.settle<.7){
       mesh.updateMatrixWorld()
       const frame=toCabin.clone().multiply(mesh.matrixWorld)
       for(let i=0;i<lower.length;i+=13){
         mesh.getVertexPosition(lower[i],v).applyMatrix4(frame)
         assert(v.y>=g.p.y-.003,'Sole below rug')
         if(v.y>.15 && v.y<.38)assert(v.x<1.942,'Boot or calf inside sofa '+[k,hz,...v.toArray()])
       }
     }
   }
   assert(exit && clock-exit>.7,'Failed to leave the sofa')
 }
 console.log('Female leg roll, knee direction, boot skin, sofa approach and release passed')
 return
}
if(scenario.seats){
 const player=point(12,-.2),v=new T.Vector3(),frame=new T.Matrix4()
 frustum.intersectsSphere=()=>true
 U.seatPressure={value:new T.Vector2()}
 for(const g of guests.slice(0,2)){
   const m=g.mesh
   const ids=[...new Set(g.high.index.array)]
   g.yaw=-g.side*PI/2
   camera.position.copy(world(-6.95,1.21,-2.87))
   // Sample the rendered skin including clothing, not just bone endpoints.
   for(const reverse of [false,true]){
     g.rising=reverse
     g.watch=reverse?'react':null
     g.riseAt=reverse?0:null
     g.travel=reverse?.67:.16
     for(let k=0;k<=32;k++){
       g.settle=reverse?1-k/32:k/32
       g.p.lerpVectors(g.anchor,g.seat,sm(.035,.455,g.settle))
       g.p.y=g.anchor.y
       clock+=.081
       g.elapsed=.081
       update(g,0,player,0,1)
       assertGuestPose(g)
       g.body.updateWorldMatrix(true,true)
       if(g.settle>=.13){
         let sole=1
         for(const [j,leg] of g.legs.entries()){
           const boot=leg[2].getWorldPosition(v).applyMatrix4(toCabin)
           sole=min(sole,boot.y-g.p.y-g.soles[j])
         }
         assert(abs(sole)<.005,'Lost dining foot contact '+[g.i,k,reverse,sole])
       }
       if(g.settle>=.4 && k%4===0)checkLap(g)
       if(k%8===0){
         // Confirm every omitted vertex really lies below the camera.
         // Changing views must restore the complete range, including lips.
         m.updateMatrixWorld()
         m.skeleton.update()
         const view=new T.OrthographicCamera(-.3,.3,.19,-.19,.01,6)
         view.position.copy(g.head.getWorldPosition(v)).add(new T.Vector3(0,.08,.55))
         view.updateMatrixWorld()
         const {drawRange,index}=g.high, end=drawRange.count
         m.onBeforeRender(null,null,view,g.high)
         if(g.settle===1)assert(drawRange.start>0)
         assert.equal(drawRange.start+drawRange.count,end)
         for(let n=0;n<drawRange.start;n++){
           m.getVertexPosition(index.getX(n),v).applyMatrix4(m.matrixWorld)
           assert(v.y<view.position.y+view.bottom,'Visible skin culled')
         }
         m.onAfterRender()
         view.bottom=-4
         view.updateProjectionMatrix()
         m.onBeforeRender(null,null,view,g.high)
         assert.equal(drawRange.start,0)
         assert.equal(drawRange.count,end)
         m.onAfterRender()
       }
       m.updateMatrixWorld()
       frame.multiplyMatrices(toCabin,m.matrixWorld)
       for(const id of ids){
         m.getVertexPosition(id,v).applyMatrix4(frame)
         // Test the moving oak front rail in chair coordinates. A
         // planted ankle by itself doesn't guarantee a clear shin.
         const depth=.915+g.pull-g.side*(v.x+6.948)
         if(abs(v.z-g.seat.z)<.198 && v.y>.393 && v.y<.447 && abs(depth-.202)<.015)
           assert.fail('Shin in dining chair '+[g.i,k,reverse,id,...v.toArray()])
         if(v.y<.683 || v.y>.786 || abs(v.z+5.178)>1.484)continue
         if(abs(v.x+6.943)<.5475)assert.fail('Table intersection '+[g.i,k,reverse,id,...v.toArray()])
       }
     }
   }
   g.rising=false
   g.watch=g.riseAt=null
   g.lounge=true
   g.seat=point(g.i?2.225:2.265,g.i?-4.08:-2.88,.455)
   g.anchor=point(1.6,g.seat.z)
   g.yaw=-PI/2
   g.rest=1
   for(let k=0;k<=60;k++){
     g.rising=k>30 && k<60
     g.riseAt=g.rising?0:null
     g.settle=1-abs(30-k)/30
     g.p.lerpVectors(g.anchor,g.seat,sm(.09,.86,g.settle))
     g.p.y=g.anchor.y
     g.elapsed=.07
     update(g,0,player,0,1)
     assertGuestPose(g)
     if(g.settle>=.4 && k%3===0)checkLap(g)
     if(g.settle>=.33)for(const [j,leg] of g.legs.entries()){
       const boot=leg[2].getWorldPosition(v).applyMatrix4(toCabin)
       const shift=j===g.i?0:.12
       const expected=(g.i?1.771:1.758)+.16*shift+(g.rising && g.settle<.65?(shift?.022:.041):0)
       if(!g.rising || g.settle<.65)assert(abs(boot.x-expected)<.004 && abs(boot.y-g.soles[j])<.004,'Sofa foot drift '+[g.i,j,k,boot.x,boot.y])
     }
     if(g.settle>.6){
       g.body.updateWorldMatrix(true,true)
       m.updateMatrixWorld()
       frame.multiplyMatrices(toCabin,m.matrixWorld)
       let gap=1
       for(const id of ids){
         m.getVertexPosition(id,v).applyMatrix4(frame)
         // Front roll and seat crown from sofa.js, in cabin coordinates.
         if(v.y>.15 && v.y<.38)assert(v.x<1.942,'Calf inside cushion '+[g.i,k,id,v.x])
         if(v.x>2.17 && v.x<2.39 && abs(v.z-g.seat.z)<.18)
           gap=min(gap,v.y-.465+.016*U.seatPressure.value.getComponent(g.i))
       }
       assert(gap>-.007 && (k!==30 || gap<.009),'Sofa seat contact '+[g.i,k,gap])
     }
     if(k%30===0)assert.equal(U.seatPressure.value.getComponent(g.i),k===30?1:0)
   }
 }
 const target=new T.Vector3(-41,8,21)
 camera.position.copy(world(-2,1.5,3))
 for(const g of guests.slice(0,2)){
   g.patio=true
   g.chairYaw=g.yaw=g.i?-.732:-1.189
   const axis=point(sin(g.yaw),cos(g.yaw))
   g.seat=point(g.i?-3.19:-1.826,g.i?1.319:2.076,.34).addScaledVector(axis,.076)
   g.anchor=g.seat.clone().addScaledVector(axis,.794)
   g.anchor.y=0
   const chairSpace=new T.Matrix4().makeRotationY(g.yaw).setPosition(g.seat.x,0,g.seat.z).invert().multiply(toCabin)
   for(let k=1;k<40;k++){
     g.rising=k>20
     g.riseAt=g.rising?0:null
     g.settle=1-abs(k-20)/20
     g.p.lerpVectors(g.anchor,g.seat,sm(.09,.86,g.settle))
     g.p.y=0
     g.elapsed=.07
     update(g,0,player,0,1)
     assertGuestPose(g)
     if(g.settle>=.4 && k%2===0)checkLap(g)
     let lowest=1
     for(const [j,leg] of g.legs.entries()){
       leg[2].getWorldPosition(v).applyMatrix4(chairSpace)
       lowest=min(lowest,v.y-g.soles[j])
       if(k>=7 && k<=20)assert(abs(v.z-(j===g.i?.588:.5592))<.004,'Deck drift '+[g.i,k,j,v.z])
     }
     assert(abs(lowest)<.012,'Deck foot contact '+[g.i,k,lowest])
     if(g.settle<.6)continue
     const m=g.mesh
     g.body.updateWorldMatrix(true,true)
     m.updateMatrixWorld()
     frame.multiplyMatrices(chairSpace,m.matrixWorld)
     let gap=1
     const palms=[1,1]
     for(let id=0;id<m.geometry.attributes.position.count;id++){
       m.getVertexPosition(id,v).applyMatrix4(frame)
       if(abs(v.x)<.294 && v.z>-.22 && v.z<.34)gap=min(gap,v.y-.34-.22*v.z)
       if(abs(v.x)>.304 && abs(v.x)<.44 && v.z>-.486 && v.z<.354){
         assert(v.y>.60 || v.y<.568,'Armrest intersection '+[g.i,k,id])
         const bone=m.skeleton.bones[m.geometry.attributes.skinIndex.getX(id)]
         if(bone.name.endsWith('Hand')){
           const side=v.x<0?1:0
           palms[side]=min(palms[side],v.y-.60)
         }
       }
     }
     if(k>=14 && k<=16 || k>=24 && k<=26)
       assert(palms.every(d=>d>0 && d<.009),'Unsupported palm on patio '+[g.i,k,...palms])
     assert(gap>-.005 && (k!==20 || gap<.009),'Sloped seat contact '+[g.i,k,gap])
   }
   g.rising=false
   g.riseAt=null
   g.p.copy(g.seat);g.p.y=0
   g.settle=1
 }
 partyProgress(false,false,target)
 const bun=guests[1].hair.locks[10]
 let startleSwing=0
 for(let k=0;k<60;k++){
   clock+=1/60
   U.tm.value=clock
   for(const g of guests.slice(0,2))update(g,1/60,player,0,1)
   if(k%10===0)for(const g of guests.slice(0,2))checkLap(g,[!(g.i && g.flinch>.1),true])
   if(guests[1].awe>0)startleSwing=max(startleSwing,bun.bone.quaternion.angleTo(bun.rest))
   if(k===0)assert(guests.slice(0,2).every(g=>g.lookPoint.distanceTo(target)<.001))
   if(k===16)assert(guests[1].flinch>guests[0].flinch+.5)
 }
 for(const g of guests.slice(0,2)){
   assertGuestPose(g)
   const forward=new T.Vector3(0,0,1).applyMatrix3(g.mesh.userData.headAxes)
   assert(forward.angleTo(target.clone().sub(g.eyePosition))<.13)
   assert(g.lookPoint.distanceTo(target)<.001 && g.mesh.userData.expression.value.z<0)
 }
 assert(startleSwing>.04 && startleSwing<.228)
 assert(guests[1].mesh.userData.affect.value.x>.1)
 const glances=[0,0],braced=[0,0]
 for(let k=0;k<200;k++){
   U.tm.value=clock+=1/60
   target.y=8+3*sin(k*.024)
   for(const g of guests.slice(0,2)){
     update(g,1/60,player,0,1)
     glances[g.i]=max(glances[g.i],g.peer)
     if(k%30===0 || g.reseat===1 && !braced[g.i]){
       checkLap(g,[!(g.i && g.flinch>.1),true])
       if(g.reseat===1)braced[g.i]++
     }
   }
 }
 for(const g of guests.slice(0,2)){
   assert(braced[g.i]>0,'Guest never rested a hand on the armrest')
   assert(glances[g.i]>.74 && g.peer<.01)
   assert(g.lookPoint.distanceTo(target)<.09)
   assert(new T.Vector3(0,0,1).applyMatrix3(g.mesh.userData.headAxes)
     .angleTo(target.clone().sub(g.eyePosition))<.15)
 }
 resetFamily()
 assert(guests.every(g=>!g.awe && !g.hands && !g.anger && !g.delight))
 console.log('Hand contact, dining skin clearance, sofa loading, staggered mountain gaze and recovery passed')
 return
}
if(scenario.table){
 const pair=guests.slice(0,2),player=point(5,-2),dt=1/60
 frustum.intersectsSphere=()=>true
 camera.position.copy(world(-6.95,1.55,-3.31))
 for(const g of pair){
   g.p.copy(g.seat);g.p.y=g.anchor.y=.021
   g.yaw=-g.side*PI/2
   g.playerCheck=Infinity
   Object.assign(g.meal,{food:8,wine:4,t:-1,plateCenter:new T.Vector3(0,.821,.59),
     glassCenter:new T.Vector3(-.211,.786,.72),
     frame:new T.Matrix4().makeRotationY(g.yaw).setPosition(g.seat.x,0,g.seat.z).premultiply(cabinFrame)})
 }
 function frames(n){
   for(let k=0;k<n;k++){
     clock+=dt
     for(const g of pair){
       update(g,dt,player,0,1)
       assertGuestPose(g)
     }
   }
 }
 function start(g,id){
   const v=g.voice,at=clock
   g.talking=id
   const track=Buffer.from(speech[id],'base64'),keys=Buffer.from(delivery[id],'base64')
   g.sample=()=>{
     v.seconds=clock-at
     const key=v.seconds*50
     return sampleSpeech(v,track,keys,4*Math.floor(key),key%1)
   }
 }
 frames(50)
 for(const g of pair){
   const m=g.meal,a=g.social.table,partner=pair[1-g.i]
   for(const wine of [false,true]){
     const item=wine?'glass':'plate',id=(wine?25:12)+g.i
     const target=(wine?m.glassCenter:m.plateCenter).clone().applyMatrix4(m.frame)
     if(wine)target.y+=.126
     let first
     for(let turn=1;turn<=3;turn++){
       m.checkUntil=clock+.48;m.checkItem=item
       frames(26)
       assert(g.lookPoint.distanceTo(target)<.001 && g.scanPitch<-.12,'Refill target before voice')
       start(g,id)
       frames(40)
       assert(g.lookPoint.distanceTo(camera.position)<.001 && g.focusWeight===1)
       assert(partner.lookPoint.distanceTo(g.eyePosition)<.042)
       assert.equal(wine?a.wine:a.food,turn)
       assert(a.offer>.25 && a.lift>0)
       checkLap(g,g.i?[true,false]:[false,true])
       if(turn===1)first=g.mesh.userData.expression.value.x
       if(turn===3){
         assert(a.strain>.35 && g.mesh.userData.expression.value.x<first-.09)
         if(wine)m.pours=1
         else m.newFood=true
         frames(26)
         assert.equal(wine?a.wine:a.food,0)
         assert(a.thanks>.9 && a.strain<.06)
         assert(g.lookPoint.distanceTo(camera.position)<.001)
         assert(g.mesh.userData.expression.value.x>.25)
       }
       g.talking=null
       frames(turn===3?121:37)
     }
     assert.equal(a.thanks,0,'No repeated thanks from a pending serving')
   }
 }
 start(pair[0],10)
 let aside=false
 for(let k=0;k<310;k++){
   frames(1)
   for(const g of pair){
     assert(!g.social.rest.look,'Quiet looks must yield to the line')
     if(g.social.rest.aside>.9)aside=true
   }
 }
 assert(aside,'Brief gaze aversion during conversation')
 assert(pair[1].social.table.delight>.15)
 pair[0].talking=null
 frames(20)
 const seen=pair.map(()=>new Set()),streak=[0,0],smile=[0,0],arch=[0,0]
 let distinct=0
 for(let k=0;k<60*36;k++){
   frames(1)
   if(pair[0].social.rest.look!==pair[1].social.rest.look)distinct++
   for(const g of pair){
     const r=g.social.rest,i=g.i
     seen[i].add(r.look)
     const eyeContact=g.lookPoint.distanceToSquared(pair[1-i].eyePosition)<.0025
     streak[i]=eyeContact?streak[i]+1:0
     assert(streak[i]<120,'Unbroken staring at dinner')
     if(r.sharedAt>0){
       smile[i]=max(smile[i],r.soften)
       arch[i]=max(arch[i],r.arch)
     }
   }
 }
 assert(distinct>60*18,'Independent gaze timing')
 for(const {i} of pair){
   for(const look of ['plate','glass','fork','partner'])assert(seen[i].has(look),'Missing gaze at '+look)
   assert(seen[i].has('room') || seen[i].has('candle'))
   assert(smile[i]>.14 && arch[i]>.16,'No silent exchange')
 }
 resetFamily()
 for(const g of guests.slice(0,2)){
   const r=g.social.rest
   assert(!r.look && !r.replyAt && !r.arch && !r.soften && !r.ease)
   const a=g.social.table
   assert.equal(a.food+a.wine+a.pours+a.strain+a.thanks+a.delight,0)
   assert(!a.plated && !a.subject)
 }
 console.log('Recorded dinner lines, anticipatory looks, independent requests, serving, listening and reset passed')
 return
}
if(scenario.social){
 const [a,b]=guests
 const player=point(5,-2),dt=1/60
 frustum.intersectsSphere=()=>true
 for(const g of [a,b]){
   g.p.copy(g.seat);g.p.y=g.anchor.y=.021
   g.yaw=-g.side*PI/2
   g.playerCheck=Infinity
 }
 const tick=()=>{
   clock+=dt
   for(const g of [a,b]){
     update(g,dt,player,0,1)
     assertGuestPose(g)
     assert(Number.isFinite(g.mesh.userData.nuance.lengthSq()))
   }
 }
 camera.position.copy(world(-6.95,1.56,-.1))
 for(let n=0;n<20;n++)tick()
 assert(!a.social.near && !b.social.near)
 camera.position.copy(world(-6.95,1.52,-3.35))
 for(let n=0;n<36;n++)tick()
 for(const g of [a,b]){
   assert(g.social.near && g.social.curiosity>.35)
   assert(g.lookPoint.distanceTo(camera.position)<.001)
 }
 assert.notEqual(a.social.notice,b.social.notice)
 const initial=a.social.notice
 for(let n=0;n<240;n++)tick()
 assert.equal(a.social.notice,initial,'A stationary player must not keep triggering interest')
 assert(a.social.curiosity<.01)
 const item=world(-6.95,.89,-4.02)
 noticeUse(new T.Vector4(item.x,item.y,item.z,1))
 for(let n=0;n<18;n++)tick()
 assert(a.lookPoint.distanceTo(item)<.001 && b.lookPoint.distanceTo(item)<.001)
 for(let n=0;n<35;n++)tick()
 assert(a.lookPoint.distanceTo(camera.position)<.001)
 const wall={x:(a.p.x-6.95)*.5,z:-3.9,w:.08,d:1,low:0,hi:2.7}
 obstacles.push(wall)
 assert(!canNotice(a,camera.position))
 obstacles.pop()
 a.talking=8
 let response=0
 for(let n=0;n<53;n++){
   a.voice.art.w=n<24?.89:.03
   tick()
   if(n>0)assert(b.lookPoint.distanceTo(a.eyePosition)<.04)
   if(n<24)assert.equal(b.social.reaction,0)
   response=max(response,b.social.reaction)
 }
 assert(response>.63 && b.social.warmth>.1)
 assert(b.mesh.userData.expression.value.x>.04 && b.social.mirth>.035)
 a.talking=null
 b.talking=27
 for(let n=0;n<38;n++){b.voice.art.w=.9;tick()}
 assert(a.social.warmth<-.25)
 assert(a.mesh.userData.nuance.y>.04)
 b.talking=null
 // Play both sides of the argument on the seated rigs using the actual
 // recording curves, including the transition into the departure state.
 const [man,woman]=guests
 man.danceAt=clock-45
 camera.position.copy(world(-6.95,1.52,-3.35))
 const v=man.voice
 const track=Buffer.from(speech[27],'base64'),keys=Buffer.from(delivery[27],'base64')
 man.talking=27
 let inhale=0,look=0,hand=0,firstBrow=0,lateBrow=0,peakTension=0
 for(let n=0;n<266;n++){
   v.seconds=n/60
   const key=v.seconds*50
   v.art.setScalar(0)
   man.sample=()=>sampleSpeech(v,track,keys,4*Math.floor(key),key%1)
   tick()
   if(n<40){
     inhale=max(inhale,woman.social.shock)
     firstBrow=max(firstBrow,man.mesh.userData.expression.value.y)
   }
   if(n>120){
     lateBrow=min(lateBrow,man.mesh.userData.expression.value.y)
     peakTension=max(peakTension,man.mesh.userData.muscles.w)
   }
   if(n===89)checkLap(man,[true,false])
   if(n===124)assert(woman.lookPoint.distanceTo(camera.position)<.09)
   if(n===193)assert(woman.lookPoint.distanceTo(man.eyePosition)<.05)
   hand=max(hand,man.social.gesture)
   look=max(look,woman.social.seek)
   if(v.press.value>=.8){
     const gap=man.mesh.userData.mouth.aperture
     assert.equal(gap.x+gap.y,0)
   }
 }
 assert(inhale>.6 && look>.83 && hand>.54,'Missing startle, player glance or hand accent '+[inhale,look,hand])
 assert(firstBrow>.09 && lateBrow<-.55 && peakTension>.67,'Missing escalation '+[firstBrow,lateBrow,peakTension])
 man.talking=null
 man.sample=null
 for(const g of [man,woman]){g.farewell=true;g.watch='farewell';g.meal.departed=true}
 woman.talking=29
 for(let n=0;n<60;n++){
   woman.voice.art.w=n<20?.86:.06
   tick()
 }
 assert(man.social.heard===29 && man.anger>.67 && man.mesh.userData.expression.value.x<-.25)
 assert(woman.social.upset>.4 && woman.mesh.userData.nuance.y>.16)
 assert(man.mesh.userData.affect.value.z>.23)
 console.log('Outburst articulation, listener response, gesture and sustained anger passed')
 resetFamily()
 for(const g of guests.slice(0,2)){
   assert.equal(g.social.upset+g.social.gesture+g.social.seek+g.social.mirth,0)
   assert.equal(g.mesh.userData.affect.value.lengthSq(),0)
   assert(g.social.until===0 && g.social.warmth===0 && g.social.reaction===0)
   assert.equal(g.mesh.userData.nuance.lengthSq(),0)
 }
 console.log('Approach, object attention, occlusion, speaker gaze, delayed reactions and social reset passed')
 return
}
if(scenario.eyes){
 assert(!guests[2].mesh.userData.lashes)
 for(const g of guests.slice(0,2)){
   const data=g.mesh.userData, lashes=data.lashes
   assert.equal(lashes.parent,g.head)
   const {geometry,material}=lashes, uniforms=material.uniforms
   assert(material.depthTest && !material.depthWrite && material.forceSinglePass)
   assert.equal(geometry.instanceCount,g.i?328:224)
   assert.equal(geometry.index.count,g.i?30:24)
   assert.equal(uniforms.surface.value.image.data.length,192*37)
   assert(!uniforms.surface.value.image.data.includes(255))
   for(const name of ['gaze','blink','lidFollow','expression','convergence'])assert.equal(uniforms[name],data[name])
   assert.equal(uniforms.muscles.value,data.muscles)
   assert(material.vertexShader.includes(lidContour) && material.vertexShader.includes(lidSkin))
   const {follicle,shape,profile}=geometry.attributes
   for(const side of [-1,1])for(const row of [-1,1]){
     let total=0,prior=-1
     for(let k=0;k<geometry.instanceCount;k++){
       if(follicle.getX(k)!==side || follicle.getZ(k)!==row)continue
       const x=follicle.getY(k)
       assert(x>prior && x<.96 && follicle.getW(k)>.2)
       assert(shape.getX(k)>0 && shape.getX(k)<(row>0?(g.i?13:9):(g.i?7:5)))
       assert(profile.getX(k)>.02 && profile.getX(k)<.13)
       prior=x
       total++
     }
     assert.equal(total,row>0?(g.i?112:76):(g.i?52:36))
   }
 }
 const data=guests[1].mesh.userData, lashes=data.lashes, uniforms=lashes.material.uniforms
 let closing=false,opening=false
 // Close detail is a single mipmapped resource, shared across both
 // adults and reused after a reset. The two vessel patterns differ.
 const atlas=eyeAtlas(),pixels=atlas.image.data
 assert.equal(eyeAtlas(),atlas)
 assert(atlas.generateMipmaps && pixels.byteLength<=131072)
 assert(pixels.some((b,j)=>j%4===2 && b!==pixels[j+1]))
 // Shared maps, with no hair on the open mouth, central cheeks
 // or eyes. The lifted edge must vary independently of pigmentation.
 const skinMaps=await facialMaps()
 assert.equal(await facialMaps(),skinMaps)
 const {fibres,patch,regions}=skinMaps
 assert(fibres.generateMipmaps && patch.generateMipmaps && regions.generateMipmaps)
 assert.equal(fibres.format,T.RGFormat)
 assert.equal(patch.format,T.RGBAFormat)
 assert.equal(regions.format,T.RGBAFormat)
 assert(fibres.image.data.byteLength+patch.image.data.byteLength+regions.image.data.byteLength<=1152*1024)
 const region=(x,y,c)=>regions.image.data[4*(128*y+x)+c]
 assert(region(5,62,1)<region(50,62,1),'Nose is less rough than cheek')
 assert(region(47,86,2)>region(47,62,2),'Brow ridge normal filter')
 assert(region(48,78,3)<region(48,58,3),'Protect eye material')
 function sampleArea(x,y){
   let count=0,lit=0
   for(let v=y-4;v<y+5;v++)for(let u=x-4;u<x+5;u++){
     const k=(v*1024+u)*2
     count+=fibres.image.data[k]
     lit+=fibres.image.data[k+1]
   }
   return count>lit && lit>0
 }
 for(const side of [-1,1]){
   assert(sampleArea(512+side*160,418),'Brow')
   assert(sampleArea(512+side*422,364),'Sideburn')
   assert(sampleArea(512+side*94,150),'Jaw')
   assert(!sampleArea(512+side*75,316),'Upper cheek clear')
 }
 assert(!sampleArea(512,228),'Lip seam clear')
 assert(patch.image.data.some((b,k)=>k%4===0 && b<94))
 assert(patch.image.data.some((b,k)=>k%4===1 && b>162))
 // Use the real head bind transforms and clips, with all actors forced into
 // the frustum to check the two floors in one simulation.
 camera.position.copy(world(-6.95,1.5,-3.25))
 television.position=world(.05,4.53,-7.562)
 frustum.intersectsSphere=()=>true
 const player=point(10,3), firstBlinks=new Set(), maxima=[0,0,0]
 const prev=guests.map(()=>new T.Vector2())
 const dt=scenario.dt
 guests[0].talking=0
 for(const g of guests){
   g.yaw=g.i===2?.43:-g.side*PI/2
   g.playerCheck=Infinity
 }
 for(let j=0;j<660;j++){
   clock+=dt
   for(const g of guests){
     update(g,dt,player,0,1)
     assertGuestPose(g)
     const u=g.mesh.userData
     if(!g.eyeTime)continue
     if(j%90===0 && g.i<2){
       // Direct world skinning must agree with the attached Three.js
       // transform for moving bones, including the rotated cabin frame.
       const mesh=g.mesh
       assert(mesh.material.userData.worldSkin)
       scene.updateMatrixWorld(true)
       const headIndex=mesh.skeleton.bones.indexOf(g.head)
       const m=new T.Matrix4().multiplyMatrices(g.head.matrixWorld,mesh.skeleton.boneInverses[headIndex])
       const local=mesh.bindMatrixInverse.clone().multiply(m).multiply(mesh.bindMatrix)
       const ordinary=mesh.matrixWorld.clone().multiply(local)
       assert(ordinary.elements.every((v,k)=>Math.abs(v-m.elements[k])<1e-6))
     }
     if(g.i<2){
       const lashes=u.lashes,uniforms=lashes.material.uniforms
       assert(lashes.visible)
       closing ||= uniforms.lag.value>.12
       opening ||= uniforms.lag.value<-.08
       assert(abs(uniforms.lag.value)<=1)
       // The bind-space centre of the lash patches must follow the
       // animated face through head turns, even with the model scaled.
       lashes.updateWorldMatrix(true,false)
       const root=(g.i?new T.Vector3(.3,66.85,-13.3):new T.Vector3(-.2,68.25,-24)).applyMatrix4(lashes.matrixWorld)
       assert(root.distanceTo(g.eyePosition)<.00001)
     }
     assert(abs(u.headAxes.determinant()-1)<.0001)
     assert(abs(u.gaze.value.x)<.0053 && abs(u.gaze.value.y)<.0035)
     assert(u.convergence.value>=0 && u.convergence.value<=.69)
     if(j>20)assert(u.gaze.value.distanceTo(prev[g.i])<.003)
     prev[g.i].copy(u.gaze.value)
     if(maxima[g.i]<.88 && g.blink.value>=.88)firstBlinks.add(j)
     maxima[g.i]=max(maxima[g.i],g.blink.value)
     if(j>20){
       const expected=g.i===2 ? television.position : guests[1-g.i].eyePosition
       assert(g.lookPoint.distanceTo(expected)<.035,'Eye target '+g.i)
     }
   }
 }
 assert(closing && opening)
 assert.equal(firstBlinks.size,3)
 // Simulate a stressed syllable and the listener's delayed reaction.
 const [man,woman]=guests
 man.talking=27
 man.voice.seconds=1.7
 man.voice.art.set(.57,0,.1,.9)
 for(let j=0;j<24;j++){
   clock+=dt
   for(const g of [man,woman])update(g,dt,player,0,1)
 }
 assert(man.mesh.userData.muscles.w>.25)
 assert(woman.followBeat>.1)
 man.talking=null
 for(let j=0;j<90;j++){
   clock+=dt
   for(const g of [man,woman])update(g,dt,player,0,1)
 }
 assert(man.mesh.userData.muscles.w<.001)
 assert(man.voice.art.lengthSq()===0)
 man.voice.art.setScalar(.5)
 man.mesh.userData.muscles.setScalar(.5)
 // Compare responses to a switch change using the same incident light
 // values the shadow system supplies. Dilation should lag constriction.
 for(const g of [man,woman]){
   const sample=g.mesh.material.userData.incident={fill:new T.Vector3(),local:new T.Vector3()}
   const {pupilRadius,convergence}=g.mesh.userData
   g.focusWeight=1
   g.lookPoint.set(0,0,.38).applyMatrix3(g.mesh.userData.headAxes).add(g.eyePosition)
   const step=()=>{
     clock+=dt
     expressionPose(g,dt,1)
     assert(pupilRadius.value>.27 && pupilRadius.value<=.51)
     assert(convergence.value>=0 && convergence.value<=1.02)
   }
   for(let j=0;j<150;j++)step()
   const near=convergence.value,dark=pupilRadius.value
   assert(near>.86 && dark>.44)
   sample.fill.setScalar(1.8)
   step()
   assert(pupilRadius.value<dark && pupilRadius.value>dark-.02)
   for(let j=0;j<90;j++)step()
   const bright=pupilRadius.value
   assert(bright<.31)
   sample.fill.setScalar(0)
   step()
   assert(pupilRadius.value>bright && pupilRadius.value<bright+.008)
   g.lookPoint.set(0,0,3).applyMatrix3(g.mesh.userData.headAxes).add(g.eyePosition)
   let partial=false,full=false
   for(let j=0;j<3600;j++){
     step()
     if(g.blink.value>.5 && g.blinkDepth<1)partial=true
     if(partial && g.blink.value>.91)full=true
   }
   assert(partial && full && convergence.value<near*.24)
   // The lids trail vertical pursuit, settle into alignment and reset
   // independently of the gesture and dialogue layers.
   const {gaze,lidFollow}=g.mesh.userData
   for(const sign of [-1,1]){
     g.lookPoint.set(.07,.3*sign,.62).applyMatrix3(g.mesh.userData.headAxes).add(g.eyePosition)
     const prior=lidFollow.value
     step()
     assert((gaze.value.y-lidFollow.value)*sign>0)
     assert((lidFollow.value-prior)*sign>0)
     for(let k=0;k<28;k++)step()
     assert(sign*lidFollow.value>.002)
     assert(abs(lidFollow.value-gaze.value.y)<.0002)
   }
   // No hidden facial work or stale lid offsets on returning to view.
   // At three metres the shorter male lashes have faded completely.
   // Test the actual render distance independently of facial animation LOD.
   const nearCamera=camera.position.clone()
   camera.position.copy(g.eyePosition)
   camera.position.z+=3
   expressionPose(g,dt,3)
   assert.equal(g.mesh.userData.lashes.visible,!!g.i)
   camera.position.copy(nearCamera)
   const prior=lidFollow.value
   expressionPose(g,dt,12)
   if(g.i<2)assert(!g.mesh.userData.lashes.visible && !g.mesh.userData.lashes.material.uniforms.lag.value)
   assert.equal(lidFollow.value,prior)
   expressionPose(g,dt,4.5)
   assert.equal(lidFollow.value,gaze.value.y)
 }
 // Restoring this session must clear temporary gaze and blink state.
 uniforms.lag.value=.61
 resetFamily()
 assert.equal(uniforms.lag.value,0)
 assert.equal(guests[1].mesh.userData.lashes,lashes)
 assert.equal(lashes.parent.children.filter(c=>c.name==='Eyelashes').length,1)
 for(const g of guests){
   assert.equal(g.mesh.userData.gaze.value.lengthSq(),0)
   assert.equal(g.mesh.userData.convergence.value,0)
   assert.equal(g.mesh.userData.pupilRadius.value,.38)
   assert.equal(g.mesh.userData.lidFollow.value,0)
   assert.equal(g.blink.value,0)
   assert.equal(g.voice.art.lengthSq(),0)
   assert.equal(g.voice.seconds,0)
   assert.equal(g.mesh.userData.muscles.lengthSq(),0)
 }
 console.log('Eye targets, near focus, pupil response, blink timing, lash binding, LOD and reset passed')
 return
}
const dt=scenario.dt,player=point(-2.7,-.65)
camera.position.copy(world(player.x,1.65,player.z))
camera.lookAt(world(1,1,-1))
const reactionsSeen=[0,0,0]
const danceRange=guests.map(()=>new T.Box3())
const armHistory=new Map()
let marchSpeed=0,scowl=false,clenched=false,boyStopped=false,sharedLook=false
function checkDance(g){
 const i=g.i
 if(!g.body.visible || !(g.hands || g.march))return
 for(const arm of g.performArms){
   const q=arm[2].quaternion
   // Local Y runs from wrist to knuckles. Check both the deviation
   // from the forearm and the remaining axial twist, ignoring q's sign.
   const tilt=2*Math.asin(Math.hypot(q.x,q.z))
   const twist=2*atan2(abs(q.y),abs(q.w))
   assert(tilt<(g.tap?.82:.59) && twist<.76,'Wrist '+[i,g.watch,tilt,twist])
   for(const bone of arm){
     const last=armHistory.get(bone)
     if(last && last.version+1===g.poseVersion && clock-last.time<.045)
       assert(last.q.angleTo(bone.quaternion)<.59,'Abrupt rotation '+[i,bone.name,clock,last.q.angleTo(bone.quaternion)])
     armHistory.set(bone,{q:bone.quaternion.clone(),time:clock,version:g.poseVersion})
   }
 }
 if(g.watch==='speaker' && g.gait>.7){
   marchSpeed=max(marchSpeed,g.speed)
   const face=g.mesh.userData.expression.value
   scowl ||= face.x<-.48 && face.y<-.61 && g.mesh.userData.affect.value.z>.48 && g.lookPoint.distanceTo(instrument)<.02
   clenched ||= g.performArms.every((arm,j)=>g.digits[j][7].bone.quaternion.x>.54)
 }
 if(i===2 && g.surprise>.55 && g.dismay>.2)boyStopped=true
 if(i===1 && g.watch==='watch' && party.dancing())
   sharedLook ||= g.lookPoint.distanceTo(guests[0].eyePosition)<.08 || g.lookPoint.distanceTo(guests[2].eyePosition)<.08
}
let caughtBeat=false,question=false,watchedA9=false,watchedMan=false
let slide=0,start,off=false,watched=false,closest=10
partyProgress(true,false)
await scenario.ready
assert.equal(party.state,'WAITING_FOR_TROLL')
for(let frame=0;frame<140/dt;frame++){
 finishReply?.();await Promise.resolve()
 partyProgress(true,true)
 if(scenario.block)player.set(clock>scenario.until?-2.7:scenario.block[0],0,clock>scenario.until?-.65:scenario.block[1])
 const door=advanceFamily(dt,player,0,slide,clock>204&&clock<207?point(2.95,15):null,null)
 slide=clamp(slide+dt*(door?2.9:-1.85))
 guests.forEach(assertGuestPose)
 const now=party.state
 if(scenario.sleep && now==='DANCING'){
   const actors=movingFamily(),count=events.length
   endVisit()
   familyProgress(true)
   partyProgress(true,true)
   assert(!movingFamily()&&!speakerLocked()&&!advanceFamily(dt,player,0,slide))
   assert(actors.every(g=>!g.active && (!g.body.visible || g.santa)))
   assert(actors.slice(0,2).every(g=>g.meal.departed))
   assert.equal(events.length,count)
   return
 }
 if(now==='LEAVING')assert(speakerLocked())
 const woman=guests[1]
 if(woman.stopAt!=null && woman.watch==='watch' && woman.body.visible){
   const elapsed=clock-woman.stopAt
   if(elapsed>.08 && elapsed<.39){
     caughtBeat ||= woman.sway>.1 && woman.surprise>.4
     watchedA9 ||= woman.lookPoint.distanceTo(instrument)<.001
   }
   if(woman.protest>.9){
     question ||= woman.dismay>.55 && woman.hands>.9
     if(party.stoppedByMan)watchedMan ||= woman.lookPoint.distanceTo(guests[0].eyePosition)<.02
     else assert(woman.lookPoint.distanceTo(instrument)<.001)
   }
 }
 for(let i=0;i<3;i++){
   const guest=guests[i]
   checkDance(guest)
   if(!(guest.sway>.9 && guest.watch==='watch' && guest.body.visible && party.dancing()))continue
   assert(abs(guest.musicBeat-(speakerTime()-.12)*128/60)<.01)
   danceRange[i].expandByPoint(guest.model.position)
   if(guest.rest>.999)for(let j=0;j<2;j++){
     const foot=guest.body.worldToLocal(guest.legs[j][2].getWorldPosition(new T.Vector3()))
     const neutral=new T.Vector3((j?-.135:.135)*guest.scale,guest.soles[j],(j?-.06:.06)*guest.scale)
     assert(foot.distanceTo(neutral)<.006,'dance foot drift '+foot.distanceTo(neutral))
   }
 }
 if(guests[0].tap>=.68 && guests[0].tap<.76){
   const wrist=guests[0].meal.arms[1].joints[2].getWorldPosition(new T.Vector3())
   assert(wrist.distanceTo(world(3.90,1.20,-.86))<.14)
   const finger=guests[0].model.getObjectByName('RightHandIndex3').getWorldPosition(new T.Vector3())
   assert(finger.distanceTo(world(4,1.20,-.92))<.07)
 }
 if(scenario.exitBlock && now==='LEAVING')player.set(3.7,0,5)
 if(party.dancing()){
   start??=clock
   for(const g of guests)reactionsSeen[g.i]=max(reactionsSeen[g.i],g.hands*(g.i?g.delight:g.anger))
 }
 if(guests.every(g=>g.watch==='watch'||g.watch==='speaker'))watched=true
 const actors=movingFamily()
 if((scenario.duration===38 && party.dancing()) || (now==='LEAVING' && actors[3]?.blend<1)){
  const g=actors[3], age=clock-start
  const dance=(age+1e-7)%23<8
  assert.equal(g.action,now==='LEAVING'?0:dance?1:2)
  // Check the lowest point of the whole skin against the sampled support
  // vertices during each crossfade, and over a complete spin.
  if(now==='LEAVING' || age<.55 || (age>7.99&&age<9.6) || (age>22.99&&age<23.55)){
   let minY=Infinity
   const v=new T.Vector3()
   for(let j=0;j<g.high.attributes.position.count;j++)minY=min(minY,g.mesh.getVertexPosition(j,v).y)
   assert(abs(minY+g.model.position.y)<.03,'ground error '+(minY+g.model.position.y)+' at '+age)
  }
 }
 for(const a of actors)for(const b of actors)if(a!==b&&abs(a.p.y-b.p.y)<1.2)closest=min(closest,distance(a.p,b.p))
 const interrupt=scenario.duringReach ? guests[0].tap>.45 :
   scenario.early ? now===scenario.early : clock-start>=scenario.duration
 if(!off && speakerOn && interrupt){
   off=true;speakerOn=false;speakerStops++
   if(scenario.restart)assert(party.locked)
 }
 if(now==='COMPLETED'&&guests.every(g=>g.settle===1&&!g.watch))break
}
console.log(scenario.duration??scenario.early,party.state,closest); if(party.state!=='COMPLETED'||guests.some(g=>g.settle!==1))console.log(events, movingFamily().map(g=>[g.watch,g.settle,g.p.toArray(),g.route.length]))
assert.equal(party.state,'COMPLETED')
assert(!speakerLocked())
if(scenario.early||start+scenario.duration<events[0][0]+25)assert(!events.some(e=>e[1]===35))
if(scenario.restart || scenario.duringReach)assert.equal(events.filter(e=>e[1]===35).length,1)
if(scenario.duringReach)assert(off && speakerStops===1 && !party.stoppedByMan && !guests[0].tap)
assert(guests.every(g=>g.settle===1&&!g.watch&&distance(g.p,g.seat)<.01))
assert(closest>.50)
assert.equal(starts,scenario.on?0:1)
assert.deepEqual(events.filter(e=>e[1]===22).map(e=>e[2]),[[3]])
if(scenario.early==='ENTERING_CABIN')assert.equal(events.length,1)
partyProgress(true,true)
assert.equal(party.state,'COMPLETED')
if(scenario.duration<9 || scenario.early)assert(!events.some(e=>e[1]===23))
if(party.exited)assert.deepEqual(events.filter(e=>e[1]===32).map(e=>e[2]),[[0,1]])
if(scenario.duration>24){
 assert(watched && !off && party.stoppedByMan)
 assert(caughtBeat && question && watchedA9 && watchedMan,'missing stop reaction '+[caughtBeat,question,watchedA9,watchedMan])
 assert(marchSpeed>1.72 && marchSpeed<1.91 && heavySteps>=5 && scowl && clenched,
   'March '+[marchSpeed,heavySteps,scowl,clenched])
 assert(boyStopped && sharedLook,'Missing dance reaction '+[boyStopped,sharedLook])
 for(const range of danceRange){
   const span=range.getSize(new T.Vector3())
   assert(span.x>(range===danceRange[2]?.028:.06) && span.y>.025,'weight shift '+span.toArray())
 }
 assert(reactionsSeen.every(v=>v>.5),String(reactionsSeen))
 assert(guests[0].anger>.4 && guests.every(g=>g.hands<.01))
 assert.equal(speakerStops,1)
 assert(!speakerOn && !party.locked)
 const cue=events.find(e=>e[1]===35)
 assert(abs(cue[0]-events[0][0]-25)<dt*1.1)
 assert.deepEqual(events.find(e=>e[1]===23)[2],[2,1])
 assert.deepEqual(events.map(e=>e[1]),[18,20,19,23,35,22,32])
 assert.deepEqual(events[1][2],[0,1])
 assert(abs(events[2][0]-start-8)<dt*1.1)
}
if(scenario.duration===38){
 outOfWine=true
 const peak=[0,0]
 let startled=false,turned=false,resumed=false
 camera.lookAt(world(0,1,-10))
 for(let k=0;k<3000;k++){
   finishLine?.()
   const man=guests[0]
   if(man.talking===38){
     man.voice.seconds=clock-events.at(-1)[0]
     startled ||= guests[1].social.shock>.35
     turned ||= man.social.retort>.5 && man.playerFocus>.7
     resumed ||= man.voice.seconds>3 && man.playerFocus<.1 && man.speed>0
   }
   if(k===180)player.set(0,0,0)
   if(k===1050)player.set(-2.7,0,-.65)
   if(k===900){
     camera.position.set(0,2,0)
     camera.lookAt(4,1,20)
   }
   if(k===1900){
     assert(guests.every(g=>g.active && g.p.z>32))
     camera.lookAt(0,1,-20)
   }
   const door=advanceFamily(dt,player,0,slide,null,null)
   guests.forEach(assertGuestPose)
   for(const g of guests.slice(0,2)){
     if(g.leaving)peak[g.i]=max(peak[g.i],g.speed)
     assert(Number.isFinite(g.yaw+g.travel+g.model.position.x))
   }
   slide=clamp(slide+dt*(door?2.9:-1.85))
   await Promise.resolve()
   if(guests.every(g=>g.gone))break
 }
 if(!guests.every(g=>g.gone))console.log(events.slice(-5),guests.map(g=>[g.p.toArray(),g.route.length,g.watch,g.wait,g.inside]))
 for(const speed of peak)assert(speed>1.26*1.15 && speed<=1.26*1.17+.0001)
 assert(startled && turned && resumed,String([startled,turned,resumed]))
 assert.deepEqual(events.slice(-8).map(e=>e[1]),[27,28,29,30,31,37,36,38])
 assert(guests.every(g=>g.gone))
 assert(guests[0].anger>.65 && guests[1].social.upset>.4)
}
if(scenario.duration===38){
  for(let j=0;j<10;j++)advanceFamily(dt,player,0,slide,null,null)
  await Promise.resolve()
}
assert.equal(titles,scenario.duration===38?1:0)
resetFamily()
assert.equal(cancelled,titles)
assert(!party.stoppedByMan && guests.every(g=>!g.hands && !g.sway && !g.stopAt && !g.dismay && !g.march && !g.marchAt))
assert.equal(party.state,'WAITING_FOR_TROLL')
`,
)
for (const scenario of [
  {entry:true},
  {dining:true},
  {hair:true},
  {table:true},
  {social:true},
  {legs:true},
  {seats:true},
  {dt:1/60,eyes:true},
  {dt:1/30,on:true,sleep:true},
  { dt: 1 / 30, on: true, duration: 1 },
  { dt: 1 / 30, on: true, duration: 6 },
  { dt: 1 / 30, on: true, duration: 4, block: [0, 0], until: 224 },
  { dt: 1 / 30, on: true, duration: 8.25, block: [1.37, -1.12], until: 230 },
  { dt: 0.04, on: true, duration: 20, block: [-1.6, -1.76], until: 257 },
  { dt: 1 / 60, on: false, duringReach:true },
  { dt: 1 / 30, on: false, duration: 38 },
  { dt: .04, on: true, duration: 40 },
  { dt: 0.04, on: true, duration: 20, restart: true },
  { dt: 1 / 60, on: true, early: 'WALKING_TO_SPEAKER' },
  { dt: 1 / 30, on: true, early: 'ENTERING_CABIN' },
  { dt: 1 / 30, on: true, duration: 10, exitBlock: true },
]) {
  events.length = 0
  scenario.ready = new Promise((r) => (ready = r))
  await simulate(T, GLTFLoader, MeshoptDecoder, fs, assert, obstacles, events, scenario)
}
