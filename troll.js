import { trackHeight } from './guest-prints.js'
import { mountainBreath } from "./sound.js"
import { trollShadow } from "./troll-shadow.js"
// Distant, non-colliding encounter. The only time source is the dinner cycle.
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { camera, gl, scene, U } from './main.js'

// Aligned with the gap beneath the mountain saddle from the patio. Coordinates are
// in world space, independent of the rotated cabin and its collision grid.
const origin = new T.Vector3(-41.61559, -11.25, 21.14802)
// Retain a world-space reference even when the player looks away and
// the troll mixer is culled. The guests can still see the mountain.
const facePoint = origin.clone().add(new T.Vector3(0,19,0))
let revealed=false
export function gazeTarget(){return revealed && spawnTime!==undefined && retreatAt===undefined ? facePoint : null}
const size = 11.39
const center = origin.clone().add(new T.Vector3(0, .925 * size, 0))
const bounds = new T.Sphere(center, 15.6)
const crouchBounds = new T.Sphere(center.clone(),bounds.radius)
const clip = new T.Matrix4(), frustum = new T.Frustum()
const vertex = `
#include <skinning_pars_vertex>
attribute vec4 joints_1, weights_1;
attribute float footing;
varying vec3 wp, wn;
varying vec2 tex;
void main(){
  #include <skinbase_vertex>
  // GLTFLoader normalizes the first four influences independently. Restore
  // their share before blending the remaining nonzero weights in this rig.
  mat4 pose=boneMatX*skinWeight.x+boneMatY*skinWeight.y+boneMatZ*skinWeight.z+boneMatW*skinWeight.w;
  pose*=1.-dot(weights_1,vec4(1.));
  for(int i=0;i<4;i++)if(weights_1[i]>0.)pose+=weights_1[i]*getBoneMatrix(joints_1[i]);
  mat4 frame=modelMatrix*bindMatrixInverse*pose*bindMatrix;
  wp=(frame*vec4(position,1.)).xyz;
  wp.y+=footing/24.;
  wn=mat3(frame)*normal;
  tex=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const fragment = `
uniform sampler2D stone,relief,orm,weather;
uniform vec3 solar,skyRatio,sunTint;
varying vec3 wp,wn;
varying vec2 tex;
${trollShadow}
void main(){
  vec3 n=normalize(wn),v=normalize(cameraPosition-wp);
  vec3 dx=dFdx(wp),dy=dFdy(wp);
  vec2 a=dFdx(tex),b=dFdy(tex);
  vec3 r=cross(dy,n),s=cross(n,dx);
  vec3 t=r*a.x+s*b.x,u=r*a.y+s*b.y;
  float k=inversesqrt(max(1.e-22,max(dot(t,t),dot(u,u))));
  vec3 detail=texture2D(relief,tex).xyz*2.-1.;
  vec3 N=normalize(detail.z*n+k*(detail.x*t+detail.y*u));
  vec3 base=texture2D(stone,tex).rgb;
  vec2 rm=texture2D(orm,tex).gb;
  float rough=clamp(rm.x,.32,1.);
  vec3 halfDir=normalize(v+solar);
  float nh=max(0.,dot(N,halfDir)),nl=max(0.,dot(N,solar));
  float alpha=rough*rough;
  float denom=nh*nh*(alpha*alpha-1.)+1.;
  float spec=alpha*alpha/(3.14159*denom*denom+.001);
  vec3 F=mix(vec3(.04),base,rm.y);
  F+=(1.-F)*pow(1.-max(0.,dot(halfDir,v)),5.);
  // The broad sky fills the shadow side. Keep the narrow silver edge
  // on the moon-facing contours, independent of the fine normal texels.
  float sky=.176+.106*N.y;
  float edge=1.-clamp(dot(n,v),0.,1.);
  float facing=dot(n,solar);
  float cloud=texture2D(weather,(wp.xz-wp.y*vec2(-.52,-1.)/.322)/5600.+.5).r;
  float lit=trollVisibility(wp+n*.075);
  float key=mix(.35,1.,cloud)*lit;
  float rim=edge*edge*edge*smoothstep(-.22,.72,facing);
  vec3 ambient=skyRatio*(base*sky+F*.115*edge*edge);
  float diffuse=nl*smoothstep(-.19,.25,facing);
  vec3 direct=sunTint*key*(2.82*base*(1.-rm.y)*diffuse+nl*spec*F+
                          rim*(.083+.28*base)*(1.3-.5*rough));
  gl_FragColor=vec4(ambient+direct,1.);
}`

// One batch of soft puffs. Each takes its own copy of the mouth pose
// at emission so the drifting cloud doesn't turn with the head.
function coldBreath(model){
  const head=model.getObjectByName('Head')
  const count=9, geometry=new T.PlaneGeometry(2,2)
  const vapor=new T.InstancedMesh(geometry,new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{noise3:U.noise3,skyRatio:U.skyRatio,sunTint:U.sunTint,trollFade:U.trollFade},
    vertexShader:`
      varying vec2 st;
      varying float age,seed;
      void main(){
        age=instanceMatrix[0].x;
        seed=instanceMatrix[1].x;
        st=position.xy;
        vec4 eyePos=viewMatrix*instanceMatrix[3];
        eyePos.xy+=st*vec2(1.18,.91)*(.38+2.35*age);
        gl_Position=projectionMatrix*eyePos;
      }`,
    fragmentShader:`
      uniform sampler3D noise3;
      uniform vec3 skyRatio,sunTint;
      uniform float trollFade;
      varying vec2 st;
      varying float age,seed;
      void main(){
        vec3 uv=vec3(st*.23+vec2(seed,-.19*age),seed+.27*age);
        float billow=texture(noise3,uv).r+.34*texture(noise3,uv*2.7).r;
        float density=1.-smoothstep(.04,1.,dot(st,st)+.43*(.65-billow));
        float fade=smoothstep(0.,.11,age)*(1.-smoothstep(.23,1.,age));
        gl_FragColor=vec4(.62*skyRatio+.82*sunTint,trollFade*.19*density*fade*(.39+billow));
      }`
  }),count)
  vapor.name='Troll condensation'
  vapor.frustumCulled=false
  vapor.renderOrder=-99
  vapor.visible=false
  vapor.instanceMatrix.setUsage(T.DynamicDrawUsage)
  model.add(vapor)
  const starts=Array.from({length:count},()=>({mouth:new T.Vector3(),dir:new T.Vector3()}))
  const p=new T.Vector3(),matrix=new T.Matrix4()
  return {vapor,update(t,visible){
    vapor.visible=false
    if(!visible){
      for(const puff of starts)puff.cycle=undefined
      return
    }
    const cycle=Math.floor(t/5.8), phase=t-cycle*5.8
    vapor.count=0
    for(let i=0;i<count;i++){
      const age=(phase-i*.17)/(2.58+.23*Math.sin(i+cycle))
      if(age<0||age>=1)continue
      const puff=starts[i]
      if(puff.cycle!==cycle){
        puff.cycle=cycle
        puff.mouth.set(.007,-.144,.475).applyMatrix4(head.matrixWorld)
        puff.dir.set(-.025,.074,1).transformDirection(head.matrixWorld)
      }
      const seed=i*.73+cycle*.39
      p.copy(puff.mouth).addScaledVector(puff.dir,4.8*age*(2-age))
      p.x+=age*(2.35+.67*Math.sin(seed*5))
      p.y+=age*(2.9*age-.87+.46*Math.cos(seed*7))
      matrix.setPosition(p)
      matrix.elements[0]=age
      matrix.elements[4]=seed
      vapor.setMatrixAt(vapor.count++,matrix)
    }
    vapor.visible=vapor.count>0
    if(vapor.visible)vapor.instanceMatrix.needsUpdate=true
  }}
}

async function prepare(){
  const manager=new T.LoadingManager().setURLModifier(url=>resources[url]||url)
  const basis=new KTX2Loader(manager).setWorkerLimit(1).detectSupport(gl)
  const loader=new GLTFLoader(manager).setKTX2Loader(basis).setMeshoptDecoder(MeshoptDecoder)
  const [{scene:model,animations},bytes]=await Promise.all([
    loader.loadAsync('troll.glb').finally(()=>basis.dispose()),
    fetch(resources['troll.lod']).then(r=>r.arrayBuffer())
  ])
  const mesh=model.getObjectByProperty('isSkinnedMesh',true)
  const mixer=new T.AnimationMixer(model)
  mixer.clipAction(animations[0]).play()
  mixer.update(0)
  model.position.copy(origin)
  model.rotation.y=2.32
  model.scale.setScalar(size)
  model.updateMatrixWorld(true)
  const high=mesh.geometry, low=new T.BufferGeometry()
  const indices=new Uint32Array(new DataView(bytes).getUint32(0,true))
  // The LOD stream ends with a signed byte per shared vertex. These
  // snow offsets (1/24 m) were sampled on the terrain triangles in the idle pose.
  const feet=bytes.byteLength-high.attributes.position.count
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(indices.buffer),indices.length,4,new Uint8Array(bytes,4,feet-4))
  low.setIndex(new T.BufferAttribute(new Uint16Array(indices),1))
  high.setAttribute('footing',new T.BufferAttribute(new Int8Array(bytes,feet),1))
  for(const [name,attr] of Object.entries(high.attributes))low.setAttribute(name,attr)
  const original=mesh.material
  const material=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,transparent:true,
    uniforms:{...U,stone:{value:original.map},relief:{value:original.normalMap},orm:{value:original.roughnessMap}}
  })
  mesh.material=material
  original.dispose()
  mesh.renderOrder=-100
  mesh.frustumCulled=false // Conservative animated sphere tested before the mixer.
  const breath=coldBreath(model)
  model.visible=false
  const caster=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',side:T.DoubleSide,colorWrite:false})
  // Prepare both programs while the model is detached from the world.
  await gl.compileAsync(model,camera,scene)
  mesh.material=caster
  await gl.compileAsync(model,camera,scene)
  mesh.material=material
  scene.add(model)
  const maxSize=navigator.maxTouchPoints>0?384:512
  const depth=new T.DepthTexture(maxSize,maxSize,T.UnsignedShortType)
  depth.compareFunction=T.LessEqualCompare
  depth.minFilter=depth.magFilter=T.LinearFilter
  const tile=new T.WebGLRenderTarget(maxSize,maxSize,{format:T.RedFormat,depthTexture:depth})
  tile.scissorTest=true
  const lens=new T.OrthographicCamera(-14,14,14,-14,.1,130)
  lens.position.copy(center).addScaledVector(U.moonDir.value,30)
  lens.lookAt(center)
  lens.updateMatrixWorld()
  U.trollMatrix.value.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
  let last=-Infinity,far=false
  function cast(){
    const prev=gl.getRenderTarget(),pixels=maxSize*(far?.5:1)
    tile.viewport.set(0,0,pixels,pixels)
    tile.scissor.copy(tile.viewport)
    U.trollScale.value=pixels/maxSize
    try{
      mesh.material=caster
      mesh.geometry=low
      gl.setRenderTarget(tile)
      gl.render(model,lens)
      U.trollDepth.value=depth
    }finally{
      gl.setRenderTarget(prev)
      mesh.material=material
      mesh.geometry=far?low:high
    }
  }
  // Work in the character's lateral axis, independent of local bind rotations.
  const pitch=new T.Vector3(1,0,0).applyQuaternion(model.quaternion)
  const up=new T.Vector3(0,1,0),axis=new T.Vector3(),q=new T.Quaternion()
  const joints=['LeftUpLeg','RightUpLeg','LeftLeg','RightLeg','LeftFoot','RightFoot',
    'Spine','Spine1','Spine2','LeftShoulder','RightShoulder','Neck','Head'].map(name=>{
      const bone=model.getObjectByName(name)
      return {bone,base:bone.quaternion.clone()}
    })
  function bend(index,angle,direction=pitch){
    const {bone}=joints[index]
    bone.parent.getWorldQuaternion(q).invert()
    axis.copy(direction).applyQuaternion(q)
    bone.quaternion.premultiply(q.setFromAxisAngle(axis,angle))
  }
  // Clear the lowest snow under the full animated silhouette, including
  // the downhill side. Sample once, never read back the depth buffer.
  let floor=origin.y
  for(let x=-10;x<=10;x+=2)for(let z=-10;z<=10;z+=2)
    floor=Math.min(floor,trackHeight(origin.x+x,origin.z+z))
  const depthNeeded=center.y+bounds.radius-floor+2
  const lensHome=lens.position.clone(),offset=new T.Vector3()
  let bent=false
  function crouch(age){
    const ease=T.MathUtils.smoothstep
    const squat=ease(age,.35,4.8), lean=ease(age,0,3.65)
    const settle=ease(age,1.3,crouchDuration)
    for(const j of joints)j.base.copy(j.bone.quaternion)
    bent=true
    for(let side=0;side<2;side++){
      bend(side,-.89*squat)
      bend(2+side,1.46*squat)
      bend(4+side,-.57*squat)
    }
    bend(6,.29*lean)
    bend(7,.18*lean)
    bend(8,.11*squat)
    bend(9,.13*lean)
    bend(10,.11*lean)
    bend(11,-.21*lean+.12*settle)
    bend(12,.16*ease(age,0,1.6)-.22*lean+.15*settle)
    bend(12,-.16*lean,up)
    model.position.add(offset)
  }
  return (elapsed,visible,age=-1)=>{
    const bending=age>=0
    if(bending){
      const squat=T.MathUtils.smoothstep(age,.35,4.8)
      const settle=T.MathUtils.smoothstep(age,1.3,crouchDuration)
      offset.set(0,-3.35*squat-(depthNeeded-3.35)*settle,-1.7*squat-2*settle)
      .applyQuaternion(model.quaternion)
      crouchBounds.center.copy(center).add(offset)
      visible=inView(crouchBounds)
      U.trollFade.value=visible?1:0
    }
    model.visible=visible
    if(bending||!visible)breath.update(0,false)
    if(!visible){
      // The head transform is stale when culled. Follow the same root
      // trajectory with the measured standing height until it is posed.
      facePoint.copy(bending?crouchBounds.center:center)
      facePoint.y+=8.45
      last=-Infinity
      return
    }
    const next=camera.position.distanceTo(center)>(far?72:80)
    if(elapsed-last<1/(next?15:30)&&far===next){
      if(!bending)breath.update(elapsed,true)
      return
    }
    far=next
    if(bent){
      for(const j of joints)j.bone.quaternion.copy(j.base)
      bent=false
    }
    mixer.setTime(elapsed%animations[0].duration)
    model.position.copy(origin)
    if(bending)crouch(age)
    lens.position.copy(lensHome).add(model.position).sub(origin)
    lens.updateMatrixWorld()
    U.trollMatrix.value.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
    model.updateMatrixWorld(true)
    facePoint.set(.007,.025,.41).applyMatrix4(joints[12].bone.matrixWorld)
    breath.vapor.visible=false
    cast()
    if(!bending)breath.update(elapsed,true)
    last=elapsed
  }
}
const crouchDuration=6.6
let pending,actor,spawnTime,departedAt,retreatAt
// The sofa is only a preload cue. Exclude the initial arrival and final exit.
let crossed=false
const outside=g=>g?.active && g.patio && !g.returning && g.p.z>=.42
const seated=g=>g?.active && g.lounge && !g.patio && g.settle===1
export function hasSpawned(){return spawnTime!==undefined || hasDeparted()}
export function hasDeparted(){return departedAt!==undefined}
export function readyForSanta(time){return hasDeparted() && time>=departedAt+2}
function inView(volume=bounds){
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  return frustum.intersectsSphere(volume)
}
function retreat(time){
  const age=time-retreatAt
  if(age>=crouchDuration || spawnTime===undefined){
    departedAt=time
    U.trollFade.value=0
    actor?.(0,false)
    return
  }
  actor(time-spawnTime,false,age)
}
// returning is latched by leavePatio. Wait until both bodies have
// cleared the slider, even if the player blocks one guest on the deck.
function indoors(g){
  return g?.active && g.returning && g.p.z<=-.42
}
export function encounter(time,guests){
  const phase=U.dusk.value
  if(hasDeparted())return
  if(retreatAt!==undefined)return retreat(time)
  crossed ||= outside(guests?.[0]) && outside(guests[1])
  if(!pending && (phase>=.8 || crossed || (seated(guests?.[0]) && seated(guests[1])))){
    pending=prepare().then(fn=>{actor=fn}).catch(e=>console.warn('Mountain encounter unavailable',e))
  }
  if(!crossed)return
  if(indoors(guests?.[0]) && indoors(guests[1])){
    // Even a late asset load can reverse mid-rise without snapping upright.
    retreatAt=spawnTime===undefined?time:time-Math.max(0,crouchDuration-(time-spawnTime))
    mountainBreath(null,0)
    return retreat(time)
  }
  if(!actor)return
  spawnTime??=time
  const elapsed=time-spawnTime
  // Only reverse the crouch pose. Idle animation and the mixer clock
  // keep advancing normally through the transition.
  revealed=elapsed>crouchDuration-3.2
  const strength=T.MathUtils.smoothstep(elapsed,3,crouchDuration)
  mountainBreath(center,U.exterior.value?strength:0)
  if(elapsed<crouchDuration)return actor(elapsed,false,crouchDuration-elapsed)
  const visible=inView()
  U.trollFade.value=visible?1:0
  actor(elapsed,visible)
}
export function resetEncounter(){
  endNight()
  spawnTime=departedAt=undefined
  retreatAt=undefined
  crossed=false
}
export function endNight(){
  revealed=false
  mountainBreath(null,0)
  actor?.(0,false)
  U.trollFade.value=0
}
