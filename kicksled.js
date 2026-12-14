import * as T from 'three'
import { V } from './main.js'
import { Batch, surface, obstacle, sm, noise, snow, metal, wood } from './geo.js'

// Metres, with the long tails of the runners pointing along local +Z.
export const sledX = 3.05, sledZ = -8.81
const x = sledX, z = sledZ, yaw = 1.32, gauge = .197
const c = Math.cos(yaw), s = Math.sin(yaw)
const point = (a,b) => V(x+c*a+s*b,0,z-s*a+c*b)
const path = new T.CatmullRomCurve3([
  point(0,1.16), point(0,1.46), V(5.06,0,-8.02), V(5.17,0,-7.31),
  V(4.22,0,-6.07), V(2.86,0,-4.66), V(2.06,0,-2.27), V(.33,0,.54)
])

// Blend a compacted resting surface into the procedural drift.
export function bed(X,Z,h,level) {
  const u = (X-x)*c-(Z-z)*s, v = (X-x)*s+(Z-z)*c
  const mask = sm(.97,.39,Math.abs(u))*sm(1.82,1.19,Math.abs(v-.2))
  return h + mask*(level-h)
}

// Stamp the permanent grooves whenever the moving footprint map recentres.
// RGBA stores depression, two normal components, and rail contact visibility.
let stamps
export function grooves(data,origin,size) {
  // Cache a sparse copy once. Remapping it after a long walk only moves
  // whole texels, so grain, edges and shadows stay fixed in world space.
  const rgba = new Uint32Array(data.buffer)
  if (stamps) {
    const dx = Math.round(origin.x * size / 32), dz = Math.round(origin.y * size / 32)
    for(let i=0;i<stamps.length;i+=3){
      const u=stamps[i]-dx, v=stamps[i+1]-dz
      if(u>=0 && v>=0 && u<size && v<size) rgba[v*size+u]=stamps[i+2]
    }
    return
  }
  const scale=size/32
  const coverage=new Map()
  for (let i=-170;i<=800;i++) {
    const t=Math.max(0,i/800)
    const center=i<0?point(0,1.16+i*.01):path.getPointAt(t)
    const dir=i<0?V(s,0,c):path.getTangentAt(t)
    for (const side of [-1,1]) {
      const X=(center.x+side*gauge*dir.z-origin.x)*scale+size/2-.5
      const Z=(center.z-side*gauge*dir.x-origin.y)*scale+size/2-.5
      const fade=sm(1,.79,t)*sm(-170,-157,i)
      for(let j=Math.ceil(Z-3);j<=Z+3;j++)for(let k=Math.ceil(X-3);k<=X+3;k++){
        if(k<0||k>=size||j<0||j>=size)continue
        const d=Math.hypot(k-X,j-Z), idx=4*(j*size+k)
        if(d>2.85 || d>=(coverage.get(idx)??3))continue
        coverage.set(idx,d)
        const a=(k-X)*dir.z-(j-Z)*dir.x
        const grit=noise(k*.43,j*.43)
        const width=.94+.55*grit
        const furrow=sm(width+.43,.05,d)
        const lip=sm(.88,0,Math.abs(d-width-.23))
        const slope=Math.sign(a)*fade*(lip*.44-furrow*.89)
        data[idx]=fade*furrow*(i<0?24:70+30*grit)
        data[idx+1]=128+118*slope*dir.z
        data[idx+2]=128-118*slope*dir.x
        data[idx+3]=255-fade*((i<0?138:48)*furrow+lip*20)
      }
    }
  }
  stamps = new Uint32Array(coverage.size*3)
  let n=0
  for(const offset of coverage.keys()){
    const px=offset/4
    stamps[n++]=px%size
    stamps[n++]=Math.floor(px/size)
    stamps[n++]=rgba[px]
  }
}

export function kicksled(level) {
  const frame = new T.Matrix4().makeRotationY(yaw).setPosition(x,level,z)
  const b = new Batch(frame)
  b.uvShift=0
  b.panels=[]
  const red=0xcd2523, deep=0xaf1a18, steel=0xa2a4a5, zinc=0xd1cfca
  const box=(...args)=>b.box(...args)
  const rod=(a,d,r,color=red,end=r)=>b.rod(a,d,r,color,wood,end,16)
  const bolt=(X,Y,Z,side)=>{
    b.cyl(X,Y,Z,.011,.003,0x67625b,metal,[0,0,Math.PI/2],.011,12)
    b.cyl(X+side*.003,Y,Z,.007,.005,zinc,metal,[0,0,Math.PI/2],.006,6)
  }
  for(const side of [-1,1]){
    const a=side*gauge
    // Rolled flat steel with a rounded toe and a shallow upturn at the heel.
    const shape=new T.Shape()
    shape.moveTo(-.57,-.009)
    shape.lineTo(1.16,-.009)
    shape.quadraticCurveTo(1.21,-.008,1.20,.031)
    shape.lineTo(-.57,.031)
    shape.quadraticCurveTo(-.707,.032,-.764,.128)
    shape.bezierCurveTo(-.782,.158,-.82,.14,-.794,.103)
    shape.quadraticCurveTo(-.73,-.009,-.57,-.009)
    const runner=new T.ExtrudeGeometry(shape,{depth:.01,bevelSize:.002,bevelThickness:.002,bevelSegments:2,curveSegments:9})
    b.put(runner,a+.005,0,0,1,1,1,steel,metal,[0,-Math.PI/2,0])
    box(a,.036,.622,.027,.012,.218,steel,metal,null,.003)
    for(const q of [.54,.704])b.cyl(a,.045,q,.006,.007,zinc,metal,null,.006,8)
    // Flat lower post, paired steel cheek plates and a diagonal seat brace.
    const post=h=>V(a,h,(h-.03)*.32)
    const beam=(A,B,w,d,col,m)=>{
      const mid=A.clone().lerp(B,.5)
      const turn=new T.Quaternion().setFromUnitVectors(V(0,1,0),B.clone().sub(A).normalize())
      box(mid.x,mid.y,mid.z,w,A.distanceTo(B),d,col,m,turn,.004)
    }
    beam(post(.049),post(.511),.044,.058,deep,wood)
    for(const f of [-1,1]){
      const X=a+f*.024
      beam(V(X,.009,-.002),V(X,.163,.043),.006,.042,steel,metal)
      for(const y of [.022,.087,.146]) bolt(X+f*.003,y,post(y).z,f)
    }
    beam(V(a,.016,-.582),V(a,.386,-.258),.016,.033,steel,metal)
    bolt(a+side*.01,.024,-.575,side)
    box(a,.389,-.061,.038,.052,.406,deep,wood,null,.006)
    box(a,.358,-.249,.036,.04,.046,steel,metal,null,.004)
    for(const [y,q] of [[.353,-.25],[.395,.115],[.453,.134]])bolt(a+side*.023,y,q,side)
    rod(post(.482),post(.735),.025,red,.019)
    rod(post(.722),post(.763),.017,deep)
    rod(post(.75),post(1.002),.021,red,.016)
    for(const h of [.493,.726,.751,.983,1.005]){
      const p=post(h)
      b.ball(a,h,p.z,.024,.015,.024,red,wood,null,12)
    }
    // Turned grips, collars and flared ends.
    const grip=r=>V(side*r,1.009-.017*Math.sin(r*8),.312+.016*Math.cos(r*9))
    for(const [r,q,r0,r1] of [[0,.12,.023,.021],[.12,.192,.021,.019],[.192,.226,.025,.024],[.226,.302,.018,.023],[.302,.339,.023,.026]])
      rod(grip(r),grip(q),r0,red,r1)
    const tip=grip(.339)
    b.ball(tip.x,tip.y,tip.z,.022,.026,.026,red,wood,null,14)
    for(let i=0;i<19;i++){
      const q=-.532+i*.09
      const drift=noise(q*12,side*7)
      b.ball(a+side*.014,.001,q,.022+.015*drift,.006+.012*drift,.067,0xe8edff,snow,null,6)
    }
  }
  rod(V(-gauge,.664,.203),V(gauge,.664,.203),.016)
  box(0,.164,-.452,.396,.016,.048,steel,metal,null,.003)
  for(let i=-14;i<=14;i++)box(.012*i,.173,-.452,.004,.004,.042,zinc,metal)
  for(let i=0;i<8;i++){
    const q=-.281+.05*i
    box(0,.426,q,.447,.021,.043,i%3?red:0xd82320,wood,null,.004)
    for(const f of [-1,1])b.cyl(f*gauge,.437,q,.006,.003,zinc,metal,null,.005,10)
  }
  b.emit(surface({SLED:1},{side:T.FrontSide}))
  for(const q of [-.52,-.21,.1,.38,.68,.99]){
    const p=point(0,q)
    obstacle(p.x,p.z,.225)
  }
}
