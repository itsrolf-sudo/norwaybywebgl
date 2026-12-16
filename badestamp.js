import {plumbing,head,mixer,button,bowl} from './plumbing.js'
import {near} from './main.js'
let fixtures,focus
import * as T from 'three'
import { camera, U, V } from './main.js'
import { C, S, world, local, sm, clamp } from './geo.js'
import { pantrySound, runningWater, switchClick, tableSound, walkSound } from './sound.js'
import { X, Z, buildSpa, waterline, knob } from './spa-model.js'
import { spaWater } from './spa-water.js'

let model, water, pump=true, loop, soundLevel=0, slide=0, opened=false, press=0
let held=null, chosen=null, action='', angle=0, drift=0, travel=0, stride=0
const dir=V(), delta=V(), handle=V(), doorPoint=world(8.45,1.12,-15.31)
const treads=world(X,.36,Z+1.42)
const landing=world(X,1.65,Z+2.07), seat=world(X,1.204,Z+.694)
const start=V(), end=V(), curve=new T.CatmullRomCurve3([
  start, world(X,1.65,Z+1.88), world(X,1.86,Z+1.5), world(X,2.08,Z+1.17),
  world(X,2.185,Z+.88), world(X,1.826,Z+.54), end
])
const grip=V(), orientation=new T.Quaternion()
const rollTurn=new T.Quaternion().setFromEuler(new T.Euler(-.37,0,-.72))
const throwTurn=new T.Quaternion().setFromEuler(new T.Euler(.25,0,.07))
export let bathing=false, outsideSlide=0
export const towelInHand=()=>!!held
export function installSpa(material,room=near){
  fixtures=plumbing(room)
  U.spaDoor={value:0}
  model=buildSpa(material)
  water=spaWater(waterline,typeof matchMedia==='function' && matchMedia('(pointer:coarse)').matches)
}
export function spaBlocks(p){
  if(p.z>-15 || Math.abs(p.x-X)>2.12)return false
  if(Math.abs(p.z+15.313)<.26 && Math.abs(p.x-8.45+outsideSlide)<.77)return true
  const x=p.x-X,z=p.z-Z
  return x*x+z*z<1.235**2 || Math.abs(x)<.715 && z>0 && z<1.842 ||
    (x-1.154)**2+(z-.85)**2<.45**2
}

function ripple(x,z,energy){
  water.impact.set(C*x-S*z,S*x+C*z,0,energy)
  if(energy>.45)tableSound(waterline,'splash')
}
function stopAudio(){
  loop?.(0)
  loop=null
  soundLevel=0
}
export function leaveSpa(){
  bathing=false
  angle=travel=drift=stride=0
  action=''
}
export function resetSpa(){
  if(!model)return
  leaveSpa()
  fixtures.reset()
  stopAudio()
  slide=outsideSlide=press=U.spaDoor.value=0
  model.door.position.setScalar(0)
  opened=false
  pump=true
  water.spa.setScalar(1)
  water.impact.set(0,0,5,0)
  for(const towel of model.towels){
    towel.mesh.position.copy(towel.home)
    towel.mesh.quaternion.copy(towel.rotation)
  }
  held=chosen=null
  model.button.position.y=0
}

// Preserve mouse and touch look throughout the climb. The player can
// slide along the bench and lean into the water without leaving the tub.
export function spaMotion(dt,x,z){
  if(!bathing)return false
  if(bathing==='sit'){
    const change=clamp(angle+x*dt*1.32,-1.2,1.2)-angle
    const reach=drift
    angle+=change
    drift+=(clamp(-z,-.25,1)*.22-drift)*(1-Math.exp(-dt*5))
    const r=.694-drift
    const u=r*Math.sin(angle),v=r*Math.cos(angle)
    stride+=Math.abs(change)*r+Math.abs(reach-drift)
    if(stride>.19){
      ripple(u,v,.52)
      stride=0
    }
    camera.position.copy(world(X+u,1.204-.27*drift,Z+v))
    return true
  }
  const last=travel
  travel=clamp(travel+dt*(bathing==='out'?-.478:.478))
  const t=sm(0,1,travel)
  curve.getPoint(t,camera.position)
  for(const h of [.38,.49,.63]){
    if((last<h)!==(travel<h)){
      if(h===.63)ripple(0,.55,1)
      else walkSound(true)
    }
  }
  if(travel===1)bathing='sit'
  if(travel===0)leaveSpa()
  return true
}

function aim(pos,radius,range){
  delta.subVectors(pos,camera.position)
  const d=delta.dot(dir)
  return d>0 && d<range && delta.lengthSq()-d*d<radius*radius
}
function prompt(p,free,dist){
  action=''
  if(bathing && bathing!=='sit')return ''
  if(!bathing && !held && !free)return ''
  camera.getWorldDirection(dir)
  if(!held && !bathing && p.x>5 && p.x<8.6 && p.z< -10.35 && p.z> -15.04 && p.y<2.7){
    if(aim(head,.34,2.65)||aim(mixer,.4,2.48)){
      focus=aim(head,.34,2.65)?head:mixer
      action='shower'
      return fixtures.on?'Turn shower off':'Turn shower on'
    }
    if(fixtures.ready && (aim(button,.29,2.3)||aim(bowl,.37,2.3))){
      action='flush'
      return 'Flush toilet'
    }
  }
  if(!bathing && dist>5.95)return ''
  if(!bathing && Math.abs(p.z+15.31)<2.45 && p.x>6.7 && p.x<10.05){
    handle.copy(doorPoint)
    handle.x-=C*outsideSlide
    handle.z-=S*outsideSlide
    const dz=dir.z*C-dir.x*S
    const hit=(-15.313-p.z)/dz
    const dx=p.x+hit*(dir.x*C+dir.z*S)-8.45+outsideSlide
    const y=camera.position.y+hit*dir.y
    const panel=hit>0 && hit<2.55 && Math.abs(dx)<.61 && y>0 && y<2.29
    if(panel || aim(handle,.53,2.55) || opened && aim(doorPoint,.56,2.25)){
      action='door'
      return opened?'Close spa door':'Open spa door'
    }
  }
  if(!bathing && (p.z>-15.38 || dist>3.31))return ''
  if(aim(knob,.183,1.96)){
    action='power'
    return pump?'Turn hot tub off':'Turn hot tub on'
  }
  if(held){
    if(aim(held.home,held.hang ? .46:.39,2.25)){
      action='return'
      return held.hang?'Hang towel back':'Return rolled towel'
    }
    return ''
  }
  if(bathing){
    action='exit'
    return 'Exit hot tub'
  }
  let closest=Infinity
  for(const towel of model.towels){
    const r=towel.hang ? .237:.126
    const point=grip.copy(towel.home)
    point.y+=towel.hang?-.176:.068
    if(!aim(point,r,1.94))continue
    const gap=delta.lengthSq()-delta.dot(dir)**2
    if(gap<closest){
      closest=gap
      chosen=towel
      action='take'
    }
  }
  if(action==='take')return chosen.hang?'Pick up hanging towel':'Pick up rolled towel'
  if(Math.abs(p.x-X)<.92 && p.z-Z>1.79 && p.z-Z<3.03 &&
      (aim(treads,.61,3) || delta.subVectors(waterline,camera.position).normalize().dot(dir)>.76)){
    action='enter'
    return 'Climb in and relax'
  }
  return ''
}

export function spaFocus(mark){
  if(action==='shower')mark(focus,.27,.085,.21)
  if(action==='flush')mark(button,.09,.04,.09)
  if(action==='power')mark(knob,.087,.037,.087)
  if(action==='door')mark(handle,.57,1.1,.09)
  if(action==='enter')mark(waterline,1.08,.36,1.08,-.09,.48)
  if(action==='take'){
    if(chosen.hang)mark(chosen.home,.25,.35,.24,-.23)
    else mark(chosen.home,.11,.17,.11)
  }
}

export function useSpa(){
  const command=action
  action=''
  if(command==='flush'||command==='shower')return fixtures.use(command)
  if(command==='door'){
    opened=!opened
    pantrySound(doorPoint,'slide')
  }else if(command==='power'){
    pump=!pump
    if(!pump)water.spa.x=0
    press=.19
    switchClick(knob,pump)
  }else if(command==='enter'){
    start.copy(camera.position)
    end.copy(seat)
    bathing='in'
    travel=0
  }else if(command==='exit'){
    start.copy(landing)
    end.copy(camera.position)
    bathing='out'
  }else if(command==='take' || command==='return'){
    held=command==='take'?chosen:null
    pantrySound(chosen.home,'paper')
  }
}

function clothPose(dt){
  for(const towel of model.towels){
    const {mesh,home,rotation,hang}=towel
    const carrying=held===towel
    if(!carrying && mesh.position.equals(home))continue
    if(carrying){
      grip.set(.239,hang?-.063:-.18,hang?-.536:-.444).applyQuaternion(camera.quaternion).add(camera.position)
      orientation.copy(camera.quaternion).multiply(hang?throwTurn:rollTurn)
    }
    const target=carrying?grip:home
    const f=1-Math.exp(-dt*12)
    mesh.position.lerp(target,f)
    mesh.quaternion.slerp(carrying?orientation:rotation,f)
    if(!carrying && mesh.position.distanceToSquared(home)<.000001){
      mesh.position.copy(home)
      mesh.quaternion.copy(rotation)
    }
  }
}
function ramp(value,on,dt,rise,fall){
  return on?Math.min(1,value+dt/rise):Math.max(0,value-dt/fall)
}

export function updateSpa(p,dt,free,indoors){
  if(!model)return ''
  fixtures.tick(dt)
  if(slide!==Number(opened)){
    // Reopen if someone occupies the closing path, even midway through travel.
    if(!opened && Math.abs(p.z+15.313)<.3 && Math.abs(p.x-8.45)<.81)opened=true
    const previous=slide
    const next=ramp(slide,opened,dt,1.09,1.22)
    // Hold the opening leaf if the player is standing beside the rail.
    const gap=p.x-8.45+sm(0,1,next)*1.196
    if(!opened || Math.abs(p.z+15.313)>.275 || gap>0 || gap<-.775)slide=next
    outsideSlide=U.spaDoor.value=sm(0,1,slide)*1.196
    model.door.position.set(-C*outsideSlide,0,-S*outsideSlide)
    if(previous>0 && !slide)pantrySound(doorPoint,'seal')
  }
  if(press>0){
    press=Math.max(0,press-dt)
    model.button.position.y=-.008*Math.sin(press*Math.PI/.19)
  }
  const {spa,impact}=water
  // These bounded envelopes keep time off screen, without simulating
  // particles. Pump stops immediately while existing aeration vents.
  if(pump?spa.x+spa.y+spa.z+spa.w<4:spa.x+spa.y+spa.z+spa.w>0){
    spa.x=pump?ramp(spa.x,true,dt,1.33):0
    spa.y=ramp(spa.y,pump,dt,2.27,3.9)
    spa.z=ramp(spa.z,pump,dt,3.6,5.6)
    spa.w=ramp(spa.w,pump,dt,5.1,8.9)
  }
  if(impact.w>0){
    impact.z+=dt
    if(impact.z>2.48)impact.w=0
  }
  const dist=waterline.distanceTo(camera.position)
  const gain=(.48*spa.x+.61*spa.y)*sm(13,7,dist)*(indoors ? .056+.48*slide:1)
  if(gain>.001){
    if(!loop)loop=runningWater(waterline,3,true)
    if(loop && (!soundLevel || Math.abs(gain-soundLevel)>.002)){
      loop(gain)
      soundLevel=gain
    }
  }else if(loop)stopAudio()
  const concealed=indoors && slide===0
  if(dist<26 && !concealed)camera.updateMatrixWorld()
  const visible=water.update(camera,dist,concealed)
  // Keep the fixed shell on layer 5 for the sun even when culled from view.
  if(visible!==model.body.layers.isEnabled(0)){
    if(visible)model.body.layers.enable(0)
    else model.body.layers.disable(0)
  }
  model.fine.visible=visible && dist<10
  model.button.visible=visible
  if(chosen)clothPose(dt)
  for(const towel of model.towels)towel.mesh.visible=visible || towel===held
  return prompt(p,free,dist)
}
