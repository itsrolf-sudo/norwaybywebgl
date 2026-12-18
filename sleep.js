import { Vector3 } from 'three'
import { camera } from './main.js'
import { world, C, S, sm } from './geo.js'
import { sleepVolume } from './sound.js'

export let resting = false
let pose
const duration = 7.2

// Limit entry to the two clear aisles, away from the nightstands and foot bench.
export function aimingAtBed(p) {
  const side = Math.abs(p.z+12.96)
  if (side<1.08 || side>2.27 || p.x< -2.42 || p.x>-.54) return false
  const d = camera.getWorldDirection(cameraDirection)
  if (d.y>=-.08) return false
  const reach = (camera.position.y-.77)/-d.y
  const x = p.x+reach*(C*d.x+S*d.z)
  const z = p.z+reach*(C*d.z-S*d.x)
  return reach<3.1 && x>=-2.94 && x<=-.73 && Math.abs(z+12.96)<1.12
}
const cameraDirection = new Vector3()
export function lieDown(side) {
  const start=camera.position.clone()
  const yaw=camera.rotation.y
  const turn=-Math.PI/2-.39-yaw
  pose={start, rotation:camera.rotation.clone(),side,
    turn:Math.atan2(Math.sin(turn),Math.cos(turn)),
    seat:world(-1.55,1.39,-12.96+side*.84),
    pillow:world(-1.89,.993,-12.96+side*.54),
    time:0, waking:false, quiet:false, lids:document.getElementById('eyelids')}
  resting=true
  document.body.classList.add('sleeping')
}
export function wakeFromBed(){
  if (pose?.dawn) pose.waking=true
}
export function sleepStep(dt){
  const a=pose
  if(a.dawn){
    // A short closed interval lets daylight and reflections settle. A tap
    // may shorten the pause, but never skips the eye or body movement.
    a.open+=Math.min(dt,.065)
    if(!a.waking && a.open<.85)return
    if(!a.wakeAt)a.wakeAt=a.open
    const t=a.open-a.wakeAt
    const open=.48*sm(0,.85,t)-.24*sm(.85,1.21,t)+.76*sm(1.21,2.65,t)
    const sit=sm(2.7,4.55,t),stand=sm(4.3,6.15,t),turn=sm(3.1,5.94,t)
    camera.position.copy(a.pillow).lerp(a.seat,sit).lerp(a.start,stand)
    camera.position.y+=.054*Math.sin(Math.PI*sit)+.004*Math.sin(t*1.7)*(1-sit)
    const r=a.rotation
    camera.rotation.set(.65-.95*sit+(.30+r.x)*stand,
      r.y+a.turn*(1-turn)+a.side*.15*(1-sit),
      a.side*.12*(1-sit)+r.z*stand,'YXZ')
    setLids(a,1-open)
    if(a.quiet){ sleepVolume(false); a.quiet=false }
    if(t>=6.15){
      resting=false
      pose=null
      document.body.classList.remove('sleeping')
    }
    return
  }
  a.time=Math.min(duration,a.time+Math.min(dt,.065))
  const t=a.time
  const sit=sm(0,2,t), recline=sm(1.68,4.38,t), turn=sm(.35,3.14,t)
  const settle=sm(4.1,4.55,t)-sm(4.55,5.25,t)
  const breath=Math.sin(t*1.7)*recline
  camera.position.copy(a.start).lerp(a.seat,sit).lerp(a.pillow,recline)
  camera.position.y+=.054*Math.sin(Math.PI*recline)-.012*settle+.004*breath
  const r=a.rotation
  camera.rotation.set(
    r.x+(-.34-r.x)*sit+.99*recline+.012*breath-.027*settle,
    r.y+a.turn*turn+a.side*(.15*recline+.013*breath),
    r.z*(1-sit)+a.side*(.043*Math.sin(Math.PI*sit)+.12*recline), 'YXZ')
  if(a.quiet!==(t>3.65)){
    a.quiet=!a.quiet
    sleepVolume(a.quiet)
  }
  // A heavy half-blink, a small reopening, then a slower final closure.
  const shut=.62*sm(3.68,4.82,t)-.42*sm(4.82,5.46,t)+.8*sm(5.5,7,t)
  setLids(a,shut)
  if(t===duration){
    a.dawn=true
    a.open=0
    return true
  }
}
function setLids(a,shut){
  if(shut===a.shut)return
  a.shut=shut
  a.lids.firstElementChild.style.transform='translateY('+(-100+100*shut)+'%)'
  a.lids.lastElementChild.style.transform='translateY('+(100-100*shut)+'%)'
}
