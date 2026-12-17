import * as T from 'three'

// LOD2 stores the original distance LOD and a hand-preserving depth LOD
// as two Meshopt index streams. Both use the same rig and vertex buffers.
export function guestGeometry(high,data,decoder) {
  function part(indices) {
    const geometry=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(high.attributes))geometry.setAttribute(name,attr)
    geometry.setIndex(new T.BufferAttribute(indices,1))
    return geometry
  }
  const header=new Uint32Array(data,0,4)
  const Index=high.index.array.constructor
  // A client with an older cached raw index file can still join the scene.
  if(header[0]!==0x4c4f4432)return {low:part(new Index(data)),depthMesh:high}
  function unpack(count,bytes){
    const indices=new Index(count)
    decoder.decodeIndexBuffer(new Uint8Array(indices.buffer),count,indices.BYTES_PER_ELEMENT,bytes)
    return part(indices)
  }
  return {
    low:unpack(header[1],new Uint8Array(data,16,header[3])),
    depthMesh:unpack(header[2],new Uint8Array(data,16+header[3]))
  }
}

// A separate, scissored R8 + D16 atlas keeps moving silhouettes out of both
// cached landscape tiles. Each projection covers just one guest and their reach.
const key = new T.Vector3(), local = new T.Vector3()
const smooth = T.MathUtils.smoothstep
const influence = new T.Sphere()
export function shadowInView(g, frustum) {
  influence.center.copy(g.bounds.center)
  influence.radius = g.p.z > 0 ? 5.6 : 2.25
  return frustum.intersectsSphere(influence)
}

// Approximate the dominant incident light, not one costly map per light.
// Sum in cabin space and rotate into the same world frame as the solar key.
function lighting(g,U,tile,dt) {
  const {x,y,z} = g.p
  const outside = smooth(z,-.48,.65)
  const daylight = U.sunPower.value, lunar = smooth(U.dusk.value,.56,.99)
  const switches = U.roomLights.value
  const loft=smooth(y,1.75,3.12)
  const room=T.MathUtils.lerp(switches.y,switches.x,smooth(x,-6.1,-3.1))
  const bounce=T.MathUtils.lerp(room,1,loft)
  const downstairs=(1-outside)*(1-loft)
  const h=y+(1.14-.37*g.settle)*(g.scale||1)
  const t=U.tm.value
  local.set(0,.04,0)
  let power=0, green=0, blue=0
  function source(a,b,c,intensity,gainG=.73,gainB=.49) {
    if(!intensity)return
    const dx=a-x, dy=b-h, dz=c-z
    const d2=.26+dx*dx+dy*dy+dz*dz
    const weight=intensity/d2
    const scale=weight/Math.sqrt(d2)
    local.x+=dx*scale
    local.y+=dy*scale
    local.z+=dz*scale
    power+=weight
    green+=weight*gainG
    blue+=weight*gainB
  }
  const lamps=U.lamps.value
  for(let i=0;i<lamps.length;i++){
    const l=lamps[i]
    const range=Math.max(Math.abs(l.z-z),Math.abs(l.x-x))
    if(range>=6)continue
    const circuit=i<9?outside:downstairs*(i<12?switches.y:switches.x)
    source(l.x,l.y,l.z,l.w*circuit*(1-smooth(range,4,6)))
  }
  source(-.7,4.8,-3.1,6*switches.x*downstairs)
  source(2.97,4.29,-8.52,4*loft)
  source(1.6,4.2,-7.7,3.4*loft)
  if(outside && U.torchLocal)for(let i=0;i<U.torchLocal.value.length;i++){
    const l=U.torchLocal.value[i]
    const d=(l.x-x)**2+(l.z-z)**2
    if(d<16)source(l.x,l.y,l.z,U.torchLights.value[i].w*(1-smooth(d,4,16)),.328,.068)
  }
  const flame=1+.084*Math.sin(t*11)+.049*Math.sin(t*23.4)
  source(-5,.93,2.68,3.8*U.fire1.value*outside*flame,.31,.09)
  source(.05,1.048,-5.467,5.4*U.fire2.value*downstairs*flame,.28,.07)
  const wax=downstairs*(.21+.016*Math.sin(t*9+x))
  source(-6.938,.98,-4.639,wax,.445,.115)
  source(-6.938,.98,-5.501,wax,.445,.115)
  source(.723,.59,-3.258,wax,.445,.115)
  source(0,2.1,-6,.46*downstairs*flame,.445,.115)
  const tree=1-smooth(Math.hypot(x+2.13,z+5.11),.34,1.82)
  source(-2.13,1.28,-5.11,.85*tree*downstairs,.414,.084)
  local.applyAxisAngle(up,-.39)
  const sample=g.mesh.material.userData.incident
  if(sample){
    const window=Math.exp(Math.min(0,z)*.235)+.81*(1-smooth(x,-9.12,-4.5))
    const skyScale=outside+(1-outside)*(.13+.39*window)
    const lit=bounce*(1-outside)
    const ambient=.24/(1+.35*power)
    sample.fill.copy(U.skyRatio.value).multiplyScalar(skyScale)
    sample.fill.x+=.041+.75*lit+power*ambient
    sample.fill.y+=.045+.54*lit+green*ambient
    sample.fill.z+=.052+.37*lit+blue*ambient
    sample.local.set(power,green,blue).multiplyScalar(1.58/(1+.35*power))
    sample.axis.copy(local).normalize()
  }
  // Floor projections need an above-horizon direction even for low flames.
  local.y=Math.max(.14,local.y)
  const sky=daylight+.48*lunar
  key.copy(local)
  key.multiplyScalar(1/(1+power)).addScaledVector(U.solar.value,sky*(.29+1.9*outside))
  key.normalize()
  const strength=.105+.19*power/(.65+power)+sky*(.075+.37*outside)
  const blend=tile.valid && !tile.switched?1-Math.exp(-dt*8):1
  tile.axis.lerp(key,blend).normalize()
  tile.power+=blend*(Math.min(.57,strength)-tile.power)
}
const up=new T.Vector3(0,1,0)
const rows=fn=>Array.from({length:4},fn)
export function guestUniforms(fallback) {
  return {
    guestDepth:fallback, guestActive:0,
    guestFeet:Array.from({length:8},()=>new T.Vector4()),guestRest:rows(()=>new T.Vector4()),
    guestMatrix:rows(()=>new T.Matrix4()),
    guestCenter:rows(()=>new T.Vector4()),
    guestLight:rows(()=>new T.Vector4())
  }
}
let family, atlas
const tiles=rows(()=>({valid:false,axis:new T.Vector3(),power:0}))
const casters=new T.Scene()
casters.matrixWorldAutoUpdate=false
casters.overrideMaterial=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false})
const lens=new T.OrthographicCamera(-1,1,1,-1,.1,10.1)
lens.up.set(0,0,-1)
export function setGuestCasters(guests) {
  family=guests
  if(!guests)for(const tile of tiles)tile.valid=false
}
export function loseGuestAtlas(){
  atlas?.dispose()
  atlas=null
  for(const tile of tiles)tile.valid=false
}
function allocate(s,rows) {
  const depth=new T.DepthTexture(s,rows*s,T.UnsignedShortType)
  depth.compareFunction=T.LessEqualCompare
  depth.minFilter=depth.magFilter=T.LinearFilter
  const rt=new T.WebGLRenderTarget(s,rows*s,{format:T.RedFormat,depthTexture:depth})
  rt.scissorTest=true
  return rt
}
const ankle=new T.Vector3(),forward=new T.Vector3()
const soleHeight=[.128,.134,.146,.12]
function updateContacts(g,U){
  const rest=U.guestRest.value[g.i]
  for(let side=0;side<2;side++){
    ankle.setFromMatrixPosition(g.legs[side][2].matrixWorld)
    forward.setFromMatrixPosition(g.toes[side].matrixWorld).sub(ankle)
    forward.y=0
    forward.normalize()
    ankle.addScaledVector(forward,g.i===2?.053:.06)
    U.guestFeet.value[2*g.i+side].set(ankle.x,ankle.z,forward.x,forward.z)
    rest.setComponent(side,ankle.y-soleHeight[g.i]*g.scale)
  }
  rest.z=g.seat.y
  rest.w=smooth(g.settle,.48,.93)
}
function cast(gl,g,center,tile,size,matrix,U) {
  const prev=gl.getRenderTarget()
  const mesh=g.mesh, geometry=mesh.geometry
  lens.zoom=1/(g.i===2? .98:1.18)
  lens.updateProjectionMatrix()
  lens.position.copy(center).addScaledVector(tile.axis,3.1)
  lens.lookAt(center)
  lens.updateMatrixWorld()
  atlas.viewport.set(0,g.i*atlas.width,size,size)
  atlas.scissor.copy(atlas.viewport)
  // Borrow the render list only. Keep the actual skeleton, parent, skin
  // weights and bind transforms. Update after post-mixer IK and gestures.
  g.body.updateWorldMatrix(true,false)
  g.body.updateMatrixWorld(true)
  updateContacts(g,U)
  casters.children.push(mesh)
  const meal=g.meal
  if(meal?.held && !meal.departed) {
    for(const prop of meal.held)casters.children.push(prop)
    if(meal.morsel.visible){
      meal.morsel.updateWorldMatrix(true,false)
      casters.children.push(meal.morsel)
    }
  }
  try {
    mesh.geometry=size<atlas.width?g.low:g.depthMesh
    gl.setRenderTarget(atlas)
    gl.render(casters,lens)
    matrix.multiplyMatrices(lens.projectionMatrix,lens.matrixWorldInverse)
    tile.valid=true
    tile.time=g.shadowTime
    tile.version=g.poseVersion
    tile.size=size
  } finally {
    casters.children.length=0
    mesh.geometry=geometry
    gl.setRenderTarget(prev)
  }
}
export function renderGuestShadows(gl,U,camera,limited) {
  U.guestActive.value=0
  if(!family){
    if(U.shadowTex)U.guestDepth.value=U.shadowTex.value
    return
  }
  const count=family.length>3?4:3
  if(atlas && atlas.height!==atlas.width*count)loseGuestAtlas()
  U.guestCenter.value[3].w=0
  for(const g of family){
    const i=g.i, tile=tiles[i], info=U.guestCenter.value[i]
    info.w=0
    if(!g.active || !g.castVisible || !g.poseVersion){tile.valid=false;continue}
    const center=g.bounds.center
    const d=camera.position.distanceTo(center)
    const levels=U.roomLights.value
    tile.switched=(g.p.z<.65 && g.p.y<3.12 &&
      (tile.living!==levels.x || tile.kitchen!==levels.y || tile.hearth!==U.fire2.value)) ||
      (g.p.z>-.48 && tile.patio!==U.fire1.value)
    tile.living=levels.x
    tile.kitchen=levels.y
    tile.patio=U.fire1.value
    tile.hearth=U.fire2.value
    lighting(g,U,tile,g.shadowTime-tile.time)
    if(d>=30){tile.valid=false;continue}
    atlas??=allocate(limited?320:512,count)
    const scale=d<(tile.size===atlas.width?9:8)?1:d<17?.5:.25
    const size=scale*atlas.width
    // Reuse the last tile when both the pose and root are unchanged.
    if(!tile.valid || tile.switched || tile.version!==g.poseVersion || tile.size!==size ||
       info.x!==center.x || info.y!==center.y || info.z!==center.z ||
       g.shadowTime-tile.time>.09){
      cast(gl,g,center,tile,size,U.guestMatrix.value[i],U)
    }
    info.set(center.x,center.y,center.z,tile.power*(1-smooth(d,21,30)))
    U.guestLight.value[i].set(tile.axis.x,tile.axis.y,tile.axis.z,scale)
    U.guestActive.value=1
    U.guestDepth.value=atlas.depthTexture
  }
}
