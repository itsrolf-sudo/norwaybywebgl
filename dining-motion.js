import {sipAngle,servingML} from './wine-bowl.js'
import {segment} from './contacts.js'
import * as T from 'three'
import { V, scene, U } from './main.js'
import { placeParts, sm, world } from './geo.js'
import { portions, diners } from './dinner.js'
import { moveGuestGlass } from './glass-carry.js'
import { guestSeats, places } from './seating.js'
import { drink, wineCaster } from './wine-service.js'
import { tableSound } from './sound.js'

const up = new T.Vector3(0, 1, 0)
const vertex = new T.Vector3()
const biteGeo = new T.IcosahedronGeometry(1, 1)
const menu = [
  [0.076, -0.024, 0xb86732],
  [-0.031, -0.044, 0xc68962],
  [0.038, 0.022, 0xf0c556],
  [-0.058, -0.049, 0xc68962],
  [0.039, -0.069, 0xb86732],
  [0.055, 0.068, 0xf0c556],
  [-0.085, -0.035, 0xc68962],
  [-0.074, 0.024, 0xdbab6c],
]
// The shader, refill prompts and meal events use eight portion units.
// Four bites (1, 1, 2, 4) keep the second-bite and halfway cues separate.
const portionSize = meal => meal.secondPlate || meal.food >= 4 ? 4 : meal.food < 2 ? 1 : 2
// Wine service tracks four units per glass. Take half a glass per gesture.
const sipSize = meal => Math.min(sips / 2, sips - meal.wine)
const foodUnits = menu.length,
  sips = 4, gestureDuration = 6.1

// Transform only the small ranges in the original batches, always from rest.
function move(parts, matrix) {
  projectTool(parts, matrix)
  for (let k = 0; k < 2; k++) {
    const { attr, first, rest } = parts[k]
    for (let j = 0; j < rest.length; j += 3) {
      vertex.fromArray(rest, j)
      if (k) vertex.transformDirection(matrix)
      else vertex.applyMatrix4(matrix)
      vertex.toArray(attr.array, first + j)
    }
    if (!attr.updateRanges.some((r) => r.start === first)) attr.addUpdateRange(first, rest.length)
    attr.needsUpdate = true
  }
}

function schedule(m) {
  m.sip = m.food === foodUnits || (m.food >= m.nextSip && m.wine < sips)
  m.t = -0.25 - Math.random() * 0.95
  m.speed = (m.seat ? 1.08 : 1.18) + Math.random() * 0.16
  if (m.seat && !m.sip) m.t -= 0.18
  // Shorten only fork cycles. Keep the original pace for every sip.
  if (m.secondPlate && !m.sip) {
    m.t *= .18
    m.speed = (m.seat ? 1.43 : 1.49) + Math.random() * .08
  } else if (!m.sip) {
    m.t *= .32
    m.speed = (m.seat ? 1.34 : 1.4) + Math.random() * .10
  }
  m.rhythm = Math.random() * 0.18 - 0.09
  m.offset = 0.045 * Math.random() - 0.0225
}

export function startDining(g) {
  if (g.meal) return
  const bone = (name) => g.model.getObjectByName(name)
  const spine = bone('Spine')
  const middle = bone('Spine1'), neck = bone('Neck')
  for (const b of [spine, middle, neck])
    if (!g.pose.some(p=>p.bone===b)) g.pose.push({ bone: b, rotation: b.quaternion.clone() })
  g.voice.set(0, 0, 0, 0)
  const arms = ['Left', 'Right'].map((side) => {
    const joints = ['Arm', 'ForeArm', 'Hand'].map((s) => bone(side + s))
    const fingers = []
    for (const digit of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'])
      for (let j = 1; j <= 3; j++) {
        const joint = bone(side + 'Hand' + digit + j)
        if (!joint) continue
        const thumb = digit === 'Thumb' && j === 1
        const mirror = side === 'Right' ? 1 : -1
        const grip = (angles, opposition) => new T.Quaternion().setFromEuler(
          new T.Euler(angles[digit][j - 1], 0, thumb ? mirror * opposition : 0),
        )
        fingers.push([joint, grip(toolGrip, 0.12), grip(bowlGrip, -0.24)])
      }
    for (const b of [joints[0].parent, ...joints, ...fingers.map(([b]) => b)])
      if (!g.pose.some((p) => p.bone === b)) g.pose.push({ bone: b, rotation: b.quaternion.clone() })
    return { joints, fingers, length: bone(side + 'HandMiddle1').position.y * g.scale }
  })
  const morsel = new T.Mesh(biteGeo, new T.MeshStandardMaterial({ roughness: 0.57 }))
  morsel.visible = false
  scene.add(morsel)
  const place=guestSeats[g.i]
  const parts=placeParts[place]
  // One reusable view per prop, even over multiple world resets.
  const shadowMesh=geo=>{
    const proxy=new T.Mesh(geo,morsel.material)
    proxy.frustumCulled=false
    return proxy
  }
  const m = (g.meal = {
    tools:[shadowMesh(parts.fork.caster),shadowMesh(parts.knife.caster)],
    glass:[shadowMesh(wineCaster(place))],
    seat: g.i,
    spine, middle, neck,
    arms,
    lips: g.lipPoint,
    morsel,
    get progress() {
      const gesture = Math.min(1, Math.max(0, this.t / gestureDuration))
      return this.done ? 1 : (this.food + this.wine + gesture * (this.sip ? sipSize(this) : portionSize(this))) / (foodUnits + sips)
    },
    food: 0,
    wine: 0,
    nextSip: 1 + Math.round(Math.random()),
  })
  diners[g.i] = m
  schedule(m)
  m.t -= g.i * 0.84
}

// Coordinates are in the seated guest's frame, +X towards their left.
// Angular targets for the three phalanges, from knuckle to tip.
const toolGrip = {
  Index: [0.48, 0.58, 0.34],
  Middle: [0.81, 1.09, 0.59],
  Ring: [0.86, 1.16, 0.66],
  Pinky: [0.91, 1.19, 0.72],
  Thumb: [0.12, 0.19, 0.21],
}
const bowlGrip = {
  Index: [0.43, 0.46, 0.38],
  Middle: [0.53, 0.51, 0.4],
  Ring: [0.65, 0.58, 0.45],
  Pinky: [0.64, 0.75, 0.61],
  Thumb: [0.75, 0.32, 0.22],
}
function solve(g, side, grip, weight, curl, roll, plant, glass) {
  const { joints, fingers, length } = g.meal.arms[side]
  const [shoulder, elbow, hand] = joints
  const sign = side ? -1 : 1
  // Protract the clavicle toward the far glass before the elbow extends.
  if (glass) {
    const clavicle = shoulder.parent
    const axis = up.clone().applyQuaternion(clavicle.parent.getWorldQuaternion(new T.Quaternion()).invert())
    const advance = (g.i ? 0.47 : 0.13) * sm(0, 0.78, weight) * (1 - roll)
    clavicle.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(axis, advance))
  }
  const q = hand.getWorldQuaternion(new T.Quaternion())
  const a = V().setFromMatrixPosition(shoulder.matrixWorld),
    b = V().setFromMatrixPosition(elbow.matrixWorld),
    c = V().setFromMatrixPosition(hand.matrixWorld)
  const frame = g.body.matrixWorld
  let wrist, orientation
  if (glass) {
    // Hand +X runs from pinky to index, +Y along fingers, +Z into the palm.
    // Keep the wrist and finger bases in the same rotating frame as the bowl.
    const basis = glass.clone().multiply(new T.Quaternion().setFromAxisAngle(up, -0.31 + 1.35 * roll))
    wrist = V(-0.059 - 0.028 * (1 - curl), 0.116, 0.019 - length)
      .applyQuaternion(basis)
      .add(grip)
    orientation = g.body
      .getWorldQuaternion(new T.Quaternion())
      .multiply(basis)
      .multiply(new T.Quaternion(0.5, 0.5, 0.5, 0.5))
  } else {
    const dir = V(-sign * (0.34 + roll * 0.72), -0.16 + roll * 0.74, 1).normalize()
    wrist = grip.clone().addScaledVector(dir, g.i ? -0.127 : -0.148)
    // Offset the handle along the palm normal even as the fork turns upward.
    wrist.addScaledVector(up.clone().addScaledVector(dir, -dir.y).normalize(), 0.024)
    const y = dir.transformDirection(frame)
    const x = V().crossVectors(up, y).normalize()
    const z = V().crossVectors(x, y)
    orientation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
  }
  // Clear the table edge on approach and release without straightening the arm.
  const arc = Math.sin(weight * Math.PI)
  wrist.y += 0.125 * arc
  wrist.z -= 0.11 * arc
  const target = c.clone().lerp(wrist.applyMatrix4(frame), weight)
  const pole = b.clone().sub(a).normalize().lerp(
    V(sign * (0.76 - 0.21 * roll + 0.07 * Math.sin(Math.PI * roll)), -0.88, -0.21).transformDirection(frame), sm(0, 0.72, weight))
  plant(joints, target, pole, a, b, c, q.slerp(orientation, weight))
  // Share pronation with the forearm, keeping the solved palm in world space.
  const twist = 0.72 * hand.quaternion.y * hand.quaternion.w * weight
  elbow.rotateY(twist)
  hand.quaternion.premultiply(q.setFromAxisAngle(up, -twist))
  // Close the proximal joints first and release the fingertips first.
  for (let j = 0; j < fingers.length; j++) {
    const [joint, tool, bowl] = fingers[j]
    const delay = (j % 3) * .055 + (j >= 12 ? .07 : 0)
    joint.quaternion.slerp(glass ? bowl : tool, sm(delay, 1, curl))
  }
}

function relative(frame, inv, from, to, q) {
  return new T.Matrix4()
    .makeRotationFromQuaternion(q)
    .setPosition(to.clone().sub(from.clone().applyQuaternion(q)))
    .premultiply(frame)
    .multiply(inv)
}

export function dine(g, dt, plant) {
  const m = g.meal
  // An already plated refill stays visible until the request finishes.
  if (g.commentPending && m.done) return
  if (g.talking === 12 || g.talking === 13 || g.talking >= 25) return
  // Only change servings between gestures, after the one-time dinner dialogue.
  if (m.seconds && (m.done || m.t < 0) && (m.newFood || m.newWine)) {
    if (m.newFood) {
      m.secondPlate = true
      m.food = 0
      m.nextSip = 1 + g.i
    }
    if (m.newWine) {
      m.wine = (1 - m.newWine) * sips
      m.nextSip = Math.min(m.nextSip, m.food + 1)
    }
    m.newFood = m.newWine = m.done = false
    schedule(m)
  }
  const speaking = m.paused === 'bin'
  if (m.done || (m.paused && !speaking)) return
  // Keep IK attached to held objects while the mixer updates the seated pose.
  if (speaking) dt = 0
  const prev = m.t,
    t = (m.t += dt * m.speed)
  if (t < 0) return
  const sip = m.sip,
    i = g.i,
    place = guestSeats[i], parts = placeParts[place]
  const ramp = (a, b) => sm(a, b, t)
  const windowed = (a, b, c, d) => ramp(a, b) * (1 - ramp(c, d))
  const hold = windowed(0, 1, 5, 6.1),
    curl = windowed(0.72, 1, 4.95, 5.24)
  const lift = windowed(1, 1.6, 4.35, 4.95)
  m.held=lift>0 ? (sip?m.glass:m.tools) : null
  const raise = sip ? windowed(1.32, 2.49, 3.85, 4.65) : windowed(2.38 + m.rhythm, 3.26, 3.59, 4.49)
  const swallow = sip ? windowed(3.1, 3.39, 3.48, 3.91) : windowed(5.04, 5.29, 5.38, 5.84)
  const cut = windowed(1.53, 1.74, 2.19, 2.38)
  const consume = ramp(3.25, 3.53)
  const chew = windowed(3.54, 3.8, 4.48 + m.rhythm, 5.16)
  const jaw = chew * (0.5 + 0.5 * Math.sin(t * (i ? 12 : 13) + 0.46 * Math.sin(t * 5 + m.rhythm * 8) + m.food))
  // Lead with the trunk. Keep the pelvis planted and the knife within reach.
  const reach = windowed(0, 0.83, 5.15, 6.1)
  const lean = reach * (sip
    ? (i ? 0.65 : 0.52) * (1 - 0.83 * raise ** 1.42)
    : (i ? 0.48 : 0.33) - 0.085 * raise)
  const shift = reach * (sip ? -0.074 : 0.021 + m.offset) * (1 - raise)
  m.spine.rotateX(0.71 * lean)
  m.middle.rotateX(0.19 * lean)
  m.middle.rotateZ(-shift)
  g.chest.rotateX(0.10 * lean + 0.012 * jaw)
  g.chest.rotateY((sip ? 0.32 : 0.032) * reach * (1 - raise))
  const pitch = (sip ? 0.34 : 0.4) * reach - lean - (sip ? 0.37 : 0.07) * raise - 0.058 * swallow
  // Anticipate the reach, then let the head level as the glass or fork
  // reaches the mouth. Solve the grip from the resulting lip position.
  const prepare = ramp(.02,.61) * (1-raise) * (1-ramp(4.96,5.85))
  m.neck.rotateY((sip ? -.19 : .027)*prepare)
  g.head.rotateY((sip ? -.22 : .012)*prepare)
  m.neck.rotateX(0.45 * pitch + .026 * swallow + .037*prepare)
  m.neck.rotateZ((i ? -.011 : .012) * jaw)
  // Hold the low rim against the lips through the entire swallow. The
  // wrist turns farther as the same measured pour drains out of the bowl.
  const remainingWine=sip?Math.max(0,1-(m.wine+sipSize(m)*ramp(2.91,3.47))/sips):0
  const contact=sip?windowed(2.18+.45*m.rhythm,2.91,3.47,4.08):0
  const angle=contact?sipAngle(servingML*remainingWine)*contact:0
  g.head.rotateX(0.55 * pitch - 0.012 * jaw - 0.13 * angle + .019 * swallow)
  g.head.rotateY(m.offset * 2 * hold * (1 - raise))
  if (!speaking && g.talking == null) {
    g.voice.x = sip ? 0.16 * raise : 0.79 * windowed(2.99, 3.24, 3.38, 3.64) + 0.19 * jaw
    g.voice.z = sip ? 0.56 * raise : 0.09 * swallow
    g.voice.w = sip ? 0 : 0.12 * chew
  }
  g.head.updateWorldMatrix(true, false)
  const frame = g.body.matrixWorld,
    inv = frame.clone().invert()
  const lip = m.lips.clone().applyMatrix4(g.head.matrixWorld).applyMatrix4(inv)
  const event = (at, kind) => {
    if (prev < at && t >= at) tableSound(g.head.getWorldPosition(V()), kind)
  }
  if (sip) {
    const base = V(-0.211, 0.792, i ? 0.722 : 0.726)
    const q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -angle)
    const pos = base.clone()
    pos.y += lift * 0.105 + .016 * Math.sin(raise * Math.PI)
    pos.lerp(lip.clone().sub(V(0, 0.22, -0.038).applyQuaternion(q)), raise)
    pos.x -= (0.037 + m.offset) * Math.sin(Math.PI * raise)
    if(g.talking==null){
      g.lookPoint.copy(pos).addScaledVector(up,.126).applyMatrix4(frame)
      g.focusWeight=prepare
    }
    const matrix = relative(frame, inv, base, pos, q)
    if (lift || (prev < 4.95 && t >= 4.95)) {
      moveGuestGlass(place, matrix, contact)
      drink(place, remainingWine)
    }
    solve(g, 1, pos, hold, curl, raise, plant, q)
    event(3, 'sip')
    event(4.94, 'glass')
  } else {
    const portion = portionSize(m)
    const transfer = portion === 4 ? ramp(2.35, 3.53) : consume
    const remaining = Math.max(0, 1 - (m.food + transfer * portion) / foodUnits)
    const [x, z, color] = menu[m.food]
    portions.setComponent(i, remaining)
    for (let side = 0; side < 2; side++) {
      const origin = V(side ? -0.19 : 0.198, 0.801, (i ? 0.589 : 0.593) - 0.051)
      const aim = V(side ? 0.59 : -0.61, -0.44, 1).normalize()
      const len = side ? 0.146 : 0.133
      const tip = V(
        x + m.offset * 0.3 + (side ? -0.025 : 0.003),
        0.839,
        (i ? 0.589 : 0.593) + z + (side ? 0.014 * Math.sin((t - 1.65) * 13 + m.rhythm) * cut : 0),
      )
      const pos = origin.clone().lerp(tip.addScaledVector(aim, -len), lift)
      pos.y += 0.043 * Math.sin(lift * Math.PI)
      // Keep the knife tip at the cut while the wrist rocks over the blade.
      if (side && cut) {
        const pivot = aim.clone().multiplyScalar(len)
        aim.y += .07 * cut * Math.cos((t - 1.65) * 13 + m.rhythm)
        aim.normalize()
        pos.add(pivot).addScaledVector(aim, -len)
      }
      if (side) {
        const rest = windowed(2.23, 2.97, 4.2, 4.59)
        pos.x -= 0.069 * rest
        pos.z -= 0.063 * rest
        pos.y += 0.024 * rest
      } else {
        aim.lerp(V(-0.72, 0.32, -0.62).normalize(), raise).normalize()
        pos.lerp(lip.clone().addScaledVector(aim, -len), raise)
        pos.z += 0.045 * Math.sin(raise * Math.PI)
        pos.y += (0.039 + m.offset * .65) * Math.sin(raise * Math.PI)
        if(g.talking==null){
          g.lookPoint.set(x,.839,(i?.589:.593)+z)
          if(t>2.35 && t<3.53)g.lookPoint.copy(pos).addScaledVector(aim,len)
          g.lookPoint.applyMatrix4(frame)
          g.focusWeight=prepare
        }
        m.morsel.visible = t > 2.35 && t < 3.53
        if (m.morsel.visible) {
          const size = 0.013 * ramp(2.35, 2.53) * (1 - consume)
          m.morsel.scale.set(size, size * 0.81, size * 1.16)
          m.morsel.position.copy(pos).addScaledVector(aim, len).applyMatrix4(frame)
          m.morsel.material.color.setHex(color).multiplyScalar(0.54 + 0.46 * U.roomLights.value.y)
        }
      }
      const q = new T.Quaternion().setFromUnitVectors(V(0, 0, 1), aim)
      q.slerp(new T.Quaternion(), 1 - lift)
      if (lift || (prev < 4.95 && t >= 4.95))
        move(side ? parts.knife : parts.fork, relative(frame, inv, origin, pos, q))
      solve(g, side, pos, hold, curl, side ? 0 : raise, plant)
    }
    event(1.65, 'cut')
    event(2.14, 'cut')
    event(3.8, 'chew')
    event(4.35, 'chew')
    event(4.96, 'cut')
  }
  if (t >= gestureDuration) {
    if (sip) {
      m.wine = Math.min(sips, m.wine + sipSize(m))
      m.nextSip += 2 + Math.floor(Math.random() * 2)
    } else m.food += portionSize(m)
    if (m.food === foodUnits && m.wine === sips) m.done = true
    else {
      schedule(m)
      // Pause only after utensils are down. Keep the next gesture and timer intact.
      if (!m.secondPlate && !sip && !i && m.food === 2 && !m.secondBitePlayed) m.paused = 'second'
      if (!m.secondPlate && !sip && m.food === foodUnits / 2 && !m.midPlayed) m.paused = 'middle'
    }
  }
}

// Only release a prop actually held by a diner. Keep the live liquid level.
export function leaveSetting(m){
  m.departed=true
  m.morsel.visible=false
  if(!m.held)return
  const id=guestSeats[m.seat],identity=new T.Matrix4()
  if(m.sip){
    moveGuestGlass(id,identity)
  }else{
    move(placeParts[id].knife,identity)
    move(placeParts[id].fork,identity)
  }
  m.held=null
}
export function resetCutlery(){
  const identity=new T.Matrix4()
  for(const id of guestSeats){
    move(placeParts[id].knife,identity)
    move(placeParts[id].fork,identity)
  }
}

const tip=new T.Vector3(),join=new T.Vector3(),heel=new T.Vector3()
function projectTool(parts,matrix){
  const t=parts.contact
  if(!t)return
  tip.copy(t.tip).applyMatrix4(matrix)
  join.copy(t.join).applyMatrix4(matrix)
  heel.copy(t.heel).applyMatrix4(matrix)
  segment(t.handle,heel,join,.011,-.52,true)
  segment(t.end,join,tip,t.width,t.round ? .5 : -.5,true)
  if(t.index>=0){
    U.utensilEnds.value[t.index].copy(heel)
    U.utensilEnds.value[t.index+1].copy(tip)
  }
}
export function initCutlery(){
  const identity=new T.Matrix4()
  places.forEach(({side,row},i)=>{
    for(const [key,u,end,width] of [['fork',-.198,-.092,.014],['knife',.19,-.106,.013],['spoon',.231,-.077,.022]]){
      const parts=placeParts[i][key]
      const at=z=>world(-6.948+side*(.299+z),.801,-5.128+row*.941-side*u)
      parts.contact={heel:at(.124),join:at(-.015),tip:at(end),width,round:key==='spoon',
        handle:{},end:{},index:i<2 && key!=='spoon'?4*i+(key==='knife'?2:0):-1}
      projectTool(parts,identity)
    }
  })
}
