import {guestUniforms, renderGuestShadows, loseGuestAtlas} from './guest-shadows.js'
import { evening, morning, sunrise, illuminate, sunDirection } from './evening.js'
import { updateVision } from './wine-vision.js'
import { counterDinner, dinnerAtlas } from './dinner.js'
import {valleyFlock} from "./valley-flock.js"
import { printMasks } from './gift-paper.js'
import * as T from 'three'
import { sky, cloudmap, mountain, mountainVert, ocean, air, finish, blur, worldVert } from './shaders.js'
let seed = 95753
export const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
const canvas = document.getElementById('view'),
  loading = document.getElementById('loading')
if (
  !canvas.getContext('webgl2', {
    powerPreference: 'high-performance',
    antialias: false,
    alpha: false,
    preserveDrawingBuffer: DEBUG,
  })
) {
  document.getElementById('loadtext').textContent =
    'Enable WebGL 2 and hardware acceleration to enter'
  throw new Error('WebGL 2 unavailable')
}
export const gl = new T.WebGLRenderer({
  canvas,
  antialias: false,
  alpha: false,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: DEBUG,
})
const ctx = gl.getContext(),
  dbg = ctx.getExtension('WEBGL_debug_renderer_info'),
  software = dbg && /swiftshader|llvmpipe/i.test(ctx.getParameter(dbg.UNMASKED_RENDERER_WEBGL))
const format = ctx.getExtension('EXT_color_buffer_float') ? T.HalfFloatType : T.UnsignedByteType
export const scene = new T.Scene(),
  near = new T.Group(),
  distant = new T.Scene(),
  camera = new T.PerspectiveCamera(48, 1, 0.055, 16500)
camera.rotation.order = 'YXZ'
camera.rotation.x = 0.041
camera.position.set(0, 2.45, 0)
const sun = V(-0.52, 0.322, -1).normalize()
const light = new T.OrthographicCamera(-43, 43, 26, -26, 3, 156)
light.position
  .copy(sun)
  .multiplyScalar(95)
  .add(V(3, 0, -15))
light.lookAt(3, 0, -15)
light.updateMatrixWorld()
function target(w, h, z = false, type = format) {
  let t = new T.WebGLRenderTarget(w, h, { type, depthBuffer: z })
  if (z) t.depthTexture = new T.DepthTexture(w, h, T.UnsignedIntType)
  return t
}
// Two rolling R8 + D16 tiles fit inside the original RGBA8 + D24/32
// allocation. Retain the full sunward caster range, but end just past
// the receivers (61 m / 24 m behind the anchor). D16 resolves 2.33 mm
// on the landscape and 1.77 mm in the close projection.
const shadowSize = Math.min(software ? 1536 : 3072, gl.capabilities.maxTextureSize >> 1)
const shadows = new T.WebGLRenderTarget(shadowSize, 2*shadowSize, {
  format: T.RedFormat, depthTexture: new T.DepthTexture(shadowSize, 2*shadowSize, T.UnsignedShortType),
})
shadows.scissorTest = true
shadows.depthTexture.compareFunction = T.LessEqualCompare
shadows.depthTexture.minFilter = shadows.depthTexture.magFilter = T.LinearFilter
const img = target(1, 1, true),
  weather = target(384, 384, false, T.UnsignedByteType),
  atmo = target(1, 1),
  mist = target(1, 1),
  comp = target(1, 1),
  glow = target(1, 1),
  glow2 = target(1, 1)
export const U = {}
export function add(params) {
  for (let k in params) U[k] = { value: params[k] }
}
add({
  tm: 0, weatherTime: 0,
  guidance: V(),
  utensilEnds: Array.from({length:8},()=>V(0,-10,0)),
  taskTarget: new T.Vector4(0,0,0,0), taskScale: V(),
  servingCue: 0, glassCues: V(),
  wineVision: new T.Vector4(),
  wineOptics: new T.Vector4(),
  saunaPlume: new T.Vector4(),
  focusPoint: new T.Vector4(0,0,0,0), focusScale: V(),
  mealState: 0,
  pigTaken: 0, loafTaken: 0, lunchBase: V(.316,3.581,-7.838),
  robotPose: V(.59,-10.55,1),
  roomLights: new T.Vector2(1, 1), // Living room, kitchen
  seatPressure: new T.Vector2(),
  tapAngles: V(0,0,0),
  // Cabin-local sliding offsets, fridge hinge axes and appliance travel.
  doorPose: new T.Vector4(0,1,0,-10.9),
  fittings: new T.Vector2(),
  solar: sun,
  diskDir: V(), moonDir: V(-.381,.373,-1).normalize(),
  skyRatio: V(), zenith: V(), horizonLight: V(), afterglow: V(),
  sunTint: V(), dusk: 0, sunPower: 1, penumbra: 0,
  catJoints: Array.from({ length: 6 }, () => V(0, -100, 0)),
  inv: new T.Matrix4(),
  viewRay: new T.Matrix3(),
  skyHistory: new T.Matrix3(),
  eye: camera.position,
  res: new T.Vector2(),
  noise3: null,
  detail: null,
  chart: null,
  weather: weather.texture,
  smat: new T.Matrix4().multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse),
  priorMatrix: new T.Matrix4(), shadowPair: new T.Vector2(0,1),
  shadowTex: shadows.depthTexture,
  focusShadow: 0,
  shadowStep: 86/shadowSize,
  shadowRise: 52/shadowSize,
  ...guestUniforms(shadows.depthTexture),
  trollWake: new T.Vector4(),
  trollDepth: shadows.depthTexture, trollMatrix: new T.Matrix4(), trollScale:1, trollFade:0,
  mooseShade: 0, hoofContact: Array.from({length:4},()=>new T.Vector4(0,0,0,0)),
  stagDepth: shadows.depthTexture,
  stagMatrix: new T.Matrix4().makeTranslation(10, 0, 0).multiply(new T.Matrix4().makeScale(0,0,0)),
  hdr: img.texture,
  zbuf: img.depthTexture,
  skymap: atmo.texture,
  airmap: mist.texture,
  frame: comp.texture,
  blurTex: glow.texture,
  halo: glow2.texture,
  skySteps: 48,
  fogSteps: 36,
  passID: 0,
  expGain: 1,
  exterior: 1,
  gradeExterior: 1,
})
illuminate(U,0)
export function mat(vert, frag, extra = {}) {
  return new T.ShaderMaterial({ vertexShader: vert, fragmentShader: frag, uniforms: U, ...extra })
}
let quad = new T.Mesh(new T.PlaneGeometry(2, 2)),
  flat = new T.OrthographicCamera(-1, 1, 1, -1, 0, 2)
const pass = (frag) =>
  mat('varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}', frag, {
    depthTest: false,
    depthWrite: false,
  })
const cm = pass(cloudmap),
  sk = pass(sky),
  ao = pass(air),
  bl = pass(blur),
  out = pass(finish)
function screen(m, t, id = 0) {
  U.frame.value = t === comp ? null : comp.texture
  U.blurTex.value = t === glow ? null : glow.texture
  quad.material = m
  U.passID.value = id
  gl.setRenderTarget(t)
  gl.render(quad, flat)
}
let weatherStart = 0
let weatherDirty = false
let scale = 1,
  ratio = 1,
  cacheTime = -1,
  cachePhase = -1,
  pendingSize = true,
  viewportWidth = 0, viewportHeight = 0,
  cacheRotation = new T.Quaternion(),
  cachePos = V()
const prepareSize = () => {
  cacheTime = -1
  const w = innerWidth,
    h = innerHeight
  viewportWidth = w
  viewportHeight = h
  ratio =
    Math.min(devicePixelRatio, Math.sqrt((software && !DEBUG ? 940000 : 2560000) / (w * h))) * scale
  camera.aspect = w / h
  camera.fov = Math.min(82, Math.max(46, (2 * Math.atan(0.79 / camera.aspect) * 180) / Math.PI))
  camera.updateProjectionMatrix()
  let x = Math.max(16, Math.round(w * ratio)),
    y = Math.max(16, Math.round(h * ratio))
  img.setSize(x, y)
  comp.setSize(x, y)
  U.res.value.set(x, y)
  let s = scale < 0.76 ? 0.51 : scale < 0.9 ? 0.614 : 0.74
  atmo.setSize(Math.ceil(x * s), Math.ceil(y * s))
  mist.setSize(Math.ceil(x * 0.5), Math.ceil(y * 0.5))
  U.skySteps.value = scale < 0.76 ? 28 : 48
  U.fogSteps.value = scale < 0.76 ? 19 : 34
  for (let m of [glow, glow2]) m.setSize(Math.ceil(x * 0.25), Math.ceil(y * 0.25))
}
// Changing canvas.width (even to itself) destroys the browser's front image.
const resize = () => { pendingSize = true }
addEventListener('resize', resize)
let recovering = false, rebuildCaptures
canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault()
  recovering = true
  // Detach Three's old framebuffer disposal handlers while the context is
  // lost. A later setSize must never delete handles from the previous context.
  loseGuestAtlas()
  for (const rt of [img, comp, mist, atmo, glow, glow2, weather, shadows]) rt.dispose()
})
canvas.addEventListener('webglcontextrestored', () => {
  recovering = true
  resize()
})
function paused() {
  return document.hidden || innerWidth <= 0 || innerHeight <= 0 || ctx.isContextLost()
}
const read = async (n) =>
  new Uint8Array(
    await new Response(
      (await fetch(resources[n])).body.pipeThrough(new DecompressionStream('gzip')),
    ).arrayBuffer(),
  )
async function tex(n, tile = false) {
  let a = await new T.TextureLoader().loadAsync(resources[n])
  a.flipY = false
  a.anisotropy = 4
  if (tile) a.wrapS = a.wrapT = T.RepeatWrapping
  return a
}
let elevations
function terrain() {
  const mountains = mat(mountainVert, mountain, { side: T.FrontSide })
  // Same neighbourhood on both sides of tile boundaries and at both
  // resolutions. Reuse the plane's existing normal buffer for the slope.
  const elevation=(x,z)=>elevations[z*513+x]*.1
  const stride=(x,z)=>Math.max(Math.abs(z-4),Math.abs(x-3.5))>2.55?2:1
  for (let iz = 0; iz < 8; iz++)
    for (let ix = 0; ix < 8; ix++) {
      let lod = stride(ix,iz),
        n = 64 / lod
      let g = new T.PlaneGeometry(2100, 2100, n, n).rotateX(-Math.PI / 2)
      let pos = g.attributes.position
      const normal=g.attributes.normal
      for (let j = 0; j <= n; j++)
        for (let i = 0; i <= n; i++) {
          const x=ix*64+i*lod,z=iz*64+j*lod,k=i+j*(n+1)
          const west=elevation(Math.max(0,x-1),z),east=elevation(Math.min(512,x+1),z)
          const north=elevation(x,Math.max(0,z-1)),south=elevation(x,Math.min(512,z+1))
          const dx=(east-west)/65.625,dz=(south-north)/65.625
          const up=1/Math.sqrt(1+dx*dx+dz*dz)
          normal.setXYZ(k,-dx*up,up,-dz*up)
          let h=elevation(x,z)
          // Fit fine edge vertices exactly onto the coarse neighbour's
          // edge. This also prevents hairline light leaks in reflections.
          if((x&1) && ((j===0 && stride(ix,iz-1)>1) || (j===n && stride(ix,iz+1)>1)))
            h=(west+east)*.5
          if((z&1) && ((i===0 && stride(ix-1,iz)>1) || (i===n && stride(ix+1,iz)>1)))
            h=(north+south)*.5
          pos.setY(k,h)
        }
      const m = new T.Mesh(g, mountains)
      m.position.set(ix * 2100 - 7350, 0, iz * 2100 - 8750)
      m.renderOrder = 4
      distant.add(m)
    }
  let reflecting = new T.WebGLCubeRenderTarget(512, {
    type: format,
    generateMipmaps: true,
    minFilter: T.LinearMipmapLinearFilter,
  })
  const cc = new T.CubeCamera(4, 18000, reflecting)
  cc.position.set(-810, -299, -1700)
  function captureEnvironment() {
    distant.background = new T.Color(0.88, 0.53, 0.48)
    cc.update(gl, distant)
    distant.background = null
  }
  captureEnvironment()
  add({ envMapLocal: reflecting.texture })
  scene.add(distant)
  let water = new T.Mesh(
    new T.PlaneGeometry(15000, 15000).rotateX(-Math.PI / 2),
    mat(worldVert, ocean),
  )
  water.renderOrder = 3
  water.position.y = -300
  scene.add(water)
  return captureEnvironment
}
const cast = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite:false })
const shadowScene = new T.Scene()
export function updateShadow(view=light,tile=U.shadowPair.value.x) {
  lodge.bedroomVisibility()
  shadowScene.add(near)
  shadowScene.overrideMaterial = cast
  const y = shadowSize * tile
  shadows.viewport.set(0,y,shadowSize,shadowSize)
  shadows.scissor.copy(shadows.viewport)
  gl.setRenderTarget(shadows)
  try {
    gl.render(shadowScene, view)
  } finally {
    scene.add(near)
  }
}
let nightVisitor
let updateTorches, updateChristmas, updateFlock, updateDrinks, updateDeer
function draw(t, previewPhase = false) {
  if (paused()) return
  if (pendingSize || innerWidth !== viewportWidth || innerHeight !== viewportHeight) {
    prepareSize()
    pendingSize = false
  }
  if (!(DEBUG && previewPhase) && evening !== U.dusk.value) setLightPhase(evening)
  if (recovering) {
    rebuildCaptures()
    cacheTime = -1
    recovering = false
  }
  updateChristmas?.(camera)
  updateDrinks?.(camera)
  updateFlock?.(t,camera)
  U.tm.value = t
  U.weatherTime.value = t - weatherStart
  updateTorches?.(t,camera.position,camera.quaternion)
  updateVision(U.wineVision.value, U.wineOptics.value, performance.now() * .001, camera.quaternion)
  camera.updateMatrixWorld()
  U.inv.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
  // Perspective rays use only the camera basis and the current lens.
  const lens = camera.projectionMatrixInverse.elements
  const basis = U.viewRay.value.setFromMatrix4(camera.matrixWorld).elements
  for(let i=0;i<3;i++){
    basis[i]*=lens[0]
    basis[i+3]*=lens[5]
  }
  if (weatherDirty || (frameIndex % 6 === 0 && t > 0)) {
    screen(cm, weather)
    weatherDirty = false
  }
  if(!morning)nightVisitor?.encounter(t, explorer.movingFamily())
  if(!morning && nightVisitor) explorer.partyProgress(nightVisitor.hasSpawned(),nightVisitor.readyForSanta(t),nightVisitor.gazeTarget())
  updateDeer?.(t,!morning && nightVisitor?.hasSpawned())
  renderGuestShadows(gl,U,camera,software || scale<.85 || navigator.maxTouchPoints>0)
  gl.setRenderTarget(img)
  lodge.bedroomVisibility(camera.position)
  lodge.renderCabin(gl, camera, t, pet)
  // Reproject short-lived cloud radiance for subpixel rotations only.
  // Larger changes risk uncovering a pixel skipped by the sky depth test.
  const maxTurn = .9 * lens[5] / (atmo.height * (1 + lens[0]**2 + lens[5]**2))
  if (
    t - cacheTime > 0.068 ||
    t < cacheTime ||
    cacheTime < 0 ||
    Math.abs(U.dusk.value - cachePhase) > .001 ||
    cacheRotation.angleTo(camera.quaternion) > maxTurn ||
    camera.position.distanceToSquared(cachePos) > 0.000002
  ) {
    screen(sk, atmo)
    U.skyHistory.value.copy(U.viewRay.value).invert()
    cachePhase = U.dusk.value
    cacheTime = t
    cacheRotation.copy(camera.quaternion)
    cachePos.copy(camera.position)
  }
  screen(ao, mist)
  screen(out, comp, 0)
  screen(bl, glow, 1)
  screen(bl, glow2, 2)
  // Commit only after every offscreen pass. The opaque finish quad overwrites
  // every pixel, so no default-framebuffer clear or history copy is needed.
  if (ctx.isContextLost()) return
  if (canvas.width !== img.width || canvas.height !== img.height)
    gl.setSize(img.width, img.height, false)
  const clear = gl.autoClear
  gl.autoClear = false
  try {
    screen(out, null, 3)
  } finally {
    gl.autoClear = clear
  }
}
let treeLOD,
  lodge,
  land,
  explorer,
  frameIndex = 0,
  last = 0,
  time = 0,
  fpsTimer = 0,
  counter = 0
let pet
function tick(ms) {
  requestAnimationFrame(tick)
  if (paused()) {
    last = fpsTimer = ms
    counter = 0
    return
  }
  if (ms - last > 500) {
    fpsTimer = ms
    counter = 0
  }
  let dt = Math.min((ms - last) / 1000, 0.08)
  last = ms
  time += dt
  explorer.advance(dt, time, pet?.p)
  pet?.update(dt, undefined, explorer.guestInWay, explorer.movingFamily())
  trackShadowCoverage(dt)
  draw(time)
  frameIndex++
  counter++
  if (ms - fpsTimer > 1700) {
    let fps = (counter * 1000) / (ms - fpsTimer),
      next = scale
    counter = 0
    fpsTimer = ms
    if (frameIndex > 6) {
      if (fps < 43) next = Math.max(0.585, scale - 0.085)
      else if (fps > 56) next = Math.min(1, scale + 0.045)
      if (scale !== next) {
        scale = next
        resize()
      }
    }
  }
}
const shadowCenter = V(3, 0, -15)
const shadowAxis = sun.clone()
const cabinFocus = V(8, 3, -24.5)
const nextCenter = V()
let startPhase = 0, endPhase = 0, travelBlend = 1
// The second tile is a local cascade only while the key is stationary.
// During sunset and travel it belongs exclusively to temporal interpolation.
const detailLight=new T.OrthographicCamera(-9,9,5,-5,3,119)
const detailPoint=V(), focusRight=V(), focusUp=V(), snappedCenter=V()
let detailValid=false, detailDelay=.35, retiring=false
function configureShadowLayers(){
  // Depth overrides bypass glass and material animation. Only register
  // opaque static subtrees in the cache, including all their distance LODs.
  light.layers.set(5)
  detailLight.layers.set(5)
  near.traverse(o=>{
    if(o.parent?.userData.liveShadow)o.userData.liveShadow=true
    if(!o.userData.liveShadow && !o.material?.transparent && o.layers.isEnabled(0))o.layers.enable(5)
  })
}
function clearDetail(){
  detailValid=retiring=false
  detailDelay=.35
  U.focusShadow.value=0
}
function castDetail(){
  // Anchor to the light plane, quantized in integral texels. Camera rotation
  // and individual footsteps never shift the projection.
  focusRight.set(sun.z,0,-sun.x).normalize()
  focusUp.crossVectors(sun,focusRight)
  const x=18*Math.floor(shadowSize/4)/shadowSize
  const y=10*Math.floor(shadowSize/4)/shadowSize
  const eye=camera.position
  detailPoint.copy(eye)
    .addScaledVector(focusRight,Math.round(eye.dot(focusRight)/x)*x-eye.dot(focusRight))
    .addScaledVector(focusUp,Math.round(eye.dot(focusUp)/y)*y-eye.dot(focusUp))
  detailLight.position.copy(detailPoint).addScaledVector(sun,95)
  detailLight.lookAt(detailPoint)
  detailLight.updateMatrixWorld()
  U.priorMatrix.value.multiplyMatrices(detailLight.projectionMatrix,detailLight.matrixWorldInverse)
  treeLOD.updateTrees(true,detailLight)
  try{updateShadow(detailLight,1-U.shadowPair.value.x)}
  finally{treeLOD.updateTrees(true)}
  detailValid=true
}
function chooseCoverage(checkOnly=false) {
  // Hysteresis keeps the cache stable while walking along the terrace.
  const close = camera.position.distanceToSquared(cabinFocus) < (light.zoom>1 ? 17*17 : 13*13)
  if (close) nextCenter.copy(cabinFocus)
  else if (light.zoom>1 || camera.position.distanceToSquared(shadowCenter)>570)
    nextCenter.copy(camera.position).multiplyScalar(.1).round().multiplyScalar(10)
  else nextCenter.copy(shadowCenter)
  if (nextCenter.equals(shadowCenter) && close===(light.zoom>1)) return false
  if(checkOnly)return true
  shadowCenter.copy(nextCenter)
  // Low winter light foreshortens horizontal receivers along light-space Y.
  // Spend the same texels on the band occupied by the cabin and snow.
  light.zoom = close ? 86/42 : 1
  light.top = (close ? 10 : 26)*light.zoom
  light.bottom = -light.top
  U.shadowRise.value=(close ? 20 : 52)/shadowSize
  light.updateProjectionMatrix()
  U.shadowStep.value=(close ? 42 : 86)/shadowSize
  return true
}
function trackShadowCoverage(dt) {
  const pair=U.shadowPair.value
  if(travelBlend<1){
    travelBlend=Math.min(1,travelBlend+dt*3)
    pair.y=travelBlend*travelBlend*(3-2*travelBlend)
    if(travelBlend===1)setLightPhase(U.dusk.value)
    return
  }
  // During sunset the next scheduled sun sample also handles travel.
  if(pair.y<1){
    if(camera.position.distanceToSquared(shadowCenter)>400)projectShadows()
    return
  }
  const stable=U.dusk.value===0 || U.dusk.value>=.56
  if(detailValid){
    const q=detailPoint.copy(camera.position).applyMatrix4(U.priorMatrix.value)
    retiring ||= !stable || Math.abs(q.x)>.62 || Math.abs(q.y)>.67 || chooseCoverage(true)
    if(!retiring){
      U.focusShadow.value=Math.min(1,U.focusShadow.value+dt*3)
      return
    }
    U.focusShadow.value=Math.max(0,U.focusShadow.value-dt*5)
    if(U.focusShadow.value>0)return
    clearDetail()
    if(!stable){setLightPhase(U.dusk.value);return}
  }
  // Neither key contributes during civil twilight. Moonrise refreshes coverage.
  if(U.dusk.value>=.36 && U.dusk.value<.56)return
  if(!chooseCoverage()){
    if(stable && (detailDelay-=dt)<=0)castDetail()
    return
  }
  clearDetail()
  U.priorMatrix.value.copy(U.smat.value)
  pair.x=1-pair.x
  travelBlend=pair.y=0
  castDirection(sun)
}
function setLightPhase(x) {
  illuminate(U,x)
  if(detailValid && x>0 && x<.36 && endPhase===0)return
  if(travelBlend<1)return
  const pair = U.shadowPair.value
  // Sample one projection ahead, then interpolate continuously in meal
  // space. No new casts for a stalled dinner or after moonrise.
  if (x >= .36) {
    pair.y = 1
    if (x >= .56 && endPhase !== 1) projectShadows()
    return
  }
  if (x < startPhase || x-endPhase > .012) projectShadows()
  if (x > endPhase) {
    startPhase = endPhase
    endPhase = Math.min(.36,x+.004+.003*U.penumbra.value)
    U.priorMatrix.value.copy(U.smat.value)
    pair.x = 1-pair.x
    chooseCoverage()
    castDirection(sunDirection(shadowAxis,endPhase))
  }
  pair.y = endPhase > startPhase ? (x-startPhase)/(endPhase-startPhase) : 1
}
function refreshLighting() {
  shadowCenter.copy(camera.position).multiplyScalar(.1).round().multiplyScalar(10)
  projectShadows()
}
function projectShadows() {
  clearDetail()
  travelBlend=1
  chooseCoverage()
  const phase = U.dusk.value
  startPhase = endPhase = phase >= .56 ? 1 : phase
  U.shadowPair.value.y = 1
  castDirection(sun)
}
function castDirection(direction) {
  // Align the broad grid as well. Returning to a previous coverage band
  // must land on the same texel phase, even after an exterior walk.
  focusRight.set(direction.z,0,-direction.x).normalize()
  focusUp.crossVectors(direction,focusRight)
  const x=U.shadowStep.value,y=U.shadowRise.value
  const a=shadowCenter.dot(focusRight),b=shadowCenter.dot(focusUp)
  snappedCenter.copy(shadowCenter)
  if(U.dusk.value===0 || U.dusk.value>=.56)snappedCenter
    .addScaledVector(focusRight,Math.round(a/x)*x-a)
    .addScaledVector(focusUp,Math.round(b/y)*y-b)
  light.position.copy(direction).multiplyScalar(95).add(snappedCenter)
  light.lookAt(snappedCenter)
  light.updateMatrixWorld()
  U.smat.value.multiplyMatrices(light.projectionMatrix, light.matrixWorldInverse)
  treeLOD.updateTrees(true, light)
  updateShadow()
  treeLOD.updateTrees(true)
}
// Keep compressed media for the life of the scene. The players can seek
// locally without another network request or decoding the full playlist.
async function preloadMedia(name, type) {
  const url = resources[name]
  if (url.startsWith('data:')) return // already embedded in the standalone build
  const response = await fetch(url)
  if (!response.ok) throw new Error('Could not load ' + name)
  const data = await response.blob()
  if (!data.size) throw new Error('Empty media file ' + name)
  resources[name] = URL.createObjectURL(data.slice(0, data.size, type))
}

async function init() {
  const crossing=Promise.all(["moose.glb","moose.lod"].map(async key=>{
    const r=await fetch(resources[key])
    if(!r.ok)throw Error(key)
    return r.arrayBuffer()
  })).catch(e=>{console.warn("Moose unavailable",e);return null})
  const meter = document.getElementById('meter')
  let completed = 0
  const stage = async value => {
    meter.value = value
    if (!document.hidden) await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 0)))
  }
  const [
    desktop,
    joinery,
    schist,
    twill,
    hide,
    checks,
    roomMap,
    shares,
    samples,
    vinylData,
    vinylPaint,
    vinylDetail,
    bauhaus,
    moma, village, norway,
    skiPainting,
    fjordArt,
    painting,
    bookCover,
    hiroCover,
    brunostLabel,
    catPhoto,
    printing,
    chart,
    detail,
    field,
    heights,
    powder, spruceTips, grocery, dinnerData, dinnerMap, frostData, frostColor, frostNormal, riskremMap, wine, stock, away, cookies,
  ] = await Promise.all([
    tex('desktop.jpg'),
    tex('joinery.jpg', true),
    tex('schist.jpg', true),
    tex('twill.jpg', true),
    tex('hide.jpg', true),
    tex('check.jpg', true),
    tex('room.webp'),
    read('circuits.gz'),
    read('lamps.gz'),
    read('vinyl.gz'),
    tex('vinyl.jpg'),
    tex('vinyl-detail.jpg'),
    tex('ski-print.jpg'),
    tex('cat-print.jpg'), tex('village.jpg'), tex('norway.jpg'),
    tex('living-ski.png'),
    tex('painting-1.png'),
    tex('bedroom-skier.jpg'),
    tex('book-cover.jpg'),
    tex('hiro-book-cover.jpg'),
    tex('brunost.jpg'),
    tex('catphoto.png'),
    tex('publishing.jpg'),
    tex('fjell.jpg'),
    tex('surf.jpg', true),
    read('n3.raw.gz'),
    read('map.gz'),
    tex('powder.jpg', true),
    tex('spruce-tips.webp'),
    tex('grocery.webp'),
    read('dinner.gz'),dinnerAtlas(resources['dinner.ktx2']),
    read('frost.gz'),tex('frost.webp'),tex('frost-n.webp'),
    tex('riskrem.webp'),
    tex('wine.webp'),
    tex('stock.webp'),
    tex("away.webp"),read("pepperkaker.gz"),
    read("bites.gz").then(async bytes=>(await import("./bite-surfaces.js")).installBites(bytes)),
    preloadMedia('loft-tv.mp4', 'video/mp4'),
    preloadMedia('music-for-speaker.mp3', 'audio/mpeg'),
  ].map(async (asset, _, assets) => {
    const result = await asset
    meter.value = 2 + 58 * ++completed / assets.length
    return result
  }))
  await stage(60)
  // Extend the book atlas without reserving another WebGL texture unit.
  {
    const page = document.createElement('canvas')
    page.width = 2048
    page.height = 2944
    const ctx = page.getContext('2d')
    ctx.drawImage(printing.image, 0, 0)
    ctx.drawImage(grocery.image, 0, 2048)
    printing.image = page
    printing.needsUpdate = true
    grocery.dispose()
  }
  // Pack the vinyl mask below the ski print without another texture unit.
  {
    const atlas=document.createElement('canvas')
    atlas.width=2000
    atlas.height=2240
    const ctx=atlas.getContext('2d')
    ctx.drawImage(skiPainting.image,0,0,2000,1126)
    ctx.drawImage(atlas,0,1125,2000,1,0,1126,2000,14)
    ctx.drawImage(away.image,0,1140)
    const { matrixPrint } = await import('./matrix.js')
    matrixPrint(ctx)
    skiPainting.image=atlas
    skiPainting.needsUpdate=true
    away.dispose()
  }
  // Pair each new print with an existing texture to stay at 16 samplers.
  for (const [original, extra] of [[bauhaus,village],[moma,norway]]) {
    const atlas = document.createElement('canvas')
    const w = original.image.width
    atlas.width = w + 8 + extra.image.width
    atlas.height = Math.max(original.image.height,extra.image.height)
    const ctx = atlas.getContext('2d')
    ctx.drawImage(original.image,0,0,w,atlas.height)
    ctx.drawImage(extra.image,w+8,0,extra.image.width,atlas.height)
    original.image = atlas
    original.needsUpdate = true
    extra.dispose()
  }
  // Share the bedroom sampler so the cabin stays within WebGL's texture limit.
  const prints = document.createElement('canvas')
  prints.width = 1600
  prints.height = 1544
  const paper = prints.getContext('2d')
  printMasks(paper)
  // Illuminated fridge controls occupy a narrow strip of the print atlas.
  paper.save()
  paper.translate(6,1338)
  paper.fillStyle='#000'
  paper.fillRect(-6,-6,312,212)
  paper.fillStyle=paper.strokeStyle='#f0f8ff'
  paper.textAlign='center'
  paper.font='36px sans-serif'
  paper.fillText('3°C',83,64)
  paper.fillText('−18°C',217,64)
  paper.font='17px sans-serif'
  paper.fillText('Fridge',83,98)
  paper.fillText('Freezer',217,98)
  paper.lineWidth=2.1
  paper.stroke(new Path2D('M64 144l13 7v14l-13 7-13-7v-14z M51 151l13 7 13-7 M64 158v14 M150 144Q129 170 150 172Q171 170 150 144Z M224 146h24v24h-24z M224 146l24 24M224 170l24-24 M236 146v24 M224 158h24'))
  paper.restore()
  paper.drawImage(painting.image, 0, 0, 1600, 800)
  paper.drawImage(catPhoto.image, 0, 804, 449, 528)
  // Rotate the book into the free space next to the cat print.
  paper.drawImage(hiroCover.image, 1210, 804, 348, 522)
  hiroCover.dispose()
  // Overlap the halves by eight pixels so filtering continues across the fold.
  for (let i = 0; i < 2; i++)
    paper.drawImage(brunostLabel.image, 0, i * 198, 504, 206, 350 + i * 536, 1335, 504, 206)
  brunostLabel.dispose()
  paper.translate(1196, 804)
  paper.rotate(Math.PI / 2)
  paper.drawImage(bookCover.image, 0, 0, 520, 735)
  bookCover.dispose()
  painting.image = prints
  painting.needsUpdate = true
  catPhoto.dispose()
  const noise3 = new T.Data3DTexture(field, 128, 128, 128)
  noise3.wrapS = noise3.wrapT = noise3.wrapR = T.RepeatWrapping
  noise3.format = T.RedFormat
  noise3.needsUpdate = true
  noise3.minFilter = noise3.magFilter = T.LinearFilter
  elevations = new Int16Array(heights.buffer)
  // Keep the existing sampler count. Pack the two circuit weights into
  // the unused alpha channel without premultiplying the lightmap RGB.
  const { width, height } = roomMap.image
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  const buffer = sheet.getContext('2d')
  buffer.drawImage(roomMap.image, 0, 0)
  const pixels = buffer.getImageData(0, 0, width, height).data
  sheet.width = 0
  roomMap.dispose()
  for (let i = 0; i < width * height; i++) pixels[4 * i + 3] = shares[i]
  const circuits = shares.slice(width * height)
  const radiance = new T.DataTexture(new Uint8Array(pixels.buffer), width, height)
  radiance.magFilter = T.LinearFilter
  radiance.needsUpdate = true
  radiance.generateMipmaps = false
  radiance.anisotropy = 1
  radiance.minFilter = T.LinearFilter
  add({
    chart,
    detail,
    noise3,
    vinylPaint,
    vinylDetail,
    powder,
    joinery,
    schist,
    twill,
    hide,
    checks,
    radiance,
    dinnerMap,
    frostColor,frostNormal,
    riskremMap,
    wine,
    stock,
    bauhaus,
    moma,
    skiPainting,
    fjordArt,
    painting,
    printing,
  })
  screen(cm, weather)
  const captureEnvironment = terrain()
  const distantWorld = await import('./distant.js')
  distantWorld.woodland(elevations)
  // Reflect the distant shore once from the mirrored cabin viewpoint.
  const mirror = new T.PerspectiveCamera(36, 3.5, 20, 12000)
  mirror.position.set(0, -602, 0)
  mirror.rotation.set(0.285, 0.51, 0, 'YXZ')
  mirror.updateMatrixWorld()
  const shore = new T.WebGLRenderTarget(2048, 576, { type: format })
  add({
    shoreMap: shore.texture,
    shoreVP: new T.Matrix4().multiplyMatrices(mirror.projectionMatrix, mirror.matrixWorldInverse),
  })
  function captureShore() {
    distant.background = new T.Color(0.35, 0.25, 0.23)
    gl.setRenderTarget(shore)
    gl.render(distant, mirror)
    gl.setRenderTarget(null)
    distant.background = null
  }
  captureShore()
  await stage(68)
  lodge = await import('./lodge.js')
  land = await import('./land.js')
  treeLOD = await import('./spruce.js')
  const weatherEffects = await import('./effects.js')
  const geo = await import('./geo.js')
  // The sculpture is baked last, but culled separately at runtime.
  const vinylStart = samples.length - 3 * new DataView(vinylData.buffer).getUint16(0, true)
  const split = circuits.length - (samples.length - vinylStart) / 3
  lodge.lodge(samples.subarray(0, vinylStart), undefined, circuits.subarray(0, split), cookies)
  ;(await import("./jul.js")).jul()
  counterDinner(dinnerData, geo, scene, U.mealState)
  const { displayVinyl } = await import('./vinyl.js')
  displayVinyl(vinylData, samples.slice(vinylStart), circuits.subarray(split))
  seed = 3894572356 // Keep the terrain and forest distribution independent of furniture edits.
  const crowns = tex('forest.png')
  await stage(80)
  updateTorches=land.land(frostData)
  add({forestAtlas: await crowns})
  await treeLOD.trees(() => stage(80))
  // Preserve the weather and prop sequence after removing independent LOD generation.
  seed = 238793322
  weatherEffects.effects()
  const { terraceSnow } = await import("./thaw.js")
  terraceSnow()
  const { christmasTree } = await import('./christmas.js')
  updateChristmas = christmasTree(spruceTips)
  const { juleglogg } = await import('./glogg.js')
  updateDrinks = juleglogg()
  configureShadowLayers()
  weatherEffects.spindrift(land.ground, geo.local)
  castDirection(sun)
  const captureTV = lodge.loftScreen(gl, new T.WebGLRenderTarget(512, 256, {
    type: format, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter,
  }))
  const { workstation } = await import('./workstation.js')
  const captureDesk = workstation(gl, new T.WebGLRenderTarget(384, 192, {
    type: format, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter,
  }), desktop)
  rebuildCaptures = () => {
    screen(cm, weather)
    // Both reflection caches store neutral afternoon radiance. Restore
    // that basis after context loss, then reapply the current grading.
    const phase = U.dusk.value
    illuminate(U,0)
    captureEnvironment()
    captureShore()
    illuminate(U,phase)
    refreshLighting()
    captureTV()
    captureDesk()
  }
  updateFlock = valleyFlock(scene,U)
  explorer = await import('./explore.js')
  explorer.setupFloor()
  explorer.installWashing()
  const animal=await import('./moose.js')
  const wildlife=crossing.then(data=>data && animal.prepareMoose(...data,updateFlock.snowfield)).catch(console.error)
  nightVisitor = await import("./troll.js")
  const loadPet = import('./companion.js').then(async ({ companion }) => {
    pet = await companion(await read('companion.glb.gz'))
    if (DEBUG) window.pet = pet
  }).catch(console.error)
  await stage(92)
  await wildlife
  if (DEBUG) await loadPet
  if (!(DEBUG && location.search.includes('physics'))) draw(0)
  explorer.startTV()
  const testing = DEBUG && location.search.includes('test')
  let previewFrame
  function preview(ms) {
    previewFrame=requestAnimationFrame(preview)
    if(paused() || ms-last<40)return
    time+=Math.min((ms-last)*.001,.08)
    last=ms
    draw(time)
    frameIndex++
  }
  function enter(event) {
    cancelAnimationFrame(previewFrame)
    document.getElementById('game').inert = false
    explorer.controls(!testing)
    import("./deer.js").then(m=>m.mountDeer()).then(fn=>{updateDeer=fn;if(DEBUG)window.deerReady=true}).catch(console.error)
    if (testing) {
      loading.remove()
      return
    }
    loading.classList.add('entered')
    setTimeout(() => loading.remove(), 500)
    requestAnimationFrame(ms => {
      fpsTimer = last = ms
      requestAnimationFrame(tick)
    })
    explorer.activate()
  }
  if (testing) enter()
  else {
    meter.value = 100
    await new Promise(resolve => setTimeout(resolve, 200))
    // The start button is live throughout the fade, even on slow image connections.
    setTimeout(() => document.getElementById('loadPanel')?.remove(), 500)
    loading.setAttribute('aria-label', 'Start Christmas Simulator 2026')
    loading.addEventListener('click', enter, { once: true })
    loading.disabled = false
    last=performance.now()
    previewFrame=requestAnimationFrame(preview)
  }
  if (DEBUG)
    Object.assign(window, {
      draw,
      eveningPhase: () => evening,
      drawEvening: (phase,t) => {
        setLightPhase(phase)
        cacheTime = -1
        draw(t, true)
      },
      setTestScale: value => { scale = value; resize() },
      countFrame: () => ++frameIndex,
      camera,
      gl,
      scene,
      U,
      V,
      explorer,
      weather,
      get ready() {
        return true
      },
    })
}
init().catch((e) => {
  document.querySelector('#loadtext').textContent = e.message
  console.error(e)
})

export function morningLight(){
  sunrise()
  weatherStart=time
  nightVisitor?.endNight()
  weatherDirty=true
  cacheTime=-1
  illuminate(U,0)
  refreshLighting()
}
export function resetDaylight(){
  nightVisitor?.resetEncounter()
  U.doorPose.value.set(0,1,0,-10.9)
  U.fittings.value.set(0,0)
  weatherStart=0
  time=U.tm.value=0
  weatherDirty=true
  cacheTime=-1
  pet?.reset()
  illuminate(U,0)
  U.shadowPair.value.set(0,1)
  refreshLighting()
}
