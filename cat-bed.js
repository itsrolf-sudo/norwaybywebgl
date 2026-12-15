import * as T from 'three'
import { Batch, block, sm, world } from './geo.js'

const {sin,cos,PI,abs,sqrt,exp}=Math
const x=-.075,z=-10.55
const grey=0x99969d, ivory=0xffebcc, pink=0xe59496, yarn=0x322832
const tau=2*PI
// Radius, height, compression at the scooped entrance, occlusion, fabric.
const section=[
  [.231,0,0,.3,grey],[.26,.004,0,.56,grey],[.283,.018,0,.8,grey],
  [.303,.05,0,.95,grey],[.308,.087,.008,1,grey],[.306,.147,.052,1,grey],
  [.297,.189,.087,1,grey],[.284,.211,.1,1,grey],[.269,.221,.106,.96,grey],
  [.265,.219,.106,.75,grey],[.264,.22,.106,.78,ivory],[.253,.225,.108,1,ivory],
  [.232,.219,.104,1,ivory],[.212,.195,.09,.96,ivory],[.2,.15,.059,.84,ivory],
  [.196,.098,.031,.68,ivory],[.194,.055,.01,.37,ivory],[.201,.022,0,.22,ivory]
]
function geometry(fine){
  const batch=new Batch()
  batch.uvShift=0
  batch.panels=[]
  const n=fine?96:48
  // Shared grid sampler for rolled upholstery and ear gussets. Close the
  // shading seam but keep separate texture coordinates across the join.
  function grid(cols,rows,sample){
    const g=new T.BufferGeometry(),p=[],uv=[],idx=[],colors=[],light=[]
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const [X,Y,Z,u,v,c,ao]=sample(tau*(i/cols-.5),j,j/rows)
      p.push(X,Y,Z);uv.push(u,v);colors.push(c);light.push(ao)
      const k=j*(cols+1)+i
      if(i<cols&&j<rows)idx.push(k,k+1,k+cols+1,k+1,k+cols+2,k+cols+1)
    }
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const normal=g.attributes.normal,a=new T.Vector3(),b=a.clone()
    for(let i=0;i<p.length/3;i+=cols+1){
      a.fromBufferAttribute(normal,i).add(b.fromBufferAttribute(normal,i+cols)).normalize()
      for(const k of [i,i+cols])normal.setXYZ(k,a.x,a.y,a.z)
    }
    const start=batch.a.length, color=new T.Color()
    batch.put(g,0,0,0,1,1,1,grey,46)
    colors.forEach((c,i)=>color.set(c).multiplyScalar(light[i]).toArray(batch.a,start+4*i))
  }
  const folds=t=>.002*sin(11*t)+.0018*cos(7*t)+.001*sin(23*t)
  grid(n,section.length-1,(t,j)=>{
    const [radius,h,cut,ao,c]=section[j],entry=1-sm(.37,.73,abs(t))
    const pleat=Math.pow(.5+.5*cos(15*t+.45*sin(7*t)+h*8),5)
    const r=radius+(folds(t)+pleat*(j>=10?.008:-.003))*sm(.21,.42,abs(t))
    return [r*sin(t),h-cut*entry+sm(0,.18,h)*(1-entry)*(folds(t)-.004*pleat),
      .94*r*cos(t),t*.272,j*.019,c,ao*(1-.095*pleat)]
  })
  // Raised cushion with a central tuft, radial gathers and a rolled edge.
  grid(n,fine?21:10,(t,j,v)=>{
    const r=.208*(1-v),u=r/.208
    const gather=Math.pow(.5+.5*sin(17*t+3*u+sin(6*t)),4)*sin(PI*u)
    const h=.065+.059*Math.pow(Math.max(0,1-u*u),.45)-.047*exp(-u*u*22)
      -.011*gather+folds(t)*sin(PI*u)
    return [r*sin(t),h,r*cos(t)*.94,r*sin(t),r*cos(t),ivory,
      .98-.51*sm(.79,1,u)-.33*exp(-u*u*17)-.16*gather]
  })
  for(const s of [-1,1]){
    grid(fine?32:16,12,(t,j,v)=>{
      const width=Math.sqrt(1-v)*(.085-.033*v)
      const inset=sm(.03,.23,v)*(1-sm(.67,.81,v))*(1-sm(.65,.96,abs(t)))
      return [s*(.144+.029*v)+width*sin(t),.186+.13*v,
        -.2+.49*s*width*sin(t)+.034*sqrt(1-v)*cos(t)-.011*inset,
        .054*t,.14*v,inset>.48?pink:grey,.76+.24*v-.13*inset]
    })
  }
  // Stitch paths ride the curved front wall, including the dipped rim.
  const stitch=(u,h)=>{
    const r=.303+.005*sm(.049,.079,h)-.004*sm(.08,.103,h)
    return new T.Vector3(u,h,.94*sqrt(r*r-u*u)+.0006)
  }
  function thread(path,width){
    const curve=new T.CatmullRomCurve3(path.map(([u,h])=>stitch(u,h)))
    batch.put(new T.TubeGeometry(curve,fine?12:6,width,fine?6:4,false),0,0,0,1,1,1,yarn,46)
  }
  for(const s of [-1,1]){
    for(let i=-1;i<=1;i++){
      thread([[s*.039,.065+.008*i],[s*.064,.066+.014*i],[s*.093,.064+.021*i]],.00175)
    }
    thread([[0,.07],[s*.002,.055],[s*.009,.049],[s*.02,.05],[s*.027,.058]],.0019)
  }
  const nose=new T.SphereGeometry(1,16,10)
  const pos=nose.attributes.position
  for(let i=0;i<pos.count;i++) pos.setX(i,pos.getX(i)*(1+.42*pos.getY(i)))
  nose.computeVertexNormals()
  batch.put(nose,0,.076,.289,.013,.009,.004,yarn,46)
  return plushLighting(batch.geo())
}
export function plushLighting(g){
  const count=g.attributes.position.count
  const baked=new T.BufferAttribute(new Uint8Array(count*3),3,true)
  for(let i=0;i<count;i++){
    const top=g.attributes.normal.getY(i),lift=sm(0,.12,g.attributes.position.getY(i))
    baked.setXYZ(i,.17+.065*lift+.035*top,0,.55+.29*lift+.105*top)
  }
  g.setAttribute('baked',baked)
  g.setAttribute('circuit',new T.BufferAttribute(new Uint8Array(count).fill(0xc3),1))
  g.computeBoundingSphere()
  return g
}
export function installCatBed(bedroom){
  const bed=new T.LOD()
  bed.name='Plush cat bed'
  bed.position.copy(world(x,-.0015,z))
  bed.rotation.y=PI-.39
  for(const distance of [0,3.8]){
    const mesh=new T.Mesh(geometry(!distance),bedroom.material)
    mesh.renderOrder=-1
    bed.addLevel(mesh,distance,.12)
  }
  bedroom.add(bed)
  block(x,z,.576,.54,0,.23,.195)
}
