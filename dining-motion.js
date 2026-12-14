import * as T from 'three'
import { V, scene, U } from './main.js'
import { placeParts, sm } from './geo.js'
import { portions, diners } from './dinner.js'
import { drink } from './wine-service.js'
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
const bites = 8,
  sips = 4

// Transform only the small ranges in the original batches, always from rest.
function move(parts, matrix) {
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
  m.sip = m.food === bites || (m.food >= m.nextSip && m.wine < sips)
  m.t = -0.6 - Math.random() * 2.6
  m.speed = (m.seat ? 0.86 : 0.96) + Math.random() * 0.16
  if (m.seat && !m.sip) m.t -= 0.32
  m.offset = 0.045 * Math.random() - 0.0225
}

export function startDining(g) {
  if (g.meal) return
  const bone = (name) => g.model.getObjectByName(name)
  const spine = bone('Spine')
  g.pose.push({ bone: spine, rotation: spine.quaternion.clone() })
  g.voice.set(0, 0, 0, 0)
  const arms = ['Left', 'Right'].map((side) => {
    const joints = ['Arm', 'ForeArm', 'Hand'].map((s) => bone(side + s))
    const fingers = []
    for (const digit of ['Index', 'Middle', 'Ring', 'Pinky', 'Thumb'])
      for (let j = 1; j <= 3; j++) {
        const joint = bone(side + 'Hand' + digit + j)
        if (joint) fingers.push([joint, digit === 'Thumb' ? 0.19 : j === 1 ? 0.65 : 0.87, digit, j - 1])
      }
    for (const b of [...joints, ...fingers.map(([b]) => b)])
      if (!g.pose.some((p) => p.bone === b)) g.pose.push({ bone: b, rotation: b.quaternion.clone() })
    return { joints, fingers }
  })
  const morsel = new T.Mesh(biteGeo, new T.MeshStandardMaterial({ roughness: 0.57 }))
  morsel.visible = false
  scene.add(morsel)
  const skeleton = g.mesh.skeleton
  const lips = V(0, g.i ? 1.683 : 1.699, g.i ? 0.136 : 0.14)
    .sub(g.mesh.position)
    .divide(g.mesh.scale)
    .applyMatrix4(g.mesh.bindMatrix)
    .applyMatrix4(skeleton.boneInverses[skeleton.bones.indexOf(g.head)])
  const m = (g.meal = {
    seat: g.i,
    spine,
    arms,
    lips,
    morsel,
    food: 0,
    wine: 0,
    nextSip: 1 + Math.round(Math.random()),
    blink: 1 + Math.random() * 4,
  })
  diners[g.i] = m
  schedule(m)
  m.t -= g.i * 0.84
}

// Coordinates are in the seated guest's frame, +X towards their left.
// Angular targets for the three phalanges, from knuckle to tip.
const bowlGrip = {
  Index: [0.43, 0.46, 0.38],
  Middle: [0.53, 0.51, 0.4],
  Ring: [0.65, 0.58, 0.45],
  Pinky: [0.64, 0.75, 0.61],
  Thumb: [0.75, 0.32, 0.22],
}
function solve(g, side, grip, weight, curl, roll, plant, glass) {
  const { joints, fingers } = g.meal.arms[side]
  const [shoulder, elbow, hand] = joints
  const sign = side ? -1 : 1
  const a = shoulder.getWorldPosition(V()),
    b = elbow.getWorldPosition(V()),
    c = hand.getWorldPosition(V())
  const frame = g.body.matrixWorld
  let wrist, orientation
  if (glass) {
    // Hand +X runs from pinky to index, +Y along fingers, +Z into the palm.
    // Keep the wrist and finger bases in the same rotating frame as the bowl.
    const basis = glass.clone().multiply(new T.Quaternion().setFromAxisAngle(up, 0.16 + 0.24 * roll))
    const length = fingers.find(([, , digit, k]) => digit === 'Middle' && !k)[0].position.y * g.scale
    wrist = V(-0.059 - 0.028 * (1 - curl), 0.116, 0.019 - length)
      .applyQuaternion(basis)
      .add(grip)
    orientation = g.body
      .getWorldQuaternion(new T.Quaternion())
      .multiply(basis)
      .multiply(new T.Quaternion(0.5, 0.5, 0.5, 0.5))
  } else {
    const dir = V(-sign * (0.34 + roll * 0.38), -0.16 + roll * 0.42, 1).normalize()
    wrist = grip.clone().addScaledVector(dir, g.i ? -0.127 : -0.148)
    wrist.y += 0.016 - 0.012 * roll
    const y = dir.transformDirection(frame)
    const x = V().crossVectors(up, y).normalize()
    const z = V().crossVectors(x, y)
    orientation = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z))
  }
  wrist.y += 0.14 * Math.sin(weight * Math.PI)
  const target = c.clone().lerp(wrist.applyMatrix4(frame), weight)
  const pole = V(sign * 0.83, -0.87, -0.24).transformDirection(frame)
  const q = hand.getWorldQuaternion(new T.Quaternion()).slerp(orientation, weight)
  plant(joints, target, pole, a, b, c, a.distanceTo(b), b.distanceTo(c), q)
  for (const [joint, angle, digit, k] of fingers) {
    if (!glass) joint.rotateX(angle * curl)
    else {
      const pose = new T.Quaternion().setFromEuler(
        new T.Euler(bowlGrip[digit][k], 0, digit === 'Thumb' && !k ? -0.24 : 0),
      )
      joint.quaternion.slerp(pose, curl)
    }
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
  m.blink -= dt
  g.blink.value = sm(0, 0.074, m.blink) * (1 - sm(0.074, 0.15, m.blink))
  if (m.blink < 0) m.blink = 2.4 + Math.random() * 4
  // Only change servings between gestures, after the one-time dinner dialogue.
  if (m.seconds && (m.done || m.t < 0) && (m.newFood || m.newWine)) {
    if (m.newFood) {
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
  if (m.done) return
  const prev = m.t,
    t = (m.t += dt * m.speed)
  if (t < 0) return
  const sip = m.sip,
    i = g.i,
    parts = placeParts[i]
  const ramp = (a, b) => sm(a, b, t)
  const windowed = (a, b, c, d) => ramp(a, b) * (1 - ramp(c, d))
  const hold = windowed(0, 1, 5, 6.1),
    curl = windowed(0.74, 1, 4.93, 5.23)
  const lift = windowed(1, 1.6, 4.35, 4.95)
  const raise = sip ? windowed(1.32, 2.49, 3.52, 4.65) : windowed(2.38, 3.26, 3.59, 4.49)
  const swallow = windowed(3.25, 3.55, 3.65, 4.04)
  const cut = windowed(1.48, 1.74, 2.19, 2.46)
  const consume = ramp(3.08, 3.53)
  const chew = windowed(3.54, 3.8, 5.05, 5.54)
  const reach = hold * (1 - 0.81 * raise)
  // Follow the lower bowl with the torso before extending the shorter arm.
  if (sip && i) g.model.position.z += 0.031 * reach
  m.spine.rotateX((sip ? (i ? 0.68 : 0.47) : 0.21) * reach)
  g.chest.rotateX((sip ? 0.08 : 0.1) * reach + 0.09 * raise)
  g.head.rotateX(
    -(sip ? 0.33 : 0.16) * reach +
      (sip ? -0.23 : 0.14) * raise -
      0.065 * (sip ? swallow : windowed(5.1, 5.36, 5.41, 5.85)),
  )
  g.head.rotateY(m.offset * 3 * hold)
  g.voice.x = sip
    ? 0.15 * raise
    : 0.83 * windowed(2.99, 3.24, 3.38, 3.64) + 0.23 * chew * (0.5 + 0.5 * Math.sin(t * 13))
  g.voice.z = sip ? 0.55 * raise : 0
  g.body.updateWorldMatrix(true, true)
  const frame = g.body.matrixWorld,
    inv = frame.clone().invert()
  const lip = m.lips.clone().applyMatrix4(g.head.matrixWorld).applyMatrix4(inv)
  const event = (at, kind) => {
    if (prev < at && t >= at) tableSound(g.head.getWorldPosition(V()), kind)
  }
  if (sip) {
    const base = V(-0.211, 0.786, i ? 0.722 : 0.726)
    const angle = (0.86 + 0.15 * m.wine) * windowed(2.31, 2.97, 3.24, 3.88)
    const q = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), -angle)
    const pos = base.clone()
    pos.y += lift * 0.105
    pos.lerp(lip.clone().sub(V(0, 0.22, -0.038).applyQuaternion(q)), raise)
    const matrix = relative(frame, inv, base, pos, q)
    if (lift || (prev < 4.95 && t >= 4.95)) {
      move(parts.stem, matrix)
      move(parts.bowl, matrix)
      drink(i ? 5 : 2, Math.max(0, 1 - (m.wine + ramp(2.91, 3.47)) / sips), matrix)
    }
    solve(g, 1, pos, hold, curl, raise, plant, q)
    event(3, 'sip')
    event(4.94, 'glass')
  } else {
    const remaining = Math.max(0, 1 - (m.food + consume) / bites)
    const [x, z, color] = menu[m.food]
    portions.setComponent(i, remaining)
    for (let side = 0; side < 2; side++) {
      const origin = V(side ? -0.19 : 0.198, 0.801, (i ? 0.589 : 0.593) - 0.051)
      const aim = V(side ? 0.59 : -0.61, -0.44, 1).normalize()
      const len = side ? 0.146 : 0.133
      const tip = V(
        x + m.offset * 0.3 + (side ? -0.025 : 0.003),
        0.839,
        (i ? 0.589 : 0.593) + z + (side ? 0.021 * Math.sin(t * 19) * cut : 0),
      )
      const pos = origin.clone().lerp(tip.addScaledVector(aim, -len), lift)
      pos.y += 0.038 * Math.sin(lift * Math.PI)
      if (!side) {
        aim.lerp(V(-0.72, 0.32, -0.62).normalize(), raise).normalize()
        pos.lerp(lip.clone().addScaledVector(aim, -len), raise)
        pos.z += 0.07 * Math.sin(raise * Math.PI)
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
  if (t >= 6.1) {
    if (sip) {
      m.wine = Math.min(sips, m.wine + 1)
      m.nextSip += 2 + Math.floor(Math.random() * 2)
    } else m.food++
    if (m.food === bites && m.wine === sips) m.done = true
    else schedule(m)
  }
}
