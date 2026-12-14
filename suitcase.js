import * as T from 'three'
import { block } from './geo.js'

// Millimetres, front towards the bedroom. Share the bedroom batch and bake.
export function suitcase(batch){
  const a=Object.create(batch)
  a.uvShift=0
  a.base=batch.base.clone().multiply(new T.Matrix4().makeRotationY(Math.PI)
    .setPosition(1.19,-.0015,-10.40)).scale(new T.Vector3(.0012,.0012,.0012))
  block(1.19,-10.40,.486*1.2,.302*1.2,0,.86*1.2)
  const black=0x19191c, rubber=0x101013, hardware=121
  const box=(x,y,z,w,h,d,r,c=black)=>a.box(x,y,z,w,h,d,c,hardware,null,r)
  const rod=(p,q,r,c=black)=>a.rod(new T.Vector3(...p),new T.Vector3(...q),r,c,hardware,r,20)
  // Rounded horizontal sections with recessed flutes running around the shell.
  const rings=[[54,224],[54,57],[55,44],[60,30],[69,18],[82,8],[98,3],[116,1]]
  for(let j=0;j<7;j++){
    const h=172+j*62
    for(const [dy,inset] of [[-8,0],[-4,0],[-2,1],[0,2.8],[2,1],[4,0],[8,0]])rings.push([h+dy,inset])
  }
  rings.push([604,1],[620,3],[637,9],[650,20],[660,37],[664,53],[664,224])
  const pos=[],uv=[],idx=[],N=40
  rings.forEach(([y,inset],j)=>{
    const w=230-inset,d=143-inset*.62,r=Math.min(46,w*.85,d*.85)
    for(let i=0;i<N;i++){
      const k=Math.floor(i/10),t=(k+(i%10)/9)*Math.PI/2
      const x=(k<2?1:-1)*(w-r)+r*Math.sin(t)
      const z=(k===0||k===3?1:-1)*(d-r)+r*Math.cos(t)
      pos.push(x,y,z);uv.push(x/460+.5,y/664)
      const u=j*N+i,v=j*N+(i+1)%N
      if(j)idx.push(u-N,v-N,u,u,v-N,v)
    }
  })
  for(let i=1;i<N-1;i++){
    const top=(rings.length-1)*N
    idx.push(0,i+1,i,top,top+i,top+i+1)
  }
  const shell=new T.BufferGeometry()
  shell.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  shell.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  shell.setIndex(idx);shell.computeVertexNormals()
  a.put(shell,0,0,0,1,1,1,0x243629,120)
  // Badge bezel, zipper, telescoping rails and twin-wheel casters.
  box(138,597,143,59,25,5,2.4)
  a.put(new T.PlaneGeometry(54,21),138,597,145.8,1,1,1,0xffffff,122)
  for(const s of [-1,1]){
    box(230*s,358,0,4,511,11,2)
    box(80*s,747,-99,24,181,26,9)
    box(80*s,673,-99,28,24,30,7,rubber)
    box(80*s,825,-99,30,39,34,13)
    box(98*s,665,22,62,9,30,4)
    box(231,355+94*s,0,10,42,37,4)
    box(-231,355+170*s,0,10,38,47,4)
    for(const z of [-97,97]){
      const x=s*174
      box(x,76,z,89,53,78,16)
      a.cyl(x,52,z,32,23,rubber,hardware,null,32,18)
      box(x,42,z,31,32,17,7)
      for(const side of [-1,1]){
        const u=z+side*19
        rod([x,33,u-9],[x,33,u+9],33,rubber)
        rod([x,33,u+side*9],[x,33,u+side*10],27,0x262629)
        rod([x,33,u+side*10],[x,33,u+side*11],13)
      }
    }
  }
  box(0,838,-99,191,32,36,15)
  box(0,854,-99,41,4,18,2,0x38383a)
  for(const points of [[[230,253,0],[240,290,0],[241,420,0],[230,457,0]],
    [[-106,662,22],[-67,674,22],[67,674,22],[106,662,22]]]){
    const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    a.put(new T.TubeGeometry(path,18,6,10,false),0,0,-points[0][2]*1.4,1,1,2.4,black,hardware)
  }
}
