import { flue } from './flue.js'
import * as T from 'three'
import { V, rand, scene, mat, add, U, camera } from './main.js'
import { world } from './geo.js'
import { common } from './shaders.js'
export const fires = [world(-5, 0.424, 2.68), world(0.05, 0.411, -5.957)]
const chimney = world(flue.x, flue.outlet, flue.z)
export function effects() {
  add({ bowl: fires[0], hearth: fires[1], flue: chimney })
  // Each flame layer is depth tested against the logs, grate and brick returns.
  const sheets = new T.BufferGeometry()
  const vertices = [], coords = []
  for (let k = 0; k < 5; k++) {
    for (const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]) {
      vertices.push((u-.5)*1.49,v*1.061,(k-2)*.082)
      coords.push(u,v,k)
    }
  }
  sheets.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  sheets.setAttribute('plume',new T.Float32BufferAttribute(coords,3))
  const tongues = (outside) => mat(`
    attribute vec3 plume;
    varying vec3 q;
    void main(){
      q=plume;
      vec3 pt=position;
      #ifdef PATIO
        vec2 front=normalize(cameraPosition.xz-modelMatrix[3].xz+vec2(.00001));
        pt.xz=mat2(front.y,-front.x,front.x,front.y)*vec2(pt.x*.89,pt.z*1.68);
        pt.y*=1.04;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*vec4(pt,1.);
    }
  `,common+`
    #ifdef PATIO
    #define fire2 fire1
    #endif
    uniform float fire2;
    varying vec3 q;
    void main(){
      if(fire2<.005)discard;
      float x=q.x-.5, y=q.y/fire2, k=q.z;
      float flow=tm*(.39+.037*k);
      vec3 seed=vec3(x*1.49,y*.54-flow,.19*k);
      float curl=noise(seed*.73)-.5;
      x+=curl*(.09+.29*y)+.024*sin(y*13.-flow*8.+k)*y;
      #ifdef PATIO
      x+=y*(.073+.042*sin(tm*2.3))+.016*sin(y*24.-tm*6.+k);
      #endif
      float plume=noise(vec3(3.2*x,.49*y-flow,.171*k));
      float detail=noise(vec3(x*7.8,y*1.7-1.8*flow,k*.24));
      float fuel=.54+.24*cos(17.*x+.9*k)+.13*sin(38.*x-k);
      float falloff=1.-smoothstep(.13,.49,abs(x));
      float height=(fuel*.68+plume*.58+curl*.31)*falloff*(1.-.18*abs(k-2.));
      float field=height-1.14*y+.37*(plume-.5)+.23*(detail-.5);
      float edge=smoothstep(-.038,.057,field)*smoothstep(.006,.12,y)*falloff*(1.-smoothstep(.87,1.,y));
      float hot=smoothstep(.01,.39,field);
      vec3 emission=mix(vec3(2.1,.20,.008),vec3(5.4,2.21,.26),hot);
      emission+=vec3(1.9,1.6,.79)*pow(hot,4.);
      #ifdef PATIO
      emission*=vec3(.54,.52,.55)*(.65+.35*smoothstep(.0,.13,field));
      #endif
      gl_FragColor=vec4(emission*edge*fire2*(.15+.61*detail)*(k>3.5?.032:k>2.5?.45:1.),edge);
    }`,{defines:outside?{PATIO:1}:{},transparent:true,depthWrite:false,blending:T.AdditiveBlending,premultipliedAlpha:true})
  const flames = new T.Mesh(sheets,tongues(false))
  flames.position.copy(world(.05,.451,-6.077))
  flames.rotation.y=-.39
  flames.renderOrder=2
  scene.add(flames)
  // Centre layers first so distant views can trim overdraw.
  const pitSheets=sheets.clone()
  pitSheets.setIndex([2,1,3,0,4].flatMap(i=>[0,1,2,3,4,5].map(j=>i*6+j)))
  pitSheets.boundingSphere=new T.Sphere(V(0,.55,0),1.06)
  const pit=new T.Mesh(pitSheets,tongues(true))
  pit.position.copy(fires[0])
  pit.renderOrder=2
  pit.onBeforeRender=(_renderer,_scene,view)=>{
    const d=view.position.distanceToSquared(pit.position)
    pitSheets.setDrawRange(0,U.fire1.value<.005?0:d>225?12:d>64?18:30)
  }
  scene.add(pit)
  // Retain a short history of combustion. Already emitted smoke keeps
  // drifting after the fireplace goes out, including during rapid toggles.
  const trail = new Float32Array(20).fill(U.fire2.value)
  add({ smokeHistory: trail })
  let sampled = 0
  const particle = `
 attribute vec4 prm;
 uniform float smokeHistory[20];
 uniform vec3 sunTint,skyRatio,solar;
 uniform sampler2D weather;
 varying float puff;
 uniform float tm,fire1,fire2;
 uniform vec3 eye,bowl,hearth,flue;
 uniform vec2 res;
 varying vec4 c;
 varying float t;
 void main(){
  vec3 p=position;
  float size=0.;
  puff=0.;
  float k=prm.w;
  float u=prm.x,v=prm.y,j=prm.z;
  t=fract(u+tm*.07);
  if(k<1.){
   vec3 motion=vec3(.48*tm+sin(u*90.+tm*.54)*.76,-tm*(.31+v*.51),.17*tm+.24*sin(u*31.+tm));
   p=eye+mod(position+motion-eye+vec3(16.,8.,16.),vec3(32.,16.,32.))-vec3(16.,8.,16.);
   vec3 o=p-vec3(6.32,0.,-19.6);
   vec2 r=vec2(dot(o.xz,vec2(.925,.38)),dot(o.xz,vec2(-.38,.925)));
   size=(.006+j*.031)*smoothstep(.5,2.3,length(p-eye));
   float edge=smoothstep(0.,2.3,8.-abs(p.y-eye.y));
   if(r.x>-9.7&&r.x<5.53&&r.y<.97&&r.y>-10.62&&p.y<7.55)size=0.;
   if(r.x> -3.47&&r.x<5.3&&r.y< -10.&&r.y> -16.63&&p.y<3.46)size=0.;
   if(r.x>4.9&&r.x<9.6&&r.y< -10.&&r.y> -15.4&&p.y<3.35)size=0.;
   // Cabin-local sauna envelope including the sliding threshold and sprite radius.
   if(r.x>4.97 && r.x<7.91 && r.y> -10.56 && r.y< -7.18 && p.y<3.15 && p.y>-.3)size=0.;
   c=vec4(vec3(.88,.82,.83)*skyRatio,(.12+j*.62)*edge);
  }else if(k<2.){
   // Rise by convection, then bend into the same downwind direction as the clouds.
   t=fract(u+tm*.132);
   float age=t*18.94;
   int slot=int(age);
   float fuel=mix(smokeHistory[slot],smokeHistory[slot+1],fract(age));
   if(fuel<.004){gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;}
   puff=1.+j;
   float swell=sin(10.*t-tm*1.21)+.44*sin(t*19.-tm*2.47);
   float spread=.14+1.42*t;
   float drift=.71*smoothstep(0.,.085,t)+.92*t+6.3*t*t+.52*t*swell;
   p=flue+vec3(drift+(j-.5)*spread,6.3*t+.41*t*swell,
               .28*drift+(v-.5)*spread+.29*t*sin(t*13.-tm));
   float sun=textureLod(weather,(p.xz-p.y*solar.xz/max(.09,solar.y))/5600.+.5,0.).r;
   vec3 tint=skyRatio*mix(vec3(.34,.374,.46),vec3(.71,.70,.74),smoothstep(.0,.38,t));
   tint+=sunTint*vec3(.92,1.15,1.18)*sun*(.54+.46*v);
   size=(.76+3.98*t)*(.82+.4*v);
   c=vec4(tint,.39*fuel*smoothstep(0.,.046,t)*pow(1.-t,1.48));
  }else{
   bool inside=k>2.5;
   float range=length(eye-bowl);
   if(!inside && (fire1<.005 || j>mix(1.,.24,smoothstep(4.,17.,range)))){
     gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;return;
   }
   if(k>3.5){
     t=fract(u+tm*(.235+.078*v));
     p=bowl+vec3((j-.5)*.46+.62*t*t+.14*sin(t*6.+u*9.),.5+t*1.58,(v-.5)*.49+.17*t);
     size=.31+.85*t;
     c=vec4(.33,.30,.29,.056*fire1*smoothstep(.01,.28,t)*(1.-t));
   }else{
   t=fract(u+tm*(.55+v*.36));
   p=(inside?hearth:bowl)+vec3((j-.5)*.82+sin(8.*t+u*26.)*.14,(inside?.998:1.77)*t,(v-.5)*(inside?.18:.52));
   size=(inside?.017:.009)*(1.-t*.51);c=vec4(5.,1.59,.1,(inside?fire2:fire1)*(1.-t));
   }
  }
  vec4 q=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*q;
  gl_PointSize=clamp(size*res.y/(-q.z),1.,156.);
  if(size==0.)gl_Position=vec4(2.,2.,2.,1.);
 }`
  let geom = new T.BufferGeometry(),
    pos = [],
    params = []
  for (let i = 0; i < 3990; i++) {
    const xyz = [rand() * 32 - 16, rand() * 16 - 8, rand() * 32 - 16]
    const u = rand(), v = rand(), j = rand()
    // Stratified emission needs just 64 of the original 160 smoke sprites.
    if (i >= 3804 && i < 3900) continue
    pos.push(...xyz)
    params.push(i >= 3740 && i < 3804 ? (i-3740+.6*u)/64 : u, v, j, i < 3740 ? 0 : i < 3900 ? 1 : i < 3929 ? 2 : i < 3945 ? 4 : 3)
  }
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('prm', new T.Float32BufferAttribute(params, 4))
  let mist = mat(
    particle,
    `precision highp sampler3D;
 uniform sampler3D noise3;
 varying float puff;
 varying vec4 c; varying float t;
 void main(){
  float s=2.*length(gl_PointCoord-.5);
  if(puff>0.){
    if(s>1.)discard;
    vec3 uv=vec3((gl_PointCoord-.5)*(.088+.09*t),.25*t)+puff;
    float billow=texture(noise3,uv).r*.72+texture(noise3,uv*2.83).r*.28;
    float density=1.-smoothstep(.03,1.,s+(.5-billow)*1.17);
    gl_FragColor=vec4(c.rgb*(.6+.81*billow),c.a*density*(1.-smoothstep(.78,1.,s)));
  }else gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.02,s));
 }`,
    { transparent: true, depthWrite: false },
  )
  const flakes = new T.Points(geom, mist)
  flakes.onBeforeRender = () => {
    const now = U.tm.value
    if(now<sampled){sampled=0;trail.fill(U.fire2.value)}
    if (now - sampled >= .4) {
      const steps = Math.min(trail.length, Math.floor((now - sampled) / .4))
      trail.copyWithin(steps, 0)
      trail.fill(U.fire2.value, 0, steps)
      sampled = now - (now - sampled) % .4
    }
    trail[0] = U.fire2.value
  }
  flakes.frustumCulled = false
  flakes.renderOrder = 3
  scene.add(flakes)
}
export function spindrift(ground, local) {
  let pos = [],
    seed = 2859,
    ran = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  for (let i = 0; i < 985; i++) {
    let x = ran() * 79 - 37,
      z = ran() * 83 - 55,
      p = local(x, 0, z)
    if (p.z < 8 && p.z > -12 && p.x > -13 && p.x < 9) continue
    if(p.x>4 && p.x<10.6 && p.z< -10 && p.z> -16) continue
    pos.push(x, ground(x, z) + 0.094, z)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  const m = mat(
    `
 varying float alpha;
 uniform vec2 res;
 uniform float tm;
 void main(){
  vec3 p=position;
  float k=fract(position.z*77.73+p.x*43.711);
  float t=fract(k+tm*(.24+.067*cos(p.x)));
  alpha=sin(t*3.14159)*smoothstep(.29,.88,sin(tm*.641+p.z*.437))*.115;
  p+=vec3((t-.5)*1.69,t*.28,.17*t);
  vec4 v=viewMatrix*vec4(p,1.);
  gl_Position=projectionMatrix*v;
  gl_PointSize=clamp(res.y*.641/(-v.z),1.,82.);
 }`,
    `varying float alpha;uniform vec3 skyRatio;
 void main(){
  vec2 v=(gl_PointCoord-.5)*vec2(2.,6.);
  gl_FragColor=vec4(skyRatio*vec3(.66,.636,.719),alpha*smoothstep(1.,0.,length(v)));
 }`,
    { transparent: true, depthWrite: false },
  )
  scene.add(new T.Points(g, m))
}
