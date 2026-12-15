import {register} from './props.js'
import { crystal } from './crystal.js'
import * as T from 'three'
import { U, scene, V } from './main.js'
import { Batch, world, local } from './geo.js'
import { common } from './shaders.js'
import { coffee, desk } from './office.js'

function frost() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.translate(128, 128)
  ctx.strokeStyle = ctx.fillStyle = 'white'
  ctx.lineCap = 'round'
  ctx.lineWidth = 4.5
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 105)
    for (const y of [30, 53, 75, 88])
      for (const s of [-1, 1]) {
        ctx.moveTo(0, y)
        ctx.lineTo((y > 70 ? 12 : 21) * s, y + 14)
      }
    ctx.stroke()
    for (const [x, y, r] of [
      [0, 112, 6],
      [46, 80, 5],
      [24, 29, 3],
    ]) {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  return new T.CanvasTexture(c)
}

const vertexShader = `
attribute vec4 surface;
varying vec3 p,w,n;
varying vec4 a;
void main(){
 p=position; a=surface;
 n=mat3(instanceMatrix)*normal;
 w=(instanceMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const fragmentShader =
  common +
  `
${crystal}
uniform sampler2D frost;
uniform sampler2D schist;
varying vec3 p,w,n;
varying vec4 a;
void main(){
 vec3 N=normalize(n),V=normalize(eye-w);
 float facing=sat(dot(N,V)),fres=pow(1.-facing,4.);
 vec3 R=reflect(-V,N);
 vec3 warm=vec3(1.,.55,.28)*(.24+.63*roomLights.x+.13*roomLights.y);
 vec3 ambient=skyRatio*vec3(.29,.35,.45)+warm*(.74+.48*N.y);
 float sun=lightAt(w+N*.005)*sunlit(w)*sat(dot(N,solar));
 vec3 L=ambient+sunTint*2.7*sun;
 float window=pow(sat(dot(R,normalize(vec3(.36,.27,-.93)))),16.);
 vec3 glint=skyRatio*textureCube(envMapLocal,R).rgb*.48+skyRatio*vec3(.87,.91,1.)*window*2.
    +warm*(2.8*pow(sat(R.y),27.)+1.8*pow(sat(dot(R,normalize(vec3(-.8,.52,.1)))),45.));
 int m=int(a.w+.5);
 float alpha=1.;
 vec3 col=a.rgb*L;
 // Narrow mullion reflections from the bedroom glazing, softened at grazing angles.
 float pane=abs(R.x+.36*R.z);
 float strip=(1.-smoothstep(.018,.081,abs(pane-.37)))*smoothstep(-.42,.15,R.y);
 glint+=skyRatio*vec3(.88,.94,1.)*strip*(.24+.56*ambient.b);
 if(m==1){
   // Beer-Lambert attenuation over the approximate chord through the tapered bowl.
   float side=1.-smoothstep(.25,.85,N.y);
   float chord=2.*(.037+.098*p.y)*max(.06,facing);
   float meniscus=exp(-abs(p.y-.129)*510.);
   float foot=exp(-abs(p.y-.026)*245.);
   vec3 transmission=exp(-vec3(39.,172.,119.)*max(.016,chord));
   float backlight=.48+.46*L.r+.44*sun;
   col=vec3(.019,.00028,.0019)*L+transmission*vec3(.30,.013,.023)*backlight;
   col+=vec3(.188,.002,.001)*(.56*foot+.38*meniscus)*backlight;
   col+=glint*mix(.043+.37*fres,.002+.024*fres,side);
   alpha=.996-.08*transmission.r;
 }else if(m==2 || m==3){
   // Air to soda-lime glass. Use the existing reflection probe for transmitted rays.
   vec3 T=refract(-V,N,1./1.52);
   vec3 through=skyRatio*textureCube(envMapLocal,T).rgb;
   float lip=smoothstep(.146,.151,p.y);
   float base=1.-smoothstep(.018,.026,p.y);
   float thick=m==3?.64:max(base,lip);
   float F=glassF(facing);
   glint+=.38*cabinReflection(w,R,roomLights,skyRatio,tm);
   float ring=exp(-abs(p.y-.012)*620.)+exp(-abs(p.y-.003)*720.);
   col=glint*(.69+.86*thick)+through*(.09+.36*thick);
   col+=warm*(.006+.09*thick)+vec3(.24,.012,.005)*base*ring;
   alpha=min(1.,F+.104*thick+.22*strip+.09*window+.32*ring);
   if(m==2){
     float u=atan(p.x,p.z)*1.27323954;
     float small=mod(floor(u+.5),2.);
     vec2 uv=vec2(fract(u+.5),.5+(p.y-.084)/.043);
     uv=(uv-.5)*(1.+small*.43)+.5;
     float mask=texture(frost,uv).a*step(0.,min(uv.x,uv.y))*step(max(uv.x,uv.y),1.);
     float dew=smoothstep(.126,.133,p.y)*(1.-smoothstep(.144,.15,p.y));
     float grain=texture(schist,vec2(u*.61,p.y*31.)).b;
     float drop=smoothstep(.62,.83,grain)*smoothstep(.24,.6,texture(schist,p.xy*48.).b);
     col=mix(col,vec3(.89,.88,.84)*L*(.65+.56*grain),mask)+dew*drop*.59;
     alpha=mix(alpha,.94,mask)+dew*(.014+drop*.21);
   }
 }else if(m==4){
   // Radial juice vesicles, pale membranes and pebbled rind in wheel space.
   vec2 q=vec2(p.x+.005,(p.z-.003)*.997+.08*(.129-p.y));
   float radius=length(q);
   float angle=atan(q.y,q.x);
   float grain=texture(schist,q*93.).b;
   float pulp=texture(schist,vec2(radius*23.,angle*1.76)).b;
   float ribs=abs(sin(5.*angle+.16*(grain-.5)));
   float white=max(1.-smoothstep(.018,.083,ribs),1.-smoothstep(.001,.003,radius));
   white=max(white,smoothstep(.0279,.0288,radius+.0008*(grain-.5)));
   vec3 flesh=mix(vec3(.44,.048,.001),vec3(1.,.35,.012),smoothstep(.16,.8,pulp));
   vec3 rind=vec3(.88,.113,.001)*(.45+grain);
   col=mix(mix(flesh,vec3(1.,.58,.19),white*.77),rind,smoothstep(.0297,.0303,radius))*L;
   col*=.57+.58*grain;
   col+=glint*(.012+.21*smoothstep(.57,.84,grain));
 }else if(m==5){
   col*=.43+texture(schist,vec2(p.x*132.,p.y*12.)).b;
 }else if(m==6){
   col=vec3(.032,.008,.002);
   alpha=.66*(1.-smoothstep(.038,.068,length(p.xz)))+.18*exp(-abs(length(p.xz)-.042)*660.);
 }
 gl_FragColor=vec4(col,clamp(alpha,0.,1.));
}`

export function juleglogg() {
  const drink = new Batch(),
    crystal = new Batch()
  drink.uvShift = crystal.uvShift = 0
  const pi = Math.PI
  function lathe(b, profile, m) {
    b.put(
      new T.LatheGeometry(
        profile.map(([r, y]) => new T.Vector2(r, y)),
        48,
      ),
      0,
      0,
      0,
      1,
      1,
      1,
      0xffffff,
      m,
    )
  }
  lathe(
    crystal,
    [
      [0, 0],
      [0.041, 0],
      [0.044, 0.001],
      [0.045, 0.004],
      [0.0448, 0.007],
      [0.0424, 0.011],
      [0.0418, 0.014],
      [0.042, 0.017],
      [0.043, 0.023],
      [0.055, 0.146],
      [0.0553, 0.149],
      [0.055, 0.151],
      [0.054, 0.152],
      [0.052, 0.152],
      [0.051, 0.15],
      [0.051, 0.147],
      [0.039, 0.026],
      [0.037, 0.022],
      [0, 0.021],
    ],
    2,
  )
  const path = new T.CatmullRomCurve3(
    [
      [0.05, 0.122],
      [0.071, 0.126],
      [0.085, 0.115],
      [0.087, 0.091],
      [0.074, 0.062],
      [0.057, 0.047],
      [0.043, 0.043],
    ].map(([x, y]) => V(x, y, 0)),
  )
  crystal.put(new T.TubeGeometry(path, 24, 0.0069, 10), 0, 0, 0, 1, 1, 1, 0xffffff, 3)
  lathe(
    drink,
    [
      [0, 0.021],
      [0.037, 0.022],
      [0.039, 0.026],
      [0.049, 0.128],
      [0.049, 0.131],
      [0.048, 0.129],
      [0.046, 0.128],
      [0, 0.128],
    ],
    1,
  )
  crystal.put(new T.PlaneGeometry(0.136, 0.136), 0, 0.0006, 0, 1, 1, 1, 0xffffff, 6, [-pi / 2, 0, 0])
  // Only the orange and whole cloves break the surface.
  drink.base = new T.Matrix4().makeRotationX(0.08).setPosition(-0.005, 0.129, 0.003)
  drink.cyl(0, 0, 0, 0.032, 0.005, 0xffffff, 4, null, 0.032, 48)
  for (const t of [0.4, 2.37, 3.7, 5.1]) {
    const x = 0.021 * Math.sin(t), z = 0.021 * Math.cos(t)
    drink.cyl(x, 0.004, z, 0.00075, 0.004, 0x54230f, 5, null, 0.0015, 7)
    drink.ball(x, 0.006, z, 0.0017, 0.0015, 0.0017, 0x391809, 5)
  }
  const positions = [
    world(desk[0] + coffee[0], coffee[1] + 0.008, desk[2] + coffee[2]),
    world(4.421, 0.7825, -15.15),
  ]
  const uniforms = { ...U, frost: { value: frost() } }
  const meshes = [drink, crystal].map((batch, i) => {
    const mesh = new T.InstancedMesh(
      batch.geo(),
      new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent: true, depthWrite: !i }),
      2,
    )
    mesh.renderOrder = i + 4
    mesh.name = i ? 'Gløgg crystal' : 'Gløgg and spices'
    scene.add(mesh)
    return mesh
  })
  const steam = new T.InstancedMesh(
    new T.PlaneGeometry(0.119, 0.208),
    new T.ShaderMaterial({
      uniforms: U,
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec2 st;varying float seed;
    void main(){
      st=uv;seed=instanceMatrix[3].x;
      vec4 p=viewMatrix*instanceMatrix*vec4(0.,.228,0.,1.);
      p.xy+=position.xy;
      gl_Position=projectionMatrix*p;
    }`,
      fragmentShader:
        common +
        `
   varying vec2 st;varying float seed;
   void main(){
     float y=st.y,t=tm*(.82+.13*sin(seed))+seed;
     vec3 q=vec3(st.x*.49,y*.64-t*.18,t*.055);
     float swirl=noise(q);
     float x=st.x-.5+(swirl-.5)*(.26+.52*y)+.09*sin(y*7.-t*1.9);
     float fog=exp(-x*x*54.)+.57*exp(-190.*pow(abs(x+.105*sin(y*10.-t*2.)),2.));
     float amount=smoothstep(.0,.12,y)*(1.-smoothstep(.18,1.,y))*smoothstep(.24,.75,noise(q*1.75));
     gl_FragColor=vec4(mix(vec3(.57,.64,.8),vec3(1.,.88,.72),roomLights.x),.145*fog*amount);
   }`,
    }),
    2,
  )
  steam.renderOrder = 6
  scene.add(steam)
  const poses = positions.map((p, i) => new T.Matrix4().makeRotationY(i ? -1.79 : -0.56).setPosition(p))
  // Compact the active instances only when crossing the culling distances.
  const batches = [...meshes, steam]
  positions.forEach((p,i)=>register('gløgg',local(p.x,p.y,p.z),.107,.104,.156,pos=>{
    p.copy(pos)
    poses[i].setPosition(pos)
    for(const m of batches)m.userData.mask=-1
  }))
  const bounds = [9, 9, 3.8]
  for (const mesh of batches) mesh.userData.mask = -1
  return (camera) => {
    const d0 = camera.position.distanceToSquared(positions[0]),
      d1 = camera.position.distanceToSquared(positions[1])
    for (let j = 0; j < 3; j++) {
      const mesh = batches[j],
        r = bounds[j] ** 2
      const mask = (d0 < r ? 1 : 0) | (d1 < r ? 2 : 0)
      if (mask === mesh.userData.mask) continue
      mesh.userData.mask = mask
      mesh.visible = !!mask
      mesh.count = 0
      for (let i = 0; i < 2; i++) if (mask & (1 << i)) mesh.setMatrixAt(mesh.count++, poses[i])
      mesh.instanceMatrix.needsUpdate = true
      mesh.computeBoundingSphere()
    }
  }
}
