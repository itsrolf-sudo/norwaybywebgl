import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { camera, near, scene, updateShadow, V } from './main.js'
import { world, rounds } from './geo.js'
import { ground } from './land.js'
import { cabinSkin } from './companion.js'
import { prepared } from './checklist.js'
import { prepareGreeting, greet, stopGreeting, voicePose } from './sound.js'
import { cues } from './santa-speech.js'

let santa, retired = false
const frustum = new T.Frustum(), clip = new T.Matrix4()
const eye = new T.Vector3(), target = new T.Vector3()
const inverseHead = new T.Quaternion(), correction = new T.Quaternion(), axis = new T.Vector3()

// Bind-space metres. The lip colour is painted into the continuous facial
// surface. Remap that strip once, before both detail levels share positions.
const lipX = -.012, lipY = 1.651, lift = .018, lipZ = .146
function alignLips(pos) {
  const smooth = T.MathUtils.smoothstep
  for (let i=0; i<pos.count; i++) {
    const y = pos.getY(i)*.95+.95
    if (y<=1.604 || y>=1.677) continue
    const x = Math.abs(pos.getX(i)*.95-lipX), z = pos.getZ(i)*.95
    if (x>=.041 || z<=.114) continue
    // Lift the downturned corners along the chin slope. Keep the mapping
    // monotone up to the fixed lower boundary of the mustache.
    const corner = .006*smooth(x,.003,.023)
    const seam = lipY-corner
    const below = smooth(y,1.604,seam)
    const above = Math.max(0,y-seam)/(1.677-seam)
    const weight = (1-smooth(x,.018,.041))*smooth(z,.114,.135)
    const rise = (lift+.55*corner)*weight*below*(1-above)
    pos.setXYZ(i,pos.getX(i),(y+rise-.95)/.95,(z-rise*.41)/.95)
  }
}

function winterSkin(mat, voice, blink) {
  mat.metalness = 0
  mat.normalScale.multiplyScalar(.62)
  cabinSkin(mat, `
    vec3 nw=inverseTransformDirection(normal,viewMatrix);
    vec3 sky=mix(vec3(.29,.24,.28),vec3(.26,.32,.49),nw.y*.5+.5);
    float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
    outgoingLight=diffuseColor.rgb*(sky*skyRatio+3.36*sunTint*sun*(max(0.,dot(nw,solar))+.13*rim))
      +skyRatio*reflectedLight.indirectSpecular;`)
  const shade = mat.onBeforeCompile
  mat.customProgramCacheKey = () => 'santa-winter'
  mat.onBeforeCompile = s => {
    shade(s)
    s.uniforms.speech = {value:voice}
    s.uniforms.lids = blink
    // Undo the normalized position scale in the inverse bind matrices.
    // Masks measured on the original textured surface, before skinning.
    s.fragmentShader = 'varying float lipOcclusion;\n' + s.fragmentShader.replace(
      '#include <map_fragment>',
      '#include <map_fragment>\n diffuseColor.rgb*=1.-lipOcclusion;'
    )
    s.vertexShader = 'varying float lipOcclusion; uniform vec4 speech; uniform float lids;\n' +
      s.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      vec3 p=position*.95+vec3(0.,.95,0.);
      lipOcclusion=0.;
      if(p.y>1.59 && p.y<1.79 && p.z>.06){
        vec3 d=p-vec3(${lipX},${lipY+lift},${lipZ});
        float x=abs(d.x);
        if(x<.029 && abs(d.y)<.023 && p.z>.122){
          float seam=d.y+.0027*smoothstep(.003,.023,x);
          float lip=(1.-smoothstep(.009,.029,x))*smoothstep(.122,.14,p.z)
                   *smoothstep(-.019,-.004,seam)*(1.-smoothstep(.001,.006,seam));
          float lower=1.-smoothstep(-.004,.001,seam);
          float openJaw=speech.x*(1.-.16*speech.z);
          float spread=speech.w*smoothstep(.003,.017,x);
          transformed.y+=lip*(openJaw*(.00043-.0049*lower)+.0009*spread);
          transformed.x+=lip*d.x*(.077*speech.w-.112*speech.z);
          transformed.z+=lip*(.00155*speech.z-.00065*openJaw*lower);
          lipOcclusion=lip*openJaw*.89*(1.-smoothstep(.0006,.004,abs(seam+.001)));
        }
        vec2 lid=vec2(abs(p.x+.014)-.037,p.y-1.744);
        float mask=(1.-smoothstep(.52,1.,length(lid/vec2(.028,.019))))*smoothstep(.07,.103,p.z);
        transformed.y-=mask*lids*lid.y*.82;
        transformed.y+=.0018*speech.y*(1.-smoothstep(.008,.029,length(lid-vec2(0.,.023))));
      }`)
  }
}

function footprint(model) {
  const plane=new T.PlaneGeometry(1.22,.86,22,16).rotateX(-Math.PI/2)
  const pos=plane.attributes.position, colors=[]
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i),z=pos.getZ(i)
    const q=model.localToWorld(V(x,0,z))
    pos.setXYZ(i,q.x,ground(q.x,q.z)+.012,q.z)
    const foot=((Math.abs(x)-.2)/.108)**2+((z-.05)/.175)**2
    colors.push(.05,.05,.09,.5*Math.exp(-foot)+.23*Math.exp(-10*x*x-21*z*z))
  }
  plane.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const mesh=new T.Mesh(plane,new T.MeshBasicMaterial({vertexColors:true,transparent:true,depthWrite:false}))
  scene.add(mesh)
  return mesh
}

export async function mountSanta() {
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const [{scene:model,animations},indices]=await Promise.all([
    loader.loadAsync(resources['santa.glb']),
    fetch(resources['santa.lod']).then(r=>r.arrayBuffer())
  ])
  const mesh=model.getObjectByProperty('isSkinnedMesh',true)
  const high=mesh.geometry,low=new T.BufferGeometry()
  alignLips(high.attributes.position)
  for(const [name,attr] of Object.entries(high.attributes))low.setAttribute(name,attr)
  low.setIndex(new T.BufferAttribute(new Uint32Array(indices),1))
  mesh.frustumCulled=false
  const p=world(2.27,0,7.46)
  p.y=ground(p.x,p.z)-.043
  model.position.copy(p)
  model.rotation.y=-.22
  const mixer=new T.AnimationMixer(model)
  mixer.clipAction(animations[0]).play()
  mixer.update(0)
  const blink={value:0}, voice=new T.Vector4(0,0,0,0)
  winterSkin(mesh.material,voice,blink)
  const collider={x:p.x,z:p.z,r:.36}
  const g={model,mesh,high,low,mixer,blink,voice,p,collider,head:model.getObjectByName('Head'),
    chest:model.getObjectByName('Spine2'),bounds:new T.Sphere(p.clone().add(V(0,.94,0)),1.27),
    time:0,blinkAt:2,turn:0,wait:0,next:0,elapsed:0}
  const bind=mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(g.head)]
  g.forward=V(0,0,1).transformDirection(bind)
  g.gaze=new T.Quaternion()
  g.mouth=new T.Object3D()
  g.mouth.position.set(lipX,lipY+lift-.95,lipZ).divideScalar(.95).applyMatrix4(bind)
  g.head.add(g.mouth)
  if(retired) { dispose(g); return }
  santa=g
  rounds.push(collider)
  near.add(model)
  g.contact=footprint(model)
  updateShadow()
  if(DEBUG) window.santa=g
}

function dispose(g) {
  stopGreeting(g)
  g.model.removeFromParent()
  g.mixer.stopAllAction()
  g.mixer.uncacheRoot(g.model)
  g.high.dispose()
  g.low.dispose()
  g.mesh.skeleton.dispose()
  const mat=g.mesh.material
  for(const tex of new Set(Object.values(mat).filter(t=>t?.isTexture))){
    tex.dispose()
    tex.image?.close?.()
  }
  mat.dispose()
  if(g.contact){
    g.contact.removeFromParent()
    g.contact.material.dispose()
    g.contact.geometry.dispose()
    const i=rounds.indexOf(g.collider)
    if(i>=0)rounds.splice(i,1)
    updateShadow()
  }
  if(DEBUG) delete window.santa
}

export function updateSanta(dt,p,feet,active) {
  if(retired)return
  const g=santa
  // The solid bedroom partition hides the entrance and its cast shadow.
  if(prepared() || (feet<1 && p.z< -10.18 && p.z>=-16.55 && p.x>=-3.23 && p.x<4.99)){
    retired=true
    santa=null
    if(g)dispose(g)
    return
  }
  if(!g)return
  if(active && !g.clips && g.next<2)g.clips=prepareGreeting(cues)
  const d=Math.hypot(camera.position.x-g.p.x,camera.position.z-g.p.z)
  g.outside=p.z>3.92 && feet<1
  if(!g.pending && g.clips && g.next<2){
    const id=g.next
    g.wait=g.outside && d<3.45 ? g.wait+dt : 0
    if(g.outside && (id===0 ? d<4.35 : g.wait>=3.4)){
      g.pending=true
      greet(g,id,()=> {
        if(retired || !g.outside || (id && g.wait<3.4))return false
        g.next++
        return true
      }).finally(()=>{g.pending=false;g.wait=0;if(g.next===2)g.clips=null})
    }
  }
  g.elapsed+=dt
  camera.updateMatrixWorld()
  const visible=frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(g.bounds)
  g.mesh.visible=g.contact.visible=visible
  if(!visible && g.talking==null)return
  if(d>9 && g.elapsed<.066)return
  const step=Math.min(g.elapsed,.12)
  g.elapsed=0
  g.time+=step
  if(d>6)g.mesh.geometry=g.low
  else if(d<5.5)g.mesh.geometry=g.high
  g.mixer.update(step*(.86-.19*g.turn))
  const t=g.time
  g.chest.rotateX(.008*Math.sin(t*2.06))
  const speaking=g.talking!=null
  g.turn=T.MathUtils.damp(g.turn,speaking?1:0,5,step)
  g.head.getWorldPosition(eye)
  // Follow relative to the animated head, including the bow in the idle.
  g.head.getWorldQuaternion(inverseHead).invert()
  target.copy(camera.position).sub(eye).normalize().applyQuaternion(inverseHead)
  axis.crossVectors(g.forward,target).normalize()
  const angle=g.forward.angleTo(target)
  const follow=1-T.MathUtils.smoothstep(angle,1.5,2.45)
  correction.setFromAxisAngle(axis,Math.min(.67,angle*.82)*follow*g.turn)
  g.gaze.slerp(correction,1-Math.exp(-step*8))
  g.head.quaternion.multiply(g.gaze)
  g.head.rotateX(g.turn*.027*Math.sin(t*4.2))
  // Smooth the sampled phoneme envelope with a short frame-rate independent
  // release, including the last syllable when the voice queue clears.
  const round=g.voice.z, spread=g.voice.w
  g.voice.z=g.voice.w=0
  const jaw=voicePose(g)
  const blend=1-Math.exp(-step*49)
  g.voice.x+=(jaw-g.voice.x)*blend
  g.voice.z=round+(g.voice.z-round)*blend
  g.voice.w=spread+(g.voice.w-spread)*blend
  g.voice.y=Math.max(g.voice.x,g.voice.y*Math.exp(-step*6))
  g.blink.value=Math.max(0,1-Math.abs(t-g.blinkAt)/.102)
  if(t>g.blinkAt+.11)g.blinkAt=t+2.4+Math.random()*3.2
}
