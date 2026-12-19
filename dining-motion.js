import {sipAngle,servingML} from './wine-bowl.js'
import {segment} from './contacts.js'
import * as T from 'three'
import { V, scene, U } from './main.js'
import { placeParts, sm, world, cabinFrame } from './geo.js'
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
        fingers.push([joint, grip(toolGrip, 0.12), grip(bowlGrip, -0.38)])
      }
    for (const b of [joints[0].parent, ...joints, ...fingers.map(([b]) => b)])
      if (!g.pose.some((p) => p.bone === b)) g.pose.push({ bone: b, rotation: b.quaternion.clone() })
    return { joints, fingers }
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
  // The rug raises the guest by 21 mm. Reference crockery to the table,
  // independent of root height, chair travel and residual body yaw.
  const frame = new T.Matrix4().makeRotationY(-g.side*Math.PI/2)
    .setPosition(g.seat.x,0,g.seat.z).premultiply(cabinFrame)
  const m = (g.meal = {
    plateCenter:new T.Vector3(0,.821,g.i?.589:.593),
    glassCenter:new T.Vector3(-.211,.786,g.i?.722:.726),
    frame,inverse:frame.clone().invert(),rotation:new T.Quaternion().setFromRotationMatrix(frame),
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
  Index: [.41,.45,.31],
  Middle: [.46,.46,.35],
  Ring: [0.65, 0.58, 0.45],
  Pinky: [0.64, 0.75, 0.61],
  Thumb: [1.15, .51, .18],
}
// Shared working set. The IK solver consumes the targets synchronously.
const wrist=new T.Vector3(), target=new T.Vector3(), pole=new T.Vector3(), gripAxis=new T.Vector3()
const a=new T.Vector3(), b=new T.Vector3(), c=new T.Vector3()
const palm=new T.Quaternion(), orientation=new T.Quaternion(), handPose=new T.Quaternion()
const angles=new T.Euler(), wrapBowl=new T.Quaternion(.5,.5,.5,.5)
const xAxis=new T.Vector3(1,0,0), turn=new T.Quaternion()
function solve(g, side, grip, weight, curl, roll, plant, glass, lift, flex) {
  const m=g.meal, { joints, fingers } = m.arms[side]
  const [shoulder, elbow, hand] = joints
  const sign = side ? -1 : 1
  const arc = Math.sin(weight * Math.PI)
  const clavicle=shoulder.parent
  const advance = glass ? (g.i ? .47 : .13)*(1-roll) : -sign*(.066+.024*flex)*(1-.6*roll)
  gripAxis.copy(up).applyQuaternion(clavicle.parent.getWorldQuaternion(turn).invert())
  clavicle.quaternion.premultiply(turn.setFromAxisAngle(gripAxis,advance*sm(0,.78,weight)))
  hand.getWorldQuaternion(handPose)
  a.setFromMatrixPosition(shoulder.matrixWorld)
  b.setFromMatrixPosition(elbow.matrixWorld)
  c.setFromMatrixPosition(hand.matrixWorld)
  if (glass) {
    // Measured from the skin, in bowl space. Keep thumb opposition and
    // the three finger pads tangent while the wrist turns with the rim.
    palm.copy(glass).multiply(turn.setFromAxisAngle(up,-.31+(.99+.04*g.i)*roll))
    const open=1-curl
    if(g.i)wrist.set(-.0645,.116,-.117)
    else wrist.set(-.063,.132,-.1344)
    wrist.x-=.081*open+.055*sm(0,.21,arc)
    wrist.z-=.016*open
    wrist.applyQuaternion(palm).add(grip)
    palm.multiply(wrapBowl)
  } else {
    // Roll the fork from an overhand cut to the side of the hand for
    // delivery. The knife hand stays low, with the index along the spine.
    const pronation = sign*(.18+.46*roll+.05*flex)*lift
    angles.set(.028-.171*lift-.36*roll,-sign*(.24+.26*lift+.69*roll),pronation,'YXZ')
    palm.setFromEuler(angles).multiply(turn.setFromAxisAngle(xAxis,Math.PI/2))
    wrist.set(sign*.004,g.i?.117:.142,.048-(g.i?.011:.014)*lift)
      .applyQuaternion(palm).negate().add(grip)
  }
  orientation.copy(m.rotation).multiply(palm)
  // The palm must rise above the near table edge before reaching forward.
  wrist.y += .16 * arc
  wrist.z -= .105 * arc
  target.copy(c).lerp(wrist.applyMatrix4(m.frame),weight)
  target.y+=.158*arc*(1-weight)
  target.addScaledVector(gripAxis.set(0,0,1).transformDirection(m.frame),-.124*arc*(1-weight))
  pole.set(sign*(.76-.21*roll+.055*Math.sin(Math.PI*roll)+.04*flex),glass?-.74:-.88,-.21)
    .transformDirection(m.frame)
  gripAxis.subVectors(b,a).normalize().lerp(pole,sm(0,.72,weight))
  plant(joints,target,gripAxis,a,b,c,handPose.slerp(orientation,weight))
  // Share pronation with the forearm, keeping the solved palm in world space.
  const twist = .72 * hand.quaternion.y * hand.quaternion.w * weight
  elbow.rotateY(twist)
  hand.quaternion.premultiply(turn.setFromAxisAngle(up,-twist))
  // Keep wrists, tools and liquid simulation active at the skeleton LOD
  // cadence even when the fingers are culled with both shadow and body.
  if(!g.castVisible || !curl)return
  for(let j=0;j<fingers.length;j++){
    const [joint,tool,bowl]=fingers[j]
    const delay=(j%3)*.052+(j>=12?.055:0)
    joint.quaternion.slerp(glass?bowl:tool,sm(delay,1,curl))
    if(glass && g.i && j===9)joint.rotateX(-.14*curl)
    if(!glass && lift){
      if(j<3)joint.rotateX(lift*(side?.09:.16)+flex*.044)
      else if(j>=12)joint.rotateX(lift*.05)
      else if(flex)joint.rotateX(flex*.021)
    }
  }
}

const matrix=new T.Matrix4(), origin=new T.Vector3(), pos=new T.Vector3()
const aim=new T.Vector3(), lip=new T.Vector3(), end=new T.Vector3()
const q=new T.Quaternion(), facing=new T.Vector3()
function relative(m,from,to) {
  gripAxis.copy(from).applyQuaternion(q).negate().add(to)
  return matrix.makeRotationFromQuaternion(q).setPosition(gripAxis).premultiply(m.frame).multiply(m.inverse)
}

export function dine(g, dt, plant, restHands) {
  const m = g.meal
  m.taste = m.cheek = m.pressure = m.swallow = 0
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
  const hold = windowed(0,.86,5.22,gestureDuration),
    curl = windowed(.39,.93,5.15,5.69)
  const lift = windowed(1, 1.6, 4.35, 4.95)
  m.held=lift>0 ? (sip?m.glass:m.tools) : null
  const raise = sip ? windowed(1.32, 2.49, 3.85, 4.65) : windowed(2.38 + m.rhythm, 3.26, 3.59, 4.49)
  const swallow = sip ? windowed(3.1, 3.39, 3.48, 3.91) : windowed(5.04, 5.29, 5.38, 5.84)
  const cut = windowed(1.53, 1.74, 2.19, 2.38)
  const consume = ramp(3.25, 3.53)
  // Contact at the two existing chew sounds. The power stroke shifts
  // across the working side and slows as the bite is broken down.
  const first=3.84+.3*m.rhythm, second=4.43+.4*m.rhythm
  const side=(m.food===1 || m.food===4?-1:1)*(i?-1:1)
  const chew=sip?0:windowed(3.54,3.76,4.48+m.rhythm,5.1+.5*m.rhythm)
  const phase=(t-first)*(2*Math.PI/(second-first))
  // Slow into the two contact points and vary the recovery by side.
  // These terms vanish at each sound cue, including sped-up meals.
  const cycle=phase+(.18+.72*m.rhythm)*Math.sin(phase)+
    (i?.093:-.076)*(1-Math.cos(phase))
  const grind=.5-.5*Math.cos(cycle)
  const jaw=chew*grind*(1-.26*ramp(4.24,4.9))
  const load=sip?0:windowed(1.54,1.85,2.31,2.59)
  const release=sip?.63*windowed(3.84,4.52,5.19,5.93):windowed(4.15,4.71,5.39,6.08)
  m.taste=release*(.79+.21*Math.cos(m.food*2.3+i+.42*m.wine))
  // Compress the working cheek on contact and transfer the load to
  // the other side on the next stroke. Keep the two sound markers.
  const working=Math.cos(phase*.5)
  m.cheek=side*chew*(.77*Math.sin(cycle)+.42*working*(1-grind))
  m.pressure=chew*(.31+.64*(1-grind))
  m.swallow=swallow
  // Lead with the trunk. Keep the pelvis planted and the knife within reach.
  const reach = windowed(0, 0.83, 5.15, 6.1)
  const lean = reach * (sip
    ? (i ? 0.65 : 0.52) * (1 - 0.83 * raise ** 1.42)
    : (i ? 0.48 : 0.33) - 0.085 * raise)
  const shift = reach * (sip ? -0.074 : 0.021 + m.offset) * (1 - raise)
  m.spine.rotateX(0.71 * lean)
  m.middle.rotateX(0.19 * lean)
  m.middle.rotateZ(-shift+.017*load-(sip?0:.014*release))
  m.spine.rotateY((i?-.036:.044)*load+(sip?0:.019*release))
  g.chest.rotateZ(.012*m.cheek + (i?.014:-.018)*swallow)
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
    const intake=windowed(2.88+.36*m.rhythm,3.21,3.35,3.57)
    g.voice.x = sip ? .16*raise*(1-.46*swallow) :
      (.81+.018*portionSize(m))*intake+(i?.297:.339)*jaw
    g.voice.z = sip ? .56*raise : .09*swallow+.06*intake
    g.voice.w = sip ? 0 : .075*release
    g.voice.press.value=sip ? (.24+.22*swallow)*contact :
      (.85+.125*m.pressure)*windowed(3.37,3.57,5.12,5.49)
  }
  // Establish support after torso motion, before either grip takes over.
  // The free left hand stays planted throughout a right-handed sip.
  restHands(g,hold,sip)
  g.head.updateWorldMatrix(true, false)
  const frame=m.frame
  lip.copy(m.lips).applyMatrix4(g.head.matrixWorld).applyMatrix4(m.inverse)
  facing.setFromMatrix3Column(g.eyeBind,2).transformDirection(g.head.matrixWorld).transformDirection(m.inverse)
  const event = (at, kind) => {
    if (prev < at && t >= at) tableSound(g.head.getWorldPosition(V()), kind)
  }
  if (sip) {
    const base=m.glassCenter
    const yaw=Math.atan2(facing.x,facing.z)*raise
    q.setFromAxisAngle(up,yaw).multiply(turn.setFromAxisAngle(xAxis,-angle))
    pos.copy(base)
    pos.y += lift * 0.105 + .016 * Math.sin(raise * Math.PI)
    // The low point of the rolled rim, with room for the pursed lower lip.
    end.copy(lip).addScaledVector(facing,.0026)
    end.y-=.002
    pos.lerp(end.sub(aim.set(0,.22,-.03725).applyQuaternion(q)),raise)
    pos.x -= (0.037 + m.offset) * Math.sin(Math.PI * raise)
    if(g.talking==null && t<4.95){
      g.lookPoint.copy(pos).addScaledVector(up,.126).applyMatrix4(frame)
      g.focusWeight=prepare
    }
    if (lift || (prev < 4.95 && t >= 4.95)) {
      moveGuestGlass(place, relative(m,base,pos), contact)
      drink(place, remainingWine)
    }
    solve(g,1,pos,hold,curl,raise,plant,q,lift,0)
    event(3, 'sip')
    event(4.94, 'glass')
  } else {
    const portion = portionSize(m)
    const transfer=ramp(2.28+m.rhythm,portion===4?3.52:2.78)
    portions.setComponent(i,Math.max(0,1-(m.food+transfer*portion)/foodUnits))
    const [x,z,color]=menu[m.food]
    const center=m.plateCenter.z
    const saw=(t-1.65)*(i ? 12.6 : 13.4)+m.rhythm
    const scoop=windowed(2.04+m.rhythm,2.39+m.rhythm,2.55,2.94)
    const cutX=x+m.offset*.32
    for(let side=0;side<2;side++){
      const knife=side===1
      const len=knife?.157:.1435
      origin.set(knife?-.19:.198,.801,center-.051)
      // Pin the working end rather than the wrist. The blade rocks about
      // its edge while the tines hold the selected piece against the plate.
      const park=knife?windowed(2.23,2.97,4.2,4.59):0
      const yaw=knife?.43+.086*cut*Math.cos(saw):-.54-.12*scoop
      const pitch=knife?.37+.059*cut*Math.cos(saw):.40+.084*load-.16*scoop
      const turnUp=knife?0:raise
      angles.set((pitch*(1-turnUp)-.235*turnUp)*lift,
        (yaw*(1-turnUp)+(-2.68+m.offset*2)*turnUp)*lift,
        (knife?1.23:.11-.24*scoop-.18*raise)*lift,'YXZ')
      q.setFromEuler(angles)
      aim.set(0,0,len).applyQuaternion(q)
      end.set(cutX+(knife?-.039:.004)+.008*scoop,
        (knife?.828:.821)+.024*(1-load)+.012*scoop,
        center+z+(knife?.016*Math.sin(saw)*cut:-.011*scoop))
      if(knife){
        end.x-=.057*park
        end.z-=.056*park
        end.y+=.032*park
      }else{
        // Withdraw along the same arc only after lip closure. The morsel
        // sits just ahead of the tines, which stop outside the lip seam.
        const arc=Math.sin(raise*Math.PI)
        const gap=.007-.002*consume+.013*ramp(3.48,3.72)
        end.lerp(vertex.copy(lip).addScaledVector(facing,gap),raise)
        end.y+=.049*arc-.003*raise
        end.z+=(.104+.65*m.offset)*arc
        end.x+=(.057+m.offset)*arc
      }
      pos.copy(origin).lerp(end.sub(aim),lift)
      pos.y+=.051*Math.sin(lift*Math.PI)
      if(!knife){
        end.copy(pos).add(aim)
        if(g.talking==null && t<4.95){
          g.lookPoint.copy(end).applyMatrix4(frame)
          g.focusWeight=prepare
        }
        m.morsel.visible=t>2.32+m.rhythm && t<3.53
        if(m.morsel.visible){
          const size=(.011+.00064*portion+m.offset*.049)*ramp(2.32+m.rhythm,2.53+m.rhythm)*(1-consume)
          m.morsel.scale.set(size,size*.735,size*1.15)
          m.morsel.position.copy(end).addScaledVector(aim,-.033*(1-raise)).applyMatrix4(frame)
          m.morsel.quaternion.copy(m.rotation).multiply(q)
          m.morsel.material.color.setHex(color).multiplyScalar(.54+.46*U.roomLights.value.y)
        }
      }
      if(lift || (prev<4.95 && t>=4.95))
        move(knife?parts.knife:parts.fork,relative(m,origin,pos))
      solve(g,side,pos,hold,curl,knife?0:raise,plant,null,lift,knife?cut:load)
    }
    event(1.65, 'cut')
    event(2.14, 'cut')
    event(first, 'chew')
    event(second, 'chew')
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
  return true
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
