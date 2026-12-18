import { christmasVisit, poseSanta } from './party.js'
import {plantCrossing,printBoot,updateBootprints} from './guest-prints.js'
import {guestGeometry,shadowInView,setGuestCasters} from './guest-shadows.js'
import { placements } from './vaughn.js'
import { deckPlanner } from './patio-route.js'
import { guestBreath } from './guest-breath.js'
import { queueDisposal, playDisposal } from './guidance.js'
import { servingDialogue, wineDialogue } from './serving-dialogue.js'
import { servingGuest, resumeWine, guestGlassEmpty, wineExhausted } from './wine-service.js'
import { places, guestSeats } from './seating.js'
import { television } from './lodge.js'
import { advanceEvening } from './evening.js'
import { startDining, dine, leaveSetting } from './dining-motion.js'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { gl, camera, scene, U } from './main.js'
import { world, local, cabinFrame, clamp, sm, rounds, obstacles } from './geo.js'
import { ground } from './land.js'
import { walkSound, preloadVoices, exchange, voicePose } from './sound.js'
import { navigation, cabinSkin } from './companion.js'

const { sin, cos, hypot, atan2, min, max, abs, PI } = Math
let requestSeconds = servingDialogue(exchange)
let requestWine, patioAsked=false
const playerView = new T.Vector3()
let initialGuests,company
let party=christmasVisit()
export function speakerLocked(){return party.locked}
export function partyProgress(spawned,gone){party.progress(spawned,gone)}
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
// These rigs have no jaw joint. Shape the lower lip, chin and cheeks in
// unscaled bind coordinates, before skinning carries the face with the head.
function speechMaterial(mesh, i) {
  const voice = new T.Vector4(0, 0, 0, 0)
  voice.press = {value:0}
  const gaze = mesh.userData.gaze = {value:new T.Vector2()}
  const blink = mesh.userData.blink = {value:0}
  const material = mesh.material
  const shade = material.onBeforeCompile
  const origin = new T.Vector3(0, [1.699, 1.683, 1.655][i], [0.14, 0.136, 0.116][i]).sub(mesh.position)
  material.onBeforeCompile = (shader) => {
    shade(shader)
    shader.uniforms.speech = { value: voice }
    shader.uniforms.press = voice.press
    // Half lip width, hinge height and setback, maximum angle (radians).
    shader.uniforms.faceRig = {value: i===0 ? new T.Vector4(.026,.031,.097,.073) :
      i===1 ? new T.Vector4(.023,.028,.088,.066) : new T.Vector4(0,0,0,0)}
    shader.uniforms.gaze = gaze
    shader.uniforms.blink = blink
    shader.uniforms.lips = { value: origin }
    // His lip seam sits 9 mm above the lower-lip landmark used by the blink mask.
    shader.uniforms.seamOffset = { value: i === 0 ? 0.009 : 0 }
    shader.uniforms.unitScale = { value: mesh.scale.x }
    shader.vertexShader =
      'varying float lipShade; uniform vec2 gaze; uniform float blink; uniform vec4 speech; uniform vec3 lips; uniform float unitScale, seamOffset, press; uniform vec4 faceRig;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        lipShade=0.;
        if(blink>0. || dot(gaze,gaze)>0.){
          vec3 eye=position*unitScale-lips;
          float lid=1.-smoothstep(.009,.021,abs(abs(eye.x)-.032));
          lid*=smoothstep(-.047,-.015,eye.z)*(1.-smoothstep(.006,.016,abs(eye.y-.065)));
          // No separate eyeball joints. Limit the gaze bias to the inner
          // eye mask and suppress it while the eyelids are closed.
          float iris=lid*(1.-smoothstep(.002,.007,abs(eye.y-.065)));
          transformed.xy+=gaze*iris*(1.-blink)/unitScale;
          float closeLid=faceRig.x>0.?clamp(.064-eye.y,-.004,.003)*.56:(.062-eye.y)*.86;
          transformed.y+=blink*lid*closeLid/unitScale;
        }
        if(faceRig.x>0. && speech.x+speech.y+speech.z+speech.w+press>0.){
          vec3 q=position*unitScale-lips;
          q.y-=seamOffset;
          float x=abs(q.x);
          if(x<.068 && q.y>-.086 && q.y<.11 && q.z>-.074){
            float front=smoothstep(-.074,-.018,q.z)*(1.-smoothstep(.035,.068,x));
            float width=x/faceRig.x;
            float seam=q.y-.0022*smoothstep(.42,1.15,width);
            float lip=(1.-smoothstep(.58,1.43,width))*(1.-smoothstep(.003,.019,abs(seam)));
            float mandible=(1.-smoothstep(-.009,.003,seam))*smoothstep(-.086,-.044,q.y);
            // Rotate in bind space before the existing head skinning transform.
            float angle=faceRig.w*speech.x*mandible*(1.-smoothstep(.76,1.54,width));
            vec2 arm=q.yz-vec2(faceRig.y,-faceRig.z);
            float c=cos(angle),s=sin(angle);
            vec3 delta=vec3(0.,mat2(c,s,-s,c)*arm-arm);
            float smile=smoothstep(.42,1.,width)*(1.-smoothstep(.004,.027,abs(seam)));
            float cheek=smoothstep(.012,.031,x)*(1.-smoothstep(.008,.032,abs(q.y-.021)));
            float brow=(1.-smoothstep(.009,.024,abs(x-.032)))*
                       (1.-smoothstep(.004,.017,abs(q.y+seamOffset-.086)));
            float upper=smoothstep(.0,.006,seam);
            delta.x+=q.x*lip*(.093*speech.w-.138*speech.z);
            delta.y+=lip*(.0011*upper*speech.x-clamp(seam,-.005,.005)*.14*press);
            delta.y+=(.0016*smile+.00095*cheek)*speech.w+.00135*brow*speech.y;
            delta.z+=lip*(.0037*speech.z-.00085*speech.w+.0006*press)+.0007*cheek*speech.y;
            transformed+=front*delta/unitScale;
            lipShade=front*lip*(1.-smoothstep(.0005,.0036,abs(seam)))*(.77*speech.x+.09*press);
          }
        }else if(faceRig.x==0. && speech.x+speech.z+speech.w>0.){
          vec3 q=position*unitScale-lips;
          q.y-=seamOffset;
          if(abs(q.x)<.063 && abs(q.y)<.074 && q.z>-.06){
            float x=abs(q.x);
            float front=smoothstep(-.06,-.015,q.z)*(1.-smoothstep(.028,.063,x));
            float lip=(1.-smoothstep(.017,.037,x))*(1.-smoothstep(.004,.018,abs(q.y)));
            float jaw=(1.-smoothstep(-.005,.003,q.y))*smoothstep(-.074,-.041,q.y);
            float corner=smoothstep(.008,.026,x)*(1.-smoothstep(.003,.024,abs(q.y)));
            float upper=smoothstep(.000,.006,q.y)*lip;
            vec3 offset=vec3(q.x*lip*(.115*speech.w-.19*speech.z),
              (.0013*upper-.0075*jaw)*speech.x+.002*corner*speech.w,
              .004*lip*speech.z-.0019*jaw*speech.x);
            transformed+=front*offset/unitScale;
            lipShade=.68*front*lip*(1.-smoothstep(.0006,.004,abs(q.y)))*speech.x;
          }
        }`,
      )
    shader.fragmentShader = 'varying float lipShade;\n' + shader.fragmentShader.replace(
      '#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= 1. - lipShade;')
  }
  return voice
}

// Meet halfway across the loop seam without changing the length of a stride.
function closeStride(clip) {
  const first = new T.Quaternion(),
    last = new T.Quaternion(),
    q = new T.Quaternion()
  for (const track of clip.tracks) {
    const v = track.values,
      times = track.times,
      size = track.getValueSize()
    if (times.length < 2) continue
    const end = v.length - size
    if (size === 4) {
      first.fromArray(v)
      last.fromArray(v, end)
      const middle = first.clone().slerp(last, 0.5)
      first.invert().multiply(middle)
      last.invert().multiply(middle)
    }
    const gap = Array.from(v.slice(0, size), (x, k) => v[end + k] - x)
    for (let j = 0; j < times.length; j++) {
      const start = times[j] < clip.duration / 2
      const weight = 1 - sm(0, clip.duration * 0.16, start ? times[j] : clip.duration - times[j])
      if (!weight) continue
      if (size === 4) {
        q.identity().slerp(start ? first : last, weight)
        q.premultiply(new T.Quaternion().fromArray(v, j * 4))
          .normalize()
          .toArray(v, j * 4)
      } else if (size === 3) {
        for (let k = 0; k < 3; k++) v[3 * j + k] += gap[k] * weight * (start ? 0.5 : -0.5)
      }
    }
  }
}

// Retarget the woman's 32 walk keys once, before the live mixer binds them.
// Keep the original heel lift, boot pitch and loop seam on both feet.
const strideRatio = 0.92
function tailorWalk(model, clip) {
  const mixer = new T.AnimationMixer(model)
  const bone = name => model.getObjectByName(name)
  const hips = bone('Hips'), spine = bone('Spine')
  const legs = ['Left','Right'].map(side =>
    ['UpLeg','Leg','Foot'].map(part => bone(side+part)))
  const arms = [bone('LeftArm'),bone('RightArm')]
  const tracks = new Map(clip.tracks.map(track => [track.name,track]))
  const times = tracks.get('Hips.position').times
  const output = [hips,spine,...legs.flat(),...arms].map(joint => {
    const track = tracks.get(joint.name+'.quaternion')
    return {joint,track,keys:new Float32Array(track.values.length)}
  })
  mixer.clipAction(clip).play()
  mixer.setTime(0)
  const relaxed = arms.map(arm=>arm.quaternion.clone())
  for (const [key,time] of times.entries()) {
    mixer.setTime(time)
    model.updateMatrixWorld(true)
    const phase = time / clip.duration * 2 * PI
    const support = -cos(phase)
    const targets = legs.map(([, ,foot],side)=>{
      const target = foot.getWorldPosition(new T.Vector3())
      target.x += side ? .039 : -.039
      target.z *= strideRatio
      return [target,foot.getWorldQuaternion(new T.Quaternion())]
    })
    // Small weight transfer over the supporting leg, balanced at the waist.
    const roll = .022 * support
    hips.position.x += .005 * support
    hips.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),roll))
    spine.rotateZ(-roll * .85)
    arms.forEach((arm,i)=>arm.quaternion.slerp(relaxed[i],.14))
    hips.updateMatrixWorld(true)
    legs.forEach((leg,i)=>{
      const [a,b,c] = leg.map(joint=>joint.getWorldPosition(new T.Vector3()))
      const [target,orientation] = targets[i]
      const pole = b.clone().sub(a)
      plant(leg,target,pole,a,b,c,a.distanceTo(b),b.distanceTo(c),orientation)
    })
    for (const {joint,keys} of output) joint.quaternion.toArray(keys,key*4)
    // Position is exported separately so sampling never feeds back into itself.
    hips.position.x -= .005 * support
  }
  mixer.stopAllAction()
  mixer.uncacheRoot(model)
  for (const {track,keys} of output) track.values.set(keys)
  const position = tracks.get('Hips.position').values
  times.forEach((time,k)=>{position[k*3] -= .005*cos(time/clip.duration*2*PI)})
}

// Sample along the route in metres so the turn is independent of grid spacing.
function bearing(g, reach) {
  let a = g.p
  for (const b of g.route) {
    const length = distance(a, b)
    if (length >= reach) {
      const f = reach / length
      return atan2(a.x - g.p.x + (b.x - a.x) * f, a.z - g.p.z + (b.z - a.z) * f)
    }
    reach -= length
    a = b
  }
  return atan2(a.x - g.p.x, a.z - g.p.z)
}
const wrap = (angle) => atan2(sin(angle), cos(angle))

async function prepare() {
  const manager = new T.LoadingManager()
  manager.setURLModifier((url) => resources[url] || url)
  const basis = new KTX2Loader(manager).setWorkerLimit(2).detectSupport(gl)
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(basis)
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
      closeStride(walkClip)
      if (i === 1) tailorWalk(model, walkClip)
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
      cabinSkin(mesh.material, null)
      const high = mesh.geometry
      const {low,depthMesh}=guestGeometry(high,data,MeshoptDecoder)
      for (const t of [mesh.material.map, mesh.material.normalMap, mesh.material.roughnessMap])
        if (t) gl.initTexture(t)
      const body = new T.Group()
      const scale = [0.965, 0.9, 0.72][i]
      model.scale.multiplyScalar(scale)
      body.add(model)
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
      const swingArms = i<2 ? ['LeftArm','RightArm'].map(name=>model.getObjectByName(name)) : []
      const pose = [head, chest, arm, ...swingArms, ...legs.flat()].map((bone) => ({
        bone,
        rotation: bone.quaternion.clone(),
      }))
      const p = local(0, 0, 0)
      const place = places[guestSeats[i]]
      const side = place?.side
      const seat = place ? point(-6.948+side*(i ? .888 : .892), -5.128+place.row*.941, .48) : point(-.98,-9.11,3.6)
      const target = place ? point(i ? -6.34 : -7.55,seat.z+.827) : point(-.96,-8.64,3.13)
      const lipPoint = new T.Vector3(0,[1.708,1.683,1.655][i],[.14,.136,.116][i])
        .sub(mesh.position).divide(mesh.scale).applyMatrix4(mesh.bindMatrix)
        .applyMatrix4(mesh.skeleton.boneInverses[mesh.skeleton.bones.indexOf(head)])
      people.push({
        lipPoint, breathe: guestBreath(scene,U.skyRatio),
        i,
        legs, toes:[model.getObjectByName("LeftToeBase"),model.getObjectByName("RightToeBase")],
        arm, swingArms,
        voice: speechMaterial(mesh, i),
        blink: mesh.userData.blink,
        boots: legs.map(([, , foot]) =>
          body
            .getWorldQuaternion(new T.Quaternion())
            .invert()
            .multiply(foot.getWorldQuaternion(new T.Quaternion())),
        ),
        seat, side,
        target,
        p,
        body,
        model,
        mesh,
        low, depthMesh,
        high,
        scale,
        mixer,
        walk,
        sit,
        head,
        chest,
        pose,
        yaw: PI,
        turnRate: 0,
        lead: 0,
        speed: 0,
        travel: 0,
        cycle: stride * scale * (i === 1 ? strideRatio : 1),
        elapsed: 0,
        settle: 0,
        wait: 0, retryAt: 0,
        rest: 0,
        stance: legs.map(() => ({ anchor: new T.Vector3(), cycle: -1 })),
        blinkIn: 1.3 + i * .84,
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
  nav = navigation(1.55)
  scene.add(rig)
  // Retain decoded rigs and clips, never a live route or a meal from the old day.
  initialGuests=people.map(g=>({
    ...g,p:g.p.clone(),route:g.route.slice(),pose:g.pose.slice()
  }))
  guests = people
  if (DEBUG) Object.assign(window, { family: guests, advanceFamily, television, guestInWay })
}

export function familyProgress(final) {
  if(dialogueStage===22)return
  preloadVoices()
  requested ||= final
  if (!loading)
    loading = prepare().catch((e) => {
      loading = null
      console.error('Family preload', e)
      if (requested && retries++ < 2) setTimeout(() => familyProgress(true), 1800)
    })
}
let boyContact = false
export function familyBlocks(p, h, playerStep = false) {
  const boy = guests?.[2]
  if (
    playerStep &&
    dialogueStage<12 && !boyContact &&
    boy?.settle === 1 &&
    abs(h - boy.p.y) < 0.35 &&
    distance(p, boy.p) < 0.46
  ) {
    boyContact = true
    exchange([boy], 4)
  }
  return (company||guests)?.some((g) => g.active && abs(g.p.y - h) < 1.4 &&
    (distance(g.p,p) < (g.action ? 1.19 : .46) || (g.shins && distance(g.shins,p) < .39)))
}
// Test the swept step, including the space a guest is moving into at a chair.
export const movingFamily = () => requested ? (company||guests) : null
export function guestInWay(p, x, z) {
  if (!requested || !guests) return false
  for (const g of company||guests) {
    if (!g.active || abs(g.p.y - p.y) > .65) continue
    const d = hypot(x - g.p.x, z - g.p.z)
    if (d < (g.action ? 1.17 : .44) && d < distance(p, g.p)) return true
    if (g.shins) {
      const gap = hypot(x - g.shins.x, z - g.shins.z)
      if (gap < .36 && gap < distance(p,g.shins)) return true
    }
  }
  return false
}

// A stationary player can block the approach before the indoor grid starts.
// Try a short passing lane, checking both sides against the trail and rails.
function passOutside(g, player) {
  const p = g.p
  if (p.z < 1.4 || distance(p, player) > .65 || g.bypass) return
  const direction=g.leaving?1:-1
  for (const sign of [-1,1]) {
    const end = point(player.x + sign * .79, player.z + direction*.48)
    const start = point(end.x, p.z)
    let clear = true
    for (let j = 1; j <= 14 && clear; j++) {
      const q = j <= 7 ? p.clone().lerp(start,j/7) : start.clone().lerp(end,(j-7)/7)
      if (distance(q,player) < .49) clear = false
      if (q.z > 6) {
        const w = world(q.x,0,q.z)
        if (rounds.some(o => hypot(w.x-o.x,w.z-o.z) < o.r+.3)) clear = false
      } else if (q.z > 3.43) {
        if (q.x < 2.55 || q.x > 5.02) clear = false
      } else if (q.x > 4.6 || q.x < -.8 || obstacles.some(o =>
        o.hi > 0 && o.low < 1.6 && abs(q.x-o.x)<o.w+.27 && abs(q.z-o.z)<o.d+.27)) clear = false
    }
    if (!clear) continue
    while (g.route.length > 1 && (g.route[0].z-end.z)*direction<=0) g.route.shift()
    g.route.unshift(start,end)
    g.bypass = end
    break
  }
}
let deck, sofaTime
const threshold=point(0,-.48)
function patioRoute(g,avoid) {
  const indoors=g.p.z<-.54
  const approach=indoors ? nav.path(g.p,threshold,n=>n.y>0 || avoid?.(n)) : []
  if(indoors&&!approach.length&&distance(g.p,threshold)>.22)return false
  deck ??= deckPlanner(placements,obstacles)
  const outside=deck(indoors?threshold:g.p,g.target,avoid)
  if(!outside.length)return false
  g.route=approach.concat(outside)
  return true
}
function leaveSofa(g) {
  const [x,z,yaw]=placements[g.i?1:2]
  const along=(r,y=0)=>point(x+r*sin(yaw),z+r*cos(yaw),y)
  g.riseAt=null
  g.rising=false
  g.patio=true
  g.chairYaw=yaw
  g.seat=along(.076,.34)
  g.target=along(.87)
  g.shins=null
  g.anchor=null
  g.speed=g.wait=g.retryAt=0
  for(const foot of g.stance)foot.cycle=-1
  g.waitingPath=!patioRoute(g)
}
// Plan across the same deck/indoor seam in reverse. Leave the current
// route intact if a temporary blocker prevents a complete replacement.
function diningRoute(g,avoid){
  const outside=g.p.z>-.42
  const approach=outside ? deck(g.p,threshold,avoid) : []
  if(outside && !approach.length)return false
  const inside=nav.path(outside?threshold:g.p,g.target,n=>n.y>0 || avoid?.(n))
  if(!inside.length)return false
  g.route=approach.concat(inside)
  return true
}
function leavePatio(g,player,h){
  g.returning=true
  g.patio=g.lounge=g.rising=false
  g.riseAt=g.anchor=g.shins=null
  // Keep the meal closed until seated. Reuse the exact assigned chair and aisle point.
  g.seat=initialGuests[g.i].seat
  g.target=initialGuests[g.i].target
  g.speed=g.wait=g.retryAt=0
  for(const foot of g.stance)foot.cycle=-1
  g.waitingPath=!diningRoute(g,n=>abs(h-n.y)<1.45 && distance(n,player)<(n.z>0 ? .518 : .56)) && !diningRoute(g)
}
// Reuse the seated approach in reverse. The audience leaves the doorway
// clear and is spaced along the west side of the living room.
const watching=[[-1.56,-1.76],[-.67,-2.48],[-.51,-.88]]
// World-space snow corridor beyond the property. Keep the three walkers
// on the same side of the boulders before turning behind the spruce stand.
const forestExit=[[0,0],[.98,4.3],[2.55,7.85],[4.32,11.6],[5.22,16.2],
  [4.85,19.8],[5.18,22.6],[7.95,24],[9.1,27],[8.65,30]]
function visitRoute(g,avoid){
  const toSpeaker=g.watch==='speaker'
  if(toSpeaker)g.target=point(3.32,-1.12)
  const restrict=n=>avoid?.(n) || (toSpeaker && (hypot(n.x-1.28,n.z+1.12)<1.43 ||
    guests.some(o=>o!==g && o.active && o.p.y<1 && distance(o.p,n)<.66))) || (g.i!==2 && (n.y>0 || (n.x>-4.49 && n.x<-3.48 && n.z<-1.93)))
  if(g.leaving){
    const indoors=g.p.z<0 && (abs(g.p.x)>.57 || g.p.z<-.7)
    const approach=indoors ? nav.path(g.p,threshold,restrict) : []
    if(indoors && !approach?.length)return false
    const exit=g.path.slice().reverse().filter(q=>q.z>g.p.z+.08 && q.z>0)
    if(g.farewell)for(const [x,z] of forestExit)exit.push(local(x,0,z))
    else exit.push(local(0,0,0),point(1.4,24),point(1.2,29))
    g.target=exit.at(-1)
    g.route=approach.concat(exit)
    g.inside=g.p.z<0
    return true
  }
  if(g.santa)g.target=g.atSpeaker?point(1.28,-1.12):point(3.32,-1.12)
  const path=nav.path(g.p,g.target,restrict)
  if(!path?.length && distance(g.p,g.target)>.21)return false
  g.route=path||[]
  g.inside=true
  return true
}
function walkHome(g){
  if(!g.rising || g.settle>0)return
  g.anchor=g.shins=g.riseAt=null
  g.rising=false
  g.leaving=true
  g.path=initialGuests[g.i].route
  g.wait=g.speed=g.retryAt=0
  g.waitingPath=!visitRoute(g)
}

function departure(){
  const [man,woman,boy]=guests
  if(dialogueStage===12 && guests.every(g=>!g.watch && g.settle===1 && g.talking==null &&
      (!g.meal || (!g.meal.held && (g.meal.done || g.meal.t<0))))){
    dialogueStage=13
    for(const g of guests){
      g.farewell=true
      g.watch='farewell'
      if(g.meal)g.meal.departed=true
    }
    Promise.resolve(exchange([man],28)).then(()=>{
      if(guests[0]!==man)return
      dialogueStage=14
      for(const g of guests)g.riseAt=clock+[.32,0,.12][g.i]
      Promise.resolve(exchange([woman],29)).then(()=>{
        if(guests[0]===man)dialogueStage=15
      })
    })
  }
  // Start on the indoor walk. Keep the response in the same audio queue
  // entry so it follows the actual end of his clip regardless of door position.
  if(dialogueStage===15 && man.leaving && woman.leaving){
    dialogueStage=17
    Promise.resolve(exchange([man,woman],30)).then(()=>{
      if(guests[0]===man)dialogueStage=18
    })
  }
  // Reserve the next free dialogue slot on the final step, independently
  // of the adults' progress. Keep the longer outdoor farewell behind it.
  if(boy.leaving && boy.p.y>0 && boy.p.z< -1.98)boy.descendingHome=true
  if(boy.descendingHome && boy.p.y===0 && !boy.goodbyeQueued){
    boy.goodbyeQueued=true
    Promise.resolve(exchange([boy],37)).then(()=>{boy.goodbyeDone=true})
  }
  if(dialogueStage===18 && boy.goodbyeDone && woman.leaving && woman.p.z>=.42){
    dialogueStage=19
    Promise.resolve(exchange([woman],36)).then(()=>{
      if(guests[0]===man)dialogueStage=20
    })
  }
}
function audience(g,dtStep){
  if(g.tap && !party.dancing()){
    g.tap=min(1.34,g.tap+dtStep)
    if(g.tap<1.34)return
    g.tap=0
  }
  if(g.i<2 && g.watch==='watch' && party.state==='LEAVING' && !party.exited)return
  if(party.dancing()){
    if(!g.watch && g.settle===1 && (g.i===2 || (g.returning && (g.meal?.wineOnly || g.meal?.departed) &&
       (g.meal.done || g.meal.t<0) && !g.meal.held))){
      g.watch='react'
      g.riseAt=clock+[.14,2.17,.55][g.i]
    }
    if(g.watch==='react' && g.rising && !g.settle){
      g.riseAt=g.anchor=g.shins=null
      g.rising=false
      g.watch='approach'
      g.target=point(...watching[g.i])
      g.speed=g.wait=g.retryAt=0
      g.waitingPath=!visitRoute(g)
    }
    if(g.watch==='approach' && !g.waitingPath && !g.route.length)g.watch='watch'
  }else if(g.watch && g.watch!=='return'){
    // An interrupted rise reverses in the same chair, even on frame one.
    g.riseAt=null
    g.rising=false
    g.watch='return'
    g.target=initialGuests[g.i].target
    if(!g.settle){
      g.anchor=null
      g.route=[]
      g.speed=g.wait=g.retryAt=0
      g.waitingPath=!visitRoute(g)
    }
  }
  if(g.watch==='return' && g.settle===1)g.watch=null
}
function routeInside(g, avoid) {
  if(g.santa || g.watch)return visitRoute(g,avoid)
  if(g.returning)return diningRoute(g,avoid)
  if(g.patio)return patioRoute(g,avoid)
  const path = nav.path(g.p, g.target, g.lounge
    ? n => n.y > 0 || (n.x > -4.49 && n.x < -3.48 && n.z < -1.93) || avoid?.(n)
    : avoid)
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
  const weight = g.i<2 ? sm(0,.76,min(progress,steps-progress)) : clamp(min(progress, steps - progress) * 1.7)
  if (!weight) return
  g.model.position.y -= 0.06 * weight
  const root = g.body
  root.updateWorldMatrix(true, false)
  const origin = root.getWorldPosition(new T.Vector3())
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(root.getWorldQuaternion(new T.Quaternion()))
  for (const [side, [hip, knee, foot]] of g.legs.entries()) {
    const a = hip.getWorldPosition(new T.Vector3()),
      b = knee.getWorldPosition(new T.Vector3()),
      c = foot.getWorldPosition(new T.Vector3())
    const thigh = a.distanceTo(b),
      shin = b.distanceTo(c)
    const descending=cos(g.yaw)>0
    const phase = ((descending?steps-progress:progress) + side + 2) % 2
    const lift = clamp(phase - 1)
    const clearance = sin(PI * lift)
    const planted = progress + (descending?-1:1)*(-phase + 0.5 + 2 * lift * lift * (3 - 2 * lift))
    const target = c
      .clone()
      .addScaledVector(forward, (planted - progress) * (descending?-run:run) - 0.04 - c.clone().sub(origin).dot(forward))
    target.y = (inside ? 0 : -5 * rise) + (planted + 0.5) * rise + 0.12 * g.scale + 0.12 * (g.i<2 ? clearance*clearance : clearance)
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
    // The next world-space joint query updates only the required chain.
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
  root.updateWorldMatrix(true, false)
  const facing = root.getWorldQuaternion(new T.Quaternion())
  const forward = new T.Vector3(0, 0, 1).applyQuaternion(facing)
  for (const [side, leg] of g.legs.entries()) {
    const [hip, knee, foot] = leg
    const a = hip.getWorldPosition(new T.Vector3()),
      b = knee.getWorldPosition(new T.Vector3()),
      c = foot.getWorldPosition(new T.Vector3())
    const lead = side === (g.side > 0 ? 1 : 0)
    const start = lead ? 0.025 : 0.135
    const first = sm(start, start + 0.125, phase),
      second = sm(start + 0.22, start + 0.345, phase)
    const stride = 0.5 * (first + second)
    const lift = sin(PI * first) + sin(PI * second)
    const lateral = g.side * (side ? -1 : 1)
    const z = g.anchor.z + (g.seat.z - g.anchor.z) * stride + lateral * 0.112
    const reach = (g.i ? 0.28 : 0.31) + (lead ? 0.025 : -0.025)
    const target = world(g.seat.x - g.side * reach, g.p.y + 0.112 * g.scale + 0.067 * lift, z)
    const blend = sm(0, 0.12, phase)
    target.lerp(c, 1 - blend)
    const orientation = foot
      .getWorldQuaternion(new T.Quaternion())
      .slerp(facing.clone().multiply(g.boots[side]), blend)
    plant(leg, target, forward, a, b, c, a.distanceTo(b), b.distanceTo(c), orientation)
  }
}
// Stance windows measured from the two boot-height minima in the walk clip.
// Pin only the loaded foot. Fade out before toe-off and on sharp pivots.
function groundStride(g) {
  const facing = g.body.getWorldQuaternion(new T.Quaternion())
  const forward = new T.Vector3(0,0,1).applyQuaternion(facing)
  for (const [index, leg] of g.legs.entries()) {
    const contact = g.travel + (index ? .17 : .67)
    const cycle = Math.floor(contact), phase = contact - cycle
    const load = sm(0,.07,phase) * (1-sm(.25,.34,phase))
    if (!load && g.rest < .001) continue
    const [hip,knee,foot] = leg, state = g.stance[index]
    const c = foot.getWorldPosition(new T.Vector3())
    if (state.cycle !== cycle) {
      state.cycle = cycle
      state.anchor.copy(c)
    }
    const correction = state.anchor.clone().sub(c)
    correction.y = 0
    const weight = load * (1-sm(.055,.16,correction.length()))
    const target = c.clone().addScaledVector(correction,weight)
    const orientation = foot.getWorldQuaternion(new T.Quaternion())
    if(g.i<2 && g.p.z>6 && load>0){
      const slope=ground(target.x,target.z)-g.p.y
      target.y+=clamp(slope,-.095,.095)*load
    }
    if (g.rest > .001) {
      const neutral = new T.Vector3(index ? -.135 : .135,.122,index ? -.06 : .06)
        .multiplyScalar(g.scale).applyQuaternion(facing).add(g.body.getWorldPosition(new T.Vector3()))
      target.lerp(neutral,g.rest)
      orientation.slerp(facing.clone().multiply(g.boots[index]),g.rest)
    }
    const a = hip.getWorldPosition(new T.Vector3()), b = knee.getWorldPosition(new T.Vector3())
    plant(leg,target,forward,a,b,c,a.distanceTo(b),b.distanceTo(c),orientation)
  }
}
// Reverse the actual chair approach, including the alternating foot plants.
// Reserve the deeper sofa place for the first guest through the narrow aisle.
function leaveTable(g) {
  g.lounge = true
  g.anchor = null
  g.model.position.x = 0
  g.seat = point(g.i ? 2.225 : 2.265, g.i ? -4.08 : -2.88, .455)
  g.target = point(1.60, g.seat.z)
  g.speed = g.wait = g.retryAt = 0
  for (const foot of g.stance) foot.cycle = -1
  routeInside(g)
}

// As the pelvis retreats to the cushion, keep the heels on the rug.
// Set one foot a little farther forward and let the knees open slightly.
function sofaPose(g, phase) {
  const facing = g.body.getWorldQuaternion(new T.Quaternion())
  const rest = sm(.38,.92,phase)
  for (const [index, leg] of g.legs.entries()) {
    const sign = index ? -1 : 1
    const [hip, knee, foot] = leg
    const a = hip.getWorldPosition(new T.Vector3())
    const b = knee.getWorldPosition(new T.Vector3())
    const c = foot.getWorldPosition(new T.Vector3())
    const shift = index === g.i ? 0 : .12
    const weight = sm(shift, shift+.18, phase)
    const forward = new T.Vector3(.12 * sign, 0, 1).applyQuaternion(facing)
    if (weight < 1) forward.lerp(b.clone().sub(a).normalize(), 1-weight)
    const target = world(1.795 + .46 * shift,
      g.p.y + .119 * g.scale + .042 * sin(PI*weight), g.seat.z + sign * (g.i ? .123 : .16))
    if(g.patio){
      const yaw=g.chairYaw, reach=.53-.36*shift
      target.copy(world(g.seat.x+sin(yaw)*reach+cos(yaw)*sign*.134,
        target.y,g.seat.z+cos(yaw)*reach-sin(yaw)*sign*.134))
    }
    const q = foot.getWorldQuaternion(new T.Quaternion()).slerp(facing.clone().multiply(g.boots[index]), weight)
    plant(leg, c.clone().lerp(target, weight), forward, a, b, c, a.distanceTo(b), b.distanceTo(c), q)
    if (!rest) continue
    // Keep the seated clip's palm orientation, bringing each wrist down
    // onto the thigh as the torso settles against the backrest.
    const arm = g.meal.arms[index].joints
    arm[0].getWorldPosition(a)
    arm[1].getWorldPosition(b)
    arm[2].getWorldPosition(c)
    target.set(sign * (g.i ? .144 : .181), (g.i ? .619 : .649) - (g.patio ? .11 : 0),
      .116 + shift * .31).applyMatrix4(g.body.matrixWorld)
    const pole = forward.set(.62 * sign,-.82,-.91).applyQuaternion(facing)
    if (rest < 1) pole.lerp(b.clone().sub(a).normalize(), 1-rest)
    plant(arm,c.clone().lerp(target,rest),pole,a,b,c,a.distanceTo(b),b.distanceTo(c))
  }
}

const toCabin=cabinFrame.clone().invert()
function update(g, dt, player, h, slide, cat, robot) {
  if (g.meal?.departed && !g.returning && !g.lounge && !g.settle) leaveTable(g)
  if(!g.watch && g.rising && !g.settle){
    if(g.patio)leavePatio(g,player,h)
    else leaveSofa(g)
  }
  if(g.waitingPath && clock>=g.retryAt){
    g.waitingPath=!routeInside(g)
    g.retryAt=clock+.5
  }
  const { p, i, body, seat } = g
  const nearPlayer = (q) => abs(q.y - h) < 1.45 && distance(q, player) < 0.49
  if (!g.active) {
    p.y = floor(p)
    if (clock < 1.65 * i || nearPlayer(p) || familyBlocks(p, p.y)) return
    g.active = true
  }
  const travelBefore=g.travel
  let next = g.route[0]
  if (next && distance(next, p) < (g.route.length === 1 ? 0.035 : g.inside ? 0.081 : 0.19)) {
    if (next === g.bypass) g.bypass = null
    g.route.shift()
    if (!g.route.length && !g.inside && !g.leaving) g.waitingPath=!routeInside(g) && !g.route.length
    next = g.route[0]
  }
  const stair = p.x < -3.48 && p.x > -4.49 && p.z < -1.93 && p.z > -6.5
  const porch = p.z > 3.95 && p.z < 5.94
  const gap = next ? distance(next, p) : 0
  const atA9=g.watch==='speaker'&&!next
  const watchingNow=atA9||g.watch==='watch'||(g.watch==='approach'&&!next)
  const adult = i<2
  const anticipation = adult ? .48+.21*g.speed : .6
  const heading = atA9 ? PI/2 : g.farewell && g.leaving && !next ? g.yaw : watchingNow ? atan2(1.28-p.x,-1.12-p.z) : g.santa && !next ? (g.leaving?0:-PI/2) : next ? bearing(g, stair || porch ? 0.32 : anticipation) : (g.patio ? g.chairYaw : g.lounge ? -PI / 2 : i === 2 ? .43 : -g.side * PI / 2)
  const delta = wrap(heading - g.yaw)
  // Damped yaw. The head leads the shoulders into the bend.
  const rate = adult ? 2.65*Math.tanh(2.4*delta) : clamp(7 * delta, -2.65, 2.65)
  g.turnRate = T.MathUtils.damp(g.turnRate, rate, adult ? 12 : 14, dt)
  g.yaw += g.turnRate * dt
  g.lead = T.MathUtils.damp(g.lead, clamp(delta, -0.6, 0.6), 9, dt)
  if (next) {
    const basePace = stair ? 0.72 : porch ? 0.9 : g.farewell ? (p.z>0 ? 1.26 : i===2 ? 1.38 : .99) : i===0 ? 1.32 : i===1 ? 1.26 : i===2 ? 1.14 : 1.245
    const pace = adult ? basePace*1.17 : basePace
    const steering = g.bypass ? atan2(next.x-p.x,next.z-p.z) : bearing(g, min(gap * 1.5, stair || porch ? 0.085 : g.inside ? 0.132 : 0.32))
    const bend = abs(wrap(heading - steering))
    const turn = 1 - 0.39 * sm(0.18, 1.2, bend) - 0.35 * sm(0.45, 1.55, abs(delta))
    const braking = g.inside ? 0.26 + 0.74 * sm(0.04, 0.66, distance(p, g.target)) : 1
    const dx = sin(steering), dz = cos(steering)
    // Project each obstacle onto the direction of travel. Brake before
    // contact, but permit a separating step even if already crowded.
    let free = Infinity
    function check(other, radius, y = other?.y || 0) {
      if (!other || abs(p.y - y) > 1.25) return
      const x = other.x - p.x, z = other.z - p.z
      const along = x * dx + z * dz
      const lateral = x * dz - z * dx
      if (along > 0 && abs(lateral) < radius)
        free = min(free, max(0, along - Math.sqrt(radius * radius - lateral * lateral)))
    }
    check(player, .51, h)
    check(cat, .43)
    check(robot, .41)
    for (const other of company||guests) {
      if (other === g || !other.active) continue
      check(other.p, other.action ? 1.32 : other.i === 2 || i === 2 ? .53 : .61)
      if (other.shins) check(other.shins, .40)
    }
    if ((g.patio || g.leaving) && slide < .85 && p.z<0 && dz>0)free=min(free,max(0,-p.z-.42))
    if (!g.patio && !g.leaving && slide < .85 && p.z >= 0) free = min(free, max(0, p.z - .54))
    const pivot = (adult || g.lounge || g.returning || g.santa || g.watch) ? 1 - sm(.65, 1.6, abs(delta)) : 1
    // Let the boy catch up after descending the loft stairs.
    let groupPace=1
    if(g.farewell && p.z>0){
      for(const other of guests)if(other!==g && other.active)
        groupPace=min(groupPace,1-.78*sm(2.1,4.2,p.z-max(0,other.p.z)))
    }
    const desired = min(pace * groupPace * turn * braking * pivot, Math.sqrt(4.6 * free))
    if(adult){
      // Ease into cruising speed, retaining a hard clearance cap below.
      const goal = g.route.length===1 ? min(desired,Math.sqrt(4.6*gap)) : desired
      const change = T.MathUtils.damp(g.speed,goal,goal>g.speed?6:10,dt)-g.speed
      g.speed += clamp(change,-3.9*dt,2.65*dt)
    }else g.speed += clamp(desired - g.speed, -3.6 * dt, 2.15 * dt)
    const step = min(gap, dt * g.speed, free)
    if (free < .015) {
      g.wait += dt
      if (g.wait > .65 && (!g.inside || (g.leaving && abs(p.z)<1.5)) && clock >= g.retryAt) {
        if((g.santa || g.farewell) && abs(player.z)<.45 && abs(player.x)<.58 && abs(p.z)<1.5 && !g.bypass){
          // Pass a stationary observer in the open half of the slider.
          const side=player.x>0?-.55:.55
          const direction=g.leaving?1:-1
          const end=point(side,player.z+direction*.66)
          while(g.route.length && direction*(g.route[0].z-end.z)<0)g.route.shift()
          // Back off the player radius before stepping sideways across the doorway.
          const entryZ=p.z-direction*.18
          g.route.unshift(point(side,entryZ),end)
          g.bypass=end
        }else passOutside(g,player)
        g.retryAt = clock + .7
      }
      if (g.wait > (cat && distance(p,cat)<.48 ? 1.5 : .55) && g.inside && !stair && clock >= g.retryAt) {
        routeInside(g, n => (abs(n.y - h)<1.45 && distance(n,player)<((g.patio || g.returning) && n.z>0 ? .518 : .56)) ||
          (cat && abs(n.y - cat.y) < .7 && distance(n, cat) < .49) ||
          (robot && n.y < .7 && distance(n, robot) < .47) ||
          (company||guests).some(o => o !== g && o.active && abs(n.y - o.p.y) < 1.25 &&
            (distance(n,o.p) < (o.action?1.36:.66) || (o.shins && distance(n,o.shins) < .45))))
        g.retryAt = clock + .7
      }
    } else {
      g.wait = 0
      const oldY=p.y
      p.x += dx * step
      p.z += dz * step
      if (!g.leaving && (g.lounge || g.returning)) {
        // Skip stair height on the living room side and ease up onto the rug.
        p.y = p.x < -5.4 ? .021 * sm(-3.1,-3.35,p.z)
          : .03 * sm(-2.2,-2.1,p.x) * sm(-1.8,-1.9,p.z) * sm(-5.6,-5.5,p.z)
        if(!adult)g.travel += abs(g.turnRate) * dt * .16 * (1 - pivot) / g.cycle
      } else p.y = floor(p)
      if(adult && !stair && !porch)g.travel += abs(g.turnRate)*dt*.16*(1-pivot)/g.cycle
      const phase = g.travel
      const strideDistance = adult && p.z>6 ? Math.hypot(step,clamp(p.y-oldY,-step,step)) : step
      g.travel += strideDistance / (stair ? 0.53 : porch ? 0.758 : g.cycle)
      if (
        (p.z>6 ? Math.floor((phase+.11)*2)!==Math.floor((g.travel+.11)*2) : Math.floor(phase*2)!==Math.floor(g.travel*2)) &&
        g.bounds.center.distanceTo(camera.position) < 9
      )
        walkSound(p.z <= 6, world(p.x, p.y, p.z))
    }
  } else if (g.santa || g.leaving || watchingNow) {
    g.speed=0
    if(!g.action)g.travel+=abs(g.turnRate)*dt*.16/g.cycle
  } else if (g.riseAt != null) {
    const clear=!nearPlayer(g.anchor) && !(cat && abs(cat.y-p.y)<.65 && distance(cat,g.anchor)<.47)
      && !(robot && distance(robot,g.anchor)<.43)
      && !guests.some(other=>other!==g && other.active && abs(other.p.y-p.y)<1 && distance(other.p,g.anchor)<.62)
    if(clock>=g.riseAt && clear && dt>0){
      if(!g.rising){
        g.rising=true
        if(i===1 && !g.patio && !g.watch)exchange([g],15)
      }
      g.settle=max(0,g.settle-dt*(i ? .46 : .42))
      p.lerpVectors(g.anchor,seat,g.watch?(i===2?sm(0,1,g.settle):sm(.035,.455,g.settle)):sm(.09,.86,g.settle))
      p.y=g.anchor.y
    }
  } else if (g.meal?.departed && !g.returning && !g.lounge) {
    // Don't step sideways into an occupied aisle.
    const clear = !nearPlayer(g.anchor) &&
      !(cat && abs(cat.y-p.y)<.65 && distance(cat,g.anchor)<.47) &&
      !(robot && distance(robot,g.anchor)<.43) &&
      !guests.some(other => other!==g && other.active && abs(other.p.y-p.y)<1 && distance(other.p,g.anchor)<.6)
    if (clock >= g.departAt && clear) {
      // The first clear aisle starts the shared departure, even if the
      // other adult is still waiting. Never gate movement on audio.
      if (dialogueStage === 6 && dt > 0) {
        dialogueStage = 7
        exchange([guests[0]], 14)
      }
      g.settle = max(0, g.settle - dt * (i ? .36 : .395))
      p.lerpVectors(g.anchor, seat, sm(.035,.455,g.settle))
      p.y = g.anchor.y
    }
  } else if (g.settle < 1 && !g.waitingPath) {
    if (!g.anchor) g.anchor = p.clone()
    // Keep a small footprint at the knees when the root moves into the sofa.
    if (g.lounge && !g.shins) g.shins = g.patio ? point(seat.x+.5*sin(g.chairYaw),seat.z+.5*cos(g.chairYaw)) : point(1.76,seat.z)
    if (!g.settle) g.travel += (abs(g.turnRate) * dt * 0.175) / g.cycle
    const occupied = nearPlayer(seat) ||
      (cat && abs(cat.y - p.y) < .65 && distance(cat, seat) < .43) ||
      (robot && p.y < .7 && distance(robot, seat) < .41)
    if (abs(delta) < 0.15 && !occupied && (g.settle > .46 ||
        !nearPlayer({x:(g.anchor.x+seat.x)/2, y:p.y, z:(g.anchor.z+seat.z)/2})))
      g.settle = min(1, g.settle + dt * (g.lounge ? (i ? .47 : .51) : i === 2 ? 0.74 : i === 0 ? 0.39 : 0.315))
    const t = g.settle * g.settle * (3 - 2 * g.settle)
    p.lerpVectors(g.anchor, seat, g.lounge ? sm(.09,.86,g.settle) : i === 2 ? t : sm(0.035, 0.455, g.settle))
    p.y = g.anchor.y
  }
  if(g.leaving && p.z>=0)g.inside=false
  if(g.santa){
    poseSanta(g,dt,clock,frustum)
    const print=p.z>6?plantCrossing(travelBefore,g.travel):-1
    if(print>=0)printBoot(g,print,toCabin,U.tm.value)
    return
  }
  if(adult){
    const speed=next && dt>0 ? min(g.speed,(g.travel-travelBefore)*g.cycle/dt) : 0
    g.gait=T.MathUtils.damp(g.gait||0,sm(0,1.5,speed),10,dt)
    if(!next)g.speed=0
  }
  g.rest = T.MathUtils.damp(g.rest, watchingNow || (g.leaving && !next) || next && g.wait > .08 && !stair && !porch ? 1 : 0, 9, dt)
  const phase = g.settle
  const dining = i < 2 && !g.lounge && phase > 0
  const t = g.lounge ? sm(.23,.84,phase) : dining ? sm(0.49, 0.87, phase) : phase * phase * (3 - 2 * phase)
  const brace = dining ? sm(0.34, 0.62, phase) * (1 - sm(0.72, 1, phase)) : 0
  body.position.copy(p)
  body.rotation.y = g.yaw
  const center = g.bounds.center.copy(p).applyMatrix4(cabinFrame)
  center.y += 0.8
  body.visible = frustum.intersectsSphere(g.bounds)
  const period=[3.78,3.39,3.07][i]
  const breathing=clock/period+i*.37+.038*sin(clock*.73+i)
  g.breathe(g,breathing,period,body.visible && p.z>.22 && center.distanceToSquared(camera.position)<196)
  g.elapsed += dt
  const d = center.distanceTo(camera.position)
  g.voice.press.value=0
  if (g.voice && (g.talking === 27 || g.watch || !g.meal || g.meal.done || g.meal.paused)) {
    g.voice.z = g.voice.w = 0
    const level = voicePose(g)
    g.voice.x = level
    g.voice.y = max(level, g.voice.y * Math.exp(-dt * 5))
    if (g.voice.y < 0.001) g.voice.y = 0
  }
  const refill = g.meal?.seconds && (g.meal.newFood || g.meal.newWine)
  const strike=p.z>6 ? plantCrossing(travelBefore,g.travel) : -1
  g.castVisible=body.visible || shadowInView(g,frustum)
  g.shadowTime=clock
  if (strike<0 && !g.castVisible && g.talking !== 36 && g.talking !== 37 && g.talking !== 35 && g.talking !== 34 && g.talking !== 11 && g.talking !== 14 && g.talking !== 15 && g.talking !== 16 && g.talking !== 17 && !refill && (g.talking === 27 || g.watch || !g.meal || g.meal.done || g.meal.paused)) return
  const handling = d < 4 && g.meal && !g.meal.done && g.meal.t >= 0
  const interval = !body.visible ? .095 : d > 14 ? .05 : d > 9 || (g.settle === 1 && !handling) ? .032 : 0
  if (strike<0 && g.elapsed < interval) return
  const step = Math.min(.14,g.elapsed)
  g.elapsed = 0
  g.poseVersion=(g.poseVersion||0)+1
  g.mesh.geometry = d > 9 ? g.low : g.high
  const cycle = g.travel % 1
  g.walk.time =
    (dining ? cycle + (Math.ceil(cycle * 2) * 0.5 - cycle) * sm(0, 0.22, phase) : cycle) *
    g.walk.getClip().duration
  g.walk.weight = 1 - t
  g.sit.weight = t
  g.sit.time = (clock + i * 0.21) % g.sit.getClip().duration
  for (const { bone, rotation } of g.pose) bone.quaternion.copy(rotation)
  g.mixer.update(0)
  for (const { bone, rotation } of g.pose) rotation.copy(bone.quaternion)
  if (g.watch || !g.meal || g.meal.departed) {
    g.blinkIn -= step
    g.blink.value = sm(0,.075,g.blinkIn) * (1 - sm(.075,.155,g.blinkIn))
    if (g.blinkIn < 0) g.blinkIn = 2.7 + Math.random()*3.5
  }
  g.model.position.z = 0.22 * t * g.scale
  g.model.position.y = t * (seat.y - p.y - 0.51 * g.scale)
  if (dining) {
    const align = sm(0.035, 0.455, phase)
    const cushion = sm(0.8, 0.87, phase) * (1 - sm(0.87, 0.98, phase))
    g.model.position.z += (g.i ? 0.235 : 0.26) * align * (1 - t)
    g.model.position.y -= 0.027 * brace + 0.012 * cushion + 0.016 * sin(phase * PI * 9) ** 2 * (1 - align)
    // Transfer weight onto each supporting leg before lowering onto the seat.
    const sway = (i ? -1 : 1) * sin(phase * PI * 9) * sm(0,.06,phase) * (1-sm(.35,.49,phase))
    g.model.position.x = .022 * sway
    g.chest.rotateZ(-.035 * sway)
    g.chest.rotateX(0.29 * brace)
    g.head.rotateX(-0.15 * brace + 0.075 * sm(0.15, 0.39, phase) * (1 - t))
    if (g.watch || (g.meal?.departed && !g.returning)) {
      const rise = sm(.55,.83,phase) * (1-sm(.83,1,phase))
      g.meal.spine.rotateX(.25*rise)
      g.head.rotateX(-.11*rise)
      g.model.position.z += .046*rise
    }
    chairSteps(g, phase)
  } else if (g.lounge && phase) {
    const lean = sm(.04,.38,phase) * (1-sm(.48,.9,phase))
    const settle = sm(.72,.86,phase) * (1-sm(.86,1,phase))
    g.model.position.y -= .045*lean + .014*settle
    g.model.position.z += .05*lean
    g.meal.spine.rotateX(.29*lean - .095*t)
    g.chest.rotateX(.16*lean)
    g.head.rotateX(-.19*lean + .055*t)
  }
  const moving = 1 - sm(0, 0.31, phase)
  g.head.rotateY(0.52 * g.lead * moving)
  g.chest.rotateY(0.23 * g.lead * moving)
  g.chest.rotateZ(-0.022 * g.turnRate * moving)
  if(adult && !phase){
    // Counterbalance the loaded hip with the shoulders before planting the boots.
    const gait=g.gait*(1-g.rest), support=cos(2*PI*cycle)*gait
    const lean=g.turnRate*gait*.009
    g.model.position.x=lean-.007*support
    g.chest.rotateY(.028*support)
    g.chest.rotateX(.032*gait)
    g.head.rotateX(-.024*gait)
    g.head.rotateZ(.014*g.turnRate*gait)
    const swing=.041*sin(2*PI*cycle-.28)*gait
    g.swingArms[0].rotateX(swing)
    g.swingArms[1].rotateX(-swing)
  }
  if (stair || porch) climb(g, stair)
  else if (!phase && d < 10) groundStride(g)
  if(strike>=0)printBoot(g,strike,toCabin,U.tm.value)
  const u = clock + i * 2
  const glance = i < 2 && !g.talking && !g.meal?.conversing
    ? sm(.44,.91,sin(u*(i ? .79 : .68))) : 0
  g.head.rotateY((.13 - .115*glance) * sin(u * .71) * t)
  g.head.rotateX(-.026 * glance * t)
  g.chest.rotateX(.015 * sin(u * (i ? 1.63 : 1.45)) * t)
  g.chest.rotateZ(.009 * sin(u*.83) * t)
  if (g.settle === 1) {
    const reacting = i === 2 && (g.talking === 7 || g.talking === 34)
    const chatting = i < 2 && (g.meal?.conversing || guests[1].talking === 5 || guests[0].talking === 6)
    g.attention = T.MathUtils.damp(g.attention || 0, reacting || chatting ? 1 : 0, 5, step)
    if (g.attention > .001) {
      const focus = g.attention
      if (i === 2) {
        const direction = body.worldToLocal(camera.position.clone())
        const yaw = clamp(atan2(direction.x,direction.z),-.93,.93)
        g.look = T.MathUtils.damp(g.look || 0,yaw,6,step)
        g.head.rotateY(.82*g.look*focus)
        g.chest.rotateY(.18*g.look*focus)
        g.head.rotateX(-.18*focus)
      } else {
        g.head.rotateY(-.115*sin(u*.71)*focus)
        g.head.rotateX(focus*(.024*sin(3*u)+.03*g.voice.y))
        g.chest.rotateX(.026*focus)
        if (g.meal && !g.meal.done) {
          const nod = sin(2.7*u + .36*sin(u)) * focus
          g.head.rotateX(.018*nod + (i ? -.036 : .036)*focus)
          g.head.rotateZ(.021*sin(u*1.17)*focus)
          g.chest.rotateY(.017*nod)
        }
      }
    }
  }
  // Look back briefly, then yield to the existing chair and walking turns.
  if (g.talking === 14) g.farewellTime = (g.farewellTime || 0) + step
  if(g.talking===37)g.goodbyeTime=(g.goodbyeTime||0)+step
  const asking = g.talking === 12 || g.talking === 13
  if (asking) g.plateTime = (g.plateTime || 0) + step
  else g.plateTime = 0
  const glanceDown = asking && g.plateTime < .85
  const addressing = i===2 ? g.talking===37 && g.goodbyeTime<1.45 : (g.talking === 14 && g.farewellTime < 1.55) ||
    g.talking === 11 || asking || g.talking >= 25
  if (addressing || g.playerFocus > 0) {
    const focus = T.MathUtils.damp(g.playerFocus || 0, addressing ? 1 : 0, 6, step)
    g.playerFocus = focus < .001 ? 0 : focus
    const other=g.talking===35 ? company?.[3] :
      (i<2 && g.farewell && g.talking>=29 && g.talking!==36) || g.talking===32 || g.talking===33 ? guests[1-i] : null
    const view = body.worldToLocal(other ? playerView.copy(other.p).applyMatrix4(cabinFrame) : playerView.copy(camera.position))
    if(other)view.y=1.6
    if(glanceDown)view.set(0,.79,.48)
    const range = hypot(view.x,view.z)
    // Retain the previous side when the player crosses directly behind.
    let yaw = atan2(view.x,view.z)
    if (abs(yaw)>2.55 && g.playerYaw) yaw = Math.sign(g.playerYaw)*abs(yaw)
    const pitch = clamp(atan2(view.y - (1.22 + .43*(1-t)),max(.45,range)), -.19, .31)
    g.playerYaw = T.MathUtils.damp(g.playerYaw || 0,clamp(yaw,-1.08,1.08),5,step)
    g.playerPitch = T.MathUtils.damp(g.playerPitch || 0,pitch,6,step)
    g.chest.rotateY(.2*g.playerYaw*focus)
    if (g.talking === 27 || g.talking>=28) {
      g.chest.rotateX(.045*focus)
      g.head.rotateY(.075*focus*sin(u*7.2))
    }
    g.head.rotateY((.8*g.playerYaw-.13*sin(u*.71)*t)*focus)
    g.head.rotateX((-.78*g.playerPitch+.022*sin(u*3.1))*focus)
    g.head.rotateZ(.026*sin(u*1.8)*focus)
    g.mesh.userData.gaze.value.set(.0013*clamp(yaw-g.playerYaw*.8,-1,1),
      .0022*g.playerPitch).multiplyScalar(g.playerFocus)
  }
  if ((g.talking === 27 || g.watch || !g.meal || g.meal.done || g.meal.paused) && g.voice?.y) {
    const emphasis = g.voice.y
    g.head.rotateX(0.052 * emphasis * sin(u * 5.2))
    g.head.rotateY((i === 0 ? -1 : 1) * 0.075 * emphasis * (1 - t))
    g.chest.rotateX(0.037 * emphasis)
    g.arm.rotateX(-0.11 * emphasis * t)
  }
  if (g.lounge && t) {
    const ease = sm(.25,.91,phase), side = i ? 1 : -1
    g.chest.rotateZ(.028 * ease * sin(u * .41))
    g.head.rotateY(side * .34 * glance * ease)
    g.head.rotateZ(.035 * ease * sin(u * .53))
  }
  if(g.patio && t){
    const partner=guests[1-i]
    const speaking=g.talking===16 || g.talking===17
    const listening=partner.talking===16 || partner.talking===17
    const yaw=wrap(atan2(partner.p.x-p.x,partner.p.z-p.z)-g.yaw)
    const attention=clamp(yaw,-1.05,1.05)*(speaking ? 1 : listening ? .76 : 0)
    g.patioLook=T.MathUtils.damp(g.patioLook||0,attention,4.5,step)
    const focus=g.patioLook*t
    g.head.rotateY(.74*focus)
    g.chest.rotateY(.26*focus)
    g.head.rotateZ(.037*focus*sin(u*2.1))
    g.mesh.userData.gaze.value.x=.00085*focus
    const chill=sm(.75,1,sin(u*.48))*t
    g.chest.rotateX(t*.013*sin(2*PI*breathing)+.062*chill)
    g.head.rotateX(.037*chill)
    g.chest.rotateY(.025*t*sin(u*.37))
  }
  if (g.lounge && phase) sofaPose(g,phase)
  // Follow actual playback, not the time the exchange entered the queue.
  const speakingAtLanding = g.watch !== 'return' && (g.talking === 23 || g.talking === 24)
  if (speakingAtLanding || g.landingLook || g.landingPitch) {
    const target = i === 2 ? company?.[3]?.p : guests[2].p
    const looking = speakingAtLanding && target
    const yaw = looking ? clamp(wrap(atan2(target.x-p.x,target.z-p.z)-g.yaw),-1.17,1.17) : 0
    const pitch = looking ? (i === 2 ? -.065 : .19) : 0
    const ease = (from,to) => {
      const value=T.MathUtils.damp(from || 0,to,6,Math.min(step,.08))
      return abs(value)<.0001 ? 0 : value
    }
    const focus = g.landingLook = ease(g.landingLook,yaw)
    g.landingPitch = ease(g.landingPitch,pitch)
    g.chest.rotateY(.32*focus)
    g.head.rotateY(.68*focus)
    g.head.rotateX(g.landingPitch)
    g.mesh.userData.gaze.value.x=.00085*focus
  }
  if(g.tap){
    const reach=sm(0,.67,g.tap)*(1-sm(.76,1.34,g.tap))
    g.chest.rotateX(.16*reach)
    g.head.rotateX(.21*reach)
    const arm=g.meal.arms[1].joints
    const a=arm[0].getWorldPosition(new T.Vector3())
    const b=arm[1].getWorldPosition(new T.Vector3())
    const c=arm[2].getWorldPosition(new T.Vector3())
    // Approach the sloped rim from above, leaving room for the fingers.
    const wrist=world(3.90,1.26-.061*sm(.5,.68,g.tap),-.86)
    const pole=b.clone().sub(a).normalize().lerp(new T.Vector3(-.42,-1,-.24).transformDirection(body.matrixWorld),reach)
    const q=arm[2].getWorldQuaternion(new T.Quaternion())
    const palm=body.getWorldQuaternion(new T.Quaternion()).multiply(new T.Quaternion().setFromEuler(new T.Euler(PI/2,0,0)))
    plant(arm,c.clone().lerp(wrist,reach),pole,a,b,c,a.distanceTo(b),b.distanceTo(c),q.slerp(palm,reach))
  }
  if(watchingNow){
    g.head.rotateY(.09*sin(u*.89)*g.rest)
    g.head.rotateX((.08+.045*sin(u*2.5))*g.rest)
    g.chest.rotateX(.022*sin(u*1.75)*g.rest)
    g.chest.rotateZ(.028*sin(u*.83)*g.rest)
  }
  const returningFromParty = party.replying || (party.state==='LEAVING' && !party.exited)
  if (!g.watch && g.meal && !g.meal.departed && !returningFromParty) dine(g,step,plant)
}
export function bottleDiscarded() {
  if (requested) queueDisposal(guests?.[0], performance.now()/1000)
}

function finishedSeconds(g) {
  const m=g.meal
  return m?.secondPlate && m.done && !m.newWine && !m.paused && !m.conversing && g.talking == null
}

export let firstDinnerFinished = false
let titleAnimation
async function showEndTitle(visit){
  const art=document.getElementById('endTitle')
  try { await art.decode() } catch { return }
  if(guests!==visit || dialogueStage!==21)return
  titleAnimation=art.animate([
    {opacity:0,offset:0,easing:'ease-in-out'},
    {opacity:1,offset:.2},
    {opacity:1,offset:.8,easing:'ease-in-out'},
    {opacity:0,offset:1}
  ],10000)
}

export function advanceFamily(dt, player, h, slide, cat, robot) {
  updateBootprints(U.tm.value,camera.position)
  if (!requested || !guests) return false
  const arrival=party.spawn(initialGuests[0],player)
  if(arrival)company=[...guests,arrival]
  if (boyContact && (h < 3 || distance(player, guests[2].p) > 0.67)) boyContact = false
  clock += dt
  camera.updateMatrixWorld()
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  if(company){
    party.tick(dt,guests,visitRoute,frustum,player,h,cat,robot)
    const santa=company[3]
    if(!santa.active)company=null
    else {
      if(santa.delay>0){
        santa.delay-=dt
        poseSanta(santa,dt,clock,frustum)
      }else update(santa,min(.04,dt),player,h,slide,cat,robot)
    }
  }
  setGuestCasters(company||guests)
  for (const g of guests){
    if(g.gone)continue
    if(g.farewell)walkHome(g)
    else if(company||g.watch)audience(g,dt)
    update(g, min(0.04, dt), player, h, slide, cat, robot)
  }
  if (dialogueStage === 0 && guests[0].active && guests[0].p.z <= 0) {
    dialogueStage = 1
    exchange(guests, 0)
  }
  if (dialogueStage === 1 && guests[0].settle === 1 && guests[1].settle === 1) {
    dialogueStage = 2
    Promise.resolve(exchange(guests, 2)).then(() => {if(guests[0]===man)guests.slice(0,2).forEach(startDining)})
    // Reserve the next queue slot before TV reactions can intervene.
    exchange([guests[2]],34)
  }
  const [man,woman,boy] = guests
  advanceEvening(man,woman,dt)
  if (man.meal?.done && woman.meal?.done) firstDinnerFinished=true
  const meal = man.meal
  if(dialogueStage>=12){
    departure()
    if(dialogueStage===20)for(const g of guests){
      if(!g.gone && g.p.z>32 && !g.body.visible && g.bounds.center.distanceToSquared(camera.position)>225){
        g.gone=true
        g.active=g.castVisible=false
        g.breathe(g,0,1,false)
      }
    }
    if(dialogueStage===20 && guests.every(g=>g.gone)){
      dialogueStage=21
      showEndTitle(guests)
    }
    return guests.some(g=>g.active && abs(g.p.z)<1.9 && abs(g.p.x)<1.5)
  }
  playDisposal(man, exchange)
  if (meal?.paused === 'second' && !meal.secondBitePlayed) {
    meal.secondBitePlayed = meal.conversing = true
    Promise.resolve(exchange([man], 10)).finally(() => {
      meal.paused = meal.conversing = false
      man.voice.set(0, 0, 0, 0)
    })
  }
  if (woman.meal?.paused === 'middle' && meal?.paused === 'middle' && !woman.meal.midPlayed) {
    const pair = [woman, man]
    for (const g of pair) g.meal.midPlayed = g.meal.conversing = true
    Promise.resolve(exchange(pair, 8)).finally(() => {
      for (const g of pair) {
        g.meal.paused = g.meal.conversing = false
        g.voice.set(0, 0, 0, 0)
      }
    })
  }
  if (dialogueStage >= 2 && dialogueStage <= 5) requestSeconds(guests,clock)
  if (dialogueStage === 2 && woman.meal?.done) {
    dialogueStage = 3
    Promise.resolve(exchange([woman],5)).then(() => { if(guests[1]===woman)dialogueStage = 4 })
  }
  if (dialogueStage === 4 && man.meal?.done) {
    dialogueStage = 5
    Promise.resolve(exchange([man],6)).then(()=>{ if(guests[0]===man) man.meal.seconds = woman.meal.seconds = true })
  }
  if (dialogueStage === 5 && finishedSeconds(man) && finishedSeconds(woman) && !servingGuest()) {
    dialogueStage = 6
    man.meal.departed = woman.meal.departed = true
    woman.departAt = clock
    man.departAt = clock + 1.7
  }
  if(dialogueStage===7 && man.lounge && woman.lounge && man.settle===1 && woman.settle===1){
    sofaTime ??= clock
    if(clock-sofaTime>=2){
      dialogueStage=8
      woman.riseAt=clock
      man.riseAt=clock+2.15
    }
  }
  if(dialogueStage===8 && man.patio && woman.patio && man.settle===1 && woman.settle===1){
    dialogueStage=9
    // Both lines occupy one queue slot. Only the audio end event releases
    // the pair, and an old visit cannot move the newly reset characters.
    Promise.resolve(exchange([woman,man],16)).then(()=>{
      if(dialogueStage!==9 || guests[0]!==man || guests[1]!==woman)return
      dialogueStage=10
      man.riseAt=clock
      woman.riseAt=clock+.58
    })
  }
  if(dialogueStage===10){
    // Fire on the same doorway crossing as the troll countdown, before seating.
    if(!patioAsked && man.returning && woman.returning && man.active && woman.active &&
       man.p.z<=-.42 && woman.p.z<=-.42){
      patioAsked=true
      for(const guest of [man,woman]){
        const i=guest.i
        // Separate queue entries let a pour cancel just the pending speaker.
        const needsWine=()=>guests[i]===guest && guest.active && !guest.watch &&
          guestGlassEmpty(i) && !wineExhausted()
        if(needsWine())exchange([guest],25+i,needsWine)
      }
    }
    for(const guest of [man,woman]){
      if(!guest.watch && guest.returning && guest.settle===1 && guest.meal.departed)resumeWine(guest.meal)
    }
    if(man.meal?.wineOnly && woman.meal?.wineOnly)dialogueStage=11
  }
  // Undefined on first sitting, then react only to a falling power edge.
  if (dialogueStage === 11 && party.exited && !party.replying) {
    requestWine ??= wineDialogue(exchange, guestGlassEmpty, wineExhausted, actor=>{
      if(guests[0]===actor)dialogueStage=12
    })
    requestWine(guests, clock)
  }
  if (boy.settle === 1) {
    if (!television.on && boy.tvOn !== false && !boy.pendingTV && clock >= (boy.nextTV || 0)) {
      boy.pendingTV = true
      Promise.resolve(exchange([boy],7,()=>!television.on)).finally(()=>{
        boy.pendingTV = false
        boy.nextTV = clock + 20
      })
    }
    boy.tvOn = television.on
  }
  return (company||guests).some((g) => g.active && abs(g.p.z) < 1.9 && abs(g.p.x) < 1.5)
}

export function endVisit(){
  titleAnimation?.cancel()
  titleAnimation=undefined
  party.dispose()
  company=null
  requested=boyContact=false
  dialogueStage=22
  setGuestCasters(null)
  for(const g of guests || []){
    g.active=g.body.visible=g.castVisible=false
    g.gone=true
    g.breathe(g,0,1,false)
    if(g.meal)leaveSetting(g.meal)
  }
  // Invalidate continuation checks on outstanding guest conversations.
  guests=guests?.map(g=>({...g}))
}
export function resetFamily(){
  titleAnimation?.cancel()
  titleAnimation=undefined
  party.dispose()
  party=christmasVisit()
  company=null
  setGuestCasters(null)
  requested=boyContact=firstDinnerFinished=false
  patioAsked=false
  requestWine=undefined
  requestSeconds=servingDialogue(exchange)
  sofaTime=undefined
  clock=dialogueStage=retries=0
  if(!initialGuests)return
  guests=initialGuests.map((base,i)=>{
    const g=guests[i]
    if(g.meal){
      g.meal.morsel.removeFromParent()
      g.meal.morsel.material.dispose()
    }
    g.breathe(g,0,1,false)
    g.body.visible=false
    g.model.position.setScalar(0)
    g.mixer.stopAllAction()
    g.mesh.skeleton.pose()
    g.walk.reset().setEffectiveWeight(1).play()
    g.sit.reset().setEffectiveWeight(0).play()
    g.mixer.setTime(0)
    g.voice.press.value=0
    g.voice.setScalar(0)
    g.mesh.userData.gaze.value.set(0,0)
    g.blink.value=0
    return {...base,p:base.p.clone(),route:base.route.map(pt=>pt.clone()),
      pose:base.pose.map(({bone})=>({bone,rotation:bone.quaternion.clone()})),
      stance:base.legs.map(()=>({anchor:new T.Vector3(),cycle:-1}))}
  })
  if(DEBUG)window.family=guests
}
