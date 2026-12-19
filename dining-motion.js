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
// Wrist corrections measured against each skinned palm and the rounded
// handles. Each key stores pitch, yaw and roll in radians followed by
// the offset of the handle in hand space (metres). Blend the contact,
// not the finger bones in world space, as the fork rolls over.
const grips=[
  { fork:[-.227,.226,.202,-.013,.009,.007], knife:[-.144,.228,.124,-.006,.010,.008],
    bite:[.158,-.099,.205,-.003,-.004,-.008] },
  { fork:[-.093,.248,-.011,.0035,-.010,.012], knife:[-.095,-.241,-.241,-.002,.004,.001],
    bite:[.14,.048,-.055,-.0005,-.012,-.0084] }
]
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
  // Let the clavicle lead the working arm and drop the elbow as the
  // fork rolls in. Both adjustments precede the wrist constraint.
  if(!glass){
    clavicle.rotateZ(sign*(.058*roll-.045*flex)*weight)
    clavicle.rotateX((.047*lift+.041*flex-.072*roll)*weight)
  }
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
    const profile=grips[g.i],work=side?profile.knife:profile.fork,bite=profile.bite
    const close=sm(.26,.92,lift)*(1-roll)
    const pronation=sign*(.18+.35*roll+.058*flex)*lift
    angles.set(.028-.171*lift-.14*roll+.049*flex+close*work[0]+roll*bite[0],
      -sign*(.24+.26*lift+.78*roll)+close*work[1]+roll*bite[1],
      pronation+close*work[2]+roll*bite[2],'YXZ')
    palm.setFromEuler(angles).multiply(turn.setFromAxisAngle(xAxis,Math.PI/2))
    wrist.set(sign*.004+close*work[3]+roll*bite[3],
      (g.i?.117:.142)+close*work[4]+roll*bite[4],
      .048-(g.i?.011:.014)*lift+close*work[5]+roll*bite[5])
      .applyQuaternion(palm).negate().add(grip)
    // Pick up the exposed rear of the handle outside the curved plate
    // rim. Roll into a closer working grip only as the utensil lifts.
    const edge=1-sm(0,.48,lift)
    wrist.z-=(g.i?.027:.04)*edge
    wrist.x+=sign*(g.i?.011:.018)*edge
    wrist.y+=.005*edge
  }
  orientation.copy(m.rotation).multiply(palm)
  // The palm must rise above the near table edge before reaching forward.
  wrist.y += .16 * arc
  wrist.z -= .105 * arc
  target.copy(c).lerp(wrist.applyMatrix4(m.frame),weight)
  target.y+=.158*arc*(1-weight)
  target.addScaledVector(gripAxis.set(0,0,1).transformDirection(m.frame),-.124*arc*(1-weight))
  pole.set(sign*(.76-.21*roll+.055*Math.sin(Math.PI*roll)+.04*flex),
    glass?-.74:-.88-.28*roll-.095*flex,glass?-.21:-.21+.092*roll)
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
    const delay=(j%3)*.052+(j>=12?.055:0)+(glass?0:j<12?.012*j:0)
    joint.quaternion.slerp(glass?bowl:tool,sm(delay,1,curl))
    if(glass && g.i && j===9)joint.rotateX(-.14*curl)
    if(!glass && lift){
      if(j<3)joint.rotateX(lift*(side?.09:.16)+flex*.044+roll*(j===0?.045:.33))
      else if(j>=12)joint.rotateX(lift*.05+.029*flex+.036*roll)
      else joint.rotateX(flex*.021+roll*(j<6?.077:.04))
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
  m.taste = m.cheek = m.pressure = m.swallow = m.grind = m.recovery = 0
  m.lick = m.sweep = m.seal = 0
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
  // Keep the script clock and its eight portion units independent of the
  // performance. A small forkful can linger on the plate or at the lips.
  const portion=sip?0:portionSize(m)
  const biteSize=(portion-1)/3
  const workingSide=(m.food===1 || m.food===4?-1:1)*(i?-1:1)
  const pace=m.rhythm*9
  const reachBias=m.offset*32
  const start=2.38+m.rhythm
  const retreat=3.57+.038*biteSize+.024*pace
  const raise = sip ? windowed(1.32, 2.49, 3.85, 4.65) :
    windowed(start,3.23+.023*pace,retreat,4.41+.068*reachBias)
  const cut = windowed(1.53, 1.74, 2.19, 2.38)
  const consume = ramp(3.25, 3.53)
  const first=3.84+.3*m.rhythm, second=4.43+.4*m.rhythm
  const swallowAt=5.03+.086*biteSize+.063*pace
  // Close on both actual sound markers. Slow the last recovery stroke
  // on a larger bite, without accumulating phase error between frames.
  let jaw=0
  if(!sip && t>3.54 && t<swallowAt+.054){
    const after=Math.max(0,t-second)
    const phase=2*Math.PI*((t-first)/(second-first)-after*after*(.18+.17*biteSize))
    // Warp each opening stroke between the audio markers. Both terms
    // vanish at a closure, even when the next stroke changes sides.
    const transfer=ramp(first+.12,second+.25)
    const bias=(.105+.044*reachBias)*workingSide*(1-1.51*transfer)
    const cycle=phase+(.19+.095*pace+.075*transfer)*Math.sin(phase)+
      (bias+(i?.043:-.036))*(1-Math.cos(phase))
    const open=.5-.5*Math.cos(cycle)
    const chew=windowed(3.54,3.755,swallowAt-.32,swallowAt+.054)
    const force=chew*(.93+.14*biteSize+.058*reachBias)*(1-(.34-.17*biteSize)*ramp(4.31,5.09))
    const stroke=Math.sin(cycle)
    // Chin travels out on opening, across on closing. The cheek retains
    // the food for a beat after contact instead of copying jaw rotation.
    jaw=force*open*(1+.085*reachBias*(1-2*transfer))
    m.grind=workingSide*force*((.83+.13*biteSize)*stroke+.23*open+.12-.24*transfer)
    m.cheek=workingSide*force*(.67*Math.cos(.5*phase)*(1-.51*open)+.42*stroke+.16-.32*transfer)
    m.pressure=force*(.28+.69*(1-open))*(1+.085*pace*transfer)
  }
  const swallow=sip?windowed(3.1,3.39,3.48,3.91):
    windowed(swallowAt,swallowAt+.235,swallowAt+.31,5.84)
  const load=sip?0:windowed(1.54,1.85,2.31,2.59)
  const release=sip?.63*windowed(3.84,4.52,5.19,5.93):windowed(4.15,4.71,5.39,6.08)
  m.taste=release*(.79+.21*Math.cos(m.food*2.3+i+.42*m.wine))
  m.swallow=swallow
  m.recovery=sip?windowed(4.31,4.98,5.25,5.92):windowed(5.31,5.74,5.8,6.1)
  // A brief pass along the inside of the lower lip on occasional
  // recoveries. Finish before the next gesture or any scheduled line.
  const cleanLip=sip?m.offset<-.008:m.rhythm>(i?.016:.037)
  if(cleanLip && !speaking && g.talking==null && !g.releaseVoice){
    const progress=ramp(sip?4.69:5.44,sip?5.28:6.04)
    m.lick=sm(0,.39,progress)*(1-sm(.61,1,progress))
    m.sweep=workingSide*(2*progress-1)*m.lick
  }
  // Separate the cutting lean, small nod into the bite and recovery.
  // The knife still has to reach its place as the fork comes down.
  const reach = windowed(0, 0.83, 5.15, 6.1)
  const bite=sip?0:windowed(2.72+.35*m.rhythm,3.21,3.36,3.81)
  const unwind=sip?0:windowed(3.46,3.99,4.12,4.78)
  const lean = reach * (sip
    ? (i ? 0.65 : 0.52) * (1 - 0.83 * raise ** 1.42)
    : (i ? .48 : .33)+(.046+.018*reachBias)*load-(i?.116:.092)*raise+
       .039*bite-.053*unwind-.052*release)
  const shift = reach * (sip ? -0.074 : 0.021 + m.offset) * (1 - raise)
  const rock=sip?0:(i?.043:-.037)*load+(.028+.018*reachBias)*raise
  m.spine.rotateX(.71*lean-.025*bite)
  m.middle.rotateX(.19*lean+.025*bite)
  m.middle.rotateY(rock)
  m.middle.rotateZ(-shift+.017*load-(sip?0:.014*release))
  m.spine.rotateY((i?-.036:.044)*load+(sip?0:.019*release))
  g.chest.rotateZ(-.54*rock+.012*m.cheek + (i?.014:-.018)*swallow)
  g.chest.rotateX(0.10 * lean + 0.012 * jaw)
  g.chest.rotateY((sip ? 0.32 : 0.032) * reach * (1 - raise))
  const pitch = (sip ? 0.34 : 0.4) * reach - lean - (sip ? 0.37 : 0.07) * raise - 0.058 * swallow
  // Anticipate the reach, then let the head level as the glass or fork
  // reaches the mouth. Solve the grip from the resulting lip position.
  const prepare = ramp(.02,.61) * (1-raise) * (1-ramp(4.96,5.85))
  m.neck.rotateY((sip ? -.19 : .027)*prepare-.57*rock)
  m.neck.rotateX(.038*bite-.036*unwind+.019*m.recovery)
  g.head.rotateY((sip ? -.22 : .012)*prepare)
  m.neck.rotateX(0.45 * pitch + .026 * swallow + .037*prepare)
  m.neck.rotateZ((i ? -.011 : .012)*jaw+(i?.028:-.021)*bite+.013*m.grind)
  // Hold the low rim against the lips through the entire swallow. The
  // wrist turns farther as the same measured pour drains out of the bowl.
  const remainingWine=sip?Math.max(0,1-(m.wine+sipSize(m)*ramp(2.91,3.47))/sips):0
  const contact=sip?windowed(2.18+.45*m.rhythm,2.91,3.47,4.08):0
  const angle=contact?sipAngle(servingML*remainingWine)*contact:0
  if(sip){
    // Draw the cheeks in slightly, then release the seal over the rim.
    m.seal=contact*(.53+.47*swallow)
    m.cheek=(i?-.23:.20)*m.seal
    g.head.rotateZ((i?.022:-.018)*contact)
    m.neck.rotateX(.025*windowed(3.81,4.27,4.46,5.06))
  }
  g.head.rotateX(0.55 * pitch - 0.012 * jaw - 0.13 * angle + .019 * swallow)
  g.head.rotateY(m.offset * 2 * hold * (1 - raise))
  if (!speaking && g.talking == null) {
    const intake=windowed(2.87+.36*m.rhythm,3.21,3.34+.018*biteSize,3.58)
    g.voice.x = (sip ? .16*raise*(1-.46*swallow)+.046*m.recovery :
      (.81+.018*portion)*intake+(i?.315:.35)*jaw+.037*m.recovery)+.231*m.lick
    g.voice.z = sip ? .56*raise+.064*m.seal : .09*swallow+.06*intake
    g.voice.w = sip ? 0 : .075*release
    g.voice.press.value=sip ? (.31+.28*swallow)*contact+.26*windowed(4.06,4.27,4.39,4.73) :
      (.85+.13*m.pressure)*windowed(3.37,3.57,swallowAt+.17,swallowAt+.53)
  }
  // Each wrist leaves the thigh on its own clock. The free left
  // hand stays supported throughout a right-handed sip.
  const bladeHold=sip?hold:windowed(.061,.94,5.11,5.94)
  restHands(g,hold,sip,bladeHold)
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
      // Track the rotating bowl in the hand, not an upright offset.
      g.lookPoint.set(0,.126,0).applyQuaternion(q).add(pos).applyMatrix4(frame)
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
    const transfer=ramp(2.28+m.rhythm,portion===4?3.52:2.78)
    portions.setComponent(i,Math.max(0,1-(m.food+transfer*portion)/foodUnits))
    const [x,z,color]=menu[m.food]
    const center=m.plateCenter.z
    // Let the existing two knife sounds land on the forward strokes.
    const saw=(t-1.65)*(2*Math.PI/.49)
    const rockBlade=cut*Math.sin(saw)
    const sawStroke=cut*Math.cos(saw)
    const drawBack=ramp(3.49,3.81)
    const carry=Math.sin(Math.PI*raise)
    // Dispatch the knife a little behind the supporting fork. Ease off
    // the grip in the reverse order, only once both handles are down.
    const bladeCurl=windowed(.47,.977,5.03,5.59)
    const scoop=windowed(2.04+m.rhythm,2.39+m.rhythm,2.55,2.94)
    const cutX=x+m.offset*.32
    for(let side=0;side<2;side++){
      const knife=side===1
      const len=knife?.157:.1435
      origin.set(knife?-.19:.198,.801,center-.051)
      // Pin the working end rather than the wrist. The blade rocks about
      // its edge while the tines hold the selected piece against the plate.
      const park=knife?windowed(2.23,2.91+.08*pace,4.11,4.59):0
      const yaw=knife?.43+.086*rockBlade:-.54-.12*scoop
      const pitch=knife?.37+.059*rockBlade:.40+.084*load-.16*scoop
      const turnUp=knife?0:raise
      angles.set((pitch*(1-turnUp)-(.346+.03*reachBias)*turnUp)*lift,
        (yaw*(1-turnUp)+(-2.59+m.offset*2)*turnUp)*lift,
        (knife?1.23:.11-.24*scoop-.18*raise)*lift,'YXZ')
      q.setFromEuler(angles)
      aim.set(0,0,len).applyQuaternion(q)
      end.set(cutX+(knife?-.039:.004)+.008*scoop,
        (knife?.828:.821)+.024*(1-load)+.012*scoop,
        center+z+(knife?(.016+.004*pace)*sawStroke:-.011*scoop))
      if(knife){
        end.x-=.057*park
        end.z-=.056*park
        end.y+=.032*park
      }else{
        // Clear the lips along their normal before turning the wrist
        // down. The unloaded fork returns lower and wider than it rose.
        const gap=.007-.002*consume+.027*drawBack
        end.lerp(vertex.copy(lip).addScaledVector(facing,gap),raise)
        end.y+=(.056-.034*drawBack)*carry-.002*raise
        end.z+=(.092+.65*m.offset-.022*drawBack)*carry
        end.x+=(.057+m.offset+.026*drawBack)*carry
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
      solve(g,side,pos,knife?bladeHold:hold,knife?bladeCurl:curl,knife?0:raise,plant,null,lift,knife?cut:load)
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
