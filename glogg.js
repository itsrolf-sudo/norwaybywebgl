import * as T from 'three'
import { U, scene, V } from './main.js'
import { Batch, world } from './geo.js'
import { common } from './shaders.js'
import { coffee, desk } from './office.js'

function frost() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const ctx = c.getContext('2d')
  ctx.translate(128, 128)
  ctx.strokeStyle = ctx.fillStyle = 'white'
  ctx.lineCap = 'round'
  ctx.lineWidth = 5
  for (let i = 0; i < 6; i++) {
    ctx.rotate(Math.PI / 3)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 105)
    for (const y of [17, 52, 76])
      for (const s of [-1, 1]) {
        ctx.moveTo(0, y)
        ctx.lineTo(19 * s, y + 17)
      }
    ctx.stroke()
    for (const [x, y, r] of [
      [0, 112, 6],
      [36, 63, 4],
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
uniform sampler2D frost;
uniform sampler2D schist;
varying vec3 p,w,n;
varying vec4 a;
void main(){
 vec3 N=normalize(n),V=normalize(eye-w);
 float facing=sat(dot(N,V)),fres=pow(1.-facing,4.);
 vec3 R=reflect(-V,N);
 vec3 warm=vec3(1.,.55,.28)*(.24+.63*roomLights.x+.13*roomLights.y);
 vec3 ambient=vec3(.29,.35,.45)+warm*(.74+.48*N.y);
 float sun=lightAt(w+N*.005)*sunlit(w)*sat(dot(N,solar));
 vec3 L=ambient+sunTint*2.7*sun;
 float window=pow(sat(dot(R,normalize(vec3(.36,.27,-.93)))),16.);
 vec3 glint=textureCube(envMapLocal,R).rgb*.48+vec3(.87,.91,1.)*window*2.
    +warm*(2.8*pow(sat(R.y),27.)+1.8*pow(sat(dot(R,normalize(vec3(-.8,.52,.1)))),45.));
 int m=int(a.w+.5);
 float alpha=1.;
 vec3 col=a.rgb*L;
 if(m==1){
   float edge=smoothstep(.043,.052,length(p.xz));
   float amber=exp(-abs(p.y-.028)*195.)+.53*edge+.32*fres;
   col=(vec3(.162,.002,.006)+vec3(.33,.014,.001)*amber)*L+glint*(.012+.29*fres);
   alpha=.92;
 }else if(m==2 || m==3){
   vec3 through=textureCube(envMapLocal,refract(-V,N,.664)).rgb;
   float lip=smoothstep(.146,.151,p.y)+1.-smoothstep(.017,.027,p.y);
   col=glint*(1.35+.43*lip)+through*.24+warm*.12;
   alpha=.038+.62*fres+.18*lip+.15*window;
   if(m==2){
     float u=atan(p.x,p.z)*1.59155;
     vec2 uv=vec2(fract(u+.5),.5+(p.y-.085)/.034);
     float mask=texture(frost,uv).a*step(.0,uv.y)*step(uv.y,1.);
     float dew=smoothstep(.127,.14,p.y)*(1.-smoothstep(.146,.15,p.y));
     float drop=smoothstep(.58,.76,texture(schist,vec2(u,p.y*30.)*2.).b);
     col=mix(col,vec3(.95,.9,.84)*L,mask)+dew*drop*.52;
     alpha=mix(alpha,.91,mask)+dew*(.046+drop*.18);
   }
 }else if(m==4){
   float grain=texture(schist,p.xz*65.).b;
   col*=.63+.78*grain;
   col+=glint*.08;
 }else if(m==5){
   col*=.43+texture(schist,vec2(p.x*132.,p.y*12.)).b;
 }else if(m==6){
   col=vec3(.032,.008,.002);
   alpha=.51*(1.-smoothstep(.037,.068,length(p.xz)));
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
      [0.043, 0.015],
      [0.043, 0.023],
      [0.055, 0.146],
      [0.055, 0.15],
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
  crystal.put(new T.TubeGeometry(path, 22, 0.0065, 10), 0, 0, 0, 1, 1, 1, 0xffffff, 3)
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
  // Orange wheel with a pith border and individually separated segments.
  const wheel = new T.Matrix4().makeRotationX(0.19).setPosition(-0.008, 0.13, 0.004)
  drink.base = wheel
  drink.cyl(0, 0, 0, 0.032, 0.005, 0xf4790b, 4, null, 0.032, 36)
  drink.cyl(0, 0.0026, 0, 0.03, 0.0006, 0xffd487, 4, null, 0.03, 36)
  for (let i = 0; i < 10; i++) {
    const wedge = new T.RingGeometry(0.002, 0.0286, 5, 1, (i * pi) / 5, 0.589)
    drink.put(wedge, 0, 0.003, 0, 1, 1, 1, i % 2 ? 0xff9b16 : 0xf77b04, 4, [-pi / 2, 0, 0])
  }
  for (const t of [0.4, 2.3, 4.4]) {
    let x = 0.019 * Math.sin(t),
      z = 0.019 * Math.cos(t)
    drink.cyl(x, 0.004, z, 0.001, 0.005, 0x492012, 5)
    drink.ball(x, 0.006, z, 0.002, 0.0016, 0.002, 0x351410, 5)
  }
  drink.base = new T.Matrix4()
  for (const s of [-1, 1]) {
    const start = V(0.026, 0.105, s * 0.009),
      end = V(0.041, 0.184 + s * 0.008, s * 0.021)
    const axis = end.clone().sub(start).normalize()
    drink.rod(start, end, 0.0056, 0x99401a, 5, 0.0053, 14)
    drink.rod(end, end.clone().addScaledVector(axis, 0.0003), 0.0038, 0x431504, 5, 0.0038, 12)
    drink.ball(0.018, 0.129, s * 0.031, 0.004, 0.003, 0.008, 0xf5cb8b, 4, [0, s * 0.73, 0], 10)
    for (let i = 0; i < 3; i++)
      drink.ball(0.031 - i * 0.034, 0.129, s * (i === 1 ? 0.04 : 0.024), 0.004, 0.003, 0.005, 0x471628, 4, [
        0,
        i,
        0,
      ])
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
     vec3 q=vec3(st.x*.34,y*.64-t*.18,t*.055);
     float swirl=noise(q);
     float x=st.x-.5+(swirl-.5)*(.26+.52*y)+.09*sin(y*7.-t*1.9);
     float fog=exp(-x*x*35.)+.57*exp(-190.*pow(abs(x+.105*sin(y*10.-t*2.)),2.));
     float amount=smoothstep(.0,.12,y)*(1.-smoothstep(.18,1.,y))*smoothstep(.24,.75,noise(q*1.75));
     gl_FragColor=vec4(mix(vec3(.57,.64,.8),vec3(1.,.88,.72),roomLights.x),.19*fog*amount);
   }`,
    }),
    2,
  )
  steam.renderOrder = 6
  scene.add(steam)
  const poses = positions.map((p, i) => new T.Matrix4().makeRotationY(i ? -1.79 : -0.56).setPosition(p))
  // Compact the active instances only when crossing the culling distances.
  const batches = [...meshes, steam]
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
