import { crystal } from './crystal.js'
import * as T from 'three'
import { Batch, block, world, cabinFrame, clamp, tint } from './geo.js'
import { near, U, V } from './main.js'
import { stoveSound, switchClick } from './sound.js'

const hx = 5.72,
  hz = -7.98,
  black = 0x1d1a19,
  pine = 0xc48754
let interior, leaf, mist, handle, aperture, windowBox
export let stove
let target = false,
  power = false,
  slide = 0,
  heat = 0
export let doorOffset = 0
export const inSauna = (p) => p.x > 5.1 && p.x < 7.7 && p.z >= -10.25 && p.z < -7.36
const touches = (p, dx) => Math.abs(p.z + 10.075) < 0.26 && p.x > 5.07 + dx && p.x < 6.36 + dx
export const saunaBlocks = (p) => touches(p, doorOffset)
export const saunaPrompt = (i) =>
  i ? (power ? 'Turn sauna off' : 'Turn sauna on') : target ? 'Close sauna door' : 'Open sauna door'
export function useSauna(i) {
  if (i) power = !power
  else target = !target
  switchClick(i ? stove : handle, i ? power : target)
}
const aim = new T.Vector3(),
  dir = new T.Vector3()
export function updateSauna(p, camera, dt) {
  if (!leaf) return -1
  if (slide !== Number(target)) {
    const next = clamp(slide + (target ? 1 : -1) * dt * 1.28)
    const shift = 0.89 * next * next * (3 - 2 * next)
    if (touches(p, shift)) target = !target
    else {
      slide = next
      U.fittings.value.y = leaf.position.x = doorOffset = shift
    }
  }
  if (power || heat) {
    heat = clamp(heat + dt * (power ? 0.185 : -0.124))
    stoveSound(stove, heat, inSauna(p) || camera.position.distanceToSquared(stove) < 22)
  }
  if (camera.position.y > 2.5 || p.x < 5 || p.x > 8 || p.z < -12.25 || p.z > -7.4) return -1
  camera.getWorldDirection(dir)
  if (
    inSauna(p) &&
    camera.position.distanceToSquared(stove) < 3.7 &&
    aim.copy(stove).sub(camera.position).normalize().dot(dir) > 0.52
  )
    return 1
  if (
    Math.abs(p.z + 10.075) < 1.85 &&
    p.x < 7.02 &&
    (aim.copy(handle).sub(camera.position).normalize().dot(dir) > 0.38 || Math.abs(p.z + 10.075) < 0.38)
  )
    return 0
  return -1
}
const frustum = new T.Frustum(),
  vp = new T.Matrix4()
export function saunaView(p, camera, bathOpen) {
  frustum.setFromProjectionMatrix(vp.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
  const inside = inSauna(p),
    through = frustum.intersectsBox(aperture)
  const outside = p.z > -7.39 && p.x > 5 && frustum.intersectsBox(windowBox)
  interior.visible =
    inside || outside || (through && p.z < -10.24 && p.z > -15.2 && p.x < 9.32 && (p.x > 5 || bathOpen > 0))
  const visible = interior.visible && heat > 0 && frustum.intersectsSphere(stoveBounds)
  U.saunaPlume.value.w = visible ? heat : 0
  mist.visible = visible && heat > 0.29
  return inside || through
}
let stoveBounds

// All wood, basalt, terry cloth and steel use the cabin's packed normal/grain maps.
const vertexShader = `
attribute vec4 surface;
varying vec4 a;
varying vec3 p,n,v;
void main(){
 a=surface;p=position;n=normal;
 vec4 w=modelMatrix*vec4(position,1.);
 v=(cameraPosition-w.xyz)*mat3(modelMatrix);
 gl_Position=projectionMatrix*viewMatrix*w;
}`
const fragmentShader = `
varying vec4 a;
varying vec3 p,n,v;
uniform sampler2D joinery,schist,twill;
uniform vec3 solar,sunTint,skyRatio;
uniform mat4 modelMatrix;
uniform vec4 saunaPlume;

float spot(vec2 d){return exp(-dot(d,d));}
void main(){
 vec3 N=normalize(n),V=normalize(v),base=a.rgb;
 int m=int(a.w+.5);
 vec2 uv=abs(N.y)>.6?p.xz:vec2(abs(N.x)>.6?p.z:p.x,p.y);
 vec3 dat=vec3(.5);
 float rough=.52;
 if(m<2){
   if(m==1)uv=vec2(abs(N.x)>.6?p.y:p.x,p.z);
   vec2 grain=uv;
   float board=floor(uv.x*7.5);
   uv.y+=sin(board*71.3)*9.;
   float jitter=fract(sin(board*4.7+floor(uv.y*1.12))*351.);
   vec2 knot=vec2(fract(uv.x*7.5)-.23-.54*jitter,fract(uv.y*1.12)-.5)*vec2(5.,24.);
   float r=length(knot);
   uv.x+=.024*knot.x*exp(-r);
   dat=texture(joinery,uv*vec2(3.2,.48)).rgb;
   base*=max(.32,1.+1.67*(dat.b-.5)+.54*(texture(joinery,uv*vec2(9.,.83)).b-.5));
   base*=1.-.66*exp(-r*r)+.097*sin(19.*r)*exp(-r);
   float pores=texture(joinery,uv*vec2(17.,2.4)).b-.5;
   float satin=smoothstep(.58,.97,N.y)*smoothstep(.38,.76,p.y);
   base*=1.+.42*pores-.086*satin;
   dat.rg+=.16*(texture(joinery,uv*vec2(9.,.83)).rg-.5);
   rough=clamp(.51-.085*satin+.22*pores+.12*(dat.b-.5),.36,.69);
   if(m==1 && N.y>.8 && p.y<1. && p.x>6.55){
     float start=p.y>.7?7.047:6.61;
     float seam=abs(fract((grain.x-start)/.114+.5)-.5);
     base*=1.-.24*smoothstep(.36,.49,seam);
   }
 }else if(m==2 || m==3 || m==4){
   dat=m==4?texture(twill,uv*4.).rgb:texture(schist,(uv+p.y*.31)*(m==3?6.:1.62)).rgb;
   base*=max(.34,1.+(dat.b-.5)*1.68);
   rough=m==2?.39:.75;
   if(m==3){
     vec3 grit=texture(schist,(uv+p.z*.37+p.x*.63)*18.).rgb;
     base*=.55+.76*grit.b;
     dat.rg+=.44*(grit.rg-.5);
     rough=.58+.33*grit.b;
   }
   if(m==4)base*=1.+.33*pow(1.-abs(dot(N,V)),3.);
 }else if(m==5){
   rough=.31;
   base*=.89+.22*texture(schist,uv*8.).b;
 }else rough=.28;
 N=normalize(N+vec3(dat.r-.5,dat.g-.5,dat.r-dat.g)*(m==3?.81:.23));
 vec3 R=reflect(-V,N);
 vec2 b=p.xy;
 float light=exp(-5.6*length(b-vec2(7.52,1.37)))+exp(-5.*length(b-vec2(7.13,.73)))+
             .5*exp(-6.*length(b-vec2(7.53,1.61)));
 light*=smoothstep(-10.14,-9.84,p.z)*(1.-smoothstep(-7.68,-7.34,p.z));
 vec3 day=skyRatio*vec3(.59,.72,.97)*(.64+max(0.,solar.y));
 vec3 L=vec3(1.,.45,.175)*(.29+4.4*light);
 vec3 win=vec3(6.,1.56,-7.4)-p;
 L+=day*(.19+max(0.,dot(N,normalize(win))))/(.56+dot(win,win));
 if(m==1 && p.x>7.43 && p.y>1.32 && p.y<1.59) L*=.26;
 if(m==4)L*=.47+.26*abs(N.y);
 if(m==3)L*=.68+.69*max(N.y,0.);
 float edge=min(min(p.x-5.3,7.61-p.x),min(-7.44-p.z,p.z+10.16));
 float ao=.57+.43*smoothstep(0.,.24,edge+.25*length(N.xz));
 ao*=.54+.46*smoothstep(0.,.23,p.y+abs(N.y));
 if(m==2)ao*=1.-.85*spot((p.xz-vec2(5.72,-7.98))/.32)-.52*smoothstep(6.29,6.64,p.x);
 if(m==1 && p.y<.48)ao*=1.-.88*spot((p.xz-vec2(6.81,-9.46))/.15);
 if(m==1 && p.y>.93)ao*=1.-.78*spot((p.xz-vec2(7.23,-8.13))/vec2(.34,.3));
 if(m==0 && N.z<-.8)ao*=1.-.8*spot((p.xy-vec2(6.98,1.85))/.132);
 float heat=saunaPlume.w;
 float bounce=exp(-3.6*abs(p.y-.62))*smoothstep(6.27,7.52,p.x);
 L+=vec3(.22,.095,.032)*bounce*(.35+.65*max(0.,N.y));
 L+=vec3(1.,.17,.02)*heat*exp(-4.*length(p-vec3(5.72,.66,-7.98)));
 float shine=pow(max(0.,dot(R,normalize(win))),4./rough);
 vec3 c=base*L*ao+day*shine*(1.-rough)*.21/(.6+dot(win,win));
 c+=vec3(1.,.51,.24)*pow(max(0.,R.x),22.)*(.022+light*.09);
 if(m==6)c+=heat*heat*vec3(2.1,.22,.02);
 if(m==3)c+=vec3(.49,.065,.009)*heat*heat*max(0.,1.-length(p.xz-vec2(5.72,-7.98))*5.2);
 if(m==7)c+=vec3(4.,1.32,.21);
 if(m==8 || p.x>7.76 || p.z> -7.30 || p.y<-.04){
   c=base*(day*.53+sunTint*vec3(1.9,2.96,4.06)*max(0.,dot(mat3(modelMatrix)*N,solar)));
 }
 gl_FragColor=vec4(c,1.);
}`
function batch() {
  const b = new Batch()
  b.uvShift = 0
  return b
}
export function installSauna() {
  const root = new T.Group()
  root.applyMatrix4(cabinFrame)
  near.add(root)
  interior = new T.Group()
  leaf = new T.Group()
  leaf.userData.liveShadow=true
  root.add(interior)
  interior.add(leaf)
  stove = world(hx, 0.84, hz)
  handle = world(5.72, 1.26, -10.075)
  aperture = new T.Box3().setFromCenterAndSize(handle, V(1.13, 2.6, 0.75))
  windowBox = new T.Box3().setFromCenterAndSize(world(6, 1.55, -7.4), V(1.6, 1.3, 0.85))
  stoveBounds = new T.Sphere(world(hx, 1.28, hz), 1.58)
  U.saunaPlume.value.set(stove.x, 1.21, stove.z, 0)
  const mat = new T.ShaderMaterial({ uniforms: U, vertexShader, fragmentShader, side: T.DoubleSide })
  const shell = batch(),
    b = batch(),
    B = b.box.bind(b),
    E = shell.box.bind(shell)
  const timber = 0x69432c
  E(6.4, -2.55, -8.82, 2.76, 5.04, 2.83, 0x504840, 2)
  E(6.42, 2.65, -8.77, 2.86, 0.55, 2.97, timber, 0)
  E(6.46, 3.05, -8.69, 2.94, 0.31, 2.99, 0xfafaff, 8, null, 0.13)
  E(7.7, 1.2, -8.8, 0.16, 2.4, 2.78, timber, 0)
  E(5.18, 1.2, -8.8, 0.21, 2.4, 2.78, timber, 0)
  for (const [x, y, w, h] of [
    [6.43, 0.5, 2.7, 1],
    [6.43, 2.25, 2.7, 0.3],
    [5.29, 1.55, 0.42, 1.1],
    [7.14, 1.55, 1.28, 1.1],
  ])
    E(x, y, -7.36, w, h, 0.15, timber, 0)
  for (let i = 0; i < 18; i++) E(7.79, 1.2, -10.12 + i * 0.156, 0.034, 2.4, 0.152, timber, 0)
  shell.emit(mat, root)
  block(5.19, -8.81, 0.24, 2.76, 0, 3.3)
  block(7.69, -8.81, 0.23, 2.76, 0, 3.3)
  block(6.43, -7.36, 2.72, 0.18, 0, 3.3)
  block(7.08, -8.72, 1.06, 2.56, 0, 1)
  block(hx, hz, 0.39, 0.39, 0, 0.92, 0.24)
  let seed = 161
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const board = () => tint(pine, 0.77 + 0.35 * rand())
  for (let i = 0; i < 20; i++) {
    for (const x of [5.304, 7.596]) B(x, 1.19, -10.092 + i * 0.136, 0.036, 2.38, 0.134, board(), 0)
    const x = 5.33 + i * 0.118
    B(x, 2.371, -8.8, 0.116, 0.04, 2.74, board(), 1)
    if (x < 5.5 || x > 6.5) B(x, 1.19, -7.45, 0.116, 2.38, 0.036, board(), 0)
    else {
      B(x, 0.5, -7.45, 0.116, 1, 0.036, board(), 0)
      B(x, 2.24, -7.45, 0.116, 0.28, 0.036, board(), 0)
    }
  }
  for (const x of [5.5, 6.5]) B(x, 1.55, -7.417, 0.084, 1.22, 0.248, pine, 0, null, 0.004)
  for (const y of [1, 2.1]) B(6, y, -7.438, 1.12, 0.081, 0.29, pine, 0, null, 0.005)
  B(6.45, -0.029, -8.91, 2.38, 0.048, 2.92, 0x322e2c, 2)
  for (let i = 0; i < 5; i++)
    for (let j = 0; j < 6; j++)
      B(
        5.55 + 0.46 * i,
        -0.012,
        -10.13 + 0.49 * j,
        0.457,
        0.028,
        0.487,
        tint(0x74685c, 0.77 + 0.3 * rand()),
        2,
        null,
        0.002,
      )
  B(5.59, 2.445, -10.263, 1.06, 0.49, 0.218, 0x927159, 0)
  B(5.19, 1.1, -10.261, 0.26, 2.2, 0.223, pine, 0)
  for (const x of [5.296, 6.126]) B(x, 1.1, -10.27, 0.049, 2.2, 0.248, pine, 0, null, 0.004)
  B(5.71, 2.197, -10.268, 0.886, 0.069, 0.25, pine, 0)
  B(6.16, 2.17, -10.077, 1.82, 0.08, 0.106, black, 5)
  B(5.71, 0.005, -10.249, 0.79, 0.01, 0.26, black, 5)
  for (let i = 0; i < 11; i++) B(6.19 + i * 0.134, 1.18, -10.147, 0.132, 2.36, 0.016, board(), 0)
  // Slatted shelves and recessed light channels
  for (const [x, y, num] of [
    [6.61, 0.435, 4],
    [7.047, 0.914, 5],
  ]) {
    for (let i = 0; i < num; i++)
      B(x + i * 0.114, y, -8.728, 0.109, 0.052, 2.51, tint(0xe3ad79, 0.82 + rand() * 0.21), 1, null, 0.005)
    B(x - 0.026, y - 0.093, -8.728, 0.05, 0.14, 2.5, pine, 1, null, 0.005)
    for (const z of [-9.92, -8.77, -7.58]) B(x + 0.036, (y - 0.12) / 2, z, 0.078, y - 0.12, 0.083, pine, 0)
  }
  for (const y of [1.391, 1.52]) B(7.494, y, -8.73, 0.048, 0.116, 2.51, board(), 1, null, 0.006)
  for (const y of [1.339, 1.57]) B(7.532, y, -8.73, 0.015, 0.009, 2.43, 0xffaf58, 7)
  B(7.095, 0.841, -8.73, 0.013, 0.01, 2.4, 0xffaa44, 7)
  furnishings(b, rand)
  b.emit(mat, interior)
  const glass = new T.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    vertexShader: `varying vec3 v; void main(){vec4 w=modelMatrix*vec4(position,1.);v=(cameraPosition-w.xyz)*mat3(modelMatrix);gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${crystal}
      uniform vec3 skyRatio;
      varying vec3 v;
      void main(){
        vec3 r=normalize(v);
        float streak=pow(max(0.,cos(r.x*13.+.5)),65.);
        vec3 light=skyRatio*vec3(.15,.19,.22)+vec3(1.,.49,.17)*(.062+.48*streak);
        gl_FragColor=vec4(light,.028+.55*glassF(abs(r.z)));
      }`,
  })
  for (const [parent, x, y, z, w, h] of [
    [leaf, 5.715, 1.079, -10.075, 0.85, 2.14],
    [interior, 6, 1.55, -7.355, 1, 1.1],
  ]) {
    const pane = new T.Mesh(new T.PlaneGeometry(w, h), glass)
    pane.position.set(x, y, z)
    parent.add(pane)
  }
  const moving = batch()
  for (const x of [5.29, 6.14]) moving.box(x, 1.08, -10.075, 0.013, 2.145, 0.017, 0x364344, 5)
  for (const side of [-1, 1]) {
    for (const y of [0.865, 1.386])
      moving.box(5.41, y, -10.075 + side * 0.023, 0.032, 0.037, 0.047, black, 5, null, 0.004)
    moving.box(5.41, 1.125, -10.075 + side * 0.044, 0.032, 0.56, 0.035, black, 5, null, 0.006)
  }
  moving.emit(mat, leaf)
  mist = steam()
  interior.add(mist)
  root.traverse((o) => o.layers.enable(1))
  if (DEBUG)
    window.sauna = {
      useSauna,
      updateSauna,
      get state() {
        return { doorOffset, heat, power, target }
      },
    }
}

function furnishings(b, rand) {
  const pi = Math.PI,
    tau = 2 * pi
  // Open steel basket, recessed heating core and irregular layers of basalt.
  b.cyl(hx, 0.42, hz, 0.178, 0.77, 0x181412, 6, null, 0.178, 30)
  b.cyl(hx, 0.062, hz, 0.236, 0.074, black, 5, null, 0.236, 40)
  b.put(
    new T.LatheGeometry(
      [
        [0.227, 0.76],
        [0.236, 0.76],
        [0.236, 0.817],
        [0.233, 0.82],
        [0.227, 0.82],
        [0.227, 0.76],
      ].map((t) => new T.Vector2(...t)),
      40,
    ),
    hx,
    0,
    hz,
    1,
    1,
    1,
    black,
    5,
  )
  for (let i = 0; i < 28; i++) {
    const a = (tau * i) / 28
    b.cyl(hx + 0.231 * Math.cos(a), 0.426, hz + 0.231 * Math.sin(a), 0.005, 0.71, black, 5, null, 0.005, 6)
  }
  const stone = new T.IcosahedronGeometry(1, 1)
  const vertices = stone.attributes.position
  for (let i = 0; i < vertices.count; i++) {
    const p = V().fromBufferAttribute(vertices, i)
    p.multiplyScalar(0.98 + 0.112 * Math.sin(8 * p.x + 4 * p.y - 3 * p.z))
    vertices.setXYZ(i, p.x, p.y, p.z)
  }
  stone.computeVertexNormals()
  for (let j = 0; j < 10; j++) {
    const count = j < 9 ? 15 : 10,
      r = j < 9 ? 0.169 : 0.118
    for (let i = 0; i < count; i++) {
      const a = (tau * (i + j * 0.46 + rand() * 0.19)) / count
      b.put(
        stone,
        hx + r * Math.cos(a),
        0.109 + j * 0.082 + rand() * 0.018,
        hz + r * Math.sin(a),
        0.057,
        0.052,
        0.059,
        tint(0x655e59, 0.43 + rand() * 0.81),
        3,
        [rand(), rand(), rand()],
      )
    }
  }
  for (let i = 0; i < 7; i++)
    b.put(
      stone,
      hx + 0.057 * Math.cos(i),
      0.866 + rand() * 0.035,
      hz + 0.057 * Math.sin(i),
      0.07,
      0.061,
      0.074,
      0x59514a,
      3,
      [i, i * 0.3, 1],
    )
  b.box(hx, 0.5, hz - 0.242, 0.098, 0.155, 0.034, black, 5, null, 0.008)
  b.cyl(hx, 0.48, hz - 0.27, 0.031, 0.037, 0x666260, 5, [pi / 2, 0, 0], 0.031, 20)
  b.box(hx, 0.548, hz - 0.261, 0.038, 0.006, 0.004, black, 6)
  // Pail, rolled lip, water and turned ladle.
  const x = 6.81,
    z = -9.46
  b.put(
    new T.LatheGeometry(
      [
        [0, 0],
        [0.096, 0],
        [0.102, 0.012],
        [0.122, 0.218],
        [0.124, 0.222],
        [0.119, 0.224],
        [0.115, 0.215],
        [0.095, 0.012],
        [0, 0.012],
      ].map((t) => new T.Vector2(...t)),
      36,
    ),
    x,
    0.461,
    z,
    1,
    1,
    1,
    black,
    5,
  )
  b.cyl(x, 0.575, z, 0.108, 0.003, 0x151210, 5, null, 0.108, 32)
  // Rolled bucket lip and riveted bail.
  b.put(new T.TorusGeometry(.122,.003,6,36).rotateX(Math.PI/2),x,.683,z,1,1,1,black,5)
  for(const side of [-1,1]) b.ball(x+side*.119,.651,z,.006,.006,.006,0x80766a,5,null,8)
  for(let i=0;i<16;i++){
    const end=t=>V(x+.119*Math.cos(t),.651-.045*Math.sin(t),z+.122*Math.sin(t))
    b.rod(end(i*pi/16),end((i+1)*pi/16),.0023,black,5,.0023,6)
  }
  b.ball(x + 0.035, 0.584, z, 0.051, 0.02, 0.042, pine, 1, null, 14)
  b.rod(V(x + 0.024, 0.58, z), V(x - 0.129, 0.86, z + 0.055), 0.009, 0xd49450, 0, 0.014, 12)
  // Continuous cloth profile follows both seats. Ripple depth increases at the hem.
  const cloth = new T.PlaneGeometry(1, 1, 24, 32),
    pos = cloth.attributes.position
  const path = new T.CatmullRomCurve3(
    [
      [7.47, 0.962],
      [7.16, 0.964],
      [7.002, 0.96],
      [6.96, 0.922],
      [6.944, 0.69],
      [6.898, 0.495],
      [6.79, 0.477],
    ].map(([x, y]) => V(x, y, 0)),
  )
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i),
      t = 0.5 - pos.getY(i),
      q = path.getPointAt(t)
    const fold =
      0.009 * Math.sin(34 * u + 3 * t) + 0.005 * Math.sin(60 * u + 5 * t) + 0.003 * Math.cos(93 * u)
    pos.setXYZ(
      i,
      q.x - fold * Math.sin(pi * t) - u * 0.055 * t,
      q.y + fold * Math.abs(Math.cos(pi * t)),
      -8.13 + u * (0.51 + 0.085 * t) + 0.027 * Math.sin(5 * t),
    )
  }
  cloth.computeVertexNormals()
  b.put(cloth, 0, 0, 0, 1, 1, 1, 0x706c69, 4)
  b.box(7.231, 0.954, -8.11, 0.47, 0.026, 0.48, 0x66625f, 4, null, 0.012)
  // Brass dial and needle on the end wall.
  for (const [r, d, c] of [
    [0.117, -7.49, 0x825731],
    [0.105, -7.51, 0xceb386],
  ])
    b.cyl(6.976, 1.862, d, r, 0.031, c, 5, [pi / 2, 0, 0], r, 40)
  for (let i = -12; i <= 12; i++) {
    const a = i * 0.198
    b.box(
      6.976 + 0.084 * Math.sin(a),
      1.862 + 0.084 * Math.cos(a),
      -7.527,
      0.003,
      i % 3 ? 0.009 : 0.02,
      0.002,
      black,
      5,
      [0, 0, -a],
    )
  }
  b.rod(V(6.955, 1.845, -7.531), V(7.029, 1.912, -7.531), 0.004, black, 5, 0.001)
}
function steam() {
  const mat = new T.ShaderMaterial({
    uniforms: U,
    transparent: true,
    depthWrite: false,
    vertexShader: `varying vec2 st;
    uniform float tm;
    varying float fade,eddy;
    void main(){st=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);
      float seed=float(gl_InstanceID);eddy=fract(seed*.618);
      float age=fract(tm*(.238+.009*seed)+seed*.381966);
      fade=smoothstep(0.,.16,age)*(1.-smoothstep(.38,1.,age));
      float phase=seed*9.17+age*4.;
      p.xyz+=mat3(modelViewMatrix)*vec3((.075+.22*age)*sin(phase)+.26*age*age,
         1.49*age,-.32*age*age+.095*cos(phase));
      p.xy+=position.xy*vec2(.32+.79*age,.48+.61*age);gl_Position=projectionMatrix*p;}`,
    fragmentShader: `uniform highp sampler3D noise3;uniform float tm;uniform vec4 saunaPlume;
    varying vec2 st;
    varying float fade,eddy;
    uniform vec3 solar,sunTint,skyRatio;
    void main(){
      float y=st.y,x=st.x-.5;
      vec3 q=vec3(st.x*.23+eddy,y*.41-tm*.105,tm*.064+eddy*.78);
      float f=texture(noise3,q*.61).r;
      x+=(f-.5)*(.19+y*.46)+.072*sin(8.*y-tm*1.8+eddy*6.);
      float density=smoothstep(.32,.74,texture(noise3,q+f*.057).r*.74+.26*texture(noise3,q*2.37).r);
      float plume=exp(-x*x/(.009+y*.047))*smoothstep(0.,.12,y)*(1.-smoothstep(.27,1.,y));
      float pulse=.63+.37*sin(tm*1.51-y*5.+sin(tm*.83));
      vec3 lit=vec3(.85,.59,.39)+skyRatio*vec3(.35,.46,.64)*(.34+max(0.,solar.y));
      float edge=1.-smoothstep(.29,.5,abs(st.x-.5));
      gl_FragColor=vec4(lit,.41*fade*edge*plume*density*(.56+pulse)*smoothstep(.29,.95,saunaPlume.w));}`,
  })
  const plane = new T.InstancedMesh(new T.PlaneGeometry(1, 1), mat, 9)
  plane.frustumCulled = false // saunaView tests the whole plume
  plane.position.set(hx, .894, hz)
  return plane
}

export function resetSauna(){
  target=power=false
  heat=slide=doorOffset=leaf.position.x=0
  stoveSound(stove,0,false)
}
