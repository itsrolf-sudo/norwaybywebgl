import {torches} from './torches.js'
import {initBootprints,resetBootprints,printPlayer} from './guest-prints.js'
import {snowman} from './snowman.js'
import { bed, grooves, kicksled, sledX, sledZ } from './kicksled.js'
import { partition } from './geo.js'
import * as T from 'three'
import { V, rand, near, add, scene, mat, camera, U } from './main.js'
import {
  Batch,
  block,
  world,
  local,
  tint,
  stone,
  wood,
  metal,
  cloth,
  snow,
  leaf,
  bark,
  emissive,
  glass,
  ice,
  opaque,
  transparent,
  quat,
  noise,
  fbm,
  clamp,
  sm,
  surface,
  obstacle,
} from './geo.js'
const { PI, sin, cos, abs, max, min, sqrt, atan, floor, hypot } = Math
export function outsideRoom(x, z, r) {
  const p = local(x, 0, z)
  if (p.z < -10 && p.z > -16.65 - r && p.x > -3.4 - r && p.x < 5.15 + r) {
    const q = world(p.x, 0, -17.1 - r - (-p.z - 10) * 0.53)
    return [q.x, q.z]
  }
  if (p.x>5 && p.x<9.6+r && p.z< -10.1+r && p.z> -15.39-r) {
    const q = world(9.85+r, 0, p.z)
    return [q.x,q.z]
  }
  if (p.x>5 && p.x<8+r && p.z< -7.25+r && p.z> -10.2-r) {
    const q=world(8.3+r,0,p.z)
    return [q.x,q.z]
  }
  return [x, z]
}
function driftHeight(x, z) {
  let p = local(x, 0, z),
    r = hypot(x - 4, z + 14)
  let trail = sm(3.93, 1.16, abs(p.x - 3.8 + 0.121 * (p.z - 6))) * sm(25, 9, p.z)
  let a = fbm(x * 0.168, z * 0.168) * 1.39 + 0.102 * fbm(x * 1.232, z * 1.232, 4)
  let b = fbm(x * 0.05, z * 0.05)
  let ripple = fbm(x * 0.52 - z * 0.16, z * 0.993 + x * 0.22, 4)
  a += 0.206 * ripple + 0.113 * Math.abs(fbm(x * 0.76, z * 1.97, 3))
  let high = 0.78 + clamp(x * 0.113, -12, 2) + z * 0.091 + a + b * 2.06
  high -= max(0, -x - 2) * 0.272 + max(0, -z - 27) * 0.232
  high += sm(13, 44, r) * (1.46 + 7 * b + 2 * sin(x * 0.11 + z * 0.23))
  high += sm(52, 76, r) * (13 + 16 * b) * sm(-15, 11, x + z * 0.39)
  high -= max(0, r - 73) * 0.39
  high -= 1.63 * sm(1.3, 7, -z) * sm(-23, -15, z) * sm(8.4, 3, x) * sm(-9, -4, x)
  high +=
    sm(-3, -6, z) *
    sm(-15, -11, z) *
    sm(7, 3, x) *
    sm(-8, -2, x) *
    (0.175 + 0.34 * fbm(x * 0.63, z * 0.451, 4))
  let platform = sm(6.7, 3.94, p.z) * sm(-13, -9.96, p.z) * sm(-12, -8.75, p.x) * sm(8.1, 5.63, p.x)
  platform = max(platform, sm(-20, -16.5, p.z) * sm(-9, -10, p.z) * sm(-6, -3.3, p.x) * sm(8, 5, p.x))
  platform = max(platform, sm(-17,-15.3,p.z)*sm(-9,-10.1,p.z)*sm(11.6,9.6,p.x)*sm(4,5,p.x))
  platform = max(platform, sm(-11,-10,p.z)*sm(-6,-7.2,p.z)*sm(9,7.9,p.x)*sm(4,5,p.x))
  high += platform * (min(-0.72 + a * 0.48, high) - high)
  let target = -0.902 + 0.109 * max(p.z - 5.83, 0) + a * 0.24 + 0.098 * b
  high += (target - high) * trail * sm(3.7, 5.64, p.z)
  high +=
    sm(6.77, 5.57, p.z) *
    sm(3.1, 1.54, abs(p.x - 3.8)) *
    sm(3.2, 4.3, p.z) *
    (-0.892 + min(0, a * 0.099) - high)
  // Blend a snowy rise into the clearing beyond the bedroom sill.
  if (p.z < -17.6 && p.z > -31.6 && abs(p.x - 0.32) < 7) {
    const radius = hypot(p.x - 0.32, p.z + 24.6)
    high += max(0, -0.85 + a * 0.13 - high) * sm(7, 0.85, radius)
  }
  // Packed snow from the bathroom sill to the badestamp. Blend the
  // walking surface into the drift, sharing height and footprint queries.
  if (p.z < -14.6 && p.z > -22.7 && abs(p.x-8.24)<3.3) {
    const weight=sm(-14.6,-15.05,p.z)*sm(-22.7,-20.55,p.z)*sm(3.3,1.92,abs(p.x-8.24))
    high+=weight*(-.014 + .045*ripple - high)
  }
  return high
}
const restHeight = driftHeight(sledX, sledZ)
export function ground(x,z) {
  return bed(x,z,driftHeight(x,z),restHeight)
}
const center = ground(0, 0)
export const eyeHeight = 2.45 - center
// Fixed runner map at 11.7 mm per texel. No reset uploads or terrain displacement.
function footprints() {
  const width=512,height=1024,trackRect=new T.Vector4(2.75,-4.5,6,12)
  const data=new Uint8Array(width*height*4)
  for(let i=0;i<data.length;i+=4){
    data[i+1]=data[i+2]=128
    data[i+3]=255
  }
  grooves(data,trackRect,width,height)
  const tracks=new T.DataTexture(data,width,height)
  tracks.generateMipmaps=true
  tracks.minFilter=T.LinearMipmapLinearFilter
  tracks.magFilter=T.LinearFilter
  tracks.needsUpdate=true
  add({tracks,trackRect})
}
export function step(x,z,yaw,foot) {
  printPlayer(x,z,yaw,foot,U.tm.value)
}
// Only immutable roots and boulders get local sky occlusion. All terrain
// chunks share these vertex colours, so this costs no texture or render pass.
const groundSegments = 266, groundCenterZ = -10
let snowfield
export function groundContact(x,z,r,depth){
  const {position,surface}=snowfield
  const edge=groundSegments+1
  // The grid spacing increases cubically away from the walking surface.
  function first(value){
    let lo=0,hi=edge
    while(lo<hi){
      const mid=(lo+hi)>>1
      if(position.getX(mid)<value)lo=mid+1
      else hi=mid
    }
    return lo
  }
  const x0=first(x-r),x1=first(x+r)
  const z0=first(z-groundCenterZ-r),z1=first(z-groundCenterZ+r)
  for(let j=z0;j<z1;j++){
    const b=(position.getZ(j*edge)-z)/r
    for(let i=x0;i<x1;i++){
      const a=(position.getX(i)-x)/r
      const falloff=max(0,1-a*a-b*b)
      const gain=1-depth*falloff*falloff
      const k=(j*edge+i)*4
      for(let c=k;c<k+3;c++)surface.array[c]*=gain
    }
  }
}
function groundMesh() {
  let n = groundSegments,
    plane = new T.PlaneGeometry(1, 1, n, n).rotateX(-PI * 0.5),
    pos = plane.attributes.position
  let span = (v) => v * (0.105 + 0.000057 * v * v)
  for (let j = 0; j <= n; j++)
    for (let i = 0; i <= n; i++) {
      let x = span(i - n * 0.5),
        z = span(j - n * 0.5) + groundCenterZ
      pos.setXYZ(i + j * (n + 1), x, ground(x, z), z)
    }
  initBootprints(scene,U,pos,n)
  plane.computeVertexNormals()
  let a = new Batch()
  a.put(
    plane,
    0,
    0,
    0,
    1,
    1,
    1,
    0xf6f8ff,
    snow,
    null,
    (v, n) => 0.94 + fbm(v.x * 0.36, v.z * 0.36, 3) * 0.145,
  )
  const mesh=a.emit(surface({ GROUND: 1 }, { side: T.FrontSide }))
  snowfield=mesh.geometry.attributes
  partition(mesh,72,3,-10)
}
function outcrops() {
  let b = new Batch()
  function rock(x, z, r, h, d, level = 0, quality = 1) {
    ;[x, z] = outsideRoom(x, z, Math.max(r, d))
    let y = ground(x, z) + level - (quality && z < 0 ? 0.137 * h : 0)
    groundContact(x,z,.21+1.63*min(r,d),.51*sm(.02,.38,h+level))
    if (r > 0.42 && h + level > 0.36) obstacle(x, z, Math.min(r, d) * 0.77)
    let g = new T.SphereGeometry(1, quality ? 22 : 7, quality ? 16 : 5),
      pos = g.attributes.position
    let angle = rand() * 6,
      seed = rand() * 97,
      skew = rand() * 0.4 - 0.2
    for (let i = 0; i < pos.count; i++) {
      let X = pos.getX(i),
        Y = pos.getY(i),
        Z = pos.getZ(i)
      let irr = fbm((X + Y * 0.4) * 2 + seed, (Z - Y * 0.62) * 1.76, 4)
      let form = 1 + irr * 0.533
      let sharp = (a) => Math.sign(a) * Math.pow(abs(a), 0.796)
      pos.setXYZ(i, sharp(X) * form + Y * 0.086, sharp(Y) * form + skew * X, sharp(Z) * form)
    }
    g.computeVertexNormals()
    b.put(g, x, y, z, r, h, d, tint(0x655963, 0.53 + rand() * 0.49), stone, [0, angle, 0])
    let cover = 0.39 + rand() * 0.58
    for (let i = 0; i < pos.count; i++) {
      let X = pos.getX(i),
        Y = pos.getY(i),
        Z = pos.getZ(i),
        v = 1 - abs(Y)
      let cut = 1.13 * cover + 0.45 * fbm(X * 2.81 + seed, Z * 3.27, 3)
      let t = sm(cut - 0.45, cut + 0.035, Y)
      pos.setXYZ(
        i,
        X * (0.79 + t * 0.252),
        Y * (0.835 + 0.196 * t) + t * min(0.3, 0.206 / h),
        Z * (0.79 + t * 0.252),
      )
    }
    g.computeVertexNormals()
    b.put(g, x, y, z, r, h, d, 0xf7f7ff, snow, [0, angle, 0])
  }
  for (let loc of [
    [-0.41, -12.45, 1.3, 1.07, 1.02],
    [1.84, -10.94, 1.04, 0.78, 1.17],
    [-2.38, -10.4, 0.91, 0.66, 0.81],
    [-2.17, -8.7, 0.97, 0.812, 0.65],
    [-0.35, -6.02, 0.59, 0.26, 0.53],
    [-4.26, -8.99, 0.66, 0.711, 0.89],
    [3.44, -12.39, 1.41, 1.112, 1.27],
    [2.88, -11.05, 0.87, 0.603, 0.937],
    [9.5, -9.56, 1.25, 0.81, 1.12],
    [-3.19, -4.31, 1.17, 0.78, 0.944],
    [0.68, -4.27, 0.568, 0.134, 0.561],
    [6.62, -6.89, 0.606, 0.62, 0.751],
  ])
    rock(...loc)
  for (let i = 0; i < 435; i++) {
    let th = rand() * 6.28,
      d = 11 + rand() * 65,
      x = 4 + sin(th) * d,
      z = -14 + cos(th) * d,
      p = local(x, 0, z)
    if (
      (p.z > -14 && p.z < 7 && p.x > -11 && p.x < 8) ||
      (p.z > 0 && p.z < 27 && abs(p.x - 2) < 5) ||
      (z < 0 && x < 0 && x > z * 0.6 && d < 32)
    )
      continue
    let r = 0.22 + rand() ** 2 * (d > 55 ? 3.76 : 1.56)
    rock(x, z, r, r * (0.52 + rand() * 0.54), r * (0.57 + rand() * 0.52), -0.095, d < 25)
  }
  partition(b.emit(opaque), 39, 4, -12)
}
function shrubs() {
  let b = new Batch()
  function bush(x, z, h) {
    ;[x, z] = outsideRoom(x, z, h)
    let p = V(x, ground(x, z) - h * 0.19, z)
    for (let i = 0; i < Math.floor(7 + h * 7); i++) {
      let angle = rand() * 6.283,
        r = rand() * 0.68 * h,
        l = h * (0.45 + 0.73 * rand()),
        mid = p.clone().add(V(sin(angle) * r * 0.49, l * 0.64, cos(angle) * r * 0.49)),
        end = p.clone().add(V(sin(angle) * r, l, cos(angle) * r))
      let color = tint(0x976449, 0.52 + rand() * 0.69)
      b.rod(p, mid, h * 0.014, color, bark, h * 0.009, 4)
      b.rod(mid, end, h * 0.01, color, bark, h * 0.003, 4)
      for (let j = 0; j < 3; j++) {
        let m = mid.clone().lerp(end, rand() * 0.78),
          u = m.clone().add(V((rand() - 0.5) * 0.36, rand() * 0.23, (rand() - 0.5) * 0.24).multiplyScalar(h))
        b.rod(m, u, 0.006 * h, color, bark, 0.003 * h, 4)
        if (rand() < 0.46) b.ball(u.x, u.y, u.z, 0.047 * h, 0.029 * h, 0.044 * h, 0xffffff, snow, null, 5)
      }
    }
  }
  for (let a of [
    [1.47, -9.35, 0.81],
    [-1.36, -7, 0.55],
    [1.13, -6.98, 0.42],
    [-2.19, -4.84, 0.46],
    [-2.525, -4.26, 0.717],
    [5.95, -6.63, 0.72],
    [0.49, -8.72, 0.54],
    [-3.73, -8.21, 0.79],
    [8.794, -11.617, 0.76],
  ])
    bush(...a)
  for (let i = 0; i < 116; i++) {
    let x = rand() * 67 - 32,
      z = -43 + rand() * 61,
      p = local(x, 0, z)
    if ((p.z > -12 && p.z < 7 && p.x > -11 && p.x < 8) || (p.z > 0 && p.z < 29 && abs(p.x - 2) < 3.8))
      continue
    bush(x, z, 0.22 + rand() * 0.937)
  }
  partition(b.emit(opaque), 23, 4, -12)
}
export function land(frostData) {
  footprints()
  groundMesh()
  kicksled(restHeight)
  snowman(ground,frostData)
  outcrops()
  shrubs()
  return torches(ground)
}

export function resetTracks(){
  resetBootprints()
}
