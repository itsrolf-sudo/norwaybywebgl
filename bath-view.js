import {installSpa, outsideSlide, resetSpa} from './badestamp.js'
import { crystal } from './crystal.js'
import { installSauna, saunaView, inSauna, doorOffset } from './sauna.js'
import * as T from 'three'
import { V, U, near, scene } from './main.js'
import { Batch, wood, metal, C, S, world, local, cabinFrame, clamp } from './geo.js'
import { mirrorX, mirrorY, mirrorZ, mirrorWidth, mirrorHeight, doorZ } from './bathroom.js'

let door,
  room,
  mirror,
  opening = 0,
  amount = 0
const probe = new T.PerspectiveCamera()
const frustum = new T.Frustum(),
  clip = new T.Matrix4(),
  last = V(0, 0, 0)
const portal = new T.Box3().setFromPoints([
  world(4.85, 0, doorZ - 0.55),
  world(5.12, 2.34, doorZ + 0.55),
  world(4.85, 0, doorZ + 0.55),
  world(5.12, 2.34, doorZ - 0.55),
])
const rearPortal = new T.Box3().setFromPoints([
  world(7.9,0,-15.31),world(9.01,2.26,-15.04),
  world(7.9,0,-15.04),world(9.01,2.26,-15.31),
])
const panel = new T.Box3().setFromPoints([
  world(mirrorX, mirrorY - mirrorHeight / 2, mirrorZ - mirrorWidth / 2),
  world(mirrorX, mirrorY + mirrorHeight / 2, mirrorZ + mirrorWidth / 2),
])
let lastCat = false,
  reflection,
  previousDusk = -1, previousHeat = -1,
  previousAmount = -1,
  lastRefresh = -1

export const inBath = (p) => p.x >= 4.99 && p.x < 9.32 && p.z < -10.25 && p.z > -15.15
export const blockedByDoor = (p) =>
  Math.abs(p.x - 4.98) < 0.242 && Math.abs(p.z - doorZ + amount * 1.145) < 0.751
export function slideBath(p, dt, cat) {
  const sense = (v, d) => v && v.z < -10.26 && Math.abs(v.x - 4.98) < d && Math.abs(v.z - doorZ) < 0.87
  const open = sense(p, 1.61) || sense(cat, 0.97)
  opening = clamp(opening + dt * (open ? 2.12 : -1.41))
  amount = opening * opening * (3 - 2 * opening)
  U.doorPose.value.w=doorZ-amount*1.145
  door.position.set(S * amount * 1.145, 0, -C * amount * 1.145)
}

export function fitBath(g, material, index, trimIndex) {
  room = new T.Group()
  near.add(room)
  const shell = new T.BufferGeometry()
  for (const name in g.attributes) shell.setAttribute(name, g.attributes[name])
  shell.setIndex(new T.BufferAttribute(index, 1))
  shell.boundingSphere = new T.Sphere(world(7.15, 1.35, -12.7), 3.58)
  const interior = new T.Mesh(shell, material)
  interior.renderOrder = -1
  room.add(interior)
  // The doorway and pocket lining remain visible with the room hidden.
  const trim = new T.BufferGeometry()
  for (const name in g.attributes) trim.setAttribute(name, g.attributes[name])
  trim.setIndex(new T.BufferAttribute(trimIndex, 1))
  trim.boundingSphere = new T.Sphere(world(4.98, 1.36, -12.71), 2.93)
  const lining = new T.Mesh(trim, material)
  near.add(lining)
  // The door has separate transforms so it can slide without re-baking the room.
  const leaf = new Batch(cabinFrame)
  leaf.panels = []
  leaf.box(4.99, 1.132, doorZ, 0.052, 2.254, 1.081, 0x6c432e, wood)
  for (const side of [-1, 1]) {
    for (let j = -7; j <= 7; j++)
      leaf.box(4.99 + 0.029 * side, 1.132, doorZ + j * 0.071, 0.009, 2.211, 0.069, 0x895436, wood)
    leaf.box(4.99 + 0.035 * side, 1.12, doorZ + 0.39, 0.006, 0.298, 0.064, 0x201d1a, metal)
    for (const y of [1.011, 1.229])
      leaf.box(4.99 + 0.044 * side, y, doorZ + 0.39, 0.021, 0.012, 0.015, 0xbb8a56, metal)
    leaf.box(4.99 + 0.053 * side, 1.12, doorZ + 0.39, 0.012, 0.265, 0.014, 0xc08d54, metal, null, 0.003)
  }
  door = leaf.emit(material)
  door.userData.liveShadow=true
  const count = door.geometry.attributes.position.count
  const light = new T.BufferAttribute(new Float32Array(3 * count), 3)
  for (let i = 0; i < count; i++) light.setXYZ(i, 0.34, 0, 0.94)
  door.geometry.setAttribute('circuit', new T.BufferAttribute(new Uint8Array(count), 1))
  door.geometry.setAttribute('baked', light)
  // Two planes with low-iron edge tint and glancing reflections of the downlights.
  const glass = new T.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `
   varying vec2 edgeUV;
   varying vec3 p,n;
   void main(){edgeUV=uv;p=(modelMatrix*vec4(position,1.)).xyz;
     n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `${crystal}
   uniform vec3 skyRatio;
   varying vec2 edgeUV;
   varying vec3 p,n;
   void main(){
     vec3 v=normalize(cameraPosition-p),r=reflect(-v,n);
     vec3 normal=faceforward(normalize(n),-v,normalize(n));
     vec3 through=refract(-v,normal,1./1.52);
     float f=glassF(abs(dot(normal,v)));
     // Optical path through 10 mm low-iron glazing, with a polished bevel.
     float path=.01/max(.2,abs(dot(through,normal)));
     vec2 border=min(edgeUV,1.-edgeUV);
     vec2 px=max(vec2(.0001),fwidth(edgeUV));
     float rim=1.-smoothstep(.0006,.002+px.x,min(border.x,border.y));
     vec3 c=vec3(.11,.084,.06)+skyRatio*vec3(.12,.206,.234);
     if(r.y>0.){
       vec3 t=p+through*path+r*((2.65-p.y)/r.y)-vec3(6.32,0.,-19.6);
       vec2 q=vec2(dot(t.xz,vec2(.924909,.380188)),dot(t.xz,vec2(-.380188,.924909)));
       vec2 d=q-vec2(7.26,-12.68);
       d-=clamp(round(d/vec2(1.32,1.53)),-1.,1.)*vec2(1.32,1.53);
       c+=vec3(3.,1.72,.65)*(1.-smoothstep(.034,.114,length(d)));
     }
     c=mix(c,vec3(.16,.29,.267)+.36*c,.64*rim);
     gl_FragColor=vec4(c,clamp(.036+1.32*path+.62*f+.21*rim,0.,.9));
   }`,
  })
  for (const [x, z, w, r] of [
    [6.72, -14.055, 1.95, Math.PI / 2],
    [6.426, -13.08, 0.588, 0],
  ]) {
    const pane = new T.Mesh(new T.PlaneGeometry(w, 2.18), glass)
    pane.position.copy(world(x, 1.1, z))
    pane.quaternion.setFromRotationMatrix(cabinFrame)
    pane.rotateY(r)
    room.add(pane)
  }
  // Only lodge surfaces, glazing and companion can appear in the reflection.
  near.traverse((obj) => {
    if (obj.material === material) obj.layers.enable(2)
  })
  for (const mesh of [door, lining, ...room.children]) mesh.layers.enable(1)
  probe.layers.set(1)
  probe.quaternion.setFromRotationMatrix(cabinFrame)
  probe.rotateY(Math.PI / 2)
  reflection = new T.WebGLRenderTarget(576, 270, { type: T.HalfFloatType })
  mirror = new T.Mesh(
    new T.PlaneGeometry(mirrorWidth, mirrorHeight),
    new T.ShaderMaterial({
      uniforms: { roomMap: { value: reflection.texture } },
      vertexShader: `varying vec2 st; void main(){st=vec2(1.-uv.x,uv.y);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 st; uniform sampler2D roomMap;
     void main(){
       vec2 edge=min(st,1.-st)*vec2(2.454,1.148);
       float bevel=1.-smoothstep(.001,.005+fwidth(edge.x),min(edge.x,edge.y));
       vec3 reflection=texture(roomMap,st).rgb;
       gl_FragColor=vec4(reflection*vec3(.914,.935,.929)*(1.-.17*bevel)+vec3(.069,.057,.04)*bevel,1.);
     }`,
    }),
  )
  mirror.position.copy(world(mirrorX, mirrorY, mirrorZ))
  mirror.quaternion.setFromRotationMatrix(cabinFrame)
  mirror.rotateY(-Math.PI / 2)
  mirror.layers.enable(3)
  room.add(mirror)
  installSauna()
  installSpa(material,room)
}

export function bathShadow() {
  if (room) room.visible = true
}
// When the pocket door seals the room, skip the terrain, forest and
// remaining cabin batches. Layer 3 adds the glass only for the main view.
export function renderCabin(renderer, camera, t, pet) {
  const mask = camera.layers.mask
  bathView(renderer, camera, t, pet)
  if (room.visible && amount === 0 && !showWindow && !outsideSlide) {
    camera.layers.set(1)
    camera.layers.enable(3)
  }
  // Preserve accumulated transparent coverage where the depth buffer stays clear.
  const alpha = renderer.getClearAlpha()
  renderer.setClearAlpha(0)
  try {
    renderer.render(scene, camera)
  } finally {
    renderer.setClearAlpha(alpha)
    camera.layers.mask = mask
  }
}
let showWindow, previousSlide, previousRear
function bathView(renderer, camera, t, pet) {
  const eye = camera.position
  const p = local(eye.x, eye.y, eye.z)
  const inside = inBath(p) || inSauna(p)
  showWindow = saunaView(p,camera,amount)
  room.visible = false
  const rearView = outsideSlide>0 && p.z < -15.12 && p.z > -29
  if (!inside && !rearView && (amount === 0 || p.x > 5 || p.z > -9.8 || p.z < -16.55 || p.y > 2.85)) return
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  if (!inside && !frustum.intersectsBox(rearView ? rearPortal : portal)) return
  room.visible = true
  if (!frustum.intersectsBox(panel) || p.x >= mirrorX) return
  // A static observer can reuse the image until the door or cat moves.
  const cat = !!pet && pet.p.x > (amount > 0 ? 3.3 : 4.9) && pet.p.z < -10
  if (
    lastCat === cat && Math.abs(previousDusk-U.dusk.value)<.008 &&
    Math.abs(previousHeat-U.saunaPlume.value.w)<.052 &&
    (!previousHeat || t-lastRefresh<.12) &&
    previousRear === outsideSlide && previousSlide === doorOffset && previousAmount === amount &&
    last.distanceToSquared(eye) < 0.000001 &&
    (!cat || t - lastRefresh < 0.06)
  )
    return
  previousDusk=U.dusk.value
  previousHeat=U.saunaPlume.value.w
  lastCat = cat
  probe.layers.set(1)
  if (amount > 0) probe.layers.enable(2)
  last.copy(eye)
  lastRefresh = t
  previousRear = outsideSlide
  previousSlide = doorOffset
  previousAmount = amount
  // Off-axis projection through the four edges of the mirror. The near
  // plane clips everything behind the silvering, including the exterior.
  const d = mirrorX - p.x,
    u = p.z - mirrorZ,
    v = mirrorY - p.y
  probe.position.copy(world(mirrorX + d, p.y, p.z))
  probe.projectionMatrix.makePerspective(
    u - mirrorWidth / 2,
    u + mirrorWidth / 2,
    v + mirrorHeight / 2,
    v - mirrorHeight / 2,
    d,
    25,
  )
  probe.projectionMatrixInverse.copy(probe.projectionMatrix).invert()
  if (!renderer.extensions.has('EXT_color_buffer_float')) reflection.texture.type = T.UnsignedByteType
  const old = renderer.getRenderTarget(),
    wasVisible = pet?.rig.visible
  if (pet) pet.rig.visible = cat
  U.eye.value = probe.position
  renderer.setRenderTarget(reflection)
  renderer.render(scene, probe)
  renderer.setRenderTarget(old)
  U.eye.value = eye
  if (pet) pet.rig.visible = wasVisible
}

export function resetBath(){
  resetSpa()
  opening=amount=0
  door.position.set(0,0,0)
  lastRefresh=previousAmount=-1
}
