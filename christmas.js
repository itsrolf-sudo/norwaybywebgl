import * as T from 'three'
import { V, U, scene, mat } from './main.js'
import { block, cabinFrame, quat } from './geo.js'
import { common } from './shaders.js'
import { ornaments, distantTrim, basket, blank, topper, lamp, satin } from './yuletide.js'

const { sin, cos, PI, max, min } = Math
const vertex = `
varying vec3 w,N,p,lightPos;
varying vec4 pigment;
#ifdef SPRAY
attribute float variant;
#else
attribute vec4 surface;
#endif
#ifdef USE_INSTANCING
attribute vec3 closest;
#endif
void main(){
 vec4 local=vec4(position,1.);
 vec3 n=normal;
 #ifdef USE_INSTANCING
 local=instanceMatrix*local;
 n=mat3(instanceMatrix)*n;
 lightPos=closest;
 #else
 lightPos=vec3(0.,-5.,0.);
 #endif
 #ifdef SPRAY
 p=vec3(uv.x,(uv.y+floor(variant))*.25,fract(variant));
 pigment=vec4(1.);
 #else
 p=position;
 pigment=surface;
 #endif
 vec4 point=modelMatrix*local;
 w=point.xyz;
 N=normalize(mat3(modelMatrix)*n);
 gl_Position=projectionMatrix*viewMatrix*point;
}`

const fragment =
  common +
  `
varying vec3 w,N,p,lightPos;
varying vec4 pigment;
uniform float fire2;
uniform vec3 treeOrigin;
uniform sampler2D tips;
const vec3 honey=vec3(1.,.48,.112);
float snowflake(vec2 q){
 float a=atan(q.y,q.x);
 vec2 h=vec2(cos(a-mod(a+.523599,1.047198)+.523599),sin(a-mod(a+.523599,1.047198)+.523599));
 vec2 t=vec2(dot(h,q),abs(dot(vec2(-h.y,h.x),q)));
 float arm=max(t.y-.047,t.x-.93);
 float forks=max(abs(abs(t.x-.56)-t.y)-.054,t.y-.226);
 return 1.-smoothstep(-.015,.036,min(arm,forks));
}
void main(){
 vec3 d=w-treeOrigin;
 vec3 v=normalize(eye-w),n=normalize(N);
 if(!gl_FrontFacing)n=-n;
 vec3 delta=lightPos-w;
 float glow=roomLights.x*.0018/(.00072+dot(delta,delta));
 float radial=length(d.xz)/max(.08,.81-.365*d.y);
 float ao=.084+.916*smoothstep(.12,1.,radial);
 float fire=fire2*(1.+.084*sin(tm*11.)+.049*sin(tm*23.4));
 // Lamp spill crosses the stair opening. Only the living switch powers bulbs.
 vec3 hearth=vec3(2.152,1.05,.499)-d;
 vec3 fromFire=normalize(hearth);
 fire*=5.2/(1.8+dot(hearth,hearth));
 vec3 kitchen=normalize(vec3(-4.45,2.08,-1.82)-d);
 float spill=roomLights.y*(.16+.12*sat(.5-d.x));
 float lamps=.76*roomLights.x+spill;
 vec3 key=normalize(vec3(.98,3.46,3.09)-d);
 #ifdef SPRAY
 vec4 needles=texture(tips,p.xy,-.67);
 if(needles.a<.34)discard;
 vec3 base=needles.rgb*needles.rgb*(.57+.62*p.z)*vec3(.56,.75,.87);
 vec3 lit=cold*.54+vec3(.34,.32,.16)*lamps*(.44+.65*abs(n.y));
 lit+=honey*(glow*3.08+fire*(.12+.58*sat(dot(n,fromFire)))*sat(d.x+.65)+spill*.65*sat(dot(n,kitchen)));
 lit+=sunTint*lightAt(w)*(.19+.81*sunlit(w))*(.56+abs(dot(n,solar)));
 vec3 rgb=base*lit*ao+vec3(.013,.026,.011)*ao*pow(1.-abs(dot(n,v)),4.);
 gl_FragColor=vec4(rgb,1.);
 #else
 float m=round(pigment.w);
 if(m==7.){gl_FragColor=vec4(mix(vec3(.05),vec3(22.,10.,2.4),roomLights.x),1.);return;}
 vec3 base=pigment.rgb;
 float rough=.74;
 if(m==2.)rough=.24;
 if(m==3.)rough=.095;
 if(m==4.){
   float u=atan(p.x,p.z)*1.59155;
   vec2 q=vec2(fract(u+.5)-.5,p.y/.029);
   float mask=max(snowflake(q*2.26),step(.53,abs(q.y))*step(abs(q.y),.618));
   mask=max(mask,step(.714,abs(q.y))*step(abs(q.y),.762));
   base=mix(base,vec3(.72,.004,.011),mask);
   rough=.25;
 }
 if(m==5. && abs(p.z)<.014)base=mix(base,vec3(1.,.88,.67),snowflake(p.xy/.032));
 if(m==6.){
   float crossDist=min(abs(p.x+.016),abs(p.y));
   base=mix(vec3(.84),vec3(.78,.005,.019),smoothstep(.0102,.011,crossDist));
   base=mix(vec3(.006,.019,.079),base,smoothstep(.005,.0058,crossDist));
 }
 if(m==5.||m==6.||m==8.)base*=.86+.25*hash(floor((p.xy+p.z*.67)*1250.));
 float direct=lightAt(w+n*.006)*(.17+.83*sunlit(w));
 vec3 fill=skyRatio*vec3(.05,.062,.08)+vec3(.164,.106,.07)*lamps+cold*max(0.,n.z);
 vec3 lit=fill+vec3(.58,.47,.34)*roomLights.x*sat(dot(n,key));
 lit+=honey*(fire*.64*sat(dot(n,fromFire))+spill*.85*sat(dot(n,kitchen))+glow*(.53+.81*sat(dot(n,normalize(delta)))));
 lit+=sunTint*direct*2.8*sat(dot(n,solar));
 vec3 r=reflect(-v,n);
 vec3 ref=skyRatio*textureLod(envMapLocal,r,rough*6.).rgb;
 float pane=smoothstep(.53,.85,r.z)*(1.-smoothstep(.3,.56,abs(r.y)));
 ref=ref*(.21+pane)+pane*skyRatio*vec3(.52,.46,.42)*smoothstep(.04,.12,abs(fract(r.x*3.4)-.5));
 float power=2./(rough*rough);
 ref+=honey*(spill*3.*pow(sat(dot(r,kitchen)),power)+3.*fire*pow(sat(dot(r,fromFire)),power)+roomLights.x*8.*pow(sat(dot(r,key)),power)+roomLights.x*13.*pow(sat(dot(r,normalize(delta))),power*2.));
 float fres=.056+.85*pow(1.-sat(dot(n,v)),5.);
 vec3 color=base*lit+ref*fres*(1.-rough);
 if(m==2.)color=base*(lit*.75+ref*.65+vec3(.24,.16,.07)*lamps);
 if(m==3.){
   color=color*vec3(.52,.27,.26)+ref*vec3(.23,.104,.091);
   vec2 glint=fract(r.xy*vec2(2.4,2.)+.5)-.5;
   color+=honey*roomLights.x*exp(-dot(glint,glint)*560.)*.8;
 }
 if(m==1.)color+=vec3(.064,.047,.034)*lamps*pow(sat(dot(n,key)),8.);
 if(m==5.||m==6.)color*=.71;
 gl_FragColor=vec4(color*(d.y<.304?.78*smoothstep(-.014,.046,d.y):.57+.43*ao),1.);
 #endif
}`

// Soft optical cores use the same depth buffer as the branches. One instanced
// quad per bulb, no screen-wide post effect and no shadow-casting point lights.
function halos(root, points) {
  const g = new T.PlaneGeometry(0.106, 0.106)
  const shader = mat(
    `
 varying vec2 q;
 void main(){
   q=uv*2.-1.;
   vec4 center=modelViewMatrix*instanceMatrix*vec4(0.,0.,0.,1.);
   center.xyz+=vec3(position.xy,.008);
   gl_Position=projectionMatrix*center;
 }`,
    `
 uniform vec2 roomLights;
 varying vec2 q;
 void main(){
    float r=length(q);
    float ray=exp(-45.*min(abs(q.x+.29*q.y),abs(q.y-.29*q.x)));
    float strength=exp(-5.7*r)*(1.36+ray*3.2)*(1.-smoothstep(.55,1.,r));
    gl_FragColor=vec4(vec3(1.,.385,.045)*strength*roomLights.x,1.);
 }`,
    { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
  )
  const lights = new T.InstancedMesh(g, shader, points.length)
  points.forEach((p, i) => lights.setMatrixAt(i, new T.Matrix4().setPosition(p)))
  root.add(lights)
  return lights
}

export function christmasTree(tips) {
  let seed = 241225
  const rng = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const x = -2.13,
    z = -5.11
  const root = new T.Group()
  root.name = 'Julegran'
  root.matrixAutoUpdate = false
  root.matrix.copy(cabinFrame).multiply(new T.Matrix4().makeTranslation(x, -0.0015, z))
  scene.add(root)
  block(x, z, 1.25, 1.25, 0, 1.98)
  const origin = new T.Vector3().setFromMatrixPosition(root.matrix)
  const uniforms = { ...U, tips: { value: tips }, treeOrigin: { value: origin } }
  const solid = mat(vertex, fragment, { side: T.DoubleSide, uniforms })
  const foliage = mat(vertex, fragment, { side: T.DoubleSide, uniforms, defines: { SPRAY: 1 } })
  const timber = blank(),
    bulbs = [],
    sprays = [],
    variations = []
  const point = (angle, y, r) => V(r * sin(angle), y, r * cos(angle))
  const radius = (y) => 0.617 - 0.359 * (y - 0.405)
  const thread = (a, b, r = 0.0013, color = 0x25281a) => timber.rod(a, b, r, color, satin, r, 4)
  const matrix = (pos, q, scale) => new T.Matrix4().compose(pos, q, scale)
  const unit = V(1, 1, 1)
  // Spiral the cable through the tips; vary sag and spacing within each turn.
  let last
  for (let i = 0; i <= 174; i++) {
    const t = i / 174,
      angle = t * PI * 16 + 0.48
    const y = 0.446 + 1.384 * t + 0.032 * sin(angle * 3) + 0.013 * cos(angle * 6)
    const pos = point(angle, y, max(0.079, radius(y) - 0.046 + 0.032 * cos(angle * 5)))
    if (last) thread(last, pos, 0.00105)
    last = pos
    bulbs.push(pos)
  }
  function instances(g, material, poses) {
    const mesh = new T.InstancedMesh(g, material, poses.length)
    const close = new Float32Array(poses.length * 3)
    const p = V()
    poses.forEach((m, i) => {
      mesh.setMatrixAt(i, m)
      p.setFromMatrixPosition(m)
      if (material === foliage) p.addScaledVector(V().setFromMatrixColumn(m, 0), 0.64)
      let best = 1e5,
        bulb
      for (const b of bulbs) {
        const d = b.distanceToSquared(p)
        if (d < best) {
          best = d
          bulb = b
        }
      }
      p.copy(bulb)
        .applyMatrix4(root.matrix)
        .toArray(close, i * 3)
    })
    g.setAttribute('closest', new T.InstancedBufferAttribute(close, 3))
    mesh.computeBoundingSphere()
    root.add(mesh)
    return mesh
  }
  const globes = blank()
  globes.ball(0, 0, 0, 0.0065, 0.007, 0.0065, 0xffffff, lamp, null, 5)
  instances(
    globes.geo(),
    solid,
    bulbs.map((p) => matrix(p, quat(0, 0, 0), unit)),
  )
  const aura = halos(root, bulbs)
  // Each shoot has a crossed pair of alpha-tested sprays. Store the second
  // plane after the first in the index buffer so LOD never reallocates a mesh.
  const card = new T.BufferGeometry()
  card.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [0, -0.5, 0, 1, -0.5, 0, 1, 0.5, 0, 0, 0.5, 0, 0, 0, -0.5, 1, 0, -0.5, 1, 0, 0.5, 0, 0, 0.5],
      3,
    ),
  )
  card.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 1], 2))
  card.setIndex([0, 1, 2, 2, 3, 0, 4, 5, 6, 6, 7, 4])
  card.computeVertexNormals()
  function spray(p, tip, width) {
    const dir = tip.clone().sub(p),
      length = dir.length()
    const q = new T.Quaternion()
      .setFromUnitVectors(V(1, 0, 0), dir.normalize())
      .multiply(quat(rng() * PI, 0, 0))
    sprays.push(matrix(p, q, V(length, width, width)))
    variations.push(4 * rng())
  }
  timber.cyl(0, 1.02, 0, 0.039, 1.72, 0x6d4928, satin, null, 0.008)
  for (let layer = 0; layer < 15; layer++) {
    const h = 0.394 + layer * 0.102,
      count = 14 - Math.floor(layer * 0.64)
    for (let j = 0; j < count; j++) {
      const a = ((j + 0.41 * rng()) * 2 * PI) / count + layer * 2.4
      const y = h + 0.066 * (rng() - 0.5),
        r = radius(y) * (0.79 + 0.24 * rng())
      const lift = 0.11 * rng() + layer * 0.004 - 0.046
      const path = (t) => point(a + 0.096 * sin(t * 4 + j), y + 0.053 * cos(t * 4.6) + t * lift, r * t)
      const base = path(0),
        mid = path(0.56),
        end = path(1)
      thread(base, mid, 0.006, 0x553619)
      thread(mid, end, 0.0035, 0x553619)
      const stages = Math.ceil(r * 13) + 2
      for (let i = 0; i < stages; i++) {
        const t = (i + 0.42) / stages
        const start = path(t)
        const len = min(0.177, r * (1 - t) + 0.032)
        spray(start, path(min(1.03, t + len / r)), 0.07)
        for (const side of [-1, 1]) {
          const angle = a + side * (0.42 + rng() * 0.69)
          const u = len * (0.78 + 0.47 * rng())
          const dest = start.clone().add(point(angle, (rng() - 0.39) * 0.115, u))
          spray(start, dest, 0.046 + 0.036 * rng())
          if (i % 2 === 0)
            spray(start, start.clone().add(point(angle + 0.23, 0.053 + rng() * 0.06, u * 0.65)), 0.064)
        }
      }
    }
  }
  const shapes = ornaments(),
    placements = shapes.map(() => [])
  // Stagger ornaments on adjacent whorls. Index order alternates the Nordic
  // ornaments and glass so all sides, including the stair view, are finished.
  const rows = [
    [4, 3, 6, 0, 1, 8, 7, 2, 3, 0, 6, 5, 1, 8, 2, 5],
    [1, 5, 2, 8, 3, 0, 2, 4, 5, 6, 1, 3, 8, 6],
    [2, 6, 4, 0, 1, 7, 5, 8, 6, 3, 0, 1, 5],
    [3, 0, 1, 8, 5, 6, 4, 2, 3, 1, 7],
    [7, 2, 5, 1, 3, 8, 0, 6, 4],
    [1, 6, 0, 4, 2, 5, 3, 8],
    [0, 3, 5, 6, 8],
  ]
  rows.forEach((row, k) =>
    row.forEach((kind, j) => {
      const angle = ((j + 0.235 * (rng() - 0.5)) * 2 * PI) / row.length + 0.32 - (k % 2) * 0.25
      const y = 0.485 + 0.195 * k + 0.089 * (rng() - 0.5)
      const r = radius(y) + 0.027 + 0.017 * rng()
      const pos = point(angle, y, r)
      const tilt = kind === 1 ? -0.85 + 0.48 * rng() : 0.23 * (rng() - 0.5)
      const turn = quat(0, angle + 0.42 * (rng() - 0.5), tilt)
      const s = 0.88 + rng() * 0.21
      placements[kind].push(matrix(pos, turn, V(s, s, s)))
      const top = V(
        kind === 1 ? -0.056 : 0,
        [0.059, 0.043, 0.028, 0.059, 0.015, 0.059, 0.012, 0.068, 0.041][kind],
        0,
      )
        .multiplyScalar(s)
        .applyQuaternion(turn)
        .add(pos)
      const anchor = point(angle, y + 0.132, r - 0.014)
      thread(top, anchor, 0.00165, kind % 2 ? 0xe0ad4c : 0xce0916)
      if (kind % 2 === 0) thread(top, anchor.clone().add(point(angle + PI / 2, 0, 0.012)), 0.0018, 0xbc1317)
      thread(anchor, point(angle, y + 0.119, r * 0.65), 0.0028, 0x41471d)
      spray(point(angle, y + 0.119, r * 0.65), point(angle, y + 0.157, r + 0.04), 0.069)
    }),
  )
  card.setAttribute('variant', new T.InstancedBufferAttribute(new Float32Array(variations), 1))
  instances(card, foliage, sprays)
  const detail = shapes.map((b, i) => instances(b.geo(), solid, placements[i]))
  basket(timber)
  topper(timber, 2.06)
  detail.push(timber.emit(solid, root))
  const distant = distantTrim(placements).emit(solid, root)
  distant.visible = false
  const center = origin.clone().add(V(0, 1, 0))
  // Shared buffers, range changes only when crossing distance thresholds.
  return (camera) => {
    const dist = camera.position.distanceToSquared(center)
    const far = dist > (distant.visible ? 46 : 53)
    if (far !== distant.visible) {
      distant.visible = far
      for (const child of detail) child.visible = !far
      card.setDrawRange(0, far ? 6 : 12)
    }
    aura.visible = dist < 310 && U.roomLights.value.x > 0
  }
}
