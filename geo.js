import { trollShadow } from './troll-shadow.js'
import { crystal } from './crystal.js'
import { definitions, materials } from './finishes.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { V, rand, mat, near, scene, add } from './main.js'
import { common } from './shaders.js'
const { PI, sin, cos, floor, abs, max, min, pow, sqrt } = Math
export const clamp = (v, a = 0, b = 1) => max(a, min(v, b))
export const sm = (a, b, v) => {
  let x = clamp((v - a) / (b - a))
  return x * x * (3 - 2 * x)
}
const table = Array.from({ length: 32768 }, rand)
export function noise(x, y) {
  let i = floor(x),
    j = floor(y),
    k = i + 173 * j
  let dx = x - i,
    dy = y - j
  dx *= dx * (3 - 2 * dx)
  dy *= dy * (3 - 2 * dy)
  return (
    (1 - dy) * ((1 - dx) * table[k & 32767] + dx * table[(k + 1) & 32767]) +
    dy * ((1 - dx) * table[(k + 173) & 32767] + dx * table[(k + 174) & 32767])
  )
}
export function fbm(x, z, n = 5) {
  let a = 0.5,
    s = 0
  for (let i = 0; i < n; i++) {
    s += a * (noise(x, z) - 0.5)
    a *= 0.54
    let nx = x * 1.74 - z * 1.3
    z = x * 1.3 + z * 1.74
    x = nx
  }
  return s
}
export const stone = 2,
  wood = 1,
  metal = 3,
  cloth = 4,
  snow = 5,
  leaf = 6,
  emissive = 7,
  glass = 8,
  ice = 9,
  bark = 10
export const C = cos(0.39),
  S = sin(0.39)
export const world = (x, y, z) => V(6.32 + x * C - z * S, y, -19.6 + z * C + x * S)
export const local = (x, y, z) => V((x - 6.32) * C + (z + 19.6) * S, y, (z + 19.6) * C - (x - 6.32) * S)
export const cabinFrame = new T.Matrix4().makeRotationY(-0.39).setPosition(world(0, 0, 0))
const cube = new T.BoxGeometry(),
  cache = {},
  col = new T.Color(),
  v = V(),
  n = V(),
  q = new T.Quaternion(),
  rot = new T.Euler(),
  up = V(0, 1, 0),
  mt = new T.Matrix4(),
  nm = new T.Matrix3(),
  one = V(1, 1, 1)
export const quat = (x, y, z) => new T.Quaternion().setFromEuler(new T.Euler(x, y, z))
export const tint = (c, k) => new T.Color(c).multiplyScalar(k)
export const placeParts = Array.from({length:3},()=>({}))
export class Batch {
  constructor(base = new T.Matrix4()) {
    this.base = base
    this.p = []
    this.i = []
    this.a = []
    this.n = []
    this.u = []
  }
  put(g, x, y, z, sx, sy, sz, c, m = 0, r = null, ao = 1, tiling = 1) {
    let attr = g.attributes,
      P = attr.position,
      N = attr.normal,
      I = g.index,
      offset = this.p.length / 3
    col.set(c)
    if (!r) q.identity()
    else if (r.isQuaternion) q.copy(r)
    else q.setFromEuler(rot.set(...r))
    mt.compose(v.set(x, y, z), q, n.set(sx, sy, sz)).premultiply(this.base)
    nm.getNormalMatrix(mt)
    let shift = this.uvShift ?? rand() * 7
    const box = g === cube
    if (this.panels && box) this.panels.push([offset, 4])
    let dims = g.dimensions || [sx, sy, sz]
    let axis = dims.indexOf(Math.max(...dims))
    for (let j = 0; j < P.count; j++) {
      v.fromBufferAttribute(P, j).applyMatrix4(mt)
      n.fromBufferAttribute(N, j).applyNormalMatrix(nm).normalize()
      let f = typeof ao === 'number' ? ao : ao(v, n, j)
      // Taper the existing candle sphere. Store height and a shared wick phase.
      if (m === 72) {
        const height = .5 + .5 * P.getY(j)
        const taper = .97 - .78 * height * height
        v.x = mt.elements[12] + (v.x - mt.elements[12]) * taper
        v.z = mt.elements[14] + (v.z - mt.elements[14]) * taper
        this.u.push(height, 17 * mt.elements[12] + 11 * mt.elements[14])
      }
      this.p.push(v.x, v.y, v.z)
      this.n.push(n.x, n.y, n.z)
      this.a.push(col.r * f, col.g * f, col.b * f, typeof m === 'number' ? m : m(v, n, j))
      if (m === 72) continue
      let a = P.getX(j) * sx,
        b = P.getY(j) * sy,
        d = P.getZ(j) * sz
      if (this.panels) {
        if (m >= 22 || m === 20 || m === 13 || m === 14 || m === 15) {
          this.u.push(attr.uv.getX(j), 1 - attr.uv.getY(j))
          continue
        }
        let i = axis
        let xyz = [a, b, d],
          normal = [abs(N.getX(j)), abs(N.getY(j)), abs(N.getZ(j))]
        if (normal[i] > 0.8) i = (i + 1) % 3
        let other = normal[(i + 1) % 3] < normal[(i + 2) % 3] ? (i + 1) % 3 : (i + 2) % 3
        this.u.push(shift + xyz[other], shift * 0.7 + xyz[i])
        continue
      }
      this.u.push(
        shift + tiling * (sy > sx && sy > sz ? b : a + d),
        tiling * (sy > sx && sy > sz ? a + d : b + (Math.min(sx, sz) / Math.max(sx, sz)) * (a - d)),
      )
    }
    if(this.ranges)this.ranges.push(this.i.length,offset,this.p.length/3)
    if (I) for (let j = 0; j < I.count; j++) this.i.push(I.getX(j) + offset)
    else for (let j = 0; j < P.count; j++) this.i.push(j + offset)
    return this
  }
  box(x, y, z, w, h, d, c, m, r, bevel = 0, ao = 1) {
    if (bevel) {
      let key = [w, h, d, bevel].join('|')
      let g = (cache[key] ??= new RoundedBoxGeometry(w, h, d, 1, bevel))
      g.dimensions = [w, h, d]
      return this.put(g, x, y, z, 1, 1, 1, c, m, r, ao)
    }
    return this.put(cube, x, y, z, w, h, d, c, m, r, ao)
  }
  ball(x, y, z, w, h, d, c, m, r, k = 8, ao = 1) {
    let g = (cache['s' + k] ??= new T.SphereGeometry(1, k, Math.round(k * 0.66)))
    return this.put(g, x, y, z, w, h, d, c, m, r, ao)
  }
  cyl(x, y, z, r, h, c, m, turn, rt = r, k = 12) {
    let id = 'c' + k + '_' + (rt / r).toFixed(2),
      g = (cache[id] ??= new T.CylinderGeometry(rt / r, 1, 1, k))
    return this.put(g, x, y, z, r, h, r, c, m, turn)
  }
  rod(a, b, r, c, m, rt = r, k = 7) {
    let d = b.clone().sub(a),
      p = b.clone().lerp(a, 0.5)
    return this.cyl(
      p.x,
      p.y,
      p.z,
      r,
      d.length(),
      c,
      m,
      new T.Quaternion().setFromUnitVectors(up, d.normalize()),
      rt,
      k,
    )
  }
  tri(a, b, d, c, m, ao = 1) {
    n.crossVectors(v.subVectors(b, a), d.clone().sub(a)).normalize()
    let i = this.p.length / 3
    col.set(c).multiplyScalar(ao)
    for (let j of [a, b, d]) {
      j.applyMatrix4(this.base)
      this.p.push(j.x, j.y, j.z)
      this.a.push(col.r, col.g, col.b, m)
      this.n.push(n.x, n.y, n.z)
      this.u.push(j.x, j.y)
    }
    this.i.push(i, i + 1, i + 2)
  }
  geo() {
    let g = new T.BufferGeometry()
    for (let [k, a, h] of [
      ['position', this.p, 3],
      ['normal', this.n, 3],
      ['surface', this.a, 4],
      ['uv', this.u, 2],
    ])
      g.setAttribute(k, new T.Float32BufferAttribute(a, h))
    g.setIndex(this.i)
    for (const range of this.placeRanges ?? []) {
      const { first, end, seat, key } = range
      placeParts[seat][key] = ['position','normal'].map(name => {
        const attr = g.attributes[name]
        return { attr, first, rest: attr.array.slice(first,end) }
      })
      // Keep a view of only the moving tool, sharing its live position buffer.
      if(seat<2 && key!=='spoon'){
        const part=new T.BufferGeometry()
        part.setAttribute('position',g.attributes.position)
        part.setIndex(range.indices)
        placeParts[seat][key].caster=part
      }
    }
    this.p = this.a = this.n = this.i = this.u = null
    return g
  }
  emit(material, group = near) {
    let mesh = new T.Mesh(this.geo(), material)
    group.add(mesh)
    return mesh
  }
}
const vs =
  definitions +
  `
attribute vec4 surface;
#ifdef STEMWARE
uniform vec3 glassCues,wineWet;
uniform vec4 wineFilm[3],winePlane[3];
varying float glassCue;
varying vec4 film;
#endif
#ifdef DINNER
varying vec3 dishPosition;
uniform vec3 guidance;
varying float plateCue;
uniform vec2 portions;
uniform float playerFood;
attribute vec4 course;
uniform highp sampler2D biteLighting;
vec2 dishLight(int state){
  if(state==0)return baked.rb;
  return texelFetch(biteLighting,ivec2(gl_VertexID%1556,(state-1)*2+gl_VertexID/1556),0).rg;
}
#endif
uniform vec2 seatPressure;
uniform vec3 tapAngles;
uniform float flushPress;
#ifdef DINING
attribute vec4 seatLight0,seatLight1,seatLight2,seatLight3,seatLight4,seatLight5;
#elif defined(LODGE) && defined(USE_INSTANCING)
attribute vec3 baked1, baked2;
#endif
varying vec4 a;
varying vec3 w,N;
#ifdef PORTABLE
varying vec3 casePoint;
#endif
varying vec2 grain;
uniform float tm;
#ifdef TREE
uniform vec4 trollWake;
attribute vec3 lodBand;
#ifndef TREE_CARD
attribute vec3 crownTarget;
#endif
#endif

void main(){
 #ifdef STEMWARE
 glassCue=glassCues[gl_InstanceID];
 vec4 line=wineFilm[gl_InstanceID];
 vec4 level=winePlane[gl_InstanceID];
 film=vec4(line.w-dot(position,line.xyz),position.y,wineWet[gl_InstanceID],
           level.w-dot(position,level.xyz));
 #endif
 vec4 pos=vec4(position,1.);
 vec3 nn=normal;
 #ifdef USE_INSTANCING
 #ifdef DINNER
 float portion=gl_InstanceID==0?portions.x:gl_InstanceID==1?portions.y:playerFood;
 if(surface.w!=51.){
   if(portion<1.){
     float scale=1.-smoothstep(course.z,course.w,8.*(1.-portion));
     vec3 pivot=vec3(course.x,10.,course.y)*.001;
     pos.xyz=mix(pivot,pos.xyz,scale);
   }
 }
 #endif
 pos=instanceMatrix*pos;
 nn=mat3(instanceMatrix)*nn;
 #endif
 w=(modelMatrix*pos).xyz;
 N=normalize(mat3(modelMatrix)*nn);
 a=surface;grain=uv;
 #ifdef PORTABLE
 vec2 home=mat2(.924909,-.380188,.380188,.924909)*(position.xz-vec2(6.32,-19.6));
 casePoint=vec3(1.19-home.x,position.y+.0015,-10.40-home.y)/1.2;
 #endif
 #ifdef LODGE
 // The two occupied zones on the channel-stitched green cushion.
 if(surface.w==43. && w.y>.35 && w.y<.49){
   vec2 sofa=mat2(.924909,-.380188,.380188,.924909)*(w.xz-vec2(6.32,-19.6));
   vec2 dz=sofa.y+vec2(2.88,4.08);
   vec2 load=1.-smoothstep(vec2(.09),vec2(.36),abs(dz));
   w.y-=.016*dot(load,seatPressure)*(1.-smoothstep(.12,.31,abs(sofa.x-2.245)))*smoothstep(.35,.44,w.y);
 }
 // Pom-pom, cord and bell share one pendulum pivot in scratcher space.
 if(surface.w==132. || surface.w==133.){
   float swing=.057*sin(tm*6.9+.22*sin(tm*.95))+.021*sin(tm*5.83);
   mat2 rot=mat2(cos(swing),sin(swing),-sin(swing),cos(swing));
   vec3 point=position;
   vec2 pivot=vec2(-.156,.557);
   point.xy=pivot+rot*(point.xy-pivot);
   w=(modelMatrix*vec4(point,1.)).xyz;
   N=normalize(mat3(modelMatrix)*vec3(rot*normal.xy,normal.z));
   a.w=surface.w==132.?46.:3.;
 }
 if(surface.w==72.){
   float h=uv.x, phase=uv.y;
   float drift=sin(tm*3.7+phase), flutter=sin(tm*14.3+phase*2.3+drift);
   float pulse=.067*flutter+.041*sin(tm*23.7+phase);
   w.xz+=h*h*vec2(.005*drift+.0023*flutter,.004*sin(tm*5.3+phase+flutter*.32));
   w.y+=h*.05*pulse;
   grain.y=1.+pulse;
 }
 irradiance=baked;
 #ifdef PORTABLE
 irradiance=vec3(.205+.04*N.y,.018,clamp(baked.b,.65,.94));
 #endif
 #ifndef USE_INSTANCING
 if(baked.z>=0.){
   #ifdef MOVED_PROP
   vec2 roomXZ=mat2(.924909,-.380188,.380188,.924909)*(w.xz-vec2(6.32,-19.6));
   float powerHere=roomXZ.y< -10.||w.y>3.?1.:roomXZ.x< -4.6?roomLights.y:roomLights.x;
   irradiance.r*=sqrt(powerHere);
   #else
   vec2 shares=vec2(floor(circuit/16.),mod(circuit,16.))/15.;
   irradiance.r*=sqrt(max(0.,1.-dot(shares,1.-roomLights)));
   #endif
 }
 #endif
 if(surface.w==58.5){w.y-=flushPress; a.w=58.;}
 // Pivot just the mixer lever vertices in the shared, baked mesh.
 if(surface.w>=77. && surface.w<=79.){
   bool kitchen=surface.w==77.;
   float ang=kitchen?tapAngles.x:(surface.w==78.?tapAngles.y:tapAngles.z);
   vec3 pivot=kitchen?vec3(-7.618,1.059,-9.782):vec3(9.105,1.08,surface.w==78.?-12.596:-11.324);
   mat3 frame=mat3(.924909,0.,.380188,0.,1.,0.,-.380188,0.,.924909);
   vec3 origin=frame*pivot+vec3(6.32,0.,-19.6);
   vec3 axis=kitchen?frame[0]:-frame[2];
   vec3 d=w-origin;
   w=origin+d*cos(ang)+cross(axis,d)*sin(ang)+axis*dot(axis,d)*(1.-cos(ang));
   N=N*cos(ang)+cross(axis,N)*sin(ang)+axis*dot(axis,N)*(1.-cos(ang));
   a.w=3.;
 }
 #ifdef DINNER
 #ifdef USE_INSTANCING
 if(gl_VertexID<3112 && portion<1.){
   float bite=clamp(8.*(1.-portion),0.,8.);
   int lower=int(floor(bite));
   irradiance.rb=mix(dishLight(lower),dishLight(int(ceil(bite))),smoothstep(0.,1.,fract(bite)));
 }
 #endif
 dishPosition=position;
 plateCue=gl_InstanceID==0?guidance.x:gl_InstanceID==1?guidance.y:0.;
 vec2 roomXZ=mat2(.924909,-.380188,.380188,.924909)*(w.xz-vec2(6.32,-19.6));
   float powerHere=roomXZ.y< -10.||w.y>3.?1.:roomXZ.x< -4.6?roomLights.y:roomLights.x;
 irradiance.r*=sqrt(powerHere);
 #elif defined(USE_INSTANCING)
 #ifdef DINING
 vec4 light=gl_InstanceID==0?seatLight0:gl_InstanceID==1?seatLight1:gl_InstanceID==2?seatLight2:
            gl_InstanceID==3?seatLight3:gl_InstanceID==4?seatLight4:seatLight5;
 float code=floor(light.a*255.+.5);
 vec2 shares=vec2(floor(code/16.),mod(code,16.))/15.;
 irradiance=light.rgb;
 irradiance.r*=sqrt(max(0.,1.-dot(shares,1.-roomLights)));
 #else
 if(gl_InstanceID==1)irradiance=baked1;
 if(gl_InstanceID==2)irradiance=baked2;
 #endif
 grain+=float(gl_InstanceID)*vec2(.491,.267);
 #endif
 #endif
 #ifdef TREE
 vec3 root=instanceMatrix[3].xyz;
 vec2 toEye=cameraPosition.xz-root.xz;
 #ifdef TREE_CARD
 vec2 right=vec2(toEye.y,-toEye.x)/max(length(toEye),.001);
 w=root+instanceMatrix[1].xyz*position.y;
 w.xz+=right*position.x*length(instanceMatrix[0].xyz);
 grain=vec2((uv.x+lodBand.z)/3.,1.-uv.y);
 #else
 // Decode packed colour before interpolation and before snow shading.
 a=vec4(surface.rgb*surface.rgb,surface.w*255.);
 float range=length(toEye);
 float collapse=smoothstep(lodBand.x-max(lodBand.y,.001),lodBand.x,range);
 vec3 branch=mix(position,crownTarget,collapse);
 grain=vec2(branch.x+.53*branch.y,branch.z+.32*branch.y)*
       (a.w>9.?vec2(2.4,.49):a.w>5.5?vec2(2.31,1.48):vec2(.89));
 w=(instanceMatrix*vec4(branch,1.)).xyz;
 float wind=1.-smoothstep(32.,54.,range);
 if(wind>0.){
   // Trunk flex leads the tips. Use the morphed point so competing
   // LODs bend identically where the twig meets its parent.
   float height=clamp(branch.y*.099,0.,1.);
   float fan=min(1.,dot(branch.xz,branch.xz)*.61);
   float gust=sin(dot(root.xz,vec2(.22,.29))+tm*1.12-.098*branch.y);
   float flutter=cos(dot(w,vec3(.76,1.79,.47))+tm*2.17);
   float sway=height*height*gust+.43*fan*(.51*flutter+.71*gust);
   w+=wind*vec3(.076*sway,.016*fan*flutter,.029*sway+.009*height*flutter);
 }
 #endif
 // Keep the trunks planted. The same field bends both the animated
 // boughs and the distant crown cards without touching instance buffers.
 if(trollWake.z>0.){
   vec2 delta=root.xz-trollWake.xy;
   float r2=dot(delta,delta);
   if(r2<144.){
     float h=clamp((w.y-root.y)/max(.01,10.*instanceMatrix[1].y),0.,1.);
     float push=trollWake.z*(1.-smoothstep(12.,144.,r2));
     float flex=sin(dot(root.xz,vec2(.61,.34))+tm*3.12-.12*w.y);
     w.xz+=delta*inversesqrt(r2+1.)*push*h*h*(.26+.077*flex);
     w.y+=push*h*.092*trollWake.w*(.8+.2*flex);
   }
 }
 #endif

 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const fs =
  common +
  `
#ifdef WINDOW
${crystal}
#ifdef STEMWARE
varying float glassCue;
varying vec4 film;
#endif
uniform vec4 focusPoint;
uniform vec3 focusScale;
#endif
#ifdef GROUND
uniform float spaDoor;
${trollShadow}
uniform float trollFade;
uniform sampler2DShadow stagDepth;
uniform mat4 stagMatrix;
uniform float mooseShade;
uniform vec4 hoofContact[4];
#endif
varying vec4 a;
varying vec3 w,N;
#ifdef PORTABLE
varying vec3 casePoint;
#endif
varying vec2 grain;
#ifdef TREE_CARD
uniform sampler2D forestAtlas;
#endif
uniform sampler2D tracks;
uniform vec4 trackRect;
uniform float fire1,fire2;
uniform vec4 lamps[15];
uniform sampler2D powder;
#ifdef FROST
uniform sampler2D frostColor,frostNormal;
#endif
#ifdef SPA
uniform sampler2D twill;
#endif
#if defined(SLED) || defined(SPA) || defined(TORCH)
uniform sampler2D joinery;
#endif
uniform vec4 torchLights[3];
vec3 point(vec3 n,vec3 light,vec3 p,float k,float radius){
 vec3 delta=light-p;
 float d=dot(delta,delta)+.001;
 return vec3(1.,.454,.125)*(k/(radius+d))*(.129+.871*sat(dot(n,delta*inversesqrt(d))));
}
vec3 room(vec3 v){return vec3(.924909*v.x+.380188*v.z,v.y,.924909*v.z-.380188*v.x);}
` +
  materials +
  `
void main(){
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 p=room(w-vec3(6.32,0.,-19.6)),nl=room(n);
 float dist=length(w-eye);
 vec3 v=normalize(eye-w),r=reflect(-v,n);
 float fresnel=pow(1.-abs(dot(n,v)),4.);
 float m=floor(a.w+.1);
 #ifdef WINDOW
 vec3 ref=skyRatio*textureLod(envMapLocal,r,1.35).rgb;
 ref+=sunTint*vec3(1.,1.506,1.925)*pow(sat(dot(solar,r)),156.)*1.3;
 vec3 col=ref*.325+skyRatio*vec3(.025,.035,.061);
 if(p.z>1.){
   vec3 delta=vec3(-5.,.84,2.68)-p;
   float shine=pow(sat(dot(room(r),normalize(delta))),18.);
   col+=vec3(1.,.36,.083)*fire1*shine*(1.25+.15*sin(tm*12.))/(.29+dot(delta,delta));
 }
 float F=glassF(abs(dot(n,v)));
 #ifdef STEMWARE
 // Two thin interfaces in the bowl, a longer optical path in the rim and foot.
 float thick=clamp(a.w-8.,0.,1.);
 vec3 reflected=ref+cabinReflection(w,r,roomLights,skyRatio,tm);
 // Approximate transmission with the existing room probe. The thin
 // wall bends the outgoing ray much less than the solid stem and foot.
 vec3 bent=refract(-v,n,1./1.52);
 vec3 transmitted=skyRatio*textureLod(envMapLocal,mix(-v,bent,.21+.79*thick),.65).rgb;
 float edge=1.-abs(dot(n,v));
 float interfaces=2.*F/(1.+F);
 float alpha=min(.91,interfaces+.14*thick+.075*edge);
 vec3 tint=vec3(.89,.98,1.);
 col=reflected*(.66+.24*edge+.14*thick)+transmitted*tint*(1.-F)*(.085+.22*thick);
 col*=1.-.52*skyRatio.r*(1.-.75*edge);
 #else
 float alpha=m>8.5?.56:.036+.47*F;
 col+=vec3(1.,.62,.35)*(.032+.14*F)*mix(roomLights.x,roomLights.y,step(p.x,-4.5));
 #endif
 #ifdef STEMWARE
 // Wet glass loses its internal air interface. Preserve the exterior
 // specular response, especially at grazing incidence.
 float immersed=smoothstep(-.002,.001,film.w)*smoothstep(.091,.095,film.y);
 alpha=mix(alpha,F+.035*edge,immersed);
 // Drain the faint trace left by the highest recent wetting plane.
 if(film.z>.005 && film.y>.094){
   float az=6.283185*grain.x;
   float runs=sin(az*13.+sin(az*4.))*.5+.5;
   float legs=pow(runs,9.);
   float path=film.x-.024*(1.-film.z)+legs*.013;
   float wet=smoothstep(-.001,.002,path)*film.z*smoothstep(.094,.109,film.y);
   float bead=1.-smoothstep(.0,.002,abs(path));
   float stain=(1.-immersed)*wet*(.065+.14*legs+.23*bead);
   col=mix(col,reflected*(.09+.12*bead)+vec3(.29,.009,.035)*(.15+.46*mix(roomLights.x,roomLights.y,step(p.x,-4.5))),stain);
   alpha=min(.94,alpha+stain*.44);
 }
 col+=glassCue*(vec3(-.54,.56,-.39)*col+vec3(.02,.68,.09));
 alpha=min(1.,alpha+.38*glassCue);
 #endif
 if(focusPoint.w>0.){
   vec3 u=abs(room(w-focusPoint.xyz))*focusScale;
   float edge=focusScale.x==focusScale.z ? max(length(u.xz),u.y) : max(max(u.x,u.y),u.z);
   float selected=1.-smoothstep(.81,1.,edge);
   float boost=focusPoint.w-1.;
   col+=vec3(1.,.78,.41)*selected*(.25+.35*fresnel+boost*(.46+1.55*fresnel));
   alpha=min(1.,alpha+(.11+boost*(.075+.20*fresnel))*selected);
 }
 gl_FragColor=vec4(col,alpha);
 return;
 #endif
 #ifdef TREE
 #ifdef TREE_CARD
 // Atlas stores sqrt(red), remapped normal Y and sqrt(blue). Recover
 // coverage-weighted samples after mip filtering against transparent black.
 vec4 sampleTree=texture(forestAtlas,grain);
 if(sampleTree.a<.38)discard;
 vec3 data=sampleTree.rgb/sampleTree.a;
 vec3 base=vec3(data.r,mix(data.r,data.b,.54),data.b);
 float ny=mix(data.g*2.-1.,.78,smoothstep(.12,.59,data.r));
 vec3 crownFill=mix(skyRatio*vec3(.105,.137,.193),cold,.48+.52*ny);
 float light=.16+.84*sunlit(w);
 gl_FragColor=vec4(base*base*(crownFill+sunTint*(.063+2.74*sat(ny*solar.y+.135))*light),1.);
 return;
 #else
 // Modulate fine detail in local branch coordinates so it cannot slide
 // across bending tips. Use the same texture fetch for bark and needles.
 float back=sat(dot(-v,solar));
 float vis=lightAt(w+n*.032)*(.16+.84*sunlit(w));
 float powderCap=step(4.9,m)*step(m,5.1);
 float fres=sq(1.-sat(dot(n,v)));
 vec3 frost=texture(powder,grain).rgb;
 float grit=frost.b-.48;
 n=normalize(n+(frost.rbg-.5)*(.52-.14*powderCap));
 float ndl=sat(dot(n,solar)+.14);
 vec3 fill=mix(skyRatio*vec3(.093,.123,.194),cold,.42+.58*n.y);
 float scattering=.52*back*back*(.25+fres)*(.31+.69*vis);
 vec3 skySnow=fill+sunTint*(.052+ndl*2.89)*vis;
 vec3 branches=a.rgb*(skySnow*(.945+grit*(.86-.44*powderCap))+sunTint*scattering*powderCap);
 // Transmitted light in needle sprays and cooler bounced light from snow.
 branches+=a.rgb*(1.-powderCap)*(skyRatio*vec3(.104,.139,.171)+sunTint*.74*back*vis);
 branches+=sunTint*.04*vis*fres*back;
 gl_FragColor=vec4(branches,1.);
 #endif
 return;
 #endif
 if(m==7.){
   float power=1.;
   if(p.z<-.11 && p.z> -10.04 && p.x<5. && !(p.z< -6.4 && p.y>3.12))
     power=p.x< -4.8 || (p.x< -3.75 && p.z< -8.96) ? roomLights.y : roomLights.x;
   if(a.r>20. && power==0.)discard;
   gl_FragColor=vec4(mix(vec3(.04,.042,.044),a.rgb,power),1.);
   return;
 }
 #ifdef LODGE
 vec3 litSurface=cabin(n,p,v,m);
 #if defined(SERVABLE) && !defined(MOVED_PROP)
 float cue=mealState==1. ? servingCue : 0.;
 #elif defined(DINNER)
 // Tight contact on the actual food/porcelain surface, above the table receiver.
 if(mealState==2. && abs(p.z+4.187)<.2 && abs(p.x+6.948)<.49){
   int base=p.x< -6.948?0:4;
   for(int k=0;k<4;k+=2){
     vec3 a0=utensilEnds[base+k],axis=utensilEnds[base+k+1]-a0;
     vec3 delta=w-a0;
     float along=clamp(dot(delta.xz,axis.xz)/max(.00001,dot(axis.xz,axis.xz)),0.,1.);
     delta-=axis*along;
     float gap=max(0.,-delta.y);
     float mask=(1.-smoothstep(.004,.019+.32*gap,length(delta.xz)))*
       (1.-smoothstep(.0,.12,gap))*(1.-smoothstep(.001,.009,delta.y));
     litSurface*=1.-mask*(.31+.09*roomLights.y);
   }
 }
 float cue=mealState==0. ? servingCue : (m==51.?plateCue:0.);
 #else
 // The brushed shell, lid and pedal share the bin's steel finish.
 float cue=m==65.?guidance.z:0.;
 #endif
 if(cue>0.){
   // Keep fine texture and bright reflections. Lift the darkest steel gently.
   litSurface+=cue*(vec3(-.54,.56,-.39)*litSurface+vec3(.012,.175,.035));
 }
 gl_FragColor=vec4(litSurface,1.);return;
 #else
 vec3 albedo=a.rgb;
 vec2 uv=vec2(w.x+.33*w.y,w.z+.64*w.y);
 vec3 noiseA=texture(detail,uv*.32).rgb;
 vec3 coarse=texture(detail,uv*.046).rgb;
 float rough=.76,sheen=.015;
 float sparkle=0.,sss=0.;
 if(m==1.||m==10.){
  vec2 t=m==10.?vec2(w.y,(w.x+w.z)*2.):grain;
  vec3 a1=texture(detail,t*vec2(.39,1.17)).rgb;
  vec3 a2=texture(detail,t*vec2(.72,3.11)).rgb;
  albedo*=.39+.57*a1.g+.38*a2.g+.23*a1.r+.144*a1.b;
  rough=.55;sheen=.055;
 }else if(m==2.){
   float f=noiseA.r+.55*texture(detail,uv*1.77).r+.35*coarse.r;
   float dust=smoothstep(.527,.768,N.y+noiseA.r*.676+noiseA.b*.162-.404);
   if(p.z>4.&&w.y<2.){
     // Broken snow shelves on exposed faces follow the local rock slope.
     float shelf=smoothstep(.23,.58,n.y+.44*(coarse.b-.5)+.33*(noiseA.b-.5));
     albedo=mix(albedo*(.88+.56*coarse.g),vec3(.632,.71,.836),max(dust,shelf));
   }
   albedo*=.15+.87*f+.28*noiseA.b;
   n=normalize(n+.873*(noiseA.zxy-.5));
 }else if(m==3.){
  rough=.29;sheen=.22;albedo+=skyRatio*textureCube(envMapLocal,r,3.).rgb*(.085+.25*fresnel);
 }else if(m==4.){
  albedo*=.75+noiseA.b*.39+.24*fresnel;
  sheen=.048;
 }else if(m==5.){
   // Wind-sculpted slopes and crystal response share the same two reads.
   vec2 lane=mat2(.891,.454,-.454,.891)*uv;
   vec3 drift=texture(powder,lane*.245+coarse.rr*.046).rgb;
   vec3 fine=texture(powder,uv*1.246).rgb;
   float graininess=drift.b-.48;
   vec2 relief=(drift.rg-.5)*vec2(.52,.74)+(fine.gr-.5)*.254;
   relief=mat2(.891,-.454,.454,.891)*relief;
   // Cool refrozen troughs give way to the warmer tops of drifts.
   albedo*=vec3(.858,.891,.945)+.152*(coarse.r-.5)+.178*graininess+.105*(fine.b-.45);
   n=normalize(n+vec3(relief.x,0.,relief.y));
   float flash=dot(n,normalize(v+solar));
   float glint=smoothstep(.744,.949,.32*drift.b+.68*fine.b);
   sparkle=glint*(.082+2.74*pow(sat(flash),29.));
   sss=.062;rough=.62-.27*graininess;
   #ifdef FROST
   vec3 dye=texture(frostColor,grain).rgb;
   albedo*=pow(dye,vec3(2.2))*1.17;
   float iceMask=smoothstep(.37,.8,min(dye.b,dye.r));
   sparkle*=iceMask;sss*=iceMask;rough=mix(.38,rough,iceMask);
   vec3 dx=dFdx(w),dy=dFdy(w);vec2 du=dFdx(grain),dv=dFdy(grain);
   vec3 T=cross(dy,n)*du.x+cross(n,dx)*dv.x;
   vec3 B=cross(dy,n)*du.y+cross(n,dx)*dv.y;
   vec2 bump=texture(frostNormal,grain).rg*2.-1.;
   n=normalize(n+(T*bump.x+B*bump.y)*inversesqrt(max(1e-24,max(dot(T,T),dot(B,B)))));
   #endif
   sheen=.065;
   #ifdef GROUND
   vec2 t=(w.xz-trackRect.xy)/trackRect.zw+.5;
   if(all(lessThan(abs(t-.5),vec2(.49)))){
    vec4 tr=texture(tracks,t);
    n=normalize(n+vec3((tr.g-128./255.)*1.6,0.,(tr.b-128./255.)*1.6));
    albedo*=(1.-.42*tr.r)*tr.a;
   }
   #endif
 }else if(m==6.){sss=.17;}
 #ifdef SPA
 if(m==1.){
   vec2 along=grain*vec2(1.14,.57);
   vec3 growth=texture(joinery,along).rgb;
   float fiber=texture(joinery,along*vec2(4.5,2.08)).b;
   float stain=clamp(.92+1.43*(growth.b-.5)+.65*(fiber-.5),.32,1.45);
   float barrel=length(p.xz-vec2(8.24,-18.85));
   float damp=smoothstep(.73,.98,p.y)*smoothstep(.68,.95,abs(n.y));
   damp=max(damp,.62*(1.-smoothstep(.0,.126,p.y)));
   damp*=.65+.35*smoothstep(.29,.58,fiber);
   albedo=a.rgb*stain*(.94-.32*damp);
   if(abs(barrel-1.)<.061){
     float band=min(abs(p.y-.124),abs(p.y-.782));
     albedo*=.73+.27*smoothstep(.023,.057,band);
     albedo*=1.-.22*exp(-abs(p.y-.906)*39.);
   }
   vec3 tangent=vec3(n.z,0.,-n.x);
   vec3 bump=tangent*(growth.r-.5)+vec3(0.,growth.g-.5,0.);
   n=normalize(n+mix(bump,vec3(growth.r-.5,0.,growth.g-.5),abs(n.y))*1.32);
   rough=.46-.25*damp+.13*(fiber-.5);
   sheen=.13+.16*damp;
   albedo+=skyRatio*textureLod(envMapLocal,r,3.1).rgb*(.026+.22*fresnel)*damp;
 }else if(m==3.){
   vec3 metalGrain=texture(powder,uv*2.32).rgb;
   n=normalize(n+.051*(metalGrain-.5));
   rough=.29+.17*metalGrain.b;
   float brushed=texture(joinery,vec2(grain.x*2.4,p.y*31.)).b;
   rough+=.13*(brushed-.5);
   sheen=.45;
   albedo=a.rgb*(.58+.64*metalGrain.b)+skyRatio*textureLod(envMapLocal,r,2.3).rgb*(.067+.32*fresnel);
 }else if(m==4.){
   vec3 thread=texture(twill,grain*3.21).rgb;
   float lint=texture(powder,grain*1.68).b;
   albedo=a.rgb*(.61+.47*lint+.39*(thread.b-.5)+.19*fresnel);
   n=normalize(n+vec3(thread.r-.5,thread.g-.5,thread.r-.5)*1.46);
   albedo*=.84+.16*smoothstep(.34,.46,p.y);
   rough=.89;
   sheen=.036;
 }else if(m==5.){
   float frost=texture(powder,w.xz*3.4).b;
   albedo*=.86+.25*frost;
   rough=.74+.15*frost;
 }
 #endif
 #ifdef TORCH
 float coals=0.;
 if(m==1.){
   vec2 st=grain*vec2(.58,3.9);
   float knot=length(fract(st*vec2(1.8,1.1))-.5);
   st.y+=.084*exp(-28.*knot*knot);
   vec3 oak=texture(joinery,st.yx).rgb;
   float pores=texture(powder,uv*6.).r;
   float height=w.y-(w.z< -20.?torchLights[2].y:w.x<0.?torchLights[0].y:torchLights[1].y);
   float charred=smoothstep(-.38,-.12,height+.092*(pores-.5));
   albedo*=clamp(.79+1.28*(oak.b-.45)+.24*(pores-.5),.23,1.43);
   albedo*=1.-.53*exp(-knot*knot*92.);
   albedo=mix(albedo,vec3(.016,.009,.007),charred);
   n=normalize(n+vec3(n.z,0.,-n.x)*.49*(oak.r-.5));
   rough=.61+.15*pores;
   coals=charred*smoothstep(.62,.81,pores+.42*(oak.b-.5))*(.86+.14*sin(tm*9.+w.x));
 }else if(m==3.){
   rough=.36+.22*noiseA.r;
   albedo*=.71+.53*noiseA.b;
   sheen=.24;
 }
 #endif
 #ifdef SLED
 if(m==1.){
   vec3 grainMap=texture(joinery,grain*vec2(4.8,1.08)).rgb;
   vec3 fleck=texture(powder,uv*3.9).rgb;
   float bevel=1.-max(abs(n.y),max(abs(n.x),abs(n.z)));
   float wear=smoothstep(.64,.86,grainMap.b+.44*bevel+.33*(fleck.r-.5));
   albedo=mix(albedo*(.74+.57*grainMap.b),vec3(.51,.205,.077),wear*.62);
   float dust=smoothstep(.54,.68,.56*fleck.b+.44*noiseA.b)*smoothstep(.6,.98,n.y);
   albedo=mix(albedo,vec3(.86,.89,1.),dust);
   rough=.32+.22*grainMap.b+.22*dust;
   sheen=.16;
   n=normalize(n+.062*(grainMap.rbg-.5));
   albedo+=skyRatio*textureLod(envMapLocal,r,2.7).rgb*(.021+.24*fresnel);
 }
 if(m==3.){
   albedo+=skyRatio*textureLod(envMapLocal,r,1.8).rgb*(.37+.33*fresnel);
   sheen=.56;
 }
 #endif
 // Use the geometric receiver plane, not the snow's normal-map grain.
 vec3 plane=normalize(N);
 float occ=surfaceShadow(w,plane);
 #ifdef GROUND
 float spaSpill=0.;
 if(p.z< -15.1 && p.z> -20.4 && abs(p.x-8.24)<1.66){
   vec2 q=p.xz-vec2(8.24,-18.85);
   float edge=min(length(q)-1.039,length(q-vec2(1.154,.85))-.196);
   edge=min(edge,max(abs(q.x)-.515,abs(q.y-1.328)-.341));
   albedo*=.48+.52*smoothstep(-.04,.127,edge);
   float rail=abs(p.x-8.45+spaDoor)-.56;
   float gap=max(0.,-p.z-15.31);
   albedo*=.66+.34*smoothstep(0.,.124,max(rail,gap));
   float width=clamp(spaDoor-.0975,0.,.94);
   if(width>0.){
     float fringe=.053+.36*gap;
     float edgeX=abs(p.x-(8.92-.5*width))-.5*width;
     spaSpill=smoothstep(0.,.94,width)*(1.-smoothstep(-fringe,fringe,edgeX))*exp(-1.7*gap);
   }
 }
 if(trollFade>0.)occ*=mix(1.,trollVisibility(w),trollFade);
 vec3 stag=(stagMatrix*vec4(w,1.)).xyz*.5+.5;
 if(all(lessThan(abs(stag-.5),vec3(.49)))){
   if(mooseShade>0.){
     // Light-space depth relative to the torso approximates blocker
     // separation along the sun ray. Keep planted hooves sharp.
     float separation=max(0.,stag.z*27.9+.1-5.);
     float contact=0.;
     for(int i=0;i<4;i++){
       vec3 d=w-hoofContact[i].xyz;
       float falloff=sat(1.-dot(d,d)*44.);
       contact=max(contact,falloff*falloff*hoofContact[i].w);
     }
     float spread=mix(.72,1.85,smoothstep(.3,7.,separation))*(1.-.52*contact);
     vec3 uv=stag-vec3(0.,0.,.00023);
     float visibility=texture(stagDepth,uv)*2.;
     // Fixed disk of bilinear comparison taps, no per-frame noise.
     vec2 offset=vec2(.924,.383)*(spread/384.);
     for(int i=0;i<8;i++){
       visibility+=texture(stagDepth,uv+vec3(offset,0.));
       offset=.70710678*vec2(offset.x-offset.y,offset.x+offset.y);
     }
     occ*=mix(1.,visibility*.1*(1.-.58*contact),mooseShade);
   }else{
     vec2 stepUV=vec2(.003, .0015);
     float visibility=0.;
     for(int i=0;i<4;i++){
       visibility+=texture(stagDepth,stag+vec3(stepUV,-.001));
       stepUV=vec2(-stepUV.y,stepUV.x);
     }
     occ*=visibility*.25;
   }
 }
 #endif
 float trans=sunlit(w);
 float exposure=occ*(.194+.806*trans);
 float shade=sat((dot(n,solar)+sss)/(1.+sss));
 float inner=smoothstep(.32,-.36,p.z)*smoothstep(5.2,4.57,p.x)*smoothstep(-9.65,-8.97,p.x)*smoothstep(-10.55,-9.9,p.z)*smoothstep(6.85,6.36,w.y+.5*abs(p.x));
 if(p.x<-4.9)inner*=smoothstep(3.55,3.14,w.y)*smoothstep(-.56,-1.2,p.z);
 vec3 ambient=mix(skyRatio*vec3(.089,.091,.151),cold,.42+.57*n.y);
 ambient=mix(ambient,vec3(.207,.123,.074)*(.84+.23*n.y)+skyRatio*vec3(.052,.061,.103)*exp(min(0.,p.z)*.37),inner);
 vec3 direct=sunTint*(3.36*shade+.036)*exposure;
 if(m==5.){
    float scatter=sat(dot(-v,solar));
    ambient*=mix(vec3(.718,.837,.962),vec3(1.016,1.,1.),occ);
    direct+=sunTint*vec3(1.,1.238,1.396)*(.277*occ+.028)*scatter*scatter*scatter*(.36+.64*trans);
 }
 vec3 artificial=vec3(0.);
 #ifdef GROUND
 artificial+=vec3(.29,.108,.036)*spaSpill;
 #endif
 if(dot(p,p)<224.&&p.z<8.6){
   vec3 pl=room(w-vec3(6.32,0.,-19.6));
   float flick=1.+.088*sin(tm*11.)+.062*sin(tm*23.4);
   artificial+=point(nl,vec3(-5.,.72,2.68),pl,3.8*fire1*flick,.21)*smoothstep(-1.,1.,p.z);
   artificial+=point(nl,vec3(.05,.8,-5.95),pl,7.*fire2*flick,.21)*inner;
   int firstLamp=p.z< -1.7?6:0;
   int lastLamp=p.z>2.24?9:15;
   if(p.y<4.8)for(int i=firstLamp;i<lastLamp;i++){
    float circuit=i<9?1.:i<12?roomLights.y:roomLights.x;
    if(circuit<=0.)continue;
    vec4 lamp=lamps[i];
    vec3 delta=p-lamp.xyz;
    if(dot(delta,delta)>36.)continue;
    float spot=1.;
    if(i<9){
      float cosine=abs(delta.y)*inversesqrt(.001+dot(delta,delta));
      spot=.287+2.04*cosine*cosine*cosine;
    }
    artificial+=point(nl,lamp.xyz,p,lamp.w*spot*circuit,.065);
   }
   artificial+=point(nl,vec3(-.7,4.8,-3.1),p,6.,1.4)*inner*roomLights.x;
   artificial+=point(nl,vec3(1.6,4.2,-7.7),p,3.4,.8)*inner;
   artificial+=vec3(.156,.074,.025)*roomLights.x*smoothstep(3.2,.24,abs(p.z))*smoothstep(5.75,4.4,abs(p.x));
 }
 // Bounded pools of firelight. Only the exterior regions touch this path.
 if((p.z>5. && w.z<1. && w.z> -11. && abs(w.x)<7.) || (p.z< -15.04 && p.x>2. && p.x<11.)){
   for(int i=0;i<3;i++){
     vec4 lamp=torchLights[i];
     vec3 ray=lamp.xyz-w;
     float d2=dot(ray,ray);
     if(d2<16.){
       float fall=1.-smoothstep(4.,16.,d2);
       vec3 l=ray*inversesqrt(.001+d2);
       float specular=pow(sat(dot(l,r)),18.)*sheen;
       artificial+=vec3(1.,.328,.068)*lamp.w*fall*(.08+.92*sat(dot(l,n))+specular)/(.24+d2);
       #ifdef GROUND
       albedo*=.49+.51*smoothstep(.006,.062,dot(ray.xz,ray.xz));
       #endif
     }
   }
 }
 float spec=pow(sat(dot(reflect(-v,n),solar)),6./sq(rough));
 vec3 color=albedo*(ambient+direct+artificial)+sunTint*(spec*sheen+.9*sparkle)*exposure;
 color+=sheen*artificial*.091;
 #ifdef TORCH
 color+=vec3(2.9,.32,.022)*coals;
 #endif
 if(m==5.)color+=albedo*skyRatio*vec3(.061,.034,.035)*pow(sat(dot(solar,-v)),5.)*(1.-shade);
 gl_FragColor=vec4(color,1.);
 #endif
}`
export function surface(defines = {}, params = {}) {
  return mat(vs, fs, { defines, side: T.DoubleSide, ...params })
}
export const opaque = surface({}, { side: T.FrontSide })
export const transparent = surface(
  { WINDOW: 1 },
  { transparent: true, depthWrite: false, side: T.DoubleSide, forceSinglePass: true },
)
export const obstacles = [],
  rounds = []
export function block(x, z, w, d, low = 0, hi = 2.5, clearance, angle = 0) {
  const bounds = { x, z, w: w / 2, d: d / 2, low, hi }
  if (clearance) Object.assign(bounds, { clearance, c: cos(angle), s: sin(angle) })
  obstacles.push(bounds)
}
export function obstacle(x, z, r) {
  rounds.push({ x, z, r })
}

// A spatial partition of the index buffer lets the renderer reject whole
// sections of terrain and furniture while sharing all vertex attributes.
export function partition(mesh, size, dx = 0, dz = 0) {
  let { geometry: g, parent, material } = mesh,
    P = g.attributes.position,
    I = g.index.array
  const bins = new Map()
  // Lathed props generate coincident vertices at the poles. Skip those
  // collapsed faces at batching time without disturbing baked vertex IDs.
  const xyz = P.array
  function same(i, j) {
    return xyz[i] === xyz[j] && xyz[i + 1] === xyz[j + 1] && xyz[i + 2] === xyz[j + 2]
  }
  for (let j = 0; j < I.length; j += 3) {
    const a = 3 * I[j],
      b = 3 * I[j + 1],
      c = 3 * I[j + 2]
    if (g.attributes.baked && (same(a, b) || same(b, c) || same(c, a))) continue
    let x = Math.floor((P.getX(I[j]) - dx) / size),
      z = Math.floor((P.getZ(I[j]) - dz) / size)
    let key = x + 256 * z
    if (!bins.has(key)) bins.set(key, [])
    bins.get(key).push(I[j], I[j + 1], I[j + 2])
  }
  const v = V()
  parent.remove(mesh)
  for (let idx of bins.values()) {
    let part = new T.BufferGeometry()
    for (let k in g.attributes) part.setAttribute(k, g.attributes[k])
    part.setIndex(idx)
    const bounds = new T.Box3()
    for (let i of idx) bounds.expandByPoint(v.fromBufferAttribute(P, i))
    part.boundingBox = bounds
    part.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
    let piece = new T.Mesh(part, material)
    piece.renderOrder = mesh.renderOrder
    parent.add(piece)
  }
}
