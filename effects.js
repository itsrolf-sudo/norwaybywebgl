import * as T from 'three'
import { V, rand, scene, mat, add, U, camera } from './main.js'
import { world } from './geo.js'
import { common, worldVert } from './shaders.js'
export const fires = [world(-5, 0.424, 2.68), world(0.05, 0.411, -5.957)]
const chimney = world(2.99, 7.62, -0.063)
export function effects() {
  add({ bowl: fires[0], hearth: fires[1], flue: chimney })
  {
    let flame = mat(
      worldVert,
      common +
        `
   varying vec3 w;
   uniform vec3 bowl;uniform float fire1;
   void main(){
    vec3 center=bowl;
    float live=fire1;
    if(live<.005)discard;
    vec3 dir=normalize(w-eye);
    float t=dot(center-eye,dir);
    vec3 p=eye+dir*(t-.87)-center;
    float T=1.;vec3 acc=vec3(0);
    for(int j=0;j<41;j++){
     float y=p.y/live;
     if(y>0.&&y<1.22){
      vec3 s=p;
      s.x+=.097*sin(4.8*y-4.1*tm)*y;
      float d=length(s.xz*vec2(1.,1.08));
      float a=noise(s*vec3(.54,.229,.54)+vec3(.091,-tm*.38,.44))+.37*noise(s*.99-tm*vec3(.13,.624,.07));
      float f=a-d*.811-y*.662+.058;
      float tendrils=noise(s*vec3(2.331,.72,2.44)+vec3(.121,-tm*.61,.546));
      f+=(tendrils-.5)*.266*(1.-.53*y);
      float density=smoothstep(.192,.53,f)*smoothstep(.067,.221,y)*smoothstep(1.13,.863,y);
      vec3 bright=mix(vec3(4.4,.398,.023),vec3(9.,4.65,.825),smoothstep(.31,.648,f));
      acc+=T*density*bright;
      T*=1.-density;
     }
     p+=dir*.043;
    }
    gl_FragColor=vec4(acc*live,1.-T);
   }`,
      { transparent: true, depthWrite: false, blending: T.AdditiveBlending, premultipliedAlpha: true },
    )
    let mesh = new T.Mesh(new T.BoxGeometry(1.53, 1.34, 1.53), flame)
    mesh.position.copy(fires[0]).y += 0.63
    mesh.renderOrder = 2
    scene.add(mesh)
  }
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
  const tongues = mat(`
    attribute vec3 plume;
    varying vec3 q;
    void main(){q=plume;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
  `,common+`
    uniform float fire2;
    varying vec3 q;
    void main(){
      if(fire2<.005)discard;
      float x=q.x-.5, y=q.y/fire2, k=q.z;
      float flow=tm*(.39+.037*k);
      vec3 seed=vec3(x*1.49,y*.54-flow,.19*k);
      float curl=noise(seed*.73)-.5;
      x+=curl*(.09+.29*y)+.024*sin(y*13.-flow*8.+k)*y;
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
      gl_FragColor=vec4(emission*edge*fire2*(.15+.61*detail)*(k>3.5?.032:k>2.5?.45:1.),edge);
    }`,{transparent:true,depthWrite:false,blending:T.AdditiveBlending,premultipliedAlpha:true})
  const flames = new T.Mesh(sheets,tongues)
  flames.position.copy(world(.05,.451,-6.077))
  flames.rotation.y=-.39
  flames.renderOrder=2
  scene.add(flames)
  const particle = `
 attribute vec4 prm;
 uniform float tm,fire1,fire2;
 uniform vec3 eye,bowl,hearth,flue;
 uniform vec2 res;
 varying vec4 c;
 varying float t;
 void main(){
  vec3 p=position;
  float size=0.;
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
   c=vec4(.88,.82,.83,(.12+j*.62)*edge);
  }else if(k<2.){
   t=fract(u+tm*(.087+.04*v));
   p=flue+vec3(.61*t+6.5*t*t+(.17+t)*sin(t*6.3+j*6.28),t*7.56,(v-.5)*(.52+t*2.5)+.82*t);
   c=vec4(.363,.319,.345,.066*(1.-t)*smoothstep(.023,.143,t)*fire2);
   size=.94+4.5*t;
  }else{
   bool inside=k>2.5;
   t=fract(u+tm*(.55+v*.36));
   p=(inside?hearth:bowl)+vec3((j-.5)*.82+sin(8.*t+u*26.)*.14,(inside?.998:1.77)*t,(v-.5)*(inside?.18:.52));
   size=.017*(1.-t*.51);c=vec4(5.,1.59,.1,(inside?fire2:fire1)*(1.-t));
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
    pos.push(rand() * 32 - 16, rand() * 16 - 8, rand() * 32 - 16)
    params.push(rand(), rand(), rand(), i < 3740 ? 0 : i < 3900 ? 1 : i < 3945 ? 2 : 3)
  }
  geom.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geom.setAttribute('prm', new T.Float32BufferAttribute(params, 4))
  let mist = mat(
    particle,
    `varying vec4 c; varying float t;
 void main(){
  float s=2.*length(gl_PointCoord-.5);
  gl_FragColor=vec4(c.rgb,c.a*smoothstep(1.,.02,s));
 }`,
    { transparent: true, depthWrite: false },
  )
  const flakes = new T.Points(geom, mist)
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
    `varying float alpha;
 void main(){
  vec2 v=(gl_PointCoord-.5)*vec2(2.,6.);
  gl_FragColor=vec4(.66,.636,.719,alpha*smoothstep(1.,0.,length(v)));
 }`,
    { transparent: true, depthWrite: false },
  )
  scene.add(new T.Points(g, m))
}
