import * as T from 'three'
import {camera,scene,mat,V} from './main.js'
import {common} from './shaders.js'
import {blockedByDoor} from "./bath-view.js"
import {pantryBlocks} from "./pantry.js"
import {cabinFrame,local,C,S,obstacles} from './geo.js'
import {reachable,yarnSite,yarnRest} from './glass-carry.js'
import {guestInWay} from './family.js'

const probe={x:0,z:0}
const R=.074, v=V(), axis=V(), dir=V(), site=V(), hand=V(), launch=V(), origin=V()
const {hypot,abs,min,max}=Math
let state='rest', action='', elapsed=0, nav, deck=0, floor=.444, awake=false
let mesh,shade,p
// Great-circle bundles with individual plies. Filter the twist before the
// strand itself so the pattern stays attached to the rolling ball at distance.
function build(){
  const group=new T.Group()
  group.applyMatrix4(cabinFrame)
  scene.add(group)
  mesh=new T.Mesh(new T.SphereGeometry(R,44,32),mat(`
    varying vec3 fibre,w;
    varying mat3 basis;
    void main(){
      fibre=normal;basis=mat3(modelMatrix);
      vec4 wp=modelMatrix*vec4(position,1.);
      w=wp.xyz;gl_Position=projectionMatrix*viewMatrix*wp;
    }`,common+`
    varying vec3 fibre,w;
    varying mat3 basis;
    void main(){
      vec3 f=normalize(fibre);
      vec3 a=normalize(vec3(.4,.7,.58));
      float seam=1.;
      for(int i=0;i<9;i++){
        float k=float(i)*2.4;
        vec3 b=normalize(vec3(cos(k),.15+.13*float(i),sin(k)));
        float band=(i==8?.067:.29)-abs(dot(f,b));
        if(band>0.){a=b;seam=band;}
      }
      float u=dot(f,a)*14.7;
      vec3 t=normalize(cross(a,f));
      float pixel=length(fwidth(f))*9.;
      float ridge=sin(6.283*u);
      float resolved=1.-smoothstep(.35,1.,pixel);
      float twist=sin(6.283*(3.*u+dot(f,cross(a,vec3(.52,-.62,.7)))*58.));
      float nap=noise(f*1.86)-.5;
      vec3 n=basis*normalize(f+cross(f,t)*resolved*(.45*ridge+.16*twist)+nap*.18*t);
      vec3 view=normalize(eye-w);
      float key=lightAt(w)*sunlit(w);
      float lamp=mix(roomLights.y,roomLights.x,smoothstep(-5.,-2.,dot(w-vec3(6.32,0.,-19.6),vec3(.925,0.,.38))));
      vec3 light=skyRatio*(.19+.15*n.y)+sunTint*(2.6*key*max(0.,dot(n,solar)));
      light+=vec3(1.,.69,.46)*(.065+lamp*(.44+.37*n.y+.21*n.x));
      float groove=pow(.5-.5*cos(u*6.283),3.);
      float thread=.99+resolved*(.13-.52*groove+.16*twist*(1.-smoothstep(.14,.58,pixel))+.4*nap);
      float fuzz=pow(1.-sat(dot(n,view)),3.);
      vec3 rose=mix(vec3(.9,.22,.36),vec3(1.,.53,.64),.53*fuzz);
      gl_FragColor=vec4(rose*light*thread*mix(.65,1.,smoothstep(0.,.046,seam+pixel*.02)),1.);
    }`))
  shade=new T.Mesh(new T.PlaneGeometry(.22,.22).rotateX(-Math.PI/2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{strength:{value:1}},
    vertexShader:'varying vec2 st;void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 st;uniform float strength;void main(){gl_FragColor=vec4(.017,.007,.012,strength*(1.-smoothstep(.03,.49,length(st-.5))));}'
  }))
  group.add(mesh,shade)
  p=mesh.position
  if(DEBUG)window.yarn={p,v,mesh,shade,get state(){return state},get action(){return action},useYarn}
}
function contact(){
  const gap=max(0,p.y-R-floor)
  shade.visible=gap<.65
  shade.position.set(p.x,floor+.0017,p.z)
  shade.material.uniforms.strength.value=.58/(1+gap*19)
}
export function resetYarn(){
  if(!mesh)build()
  state='rest';action='';elapsed=deck=0;awake=false
  floor=.444
  yarnRest.set(.433,floor,-3.245)
  p.copy(yarnRest);p.y+=R
  mesh.quaternion.identity();v.setScalar(0);contact()
}
export function yarnTarget(){return state==='floor'?p:null}
export function batYarn(dx,dz){
  if(state!=='floor')return
  v.set(dx,.27,dz);awake=true
}
function surface(x,z){
  if(deck)return deck
  if(abs(x-.38)<2.46&&abs(z+3.69)<1.86)return .03
  if(x<.5&&z< -10.98&&z> -14.94)return .023
  return 0
}
function clear(x,z){
  probe.x=x;probe.z=z
  return nav.playable(x,z,deck) && (deck>0 || (!blockedByDoor(probe)&&!pantryBlocks(probe)))
}
function step(dt){
  const dx=v.x*dt,dz=v.z*dt
  if(clear(p.x+dx,p.z)&&!guestInWay(p,p.x+dx,p.z))p.x+=dx
  else v.x*=-.38
  if(clear(p.x,p.z+dz)&&!guestInWay(p,p.x,p.z+dz))p.z+=dz
  else v.z*=-.38
  floor=surface(p.x,p.z)
  v.y-=9.81*dt
  p.y+=v.y*dt
  let speed=hypot(v.x,v.z)
  if(p.y<=floor+R){
    p.y=floor+R
    state='floor'
    v.y=v.y<-.65?-v.y*.23:0
    const drag=max(0,1-dt*(1.35+.52/max(speed,.001)))*(v.y?.72:1)
    v.x*=drag;v.z*=drag
    awake=!!v.y||speed>.025
    if(!awake)v.setScalar(0)
  }
  if(speed>.001)mesh.rotateOnWorldAxis(axis.set(v.z,0,-v.x).normalize(),speed*dt/R)
}
export function useYarn(){
  if(!action)return
  elapsed=0
  origin.copy(p)
  if(action==='pick'){
    state='lift';awake=false;v.setScalar(0);shade.visible=false;yarnRest.y=-10
  }else if(action==='place')state='lower'
  else{
    state='flight';awake=true;v.copy(launch)
  }
  action=''
}
export function updateYarn(dt,t,player,feet,free){
  if(!mesh)resetYarn()
  elapsed+=dt
  action=''
  if(awake){
    const n=Math.ceil(dt*120)
    for(let i=0;i<n;i++)step(dt/n)
    contact()
  }
  if(state==='lower'){
    p.lerpVectors(origin,site,T.MathUtils.smoothstep(elapsed,0,.33))
    if(elapsed>=.33){
      floor=site.y-R;state='rest';yarnRest.set(p.x,floor,p.z);contact()
    }
    return 'Placing yarn'
  }
  if(state==='lift'||state==='held'){
    hand.set(min(.132,.18*camera.aspect),-.098+.003*Math.sin(t*3),-.47).applyQuaternion(camera.quaternion).add(camera.position)
    hand.copy(local(hand.x,hand.y,hand.z))
    // Draw the hand inward when facing a nearby wall or tall cabinet.
    const dx=hand.x-player.x,dz=hand.z-player.z
    let reach=1
    for(const o of obstacles){
      if(o.hi<hand.y-R || o.low>hand.y+R)continue
      if(abs(o.x-hand.x)>o.w+R || abs(o.z-hand.z)>o.d+R)continue
      const tx=(o.x-player.x-Math.sign(dx)*(o.w+R))/(dx||1e-9)
      const tz=(o.z-player.z-Math.sign(dz)*(o.d+R))/(dz||1e-9)
      reach=min(reach,max(.36,tx,tz))
    }
    hand.x=player.x+reach*dx;hand.z=player.z+reach*dz
    hand.y=camera.position.y+reach*(hand.y-camera.position.y)
    p.lerpVectors(origin,hand,T.MathUtils.smoothstep(elapsed,0,.29))
    if(elapsed<.29)return 'Picking up yarn'
    state='held'
    if(yarnSite(player,site)){
      site.y+=R;action='place';return 'Place yarn ball'
    }
    deck=feet>2.95?3.13:0
    camera.getWorldDirection(dir)
    const x=dir.x*C+dir.z*S,z=dir.z*C-dir.x*S
    launch.set(x*2.55,min(.95,dir.y*2.1+.42),z*2.55)
    if(!nav || abs(feet-deck)>.12 || p.y<deck+R)return 'Aim at open floor'
    for(let i=0;i<=16;i++){
      const s=i*.04
      if(!clear(p.x+s*launch.x,p.z+s*launch.z)){
        if(i<3)return 'Aim at open floor'
        break // subsequent impacts are resolved by the fixed substeps
      }
      if(p.y+s*launch.y-4.905*s*s<deck+R)break
    }
    action='throw';return 'Throw yarn ball'
  }
  if(!free)return ''
  const delta=hand.copy(p).applyMatrix4(cabinFrame).sub(camera.position)
  if(delta.lengthSq()<5.9 && delta.normalize().dot(camera.getWorldDirection(dir))>.992 &&
    reachable(player,p.x,p.z,p.y-R)){
    action='pick';return 'Pick up yarn ball'
  }
  return ''
}
export function yarnFocus(mark){
  if(action==='pick')mark(mesh.getWorldPosition(hand),.085,.085,.085)
  if(action==='place')mark(hand.copy(site).applyMatrix4(cabinFrame),.085,.02,.085,-R)
}
export function setYarnNav(grid){nav=grid}
