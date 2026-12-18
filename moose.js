import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { camera, gl, scene, V, U } from './main.js'
import { ground } from './land.js'
import { wildlifeShadow } from './deer.js'
import { cabinSkin } from './companion.js'
import { stampHoof, trackHeight } from './guest-prints.js'
import { mooseSound, loadWildlifeCall, playWildlifeCall } from './sound.js'

const size=1.64
// Measured in frames at 30 Hz. The GLB contains three cycles, with the
// last shared loop endpoint omitted. Time the contacts on the source keys.
const contacts=[2.25,7.25,15,21]
const names=['LeftFront','RightFront','LeftHind','RightHind']
const height=(x,z)=>x < -58 ? ground(x,z) : trackHeight(x,z)
const smooth=T.MathUtils.smoothstep
let run, flight, elapsed=0, started=false
export const crossSnowfield={
  approach(x,z,dx,dz,walked){
    if(!started && run && x*x+z*z<9 && .31*dx-.95*dz>.4*walked)started=true
  },
  update(dt,t){
    if(!started)return
    if(run && run(dt,t))run=null
    if(flight){
      elapsed+=dt
      if(elapsed>=1-1e-9 && flight(Math.max(0,elapsed-1)))flight=null
    }
  },
}

// Sample the snow along the route once. A 3D arc-length table keeps the
// same distance per stride over the crest and on the downhill grade.
function trail(){
  const curve=new T.CatmullRomCurve3([
    // From behind the rise on the right, skirt the foot of the patio
    // steps, then tuck between the deck edge and the snow-capped rocks.
    [12.98,-11.35],[10.52,-11.55],[8.63,-11.15],[6.82,-11.87],[5.83,-12.55],
    [5.18,-13.8],[2.83,-14.79],[-.7,-15.67],[-4.4,-17.19],
    [-7.83,-18.06],[-10.46,-18.23],[-13.05,-17.05],[-14.65,-13.88],
    [-18.65,-11.12],[-26,-11.45],[-34,-10],[-41,-8.35],[-48,-6.5],
    [-54,-7.5],[-68,-14],[-90,-22],[-120,-31],[-139,-36]
  ].map(([x,z])=>V(x,0,z)))
  const samples=curve.getSpacedPoints(420)
  for(const p of samples)p.y=height(p.x,p.z)
  const path=new T.CatmullRomCurve3(samples)
  path.arcLengthDivisions=600
  const len=path.getLength()
  const a=V(),b=V(),c=V(),incoming=V(),outgoing=V(),wide=V()
  return (distance,model,forward)=>{
    path.getPointAt(Math.max(0,distance-1.38)/len,a)
    path.getPointAt(Math.min(1,(distance+1.1)/len),b)
    path.getPointAt(Math.min(1,distance/len),c)
    forward.subVectors(b,a).normalize()
    model.position.copy(c)
    model.position.y+=.32*(a.y+b.y-2*c.y)+.045
    const pitch=-Math.asin(forward.y)
    // Smooth heading over a longer chord without moving the route or changing grade.
    path.getPointAt(Math.max(0,(distance-2.8)/len),incoming)
    path.getPointAt(Math.min(1,(distance+2.8)/len),outgoing)
    wide.subVectors(outgoing,incoming).setY(0).normalize()
    incoming.subVectors(c,incoming).setY(0).normalize()
    outgoing.sub(c).setY(0).normalize()
    forward.y=0
    forward.normalize().lerp(wide,.7).normalize()
    model.rotation.set(pitch,Math.atan2(forward.x,forward.z),0,'YXZ')
    return Math.tanh(1.8*(incoming.z*outgoing.x-incoming.x*outgoing.z))
  }
}

// Test the top of the entire silhouette against a cross-section of the
// intervening snow ridge. Only needed if the player follows the run.
function behindRidge(eye,center){
  const x=center.x-eye.x,z=center.z-eye.z
  const length=Math.hypot(x,z)
  for(let d=9;d<length-5;d+=2){
    const u=d/length, a=eye.x+x*u, b=eye.z+z*u
    if(a < -55)break
    const top=eye.y+(center.y+2.8-eye.y)*u+.35
    if(trackHeight(a,b)<top)continue
    const dx=z*2.75*u/length, dz=-x*2.75*u/length
    if(trackHeight(a+dx,b+dz)>top && trackHeight(a-dx,b-dz)>top)return true
  }
  return false
}

function powder(){
  // One instance per strike. The eight slots outlast the longest plume at
  // this gait. Seeds are shared, with a new rotation at each impact.
  const count=8,n=48,g=new T.InstancedBufferGeometry(),seeds=[]
  const kicks=Array.from({length:count},()=>new T.Vector4())
  const hits=Array.from({length:count},()=>new T.Vector4(0,0,0,-99))
  const grades=Array.from({length:count},()=>new T.Vector2())
  for(let i=0;i<n;i++)seeds.push(Math.random(),Math.random(),Math.random())
  g.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  g.instanceCount=0
  const pixels={value:720}
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{kicks:{value:kicks},hits:{value:hits},grades:{value:grades},
      pixels,clock:U.tm,sky:U.skyRatio,sunTint:U.sunTint,solar:U.solar},
    vertexShader:`
    uniform vec4 hits[8],kicks[8];
    uniform vec2 grades[8];
    uniform float clock,pixels;
    uniform vec3 sky,sunTint,solar;
    varying vec4 shade;
    varying vec2 lightDir;
    varying float softness;
    void main(){
      int slot=gl_InstanceID;
      vec4 hit=hits[slot],kick=kicks[slot];
      float age=clock-hit.w;
      int kind=gl_VertexID%6;
      bool puff=kind<2, clod=kind==2;
      float load=kick.z;
      float life=(clod?.22+.19*position.y:puff?.64+.45*position.y:.39+.38*position.y)*sqrt(load);
      if(age<0.||age>=life||float(gl_VertexID)>=kick.w){
        gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
      }
      float t=age/life;
      float a=position.x*6.283185+hit.w*7.41;
      vec2 fan=vec2(cos(a),sin(a));
      // Dense clumps shear backwards. Powder fans sideways and drifts.
      vec2 side=vec2(-kick.y,kick.x);
      vec2 velocity=side*fan.x*(.88+1.48*position.z)
        -kick.xy*(1.26+1.94*position.y+.62*fan.y);
      vec2 travel=velocity*age*load*(1.-(clod?.14:.49)*t);
      if(puff)travel+=vec2(.46,.12)*age*age;
      vec3 p=hit.xyz;
      p.xz+=travel;
      float lift=puff?(.39+.64*position.z)*load*6.75*t*(1.-t)*(1.-t):4.905*age*(life-age);
      p.y+=dot(grades[slot],travel)+.025+lift;
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      float diameter=puff?(.155+.56*t)*(.72+.48*position.y)*load:
        clod?.044+.054*position.z:.012+.026*position.z;
      gl_PointSize=clamp(diameter*pixels*.5*projectionMatrix[1][1]/max(.1,-v.z),1.,88.);
      softness=puff?1.:clod?0.:.34;
      vec3 sun=mat3(viewMatrix)*solar;
      lightDir=sun.xy;
      float scatter=.68+.55*pow(max(0.,-sun.z),4.);
      vec3 color=sky*vec3(.78,.91,1.14)+sunTint*scatter;
      float alpha=puff?.55*(1.-t)*(1.-.62*t):.94*(1.-smoothstep(.59,1.,t));
      shade=vec4(color,alpha*load*(1.-smoothstep(28.,42.,-v.z)));
    }`,
    fragmentShader:`
    varying vec4 shade;
    varying vec2 lightDir;
    varying float softness;
    void main(){
      vec2 q=gl_PointCoord*vec2(2.,-2.)+vec2(-1.,1.);
      float r=dot(q,q);
      float w=max(0.,1.-r);
      float mask=mix(1.-smoothstep(.44,1.,r),w*w,softness);
      float light=1.+(.26-.15*softness)*dot(q,lightDir);
      gl_FragColor=vec4(shade.rgb*light,shade.a*mask);
    }`
  })
  const points=new T.Points(g,mat)
  points.frustumCulled=false
  points.visible=false
  scene.add(points)
  let index=0,last=-99
  return {
    points,
    impact(p,t,forward,force,range){
      const slot=index++%count
      const density=1-.76*smooth(range,12,37)
      kicks[slot].set(forward.x,forward.z,force,Math.min(n,n*density*force))
      hits[slot].set(p.x,p.y,p.z,t)
      grades[slot].set((height(p.x+.5,p.z)-height(p.x-.5,p.z)),
        (height(p.x,p.z+.5)-height(p.x,p.z-.5)))
      g.instanceCount=Math.min(count,index)
      last=t
    },
    update(t){
      points.visible=t-last<1.25
      pixels.value=gl.domElement?.height||720
      g.setDrawRange(0,pixels.value<600?32:n)
    },
    dispose(){points.removeFromParent();g.dispose();mat.dispose()}
  }
}

export async function prepareMoose(bytes,indices,makeFlock){
  const callReady=Promise.all([loadWildlifeCall('moose-call.mp3'),loadWildlifeCall('flock-call.mp3')])
  const manager=new T.LoadingManager().setURLModifier(url=>resources[url]||url)
  const basis=new KTX2Loader(manager).setWorkerLimit(1).detectSupport(gl)
  const loader=new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(basis)
  const {scene:model,animations:[clip]}=await loader.parseAsync(bytes,'').finally(()=>basis.dispose())
  const mesh=model.getObjectByProperty('isSkinnedMesh',true)
  const high=mesh.geometry, low=new T.BufferGeometry()
  for(const [key,a] of Object.entries(high.attributes))low.setAttribute(key,a)
  low.setIndex(new T.BufferAttribute(new Uint16Array(new Uint32Array(indices)),1))
  mesh.frustumCulled=false
  model.name='Moose crossing'
  model.scale.setScalar(size)
  const mixer=new T.AnimationMixer(model)
  const action=mixer.clipAction(clip).play()
  const mat=mesh.material
  mat.metalness=0
  mat.customProgramCacheKey=()=>"winter-moose"
  mat.normalScale.multiplyScalar(.74)
  cabinSkin(mat,`
    vec3 nw=inverseTransformDirection(normal,viewMatrix);
    vec3 sky=mix(vec3(.24,.21,.26),vec3(.22,.27,.39),nw.y*.5+.5);
    float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight=diffuseColor.rgb*(sky*skyRatio+3.36*sunTint*sun*(max(0.,dot(nw,solar))+.15*rim))
      +skyRatio*reflectedLight.indirectSpecular;
    float range=length(vViewPosition);
    outgoingLight=mix(outgoingLight,skyRatio*vec3(.46,.5,.66),.47*smoothstep(16.,85.,range));
  `)
  const foot=names.map(name=>{
    const toe=model.getObjectByName(name+'ToeBase')
    return {toe,ankle:toe.parent,lock:V(),rest:toe.parent.position.clone(),planted:-10}
  })
  const head=model.getObjectByName('Head')
  const position=trail(), forward=V(), center=V(),point=V(),delta=V(),inverse=new T.Matrix3()
  // Keep the same skinned silhouette across the visible mesh LOD switch.
  const shadow=wildlifeShadow(model,mesh,low,center,2.4,null,384)
  const shadowBounds=new T.Sphere(V(),0)
  const spray=powder()
  const frustum=new T.Frustum(), clipMatrix=new T.Matrix4(), bounds=new T.Sphere(center,2.75)
  let frame=0,beat=0,distance=0,nextCheck=45
  position(0,model,forward)
  mixer.update(0)
  model.updateMatrixWorld(true)
  for(const tex of new Set([mat.map,mat.normalMap,mat.roughnessMap,mat.metalnessMap]))if(tex)gl.initTexture(tex)
  await Promise.all([gl.compileAsync(model,camera,scene),gl.compileAsync(spray.points,camera,scene)])
  let [callBuffer,birdBuffer]=await callReady,call
  model.visible=false
  scene.add(model)

  // Express the lean and gaze in route axes, independent of bone bind rotations.
  const upper=['Spine3','Neck','Head','LeftShoulder','RightShoulder','Hips','LeftUpLeg','RightUpLeg','Neck1','LeftArm','RightArm'].map(name=>{
    const bone=model.getObjectByName(name)
    return {bone,base:bone.quaternion.clone()}
  })
  const parentQ=new T.Quaternion(),offset=new T.Quaternion(),axis=V(),up=V(0,1,0)
  function turn(joint,direction,angle){
    const {bone,base}=upper[joint]
    base.copy(bone.quaternion)
    bone.parent.getWorldQuaternion(parentQ).invert()
    axis.copy(direction).applyQuaternion(parentQ)
    bone.quaternion.premultiply(offset.setFromAxisAngle(axis,angle))
  }
  const lateral=V(),lever=V(),target=V(),pivot=V()
  const limbs=[upper[9],upper[10],upper[6],upper[7]]
  // The loaded side sinks after contact and springs back before the next
  // support phase. Source-frame time makes this independent of rendering rate.
  function pressure(i,lag=0){
    const age=frame-foot[i].planted-lag
    return smooth(age,0,1.9)*(1-smooth(age,1.9,6.4))
  }
  function pose(next,t,hit){
    for(const joint of upper)joint.bone.quaternion.copy(joint.base)
    for(const leg of foot)leg.ankle.position.copy(leg.rest)
    mixer.update((next-frame)/30)
    frame=next
    // Backward toe travel averages 18.6 cm per source frame in stance.
    // Ease through the load and drive phases without changing the distance
    // or time of a complete three-stride loop.
    const phase=frame*(6*Math.PI/77)
    distance=frame*.186*size-.046*Math.sin(phase)
    const bend=position(distance,model,forward)
    lateral.crossVectors(up,forward)
    if(hit>=0)foot[hit].planted=frame
    const lf=pressure(0),rf=pressure(1),lh=pressure(2),rh=pressure(3)
    const front=lf+rf,rear=lh+rh
    const recoil=pressure(0,1.3)+pressure(1,1.3)
    // Delayed rebound through the withers as the loaded foreleg pushes off.
    const push=pressure(0,3)-pressure(1,3)
    const rebound=pressure(2,2.6)+pressure(3,2.6)
    model.position.y+=.018*rebound-.046*front-.034*rear
    model.rotation.x+=.022*front-.018*rear
    turn(5,forward,-.025*bend+.033*(lh-rh))
    turn(0,forward,-.039*bend+.034*(lf-rf)-.019*(lh-rh))
    turn(1,up,.095*bend+.016*(rf-lf))
    turn(8,lateral,.037*recoil-.022*rear)
    turn(2,lateral,-.32*model.rotation.x-.025*recoil+.012*Math.sin(phase-.6))
    turn(3,lateral,.062*lf-.024*rf-.023*push)
    turn(4,lateral,.062*rf-.024*lf+.023*push)
    turn(6,lateral,.04*lh-.023*rh)
    turn(7,lateral,.04*rh-.023*lh)
    for(let i=0;i<2;i++)limbs[i].base.copy(limbs[i].bone.quaternion)
    model.updateMatrixWorld(true)
    for(let i=0;i<4;i++){
      const leg=foot[i]
      leg.toe.getWorldPosition(point)
      if(hit===i){
        leg.lock.copy(point)
        leg.lock.y=height(point.x,point.z)
        if(distance<62)stampHoof(leg.lock,forward,t,i<2)
        const range=camera.position.distanceTo(leg.lock)
        if(range<42){
          const load=(i<2?1.08:.93)+.24*model.rotation.x+(i%2?-.08:.08)*bend
          const force=T.MathUtils.clamp(load,.78,1.28)
          spray.impact(leg.lock,t,forward,force,range)
          mooseSound(leg.lock,false,force)
          if(i===1)mooseSound(head.getWorldPosition(delta),true)
        }
      }
      // Blend a short stance constraint into the original foot tracks.
      // Convert corrections to parent space to retain the authored toe roll.
      const age=next-leg.planted
      const floor=height(point.x,point.z)+.061
      const weight=1-smooth(age,1.95,3.65)
      delta.subVectors(leg.lock,point).multiplyScalar(weight)
      delta.y=(T.MathUtils.lerp(floor,leg.lock.y+.061,weight)-point.y)*Math.max(weight,1-smooth(point.y-floor,0,.14))
      // Swing the whole limb toward the planted toe first. Leave only the
      // residual reach and terrain correction to the ankle.
      if(weight>0 && delta.lengthSq()>.0001){
        const joint=limbs[i].bone
        target.copy(point).add(delta)
        pivot.setFromMatrixPosition(joint.matrixWorld)
        lever.subVectors(point,pivot)
        axis.crossVectors(lever,delta)
        const angle=Math.min(.16,axis.length()/Math.max(.01,lever.lengthSq()))
        if(angle>.0001){
          joint.parent.getWorldQuaternion(parentQ).invert()
          axis.normalize().applyQuaternion(parentQ)
          joint.quaternion.premultiply(offset.setFromAxisAngle(axis,angle))
          leg.toe.getWorldPosition(point)
          delta.subVectors(target,point)
        }
      }
      delta.clampLength(0,.19)
      if(hit<0){
        // The correction below is still in world space at this point.
        const gap=point.y+delta.y-floor
        U.hoofContact.value[i].set(point.x+delta.x,floor-.061,point.z+delta.z,1-smooth(gap,.015,.15))
      }
      inverse.setFromMatrix4(leg.ankle.parent.matrixWorld).invert()
      leg.ankle.position.add(delta.applyMatrix3(inverse))
    }
    center.copy(model.position)
    center.y+=1.18
  }

  function dispose(){
    model.removeFromParent()
    action.stop()
    mixer.uncacheRoot(model)
    mesh.skeleton.dispose()
    U.mooseShade.value=0
    shadow.dispose()
    high.dispose();low.dispose()
    for(const tex of new Set(Object.values(mat)))if(tex?.isTexture)tex.dispose()
    mat.dispose()
    spray.dispose()
  }

  flight=makeFlock?.(height,p=>{
    const emitter=playWildlifeCall(birdBuffer,p,7,.76)
    birdBuffer=null
    return emitter
  })
  // Travel and hoof contacts share the clip clock. Birds and powder use real time.
  const runFramesPerSecond=30*.70
  run=(dt,t)=>{
    const end=frame+dt*runFramesPerSecond
    // Evaluate at the actual impact even if a mobile frame spans the key.
    for(;;){
      const cycle=Math.floor(beat/4), footIndex=beat%4
      const strike=Math.floor(cycle/3)*77+(cycle%3)*26+contacts[footIndex]
      if(strike>end)break
      pose(strike,t-(end-strike)/runFramesPerSecond,footIndex)
      beat++
    }
    pose(end,t,-1)
    if(callBuffer){
      call=playWildlifeCall(callBuffer,head.getWorldPosition(point))
      callBuffer=null
    }else if(call?.active)call.move(head.getWorldPosition(point))
    const range=camera.position.distanceTo(center)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(clipMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    model.visible=frustum.intersectsSphere(bounds)
    mesh.geometry=range>17?low:high
    spray.update(t)
    // Check the projected shadow too. At low sun the animal can run
    // out of frame several metres before its shadow leaves the snow.
    const sun=U.solar.value
    const reach=1.5/Math.max(.12,sun.y)
    shadowBounds.center.copy(center).addScaledVector(sun,-reach)
    shadowBounds.radius=reach+bounds.radius
    const strength=1-smooth(range,29,38)
    const cast=strength>0 && (model.visible || frustum.intersectsSphere(shadowBounds))
    U.mooseShade.value=cast ? strength : 0
    if(cast){
      const visible=model.visible
      model.visible=true
      shadow.cast()
      model.visible=visible
    }else shadow.clear()
    // Continue into the lower valley when the player tracks the animal
    // instead of unloading it on the first turn out of frame.
    const check=distance>=nextCheck
    if(check)nextCheck=distance+1.5
    if(distance>34 && range>23 && ((!model.visible && !cast) || (check && behindRidge(camera.position,center)))){
      dispose()
      return true
    }
  }
}
