import { V } from './main.js'
import { block, metal, stone, tint } from './geo.js'

// Separate random sequence so refinements never change the rest of the cabin.
export function hearth(batch) {
  const a = Object.create(batch)
  let seed = 617
  const rand = () => ((seed = Math.imul(seed, 16807) >>> 0) / 4294967296)
  a.uvShift = 0
  const B = a.box.bind(a), R = a.rod.bind(a), L = a.ball.bind(a)
  const iron = 0x383333, brick = 67, bark = 68, coal = 69, timber = 70, wax = 71
  block(.05, -6.067, 2.48, 1.046)
  B(.05,.161,-6.121,2.443,.322,1.126,0x494342,stone,null,.018)
  B(.05,.353,-6.102,2.54,.076,1.173,0x776c61,18,null,.013)
  B(.05,.957,-6.41,1.86,1.165,.116,0x181314,stone)
  B(.05,.405,-6.078,1.86,.037,.596,iron,metal)
  for(let j=0;j<10;j++){
    const y=.48+j*.111
    // Running bond with half bricks returning around both reveals.
    for(let n=-(j%2);n<6;n++){
      const left=Math.max(0,n+.5*(j%2)),right=Math.min(6,n+1+.5*(j%2))
      B(-.772+(right+left)*.137,y,-6.33+rand()*.004,(right-left)*.274-.004,.107,.055,tint(0x503830,.64+rand()*.6),brick,null,.004)
    }
    for(const s of [-1,1]){
      for(let k=0;k<2;k++)
        B(.05+s*.839,y,-6.18+k*.25,.054,.107,.245,tint(0x53362b,.68+rand()*.54),brick,null,.004)
      B(.05+s*1.034,y,-6.178,.307,.105,.724,0x413933,stone)
    }
  }
  for(const s of [-1,1]){
    const x=.05+s*.893
    for(let i=0;i<6;i++)
      B(.05+s*1.058,.505+i*.224,-6.182,.269,.219,.795+rand()*.045,tint(0x70655a,.64+rand()*.55),stone,[0,0,.045*(rand()-.5)],.024)
    B(x,.984,-6.079,.151,1.193,.558,iron,metal,null,.006)
    B(x,.986,-5.77,.105,1.194,.093,0x423d39,metal,null,.005)
    B(x-s*.065,.973,-5.78,.016,1.112,.045,0x211c1b,metal,null,.003)
  }
  B(.05,1.621,-6.091,1.944,.21,.696,iron,metal,null,.006)
  B(.05,1.632,-5.735,1.932,.034,.078,0x675a4f,metal,null,.004)
  B(.05,1.724,-6.119,2.325,.026,.749,0x211d19,metal)
  B(.05,1.801,-6.113,2.465,.158,.877,0x96562b,timber,null,.009)
  B(.05,.433,-5.772,1.69,.084,.091,iron,metal,null,.004)
  for(let i=0;i<13;i++)
    B(-.526+i*.096,.499,-6.05,.022,.025,.39,iron,metal,null,.004)
  for(const x of [-.55,.05,.65]){
    B(x,.541,-5.857,.025,.234,.024,iron,metal,null,.003)
    B(x,.461,-6.208,.026,.082,.031,iron,metal)
  }
  for(const y of [.508,.574,.632])
    B(.05,y,-5.859,1.226,.021,.023,iron,metal,null,.003)
  B(.05,.434,-6.065,1.42,.025,.452,0x331c16,coal)
  for(let j=0;j<138;j++){
    const r=.017+.037*rand()
    L(.05+(rand()-.5)*1.425,.446+rand()*.043,-6.067+(rand()-.5)*.437,r,.68*r,.82*r,0x463836,coal,[rand(),rand(),rand()],5)
  }
  for(const [x,y,z,u,v,d,r] of [
    [-.53,.59,-6.17,.6,.597,-6.15,.086],
    [-.47,.59,-5.984,.56,.586,-5.975,.08],
    [-.52,.606,-6.085,.054,.847,-6.105,.084],
    [.49,.619,-6.065,-.239,.898,-6.086,.076],
    [-.31,.605,-5.963,.261,.815,-6.008,.072],
  ]) {
    const start=V(x,y,z), end=V(u,v,d)
    R(start,end,r,0x3e302b,bark,r*.89,13)
    // Splintered ridges follow the log axis.
    for(let i=0;i<10;i++){
      const t=i*.6283, offset=V(0,Math.sin(t),Math.cos(t))
      R(start.clone().lerp(end,rand()*.2).addScaledVector(offset,r*.9),
        start.clone().lerp(end,.76+rand()*.24).addScaledVector(offset,r*.8),
        .014,0x382923,bark,.008,5)
    }
  }
  for(const [x,z,h] of [[-.966,-6.018,.142],[-.839,-6.078,.278],[-.685,-6.01,.201],[.802,-6.076,.238],[.994,-5.989,.123]]){
    const top=1.88+h
    a.cyl(x,1.88+h/2,z,.058,h,0xffe3b6,wax,null,.057,28)
    a.cyl(x,top+.007,z,.002,.018,0x21191a,metal)
    for(let j=0;j<10;j++){
      const t=rand()*6.28,len=.004+.039*rand()
      L(x+.055*Math.sin(t),top-len*.7,z+.055*Math.cos(t),.006,len,.006,0xffe3b6,wax)
    }
    L(x,top+.038,z,.008,.025,.008,0xffcf70,72,[.02,0,.13],10)
  }
}
