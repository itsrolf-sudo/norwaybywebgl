import * as T from 'three'
import {scene,camera,U} from './main.js'
import {Batch,surface,world,cabinFrame} from './geo.js'
import {taps} from './taps.js'
import {sinkX,sinkZ,drainZ} from './kitchen-sink.js'
import {propActions as hooks,refreshContact,occupied} from './props.js'
import {retrieveServing,moveServing,dinnerBite,snackPrompt,snackTick,resetSnack} from './snacks.js'
import {tableSound} from './sound.js'

const stack=[],clean=new Set(),wet=new Set(),cx=-6.841,cz=-9.72,shelf=1.777
const inv=cabinFrame.clone().invert(),ray=new T.Ray(),point=new T.Vector3()
const basin=new T.Box3(new T.Vector3(sinkX-.34,.82,sinkZ-.2),new T.Vector3(sinkX+.34,.99,sinkZ+.2))
const cupboard=new T.Box3(new T.Vector3(cx-.29,1.73,-9.92),new T.Vector3(cx+.29,2.77,-9.44))
const hinge=new T.Group(),tap=taps[0],smooth=T.MathUtils.smoothstep
let opening=false,angle=0,inSink,washing,elapsed=0,fx,destination,landing,near=false
const dishes=o=>!o.serving && (o.empty || o.label==='plate' || o.mealEmpty?.())
const inRange=box=>near && ray.intersectBox(box,point) && point.distanceTo(ray.origin)<2.28
const storedHeight=()=>stack.reduce((h,o)=>h+o.h+.003,shelf)
function build(batch,material){
  const g=batch.geo(),n=g.attributes.position.count
  const light=new Float32Array(n*3)
  for(let i=0;i<n;i++)light.set([.285+.07*g.attributes.normal.getY(i),.014,.91],i*3)
  g.setAttribute('baked',new T.BufferAttribute(light,3))
  return new T.Mesh(g,material)
}
function timber(){
  const a=new Batch()
  a.uvShift=.8
  return a
}
function cabinet(){
  const body=timber(),door=timber(),wood=0x70432c
  const material=surface({LODGE:1,MOVED_PROP:1},{side:T.FrontSide})
  const frame=new T.Group()
  frame.applyMatrix4(cabinFrame)
  frame.position.copy(world(cx,0,cz))
  scene.add(frame)
  body.box(0,2.24,-.19,.592,1.06,.024,0x4a2a19,1)
  for(const side of [-1,1])body.box(side*.283,2.24,0,.023,1.06,.37,wood,1)
  for(const y of [shelf,2.27,2.76])body.box(0,y-.014,0,.56,.028,.374,wood,1)
  door.box(.293,2.237,0,.589,1.074,.032,wood,1,null,.004)
  door.box(.293,1.833,.036,.189,.023,.067,0xc99a61,3,null,.003)
  hinge.position.set(-.293,0,.195)
  hinge.add(build(door,material))
  frame.add(build(body,material),hinge)
}
function toggle(){
  opening=!opening
  tableSound(world(cx,1.833,cz),'wood')
}
function doorPrompt(){
  hooks.focus=mark=>mark(world(cx,2.23,-9.51),.3,.54,.04)
  hooks.act=toggle
  return opening?'Close cabinet':'Open cabinet'
}
// The food residue and thin film follow the dish, including while lifted.
// Render only dirty or still wet dishes, using a shared shader program.
function stain(o){
  if(!o.film){
    const material=new T.ShaderMaterial({
      uniforms:{dirt:{value:1},wet:{value:0},solar:U.solar,skyRatio:U.skyRatio,roomLights:U.roomLights},
      transparent:true,depthWrite:false,
      vertexShader:`varying vec2 st;varying vec3 view;
      void main(){vec4 w=modelMatrix*vec4(position,1.);view=cameraPosition-w.xyz;
        st=uv*2.-1.;gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader:`varying vec2 st;varying vec3 view;
      uniform float dirt,wet;uniform vec3 solar,skyRatio;uniform vec2 roomLights;
      float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
      void main(){
        float r=length(st),seed=hash(floor(st*10.));
        float crumb=(1.-smoothstep(.07,.19,length(fract(st*10.)-.5)))*step(.83,seed);
        float streak=.34*(1.-smoothstep(.01,.075,abs(r-.61-.06*sin(st.x*8.))))*smoothstep(-.5,.3,st.x);
        float alpha=(crumb+streak+.11*(1.-r))*dirt;
        vec3 refl=reflect(-normalize(view),vec3(0.,1.,0.));
        float light=pow(max(0.,dot(refl,solar)),34.)+roomLights.y*.32;
        float film=wet*(.07+.44*light);
        gl_FragColor=vec4(mix(vec3(.126,.043,.009),skyRatio+vec3(.57,.45,.32)*roomLights.y,film/(alpha+film+.001)),
          (alpha+film)*(1.-smoothstep(.85,1.,r)));
      }`
    })
    o.film=new T.Mesh(new T.PlaneGeometry(o.w*1.18,o.w*1.18),material)
    o.film.rotation.x=-Math.PI/2
    scene.add(o.film)
  }
  o.dirty=true
  refreshContact(o)
  clean.delete(o)
  wet.delete(o)
  o.film.material.uniforms.dirt.value=1
  o.film.material.uniforms.wet.value=0
  o.film.visible=true
  moveFilm(o)
}
function moveFilm(o){
  moveServing(o)
  if(!o.film)return
  const height=o.mealEmpty?.() ? .012 : o.food==='riskrem' ? .011 : .0096
  o.film.position.copy(world(o.pos.x,o.pos.y+height,o.pos.z))
}
function suds(){
  const group=new T.Group()
  group.applyMatrix4(cabinFrame)
  const sponge=timber()
  sponge.box(0,.009,0,.067,.018,.046,0xe8ba52,4,null,.006)
  sponge.box(0,.002,0,.066,.006,.046,0x315440,4,null,.002)
  const pad=build(sponge,surface({LODGE:1,MOVED_PROP:1},{side:T.FrontSide}))
  const foam=new T.InstancedMesh(new T.SphereGeometry(1,7,5),new T.ShaderMaterial({
    uniforms:{power:U.roomLights,sky:U.skyRatio},transparent:true,depthWrite:false,
    vertexShader:`varying float rim;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);
      rim=1.-abs(dot(normalize(mat3(modelMatrix)*normal),normalize(cameraPosition-w.xyz)));
      gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader:`varying float rim;uniform vec2 power;uniform vec3 sky;
      void main(){gl_FragColor=vec4(vec3(.91,.94,1.)*(.095+power.y*.61+sky*.4),.22+.68*rim);}`
  }),54)
  foam.frustumCulled=false
  group.add(foam,pad);scene.add(group)
  return {group,foam,pad,matrix:new T.Matrix4()}
}
function waterHeight(y){
  if(!tap.mesh)return
  tap.mesh.position.y=y
  tap.mesh.material.uniforms.start.value.y=tap.head.y-y
}
function wash(dt){
  const o=inSink
  if(!tap.on || camera.position.distanceToSquared(world(sinkX,.93,sinkZ))>5.3){
    o.pos.set(sinkX,.829,sinkZ)
    o.move(world(...o.pos))
    moveFilm(o)
    refreshContact(o)
    fx.group.visible=false
    washing=hooks.busy=false
    return
  }
  const previous=elapsed
  elapsed+=dt
  const scrub=smooth(elapsed,0,.35)*(1-smooth(elapsed,2.1,2.64))
  const rinse=smooth(elapsed,2,3.1)
  // Brace the plate in the basin, then raise it through the stream and
  // return it to the sloped bottom. Keep the faucet endpoint on the glaze.
  const lift=smooth(elapsed,.12,.61)*(1-smooth(elapsed,3.04,3.5))
  o.pos.set(sinkX+.016*scrub*Math.sin(elapsed*5),.829+lift*(.024+.047*rinse),sinkZ-.031*lift*rinse)
  o.move(world(...o.pos))
  moveFilm(o)
  refreshContact(o)
  const y=o.pos.y+.011
  waterHeight(y)
  const {foam,pad,group,matrix}=fx
  group.visible=true
  pad.visible=elapsed<2.65
  const x=sinkX+.046*Math.sin(elapsed*10)*scrub
  const z=o.pos.z+.035*Math.cos(elapsed*8)*scrub-.079*rinse
  pad.position.set(x,y+.072*(1-scrub),z)
  pad.rotation.y=.46*Math.sin(7*elapsed)
  const amount=smooth(elapsed,.04,.74)*(1-smooth(elapsed,2.35,3.45))
  for(let j=0;j<54;j++){
    const t=(elapsed*3.7+j*.618)%1,a=j*2.4
    const spray=j<16
    const r=spray?.055*t:.076*Math.sqrt(j/54)
    const size=spray?.0019*(1-t):(.003+.004*Math.sin(j)**2)*amount
    matrix.makeScale(size,size*(spray?1.85:1),size)
    matrix.setPosition(sinkX+Math.sin(a)*r,y+.004+(spray?.21*t*(1-t):.003*Math.sin(a+elapsed)),
      (spray?drainZ:sinkZ)+Math.cos(a)*r)
    foam.setMatrixAt(j,matrix)
  }
  foam.instanceMatrix.needsUpdate=true
  const uniforms=o.film.material.uniforms
  uniforms.dirt.value=1-smooth(elapsed,.16,2.8)
  uniforms.wet.value=smooth(elapsed,.1,2.2)
  if(Math.floor(previous*4)!==Math.floor(elapsed*4))tableSound(tap.drain,elapsed<2.4?'scrub':'splash')
  if(elapsed>=3.5){
    group.visible=false
    o.dirty=hooks.busy=washing=false
    wet.add(o);clean.add(o)
    tableSound(tap.drain,'ceramic')
  }
  return ''
}
function tick(dt,free,held,phase){
  hooks.act=hooks.focus=hooks.retrieve=hooks.serve=destination=null
  hooks.alternate=hooks.destination=false
  const prev=angle
  angle=T.MathUtils.clamp(angle+(opening?1:-1)*dt*1.7,0,1)
  if(prev!==angle)hinge.rotation.y=-1.63*smooth(angle,0,1)
  for(const o of wet){
    const film=o.film.material.uniforms.wet
    film.value=Math.max(0,film.value-dt/18)
    if(!film.value){o.film.visible=false;wet.delete(o)}
  }
  if(inSink)waterHeight(inSink.pos.y+.011)
  if(washing)return wash(dt)
  const msg=snackTick(dt,clean)
  if(msg!=null)return msg
  if((!held && !free) || phase==='lower')return
  camera.getWorldDirection(ray.direction).transformDirection(inv)
  ray.origin.copy(camera.position).applyMatrix4(inv)
  near=ray.origin.y<2.3 && ray.origin.z> -9.16 && ray.origin.z< -7.18
  if(!held && inRange(cupboard)){
    if(opening && angle===1 && stack.length && point.y<storedHeight()+.09){
      hooks.retrieve=stack.at(-1)
      return
    }
    return doorPrompt()
  }
}
function aim(o){
  if(o.serving)return retrieveServing(o)
  if(o===inSink){
    if(!tap.on){
      hooks.act=()=>{tap.on=true}
      hooks.alternate=true
      return 'Turn tap on'
    }
    if(o.dirty){
      hooks.act=()=>{fx??=suds();elapsed=0;hooks.busy=washing=true}
      hooks.alternate=true
      return 'Wash Plate'
    }
  }
  if(o.mealEmpty?.() && !o.dirty)return 'Pick up dinner plate'
  if(o.empty || o.mealEmpty?.())return o.dirty?'Pick up dirty plate':'Pick up clean plate'
  return snackPrompt(o)
}
function site(o,out){
  if(!dishes(o))return
  if(o.mealEmpty?.() && !o.dirty && ray.direction.y<-.08){
    const d=(o.home.y-ray.origin.y)/ray.direction.y
    if(d>0 && d<2.22 && ray.at(d,point).distanceTo(o.home)<.18){
      if(occupied(o.home.x,o.home.y,o.home.z,o.w,o.d,o.h))return "Setting occupied"
      out.copy(o.home)
      hooks.destination=true
      return 'Return to place setting'
    }
  }
  if(inRange(cupboard)){
    if(!opening)return doorPrompt()
    if(angle<1)return 'Opening cabinet'
    if(o.dirty)return 'Wash plate first'
    if(storedHeight()+o.h>2.23)return 'Shelf full'
    out.set(cx,storedHeight(),cz)
    destination='shelf'
    hooks.destination=true
    return 'Store clean plate'
  }
  if(inRange(basin)){
    if(inSink)return 'Sink occupied'
    out.set(sinkX,.829,sinkZ)
    destination='sink'
    hooks.destination=true
    return 'Place in sink'
  }
}
function landed(o){
  if(!landing)return
  o.supportY=o.pos.y
  if(landing==='sink'){
    inSink=o
    if(!o.film)stain(o)
  }else{
    o.storageHidden=true
    stack.push(o)
  }
  landing=null
  refreshContact(o)
  tableSound(world(...o.pos),'ceramic')
}
// Keep the dish level through the opening and lift above the rolled sink rim.
let leaving,leavingHeight
function path(o,down,t){
  const place=down?landing:leaving
  if(!place || t===1)return
  const f=down?t:1-t
  if(place==='sink'){
    o.pos.y+=.118*Math.sin(Math.PI*f)
  }else if(place==='shelf'){
    const height=down?storedHeight():leavingHeight
    const near=smooth(f,.32,.78)
    o.pos.x+=(cx-o.pos.x)*near
    o.pos.z+=(-9.18-.54*smooth(f,.65,1)-o.pos.z)*near
    o.pos.y+=(height+.044*Math.sin(Math.PI*f)-o.pos.y)*near
  }
}
function lift(o){
  leaving=o===inSink?'sink':o===stack.at(-1)?'shelf':null
  if(leaving==='shelf')leavingHeight=o.pos.y
  if(o===inSink){inSink=null;waterHeight(tap.drain.y)}
  if(o===stack.at(-1))stack.pop()
  o.storageHidden=false
  o.supportY=undefined
}
function reset(items){
  for(const o of items){
    resetSnack(o)
    if(o.film)o.film.visible=false
    o.dirty=o.storageHidden=false
    o.supportY=undefined
  }
  stack.length=0;wet.clear();clean.clear()
  if(fx)fx.group.visible=false
  waterHeight(tap.drain.y)
  hinge.rotation.y=angle=elapsed=0
  inSink=landing=destination=hooks.act=hooks.retrieve=hooks.focus=null
  hooks.serve=null
  opening=hooks.busy=washing=false
}
export function installWashing(){
  cabinet()
  Object.assign(hooks,{dinnerBite,refill(o){
    wet.delete(o)
    if(o.film)o.film.visible=false
    refreshContact(o)
  },path,tick,aim,site,landed,lift,reset,moved:moveFilm,soil:stain,lower:()=>{landing=destination}})
}
