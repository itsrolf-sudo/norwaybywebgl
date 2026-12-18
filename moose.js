import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { camera, gl, scene, V, U } from './main.js'
import { ground } from './land.js'
import { wildlifeShadow } from './deer.js'
import { cabinSkin } from './companion.js'
import { stampHoof, trackHeight } from './guest-prints.js'
import { mooseSound } from './sound.js'

const size=1.64
// Measured in frames at 30 Hz. The GLB contains three cycles, with the
// last shared loop endpoint omitted. Time the contacts on the source keys.
const contacts=[2.25,7.25,15,21]
const names=['LeftFront','RightFront','LeftHind','RightHind']
const height=(x,z)=>x < -58 ? ground(x,z) : trackHeight(x,z)
const smooth=T.MathUtils.smoothstep
let run, started=false
export const crossSnowfield={
  approach(x,z,dx,dz,walked){
    if(!started && run && x*x+z*z<9 && .31*dx-.95*dz>.4*walked)started=true
  },
  update(dt,t){if(started && run && run(dt,t))run=null},
}

// Sample the snow along the route once. A 3D arc-length table keeps the
// same distance per stride over the crest and on the downhill grade.
function trail(){
  const curve=new T.CatmullRomCurve3([
    [10.8,-5.2],[7,-5.44],[4.7,-6.02],[2.85,-5.21],[1.78,-5.62],[-.55,-7.15],
    [-3.7,-7.08],[-8,-7.1],[-14,-7.21],[-22,-8.4],[-32,-9.7],
    [-40,-8.25],[-46,-6.2],[-54,-7.5],[-68,-14],[-90,-22]
  ].map(([x,z])=>V(x,0,z)))
  const samples=curve.getSpacedPoints(420)
  for(const p of samples)p.y=height(p.x,p.z)
  const path=new T.CatmullRomCurve3(samples)
  path.arcLengthDivisions=600
  const len=path.getLength()
  const a=V(),b=V(),c=V()
  return (distance,model,forward)=>{
    path.getPointAt(Math.max(0,distance-1.38)/len,a)
    path.getPointAt(Math.min(1,(distance+1.1)/len),b)
    path.getPointAt(Math.min(1,distance/len),c)
    forward.subVectors(b,a).normalize()
    model.position.copy(c)
    model.position.y+=.32*(a.y+b.y-2*c.y)+.045
    model.rotation.set(-Math.asin(forward.y),Math.atan2(forward.x,forward.z),0,'YXZ')
    forward.y=0
    forward.normalize()
  }
}

function powder(){
  // Eight overlapping bursts. Each impact writes one spawn record, never
  // a per-frame particle buffer. Large soft puffs carry finer grains.
  const count=8,n=18,g=new T.BufferGeometry(),seeds=[]
  const hits=Array.from({length:count},()=>new T.Vector4(0,0,0,-99))
  for(let i=0;i<count*n;i++)seeds.push(Math.random(),Math.random(),Math.random())
  g.setAttribute('position',new T.Float32BufferAttribute(seeds,3))
  const mat=new T.ShaderMaterial({
    transparent:true, depthWrite:false,
    uniforms:{hits:{value:hits},clock:U.tm,sky:U.skyRatio,sunTint:U.sunTint},
    vertexShader:`
    uniform vec4 hits[8];uniform float clock; varying float opacity;
    void main(){
      vec4 hit=hits[gl_VertexID/18];
      float age=clock-hit.w, life=.34+position.y*.32;
      if(age<0.||age>=life){gl_Position=vec4(2.);gl_PointSize=1.;opacity=0.;return;}
      float t=age/life;
      float a=position.x*6.283;
      vec3 p=hit.xyz+vec3(1.15+cos(a)*.92,0.,sin(a)*1.32)*age;
      p.y+=.026+t*(1.-t)*(.51+position.z*1.21);
      vec4 v=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*v;
      bool puff=gl_VertexID%3==0;
      gl_PointSize=clamp((puff?85.+165.*t:13.)/max(.1,-v.z),1.,76.);
      opacity=(puff?.53:.92)*(1.-t)*(1.-t);
    }`,
    fragmentShader:`uniform vec3 sky,sunTint;varying float opacity;
    void main(){
      vec2 q=gl_PointCoord*2.-1.;
      float w=max(0.,1.-dot(q,q));
      gl_FragColor=vec4(vec3(.82,.92,1.18)*sky+.88*sunTint,opacity*w*w);
    }`
  })
  const points=new T.Points(g,mat)
  points.frustumCulled=false
  points.visible=false
  scene.add(points)
  let index=0,last=-99
  return {
    impact(p,t){
      hits[index++%count].set(p.x,p.y,p.z,t)
      last=t
    },
    update(t){points.visible=t-last<.61},
    dispose(){points.removeFromParent();g.dispose();mat.dispose()}
  }
}

export async function prepareMoose(bytes,indices){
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
  const shadow=wildlifeShadow(model,mesh,low,center,2.65)
  const spray=powder()
  const frustum=new T.Frustum(), clipMatrix=new T.Matrix4(), bounds=new T.Sphere(center,2.75)
  let frame=0,beat=0,distance=0,lastShadow=-10
  position(0,model,forward)
  mixer.update(0)
  model.updateMatrixWorld(true)
  for(const tex of new Set([mat.map,mat.normalMap,mat.roughnessMap,mat.metalnessMap]))if(tex)gl.initTexture(tex)
  await gl.compileAsync(model,camera,scene)
  model.visible=false
  scene.add(model)

  function pose(next,t,hit){
    for(const leg of foot)leg.ankle.position.copy(leg.rest)
    mixer.update((next-frame)/30)
    frame=next
    // Backward toe travel averages 18.6 cm per source frame in stance.
    distance=frame*.186*size
    position(distance,model,forward)
    model.updateMatrixWorld(true)
    for(let i=0;i<4;i++){
      const leg=foot[i]
      leg.toe.getWorldPosition(point)
      if(hit===i){
        leg.lock.copy(point)
        leg.lock.y=height(point.x,point.z)
        leg.planted=next
        if(distance<62)stampHoof(leg.lock,forward,t,i<2)
        if(camera.position.distanceToSquared(point)<30*30){
          spray.impact(leg.lock,t)
          mooseSound(leg.lock)
          if(i===1)mooseSound(head.getWorldPosition(delta),true)
        }
      }
      // Blend a short stance constraint into the original foot tracks.
      // Convert corrections to parent space to retain the authored toe roll.
      const age=next-leg.planted
      const floor=height(point.x,point.z)+.061
      const weight=1-smooth(age,1.25,3.1)
      delta.subVectors(leg.lock,point).multiplyScalar(weight)
      delta.y=(floor-point.y)*Math.max(weight,1-smooth(point.y-floor,0,.14))
      delta.clampLength(0,.19)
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
    shadow.dispose()
    high.dispose();low.dispose()
    for(const tex of new Set(Object.values(mat)))if(tex?.isTexture)tex.dispose()
    mat.dispose()
    spray.dispose()
  }

  run=(dt,t)=>{
    const end=frame+dt*30
    // Evaluate at the actual impact even if a mobile frame spans the key.
    for(;;){
      const cycle=Math.floor(beat/4), footIndex=beat%4
      const strike=Math.floor(cycle/3)*77+(cycle%3)*26+contacts[footIndex]
      if(strike>end)break
      pose(strike,t-(end-strike)/30,footIndex)
      beat++
    }
    pose(end,t,-1)
    const range=camera.position.distanceTo(center)
    camera.updateMatrixWorld()
    frustum.setFromProjectionMatrix(clipMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    model.visible=frustum.intersectsSphere(bounds)
    mesh.geometry=range>17?low:high
    spray.update(t)
    if(model.visible && range<20){
      if(range<12 || t-lastShadow>=.04){shadow.cast();lastShadow=t}
    }else shadow.clear()
    // Continue into the lower valley when the player tracks the animal
    // instead of unloading it on the first turn out of frame.
    if((distance>34 && !model.visible && range>23) || distance>94){
      dispose()
      return true
    }
  }
}
