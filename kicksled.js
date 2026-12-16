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

// Keep the closest runner sample. Evaluate the profile in metres so
// the bank and compressed centre keep their width around tight bends.
export function grooves(data,rect,width,height) {
  const scale=width/rect.z
  const coverage=new Float32Array(width*height).fill(.085)
  for (let i=-170;i<=800;i++) {
    const t=Math.max(0,i/800)
    const center=i<0?point(0,1.16+i*.01):path.getPointAt(t)
    const dir=i<0?V(s,0,c):path.getTangentAt(t)
    for (const side of [-1,1]) {
      const X=(center.x+side*gauge*dir.z-rect.x)*scale+width/2-.5
      const Z=(center.z-side*gauge*dir.x-rect.y)*scale+height/2-.5
      const fade=sm(1,.79,t)*sm(-170,-157,i)
      for(let j=Math.ceil(Z-8);j<=Z+8;j++)for(let k=Math.ceil(X-8);k<=X+8;k++){
        if(k<0||k>=width||j<0||j>=height)continue
        const d=Math.hypot(k-X,j-Z)/scale, pixel=j*width+k, idx=pixel*4
        if(d>=coverage[pixel])continue
        coverage[pixel]=d
        const lateral=((k-X)*dir.z-(j-Z)*dir.x)/scale
        const grit=noise(k*.135,j*.135)
        const radius=.032+.006*grit
        const furrow=sm(radius+.017,.005,d)
        const lip=sm(.023,0,Math.abs(d-radius-.012))
        const wall=sm(.004,.024,d)*sm(radius+.012,.024,d)
        const slope=Math.tanh(lateral*160)*fade*(lip*.19-wall*.48)
        const contact=sm(0,-28,i)
        data[idx]=fade*furrow*(75+15*grit)
        data[idx+1]=Math.round(128+118*slope*dir.z)
        data[idx+2]=Math.round(128-118*slope*dir.x)
        data[idx+3]=255-fade*(40+76*contact)*furrow
      }
    }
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
