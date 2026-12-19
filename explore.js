import {setupSubtitles} from './subtitles.js'
import {crossSnowfield} from './moose.js'
import { spaBlocks, updateSpa, spaFocus, useSpa, spaMotion, bathing, towelInHand, leaveSpa } from './badestamp.js'
import { installWashing } from './washing.js'
import { initCutlery } from './dining-motion.js'
import {setupFloor,updateFloor,floorFocus,useFloor,carryingFloor,rotateFloor} from './floor-move.js'
import {plateContact} from "./contacts.js"
import {propActions,initContacts,refreshSettings,updateProps,carryingProp,useProp,propFocus,register} from './props.js'
import {propSite,reachable,clearPlacement,releaseClear} from './glass-carry.js'
import {serveDinnerNow,mountMeals,consuming} from './dinner.js'
let rotating=false,movePlate=false
import {stopGuestVoices,hungryEntry} from './sound.js'
import {resetYarn,updateYarn,useYarn,yarnFocus} from './yarn.js'
import { morning } from './evening.js'
import { morningLight } from './main.js'
import { restartDay } from './replay.js'
import { switches } from './switches.js'
import { doorOffset, stove } from './sauna.js'
import { chassis } from './matrix.js'
import { stockMorningWine, fillDinnerGlasses, servingGuide, wineFocus } from './wine-service.js'
import { mealFocus } from './dinner.js'
import { groceryGuide, pantryFocus } from './pantry.js'
import {tableSound} from './sound.js'
export { guestInWay, movingFamily, partyProgress } from './family.js'
import { resting, lieDown, sleepStep, wakeFromBed, aimingAtBed } from './sleep.js'
import { noticeUse, endVisit, speakerLocked, firstDinnerFinished, advanceFamily, familyBlocks, bottleDiscarded } from './family.js'
import { nextTask, installChecklist } from './checklist.js'
import { checklistSound } from './sound.js'
import { canSip, sipGlass, carryingGlass } from './glass-carry.js'
import { guidancePulse, updateGuidance } from "./guidance.js"
import { shakingWine, holdingEmptyBottle, updateWine, useWine, carryingWine, discardingWine } from './wine-service.js'
import { diners, updateMeal, useMeal, holdingMeal } from './dinner.js'
import { storeGroceriesNow, handsBusy } from './pantry.js'
import { vacuumPrompt, toggleVacuum, runVacuum, vacuum } from './vacuum.js'
import {finishFlybys,flyby,preloadBirds} from "./flyby.js"
import { installSwitches, flipSwitch, updateSwitches, switchPrompt } from './switches.js'
let birdsPending=true
import {pantryBlocks,pantryPrompt,startPantry,updatePantry} from "./pantry.js"
import {pantrySound} from "./sound.js"
let kitchenLabel=""
import { bowl, fill } from './feeding.js'
import { a9Scale } from './speaker-scale.js'
import { taps, updateTaps } from './taps.js'
import * as T from 'three'
import { V, U, scene, camera } from './main.js'
import { inSauna, saunaBlocks, useSauna, updateSauna, saunaPrompt } from './sauna.js'
import { inBath, slideBath, blockedByDoor } from './bath-view.js'
export { startTV } from './television.js'
import { toggleTV, updateTV, enableTVSound } from './television.js'
import { slider, television } from './lodge.js'
import { world, local, clamp, sm, obstacles, rounds, C, S } from './geo.js'
import { ground, step, eyeHeight } from './land.js'
import { bin, moveBin } from './bin.js'
import { speakerOn, toggleSpeaker, listen, walkSound, audio, binSound } from './sound.js'
import { fires } from './effects.js'
import { updateTrees } from './spruce.js'
const { PI, hypot, cos, sin, abs, min, max, floor } = Math
let body = document.body,
  canvas = document.getElementById('view'),
  keys = {},
  dx = 0,
  dz = 0,
  slide = 0,
  yaw = 0,
  pitch = 0.041,
  bob = 0,
  stride = 0,
  foot = 1,
  autoTimer,
  drag = null,
  stick = null,
  active = 0,
  interact = -1,
  ignition = [1, 1]
const $ = (id) => document.getElementById(id),
  pad = $('pad')
let feet = ground(0, 0),
  height = feet,
  blend = 0
let velocity = V()
// Middle chair beside the man. Approach from behind, clear the backrest
// before lowering, and reverse that path when getting up.
let chair = null
const chairCenter = world(-7.863,.65,-5.128)
const seatedEye = world(-7.78,1.205,-5.128)
const chairView = Math.atan2(-C,-S)
function aimingAtChair(p) {
  if (feet>.2 || p.x>-8.32 || abs(p.z+5.128)>.68) return false
  const dir=camera.getWorldDirection(tmp)
  const d=dir.x*C+dir.z*S
  if(d<=0)return false
  const reach=(-8.10-p.x)/d
  const y=camera.position.y+reach*dir.y
  const lateral=dir.z*C-dir.x*S
  if(y>.34 && y<1.05 && abs(p.z+5.128+reach*lateral)<.27)return true
  if(dir.y>=0)return false
  const cushion=(.48-camera.position.y)/dir.y
  return abs(p.x+7.863+cushion*d)<.25 && abs(p.z+5.128+cushion*lateral)<.26
}
function takeSeat() {
  chair={start:camera.position.clone(),progress:0,up:false,
    turn:Math.atan2(sin(chairView-yaw),cos(chairView-yaw)),tilt:-.56-pitch}
  velocity.setScalar(0)
  blend=stride=0
  interact=-1
}
function standUp() {
  if(!chair || chair.progress<1 || chair.up)return
  const a=chair.start
  if(!allowed(a.x,a.z)){
    for(const dz of [0,.3,-.3,.6,-.6]){
      const exit=world(-8.57,1.663,-5.128+dz)
      if(allowed(exit.x,exit.z)){ a.copy(exit);break }
    }
    if(!allowed(a.x,a.z))return
  }
  chair.up=true
  interact=-1
}
function chairStep(dt,x,z){
  if(hypot(x,z)>.2)standUp()
  const last=chair.progress
  const t=chair.progress=clamp(last+dt*(chair.up?-1.13:1))
  if(!chair.up){
    const turn=sm(0,1,t)-sm(0,1,last)
    yaw+=chair.turn*turn
    pitch=clamp(pitch+chair.tilt*turn,-1.46,1.46)
  }
  const a=chair.start
  camera.position.lerpVectors(a,seatedEye,sm(0,.84,t))
  camera.position.y=a.y+(seatedEye.y-a.y)*sm(.3,1,t)+.025*sin(PI*t)
  if(chair.up && t===0)chair=null
}
function deck(p) {
  if (inBath(p) || inSauna(p)) return true
  return (
    (p.x > -3.23 && p.x < 4.99 && p.z >= -16.55 && p.z < -10.15) ||
    (p.x > -9.28 && p.x < 6.04 && p.z > -10.22 && p.z < 3.967)
  )
}
const stairs = (p) => p.z >= 3.96 && p.z <= 5.995 && p.x > 2.175 && p.x < 5.429
function insideStair(p) {
  return p.x <= -3.49 && p.x >= -4.483 && p.z <= -1.98 && p.z >= -6.49
}
function level(p, x, z) {
  if (insideStair(p)) return clamp((-p.z - 1.98) / 4.5) * 3.125
  if (deck(p)) {
    if ((p.z <= -6.46 && p.x >= -4.98 && feet > 2.686) || (p.z < -5 && p.x > 3.665 && feet > 2.68))
      return 3.125
    return 0
  }
  if (stairs(p)) return -(p.z - 3.951) * 0.413 - 0.037
  return ground(x, z)
}
// Follow the two cabin wings, with a narrow approach to the opening viewpoint.
export function onProperty(p) {
  if(p.z < -14.85 && p.z > -21.55 && p.x > 5.27 && p.x < 10.72)return true
  const margin = 6 + 0.48 * sin(p.x * 0.78) + 0.55 * sin(p.z * 0.63)
  const outside = (left, right, back, front) =>
    hypot(max(left - p.x, 0, p.x - right), max(back - p.z, 0, p.z - front))
  if (outside(-9.28, 6.04, -10.22, 3.97) <= margin ||
      outside(-3.23, 4.99, -16.55, -10) <= margin) return true
  const t = clamp((p.z - 6) / 14.53)
  return hypot(p.x - (3.8 - 2.19 * t), p.z - (6 + 14.53 * t)) <= 4.6 - 1.5 * t
}
export function allowed(x, z, contact = null) {
  let p = local(x, 0, z),
    h = level(p, x, z)
  if ((h<1 && pantryBlocks(p)) || !onProperty(p) || spaBlocks(p) || blockedByDoor(p) || saunaBlocks(p)) return false
  if (h > 2.185 && (p.x < -4.302 || p.x > 4.299)) return false
  if (abs(h - feet) > 0.34) return false
  if (familyBlocks(p,h,contact === contactNormal)) return false
  if (!deck(p) && !stairs(p)) {
    for (let o of rounds)
      if (abs(o.x - x) < o.r + 0.31 && (x - o.x) ** 2 + (z - o.z) ** 2 < (o.r + 0.237) ** 2) return false
  }
  if (p.z < 6 && p.z > -17 && p.x > -10 && p.x < 10) {
    if (abs(p.z) < 0.237 && abs(p.x) < 0.938 && slide < 0.69) return false
    for (let o of obstacles) {
      if (h + 0.123 >= o.hi || h + 1.56 < o.low) continue
      if (o.clearance) {
        // Closest point on the actual footprint gives a rounded player boundary.
        const dx=p.x-o.x, dz=p.z-o.z
        const u=dx*o.c-dz*o.s, v=dx*o.s+dz*o.c
        const du=u-clamp(u,-o.w,o.w), dv=v-clamp(v,-o.d,o.d)
        if (du*du+dv*dv >= o.clearance*o.clearance) continue
        if (contact) {
          const nx=du*o.c+dv*o.s, nz=dv*o.c-du*o.s
          contact.set(nx*C-nz*S,nx*S+nz*C).normalize()
          contact.aisle=o.hi<3.7 && abs(nx)>abs(nz) && dz<=0
        }
        return false
      }
      if (abs(o.x - p.x) < o.w + 0.203 && abs(o.z - p.z) < o.d + 0.203) return false
    }
  }
  return true
}
const contactNormal = new T.Vector2()
function move(x, z) {
  const c = camera.position
  let n = Math.ceil(hypot(x, z) / 0.061)
  for (let j = 0; j < n; j++) {
    if (feet > 3) {
      // Keep the tangential component of a step against the loft furniture.
      const dx=x/n, dz=z/n
      contactNormal.set(0,0)
      if (allowed(c.x+dx,c.z+dz,contactNormal)) {
        c.x+=dx
        c.z+=dz
        feet=level(local(c.x,0,c.z),c.x,c.z)
        continue
      }
      const dot=dx*contactNormal.x+dz*contactNormal.y
      if (dot<0) {
        let sx=c.x+dx-dot*contactNormal.x, sz=c.z+dz-dot*contactNormal.y
        // Guide a sideways approach along the low table toward the aisle.
        if(contactNormal.aisle && -dx*S+dz*C <= 0.00001){
          const assist=-dot*.75
          sx+=S*assist
          sz-=C*assist
        }
        if (allowed(sx,sz)) {
          c.x=sx
          c.z=sz
          continue
        }
      }
    }
    let next = c.x + x / n
    if (allowed(next, c.z)) c.x = next
    next = c.z + z / n
    if (allowed(c.x, next)) c.z = next
    feet = level(local(c.x, 0, c.z), c.x, c.z)
  }
}
function look(x, y) {
  if(resting)return
  yaw -= x * 0.00221
  pitch = clamp(pitch - y * 0.00217, -1.459, 1.466)
}
const speakerId = 4 + taps.length, bowlId = speakerId + 1
const speaker = new T.Vector3(), dirA9 = new T.Vector3()
const switchId = bowlId + 2, saunaId = switchId + 2
// Half extents follow the cabin axes, even for objects batched into one mesh.
function mark(pos,x,y,z,dy=0,strength=1) {
  U.focusPoint.value.set(pos.x,pos.y+dy,pos.z,strength)
  U.focusScale.value.set(1/x,1/y,1/z)
}
// Share the selection pass's world position without changing the aim prompt.
const feedTarget=world(bowl.x,.04,bowl.z)
function guideTarget(pos,x,y,z,dy=0){
  U.taskTarget.value.set(pos.x,pos.y+dy,pos.z,U.taskTarget.value.w)
  U.taskScale.value.set(1/x,1/y,1/z)
}
function guideChecklist(time){
  const target=U.taskTarget.value
  target.w=U.servingCue.value=0
  U.glassCues.value.setScalar(0)
  const task=holdingMeal() ? 'food' : nextTask
  if(!task || resting)return
  const pulse=guidancePulse(time)
  target.w=pulse
  U.taskScale.value.setScalar(0)
  switch(task){
    case 'cat': guideTarget(feedTarget,.12,.039,.12);break
    case 'groceries': groceryGuide(guideTarget);break
    case 'food': U.servingCue.value=pulse;break
    case 'wine': servingGuide(guideTarget,pulse);break
  }
  if(!U.taskScale.value.x)target.w=0
}
function showFocus(){
  U.focusPoint.value.w=0
  if(!active || interact<0 || $('tasks').open)return
  if(interact===1009)return spaFocus(mark)
  if(interact===1007)return mark(chairCenter,.29,.33,.28)
  if(interact===1008)return
  if(interact===1006)return floorFocus(mark)
  if(interact===1005)return propFocus(mark)
  if(interact===1004)return yarnFocus(mark)
  if(interact===1003)return mark(world(-1.86,.63,-12.96),1.2,.42,1.1,0,.48)
  if(interact===1002)return wineFocus(mark)
  if(interact===1001)return mealFocus(mark)
  if(interact===1000)return mark(chassis.position,.198,.087,.198,.071)
  if(interact===saunaId+1)return mark(stove,.32,.53,.32,-.36)
  if(interact===saunaId)return mark(world(5.72+doorOffset,1.23,-10.075),.61,1.22,.125)
  if(interact>=switchId)return mark(switches[interact-switchId].position,.05,.069,.062)
  if(interact===bowlId+1)return pantryFocus(kitchenLabel,mark)
  if(interact===bowlId)return mark(world(bowl.x,.058,bowl.z),.16,.06,.16)
  if(interact===speakerId)return mark(speaker,.47,.55,.29)
  if(interact>=4)return mark(taps[interact-4].head,.12,.21,.19,-.04)
  if(interact===3)return mark(bin.position,.23,.29,.22,-.19)
  // Keep the feathered selection cue entirely below the video surface.
  if(interact===2)return mark(television.chin,.97,.009,.015)
  mark(fires[interact],.68,.47,.52,.08)
}
function interactNearby() {
  if(resting)return
  if((interact===1002 || interact===1004 || interact===1005) && !releaseClear())return
  if(interact>=0 && interact!==1003)noticeUse(U.focusPoint.value)
  if(interact===1009){
    interact=-1
    useSpa()
    return
  }
  if(interact===1007)return takeSeat()
  if(interact===1008)return standUp()
  if(interact===1006)return useFloor()
  if(interact===1005)return useProp()
  if(interact===1004)return useYarn()
  if(interact===1003){
    const p=local(camera.position.x,0,camera.position.z)
    if(!aimingAtBed(p) || body.classList.contains('guide'))return
    interact=-1
    keys={}
    stick=drag=null
    dx=dz=blend=stride=0
    velocity.set(0,0,0)
    $('pad').style.display='none'
    $('action').hidden=true
    U.focusPoint.value.w=0
    lieDown(Math.sign(p.z+12.96))
    return
  }
  if (interact === 1002) return useWine()
  if (interact === 1001) return useMeal(tableSound)
  if (interact === 1000) return toggleVacuum()
  if (interact >= saunaId) return useSauna(interact - saunaId)
  if (interact >= switchId) return flipSwitch(interact - switchId)
  if(interact===bowlId+1)return startPantry(kitchenLabel,pantrySound)
  if (interact === bowlId) return fill()
  if (interact === speakerId) return !speakerLocked() && toggleSpeaker(speaker)
  if (interact >= 4) {
    const tap = taps[interact-4]
    tap.on = !tap.on
    return
  }
  if (interact === 3) {
    bin.open = !bin.open
    binSound(bin.position, bin.open ? 'open' : 'close')
    return
  }
  if (interact === 2) return toggleTV()
  if (interact >= 0) ignition[interact] = 1 - ignition[interact]
}
export function go(i = 0) {
  leaveSpa()
  chair=null
  interact=-1
  let poses = [
    [V(0, 2.45, 0), 0, 0.041],
    [world(2.25, 1.66, 3.28), 0.92, 0.023],
    [world(0.12, 1.66, -1.26), -0.39, -0.089],
    [world(-2.984, 4.799, -7.258), -2.933, -0.237],
    [world(-8.532, 1.67, 2.742), 0.524, -0.026],
    [world(-5.25, 1.66, -2.2), 0.016, -0.124],
    [world(1.86, 1.66, -11.182), 0.643, -0.149],
  ]
  let [v, y, r] = poses[i]
  camera.position.copy(v)
  feet = height = i === 0 ? ground(0, 0) : i == 3 ? 3.125 : 0
  yaw = y
  pitch = r
  camera.rotation.set(pitch, yaw, 0, 'YXZ')
  velocity.set(0, 0, 0)
  bob = stride = 0
  updateTrees(true)
}
function wake() {
  active = 1
  body.classList.add('walking')
  body.classList.remove('guide')
  clearTimeout(autoTimer)
  audio()
}
function help() {
  pendingLook = false
  body.classList.toggle('guide')
  if (body.classList.contains('guide') && document.pointerLockElement) document.exitPointerLock()
}
function full() {
  if (document.fullscreenElement) document.exitFullscreen()
  else document.documentElement.requestFullscreen?.().catch(() => {})
}
let pendingLook = false
function lockMouse() {
  if (!document.pointerLockElement) {
    try {
      canvas.requestPointerLock()?.catch(() => {})
    } catch {}
  }
}
export function activate() {
  wake()
  enableTVSound()
}
export {setupFloor,installWashing}
export function controls(showChecklist) {
  resetYarn()
  mountMeals(register,local,refreshSettings,plateContact,propActions)
  initContacts()
  initCutlery()
  installChecklist(checklistSound, () => {
    pendingLook = false
    keys = {}
    dx = dz = 0
    stick = drag = null
    pad.style.display = 'none'
  }, showChecklist, () => {
    if (!matchMedia('(pointer:fine)').matches || body.classList.contains('guide')) return
    body.classList.add('walking')
    // Escape may lack browser activation. Use relative movement until the next
    // movement key can acquire unrestricted pointer lock.
    pendingLook = !document.pointerLockElement
    lockMouse()
  }, missing=>{
    if(missing.includes('cat'))fill()
    if(missing.includes('groceries'))storeGroceriesNow()
    if(missing.includes('food'))serveDinnerNow()
    if(missing.includes('wine'))fillDinnerGlasses()
  })
  // Capture input even when the canvas has pointer lock.
  for (const type of ['keydown','pointerdown','click']) addEventListener(type,e=>{
    if(!resting)return
    e.stopImmediatePropagation()
    if(type==='pointerdown' || (type==='keydown' && !e.repeat && e.key.toLowerCase()==='e')) wakeFromBed()
  },true)
  installSwitches()
  setupSubtitles()
  preloadBirds()
  $('sound').onclick = () => audio(true)
  $('full').onclick = full
  $('help').onclick = help
  $('close').onclick = help
  $('action').onclick = interactNearby
  $('sip').onclick = ()=>carryingFloor()?rotateFloor():movePlate?useProp(true):sipGlass()
  document.querySelectorAll('[data-pos]').forEach(
    (button) =>
      (button.onclick = () => {
        go(Number(button.dataset.pos))
        wake()
      }),
  )
  canvas.addEventListener('pointerdown', (e) => {
    if(document.pointerLockElement && e.button===0 && interact>=bowlId+1)return interactNearby()
    wake()
    canvas.setPointerCapture(e.pointerId)
    if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.42) {
      stick = { x: e.clientX, y: e.clientY, id: e.pointerId }
      pad.style.cssText = 'display:block;left:' + e.clientX + 'px;top:' + e.clientY + 'px'
    } else {
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
      if (e.pointerType === 'mouse') lockMouse()
    }
  })
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) {
      pendingLook = false
      drag = null
      if ($('tasks').open && !$('tasks').classList.contains('closing')) document.exitPointerLock()
    } else if (!pendingLook) {
      body.classList.remove('walking')
      keys = {}
      drag = null
    }
  })
  document.addEventListener('mousemove', (e) => {
    if ($('tasks').open && !$('tasks').classList.contains('closing')) return
    if (document.pointerLockElement || (pendingLook && !drag && e.target === canvas))
      look(e.movementX, e.movementY)
  })
  canvas.onpointermove = (e) => {
    if (document.pointerLockElement) return
    if (stick?.id === e.pointerId) {
      dx = clamp((e.clientX - stick.x) / 49, -1, 1)
      dz = clamp((e.clientY - stick.y) / 49, -1, 1)
      pad.firstElementChild.style.transform = 'translate(' + dx * 38 + 'px,' + dz * 38 + 'px)'
    } else if (drag?.id === e.pointerId) {
      look((e.clientX - drag.x) * 1.82, (e.clientY - drag.y) * 1.82)
      drag.x = e.clientX
      drag.y = e.clientY
    }
  }
  canvas.onpointerup = canvas.onpointercancel = (e) => {
    if (drag?.id === e.pointerId) drag = null
    if (stick?.id === e.pointerId) {
      dx = dz = 0
      stick = null
      pad.style.display = 'none'
    }
  }
  addEventListener('keydown', (e) => {
    if ($('tasks').open || e.ctrlKey || e.metaKey || e.altKey) return
    let k = e.key.toLowerCase()
    if (e.repeat) return
    keys[k] = 1
    if ('wasd'.includes(k) || k.startsWith('arrow')) {
      wake()
      if (pendingLook) lockMouse()
    }
    if (k === 'h' || k === '?') help()
    if (k === 'f') full()
    if (k === 'e') interactNearby()
    if (k === ' ' && chair){e.preventDefault();standUp()}
    if (k === 'g' && movePlate) useProp(true)
    if (k === 'r') {
      if(carryingFloor())rotateFloor()
      else if(canSip())sipGlass()
    }
    if (k === 'm') audio(true)
    if (k === 'v') {
      body.classList.toggle('walking')
      body.classList.remove('guide')
    }
    if (k === 'home') go()
    if ('1234567'.includes(k) && k.length === 1) {
      wake()
      go(+k - 1)
    }
    if (k === 'escape') {
      pendingLook = false
      body.classList.remove('walking', 'guide')
      keys = {}
    }
  })
  addEventListener('keyup', (e) => delete keys[e.key.toLowerCase()])
  addEventListener('blur', () => {
    pendingLook = false
    keys = {}
    dx = dz = 0
    drag = stick = null
    pad.style.display = 'none'
  })
  if (DEBUG)
    Object.assign(window, {
      world,
      local,
      move,
      obstacles, vacuum, toggleVacuum, runVacuum,
      rounds,
      ground,
      level,
      restartDay,
      getFeet: () => feet,
      advance,
      go,
      look,
    })
  if (DEBUG) console.log({ eyeHeight, feet, start: local(0, 0, 0).toArray() })
}
const tmp = V()
export function advance(dt, t, cat) {
  crossSnowfield.update(dt,t)
  let v = camera.position,
    p = local(v.x, 0, v.z)
  let indoor =
    p.z < 0 && ((p.z > -10.11 && p.x > -9.11) || (p.z > -16.5 && p.x > -3.23)) && p.x < 4.997 && feet > -0.11
  indoor ||= inBath(p) || inSauna(p)
  if(indoor)hungryEntry()
  slideBath(p, dt, cat)
  if(birdsPending)birdsPending=flyby(p,feet,performance.now()*.001)
  let open = advanceFamily(dt,p,feet,slide,cat,vacuum.cycle) || abs(p.x) < 1.52 && abs(p.z) < 2.1
  slide = clamp(slide + dt * (open ? 2.9 : -1.85))
  U.doorPose.value.x = -slide * 1.702
  slider.position.set(-C * slide * 1.702, 0, -S * slide * 1.702)
  if(resting) {
    if(sleepStep(dt)){
      endVisit()
      stopGuestVoices()
      finishFlybys()
      birdsPending=false
      stockMorningWine()
      morningLight()
      listen(true,t)
      return
    }
    if(!resting){
      yaw=camera.rotation.y
      pitch=camera.rotation.x
      feet=height=0
      keys={}
    }
  }
  else {
    yaw += ((keys.arrowleft || 0) - (keys.arrowright || 0)) * dt * 1.65
    pitch = clamp(pitch + ((keys.arrowup || 0) - (keys.arrowdown || 0)) * dt * 1.28, -1.46, 1.46)
    let x = (keys.d || 0) - (keys.a || 0) + dx,
      z = (keys.s || 0) - (keys.w || 0) + dz
    if(spaMotion(dt,x,z)){
      velocity.setScalar(0)
      blend=stride=0
      if(!bathing)feet=height=ground(v.x,v.z)
    } else if(chair)chairStep(dt,x,z)
    else {
      let speed = (keys.shift ? 4.36 : 2.18) * (indoor ? 0.882 : 1)
      tmp
        .set(x * cos(yaw) + z * sin(yaw), 0, z * cos(yaw) - x * sin(yaw))
        .clampLength(0, 1)
        .multiplyScalar(speed)
      velocity.lerp(tmp, 1 - Math.exp(-dt * 14))
      let ox = v.x,
        oz = v.z
      move(velocity.x * dt, velocity.z * dt)
      const walked = hypot(ox - v.x, oz - v.z)
      if(!morning && walked>0)crossSnowfield.approach(ox,oz,v.x-ox,v.z-oz,walked)
      stride += walked
      bob += walked * 4.65
      if (stride > (keys.shift ? 0.849 : 0.681)) {
        let wood = deck(p) || stairs(p)
        stride = 0
        foot *= -1
        walkSound(wood)
        if (!wood) step(v.x, v.z, yaw, foot)
      }
      blend += (min(1, walked / (dt + 0.001)) - blend) * (1 - Math.exp(-dt * 7))
      height += (feet - height) * (1 - Math.exp(-dt * 15))
      v.y = height + 1.663 + (eyeHeight - 1.663) * sm(5, 0, hypot(v.x, v.z)) + 0.026 * sin(bob * 2) * blend
      if (feet > 2) v.y = Math.min(v.y, 6.432 - Math.abs(p.x) * 0.49)
    }
    camera.rotation.set(pitch + 0.00181 * sin(bob * 2) * blend, yaw, 0.0032 * sin(bob) * blend, 'YXZ')
  }
  U.exterior.value = indoor ? 0 : 1
  U.gradeExterior.value += (U.exterior.value-U.gradeExterior.value)*(1-Math.exp(-dt*4.5))
  U.expGain.value += ((indoor ? 1.079 : 1) - U.expGain.value) * (1 - Math.exp(-dt * 1.98))
  interact = -1
  for (let i = 0; i < 2; i++) {
    let fire = U['fire' + (i + 1)]
    fire.value += (ignition[i] - fire.value) * (1 - Math.exp(-dt * 6))
    if (
      v.distanceTo(fires[i]) < 2.54 &&
      tmp.copy(fires[i]).sub(v).normalize().dot(camera.getWorldDirection(V())) > 0.34
    )
      interact = i
  }
  updateTV(dt, t)
  if (p.z < -7.55 && v.distanceTo(television.position) < 2.65 &&
      tmp.copy(television.position).sub(v).normalize().dot(camera.getWorldDirection(V())) > .4)
    interact = 2
  if (moveBin(dt)) binSound(bin.position, 'land')
  const atBin = !discardingWine() && p.z < -6.58 && v.distanceToSquared(bin.position) < 4.4 &&
      tmp.copy(bin.position).sub(v).normalize().dot(camera.getWorldDirection(V())) > .65
  if (atBin) interact = 3
  if (!speakerLocked() && p.z < -0.13 && p.x > 2 && p.x < 4.91 && feet < 1) {
    speaker.copy(world(4.06, .578 * a9Scale - .0015, -1.12))
    if (v.distanceToSquared(speaker) < 5.3 &&
        tmp.copy(speaker).sub(v).normalize().dot(camera.getWorldDirection(dirA9)) > .37)
      interact = speakerId
  }
  if(cat && !bowl.full && feet<1 && p.z< -1.1 && p.x> -9 && hypot(p.x-bowl.x,p.z-bowl.z)<1.8 &&
    tmp.copy(world(bowl.x,.05,bowl.z)).sub(v).normalize().dot(camera.getWorldDirection(dirA9))>.54)interact=bowlId
  const target = updateTaps(dt,p)
  if (target >= 0) interact = target + 4
  updatePantry(dt,pantrySound,camera)
  kitchenLabel=feet<1&&!holdingMeal()&&(!carryingWine()||carryingGlass())?pantryPrompt(p,camera,carryingGlass()):""
  if(kitchenLabel)interact=bowlId+1
  let msg = kitchenLabel || (target >= 0 ? (taps[target].on ? 'Turn tap off' : 'Turn tap on') :
    interact === bowlId ? 'Fill Cat Bowl' :
    interact === speakerId ? (speakerOn ? 'Stop A9' : 'Play A9') :
    interact === 3 ? (bin.open ? 'Close bin' : 'Open bin') :
    interact === 2 ? (television.on ? 'Turn TV off' : 'Turn TV on') :
    interact < 0
      ? ''
      : (ignition[interact] ? 'Extinguish' : 'Light') + (interact ? ' fireplace' : " fire pit"))
  const light = updateSwitches(dt, p)
  if (light >= 0) {
    interact = switchId + light
    msg = switchPrompt(light)
  }
  const sauna = updateSauna(p,camera,dt)
  if (sauna >= 0) {
    interact = saunaId + sauna
    msg = saunaPrompt(sauna)
  }
  runVacuum(dt,feet<.3?p:null,cat,pantryBlocks)
  if(feet<.3 && vacuumPrompt(camera)){
    interact=1000
    msg=vacuum.running?'Stop MATRIX':vacuum.cycle?.remaining?'Resume MATRIX':'Start MATRIX'
  }
  clearPlacement()
  const meal = updateMeal(camera, dt, !carryingFloor()&&!carryingProp() && !handsBusy() && !carryingWine(), tableSound)
  if (meal) {
    interact = 1001
    msg = meal
  }
  const wine = updateWine(dt,p,!carryingFloor()&&!carryingProp()&&!handsBusy() && !holdingMeal(),atBin,bottleDiscarded,interact>=0)
  guideChecklist(t)
  updateGuidance(U.guidance.value, diners, holdingEmptyBottle(), t)
  if (wine) {
    interact = 1002
    msg = wine
  }
  const yarnLabel=updateYarn(dt,t,p,feet,!carryingFloor()&&!carryingProp()&&!handsBusy()&&!holdingMeal()&&!carryingWine())
  if(yarnLabel){interact=1004;msg=yarnLabel}
  const propLabel=updateProps(dt,p,!carryingFloor()&&!resting&&!consuming&&!handsBusy()&&!holdingMeal()&&!carryingWine()&&!yarnLabel,propSite,reachable)
  const dinnerChoice=!!propLabel && !!meal && !carryingFloor()&&!carryingProp() && !wine && propLabel==='Pick up dinner plate'
  const secondary=propActions.serve?'serve':dinnerChoice||!!propActions.alternate
  if(movePlate!==secondary){
    movePlate=secondary
    $('sip').innerHTML=secondary==='serve'?'<kbd>G</kbd> Put back on plate':secondary?'<kbd>G</kbd> Pick up plate':'<kbd>R</kbd> Drink wine'
  }
  if(propLabel&&!dinnerChoice){interact=1005;msg=propLabel}
  const floorLabel=updateFloor(dt,p,feet,cat,!resting&&!consuming&&!handsBusy()&&!holdingMeal()&&!carryingWine()&&!carryingProp()&&!propLabel&&!yarnLabel&&!wine&&!meal)
  if(floorLabel&&!(sauna===0&&carryingFloor()&&floorLabel==='Aim at clear floor')){interact=1006;msg=floorLabel}
  if(rotating!==carryingFloor()){
    rotating=carryingFloor()
    $('sip').innerHTML=rotating?'<kbd>R</kbd> Rotate':'<kbd>R</kbd> Drink wine'
  }
  if(holdingMeal() && meal && !resting){
    interact=1001
    msg=meal
  } else if(chair && (chair.up || chair.progress<1)){
    interact=-1
    msg=''
  } else if(chair && interact<0 && !consuming && !carryingWine()){
    interact=1008
    msg='Stand up'
  } else if(!chair && !resting && !consuming && !handsBusy() && !holdingMeal() &&
      !carryingFloor() && !carryingProp() && (!carryingWine() || carryingGlass()) &&
      !yarnLabel && aimingAtChair(p)){
    interact=1007
    msg='Sit at table'
  } else if(resting){
    interact=-1
    msg=''
  } else if(!morning && firstDinnerFinished && interact<0 && feet<.3 && !handsBusy() && !carryingWine() &&
            !holdingMeal() && aimingAtBed(p)){
    interact=1003
    msg='Go to sleep'
  }
  if(propActions.busy){
    interact=propLabel?1005:-1
    msg=propLabel||''
  }
  const spaLabel=updateSpa(p,dt,!chair && !resting && !consuming && !handsBusy() &&
    !holdingMeal() && !carryingWine() && !carryingFloor() && !carryingProp() &&
    !yarnLabel && !propActions.busy,indoor)
  if(spaLabel || bathing || towelInHand()){
    interact=spaLabel?1009:-1
    msg=spaLabel
  }
  if(shakingWine()){
    interact=-1
    msg=''
  }
  showFocus()
  $('sip').hidden = !active || (!rotating&&!movePlate && (!canSip() || msg==='Drink wine'))
  if ($('label').textContent !== msg) $('label').textContent = msg
  $('action').hidden = interact < 0 || !active
  // Tint the prompt surround, keeping label contrast independent of exposure.
  if (interact >= 0 && active) {
    const rooms=U.roomLights.value
    const nearby=feet<1 && indoor && p.z>-10.1
    const warmth=nearby ? .65*(p.x < -4 ? rooms.y : rooms.x) +
      U.fire2.value*(.35+.04*sin(t*11))/(1+.12*((p.x-.05)**2+(p.z+5.467)**2)) : 0
    const style=$('action').style
    style.backgroundColor=nearby ? 'rgba('+Math.round(19+32*warmth)+',22,25,.82)' : ''
    style.borderColor=nearby ? 'rgba(255,210,163,'+(.19+.29*warmth)+')' : ''
  }
  listen(indoor, t)
  updateTrees()
}
