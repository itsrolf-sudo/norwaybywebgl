import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { gl, camera, scene, U } from './main.js'
import { world, local, cabinFrame, clamp, sm } from './geo.js'
import { ground } from './land.js'
import { walkSound, preloadVoices, exchange, voicePose } from './sound.js'
import { navigation, cabinSkin } from './companion.js'

const { sin, cos, hypot, atan2, min, max, abs, PI } = Math
let dialogueStage = 0,
  retries = 0,
  loading,
  guests,
  nav,
  requested = false,
  clock = 0
const frustum = new T.Frustum(),
  clip = new T.Matrix4()
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z)
const point = (x, z, y = 0) => new T.Vector3(x, y, z)
function contact() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 64
  const c = canvas.getContext('2d'),
    gradient = c.createRadialGradient(32, 32, 0, 32, 32, 32)
  gradient.addColorStop(0, '#180e09ac')
  gradient.addColorStop(0.45, '#180e0950')
  gradient.addColorStop(1, '#180e0900')
  c.fillStyle = gradient
  c.fillRect(0, 0, 64, 64)
  return new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas), transparent: true, depthWrite: false })
}

// These rigs have no jaw joint. Shape the lower lip, chin and cheeks in
// unscaled bind coordinates, before skinning carries the face with the head.
function speechMaterial(mesh, i) {
  const voice = new T.Vector2()
  const material = mesh.material
  const shade = material.onBeforeCompile
  const origin = new T.Vector3(0, i === 0 ? 1.701 : 1.681, i === 0 ? 0.14 : 0.136).sub(mesh.position)
  material.onBeforeCompile = (shader) => {
    shade(shader)
    shader.uniforms.speech = { value: voice }
    shader.uniforms.lips = { value: origin }
    shader.uniforms.unitScale = { value: mesh.scale.x }
    shader.vertexShader =
      'uniform vec2 speech; uniform vec3 lips; uniform float unitScale;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 q=position*unitScale-lips;
        if(speech.y>0. && abs(q.x)<.062 && abs(q.y)<.075 && q.z>-.07){
          float front=smoothstep(-.07,-.012,q.z)*(1.-smoothstep(.034,.062,abs(q.x)));
          float jaw=(1.-smoothstep(-.006,.004,q.y))*smoothstep(-.075,-.038,q.y);
          float cheek=smoothstep(.009,.032,abs(q.x))*(1.-smoothstep(.005,.029,abs(q.y)));
          transformed.y+=front*(.0023*cheek*speech.y-.007*jaw*speech.x)/unitScale;
          transformed.z-=front*.002*jaw*speech.x/unitScale;
        }`,
      )
  }
  return voice
}

async function prepare() {
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) => resources[url] || url)
  const basis = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(gl)
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(basis)
  const shade = contact(),
    plane = new T.PlaneGeometry(0.75, 0.54).rotateX(-PI / 2)
  const rig = new T.Group()
  rig.applyMatrix4(cabinFrame)
  const people = []
  try {
    for (const i of [0, 1, 2]) {
      const [{ scene: model, animations }, data] = await Promise.all([
        loader.loadAsync('family' + i + '.glb'),
        fetch(resources['family' + i + '.lod']).then((r) => r.arrayBuffer()),
      ])
      const mixer = new T.AnimationMixer(model)
      const walkClip = T.AnimationClip.findByName(animations, 'human_000089')
      const hips = walkClip.tracks.find((t) => t.name === 'Hips.position')
      // Keep vertical bob and lateral weight shifts. Route distance drives phase.
      const stride = hips.values.at(-1) - hips.values[2]
      for (let k = 2; k < hips.values.length; k += 3)
        hips.values[k] -= (stride * hips.times[(k - 2) / 3]) / walkClip.duration
      const walk = mixer.clipAction(walkClip).play()
      const sit = mixer.clipAction(T.AnimationClip.findByName(animations, 'human_000056')).play()
      sit.weight = 0
      const mesh = model.getObjectByProperty('isSkinnedMesh', true)
      mesh.frustumCulled = false
      // Keep the original normal strength and packed PBR response on the restored guests.
      if (i === 0) {
        mesh.material.normalScale.multiplyScalar(0.56)
        mesh.material.metalness = 0
      }
      cabinSkin(mesh.material)
      const high = mesh.geometry,
        low = new T.BufferGeometry()
      for (const [name, attr] of Object.entries(high.attributes)) low.setAttribute(name, attr)
      low.setIndex(new T.BufferAttribute(new high.index.array.constructor(data), 1))
      for (const t of [mesh.material.map, mesh.material.normalMap, mesh.material.roughnessMap])
        if (t) gl.initTexture(t)
      const body = new T.Group(),
        shadow = new T.Mesh(plane, shade)
      const scale = [0.965, 0.9, 0.72][i]
      model.scale.multiplyScalar(scale)
      body.add(model, shadow)
      body.visible = false
      rig.add(body)
      const legs = ['Left', 'Right'].map((side) =>
        ['UpLeg', 'Leg', 'Foot'].map((name) => model.getObjectByName(side + name)),
      )
      const head = model.getObjectByName('Head'),
        chest = model.getObjectByName('Spine2')
      // The animation mixer skips unchanged tracks. Restore the clip pose
      // before adding a fresh layer of gaze, breathing and stair correction.
      const arm = model.getObjectByName(i === 0 ? 'RightForeArm' : 'LeftForeArm')
      const pose = [head, chest, arm, ...legs.flat()].map((bone) => ({
        bone,
        rotation: bone.quaternion.clone(),
      }))
      const p = local(0, 0, 0)
      const seat = [point(-7.84, -4.187, 0.48), point(-6.06, -4.187, 0.48), point(-0.98, -9.11, 3.6)][i]
      const target = [point(-7.55, -3.36), point(-6.34, -3.36), point(-0.96, -8.64, 3.13)][i]
      people.push({
        i,
        legs,
        arm,
        voice: i < 2 ? speechMaterial(mesh, i) : null,
        boots: legs.map(([, , foot]) =>
          body
            .getWorldQuaternion(new T.Quaternion())
            .invert()
            .multiply(foot.getWorldQuaternion(new T.Quaternion())),
        ),
        seat,
        target,
        p,
        body,
        model,
        mesh,
        low,
        high,
        shadow,
        scale,
        mixer,
        walk,
        sit,
        head,
        chest,
        pose,
        yaw: PI,
        speed: 0,
        travel: 0,
        cycle: stride * scale,
        elapsed: 0,
        settle: 0,
        wait: 0,
        active: false,
        bounds: new T.Sphere(new T.Vector3(), 1.25),
        route: [
          point(3.24, 13),
          point(3.67, 8),
          point(3.7, 6),
          point(3.7, 3.43),
          point(1.65, 1.76),
          point(0, 0.95),
          point(0, -0.48),
        ],
      })
    }
  } finally {
    basis.dispose()
  }
  nav = navigation()
  scene.add(rig)
  guests = people
  if (DEBUG) Object.assign(window, { family: guests, advanceFamily })
}

export function familyProgress(final) {
  preloadVoices()
  requested ||= final
  if (!loading)
    loading = prepare().catch((e) => {
      loading = null
      console.error('Family preload', e)
      if (requested && retries++ < 2) setTimeout(() => familyProgress(true), 1800)
    })
}
export function familyBlocks(p, h) {
  return guests?.some((g) => g.active && abs(g.p.y - h) < 1.4 && distance(g.p, p) < 0.46)
}
function routeInside(g, avoid) {
  const path = nav.path(g.p, g.target, avoid)
  if (!path.length) return
  g.route = path
  g.inside = true
}
function floor(p) {
  if (p.z > 6) {
    const w = world(p.x, 0, p.z)
    return ground(w.x, w.z)
  }
  if (p.z > 3.95) return -(p.z - 3.95) * 0.43
  if (p.z < -6.46 && p.x > -4.5) return 3.125
  if (p.x < -3.48 && p.x > -4.49 && p.z < -1.98) return clamp((-p.z - 1.98) / 4.5) * 3.125
  return p.z < -3.1 && p.x < -5.4 ? 0.021 : 0
}
// Analytic two-link leg correction. Plant alternating boots on actual tread
// centers and clear each riser during the swing portion of the walk clip.
function climb(g, inside) {
  const run = inside ? 0.265 : 0.379,
    rise = inside ? 3.125 / 17 : 0.156
  const progress = ((inside ? -1.98 : 5.837) - g.p.z) / run
  const steps = inside ? 17 : 5
  const weight = clamp(min(progress, steps - progress) * 1.7)
  if (!weight) return
  g.model.position.y -= 0.06 * weight
  const root = g.body
  root.updateWorldMatrix(true, true)
  const origin = root.getWorldPosition(new T.Vector3())
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new T.Quaternion()))
  for (const [side, [hip, knee, foot]] of g.legs.entries()) {
    const a = hip.getWorldPosition(new T.Vector3()),
      b = knee.getWorldPosition(new T.Vector3()),
      c = foot.getWorldPosition(new T.Vector3())
    const thigh = a.distanceTo(b),
      shin = b.distanceTo(c)
    const phase = (progress + side + 2) % 2
    const lift = clamp(phase - 1)
    const planted = progress - phase + 0.5 + 2 * lift * lift * (3 - 2 * lift)
    const target = c
      .clone()
      .addScaledVector(forward, (planted - progress) * run - 0.04 - c.clone().sub(origin).dot(forward))
    target.y = (inside ? 0 : -5 * rise) + (planted + 0.5) * rise + 0.12 * g.scale + 0.12 * sin(PI * lift)
    target.lerp(c, 1 - weight)
    plant([hip, knee, foot], target, forward, a, b, c, thigh, shin)
  }
}
function plant([hip, knee, foot], target, forward, a, b, c, thigh, shin, orientation) {
  function aim(joint, from, to) {
    const frame = joint.parent.getWorldQuaternion(new T.Quaternion()).invert()
    joint.quaternion.premultiply(
      new T.Quaternion().setFromUnitVectors(
        from.applyQuaternion(frame).normalize(),
        to.applyQuaternion(frame).normalize(),
      ),
    )
    joint.updateMatrixWorld(true)
  }
  const axis = target.clone().sub(a)
  const length = clamp(axis.length(), 0.1, thigh + shin - 0.001)
  axis.normalize()
  const along = (thigh * thigh - shin * shin + length * length) / (2 * length)
  const bend = forward.clone().addScaledVector(axis, -forward.dot(axis)).normalize()
  const next = axis
    .multiplyScalar(along)
    .addScaledVector(bend, Math.sqrt(max(0, thigh * thigh - along * along)))
  orientation ??= foot.getWorldQuaternion(new T.Quaternion())
  aim(hip, b.sub(a), next)
  knee.getWorldPosition(b)
  aim(knee, foot.getWorldPosition(c).sub(b), target.sub(b))
  foot.quaternion.copy(knee.getWorldQuaternion(orientation.clone()).invert().multiply(orientation))
}
// Two short side steps into the gap, then hold both boots in cabin space
// while the hips move back. Offsets are measured from the cushion center.
function chairSteps(g, phase) {
  const root = g.body
  root.updateWorldMatrix(true, true)
  const facing = root.getWorldQuaternion(new T.Quaternion())
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(facing)
  for (const [side, leg] of g.legs.entries()) {
    const [hip, knee, foot] = leg
    const a = hip.getWorldPosition(new T.Vector3()),
      b = knee.getWorldPosition(new T.Vector3()),
      c = foot.getWorldPosition(new T.Vector3())
    const lead = side === g.i
    const start = lead ? 0.025 : 0.135
    const first = sm(start, start + 0.125, phase),
      second = sm(start + 0.22, start + 0.345, phase)
    const stride = 0.5 * (first + second)
    const lift = sin(PI * first) + sin(PI * second)
    const lateral = (g.i ? 1 : -1) * (side ? 1 : -1)
    const z = g.anchor.z + (g.seat.z - g.anchor.z) * stride + lateral * 0.112
    const reach = (g.i ? 0.28 : 0.31) + (lead ? 0.025 : -0.025)
    const target = world(g.seat.x + (g.i ? -1 : 1) * reach, g.p.y + 0.112 * g.scale + 0.067 * lift, z)
    const blend = sm(0, 0.12, phase)
    target.lerp(c, 1 - blend)
    const orientation = foot
      .getWorldQuaternion(new T.Quaternion())
      .slerp(facing.clone().multiply(g.boots[side]), blend)
    plant(leg, target, forward, a, b, c, a.distanceTo(b), b.distanceTo(c), orientation)
  }
}
function update(g, dt, player, h, slide, cat, robot) {
  const { p, i, body, seat } = g
  const nearPlayer = (q) => abs(q.y - h) < 1.45 && distance(q, player) < 0.49
  if (!g.active) {
    p.y = floor(p)
    if (clock < 1.65 * i || nearPlayer(p) || familyBlocks(p, p.y)) return
    g.active = true
  }
  let next = g.route[0]
  if (next && distance(next, p) < 0.044) {
    g.route.shift()
    if (!g.route.length && !g.inside) routeInside(g)
    next = g.route[0]
  }
  const stair = p.x < -3.48 && p.x > -4.49 && p.z < -1.93 && p.z > -6.5
  const porch = p.z > 3.95 && p.z < 5.94
  const look = g.inside && g.route.length > 2 ? g.route[2] : next
  const heading = look ? atan2(look.x - p.x, look.z - p.z) : [PI / 2, -PI / 2, 0.43][i]
  const delta = atan2(sin(heading - g.yaw), cos(heading - g.yaw))
  g.yaw += clamp(delta, -dt * 4, dt * 4)
  if (next) {
    const speed = stair ? 0.72 : p.z > 3.95 && p.z < 6 ? 0.9 : i === 2 ? 1.14 : 1.32
    const blocked =
      nearPlayer(next) ||
      guests.some(
        (b) =>
          b !== g &&
          b.active &&
          abs(p.y - b.p.y) < 1.4 &&
          distance(p, b.p) < 0.77 &&
          distance(next, b.p) < distance(p, b.p),
      ) ||
      (abs(p.z) < 0.53 && slide < 0.85)
    g.speed += clamp((blocked ? 0 : speed) - g.speed, -dt * 5, dt * 2)
    const step = blocked ? 0 : min(distance(next, p), dt * g.speed)
    const q = point(
      p.x + ((next.x - p.x) * step) / distance(next, p),
      p.z + ((next.z - p.z) * step) / distance(next, p),
    )
    q.y = floor(q)
    const stops = (b, r) =>
      b && abs((b.y || 0) - p.y) < 0.68 && distance(q, b) < r && distance(q, b) < distance(p, b)
    if (blocked || stops(playerWithHeight(player, h), 0.48) || stops(cat, 0.38) || stops(robot, 0.4)) {
      g.wait += dt
      if (g.wait > 0.85 && g.inside && !stair) {
        routeInside(
          g,
          (n) =>
            nearPlayer(n) ||
            [cat, robot].some((b) => b && abs(n.y - (b.y || 0)) < 0.7 && distance(n, b) < 0.43),
        )
        g.wait = 0
      }
    } else {
      g.wait = 0
      p.copy(q)
      const phase = g.travel
      g.travel += step / (stair ? 0.53 : porch ? 0.758 : g.cycle)
      if (
        Math.floor(phase * 2) !== Math.floor(g.travel * 2) &&
        g.bounds.center.distanceTo(camera.position) < 9
      )
        walkSound(p.z <= 6, world(p.x, p.y, p.z))
    }
  } else if (g.settle < 1) {
    if (!g.anchor) g.anchor = p.clone()
    if (abs(delta) < 0.15 && !nearPlayer(seat))
      g.settle = min(1, g.settle + dt * (i === 2 ? 0.74 : i === 0 ? 0.39 : 0.315))
    const t = g.settle * g.settle * (3 - 2 * g.settle)
    p.lerpVectors(g.anchor, seat, i === 2 ? t : sm(0.035, 0.455, g.settle))
    p.y = g.anchor.y
  }
  const phase = g.settle
  const dining = i < 2 && phase > 0
  const t = dining ? sm(0.49, 0.87, phase) : phase * phase * (3 - 2 * phase)
  const brace = dining ? sm(0.34, 0.62, phase) * (1 - sm(0.72, 1, phase)) : 0
  body.position.copy(p)
  body.rotation.y = g.yaw
  const center = g.bounds.center.copy(p).applyMatrix4(cabinFrame)
  center.y += 0.8
  body.visible = frustum.intersectsSphere(g.bounds)
  g.elapsed += dt
  const d = center.distanceTo(camera.position)
  if (g.voice) {
    const level = voicePose(g)
    g.voice.x = level
    g.voice.y = max(level, g.voice.y * Math.exp(-dt * 5))
    if (g.voice.y < 0.001) g.voice.y = 0
  }
  if (!body.visible || g.elapsed < (d > 11 ? 0.066 : d > 6 || g.settle === 1 ? 0.032 : 0)) return
  g.elapsed = 0
  g.mesh.geometry = d > 9 ? g.low : g.high
  const cycle = g.travel % 1
  g.walk.time = (dining ? cycle + (0.5 - cycle) * sm(0, 0.22, phase) : cycle) * g.walk.getClip().duration
  g.walk.weight = 1 - t
  g.sit.weight = t
  g.sit.time = (clock + i * 0.21) % g.sit.getClip().duration
  for (const { bone, rotation } of g.pose) bone.quaternion.copy(rotation)
  g.mixer.update(0)
  for (const { bone, rotation } of g.pose) rotation.copy(bone.quaternion)
  g.model.position.z = 0.22 * t * g.scale
  g.model.position.y = t * (seat.y - p.y - 0.51 * g.scale)
  if (dining) {
    const align = sm(0.035, 0.455, phase)
    const cushion = sm(0.8, 0.87, phase) * (1 - sm(0.87, 0.98, phase))
    g.model.position.z += (g.i ? 0.235 : 0.26) * align * (1 - t)
    g.model.position.y -= 0.027 * brace + 0.012 * cushion + 0.016 * sin(phase * PI * 9) ** 2 * (1 - align)
    g.chest.rotateX(0.32 * brace)
    g.head.rotateX(-0.15 * brace + 0.075 * sm(0.15, 0.39, phase) * (1 - t))
    chairSteps(g, phase)
  }
  if (stair || porch) climb(g, stair)
  g.shadow.visible = !stair && !porch
  g.shadow.position.y = 0.009 + t * (seat.y - p.y)
  g.shadow.scale.setScalar(1 - 0.38 * t)
  const u = clock + i * 2
  g.head.rotateY(0.13 * sin(u * 0.71) * t)
  g.chest.rotateX(0.018 * sin(u * 2) * t)
  if (g.voice?.y) {
    const emphasis = g.voice.y
    g.head.rotateX(0.052 * emphasis * sin(u * 5.2))
    g.head.rotateY((i === 0 ? -1 : 1) * 0.075 * emphasis * (1 - t))
    g.chest.rotateX(0.037 * emphasis)
    g.arm.rotateX(-0.11 * emphasis * t)
  }
  const lamps = U.roomLights.value
  const light = p.y > 2 || p.z > 0 ? 1 : p.x < -4.6 ? lamps.y : lamps.x
  g.mesh.material.color.setScalar(0.63 + 0.54 * light)
}
function playerWithHeight(p, y) {
  return { x: p.x, y, z: p.z }
}
export function advanceFamily(dt, player, h, slide, cat, robot) {
  if (!requested || !guests) return false
  clock += dt
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  for (const g of guests) update(g, min(0.04, dt), player, h, slide, cat, robot)
  if (dialogueStage === 0 && guests[0].active && guests[0].p.z <= 0) {
    dialogueStage = 1
    exchange(guests, 0)
  }
  if (dialogueStage === 1 && guests[0].settle === 1 && guests[1].settle === 1) {
    dialogueStage = 2
    exchange(guests, 2)
  }
  return guests.some((g) => g.active && abs(g.p.z) < 1.9 && abs(g.p.x) < 1.5)
}
