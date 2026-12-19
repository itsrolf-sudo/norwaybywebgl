import * as T from 'three'
import {common} from './shaders.js'
import {crystal} from './crystal.js'
import {sipAngle,retained,surfaceHeight,rim,radius} from './wine-bowl.js'
import {wineMesh} from './wine-mesh.js'

const {min,max,exp,sin,cos,abs,hypot}=Math
const clamp=T.MathUtils.clamp
const axis=new T.Vector3(),point=new T.Vector3(),up=new T.Vector3(),velocity=new T.Vector3()
const acceleration=new T.Vector3(),orientation=new T.Quaternion()
const stepMatrix=new T.Matrix4()

// Small-signal first lateral mode of a circular free surface. Integrate the
// damped oscillator analytically at constant forcing over each time step.
function spring(f,dt,ml){
  const frequency=14+5*min(1,ml/60),drag=3.9
  const a=cos(frequency*dt),b=sin(frequency*dt)/frequency,d=exp(-drag*dt)
  const k=frequency*frequency+drag*drag
  const x=f.x-acceleration.x,z=f.z-acceleration.z
  f.x=acceleration.x+d*((a+drag*b)*x+b*f.vx)
  f.z=acceleration.z+d*((a+drag*b)*z+b*f.vz)
  f.vx=d*((a-drag*b)*f.vx-k*b*x)
  f.vz=d*((a-drag*b)*f.vz-k*b*z)
}

// Small pooled beads form a connected jet at the low lip, then separate
// ballistically. The pool is shared, since only the player can free-pour.
function runoff(scene,mat,landing){
  const pool=Array.from({length:64},()=>({p:new T.Vector3(),v:new T.Vector3(),life:0}))
  const mesh=new T.InstancedMesh(new T.SphereGeometry(1,6,5),mat,pool.length)
  mesh.visible=mesh.frustumCulled=false
  scene.add(mesh)
  let next=0,live=false,carry=0
  const vertical=new T.Vector3(0,1,0),size=new T.Vector3(),lip=new T.Vector3()
  function emit(f,rate,dt){
    const pose=f.pose
    const horizontal=hypot(up.x,up.z)
    if(horizontal>1e-6)lip.set(-radius*up.x/horizontal,rim,-radius*up.z/horizontal)
    else lip.set(0,rim,-radius)
    lip.multiplyScalar(.001).applyMatrix4(pose)
    axis.set(0,1,0).transformDirection(pose)
    const amount=min(rate*dt*3,dt*150)
    const floor=landing(lip)
    carry+=amount
    while(carry>=1){
      carry--
      const bead=pool[next++%pool.length]
      bead.life=1
      bead.p.copy(lip)
      bead.v.copy(f.velocity).multiplyScalar(.52).addScaledVector(axis,.23+.05*sin(next*1.7))
      bead.v.y-=.12
      const lag=carry*dt/amount
      bead.p.addScaledVector(bead.v,-lag)
      bead.floor=floor
      bead.width=(.0016+.0018*min(1,rate/140))*(.95+.09*sin(next*11))*f.scale
      live=true
    }
  }
  function step(dt){
    if(!live)return
    let n=0
    for(const bead of pool){
      if(bead.life<=0)continue
      const {p,v,width}=bead
      p.addScaledVector(v,dt);p.y-=4.905*dt*dt
      v.y-=9.81*dt
      bead.life-=dt
      if(p.y<=bead.floor || bead.life<=0){bead.life=0;continue}
      const speed=v.length()
      orientation.setFromUnitVectors(vertical,axis.copy(v).normalize())
      size.set(width,width+min(.013,speed*.004),width)
      mesh.setMatrixAt(n++,stepMatrix.compose(p,orientation,size))
    }
    mesh.count=n
    live=mesh.visible=n>0
    if(live)mesh.instanceMatrix.needsUpdate=true
  }
  function reset(){
    for(const b of pool)b.life=0
    carry=next=0
    live=mesh.visible=false
  }
  return {step,emit,reset}
}

export function wineLiquid(glasses,levels,U,scene,jetMaterial,landing){
  const films=glasses.map(()=>new T.Vector4())
  const waves=glasses.map(()=>new T.Vector4())
  const axes=glasses.map(()=>new T.Vector4())
  const planes=glasses.map(()=>new T.Vector4(0,1,0,0))
  const batch=wineMesh(glasses,wineMaterial(U,waves,axes))
  U.winePlane={value:planes}
  scene.add(batch.mesh)
  U.wineFilm={value:films}
  const wet=U.wineWet={value:new T.Vector3()}
  const spill=runoff(scene,jetMaterial,landing)
  const states=glasses.map(g=>({
    pose:new T.Matrix4().setPosition(g.base),last:g.base.clone(),velocity:new T.Vector3(),
    x:0,z:0,vx:0,vz:0,energy:0,ml:0,active:false,contact:0,moved:false,scale:1,far:false
  }))
  function place(i,pose,contact=0){
    const f=states[i]
    f.pose.copy(pose)
    f.contact=contact
    f.moved=f.active=true
  }
  function disturb(i,amount){
    const f=states[i]
    f.energy=max(f.energy,amount)
    f.active=true
  }
  function update(elapsed,eye){
    const dt=clamp(elapsed,.0001,.1)
    let dirty=false
    for(let i=0;i<states.length;i++){
      const f=states[i],pose=f.pose
      const wetness=wet.value.getComponent(i)
      if(wetness)wet.value.setComponent(i,wetness<.01?0:wetness*exp(-dt*.83))
      let ml=levels[i]
      // Hysteresis keeps a stationary glass asleep until its projected
      // size changes enough to warrant a single geometry refresh.
      const far=ml>0 && point.setFromMatrixPosition(pose).distanceToSquared(eye)>(f.far?25:49)
      if(!f.active && ml===f.ml && far===f.far)continue
      f.far=far
      f.scale=pose.getMaxScaleOnAxis()
      // Track a point inside the bowl rather than the foot. Rotation about
      // the wrist or lip then contributes to the fluid's acceleration.
      point.set(0,.154,0).applyMatrix4(pose)
      velocity.subVectors(point,f.last).divideScalar(dt)
      if(velocity.lengthSq()>64 || !f.ml)velocity.setScalar(0)
      acceleration.subVectors(velocity,f.velocity).multiplyScalar(.019/dt)
      acceleration.y=0
      acceleration.clampLength(0,.205)
      f.last.copy(point)
      f.velocity.copy(velocity)
      spring(f,dt,ml)
      f.energy=max(f.energy*exp(-4.8*dt),min(1,.32*hypot(f.vx,f.vz)))
      const residual=abs(f.x)+abs(f.z)+.08*(abs(f.vx)+abs(f.vz))
      const still=!f.moved && (far || (residual<.0006 && f.energy<.004))
      if(still)f.x=f.z=f.vx=f.vz=f.energy=0
      f.active=!still && ml>0
      f.moved=false
      const film=films[i]
      let strength=wet.value.getComponent(i)
      if(ml>0){
        orientation.setFromRotationMatrix(stepMatrix.extractRotation(pose)).invert()
        const weight=1-f.contact
        up.set(f.x*weight,1,f.z*weight).normalize().applyQuaternion(orientation)
        const tilt=Math.acos(clamp(up.y,-1,1))
        const excess=ml-retained(tilt)
        if(excess>.001 && !f.contact){
          const loss=min(excess,excess*(1-exp(-dt*7.5))+.35*dt)
          f.active=true
          spill.emit(f,loss/dt,dt)
          ml=levels[i]=ml-loss<.005?0:ml-loss
        }
        // Until excess has cleared the rim, pin the moving contact line to
        // that lip. The glass never contains more than the tilted bowl fits.
        const angle=min(tilt,sipAngle(ml)),s=sin(angle),c=cos(angle)
        const horizontal=hypot(up.x,up.z)
        if(horizontal<1e-8)up.set(0,c,s)
        else up.set(up.x*s/horizontal,c,up.z*s/horizontal)
        const h=surfaceHeight(ml,c,s)
        if(angle>.12 && (strength<.05 || angle>=Math.acos(clamp(film.y,-1,1))-.015)){
          film.set(up.x,up.y,up.z,h*.001)
          strength=min(1,angle*1.8)
        }
        planes[i].set(up.x,up.y,up.z,h*.001)
        waves[i].set(far?0:f.energy,point.x,point.y,point.z)
        axis.set(0,1,0).transformDirection(pose)
        axes[i].set(axis.x,axis.y,axis.z,1000/f.scale)
        if(ml>0)batch.shape(i,pose,up,h,far)
        dirty=true
      }
      if(!ml && f.ml){
        planes[i].set(0,1,0,0)
        glasses[i].count=0
        dirty=true
      }
      f.ml=ml
      if(strength<.01)strength=0
      wet.value.setComponent(i,strength)
    }
    if(dirty)batch.commit()
    spill.step(dt)
  }
  function reset(){
    spill.reset()
    wet.value.setScalar(0)
    for(let i=0;i<states.length;i++){
      const f=states[i]
      f.x=f.z=f.vx=f.vz=f.ml=f.contact=f.energy=glasses[i].count=0
      f.moved=f.active=f.far=false
      f.pose.identity().setPosition(glasses[i].base)
      f.last.copy(glasses[i].base)
      f.velocity.setScalar(0)
      planes[i].set(0,1,0,0)
      films[i].setScalar(0)
      waves[i].setScalar(0)
    }
    batch.commit()
  }
  return {place,disturb,update,reset}
}

// One opaque depth-writing pass with probe transmission. The optical path
// through a short chord stays ruby while the centre absorbs green and blue.
// A separate screen copy or refraction render is unnecessary.
function wineMaterial(U,waves,axes){
  return new T.ShaderMaterial({
    uniforms:{...U,waves:{value:waves},axes:{value:axes}},
    vertexShader:`
      attribute vec3 wine;
      uniform vec4 waves[3],axes[3];
      varying vec3 w,n,relative,axis;
      varying vec3 params;
      void main(){
        w=position;
        n=normal;
        vec4 wave=waves[int(wine.z)];
        vec4 bowl=axes[int(wine.z)];
        axis=bowl.xyz;
        relative=(w-wave.yzw)*bowl.w;
        params=vec3(wine.xy,wave.x);
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:common+crystal+`
      varying vec3 w,n,relative,axis;
      varying vec3 params;
      void main(){
        vec3 N=normalize(n),v=normalize(eye-w);
        float edge=0.;
        bool surface=params.y>=0.;
        if(surface){
          edge=1.-smoothstep(0.,.044,params.y);
          vec3 radial=(relative-dot(relative,N)*N)*.001;
          vec3 slope=radial*inversesqrt(.000006+dot(radial,radial));
          // Two damped wave trains propagate in the free surface plane.
          float amp=params.z;
          N-=slope*(edge*.36+amp*.082*sin(420.*length(radial)-19.*tm));
          N+=amp*.044*cos(vec3(220.,165.,284.)*radial.zxy+tm*vec3(14.,17.,-21.));
          N=normalize(N);
        }
        float face=sat(dot(N,v));
        vec3 reflected=reflect(-v,N);
        vec3 bent=refract(-v,N,1./1.345);
        // Air/wine on top and crystal/wine on the sides. The outside
        // air/crystal interface is already rendered by the stemware.
        float F=surface?.02165+.97835*pow(1.-face,5.):.0038+.042*pow(1.-face,5.);
        vec3 ref=skyRatio*textureCube(envMapLocal,reflected).rgb+
          cabinReflection(w,reflected,roomLights,skyRatio,tm);
        vec3 transmitted=skyRatio*textureCube(envMapLocal,bent).rgb;
        vec3 p=cabinAxis(w-vec3(6.32,0.,-19.6));
        float key=mix(roomLights.x,roomLights.y,1.-smoothstep(-5.1,-3.8,p.x));
        float sun=lightAt(w+N*.003)*sunlit(w);
        vec3 light=vec3(1.,.68,.48)*(.09+.46*key)+.29*skyRatio+.59*sunTint*sun;
        // Approximate the path to the back wall with a rounded base
        // and cylindrical upper bowl, using real mm even in the POV rig.
        vec3 delta=relative+axis*12.;
        float dy=dot(bent,axis),y=dot(delta,axis);
        float B=dot(delta,bent);
        float bottom=-B+sqrt(max(0.,B*B+2209.-dot(delta,delta)));
        float A=max(.0001,1.-dy*dy);
        B-=y*dy;
        float wall=(-B+sqrt(max(0.,B*B+A*(2116.-dot(delta,delta)+y*y))))/A;
        float chord=clamp(y+dy*wall>=0.?wall:bottom,0.,120.);
        if(!surface)chord=min(chord,32.+2.7*params.x);
        vec3 transmittance=exp(-vec3(.067,.34,.204)*chord);
        vec3 back=(.14*transmitted+light)*vec3(.61,.048,.105);
        vec3 body=mix(vec3(.036,.00042,.0027)*light,back,transmittance);
        float glint=pow(sat(dot(reflected,solar)),170.);
        ref+=sunTint*(sun*glint*8.);
        gl_FragColor=vec4(body*(1.-F)+ref*(F+.048*edge),1.);
      }`
  })
}
