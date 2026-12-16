import { complete } from './checklist.js'
import { camera, U, V } from './main.js'
import { world, local, obstacles } from './geo.js'
import { chassis, rotors } from './matrix.js'
import { cleaner } from './coverage.js'
import { vacuumSound } from './sound.js'

export const vacuum = { running: false, cycle: null }
const direction = V(),
  aim = V()
export function vacuumPrompt(view) {
  const delta = aim.copy(chassis.position).sub(view.position)
  delta.y += 0.09
  if (
    delta.lengthSq() > 6.25 ||
    delta.normalize().dot(view.getWorldDirection(direction)) < 0.969
  )
    return false
  // Reject prompts through walls or furniture along the sight line.
  const p = local(view.position.x, view.position.y, view.position.z)
  const end = U.robotPose.value
  for (let i = 1; i < 16; i++) {
    const t = i / 16,
      x = p.x + (end.x - p.x) * t,
      z = p.z + (end.y - p.z) * t,
      y = p.y + (0.09 - p.y) * t
    for (const b of obstacles) {
      if (
        y > b.low &&
        y < b.hi &&
        Math.abs(b.x - x) < b.w &&
        Math.abs(b.z - z) < b.d
      )
        return false
    }
  }
  return true
}
export function toggleVacuum() {
  if (!vacuum.cycle || (vacuum.cycle.phase === 'charging' && !vacuum.cycle.remaining))
    vacuum.cycle = cleaner(obstacles)
  vacuum.running = !vacuum.running
  vacuum.cycle.setCleaning(vacuum.running)
  vacuumSound(chassis.position, vacuum.running ? 'start' : 'stop', 0)
}
function rug(x, z, w, d) {
  return Math.max(
    0,
    Math.min(1, (Math.min(w - Math.abs(x), d - Math.abs(z)) + 0.12) / 0.24),
  )
}
let soundTime = 0
export function runVacuum(dt, person, cat, door) {
  const r = vacuum.cycle
  if (!r || r.phase === 'charging') return
  r.advance(dt, person, cat, door)
  if(r.phase==='clean' && !r.started){r.started=true;complete('vacuum')}
  const y =
    0.031 * rug(r.x - 0.38, r.z + 3.69, 2.46, 1.86) +
    0.024 * rug(r.x + 1.32, r.z + 12.96, 1.98, 1.98) +
    0.021 * rug(r.x + 6.945, r.z + 5.134, 1.59, 1.98)
  chassis.position.copy(world(r.x, y, r.z))
  chassis.rotation.y = r.yaw
  const charging = r.phase === 'charging'
  U.robotPose.value.set(r.x, r.z, charging ? 1 : 0)
  if (
    r.phase === 'clean' &&
    chassis.position.distanceToSquared(camera.position) < 49
  ) {
    rotors[0].rotation.y += dt * 13
    rotors[1].rotation.y -= dt * 13
  }
  soundTime -= dt
  if (charging || soundTime <= 0) {
    vacuumSound(chassis.position, r.phase, r.speed)
    soundTime = 0.06
  }
  if (charging) vacuum.running = false
}

export function resetVacuum(){
  vacuum.running=false
  vacuum.cycle=null
  soundTime=0
  chassis.position.copy(world(.59,0,-10.55))
  chassis.rotation.y=0
  for(const rotor of rotors) rotor.rotation.y=0
  U.robotPose.value.set(.59,-10.55,1)
}
