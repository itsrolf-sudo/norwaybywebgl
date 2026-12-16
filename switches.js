import { complete } from './checklist.js'
import * as T from 'three'
import { Batch, metal, surface, world } from './geo.js'
import { camera, U, near } from './main.js'
import { switchClick } from './sound.js'

// The right-hand timber lining and the last window post before the counter.
// Local +Z faces into the room. Both parts pivot in the same wall frame.
export const switches = [
  { name: 'living room', x: 4.894, z: -5.4, facing: -1 },
  { name: 'kitchen', x: -9.027, z: -8.35, facing: 1 },
]
const toPlate = new T.Vector3(), forward = new T.Vector3()

export function installSwitches() {
  const material = surface({ LODGE: 1 }, { side: T.FrontSide })
  const plate = new Batch(), paddle = new Batch()
  plate.uvShift = paddle.uvShift = 0
  // Shadow gasket, satin bronze rim, ivory face and recessed rocker socket.
  plate.box(0, 0, .001, .098, .104, .004, 0x221a17, 17, null, .002)
  plate.box(0, 0, .005, .097, .103, .007, 0xac8052, metal, null, .003)
  plate.box(0, 0, .009, .091, .097, .008, 0xe2dbca, 17, null, .0037)
  plate.box(0, 0, .013, .074, .080, .003, 0x2d2824, 17, null, .0014)
  paddle.box(0, 0, 0, .068, .073, .014, 0xfff7e5, 17, null, .003)
  paddle.box(0, .024, .007, .016, .0022, .0016, 0xb59062, metal, null, .0007)
  const parts = [plate.geo(), paddle.geo()]
  switches.forEach((s, index) => {
    s.on = true
    s.position = world(s.x, 1.29, s.z)
    parts.forEach((part, moving) => {
      const g = index ? part.clone() : part
      const n = g.attributes.position.count
      const baked = new T.BufferAttribute(new Float32Array(n * 3), 3)
      for (let j = 0; j < n; j++) baked.setXYZ(j, .27, index ? 0 : .064, .94)
      g.setAttribute('baked', baked)
      g.setAttribute('circuit', new T.BufferAttribute(new Uint8Array(n).fill(index ? 15 : 240), 1))
      const mesh = new T.Mesh(g, material)
      mesh.position.copy(s.position)
      mesh.rotation.set(0, s.facing * Math.PI / 2 - .39, 0, 'YXZ')
      if (moving) {
        mesh.translateZ(.017)
        mesh.rotation.x = -.14
        mesh.userData.liveShadow=true
        s.rocker = mesh
      }
      near.add(mesh)
    })
  })
}

export function flipSwitch(index) {
  const s = switches[index]
  s.on = !s.on
  if(index===0 && !s.on)complete('lights')
  switchClick(s.position, s.on)
}

export function updateSwitches(dt, player) {
  const levels = U.roomLights.value
  let target = -1
  for (let i = 0; i < switches.length; i++) {
    const s = switches[i]
    const start = levels.getComponent(i), end = Number(s.on)
    if (start !== end) {
      const level = T.MathUtils.damp(start, end, 32, dt)
      levels.setComponent(i, Math.abs(level - end) < .004 ? end : level)
      s.rocker.rotation.x = .14 - .28 * levels.getComponent(i)
    }
    if ((player.x - s.x) * s.facing <= 0 || Math.abs(player.z - s.z) > 2) continue
    toPlate.subVectors(s.position, camera.position)
    if (toPlate.lengthSq() < 4.41 && toPlate.normalize().dot(camera.getWorldDirection(forward)) > .87)
      target = i
  }
  return target
}

export function switchPrompt(index) {
  const s = switches[index]
  return 'Turn ' + s.name + ' lights ' + (s.on ? 'off' : 'on')
}
