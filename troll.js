import { cabinFrame } from './geo.js'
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
uniform mat4 headBind;
uniform mat3 headToMesh;
uniform vec4 expression;
varying vec3 skull;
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
  // The GLB has no eyelid, nose or pupil joints. Work in the head's
  // inverse bind frame so seams, both LODs and the shadow pass agree.
  skull=(headBind*vec4(position,1.)).xyz;
  vec3 p=position;
  if(skull.z>.276 && abs(skull.y)<.25){
    float side=sign(skull.x-.029);
    float x=abs(skull.x-.029);
    vec2 lid=vec2(x-.082,skull.y+.044);
    float aperture=1.-smoothstep(.019,.042,length(lid*vec2(.73,1.)));
    float brow=1.-smoothstep(.014,.066,length(vec2(lid.x*.72,lid.y-.054)));
    float flare=(1.-smoothstep(.008,.055,length(vec2(x-.057,skull.y+.168))))*smoothstep(.36,.43,skull.z);
    vec3 d=vec3(side*.004*flare*expression.w,0.,0.);
    d.y=.009*brow*(.48+.52*side)*(.26+expression.w-.55*expression.z);
    d.y-=aperture*expression.z*(.005+clamp(.6*lid.y,-.011,.016));
    d.z=.004*aperture*expression.z+.003*flare*expression.w;
    p+=headToMesh*d;
  }
  wp=(frame*vec4(p,1.)).xyz;
  wp.y+=footing/24.;
  wn=mat3(frame)*normal;
  tex=uv;
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`
const fragment = `
uniform sampler2D stone,relief,orm,weather;
uniform vec4 expression;
varying vec3 skull;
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
  // The original eye pigment is part of the skin atlas. Follow the
  // contracting lid with a soft crease and occlude the corneal reflection.
  vec2 eye=skull.xy-vec2(skull.x>.029?.111:-.053,-.044);
  float aa=clamp(fwidth(skull.y),.001,.009);
  if(skull.z>.301 && abs(eye.x)<.048 && abs(eye.y)<.038){
    float arch=1.-smoothstep(.006,.04,abs(eye.x));
    float seam=eye.y+.005-.003*arch;
    float socket=1.-smoothstep(.018,.031,length(eye*vec2(.72,1.18)));
    float lid=expression.z;
    float opening=arch*(1.-lid);
    float exposed=socket*smoothstep(-aa,aa,min(.020*opening-seam,.011*opening+seam));
    float line=1.-smoothstep(.001,.004+aa,abs(seam));
    vec2 pupil=eye-.012*expression.xy;
    float iris=1.-smoothstep(.006,.012+aa,length(pupil));
    base=mix(base,vec3(.093,.065,.041)*(1.-.76*line),socket*lid);
    base*=1.-.65*iris*exposed;
    rough=mix(rough,.27,exposed);
    N=normalize(mix(N,n,.44*exposed));
  }
  vec3 halfDir=normalize(v+solar);
  float nh=max(0.,dot(N,halfDir)),nl=max(0.,dot(N,solar));
  float alpha=rough*rough;
  float denom=nh*nh*(alpha*alpha-1.)+1.;
  float spec=alpha*alpha/(3.14159*denom*denom+.001);
  vec3 F=mix(vec3(.04),base,rm.y);
  F+=(1.-F)*pow(1.-max(0.,dot(halfDir,v)),5.);
  // The broad sky fills the shadow side. Keep the narrow silver edge
  // on the moon-facing contours, independent of the fine normal texels.
  // Snow bounce and the broad sky fill the underside of the brow.
  float overhead=clamp(.5+.5*N.y,0.,1.);
  float sky=.235+.56*overhead+.16*max(0.,-n.y);
  float edge=1.-clamp(dot(n,v),0.,1.);
  float facing=dot(n,solar);
  float cloud=texture2D(weather,(wp.xz-wp.y*vec2(-.52,-1.)/.322)/5600.+.5).r;
  float lit=trollVisibility(wp+n*.075);
  float key=mix(.35,1.,cloud)*lit;
  float rim=edge*edge*edge*smoothstep(-.22,.72,facing);
  vec3 ambient=skyRatio*(base*sky+F*(.048+.178*edge*edge));
  float diffuse=nl*smoothstep(-.19,.25,facing);
  vec3 direct=sunTint*key*(2.82*base*(1.-rm.y)*diffuse+nl*spec*F+
                          rim*(.17+.39*base)*(1.3-.5*rough));
  gl_FragColor=vec4(ambient+direct,1.);
}`

// One batch of soft puffs. Each takes its own copy of the mouth pose
// at emission so the drifting cloud doesn't turn with the head.
const exhaleAt=4.2,breathPeriod=5.8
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
        gl_FragColor=vec4(.62*skyRatio+.82*sunTint,trollFade*.145*density*fade*(.39+billow));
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
    const cycle=Math.floor(t/breathPeriod), phase=t-cycle*breathPeriod
    vapor.count=0
    for(let i=0;i<count;i++){
      const age=(phase-i*.17)/(2.58+.23*Math.sin(i+cycle))
      if(age<0||age>=1)continue
      const puff=starts[i]
      if(puff.cycle!==cycle){
        puff.cycle=cycle
        puff.mouth.set(.028,-.228,.482).applyMatrix4(head.matrixWorld)
        puff.dir.set(-.08,-.066,1).transformDirection(head.matrixWorld)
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

// The clip is the base layer, including all finger and ankle rotations.
// Solve each ankle against the untranslated clip before the body passes
// behind the ridge. The last, hidden part of the descent moves as a unit.
function plantedLeg(model,side,sign){
  const thigh=model.getObjectByName(side+'UpLeg'),shin=model.getObjectByName(side+'Leg')
  const foot=model.getObjectByName(side+'Foot')
  const a=shin.position.length(), b=foot.position.length()
  const knee=new T.Vector3(),ankle=new T.Vector3(),axis=new T.Vector3()
  const pole=new T.Vector3(),goal=new T.Vector3(),lower=new T.Vector3()
  const joint=new T.Quaternion(),sole=new T.Quaternion()
  return (shift,weight)=>{
    // All three directions are in the pelvis frame. Preserve the sole's
    // orientation and the authored knee pole as the knee flexes outwards.
    joint.multiplyQuaternions(thigh.quaternion,shin.quaternion)
    sole.multiplyQuaternions(joint,foot.quaternion)
    knee.copy(shin.position).applyQuaternion(thigh.quaternion)
    lower.copy(foot.position).applyQuaternion(joint)
    // Take the pole from the original hip-to-ankle line. Deriving it
    // after the shift can flip the straighter leg near mid-squat.
    ankle.copy(knee).add(lower)
    axis.copy(ankle).normalize()
    pole.copy(knee).addScaledVector(axis,-knee.dot(axis)).normalize()
    ankle.sub(shift)
    const d=T.MathUtils.clamp(ankle.length(),Math.abs(a-b)+.001,a+b-.000001)
    axis.copy(ankle).normalize()
    const along=(a*a+d*d-b*b)/(2*d)
    pole.addScaledVector(axis,-pole.dot(axis)).normalize()
    goal.set(.39*sign,0,1).applyQuaternion(joint.copy(thigh.parent.quaternion).invert())
    goal.addScaledVector(axis,-goal.dot(axis)).normalize()
    pole.lerp(goal,.88*weight).normalize()
    goal.copy(axis).multiplyScalar(along).addScaledVector(pole,Math.sqrt(Math.max(0,a*a-along*along)))
    ankle.copy(axis).multiplyScalar(d).sub(goal)
    thigh.quaternion.premultiply(joint.setFromUnitVectors(knee.normalize(),goal.normalize()))
    ankle.applyQuaternion(joint.copy(thigh.quaternion).invert())
    lower.copy(foot.position).applyQuaternion(shin.quaternion)
    shin.quaternion.premultiply(joint.setFromUnitVectors(lower.normalize(),ankle.normalize()))
    foot.quaternion.multiplyQuaternions(joint.multiplyQuaternions(thigh.quaternion,shin.quaternion).invert(),sole)
  }
}

function performancePose(model,face,depthNeeded){
  const joint=name=>model.getObjectByName(name)
  const hips=joint('Hips'),back=joint('Spine'),chest=joint('Spine1'),upper=joint('Spine2')
  const neck=joint('Neck'),head=joint('Head')
  const shoulders=[joint('LeftShoulder'),joint('RightShoulder')]
  const arms=[joint('LeftArm'),joint('RightArm')]
  const feet=[plantedLeg(model,'Left',1),plantedLeg(model,'Right',-1)]
  const bones=[back,chest,upper,neck,head,...shoulders,...arms]
  for(const side of ['Left','Right'])for(const part of ['UpLeg','Leg','Foot'])bones.push(joint(side+part))
  const base=bones.map(b=>b.quaternion.clone())
  const xAxis=new T.Vector3(1,0,0),yAxis=new T.Vector3(0,1,0),zAxis=new T.Vector3(0,0,1),axis=new T.Vector3()
  const rotation=new T.Matrix4()
  const inv=new T.Quaternion(),q=new T.Quaternion(),orient=new T.Euler(0,0,0,'YXZ')
  const shift=new T.Vector3(),offset=new T.Vector3(),eye=new T.Vector3()
  const aim=new T.Vector3(),focus=new T.Vector3(),slow=new T.Vector3()
  const eyes=[new T.Vector3(),new T.Vector3()]
  const sm=T.MathUtils.smoothstep,clamp=T.MathUtils.clamp
  const {sin,cos}=Math
  let lastTime=-Infinity,load=0,fold=0,duck=0,exit=0,breathing=0
  function restore(){
    for(let i=0;i<bones.length;i++)bones[i].quaternion.copy(base[i])
  }
  // Sample the same contour on an early reversal. Once the guests cross,
  // cross-blend into a deliberate tuck, with the shoulders leading the head.
  function path(t,age,leaving){
    const a=Math.max(0,age)
    exit=sm(leaving,0,1.1)
    load=sm(a,.11,3.93)
    fold=sm(a,.47,4.15)
    duck=sm(a,1.44,4.62)
    breathing=cos((t-exhaleAt)*(2*Math.PI/breathPeriod))
    const cover=sm(a,2.68,crouchDuration)
    const brace=load*(1-load)
    shift.set(.15*load+.74*brace+.055*sin(.86*t)*(1-load),
      -2.82*load,-1.54*load-.49*brace)
    offset.copy(shift)
    offset.y-=(depthNeeded-2.82)*cover
    offset.z-=2.13*cover
    offset.applyQuaternion(model.quaternion)
    // One shared displacement for the trees near the passing shoulders.
    const press=sm(a,.42,2.88)*(1-sm(a,3.18,5.31))
    U.trollWake.value.set(origin.x+offset.x,origin.z+offset.z,press,.65-1.4*exit)
    return offset
  }
  function target(g,i){
    const p=g?.p,v=eyes[i]
    if(!p || !Number.isFinite(p.x))return v.set(i?-3.19:-1.826,1.3,i?1.319:2.076).applyMatrix4(cabinFrame)
    v.set(p.x,(p.y||0)+(i?1.52:1.61)-.32*(g.settle||0),p.z).applyMatrix4(cabinFrame)
    if(g.eyePosition && v.distanceToSquared(g.eyePosition)<.8)v.copy(g.eyePosition)
    return v
  }
  function pose(t,guests){
    for(let i=0;i<bones.length;i++)base[i].copy(bones[i].quaternion)
    model.position.copy(origin).add(offset)
    const dt=t-lastTime,reset=dt<0 || dt>.45
    lastTime=t
    // Alternate attention, with a brief shared focus between the two faces.
    const watch=t+1.12*sin(.39*t)
    const bias=sm(sin(watch*.79),-.38,.38)
    aim.copy(target(guests?.[0],0)).lerp(target(guests?.[1],1),.06+.88*bias)
    focus.lerp(aim,reset?1:1-Math.exp(-dt*15))
    slow.lerp(focus,reset?1:1-Math.exp(-dt*3.1))
    shift.multiplyScalar(1/size).applyQuaternion(inv.copy(hips.quaternion).invert())
    feet[0](shift,load)
    feet[1](shift,load)
    const settle=Math.exp(-((t-6.17)**2)/.41)
    const sway=.015*sin(.89*t)+.009*sin(.47*t+1.73)
    const roll=.058*fold+.13*load*(1-load)+sway
    const effort=.55*fold+.105*exit*sm(duck,0,.7)
    const search=(1-exit)*(1-sm(t,3.19,5.78))
    const turn=.19*search-.038*duck+.019*sin(t*.67)
    back.rotateX(.49*effort-.018*settle).rotateZ(-.58*roll)
    chest.rotateX(.32*effort-.018*breathing).rotateY(.44*turn)
    upper.rotateX(.19*effort-.014*breathing).rotateY(.56*turn).rotateZ(-.42*roll)
    // Shrug, then let the weight of the arms lag the rib cage.
    for(let i=0;i<2;i++){
      const sign=i?-1:1
      const lift=.042*breathing+.108*load+.055*settle+sign*.019*sin(.94*t)
      shoulders[i].quaternion.premultiply(q.setFromAxisAngle(zAxis,sign*lift))
      shoulders[i].quaternion.premultiply(q.setFromAxisAngle(yAxis,-sign*(.18*fold+.025*breathing)))
      const lag=.037*sin(.89*t-.55+sign*.38)+.032*sign*settle
      inv.copy(shoulders[i].quaternion).invert()
      arms[i].quaternion.premultiply(q.setFromAxisAngle(axis.copy(xAxis).applyQuaternion(inv),lag-.72*effort))
    }
    neck.rotateY(.124*search+.025*sin(t*.42)).rotateX(-.24*fold+.076*duck-.014*breathing)
    // Aim in world space after the spine and neck have moved. Keep a
    // fraction of the idle clip's original tilt instead of cancelling it.
    head.updateWorldMatrix(true,false)
    eye.set(.029,-.044,.343).applyMatrix4(head.matrixWorld)
    const dx=slow.x-eye.x,dz=slow.z-eye.z
    const yaw=Math.atan2(dx,dz),pitch=Math.atan2(eye.y-slow.y,Math.hypot(dx,dz))
    // The parent was just updated. Extract its rotation once, stripping
    // the uniform scene scale without walking the ancestor chain again.
    rotation.extractRotation(head.parent.matrixWorld)
    inv.setFromRotationMatrix(rotation)
    orient.setFromQuaternion(q.multiplyQuaternions(inv,head.quaternion),'YXZ')
    const curiosity=sm(t,4.3,6.84)*(1-.78*exit)
    const tilt=.084*curiosity*sin(.64*t-2.94)-.054*search+.036*roll
    const nod=.033*settle-.014*breathing+.009*sin(1.19*t)
    const heading=yaw+.48*search-.098*exit*duck+.014*sin(t*.67)
    const elevation=clamp(pitch,-.09,.23)+.48*duck+.079*fold+nod
    orient.set(T.MathUtils.lerp(orient.x,elevation,.905),
      T.MathUtils.lerp(orient.y,heading,.93),.28*orient.z+tilt,'YXZ')
    head.quaternion.multiplyQuaternions(inv.invert(),q.setFromEuler(orient))
    // The pupils acquire the guests before the heavier skull finishes its turn.
    const lead=sm(t,2.91,3.65)*(1-sm(duck,.12,.82))
    aim.subVectors(focus,eye).normalize().applyQuaternion(q.invert())
    const blinkPhase=(t+.26*sin(t*.83)+.42*sin(.37*t))%5.72
    const blink=sm(blinkPhase,4.41,4.55)*(1-sm(blinkPhase,4.59,4.85))
    face.set(clamp(aim.x*1.75,-1,1)*lead+.047*sin(2.17*t),
      clamp(aim.y*1.85,-1,1)*lead,blink,.48+.39*breathing+.13*curiosity)
  }
  return {path,pose,restore}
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
  const head=model.getObjectByName('Head')
  const expression={value:new T.Vector4()}
  const headBind={value:mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(head)]}
  const headToMesh={value:new T.Matrix3().setFromMatrix4(headBind.value).invert()}
  const material=new T.ShaderMaterial({
    vertexShader:vertex,fragmentShader:fragment,transparent:true,
    uniforms:{...U,expression,headBind,headToMesh,stone:{value:original.map},relief:{value:original.normalMap},orm:{value:original.roughnessMap}}
  })
  mesh.material=material
  original.dispose()
  mesh.renderOrder=-100
  mesh.frustumCulled=false // Conservative animated sphere tested before the mixer.
  const breath=coldBreath(model)
  model.visible=false
  const caster=new T.ShaderMaterial({uniforms:{expression,headBind,headToMesh},vertexShader:vertex,fragmentShader:'void main(){gl_FragColor=vec4(0.);}',side:T.DoubleSide,colorWrite:false})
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
  // Clear the lowest snow under the full animated silhouette, including
  // the downhill side. Sample once, never read back the depth buffer.
  let floor=origin.y
  for(let x=-10;x<=10;x+=2)for(let z=-10;z<=10;z+=2)
    floor=Math.min(floor,trackHeight(origin.x+x,origin.z+z))
  const depthNeeded=center.y+bounds.radius-floor+2
  const lensHome=lens.position.clone()
  const motion=performancePose(model,expression.value,depthNeeded)
  return (elapsed,active,age=-1,guests,leaving=0)=>{
    const offset=motion.path(elapsed,age,leaving)
    crouchBounds.center.copy(center).add(offset)
    const visible=active && inView(crouchBounds)
    U.trollFade.value=visible?1:0
    model.visible=visible
    if(!visible){
      breath.update(0,false)
      facePoint.copy(crouchBounds.center)
      facePoint.y+=6.93
      last=-Infinity
      return
    }
    const next=camera.position.distanceTo(center)>(far?72:80)
    // The moving silhouette needs a pose on every frame. Keep the existing
    // shadow budget by sampling the cheaper caster only at its normal cadence.
    const castNow=elapsed-last>=1/(next?15:30) || far!==next
    const exhale=elapsed-exhaleAt
    const breathing=exhale>=0 && age<3.75
    if(age<0 && !castNow){
      breath.update(exhale,breathing)
      return
    }
    far=next
    motion.restore()
    mixer.setTime(elapsed%animations[0].duration)
    motion.pose(elapsed,guests)
    model.updateMatrixWorld(true)
    facePoint.set(.029,-.044,.343).applyMatrix4(head.matrixWorld)
    // Reproject the cached tile along the exact root trajectory between
    // casts. The torso can move several texels in one frame on the descent.
    lens.position.copy(lensHome).add(offset)
    lens.updateMatrixWorld()
    U.trollMatrix.value.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
    if(castNow){
      breath.vapor.visible=false
      cast()
      last=elapsed
    }
    breath.update(exhale,breathing)
  }
}
const crouchDuration=6.6
let pending,actor,spawnTime,departedAt,retreatAt,returnedAt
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
function retreat(time,guests){
  const age=time-retreatAt
  if(age>=crouchDuration || spawnTime===undefined){
    departedAt=time
    U.trollFade.value=0
    actor?.(0,false)
    return
  }
  actor(time-spawnTime,true,age,guests,time-returnedAt)
}
// returning is latched by leavePatio. Wait until both bodies have
// cleared the slider, even if the player blocks one guest on the deck.
function indoors(g){
  return g?.active && g.returning && g.p.z<=-.42
}
export function encounter(time,guests){
  const phase=U.dusk.value
  if(hasDeparted())return
  if(retreatAt!==undefined)return retreat(time,guests)
  crossed ||= outside(guests?.[0]) && outside(guests[1])
  if(!pending && (phase>=.8 || crossed || (seated(guests?.[0]) && seated(guests[1])))){
    pending=prepare().then(fn=>{actor=fn}).catch(e=>console.warn('Mountain encounter unavailable',e))
  }
  if(!crossed)return
  if(indoors(guests?.[0]) && indoors(guests[1])){
    // Even a late asset load can reverse mid-rise without snapping upright.
    returnedAt=time
    retreatAt=spawnTime===undefined?time:time-Math.max(0,crouchDuration-(time-spawnTime))
    mountainBreath(null,0)
    return retreat(time,guests)
  }
  if(!actor)return
  spawnTime??=time
  const elapsed=time-spawnTime
  // The clip and breathing clock run forward even during the rise.
  revealed=elapsed>crouchDuration-3.2
  const strength=T.MathUtils.smoothstep(elapsed,3,crouchDuration)
  mountainBreath(center,U.exterior.value?strength:0)
  actor(elapsed,true,elapsed<crouchDuration?crouchDuration-elapsed:-1,guests)
}
export function resetEncounter(){
  endNight()
  spawnTime=departedAt=undefined
  retreatAt=returnedAt=undefined
  crossed=false
}
export function endNight(){
  revealed=false
  mountainBreath(null,0)
  actor?.(0,false)
  U.trollFade.value=0
}
