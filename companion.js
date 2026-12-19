import {revision,floorItems} from './floor-data.js'
import {catCall,finishFeeding} from './sound.js'
import {setYarnNav,yarnTarget,batYarn} from './yarn.js'
import { yieldRoute } from './cat-priority.js'
import { bowl, installFood, consume } from './feeding.js'
import { catSize } from './finishes.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { obstacles, local, world, cabinFrame } from './geo.js'
import { keyVisibility } from './shaders.js'
import { camera, scene, U } from './main.js'

const { abs, max, min, hypot, atan2, sin, cos } = Math
const clamp = (x, l, h) => max(l, min(x, h))
const stair = (x, z) => x >= -4.48 && x <= -3.49 && z < -1.98 && z > -6.49
const stairY = (z) => clamp((-z - 1.98) / 4.5, 0, 1) * 3.125
const distance = (a, b) => hypot(a.x - b.x, a.z - b.z, a.y - b.y)
const inside = (x, z) =>
  z < 0 &&
  (z < -10.15
    ? (x > -3.2 && x < 4.94 && z > -16.45) || (x >= 4.94 && x < 9.2 && z < -10.36 && z > -15.04)
    : x < 4.93 && x > -9.08 && (x > -4.92 || z < -1))

// Two connected floor grids. Stair treads form a single sloping corridor
// with entrances only at the landings, never through the side rails.
export function navigation(height = .38) {
  const cells = [],
    grid = new Map(),
    step = 0.16
  const key = (i, j, l) => i + 128 * j + 20000 * l
  for (let l = 0; l < 2; l++)
    for (let j = -102; j < 0; j++)
      for (let i = -56; i < 58; i++) {
        const x = i * step,
          z = j * step,
          ramp = stair(x, z)
        if (!inside(x, z) || z > -0.36 || x < -8.75 || (x < -4.55 && z > -1.35)) continue
        if (l && (z > -6.8 || z < -9.64 || x < -4.32 || x > 4.5)) continue
        if (!l && z < -1.76 && z > -6.72 && x > -4.78 && x < -3.29 && (x < -4.22 || x > -3.8)) continue
        if (l && hypot(x - 2.973, z + 8.519) < 0.52) continue
        const y = l ? 3.13 : ramp ? stairY(z) : 0
        const margin = l ? 0.175 : 0.26
        if (
          obstacles.some(
            (o) =>
              !o.portable && y < o.hi - 0.04 &&
              y + height > o.low &&
              abs(o.x - x) < o.w + margin &&
              abs(o.z - z) < o.d + margin,
          )
        )
          continue
        const c = { x, y, z, i, j, l, links: [], id: cells.length }
        cells.push(c)
        grid.set(key(i, j, l), c)
      }
  for (const c of cells) {
    for (let dx = -1; dx <= 1; dx++)
      for (let dz = -1; dz <= 1; dz++) {
        if (!dx && !dz) continue
        const at = (a, b) => grid.get(key(c.i + a, c.j + b, c.l))
        const n = at(dx, dz)
        if (n && abs(n.y - c.y) < 0.18 && (!dx || !dz || (at(dx, 0) && at(0, dz)))) c.links.push(n)
      }
    if (!c.l && c.j === -40 && c.x >= -4.2 && c.x <= -3.8) {
      const top = grid.get(key(c.i, -43, 1))
      if (top) {
        c.links.push(top)
        top.links.push(c)
      }
    }
  }
  // Refresh only affected grid cells when a portable obstacle moves.
  let version=-1
  const busy=[]
  function refresh(){
    if(version===revision)return
    version=revision
    for(const c of busy)c.busy=false
    busy.length=0
    for(const {block:b} of floorItems){
      if(!b||!(b.hi>0))continue
      const l=b.low>2?1:0, margin=l?.175:.26
      for(let i=Math.floor((b.x-b.w-margin)/step)+1;i<(b.x+b.w+margin)/step;i++)
        for(let j=Math.floor((b.z-b.d-margin)/step)+1;j<(b.z+b.d+margin)/step;j++){
          const c=grid.get(key(i,j,l))
          if(c&&!c.busy){c.busy=true;busy.push(c)}
        }
    }
  }
  function nearest(p) {
    refresh()
    let best,
      score = Infinity
    for (const c of cells) {
      const d = (p.x - c.x) ** 2 + (p.z - c.z) ** 2 + (p.y - c.y) ** 2
      if (!c.busy && d < score) {
        score = d
        best = c
      }
    }
    return best
  }
  const parent = new Int32Array(cells.length),
    queue = new Int32Array(cells.length)
  function path(p, target, avoid) {
    const start = nearest(p)
    const refuge = typeof target === 'function'
    let goal = refuge ? null : nearest(target)
    parent.fill(-1)
    parent[start.id] = start.id
    queue[0] = start.id
    let end = 1
    for (let k = 0; k < end; k++) {
      const c = cells[queue[k]]
      if (refuge && target(c)) { goal = c; break }
      if (c === goal) break
      for (const n of c.links)
        if (parent[n.id] < 0 && !n.busy && !avoid?.(n)) {
          parent[n.id] = c.id
          queue[end++] = n.id
        }
    }
    if (!goal) return null
    const route = []
    if (parent[goal.id] < 0) return route
    for (let n = goal.id; n !== start.id; n = parent[n]) route.push(cells[n])
    return route.reverse()
  }
  // Reuse the cat grid for ball confinement. Only allow floor cells
  // connected to the living room, excluding the stair flight itself.
  function playable(x,z,y){
    refresh()
    const cell=grid.get(key(Math.round(x/step),Math.round(z/step),y?1:0))
    return !!cell?.reachable && !cell.busy && cell.y===y && !stair(x,z)
  }
  if(height===.38){
    let end=1
    const home=nearest({x:-.63,y:0,z:-2.37})
    home.reachable=true
    queue[0]=home.id
    for(let i=0;i<end;i++)for(const n of cells[queue[i]].links){
      if(!n.reachable){n.reachable=true;queue[end++]=n.id}
    }
  }
  return { path, nearest, playable }
}

export async function companion(bytes) {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const { scene: model, animations } = await loader.parseAsync(bytes.buffer, '')
  const rig = new T.Group(),
    body = new T.Group()
  rig.applyMatrix4(cabinFrame)
  scene.add(rig)
  rig.add(body)
  body.add(model)
  const size = catSize,
    scale = 0.315 * size
  model.scale.multiplyScalar(scale)
  const mixer = new T.AnimationMixer(model)
  const [idle, walk] = animations
    .sort((a, b) => b.duration - a.duration)
    .map((c) => mixer.clipAction(c).play())
  walk.weight = 0
  const head = model.getObjectByName('Head')
  const jaw=model.getObjectByName('Jaw')
  let vocal=0
  installFood(scene)
  const nav = navigation()
  setYarnNav(nav)
  const station = new T.Vector3(bowl.x + 0.317, 0, bowl.z)
  let feeding = false,
    settled = 0,
    started = null
  const p = new T.Vector3(-0.63, 0, -2.37)
  const spots = [
    [-0.63, -2.37],
    [1.44, -4.84],
    [-2.93, -1.33],
    [-5.54, -7.84],
    [3.58, -5.09],
    [1.7, -11.3],
    [3.85, -8.1, 3.13],
  ]
  let route = [],
    speed = 0,
    yaw = 0.35,
    clock = 0,
    nextPlan = 0,
    rest = 3,
    lastMotion = -10,
    following = false,
    blend = 0
  const previous = new T.Vector3()
  // PBR material retains the supplied normal and metallic-roughness maps.
  const fill = new T.HemisphereLight(0xffe6c9, 0x967153, 1.45)
  const key = new T.DirectionalLight(0xffddb1, 1.85)
  key.position.copy(U.solar.value)
  const fire = new T.PointLight(0xff923f, 0, 4)
  fire.position.copy(world(0.05, 0.72, -5.39))
  scene.add(fill, key, fire)
  for (const lamp of [fill, key, fire]) lamp.layers.enable(1)
  rig.traverse((obj) => obj.layers.enable(1))
  model.traverse((m) => {
    if (!m.isSkinnedMesh) return
    m.frustumCulled = false
    m.material.side = T.FrontSide
    cabinSkin(m.material)
  })
  const toes = ['LeftFront', 'RightFront', 'LeftHind', 'RightHind'].map((name) =>
    model.getObjectByName(name + 'ToeBase'),
  )
  const joints = [...toes, model.getObjectByName('Hips'), model.getObjectByName('Spine3')]
  // Cull the whole animated rig without recomputing skinned vertex bounds.
  const bounds = new T.Sphere(new T.Vector3(), 0.61 * size)
  const frustum = new T.Frustum(),
    clip = new T.Matrix4()
  let retryGuest = 0, nextScan = 0, resumeAt = 0, yielding = false, destination
  let playing=false,planAt=0,attack=-1,wait=0,paw=0,hit=false
  const tail=model.getObjectByName('Tail2')
  const target=new T.Vector3(), tip=new T.Vector3(), base=new T.Vector3(), aim=new T.Vector3()
  const rotation=new T.Quaternion(), inverse=new T.Quaternion(), desired=new T.Quaternion()
  // Swing the lower leg toward the sphere in joint-local space. The
  // mixer supplies a fresh base pose each frame, including on the stairs.
  function reach(toe,weight){
    for(let j=toe.parent,k=0;k<3;k++,j=j.parent){
      j.getWorldPosition(base)
      j.getWorldQuaternion(inverse).invert()
      toe.getWorldPosition(tip).sub(base).normalize().applyQuaternion(inverse)
      aim.copy(target).sub(base).normalize().applyQuaternion(inverse)
      rotation.setFromUnitVectors(tip,aim)
      j.quaternion.rotateTowards(desired.copy(j.quaternion).multiply(rotation),.44*weight)
    }
  }
  let navVersion=-1,visit=null
  function update(dt, now = performance.now(), guestInWay, guests) {
    clock += dt
    if(navVersion!==revision){
      navVersion=revision
      const dest=route.at(-1)
      if(dest){
        route=nav.path(p,dest)
        if(dest===station)route.push(station)
      }
      if(visit?.block.hi<0){visit=null;route=[]}
    }
    const eye = local(camera.position.x, camera.position.y, camera.position.z)
    const player = new T.Vector3(eye.x, eye.y - 1.66, eye.z)
    const indoors = inside(player.x, player.z)
    if (indoors && player.distanceTo(previous) > 0.045) {
      lastMotion = clock
      previous.copy(player)
    }
    if (clock >= nextScan && (guests || yielding)) {
      nextScan = clock + .12
      const escape = guests && yieldRoute(nav,guests,p,route,player,yielding)
      if (escape) {
        if (!yielding) destination = route.at(-1)
        yielding = true
        resumeAt = clock + .85
        route = escape
      } else if (yielding && clock >= resumeAt) {
        yielding = false
        route = destination ? nav.path(p,destination) : []
        if (feeding && route.at(-1) !== station) route.push(station)
        nextPlan = 0
      }
    }
    const gap = distance(p, player)
    const ball=yarnTarget()
    const play=!!ball && !yielding && !feeding && !bowl.full
    if(playing!==play){
      if(!yielding)route=[]
      else destination=null
      playing=play;attack=-1;planAt=wait=0;following=false;nextPlan=0
    }
    let crouch=0,leap=0,swipe=0
    if(play){
      const d=distance(p,ball)
      const angle=atan2(ball.x-p.x,ball.z-p.z)-yaw
      const turn=atan2(sin(angle),cos(angle))
      if(d<.386 && abs(p.y-ball.y)<.22 && !stair(p.x,p.z)){
        route=[]
        yaw+=clamp(turn,-dt*4,dt*4)
        if(attack<0 && clock>=wait && abs(turn)<.26 && speed<.12){
          attack=clock;hit=false;paw=Math.random()<.5?0:1
        }
      }else if(attack<0 && clock>=planAt){
        planAt=clock+.37
        route=nav.path(p,ball,c=>distance(c,player)<.45 || guestInWay?.(p,c.x,c.z))||[]
      }
      if(attack>=0){
        const u=clock-attack
        crouch=sin(Math.PI*min(1,u/.42))
        leap=sin(Math.PI*clamp((u-.31)/.42,0,1))
        swipe=sin(Math.PI*clamp((u-.38)/.43,0,1))
        if(u>.82){attack=-1;wait=clock+.35+Math.random()*1.2;planAt=clock+.16}
      }
    }else if (!yielding) {
      if (!feeding && bowl.full && now >= bowl.readyAt) {
        route = nav.path(p, station)
        route.push(station)
        following = false
        feeding = true
      }
      const chasing =
        !feeding &&
        indoors &&
        (clock - lastMotion < 8 || (following && route.length > 0 && distance(p, player) > 1.14))
      if (chasing !== following) {
        following = chasing
        route = []
        nextPlan = 0
        rest = clock + 1
      }
      if (!feeding && following && clock >= nextPlan) {
        route = gap > 1.06 ? nav.path(p, player) : []
        while (route.length && distance(route.at(-1), player) < 0.82) route.pop()
        nextPlan = clock + 0.38
      } else if (!feeding && settled === 0 && !following && !route.length && clock > rest) {
        const [x, z, y = 0] = spots[Math.floor(Math.random() * spots.length)]
        const furniture=floorItems.filter(o=>!o.geometry&&o.block?.hi>0)
        visit=Math.random()<.34?furniture[Math.floor(Math.random()*furniture.length)]:null
        route = nav.path(p, visit||{ x, z, y })
        rest = clock + 2
      }
    } else if (started !== null) started += dt*1000
    while (route.length && distance(route[0], p) < (route[0] === station ? 0.002 : following && route.length === 1 ? .04 : .115)) {
      route.shift()
      if (!route.length) rest = clock + 3 + Math.random() * 6
    }
    let pace = 0, pivot = 0
    if (route.length) {
      const n = route[0],
        ahead = route.length > 1 ? route[1] : n
      const angle = atan2((n.x + ahead.x) * 0.5 - p.x, (n.z + ahead.z) * 0.5 - p.z)
      const turn = atan2(sin(angle - yaw), cos(angle - yaw))
      if (yielding) pivot = min(1,abs(turn))
      const turnLimit = (yielding ? 5.8 : 4) * dt
      yaw += clamp(turn, -turnLimit, turnLimit)
      const cruise = yielding ? 1.65 : play ? 1.35 : feeding ? 1.04 : following ? clamp((gap - 0.72) * 1.1, 0.38, 1.27) : 0.52
      const stairPace = yielding ? 1.18 : feeding ? 0.68 : 0.48
      pace = min(stair(p.x, p.z) ? stairPace : cruise, route.length * 0.24) * max(0, cos(turn))
      if (!yielding && !feeding && !play && indoors && gap < 0.61 * size) {
        pace = 0
        route = []
      }
    }
    if(play||yielding||feeding||following)visit=null
    const curious=visit&&!route.length&&distance(p,visit)<.82
    if(curious){
      const delta=atan2(visit.x-p.x,visit.z-p.z)-yaw
      yaw+=clamp(atan2(sin(delta),cos(delta)),-3*dt,3*dt)
    }
    if (!yielding && feeding && !route.length) {
      const delta = -Math.PI / 2 - yaw
      const turn = atan2(sin(delta), cos(delta))
      yaw += clamp(turn, -3 * dt, 3 * dt)
      if (abs(turn) < 0.05 && speed < 0.03) {
        settled = min(1, settled + dt * 1.5)
        if (settled === 1) {
          started ??= now
          const progress = clamp((now - started) / 10000, 0, 1)
          consume(progress, now)
          if (progress === 1) {
            finishFeeding()
            feeding = false
            started = null
            rest = clock + 1.5
          }
        }
      }
    } else if (yielding || !feeding) settled = max(0, settled - dt * 1.65)
    if (settled > 0) pace = 0
    speed += clamp(pace - speed, -3.8 * dt, (yielding ? 3.6 : 2.1) * dt)
    if (yielding && (!route.length || pivot >= .99)) speed = 0
    if (route.length) {
      const n = route[0],
        d = hypot(n.x - p.x, n.z - p.z),
        f = min(1, (speed * dt) / max(0.001, d))
      const x = p.x + (n.x - p.x) * f, z = p.z + (n.z - p.z) * f
      if (guestInWay?.(p,x,z) || (play && gap<.5 && hypot(player.x-x,player.z-z)<gap && abs(p.y-player.y)<.6)) {
        speed = 0
        // A second human may have entered the escape path since the
        // previous scan. Replan from here, keeping the original activity.
        if (yielding) route = []
        else if (clock >= retryGuest) {
          retryGuest = clock + .7
          const detour = nav.path(p,route.at(-1),cell => guestInWay(p,cell.x,cell.z))
          if (detour.length) route = detour
        }
      } else {
        p.x = x
        p.z = z
      }
      p.y = stair(p.x, p.z) ? stairY(p.z) : n.y > 2.9 ? 3.13 : 0
    }
    const ramp = stair(p.x, p.z)
    const moving = clamp(max(speed / 0.29,pivot*.68), 0, 1)
    blend += (moving - blend) * (1 - Math.exp(-dt * 13))
    idle.weight = 1 - blend
    walk.weight = blend
    walk.timeScale = (max(speed,pivot*.36) * Math.hypot(1, ramp ? 0.694 : 0)) / (scale * 1.07)
    mixer.update(dt)
    const volume=catCall(head,play || yielding || feeding || bowl.full || settled>0 || ramp)
    vocal+=(volume-vocal)*(1-Math.exp(-dt*(volume>vocal?26:13)))
    if(vocal>.001){
      jaw.rotateX(.15*vocal)
      head.rotateX(-.075*vocal)
    }
    const watch = play ? ball : player
    const delta = atan2(watch.x - p.x, watch.z - p.z) - yaw
    const gaze =
      play || indoors && gap < 2.8 ? clamp(atan2(sin(delta), cos(delta)), -0.58, 0.58) : 0.32 * sin(clock * 1.37)
    head.rotateY(gaze * (1 - settled) * (1 - blend) * 0.66)
    const rug =
      p.y < 0.1 && abs(p.x - 0.38) < 2.46 && abs(p.z + 3.69) < 1.86
        ? 0.03
        : p.x < 0.5 && abs(p.z + 12.96) < 1.98
          ? 0.023
          : 0
    const incline = ramp ? clamp(min(-1.98 - p.z, p.z + 6.49) * 4, 0, 1) : 0
    const pitch = incline * atan2(cos(yaw) * 3.125, 4.5)
    body.position.set(p.x, p.y + rug + size * 0.011 + incline * 0.085, p.z)
    body.rotation.set(pitch, yaw, 0, 'YXZ')
    model.position.z = size * (-0.072 - 0.088 * blend)
    if(curious){
      const weight=clamp(min(clock+3-rest,rest-clock),0,1)
      head.rotateX(weight*(.14+.05*sin(clock*4)))
      if(visit.label==='cat scratcher'){
        target.set(visit.x,visit.y+.21+.04*sin(clock*7),visit.z).applyMatrix4(cabinFrame)
        reach(toes[0],.58*weight)
      }
    }
    if(play){
      const dip=clamp(1.6-distance(p,ball),0,1)
      head.rotateX(.21*dip)
      tail?.rotateZ(.14*sin(6*clock))
      body.position.y+=.047*leap-.028*crouch
      body.rotateX(.11*crouch+.06*leap)
      model.position.z+=.092*leap
      if(swipe>0){
        target.copy(ball).applyMatrix4(cabinFrame)
        const toe=toes[paw]
        reach(toe,swipe)
        toe.getWorldPosition(tip)
        if(!hit && swipe>.48 && tip.distanceToSquared(target)<.0104){
          const a=yaw+(paw?1:-1)*(.18+Math.random()*.47)
          const push=.98+.46*swipe+Math.random()*.55
          batYarn(sin(a)*push,cos(a)*push)
          hit=true
        }
      }
    }
    // Sample the final blended pose after applying the body pitch and stride
    // offset. Share the same world matrices used to skin this frame.
    rig.updateMatrixWorld(true)
    for (let i = 0; i < joints.length; i++) {
      U.catJoints.value[i].setFromMatrixPosition(joints[i].matrixWorld)
    }
    fire.intensity = U.fire2.value * (2.6 + 0.24 * sin(clock * 13))
    const lamps = U.roomLights.value
    const t = clamp((p.x + 6.1) / 3, 0, 1)
    const circuit = p.y > 3 || p.z < -10 ? 1 : lamps.y + t * (lamps.x - lamps.y)
    const day = U.skyRatio.value.y
    fill.intensity = .29 + .36 * day + .8 * circuit
    key.position.copy(U.solar.value)
    key.intensity = .24 + .22 * day + .46 * circuit + 0.56 * day * max(0, 1 + min(p.z, 0) / 6)
    bounds.center.copy(body.position).applyMatrix4(cabinFrame).y += 0.18 * size
    camera.updateMatrixWorld()
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    rig.visible = frustum.setFromProjectionMatrix(clip).intersectsSphere(bounds)
  }
  update(0)
  function reset(){
    vocal=0
    playing=hit=false;attack=-1;wait=planAt=0
    yielding=false; nextScan=resumeAt=0; destination=null
    visit=null
    feeding=following=false
    settled=speed=clock=nextPlan=blend=retryGuest=0
    started=null
    route=[]
    yaw=.35; rest=3; lastMotion=-10
    p.set(-.63,0,-2.37)
    previous.set(0,0,0)
    idle.weight=1; walk.weight=0
    mixer.setTime(0)
  }
  return { update, p, nav, model, rig, reset }
}

export function cabinSkin(material, lighting = 'outgoingLight+=diffuseColor.rgb*sunTint*vec3(2.5,2.73,2.67)*sun*max(0.,dot(normal,mat3(viewMatrix)*solar));'){
  if (lighting === null) return visitorSkin(material)
  material.onBeforeCompile = (s) => {
    for (const name of ['torchLights','weather', 'solar', 'skyRatio', 'sunTint', 'smat', 'priorMatrix', 'shadowPair', 'shadowTex']) s.uniforms[name] = U[name]
    s.vertexShader =
    'varying vec3 catWorld;\n' +
    s.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\ncatWorld=(modelMatrix*vec4(transformed,1.)).xyz;',
    )
    s.fragmentShader =
    `uniform vec4 torchLights[3];varying vec3 catWorld;uniform vec3 solar,skyRatio,sunTint;${keyVisibility}uniform sampler2D weather;\n` +
    s.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
     float sun=lightAt(catWorld)*texture2D(weather,(catWorld.xz-catWorld.y*vec2(-.52,-1.)/.322)/5600.+.5).r;
     ${lighting}
     if(catWorld.z > -11.)for(int j=0;j<2;j++){
       vec3 delta=torchLights[j].xyz-catWorld;
       float d2=dot(delta,delta);
       if(d2<16.)outgoingLight+=diffuseColor.rgb*vec3(1.,.328,.068)*torchLights[j].w*
         (1.-smoothstep(4.,16.,d2))*max(0.,dot(normal,mat3(viewMatrix)*delta)*inversesqrt(d2+.001))/(.24+d2);
     }
     #include <opaque_fragment>`,
    )
  }
}

// Keep the original normal, roughness, skinning, AO and speech chunks.
// Replace scene lights driven by the cat with two incident directions:
// the shadowed sky key and the local irradiance gathered for this actor.
function visitorSkin(material) {
  const sample = material.userData.incident = {
    fill: new T.Vector3(), local: new T.Vector3(), axis: new T.Vector3(0,1,0)
  }
  material.onBeforeCompile = shader => {
    for (const name of ['weather','solar','sunTint','smat','priorMatrix','shadowPair','shadowTex'])
      shader.uniforms[name]=U[name]
    shader.uniforms.actorAmbient={value:sample.fill}
    shader.uniforms.actorRadiance={value:sample.local}
    shader.uniforms.actorDirection={value:sample.axis}
    shader.vertexShader='varying vec3 actorWorld;\n'+shader.vertexShader.replace(
      '#include <project_vertex>',
      '#include <project_vertex>\n'+(material.userData.worldSkin
        ? 'actorWorld=transformed;' : 'actorWorld=(modelMatrix*vec4(transformed,1.)).xyz;'))
    const begin=T.ShaderChunk.lights_fragment_begin.split('IncidentLight directLight;')[0]
    shader.fragmentShader=`varying vec3 actorWorld;
      uniform vec3 actorAmbient,actorRadiance,actorDirection,solar,sunTint;
      uniform sampler2D weather;
      ${keyVisibility}
    `+shader.fragmentShader.replace('#include <lights_fragment_begin>',begin+`
      vec3 radiance=vec3(0.), clearcoatRadiance=vec3(0.), iblIrradiance=vec3(0.);
      vec3 irradiance=actorAmbient*(.83+.22*dot(normal,viewMatrix[1].xyz));
      IncidentLight directLight;
      directLight.visible=true;
      directLight.direction=mat3(viewMatrix)*actorDirection;
      directLight.color=actorRadiance;
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
      directLight.direction=mat3(viewMatrix)*solar;
      float skyVis=lightAt(actorWorld)*texture2D(weather,(actorWorld.xz-actorWorld.y*vec2(-.52,-1.)/.322)/5600.+.5).r;
      directLight.color=sunTint*vec3(7.85,8.58,8.39)*skyVis;
      RE_Direct(directLight,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
    `)
  }
}
