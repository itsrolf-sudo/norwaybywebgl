import {floorItems,revision} from './floor-data.js'
// Cabin-local metres. A 30 cm sweep overlaps the 35 cm chassis.
// Restrict the connected component to the three dry rooms and their doorway.
const step = 0.15,
  width = 100,
  count = width * 110
const offsets = [1, -1, width, -width]
const entry = 37 * width + 64
const x = (i) => 0.59 + ((i % width) - 64) * step
const z = (i) => -11 + (Math.floor(i / width) - 37) * step
function free(px, pz, boxes) {
  if (px < -8.8 || px > 4.68 || pz > -0.26 || pz < -16.16) return false
  if (pz < -10.14 && px < -2.91) return false
  if (px < -4.62 && pz > -1.28) return false
  if (px > -4.75 && px < -3.26 && pz > -6.75 && pz < -1.73) return false
  for (const b of boxes) {
    if (b.portable || b.low > 0.115 || b.hi <= 0) continue
    const dx = px - b.x,
      dz = pz - b.z,
      c = b.c ?? 1,
      s = b.s ?? 0
    if (
      Math.abs(dx * c - dz * s) < b.w + 0.204 &&
      Math.abs(dx * s + dz * c) < b.d + 0.204
    )
      return false
  }
  return true
}
export function cleaner(boxes) {
  const floor = new Uint8Array(count),
    done = new Uint8Array(count)
  const queue = new Int16Array(count),
    prev = new Int16Array(count)
  for (let i = 0; i < count; i++) if (free(x(i), z(i), boxes)) floor[i] = 1
  const fixed=floor.slice()
  let version=-1,size
  function refreshFloor(){
    version=revision
    floor.set(fixed)
    for(const {block:b} of floorItems){
      if(!b||b.low>.115||b.hi<=0)continue
      const i0=Math.ceil((b.x-b.w-.204-x(0))/step)
      const j0=Math.ceil((b.z-b.d-.204-z(0))/step)
      for(let i=i0;i<=(b.x+b.w+.204-x(0))/step;i++)
        for(let j=j0;j<=(b.z+b.d+.204-z(0))/step;j++)floor[j*width+i]=0
    }
    // Only count reachable cells. Preserve already swept cells on a move.
    size=1
    queue[0]=entry
    floor[entry]=2
    for(let j=0;j<size;j++)for(const d of offsets){
      const k=queue[j]+d
      if(floor[k]===1){
        floor[k]=2
        queue[size++]=k
      }
    }
  }
  refreshFloor()
  let retries = 0,
    remaining = size,
    here = entry,
    heading = 1,
    path = [],
    wait = 0
  let player,
    cat,
    door,
    retreat = false
  // Preserve the interrupted lane separately from the route to the dock.
  let checkpoint = null
  const robot = {
    paused: false,
    setCleaning(on) {
      if (!on && remaining && !checkpoint)
        checkpoint = { cell: here, lane: path.slice() }
      robot.paused = !on
      robot.speed = wait = retries = 0
      path.length = 0
      const ramp = ['leave','dock','charging'].includes(robot.phase)
      retreat = !ramp && Math.hypot(robot.x-x(here),robot.z-z(here)) > .0001
      robot.phase = ramp ? (on ? 'leave' : 'dock') : (on && remaining ? 'resume' : 'return')
    },
    skipped: 0,
    x: 0.59,
    z: -10.55,
    yaw: 0,
    speed: 0,
    phase: 'leave',
    size,
    get remaining() {
      return remaining
    },
    advance,
  }
  function blocked(px, pz) {
    return (
      (player &&
        Math.abs(px - player.x) < 0.4 &&
        Math.abs(pz - player.z) < 0.4) ||
      (cat &&
        cat.y < 0.32 &&
        Math.abs(px - cat.x) < 0.38 &&
        Math.abs(pz - cat.z) < 0.38) ||
      (pz < -8 && door({ x: px, z: pz }))
    )
  }
  function clean(k) {
    if (floor[k] === 2 && !done[k]) {
      done[k] = 1
      remaining--
      retries = 0
    }
  }
  // Prefer long parallel passes. Search only at lane ends or when interrupted.
  function route(target) {
    path.length = 0
    if (target == null) for (const d of [heading, -heading]) {
      const k = here + d
      if (floor[k] === 2 && !done[k] && !blocked(x(k), z(k))) {
        path.push(k)
        return
      }
    }
    prev.fill(-1)
    prev[here] = here
    queue[0] = here
    let n = 1
    for (let i = 0; i < n; i++) {
      let k = queue[i]
      if (target == null ? !done[k] : k === target) {
        while (k !== here) {
          path.push(k)
          k = prev[k]
        }
        return
      }
      for (const d of offsets) {
        const j = k + d
        if (floor[j] !== 2 || prev[j] !== -1 || blocked(x(j), z(j))) continue
        prev[j] = k
        queue[n++] = j
      }
    }
    // A stationary player or pet may occupy the last patch indefinitely.
    // Never mark a blocked doorway or an unvisited room as swept.
    // If the saved position stays blocked, continue at the nearest
    // reachable unswept patch. Its original cell remains on the map.
    if (target != null && !robot.paused && checkpoint && ++retries >= 16) {
      checkpoint = null
      retries = 0
    }
    if (target == null && ++retries >= 16 && prev[entry] !== -1) {
      let occupied = 0
      for (let i = 0; i < count; i++) {
        if (floor[i] === 2 && !done[i] && blocked(x(i), z(i))) occupied++
      }
      if (occupied === remaining) {
        robot.skipped = occupied
        remaining = 0
        robot.phase = 'return'
      }
    }
    wait = 0.45
  }
  function advance(dt, person, pet, doorBlocks) {
    player = person
    cat = pet
    door = doorBlocks
    if (robot.phase === 'charging') return
    if(version!==revision&&robot.phase!=='dock'){
      refreshFloor()
      robot.size=size
      remaining=size
      for(let i=0;i<size;i++)remaining-=done[queue[i]]
      if(path.some(k=>floor[k]!==2)){
        path.length=0
        retreat=Math.hypot(robot.x-x(here),robot.z-z(here))>.0001
      }
    }
    if (wait > 0) {
      wait -= dt
      return
    }
    const leave = robot.phase === 'leave'
    const returning = robot.paused || !remaining
    if (!leave && returning && here === entry && !retreat) robot.phase = 'dock'
    if (!leave && !returning && !retreat && checkpoint &&
        (here === checkpoint.cell || floor[checkpoint.cell] !== 2)) {
      if (here === checkpoint.cell && checkpoint.lane.every(k=>floor[k]===2))
        path = checkpoint.lane
      else path.length = 0
      if (here === checkpoint.cell) clean(here)
      if (!remaining) { robot.phase = 'return'; return }
      checkpoint = null
      retries = 0
    }
    if (!leave && !returning && !checkpoint) robot.phase = 'clean'
    const dock = robot.phase === 'dock'
    if (!leave && !dock && !retreat && !path.length) route(returning ? entry : checkpoint?.cell)
    if (wait > 0) {
      robot.speed = 0
      return
    }
    const k = leave ? entry : retreat ? here : path.at(-1)
    const tx = dock ? 0.59 : x(k),
      tz = dock ? -10.55 : z(k)
    const dx = tx - robot.x,
      dz = tz - robot.z,
      dist = Math.hypot(dx, dz)
    if (blocked(tx, tz) || ((dock || leave) && blocked(0.59, -10.77))) {
      robot.speed = 0
      if (!dock && !leave && !retreat) {
        path.length = 0
        retreat = Math.hypot(robot.x - x(here), robot.z - z(here)) > 0.0001
      }
      wait = 0.2
      return
    }
    const aim = dock || leave ? 0 : Math.atan2(-dx, -dz)
    const diff = Math.atan2(
      Math.sin(aim - robot.yaw),
      Math.cos(aim - robot.yaw),
    )
    robot.yaw += Math.sign(diff) * Math.min(Math.abs(diff), dt * 2.65)
    if (Math.abs(diff) > 0.01) {
      robot.speed = 0
      return
    }
    const dir = k - here
    const straight =
      !leave &&
      !dock &&
      !retreat &&
      (path.length > 1
        ? path.at(-2) === k + dir
        : Math.abs(dir) === 1 &&
          floor[k + dir] === 2 &&
          !done[k + dir] &&
          !blocked(x(k + dir), z(k + dir)))
    robot.speed = Math.min(
      dock ? 0.115 : leave ? 0.18 : 0.34,
      robot.speed + dt * 0.64,
      straight ? 1 : Math.sqrt(1.24 * dist),
    )
    const travel = dt * robot.speed
    if (dist > travel) {
      robot.x += (dx * travel) / dist
      robot.z += (dz * travel) / dist
      return
    }
    robot.x = tx
    robot.z = tz
    if (!straight) robot.speed = 0
    if (dock) {
      robot.phase = 'charging'
      robot.yaw = 0
      return
    }
    if (retreat) {
      retreat = false
      return
    }
    path.pop()
    here = k
    if (returning || checkpoint) {
      robot.phase = returning ? 'return' : 'resume'
      return
    }
    if (remaining) clean(k)
    if (remaining && Math.abs(dir) === 1) {
      heading = dir
      clean(k + width)
      clean(k - width)
    }
    robot.phase = remaining ? 'clean' : 'return'
  }
  return robot
}
