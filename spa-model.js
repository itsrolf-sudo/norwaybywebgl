import * as T from 'three'
import { V, scene } from './main.js'
import { Batch, cabinFrame, world, surface, tint, wood, cloth, metal, snow } from './geo.js'

export const X=8.24, Z=-18.85
export const knob=world(X-.61,1.006,Z+.803)
export const waterline=world(X,.843,Z)
const {PI,sin,cos}=Math
const cedar=0xa85d32, iron=0x383333, bronze=0xba885d, powder=0xfffaff
const radial=(a,r,h)=>V(r*sin(a),h,r*cos(a))
const base=cabinFrame.clone().multiply(new T.Matrix4().makeTranslation(X,0,Z))

function batch(matrix){
  const b=new Batch(matrix)
  b.uvShift=0
  b.panels=[]
  return b
}
function hoop(b,x,y,z,r,t,color,m,n=64){
  b.put(new T.TorusGeometry(r,t,6,n),x,y,z,1,1,1,color,m,[PI/2,0,0])
}
function tube(b,points,r,c,m,segments,closed=false){
  b.put(new T.TubeGeometry(new T.CatmullRomCurve3(points,closed),segments,r,5,closed),0,0,0,1,1,1,c,m)
}

function entrance(material){
  const frame=batch(cabinFrame), slider=batch(cabinFrame)
  const plank=0x70422b
  frame.box(9.185,1.36,-15.13,.41,2.72,.164,plank,wood)
  frame.box(8.45,2.475,-15.13,1.06,.49,.164,plank,wood)
  for(const x of [7.941,8.959]){
    frame.box(x,1.113,-15.13,.078,2.226,.215,plank,wood,null,.006)
    frame.box(x,1.113,-15.014,.113,2.226,.034,cedar,wood,null,.004)
  }
  frame.box(8.45,2.226,-15.02,1.134,.101,.062,cedar,wood,null,.007)
  frame.box(8.45,.008,-15.248,1.065,.025,.45,iron,metal,null,.008)
  frame.box(7.88,2.358,-15.33,2.51,.154,.212,plank,wood,null,.009)
  frame.box(7.88,2.45,-15.33,2.56,.061,.232,powder,snow,null,.024)
  frame.box(7.88,2.277,-15.324,2.4,.044,.045,iron,metal)
  slider.box(8.45,1.135,-15.313,1.135,2.237,.075,plank,wood)
  for(const sign of [-1,1]){
    const z=-15.313+sign*.045
    for(let i=-5;i<=5;i++){
      slider.uvShift=i*.45
      slider.box(8.45+i*.099,1.134,z,.097,2.19,.019,tint(cedar,.64+.16*sin(i*71)),wood,null,.003)
    }
    for(const h of [.11,2.15])slider.box(8.45,h,z+sign*.015,1.1,.092,.015,plank,wood,null,.003)
    for(const h of [.93,1.26])slider.box(8.845,h,z+sign*.037,.032,.027,.072,iron,metal)
    slider.box(8.845,1.095,z+sign*.079,.029,.388,.032,bronze,metal,null,.009)
    // Inlaid eight-point compass rose above the handle.
    for(let j=0;j<8;j++){
      const a=j*PI/4
      slider.box(8.45+.053*sin(a),1.56+.053*cos(a),z+.012*sign,.014,.09,.007,bronze,metal,[0,0,-a])
    }
  }
  const trim=frame.emit(material),door=slider.emit(material)
  for(const m of [trim,door]){
    m.layers.enable(1)
    const n=m.geometry.attributes.position.count
    const values=new T.BufferAttribute(new Float32Array(3*n),3)
    for(let i=0;i<n;i++)values.setXYZ(i,.33,0,.94)
    m.geometry.setAttribute('baked',values)
    m.geometry.setAttribute('circuit',new T.BufferAttribute(new Uint8Array(n),1))
  }
  door.userData.liveShadow=true
  return door
}

function linens(material,detail,basket){
  const towels=[]
  function towel(b,x,y,z,angle,hang){
    const mesh=b.emit(material,scene)
    mesh.userData.liveShadow=true
    mesh.layers.enable(1)
    const home=world(X+x,y,Z+z)
    const rotation=new T.Quaternion().setFromAxisAngle(V(0,1,0),angle-.39)
    mesh.position.copy(home)
    mesh.quaternion.copy(rotation)
    towels.push({mesh,home,rotation,hang})
  }
  // A continuous pleated throw, down both sides of the lip with fringed hem.
  const fabric=batch(),g=new T.PlaneGeometry(1,1,46,26)
  function fold(u,v){
    const f=.015*sin(u*81+v*1.3)+.007*cos(127*u-v*2.7)
    const a=Math.min(PI,Math.max(0,(v-.14)*PI/.31))
    const fall=Math.max(0,v-.45)
    return V(u,.078*sin(a)+Math.min(0,v-.14)-fall+.63*f+.028*sin(u*13)*fall,
      -.107*cos(a)+f-.47*u*u+.026*fall)
  }
  const pos=g.attributes.position
  for(let i=0;i<pos.count;i++){
    const u=.408*pos.getX(i),v=(.5-pos.getY(i))*.99
    const p=fold(u,v)
    pos.setXYZ(i,p.x,p.y,p.z)
  }
  g.computeVertexNormals()
  fabric.put(g,0,0,0,1,1,1,0x83776e,cloth)
  g.index.array.reverse()
  g.computeVertexNormals()
  fabric.put(g,0,0,0,1,1,1,0x83776e,cloth)
  for(let i=0;i<29;i++){
    const u=i*.014-.196,p=fold(u,.99)
    fabric.rod(p,p.clone().add(V(.006*sin(i),-.088-.015*cos(i*3),.009)),.0038,0xdac6a8,cloth,.0025,5)
  }
  for(const v of [.929,.942,.98])tube(fabric,Array.from({length:31},(_,i)=>fold(.0135*i-.2025,v)),.003,0xcbb59d,cloth,42)
  towel(fabric,.62,.985,.804,.657,true)
  const x=1.154,z=.85
  basket.put(new T.CylinderGeometry(.245,.19,.4,36,1,true),x,.193,z,1,1,1,0x664128,wood)
  for(let i=0;i<32;i++){
    const a=PI*i/16
    detail.rod(V(x+.19*sin(a),0,z+.19*cos(a)),V(x+.246*sin(a),.401,z+.246*cos(a)),.008,0x986439,wood)
  }
  for(let j=0;j<22;j++){
    const y=.015+j*.0178
    const points=Array.from({length:64},(_,i)=>{
      const a=PI*i/32,r=.196+.134*y+.009*cos(16*a+j*PI)
      return V(x+r*sin(a),y,z+r*cos(a))
    })
    tube(detail,points,.009,tint(0xb57c4b,.86+.19*sin(j*48)),wood,64,true)
  }
  hoop(basket,x,.398,z,.247,.014,0xca9867,wood)
  for(let j=0;j<3;j++){
    const roll=batch(),h=.325+.032*cos(j*4),a=j*2.094+.46
    roll.cyl(0,0,0,.103,h,[0xf5e8d8,0xd7c4b1,0xe9daca][j],cloth,null,.104,30)
    const spiral=Array.from({length:78},(_,i)=>radial(i*.42,.004+i*.00125,h*.5+.002))
    tube(roll,spiral,.008,0xc2ad98,cloth,95)
    for(const y of [.043,.052])hoop(roll,0,y,0,.103,.0027,0xbca589,cloth,32)
    towel(roll,x+.124*sin(a),.361,z+.124*cos(a),a,false)
  }
  return towels
}

export function buildSpa(lodgeMaterial){
  const door=entrance(lodgeMaterial)
  const material=surface({SPA:1},{side:T.FrontSide})
  const shell=batch(base),detail=batch(base)
  // The coarse shell stays in the cached solar pass. Trim is a single
  // near-field batch and never changes the world's seeded random stream.
  for(let i=0;i<48;i++){
    const a=i*PI/24
    shell.uvShift=i*.387
    shell.box(sin(a),.454,cos(a),.1316,1.01,.076,tint(cedar,.89+.155*sin(i*35)),wood,[0,a,0],.0036)
    for(const y of [.124,.782]){
      if(i%2===0)detail.ball(1.054*sin(a),y,1.054*cos(a),.009,.009,.008,bronze,metal,null,6)
    }
    const drift=.038+.018*cos(i*1.61)
    detail.ball(1.05*sin(a),-.002,1.05*cos(a),.136,drift,.093,powder,snow,[0,a,0],7)
    if(i<4||i>8)detail.ball(1.029*sin(a),.99,1.029*cos(a),.084,.011+.009*cos(a*7),.044,powder,snow,[0,a,0],7)
  }
  // Open bands and annular rolled rim, never a capped cylinder over the bath.
  for(const y of [.124,.782]){
    shell.put(new T.CylinderGeometry(1.048,1.048,.053,80,1,true),0,y,0,1,1,1,iron,metal)
    for(const h of [-.025,.025])hoop(shell,0,y+h,0,1.048,.003,iron,metal,80)
    shell.box(-.292,y,1.013,.131,.057,.011,iron,metal,[0,-.28,0],.004)
  }
  const profile=[[.932,.922],[.932,.966],[.941,.983],[1.052,.983],[1.066,.97],[1.066,.924],[1.054,.912],[.932,.922]]
  const rim=new T.LatheGeometry(profile.reverse().map(p=>new T.Vector2(...p)),96)
  shell.put(rim,0,0,0,1,1,1,0x99532e,wood)
  for(const [z,h] of [[1.49,.243],[1.164,.492]]){
    shell.box(0,h/2-.041,z,1.008,h+.036,.339,0x814628,wood)
    for(let i=-4;i<=4;i++)shell.box(i*.109,h*.5,z+.17,.105,h-.054,.024,tint(cedar,.94+.14*sin(i)),wood)
    shell.box(0,h-.015,z,1.062,.054,.365,cedar,wood,null,.009)
    detail.box(0,h+.016,z,1.045,.018,.35,powder,snow,null,.008)
    for(let i=-7;i<=7;i++)
      detail.ball(i*.07,h+.029,z-.131,.061,.014+.009*sin(i*27),.049,powder,snow,null,6)
  }
  // Rounded sealed push switch with bronze bezel and an inset power symbol.
  shell.cyl(-.61,.993,.803,.068,.035,iron,metal,null,.068,32)
  hoop(shell,-.61,1.011,.803,.051,.005,bronze,metal,32)
  const key=batch(base)
  key.cyl(-.61,1.014,.803,.045,.021,0x1b2527,metal,null,.045,32)
  tube(key,Array.from({length:24},(_,i)=>radial(.63+i*.218,.022,1.026).add(V(-.61,0,.803))),.0027,0xe9dfbc,metal,24)
  key.box(-.61,1.027,.822,.005,.003,.025,0xf6edce,metal)
  const button=key.emit(material)
  button.userData.liveShadow=true
  const towels=linens(material,detail,shell)
  const body=shell.emit(material),fine=detail.emit(material)
  fine.userData.liveShadow=true
  return {door,body,fine,button,towels}
}
