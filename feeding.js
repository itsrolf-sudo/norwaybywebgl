import { complete } from './checklist.js'
import * as T from 'three'
import { block, cabinFrame } from './geo.js'

export const bowl = { x: -8.32, z: -1.76, full: false, readyAt: 0 }
export function dish(batch) {
  const { x, z } = bowl
  const a = Object.create(batch)
  a.uvShift = 0
  a.panels = []
  function turn(profile, color, m) {
    const g = new T.LatheGeometry(
      profile.map(([r, y]) => new T.Vector2(r, y)),
      72,
    )
    a.put(g, x, -0.0015, z, 1, 1, 1, color, m)
  }
  turn(
    [
      [0.0001, 0],
      [0.105, 0],
      [0.109, 0.002],
      [0.11, 0.005],
      [0.11, 0.01],
      [0.108, 0.012],
      [0.1, 0.013],
    ],
    0x191818,
    105,
  )
  turn(
    [
      [0.099, 0.008],
      [0.107, 0.011],
      [0.107, 0.015],
      [0.101, 0.049],
      [0.097, 0.063],
      [0.095, 0.066],
      [0.092, 0.067],
      [0.089, 0.066],
      [0.087, 0.063],
      [0.084, 0.041],
      [0.081, 0.03],
      [0.077, 0.024],
      [0.07, 0.02],
      [0.058, 0.018],
      [0, 0.018],
    ],
    0xfff7e8,
    106,
  )
  block(x, z, 0.22, 0.22, 0, 0.067)
}
let food
export function installFood(scene) {
  const pieces = []
  for (let l = 0; l < 3; l++) {
    const radius = [0.069, 0.064, 0.045][l]
    for (let i = 0; i < 100; i++) {
      const r = 0.0086 * Math.sqrt(i)
      if (r > radius) break
      const t = 2.39996 * i + l * 1.9
      pieces.push([r * Math.cos(t), 0.0225 + l * 0.0107, r * Math.sin(t)])
    }
  }
  const g = new T.IcosahedronGeometry(1, 1)
  food = new T.InstancedMesh(g, new T.MeshStandardMaterial({ roughness: 0.94 }), pieces.length)
  const transform = new T.Object3D()
  pieces.forEach(([x, y, z], i) => {
    transform.position.set(x, y, z)
    transform.rotation.set(0.32 * Math.sin(i), i, 0.33 * Math.cos(i))
    transform.scale.set(0.0076, 0.0057, 0.007)
    transform.updateMatrix()
    food.setMatrixAt(i, transform.matrix)
    food.setColorAt(i, new T.Color([0x934717, 0xc17b39, 0x6d3212, 0xa86127][i % 4]))
  })
  food.applyMatrix4(cabinFrame.clone().multiply(new T.Matrix4().makeTranslation(bowl.x, 0, bowl.z)))
  food.layers.enable(1)
  food.visible = false
  scene.add(food)
}
export function fill() {
  if (!food || bowl.full) return
  bowl.full = true
  food.count = food.instanceMatrix.count
  food.visible = true
  complete('cat')
}
export function consume(progress, now) {
  food.count = Math.ceil((1 - progress) * food.instanceMatrix.count)
  if (progress >= 1) {
    food.visible = bowl.full = false
    bowl.readyAt = now + 30000
  }
}

export function resetBowl(){
  bowl.full=false
  bowl.readyAt=0
  food.visible=false
  food.count=food.instanceMatrix.count
}
