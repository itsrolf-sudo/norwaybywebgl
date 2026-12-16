import * as T from 'three'
import { U } from './main.js'
import { Batch, block, world } from './geo.js'

const x = -4.01,
  z = -6.775,
  floor = -0.0015
const steel = 65,
  liner = 66,
  black = 0x19191b,
  silver = 0xd4d7dc
const { sin, cos, PI } = Math
export const bin = { open: false, position: world(x, 0.54, z), angle: 0 }

// Sweep concentric rounded rectangles around the opening. A reversed
// profile continues over the rolled rim and down the inside of the can.
function shell(a, profile, color, m, bag = false) {
  const p = [],
    uv = [],
    idx = []
  const steps = bag ? 24 : 10,
    n = 4 * (steps + 1)
  for (const [row, [y, inset]] of profile.entries()) {
    const r = 0.061 - inset
    for (let i = 0; i < n; i++) {
      const side = Math.floor(i / (steps + 1)),
        j = i % (steps + 1)
      // Divide each straight run as well as each curve for the liner folds.
      const arc = bag ? 9 : steps
      const t = ((side + Math.min(j / arc, 1)) * PI) / 2
      const f = Math.max(0, (j - arc) / (steps + 1 - arc))
      const u = (side < 2 ? 1 : -1) * 0.14 * (side % 2 ? 1 - 2 * f : 1) + sin(t) * r
      const v = (side === 0 || side === 3 ? 1 : -1) * 0.114 * (side % 2 ? 1 : 1 - 2 * f) + cos(t) * r
      const w = (2 * PI * i) / n
      const crease = bag ? sin(w * 19 + y * 6) * 0.005 + cos(w * 33 - y * 9) * 0.003 + sin(w * 7) * 0.004 : 0
      const scale = 1 + crease * (y > 0.601 ? 1 : 4)
      p.push(u * scale, y + crease * 0.39, v * scale)
      uv.push(i / n, y)
      if (row) {
        const k = row * n + i,
          l = row * n + ((i + 1) % n)
        idx.push(k - n, l - n, k, k, l - n, l)
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  a.put(g, 0, 0, 0, 1, 1, 1, color, m)
}
export function kitchenBin(batch) {
  const a = Object.create(batch)
  a.uvShift = 0
  a.base = batch.base.clone().multiply(new T.Matrix4().makeTranslation(x, floor, z))
  block(x, z - 0.034, 0.406, 0.41, 0, 0.71)
  shell(
    a,
    [
      [0, 0.013],
      [0.004, 0.005],
      [0.009, 0],
      [0.029, 0],
      [0.034, 0.003],
      [0.036, 0.01],
    ],
    black,
    17,
  )
  shell(
    a,
    [
      [0.031, 0.008],
      [0.034, 0.002],
      [0.038, 0],
      [0.045, 0],
      [0.583, 0],
      [0.606, 0],
      [0.61, 0.003],
      [0.611, 0.009],
    ],
    silver,
    steel,
  )
  shell(
    a,
    [
      [0.606, 0.005],
      [0.609, -0.001],
      [0.628, -0.001],
      [0.633, 0.002],
      [0.634, 0.019],
      [0.63, 0.022],
      [0.575, 0.023],
    ],
    0x26252a,
    17,
  )
  shell(
    a,
    [
      [0.604, 0.016],
      [0.627, 0.012],
      [0.633, 0.015],
      [0.634, 0.023],
      [0.628, 0.028],
      [0.605, 0.032],
      [0.56, 0.034],
      [0.48, 0.035],
      [0.31, 0.041],
      [0.135, 0.046],
      [0.09, 0.056],
    ],
    0x242329,
    liner,
    true,
  )
  a.box(0, 0.083, 0, 0.308, 0.028, 0.26, 0x151519, liner, null, 0.012)
  a.box(0, 0.035, -0.175, 0.22, 0.069, 0.034, 0x101013, 17, null, 0.012)
  a.box(0, 0.034, -0.192, 0.201, 0.051, 0.006, 0x040405, 17, null, 0.002)
  a.box(0, 0.598, 0.182, 0.246, 0.084, 0.049, black, 17, null, 0.011)
  for (const s of [-1, 1]) {
    a.cyl(0.095 * s, 0.64, 0.181, 0.017, 0.063, black, 17, [0, 0, PI / 2], 0.017, 24)
    a.cyl(0.128 * s, 0.64, 0.181, 0.009, 0.004, silver, steel, [0, 0, PI / 2], 0.009, 24)
  }
  // Share the cabin material with two independent, rigid pivot assemblies.
  return function mount(material) {
    function moving(y, depth, build) {
      const part = new Batch()
      part.uvShift = 0
      build(part)
      const mesh = part.emit(material)
      mesh.userData.liveShadow=true
      mesh.geometry.translate(0, -y, -depth)
      mesh.position.copy(world(x, y + floor, z + depth))
      mesh.rotation.order = 'YXZ'
      mesh.rotation.y = -0.39
      const count = mesh.geometry.attributes.position.count
      const light = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) light.set([0.23, 0.08, 0.93], i * 3)
      mesh.geometry.setAttribute('circuit', new T.BufferAttribute(new Uint8Array(count).fill(15), 1))
      mesh.geometry.setAttribute('baked', new T.BufferAttribute(light, 3))
      return mesh
    }
    bin.lid = moving(0.64, 0.181, (b) => {
      b.cyl(0, 0.64, 0.181, 0.016, 0.129, black, 17, [0, 0, PI / 2], 0.016, 22)
      b.box(0, 0.648, 0.155, 0.127, 0.023, 0.062, black, 17, null, 0.007)
      shell(
        b,
        [
          [0.637, 0.043],
          [0.637, 0.006],
          [0.64, 0.001],
          [0.646, 0.001],
          [0.647, 0.008],
        ],
        black,
        17,
      )
      b.box(0, 0.643, 0, 0.34, 0.013, 0.289, 0x25252a, 17, null, 0.006)
      b.box(0, 0.635, 0, 0.28, 0.009, 0.223, black, 17, null, 0.004)
      shell(
        b,
        [
          [0.643, 0.004],
          [0.646, -0.001],
          [0.659, -0.001],
          [0.666, 0.001],
          [0.671, 0.006],
          [0.673, 0.013],
          [0.673, 0.06],
        ],
        silver,
        steel,
      )
      b.box(0, 0.6648, 0, 0.292, 0.016, 0.246, silver, steel, null, 0.004)
    })
    bin.pedal = moving(0.042, -0.151, (b) => {
      b.box(0, 0.032, -0.198, 0.184, 0.018, 0.06, black, 17, null, 0.007)
      b.box(0, 0.043, -0.208, 0.19, 0.017, 0.052, silver, steel, null, 0.008)
    })
  }
}

let velocity = 0
export function moveBin(dt) {
  const goal = bin.open ? 1 : 0
  if (bin.angle === goal && velocity === 0) return false
  // Exact critically damped spring. Keep momentum when reversing mid-travel.
  const rate = bin.open ? 17 : 7.6
  const offset = bin.angle - goal
  const decay = Math.exp(-dt * rate)
  const impulse = (velocity + rate * offset) * dt
  bin.angle = goal + (offset + impulse) * decay
  velocity = (velocity - rate * impulse) * decay
  if (Math.abs(goal - bin.angle) < 0.004 && Math.abs(velocity) < 0.04) {
    bin.angle = goal
    velocity = 0
  }
  U.fittings.value.x = bin.angle
  bin.lid.rotation.x = bin.angle * 1.46
  bin.pedal.rotation.x = -0.235 * Math.min(1, bin.angle * 2.4)
  return bin.angle === 0
}

export function resetBin(){
  bin.open=false
  velocity=bin.angle=bin.lid.rotation.x=bin.pedal.rotation.x=0
}
