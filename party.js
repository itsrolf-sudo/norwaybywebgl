import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { gl, camera, scene, U } from './main.js'
import { cabinSkin } from './companion.js'
import { world, cabinFrame } from './geo.js'
import { a9Scale } from './speaker-scale.js'
import { speakerOn, speakerStops, toggleSpeaker, exchange, voicePose } from './sound.js'
import { shadowInView } from './guest-shadows.js'

const clips = [
  '9710c397-d920-4ee5-a80e-03832a9edba3',
  'f4b80869-70d5-4edc-9bcb-a53028d4cfd0',
  'c3fb655f-eb8f-4819-bb51-cc534c6fe397',
]
// Lowest vertices sampled across all three shipped clips. During a spin
// the load transfers between boots, hands and back, not just the ankles.
const supports = [
  51064, 50861, 51401, 51253, 51255, 51203, 51200, 54805, 54791, 54844, 54845, 54905, 54961, 54962, 55036,
  55035, 55074, 51134, 51083, 51086, 5860, 78183, 2725, 67017, 67119, 66834, 68733, 88640, 88638, 38540,
  38308, 49202, 58813, 53042, 53123, 60793, 59308, 5883, 50870, 50864, 54954, 54955, 54949, 54884, 51066,
  51084, 51150, 51152, 51154, 51326, 51328, 51332, 66972, 67104, 78195, 88156,
]
// Interruptions can shift support to the outer boot as the walk resumes.
const withExit = supports.concat([
  6415, 37920, 50896, 51092, 51129, 51184, 51186, 51187, 55046, 55048, 55080, 55082, 55089, 55094, 55187,
  55191, 55198, 55212, 55215, 55225, 55262, 59007, 60662, 63960, 64083, 78157, 88700,
])
const contact = new T.Vector3()
async function load() {
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) => resources[url] || url)
  const basis = new KTX2Loader(manager).setWorkerLimit(1).detectSupport(gl)
  try {
    const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(basis)
    const [{ scene: model, animations }, data] = await Promise.all([
      loader.loadAsync('party.glb'),
      fetch(resources['party.lod']).then((r) => r.arrayBuffer()),
    ])
    const mixer = new T.AnimationMixer(model)
    const actions = clips.map((name) => mixer.clipAction(T.AnimationClip.findByName(animations, name)))
    const walk = actions[0].getClip()
    const hips = walk.tracks.find((t) => t.name === 'Hips.position')
    const cycle = hips.values.at(-1) - hips.values[2]
    for (let i = 0; i < hips.times.length; i++)
      hips.values[3 * i + 2] -= (cycle * hips.times[i]) / walk.duration
    const mesh = model.getObjectByProperty('isSkinnedMesh', true)
    const high = mesh.geometry,
      low = new T.BufferGeometry()
    for (const [k, v] of Object.entries(high.attributes)) low.setAttribute(k, v)
    low.setIndex(new T.BufferAttribute(new Uint32Array(data), 1))
    mesh.frustumCulled = false
    cabinSkin(mesh.material, null)
    const maps = new Set([
      mesh.material.map,
      mesh.material.normalMap,
      mesh.material.roughnessMap,
      mesh.material.metalnessMap,
    ])
    for (const map of maps) if (map) gl.initTexture(map)
    const root = new T.Group(),
      body = new T.Group()
    root.applyMatrix4(cabinFrame)
    root.add(body)
    body.add(model)
    actions[0].play()
    mixer.update(0)
    root.updateMatrixWorld(true)
    await gl.compileAsync(root, camera, scene)
    const sides = ['Left', 'Right']
    const voice = new T.Vector4()
    voice.press = { value: 0 }
    return {
      root,
      body,
      mesh,
      model,
      actions,
      mixer,
      cycle,
      high,
      low,
      depthMesh: low,
      head: model.getObjectByName('Head'),
      voice,
      legs: sides.map((s) => ['UpLeg', 'Leg', 'Foot'].map((n) => model.getObjectByName(s + n))),
      toes: sides.map((s) => model.getObjectByName(s + 'ToeBase')),
      dispose() {
        root.removeFromParent()
        mixer.stopAllAction()
        mixer.uncacheRoot(model)
        mesh.skeleton.dispose()
        high.dispose()
        low.dispose()
        mesh.material.dispose()
        for (const t of maps) t?.dispose()
      },
    }
  } finally {
    basis.dispose()
  }
}

function motion(g, index) {
  if (g.action === index) return
  const next = g.actions[index]
  // Retain the current weights even if music stops in the middle of a blend.
  for (const [i, a] of g.actions.entries()) g.from[i] = a.isRunning() ? a.weight : 0
  next.reset().play()
  g.blend = 0
  g.action = index
}

export function poseSanta(g, dt, clock, frustum) {
  const { body, model, p, mesh } = g
  body.position.copy(p)
  body.rotation.y = g.yaw
  const center = g.bounds.center.copy(p).applyMatrix4(cabinFrame)
  center.y += 0.85
  body.visible = frustum.intersectsSphere(g.bounds)
  g.castVisible = body.visible || shadowInView(g, frustum)
  g.shadowTime = clock
  g.elapsed += dt
  const far = center.distanceToSquared(camera.position) > 100
  if (!g.talking && g.elapsed < (g.castVisible ? (far ? 0.05 : 0) : 0.12)) return
  g.blend = Math.min(1, g.blend + g.elapsed / 0.52)
  const poseStep = g.elapsed
  g.elapsed = 0
  const t = g.blend * g.blend * (3 - 2 * g.blend)
  for (let i = 0; i < 3; i++) {
    const a = g.actions[i]
    a.weight = g.from[i] * (1 - t) + (i === g.action ? t : 0)
    if (!a.weight && i !== g.action && a.isRunning()) a.stop()
    if (i && i !== g.action && a.weight) a.time = (a.time + poseStep) % a.getClip().duration
  }
  g.actions[0].time = (g.travel % 1) * g.actions[0].getClip().duration
  g.mixer.update(0)
  mesh.geometry = far ? g.low : g.high
  model.position.y = 0
  if (g.action || g.blend < 1) {
    body.updateWorldMatrix(true, false)
    body.updateMatrixWorld(true)
    let sole = Infinity
    for (const id of g.leaving ? withExit : supports)
      sole = Math.min(sole, mesh.getVertexPosition(id, contact).y)
    model.position.y = -sole
  }
  if(g.entered && !g.leaving){
    // Sample once per mixer pose. All three viewers share the same target.
    // During spins the support solve has already evaluated the skeleton.
    g.eyePosition??=new T.Vector3()
    if(g.action){
      g.eyePosition.setFromMatrixPosition(g.head.matrixWorld)
      g.eyePosition.y+=model.position.y
    }else g.head.getWorldPosition(g.eyePosition)
  }
  g.poseVersion++
  voicePose(g)
}

export function christmasVisit() {
  let exited = false, replying = false, insideTime = 0, sent = false, stoppedByMan = false
  let state = 'WAITING_FOR_TROLL',
    pending,
    rig,
    santa,
    disposed = false,
    stops,
    elapsed = 0
  const dancing = () => state === 'DANCING' && speakerOn && stops === speakerStops && !disposed
  function progress(spawned, gone) {
    if (!spawned || disposed || state === 'COMPLETED') return
    if (!pending)
      pending = load()
        .then((asset) => {
          if (disposed) asset.dispose()
          else rig = asset
        })
        .catch((e) => {
          console.warn('Santa unavailable', e)
          state = 'COMPLETED'
        })
    if (gone && state === 'WAITING_FOR_TROLL') {
      state = 'SANTA_SPAWNING'
      stops = speakerStops
    }
  }
  function spawn(base, player) {
    if (state !== 'SANTA_SPAWNING' || !rig) return
    if (stops !== speakerStops) {
      finish()
      return
    }
    if (base.p.distanceToSquared(player) < 0.64) return
    state = 'WALKING_TO_CABIN'
    const path = base.route.map((n) => n.clone())
    santa = {
      ...rig,
      santa: true,
      i: 3,
      p: base.p.clone(),
      route: path.slice(),
      path,
      seat: new T.Vector3(),
      target: path.at(-1),
      active: true,
      inside: false,
      bounds: new T.Sphere(new T.Vector3(), 1.38),
      yaw: Math.PI,
      turnRate: 0,
      lead: 0,
      speed: 0,
      travel: 0,
      elapsed: 0,
      wait: 0,
      retryAt: 0,
      settle: 0,
      poseVersion: 0,
      scale: 1,
      action: 0,
      blend: 1,
      from: [1, 0, 0],
    }
    scene.add(rig.root)
    return santa
  }
  function finish() {
    state = 'COMPLETED'
    if (santa) santa.active = false
    rig?.dispose()
    rig = santa = null
  }
  function tick(dt, guests, route, frustum, player, h, cat, robot) {
    const g = santa
    if (!g) return
    if (g.entered) insideTime += dt
    const man=guests[0]
    if (dancing() && insideTime+1e-8>=25 && !sent &&
        (man.watch==='watch' || man.watch==='approach')) {
      sent=true
      man.watch='speaker'
      man.route.length=0
      man.waitingPath=!route(man)
      exchange([man],35,()=>dancing() && man.watch==='speaker')
    }
    if (dancing() && man.watch==='speaker' && !man.waitingPath && !man.route.length &&
        Math.sin(man.yaw)>.98 && Math.hypot(man.p.x-3.32,man.p.z+1.12)<.21) {
      man.tap=(man.tap||0)+dt
      if(man.tap>=.68){
        stoppedByMan=true
        toggleSpeaker(world(4.06,.578*a9Scale-.0015,-1.12))
      }
    }
    if (state !== 'LEAVING' && (speakerStops !== stops || (state === 'DANCING' && !speakerOn))) {
      // Reverse a partial reach if the player got there first.
      if(man.tap>0 && man.tap<.68)man.tap=1.34-man.tap*.58/.67
      state = 'LEAVING'
      motion(g, 0)
      g.leaving = true
      exchange([g], 22, () => !disposed && g.active && g.leaving)
      g.delay = 0.48
      g.route.length = 0
      g.speed = 0
      g.waitingPath = !route(g)
    }
    if (state === 'LEAVING') {
      if (!exited && g.entered && g.p.z > 1.4) {
        exited = replying = true
        Promise.resolve(exchange(guests.slice(0,2),32,()=>!disposed))
          .finally(()=>{ replying=false })
      }
      if (
        g.p.z > 21 &&
        !frustum.intersectsSphere(g.bounds) &&
        g.bounds.center.distanceToSquared(camera.position) > 100
      )
        finish()
      return
    }
    if (state === 'WALKING_TO_CABIN' && g.p.z < 1.8) state = 'ENTERING_CABIN'
    if (state === 'ENTERING_CABIN' && g.p.z <= 0) {
      state = 'WALKING_TO_SPEAKER'
      g.entered = true
      exchange([g], 18, () => !disposed && g.active && !g.leaving)
    }
    if (state === 'WALKING_TO_SPEAKER' && !g.route.length && !g.waitingPath) {
      if (!g.atSpeaker) {
        g.atSpeaker = true
        if (!speakerOn) toggleSpeaker(world(4.06, 0.578 * a9Scale - 0.0015, -1.12))
        g.waitingPath = !route(g)
      } else if (
        Math.abs(Math.atan2(Math.sin(g.yaw + Math.PI / 2), Math.cos(g.yaw + Math.PI / 2))) < 0.22 &&
        speakerOn
      ) {
        // Never expand the spin clearance around an occupied player.
        const blocked = (q) => q && Math.hypot(q.x - g.p.x, q.z - g.p.z) < 1.2
        if ((h < 1.45 && blocked(player)) || (cat?.y < 1 && blocked(cat)) || blocked(robot)) return
        state = 'DANCING'
        motion(g, 1)
        exchange(guests.slice(0, 2), 20, dancing)
      }
    } else if (state === 'DANCING') {
      // Follow the actual descent, including waits for a blocked landing.
      const boy = guests[2]
      if (boy.watch === 'approach' && !g.landingSpoken) {
        if (boy.p.y > 0 && boy.p.y < 3 && boy.p.x < -3.48 && boy.p.x > -4.49)
          g.descending = true
        if (g.descending && boy.p.y === 0 && boy.p.z >= -1.98) {
          g.landingSpoken = true
          exchange([boy, guests[1]], 23, dancing)
        }
      }
      elapsed += dt
      const duration = g.action === 1 ? 8 : 15
      if (elapsed + 1e-8 >= duration) {
        elapsed = Math.max(0, elapsed - duration)
        motion(g, 3 - g.action)
        if (!g.banterPlayed) {
          g.banterPlayed = true
          exchange([g], 19, dancing)
        }
      }
    }
    if (g.action) g.actions[g.action].time = elapsed % g.actions[g.action].getClip().duration
  }
  return {
    progress,
    spawn,
    tick,
    dancing,
    get interventionIn() { return 25-insideTime },
    get stoppedByMan() { return stoppedByMan },
    get locked() {
      return state==='LEAVING' || (!!santa?.active && speakerStops!==stops)
    },
    get replying() { return replying },
    get exited() { return exited },
    get state() {
      return state
    },
    dispose() {
      disposed = true
      finish()
    },
  }
}
