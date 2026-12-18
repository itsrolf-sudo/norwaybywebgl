import {vessel,hide} from './contacts.js'
import {restoreGuestGlasses,propSite,bottleBases} from './glass-carry.js'
import {reserved} from './props.js'
const bottleSite=new T.Vector3()
import { crystal } from './crystal.js'
import { resetGlasses, placementPoint, setupGlassware, glassTarget, pickGlass, updateGlass, carryingGlass, sipGlass, putGlass } from './glass-carry.js'
import { diners, consuming, plateScore } from './dinner.js'
import { guestSeats, places, wineReady } from './seating.js'
import { complete } from './checklist.js'
import * as T from 'three'
import { camera, scene, U, V } from './main.js'
import { world, cabinFrame, C, S } from './geo.js'
import { bottles, bottleNames } from './wine.js'
import { bin } from './bin.js'
import { binSound, wineSplash, bottleShake } from './sound.js'
import { common } from './shaders.js'

const capacity = 125
const glasses = [],
  homes = [],
  spots = [],
  levels = Array(places.length).fill(0),
  initialWine = bottleNames.map((_, i) => i === 0 ? 125 : 750),
  remaining = initialWine.slice()
let served = false
function checkService(){
  if(served || !wineReady(levels,capacity))return
  served=true
  complete('wine')
}
const placed = Array(bottleNames.length).fill(false)
const up = V(0, 1, 0),
  side = V(1, 0, 0).transformDirection(cabinFrame)
const front = V(0, 0, 1).transformDirection(cabinFrame)
const dir = V(),
  delta = V(),
  hand = V(),
  target = V(),
  mouth = V()
const roll = new T.Quaternion(),
  toward = V()
const tilt = new T.Quaternion(),
  grip = new T.Quaternion(),
  spin = new T.Quaternion()
const smooth = (t) => T.MathUtils.smoothstep(t, 0, 1)
let held = -1,
  action,
  motion,
  flow,
  drops,
  liquid,
  age = 0,
  sound = 0,
  rippling = -1,
  ripple = 0
export const servingGuest = () =>
  (motion?.kind === 'pour' || motion?.kind === 'shake' || motion?.kind === 'recover') && guestSeats.includes(motion.id)
export const guestGlassEmpty = i => levels[guestSeats[i]] === 0 && !(servingGuest() && motion.id === guestSeats[i])
const depleted = v => v === 0
export const wineExhausted = () => remaining.every(depleted)
export const shakingWine = () => motion?.kind === 'shake'
export const discardingWine = () => motion?.kind === 'discard'
export const holdingEmptyBottle = () => held >= 0 && remaining[held] === 0 && !discardingWine()
export const carryingWine = () => held >= 0 || !!motion || carryingGlass()

function init() {
  for (const {side:s,row:j} of places) {
      const x = -6.948 + s * 0.166,
        z = -5.128 + j * 0.941 - s * 0.211
      glasses.push({ s, x, z, base: world(x, 0.786, z), rim: world(x, 1.006, z) })
    }
  const mat = new T.ShaderMaterial({
    uniforms: U,
    side: T.DoubleSide,
    vertexShader: `varying vec3 w,n;
    void main(){
      vec4 p=vec4(position,1.);
      n=normal;
      #ifdef USE_INSTANCING
      p=instanceMatrix*p;
      n=mat3(instanceMatrix)*n;
      #endif
      w=(modelMatrix*p).xyz;
      n=normalize(mat3(modelMatrix)*n);
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
    }`,
    fragmentShader:
      common +
      `
   ${crystal}
   varying vec3 w,n;
   void main(){
     vec3 N=normalize(n)*(gl_FrontFacing?1.:-1.),v=normalize(eye-w);
     vec3 r=reflect(-v,N);
     float f=glassF(dot(v,N));
     float sun=sunTint.r*lightAt(w+N*.004)*sunlit(w);
     vec3 ref=skyRatio*textureCube(envMapLocal,r).rgb+cabinReflection(w,r,roomLights,skyRatio,tm);
     vec3 through=skyRatio*textureCube(envMapLocal,refract(-v,N,.74)).rgb;
     float key=mix(roomLights.x,roomLights.y,smoothstep(3.,5.,-dot(w.xz-vec2(6.32,-19.6),vec2(.92491,.38019))));
     float glow=pow(sat(dot(r,normalize(vec3(.27,.89,-.34)))),42.);
     vec3 body=vec3(.073,.00055,.004)*(.43+.69*key+.15*roomLights.x+sun*.81);
     body+=vec3(.24,.002,.008)*(.08+through.r)*(.08+f);
     gl_FragColor=vec4(body+ref*(.012+.32*f)+vec3(1.,.75,.55)*(key*.68*glow+sun*pow(sat(dot(r,solar)),96.)),1.);
   }`,
  })
  // Each cross-section follows the inside of the existing lathed glass.
  const points=fillHeights.map(y=>new T.Vector2(radius(y),y))
  for(const r of [.039,.024,.012,0])points.push(new T.Vector2(r,.165))
  const g = new T.LatheGeometry(points, 32)
  liquid = new T.Mesh(g, mat)
  // Three copies in a single buffer, updated only while pouring or settling.
  const pos = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3 * places.length), 3)
  const index = []
  for (let i = 0; i < glasses.length; i++) for (const k of g.index.array) index.push(k + i * g.attributes.position.count)
  liquid.geometry = new T.BufferGeometry()
  liquid.geometry.setAttribute('position', pos)
  liquid.geometry.setIndex(index)
  // Recompute and upload only the reshaped glass, even while other guests sip.
  const normals=new T.BufferAttribute(new Float32Array(pos.array.length),3)
  liquid.geometry.setAttribute('normal',normals)
  const length=g.attributes.position.array.length
  glasses.forEach((item,i)=>{
    const part=item.part=new T.BufferGeometry()
    part.setIndex(g.index)
    const caster=item.caster=new T.BufferGeometry()
    caster.setAttribute('position',pos)
    caster.setIndex(liquid.geometry.index)
    caster.setDrawRange(i*g.index.count,g.index.count)
    for(const [key,attr] of [['position',pos],['normal',normals]])
      part.setAttribute(key,new T.BufferAttribute(attr.array.subarray(i*length,(i+1)*length),3))
  })
  liquid.frustumCulled = false
  liquid.name = 'Dining wine levels'
  scene.add(liquid)
  flow = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 10, 16, true), mat)
  // A single tapered jet. Animate its centre line in world space.
  flow.frustumCulled = false
  drops = new T.InstancedMesh(new T.SphereGeometry(0.0016, 5, 4), mat, 7)
  drops.frustumCulled = false
  flow.visible = drops.visible = false
  scene.add(flow, drops)
  bottles.forEach((b, i) => {
    homes.push({ p: b.position.clone(), q: b.quaternion.clone() })
    const z = [-6.33, -6.12, -5.95, -4.23, -4.02][i]
    spots.push({
      p: world(-6.948, 0.927, z),
      q: new T.Quaternion().setFromAxisAngle(up, -0.39 + (i < 3 ? Math.PI : 0)),

    })
    fillBottle(i)
  })
  for (let i = 0; i < glasses.length; i++) shape(i, 0)
  setupGlassware(glasses,levels,capacity,shape)
  if (DEBUG) window.wineState = { glasses, guestSeats, checkService, carryingGlass, fillTest(empty){served=true;levels.fill(125);if(empty!==undefined)levels[empty]=0;levels.forEach((_,i)=>shape(i,0))}, levels, remaining, placed, bottles }
}
function fillBottle(i) {
  const b = bottles[i],
    vertical = Math.abs(1 - 2 * (b.quaternion.x ** 2 + b.quaternion.z ** 2))
  const fraction = remaining[i] / 750
  const tiltSign = 1 - 2 * (b.quaternion.x ** 2 + b.quaternion.z ** 2)
  const low = tiltSign < 0 ? -0.159 : -0.141
  const high = tiltSign < 0 ? 0.141 : 0.085
  b.material.uniforms.fill.value =
    fraction === 0
      ? -0.17
      : T.MathUtils.lerp((fraction - 0.5) * 0.084, T.MathUtils.lerp(low, high, fraction), vertical)
}
// Integrate the volume of each conical section in millilitres.
const fillHeights=[.093,.098,.102,.113,.13,.165]
const fillRadii=[.001,.022,.030,.041,.045,.0439]
function radius(h) {
  if(h>.165)return .0439-.146*(h-.165)
  let k=1
  while(h>fillHeights[k])k++
  const t=(h-fillHeights[k-1])/(fillHeights[k]-fillHeights[k-1])
  return fillRadii[k-1]+t*(fillRadii[k]-fillRadii[k-1])
}
function height(ml) {
  let h = 0.093
  for (let step=1;step<fillHeights.length;step++) {
    const end=fillHeights[step]
    const a = radius(h),
      vol = (y) => (Math.PI * (y - h) * (a * a + a * radius(y) + radius(y) ** 2) * 1e6) / 3
    if (ml <= vol(end)) {
      let lo = h,
        hi = end
      for (let j = 0; j < 14; j++) {
        const mid = (lo + hi) / 2
        if (vol(mid) < ml) lo = mid
        else hi = mid
      }
      return hi
    }
    ml -= vol(end)
    h = end
  }
  return h
}
// Only the absorbing liquid should block light. Clear stemware retains
// its weaker moving vessel shadow at the receiver.
export function wineCaster(i){return glasses[i].caster}
export function settleGuestWine(i){
  if(liquid && served)shape(i,0)
}
export function drink(i, fraction, transform) {
  if (!liquid || !served) return
  levels[i] = capacity * fraction
  shape(i, .3, transform)
}
const drop = new T.Vector3()
function shape(i, amp, transform) {
  const g = liquid.geometry,
    a = g.attributes.position,
    p = glasses[i].base
  const h = height(levels[i]),
    r = radius(h)
  for (let j = 0; j <= 32; j++) {
    const theta = (j * Math.PI) / 16
    for (let k = 0; k < 10; k++) {
      const y = k < 5 ? Math.min(h, fillHeights[k]) : h
      const dist = k <= 5 ? radius(y) : (r * (9 - k)) / 3.4
      const wave =
        k < 5
          ? 0
          : amp * 0.0017 * Math.sin(dist * 355 - age * 22 + Math.sin(theta) * dist * 20) * (1 - dist / r)
      const at = (i * 33 + j) * 10 + k
      if (!levels[i]) a.setXYZ(at, p.x, p.y, p.z)
      else
        a.setXYZ(
          at,
          p.x + dist * Math.sin(theta),
          p.y + y + wave + (k === 5 ? 0.0008 : 0),
          p.z + dist * Math.cos(theta),
        )
      if (transform && levels[i]) {
        drop.fromBufferAttribute(a,at)
        // Counter-tilt the free surface, bounded by the tapered bowl.
        const e = transform.elements
        const dy = -((drop.x-p.x)*e[1]+(drop.z-p.z)*e[9])/Math.max(.32,e[5])
        const depth = Math.max(0,y-.093)
        const shift = Math.min(.216-y,Math.max(-depth*.86,dy*depth/(h-.093)))
        const scale = Math.min(1,radius(y+shift)/radius(y))
        drop.x=p.x+(drop.x-p.x)*scale
        drop.z=p.z+(drop.z-p.z)*scale
        drop.y+=shift
        drop.applyMatrix4(transform).toArray(a.array,at*3)
      }
    }
  }
  const part=glasses[i].part
  part.computeVertexNormals()
  const count=part.attributes.position.array.length
  for (const attr of [a,g.attributes.normal]){
    if (!attr.updateRanges.some(range=>range.start===i*count))attr.addUpdateRange(i*count,count)
    attr.needsUpdate=true
  }
  liquid.visible = levels.some((v) => v > 0)
  return h
}
const matrix = new T.Matrix4()
function jet(i, h, strength, start = 0, end = 1) {
  const base = glasses[i].base,
    a = flow.geometry.attributes.position
  const fall = mouth.y - base.y - h
  for (let j = 0; j <= 16; j++) {
    const t = start + ((end - start) * j) / 16,
      r = (0.0044 * strength * (1 + 0.07 * Math.sin(47 * age - 14 * t))) / Math.sqrt(1 + 1.4 * t)
    for (let k = 0; k <= 10; k++) {
      const u = (k * Math.PI) / 5
      a.setXYZ(
        j * 11 + k,
        T.MathUtils.lerp(mouth.x, base.x, t) + r * Math.sin(u),
        mouth.y - fall * t * (0.24 + 0.76 * t),
        T.MathUtils.lerp(mouth.z, base.z, t) + r * Math.cos(u),
      )
    }
  }
  a.needsUpdate = true
  flow.geometry.computeVertexNormals()
  flow.visible = true
  drops.visible = end === 1
  for (let j = 0; j < 7; j++) {
    const t = (age * 5.8 + j * 0.31) % 1,
      d = 0.017 * t
    matrix
      .makeScale(strength, strength * 1.4, strength)
      .setPosition(
        base.x + d * Math.cos(j * 2.4),
        base.y + h + t * (1 - t) * 0.047,
        base.z + d * Math.sin(j * 2.4),
      )
    drops.setMatrixAt(j, matrix)
  }
  drops.instanceMatrix.needsUpdate = true
}

function carryPose() {
  const half = 0.24 * Math.tan((camera.fov * Math.PI) / 360)
  hand.set(half * Math.min(0.94, camera.aspect * 0.6), -0.43 * half, -0.24)
  hand.applyQuaternion(camera.quaternion).add(camera.position)
  grip.copy(camera.quaternion).multiply(tilt.setFromAxisAngle(front, -0.19))
  return Math.min(0.56, half * 3.65)
}
const foot=new T.Vector3()
function bottleContact(b){
  foot.set(0,-.141*b.scale.y,0).applyQuaternion(b.quaternion).add(b.position)
  vessel(b,foot,b.quaternion,.268*b.scale.y,.047*b.scale.y,.49)
}
function move(b, p, q, scale, t, arc = 0) {
  b.position.lerpVectors(motion.start, p, t)
  b.position.y += arc * Math.sin(Math.PI * t)
  b.quaternion.slerpQuaternions(motion.rotation, q, t)
  b.scale.setScalar(T.MathUtils.lerp(motion.scale, scale, t))
}
// Rejoin the ordinary sip scheduler without starting another dinner.
export function resumeWine(meal) {
  const id = guestSeats[meal.seat]
  if (!meal.departed || carryingGlass(id) || (servingGuest() && motion.id === id)) return
  meal.wineOnly = true
  meal.departed = false
  restoreGuestGlasses()
  meal.newWine = levels[id] / capacity
}
function refillGuest(id) {
  const diner = diners[guestSeats.indexOf(id)]
  return diner?.departed ? undefined : diner
}
function begin(kind, id) {
  const b = bottles[held]
  motion = {
    kind,
    id,
    time: 0,
    start: b.position.clone(),
    rotation: b.quaternion.clone(),
    scale: b.scale.x,
  }
  if(kind==='shake'){
    motion.beat=motion.landed=0
    motion.wet=!residue[held]
    residue[held]=1
  }
}
export function servingGuide(mark,pulse) {
  if(held>=0){
    if(remaining[held]>0)for(let i=0;i<levels.length;i++)
      if(levels[i]<capacity)U.glassCues.value.setComponent(i,pulse)
    return
  }
  const id=bottles.findIndex((b,i)=>b.visible && remaining[i]>0)
  if(id>=0)wineBottleFocus(mark,id)
}
function wineBottleFocus(mark,id){
  if(placed[id])return mark(bottles[id].position,.056,.18,.056)
  mark(bottles[id].position,.055,.054,.18)
}
export function wineFocus(mark){
  const {kind,id}=motion || action
  if(kind==='pickup'||kind==='pour'||kind==='shake') return mark(glasses[id].base,.055,.123,.055,.115,2)
  if(kind==='discard') return mark(bin.position,.23,.27,.22,-.19)
  if(kind==='table') return mark(world(bottleSite.x,bottleSite.y,bottleSite.z),.091,.04,.091)
  if(kind==='put') return mark(placementPoint(),.073,.035,.073)
  if(kind==='rack') return mark(homes[held].p,.065,.054,.18)
  if(kind==='take')wineBottleFocus(mark,id)
}
export function useWine() {
  if (motion) {
    if (motion.kind === 'pour') motion.stop = true
    return
  }
  if (!action) return
  const { kind, id } = action
  action = null
  if (kind === 'sip') return sipGlass()
  if (kind === 'put') return putGlass()
  if (kind === 'pickup') {
    if(held < 0 && !reserved(id)){
      if(rippling===id)rippling=-1
      pickGlass(id)
    }
    return
  }
  if (kind === 'take' ? held >= 0 || !bottles[id].visible :
      held < 0 || (remaining[held] === 0) !== (kind === 'discard' || kind === 'shake')) return
  if (kind === 'discard' && !bin.open) {
    bin.open = true
    binSound(bin.position, 'open')
  }
  if(kind==='table'){
    const s=spots[held]
    s.p.copy(world(bottleSite.x,bottleSite.y+.141,bottleSite.z))

    bottleBases[held]=bottleSite.clone()
  }
  if (kind === 'take') {
    held = id
    bottleBases[id]=null
    hide(bottles[id])
  }
  begin(kind, id)
  action = null
}
// Downstrokes vary in force and spacing. Sample the same trajectory at
// release time so even a slow frame starts the drop at the moving lip.
const beats=[.77,1.075,1.43]
const force=[.81,1,.66]
const residue=new Uint8Array(remaining.length)
function shakeLip(glass,t){
  let kick=0, lift=0
  for(let j=0;j<beats.length;j++){
    const u=t-beats[j]
    kick+=force[j]*Math.exp(-((u/.059)**2))
    lift+=force[j]*Math.exp(-(((u+.105)/.076)**2))
  }
  mouth.copy(glass.rim).addScaledVector(side,.006*Math.sin(t*12))
  mouth.addScaledVector(front,.004*Math.sin(t*9))
  mouth.y+=.109+.034*lift-.042*kick
  return lift-kick
}
function shakeBottle(b,m,t,scale){
  const glass=glasses[m.id]
  const reach=smooth(t/.61)*(1-smooth((t-1.76)/.57))
  const turnTime=T.MathUtils.clamp(t,.61,1.76)
  const flick=shakeLip(glass,turnTime)
  spin.setFromAxisAngle(front,glass.s*(Math.PI+.107*flick))
  spin.multiply(tilt.setFromAxisAngle(up,-.39+.09*Math.sin(turnTime*8)))
  target.copy(mouth).addScaledVector(delta.copy(up).applyQuaternion(spin),-.159)
  if(m.fromPour && t<.61){
    // Pivot around the mouth above the glass rather than retracting first.
    b.quaternion.slerpQuaternions(m.rotation,spin,reach)
    b.position.copy(glass.rim).addScaledVector(side,glass.s*.023)
    b.position.y+=.083
    b.position.lerp(mouth,reach).addScaledVector(delta.copy(up).applyQuaternion(b.quaternion),-.159)
    return
  }
  b.position.lerpVectors(hand,target,reach)
  b.position.y+=.135*4*reach*(1-reach)
  // Anchor the outward turn and follow the live grip on return, even if
  // the player looks around while the bottle is inverted.
  if(t<=1.76)b.quaternion.slerpQuaternions(m.rotation,spin,reach)
  else b.quaternion.slerp(grip,1-reach/(m.lastReach||1))
  m.lastReach=reach
  b.scale.setScalar(T.MathUtils.lerp(scale,1,reach))
  let count=0
  for(let j=0;j<beats.length;j++){
    const release=beats[j]-.014, elapsed=t-release
    if(elapsed<0)continue
    if(m.beat===j){
      m.beat++
      bottleShake(mouth,force[j],m.wet)
    }
    if(!m.wet || elapsed>.32)continue
    shakeLip(glass,release)
    const y=mouth.y-.26*elapsed-4.905*elapsed*elapsed
    if(y<=glass.base.y+height(levels[m.id])){
      if(m.landed===j){
        m.landed++
        if(levels[m.id]>0){
          if(rippling>=0 && rippling!==m.id)shape(rippling,0)
          rippling=m.id
          ripple=.31*force[j]
        }
      }
      continue
    }
    const size=1.95-.36*j
    matrix.makeScale(size,size*(1.22+elapsed*2),size).setPosition(mouth.x,y,mouth.z)
    drops.setMatrixAt(count++,matrix)
  }
  drops.visible=count>0
  if(count){
    drops.count=count
    drops.instanceMatrix.needsUpdate=true
  }
  if(t>=2.33){
    drops.count=7
    if(m.fromPour)finishPour(m.id)
    motion=null
  }
}
function finishPour(id){
  const diner=refillGuest(id)
  if(diner?.wine===4 && levels[id]>0)diner.newWine=levels[id]/capacity
}
function animate(dt) {
  const b = bottles[held],
    m = motion
  m.time += dt
  const t = m.time,
    scale = carryPose()
  if (m.kind === 'shake') return shakeBottle(b,m,t,scale)
  if (m.kind === 'discard') {
    // Clear the rising lid, then release vertically into the liner.
    target.copy(bin.position)
    target.y += 0.44
    move(b, target, spots[held].q, 1, smooth(t / 0.56), 0.17)
    if (t < 0.56 || bin.angle < 0.95) return
    m.fall = (m.fall ?? 0) + dt
    const u = Math.min(1, m.fall / 0.39)
    b.position.y -= 0.74 * u * u
    b.rotateZ(0.12 * u)
    if (u === 1) {
      b.visible = false
      held = -1
      motion = null
      binSound(bin.position, 'glass')
      bin.open = false
      binSound(bin.position, 'close')
    }
    return
  }
  if (m.kind === 'pour') {
    const glass = glasses[m.id]
    const reach = smooth(t / 0.6),
      angle = 1.94
    spin.setFromAxisAngle(front, glass.s * angle)
    tilt.setFromAxisAngle(up, -0.39)
    spin.multiply(tilt)
    mouth.copy(glass.rim).addScaledVector(side, glass.s * 0.023)
    mouth.y += 0.083
    target.copy(mouth).addScaledVector(delta.copy(up).applyQuaternion(spin), -0.159)
    // Roll around the bottle axis without moving its mouth.
    toward.subVectors(camera.position, target).applyQuaternion(roll.copy(spin).invert())
    if (m.roll === undefined) m.roll = Math.atan2(toward.x, toward.z)
    spin.multiply(roll.setFromAxisAngle(up, m.roll))
    move(b, target, spin, 1, reach, 0.145)
    if (t >= 0.6) {
      // Ballistic flight time from the lip to the moving liquid surface.
      const surface = height(levels[m.id])
      const flight = Math.sqrt((2 * (mouth.y - glass.base.y - surface)) / 9.81)
      if (!m.stop && t - 0.6 < flight) {
        jet(m.id, surface, 0.72, 0, (t - 0.6) / flight)
      } else if (m.stop || remaining[held] <= 0 || levels[m.id] >= capacity) {
        if (flow.visible) {
          m.cut = (m.cut || 0) + dt
          if (m.cut < flight) {
            jet(m.id, surface, 1 - m.cut / flight, m.cut / flight)
            return
          }
        }
        flow.visible = drops.visible = false
        // The stream has cleared the lip. Continue directly from the pour pose.
        if(remaining[held]===0){
          begin('shake',m.id)
          motion.fromPour=true
        }else begin('recover',m.id)
      } else {
        const strength = 0.72 + 0.28 * smooth((t - 0.6 - flight) / 0.15)
        const amount = Math.min(remaining[held], capacity - levels[m.id], dt * 59 * strength)
        remaining[held] -= amount
        levels[m.id] += amount
        if (capacity - levels[m.id] < 0.00001) {
          levels[m.id] = capacity
          checkService()
        }
        if (remaining[held] < 0.00001) remaining[held] = 0
        if (rippling >= 0 && rippling !== m.id) shape(rippling, 0)
        rippling = m.id
        ripple = 1
        const h = shape(m.id, 1)
        jet(m.id, h, strength)
        if (age >= sound) {
          wineSplash(glass.rim, levels[m.id] / capacity)
          sound = age + 0.077
        }
      }
    }
  } else if (m.kind === 'take' || m.kind === 'recover') {
    const rack = m.kind === 'take' && !placed[held]
    const u = smooth((t - (rack ? 0.19 : 0)) / 0.48)
    move(b, hand, grip, scale, u, rack ? 0 : 0.19)
    if (rack) b.position.addScaledVector(side, -0.18 * smooth(t / 0.19) * (1 - u))
    if (u === 1) {
      if (m.kind === 'recover') finishPour(m.id)
      motion = null
      placed[held] = false
    }
  } else {
    const rack = m.kind === 'rack',
      dest = rack ? homes[held] : spots[held]
    const u = smooth(t / 0.5)
    move(b, dest.p, dest.q, 1, u, rack ? 0 : 0.23)
    if (rack) b.position.addScaledVector(side, -0.18 * u * (1 - smooth((t - 0.5) / 0.19)))
    if (t >= (rack ? 0.69 : 0.5)) {
      placed[held] = !rack
      if(rack)hide(b)
      else bottleContact(b)
      motion = null
      held = -1
    }
  }
  fillBottle(bottles.indexOf(b))
}
function score(point, max) {
  delta.subVectors(point, camera.position)
  if (delta.lengthSq() > max * max) return -1
  return delta.normalize().dot(dir)
}
export function updateWine(dt, p, available, atBin, onDiscard, otherAction) {
  if (!liquid) init()
  restoreGuestGlasses()
  age += dt
  action = null
  if (rippling >= 0 && !flow.visible) {
    ripple = Math.max(0, ripple - dt * 1.8)
    shape(rippling, ripple)
    if (!ripple) rippling = -1
  }
  if (motion) {
    const discarding = discardingWine()
    const bottle=bottles[held]
    animate(dt)
    if(bottle && motion && bottle.visible)bottleContact(bottle)
    else if(bottle&&!bottle.visible)hide(bottle)
    if (discarding && !motion) onDiscard()
    if (motion?.kind === 'pour') return 'Stop pouring'
    return
  }
  if (held >= 0) {
    const b = bottles[held]
    b.scale.setScalar(carryPose())
    b.position.copy(hand)
    b.quaternion.copy(grip)
    bottleContact(b)
    if (remaining[held] === 0 && available && atBin) {
      action = { kind: 'discard' }
      return 'Discard empty bottle'
    }
  }
  if (carryingGlass()) {
    const kind=updateGlass(dt,p)
    if(kind==='put'||(kind==='sip'&&!otherAction)){
      action={kind}
      return kind==='put'?'Put down glass':'Drink wine'
    }
    return
  }
  if (consuming || !available) return
  const kitchen=p.x<=-4.56 && p.z<=-2.1 && p.z>=-8.68

  camera.getWorldDirection(dir)
  if (held < 0) {
    let best = 0.986
    bottles.forEach((b, id) => {
      if (!b.visible || (!kitchen&&!placed[id])) return
      const d = score(b.position, placed[id] ? 1.95 : 1.55)
      if (d > best) {
        best = d
        action = { kind: 'take', id }
      }
    })
    {
      const id=glassTarget(p,Math.max(best,plateScore))
      if(id>=0){
        action={kind:'pickup',id}
        return 'Pick up glass'
      }
    }
    if (action) return 'Pick up ' + bottleNames[action.id] + ' · ' + Math.round(remaining[action.id]) + ' ml'
    return
  }
  if (remaining[held]>0 && kitchen && score(homes[held].p, 1.75) > 0.89) {
    action = { kind: 'rack' }
    return 'Return bottle to rack'
  }
  let best = 0.986,
    selected = -1
  glasses.forEach(({ rim }, i) => {
    const d = score(rim, 1.94)
    if (d > best) {
      best = d
      selected = i
    }
  })
  if(remaining[held]===0){
    if(selected<0)return
    action={kind:'shake',id:selected}
    return 'Try pouring empty bottle'
  }
  if ((!served || !reserved(selected) || refillGuest(selected)?.wine === 4) && selected >= 0 && remaining[held] > 0 && levels[selected] < capacity) {
    action = { kind: 'pour', id: selected }
    return (served ? 'Refill glass ' : 'Pour glass ') + (selected + 1) + ' · ' + Math.ceil(remaining[held]) + ' ml left'
  }
  if(propSite(p,.049,.049,bottleSite)){
    action={kind:'table'}
    return 'Place wine bottle'
  }
}

export function resetWine(){
  bottleBases.length=0
  served=false
  held=rippling=-1
  action=motion=null
  age=sound=ripple=0
  levels.fill(0)
  initialWine.forEach((ml,i)=>remaining[i]=ml)
  residue.fill(0)
  drops.count=7
  placed.fill(false)
  flow.visible=drops.visible=false
  bottles.forEach((b,i)=>{
    b.visible=true
    b.position.copy(homes[i].p)
    b.quaternion.copy(homes[i].q)
    b.scale.setScalar(1)
    hide(bottles[i])
    fillBottle(i)
  })
  resetGlasses()
}

export function fillDinnerGlasses(){
  if(!liquid)init()
  if(served)return
  levels.fill(capacity)
  levels.forEach((_,i)=>shape(i,0))
  checkService()
}
