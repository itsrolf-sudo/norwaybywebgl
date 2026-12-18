// Coordinates in the flight frame are millimetres, with the bill facing +X.
import * as T from 'three'
import { cabinFrame } from './geo.js'
import { scene, U } from './main.js'
import { windowCall } from './sound.js'

const {sin,cos,PI}=Math
const V=(...args)=>new T.Vector3(...args)

// Bake vane ridges, fine barbs and their tangent-space slopes once, off the
// animation loop. Both species share the same mip chain.
function plumage(){
  const n=128, data=new Uint8Array(n*n*4)
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=(x-64)/64, phase=y*1.63-Math.abs(u)*38+sin(9*u+y*.13)
    const shaft=Math.exp(-u*u*660), ridge=cos(phase)
    data.set([128+26*ridge*Math.sign(u)-34*u,128-35*ridge,235,
      182+23*sin(phase)+45*shaft+4*sin(71*x+23*y)],4*(y*n+x))
  }
  const map=new T.DataTexture(data,n,n)
  map.generateMipmaps=true
  map.minFilter=T.LinearMipmapLinearFilter
  map.magFilter=T.LinearFilter
  map.needsUpdate=true
  return map
}

function birdShape(tit){
  const pos=[], normals=[], colors=[], uv=[], joints=[], index=[]
  const ink=0x171927, slate=0x485568, pale=0xe8e5da
  function add(p,n,c,u,v,part){
    pos.push(...p); normals.push(...n); colors.push(...new T.Color(c).toArray())
    uv.push(u,v); joints.push(part)
  }
  function oval(x,y,z,w,h,d,color,segments=10,angle=0){
    const g=new T.SphereGeometry(1,segments,Math.max(5,segments/2))
    g.scale(w,h,d).rotateZ(angle).translate(x,y,z)
    const start=pos.length/3
    for(let i=0;i<g.attributes.position.count;i++){
      const p=V().fromBufferAttribute(g.attributes.position,i)
      add(p,V().fromBufferAttribute(g.attributes.normal,i),typeof color==='function'?color(p):color,
        g.attributes.uv.getX(i),g.attributes.uv.getY(i),0)
    }
    for(const i of g.index.array)index.push(start+i)
    g.dispose()
  }
  // Overlapping, cambered feathers with tapered tips and asymmetric vanes.
  function vane(base,tip,width,c,part,side){
    const start=pos.length/3,axis=tip.clone().sub(base)
    const across=V(axis.z,0,-axis.x).normalize().multiplyScalar(side)
    const normal=V().crossVectors(axis,across).normalize()
    if(normal.y<0)normal.negate()
    for(let j=0;j<=5;j++)for(let k=0;k<3;k++){
      const t=j/5,s=k-1,r=Math.pow(Math.max(.003,sin(PI*(.09+.91*t))),.45)
      const p=base.clone().lerp(tip,t).addScaledVector(across,s*width*r*(1-s*.14))
      p.y+=r*(1-s*s)*.68+1.3*sin(t*PI)
      const n=normal.clone().addScaledVector(across,s*.17).normalize()
      add(p,n,k===2?0x858795:c,k*.5,t,part)
      const a=start+j*3+k
      if(j&&k)index.push(a-4,a-1,a,a-4,a,a-3)
    }
  }
  oval(-63,-8,0,36,3.9,10,ink,12,.26)
  for(let j=-3;j<=3;j++)
    vane(V(-26,1,j*1.3),V(-98+Math.abs(j),-18,j*4.8),4.4,ink,2,1)
  oval(-7,0,0,46,23,21,p=>{
    if(p.x< -30)return pale
    if(p.y>6)return tit?0x919149:0x818a97
    if(tit&&Math.abs(p.z)<5)return ink
    return tit?0xffd446:(p.x< -20?0xd57b68:0xfa5836)
  },24,.14)
  oval(34,13,0,21,20,18,p=>tit||p.y>12||p.x>44?ink:0xef5032,20,.13)
  if(tit)oval(37,1,0,10,12,13,ink)
  const length=tit?18:15
  for(let i=0;i<2;i++){
    const start=pos.length/3
    for(let j=0;j<10;j++){
      const a=j*PI/5
      add(V(50+i*length,12+(i?-.9:sin(a)*(tit?4:7)),cos(a)*(i?.6:5)),
        V(.4,sin(a),cos(a)).normalize(),j<5?ink:slate,0,0,0)
      if(i){const k=start+j,l=start+(j+1)%10;index.push(k-10,l-10,k,l-10,l,k)}
    }
  }
  for(const s of [-1,1]){
    if(tit)oval(32,10,s*15,13,7.5,4.3,pale,12,-.23)
    oval(41,18,s*18.2,3.6,3.6,2.1,0x09090d)
    oval(42,19.2,s*20.2,1.05,1.05,.65,0xffffff,6)
    oval(-21,-19,s*6,8,1.4,1.3,0x4c3634,8,.28)
    for(let j=-1;j<=1;j++)oval(-29,-21,s*6+j*1.5,4,.65,.62,ink,6,.48)
    for(let i=0;i<10;i++){
      const t=i/9
      vane(V(14-t*29,8,s*46),V(20-77*t,5-i*.2,s*(135-41*t*t)),8.6,
        i%2?0x40475a:0x323747,1,s)
    }
    for(let i=0;i<8;i++){
      const t=i/7
      vane(V(14-t*27,8,s*14),V(-50-t*6,3+t*2,s*(26+67*t)),9.5,slate,1,s)
    }
    for(let row=0;row<3;row++)for(let j=0;j<9;j++){
      const t=j/8
      vane(V(15,10+row,s*(11+t*32)),V(-31+row*10+t*32,9+row,s*(21+t*(70-row*6))),
        8.5,row===0?0xc7c8c9:row===1?ink:slate,1,s)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,array,size] of [['position',pos,3],['normal',normals,3],['color',colors,3],['uv',uv,2],['part',joints,1]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,size))
  g.setIndex(index)
  g.boundingSphere=new T.Sphere(V(),160)
  return g
}

const vertexShader=`
attribute float part;
attribute vec3 color;
uniform vec2 stroke;
varying vec3 tint,n;
varying vec2 tex;
varying float feather;
mat2 rot(float a){float c=cos(a),s=sin(a);return mat2(c,s,-s,c);}
void main(){
  vec3 p=position, norm=normal;
  if(part==1.){
    float side=sign(p.z), span=abs(p.z),beat=stroke.x;
    float wrist=.57*stroke.y*sin(beat-1.48)*smoothstep(48.,90.,span);
    float shoulder=stroke.y*sin(beat)*.99+.14;
    p.x-=smoothstep(55.,135.,span)*stroke.y*(8.+8.*cos(beat));
    p.zy=rot(side*wrist)*(p.zy-vec2(side*55.,8.))+vec2(side*55.,8.);
    p.zy=rot(side*shoulder)*(p.zy-vec2(side*12.,8.))+vec2(side*12.,8.);
    norm.zy=rot(side*(shoulder+wrist))*norm.zy;
  }else if(part==2.)p.y+=.04*(p.x+26.)*sin(stroke.x*.5);
  n=normalize(mat3(modelMatrix)*norm);
  tint=color;tex=uv;feather=part;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`
const fragmentShader=`
uniform sampler2D vaneMap;
uniform vec3 solar,sunTint,skyRatio;
varying vec3 tint,n;
varying vec2 tex;
varying float feather;
void main(){
  vec4 vane=texture2D(vaneMap,tex);
  vec3 N=normalize(n);
  if(feather>.5&&N.y<0.)N=-N;
  N=normalize(N+vec3(vane.rg-.5,0.)*.31);
  float sun=max(dot(N,solar),0.);
  vec3 light=skyRatio*vec3(.56,.63,.79)*(.97+.28*N.y)+sunTint*vec3(2.3,3.34,4.12)*sun;
  vec3 c=tint*light*(.78+.31*vane.a);
  if(feather>.5)c+=skyRatio*vec3(.19,.13,.09)*vane.a*abs(dot(N,solar));
  gl_FragColor=vec4(c,1.);
}`

// delay, transit time, height, distance from glass, wingbeats/sec, species
const flight=[[0,3.56,2.04,.62,10.6,true],[.20,3.61,1.74,.42,8.3,false],
  [.33,3.48,1.35,.69,11.2,true],[.58,3.76,1.92,.56,8.9,false]]
const bedroomPass={}, kitchenPass={}
let shapes, map
function prepare(){
  if(shapes)return
  shapes=[birdShape(false),birdShape(true)]
  map=plumage()
  bedroomPass.flock=createFlock()
  kitchenPass.flock=createFlock()
}
function createFlock(){
  const flock=new T.Group()
  flock.matrixAutoUpdate=false
  flock.matrix.copy(cabinFrame)
  for(const row of flight){
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,side:T.DoubleSide,
      uniforms:{solar:U.solar,skyRatio:U.skyRatio,sunTint:U.sunTint,vaneMap:{value:map},stroke:{value:new T.Vector2()}}})
    const bird=new T.Mesh(shapes[+row[5]],mat)
    bird.scale.setScalar(row[5]?.00091:.00105)
    flock.add(bird)
  }
  return flock
}
export function preloadBirds(){
  if(window.requestIdleCallback)window.requestIdleCallback(prepare,{timeout:1200})
  else setTimeout(prepare,50)
}
export function flyby(p,feet,now){
  const ground=feet>=-.1 && feet<=.4
  const doorway=p.x>3.408 && p.x<4.504 && p.z<=-9.89 && p.z>=-10.18
  const bedroom=p.z< -10.18 && p.z>=-16.5 && p.x>=-3.23 && p.x<=4.9
  const kitchen=p.x< -4.97 && p.x> -9.1 && p.z< -1 && p.z> -10.05
  // Advance both even if a viewpoint jump activates them in quick succession.
  const bedPending=advancePass(bedroomPass,ground && (doorway || bedroom),now)
  const kitchenPending=advancePass(kitchenPass,ground && kitchen,now)
  return bedPending || kitchenPending
}
function advancePass(pass,inside,now){
  if(pass.entered===null)return false
  if(pass.entered===undefined){
    if(!inside)return true
    pass.entered=now
    prepare()
  }
  const kitchen=pass===kitchenPass, flock=pass.flock
  const elapsed=now-pass.entered+(kitchen?0:1.32)
  if(elapsed>=4.34){
    flock.removeFromParent()
    pass.entered=null
    return false
  }
  if(!flock.parent)scene.add(flock)
  for(let i=0;i<flight.length;i++){
    const [delay,duration,height,depth,hz,tit]=flight[i],bird=flock.children[i]
    const t=elapsed-delay,u=t/duration
    bird.visible=u>=0&&u<1
    if(!bird.visible)continue
    const x=kitchen?-3.9+12.65*u:-6.55+15.3*u,phase=5*u+i*2.1,beat=2*PI*t*hz+i
    const flap=T.MathUtils.smoothstep(sin(t*6.8+i*2),-.92,-.46)
    const y=height+.16*sin(phase)+.085*cos(13*u+i)+.008*flap*cos(beat)
    const z=-16.49-depth-.10*sin(phase)-.23*Math.max(0,-3-x)**2-.072*Math.max(0,x-5)**2
    // Follow the west glazing from the rear corner, then bank over the deck.
    if(kitchen)bird.position.set(z+7.383,y+.17,x-6.55)
    else bird.position.set(x,y,z)
    bird.rotation.set(.18*sin(phase),Math.atan(.032*cos(phase)-.46*Math.max(0,-3-x)+.144*Math.max(0,x-5)),
      .11+.052*cos(phase)-.072*sin(13*u+i),'YXZ')
    if(kitchen)bird.rotation.y=-PI/2-bird.rotation.y
    bird.material.uniforms.stroke.value.set(beat,flap)
    if(i!==1&&!bird.userData.called&&u>.39+i*.063){
      bird.userData.called=true
      windowCall(bird.position.clone().applyMatrix4(cabinFrame),tit)
    }
  }
  return true
}

export function finishFlybys(){
  for(const pass of [bedroomPass,kitchenPass]){
    pass.entered=null
    pass.flock?.removeFromParent()
  }
}

export function resetFlyby(){
  for(const pass of [bedroomPass,kitchenPass]){
    pass.entered=undefined
    pass.flock?.removeFromParent()
    for(const bird of pass.flock?.children ?? [])bird.userData.called=false
  }
}
