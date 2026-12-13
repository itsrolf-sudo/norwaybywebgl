import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { block, cloth, metal } from './geo.js'
import { workshop } from './decor.js'

export function guestBed(a) {
  const { group, ring } = workshop(a)
  const x=1.942, z=-6.848, black=0x2c2b2d, steel=0xb4b3af, strap=0x19181b
  const shift=a.uvShift
  a.uvShift=2.4
  const box=(x,y,z,w,h,d,c=black,m=metal)=>a.box(x,y,z,w,h,d,c,m)
  const pin=(x,y,z,r,h,c=steel,k=10)=>a.cyl(x,y,z,r,h,c,metal,[Math.PI/2,0,0],r,k)
  const tube=(points,r,c,m=metal)=>{
    const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    // Sample by control interval to keep the tight corner radii on long rails.
    curve.getUtoTmapping = u => u
    a.put(new T.TubeGeometry(curve,points.length*2,r,8),0,0,0,1,1,1,c,m)
  }
  // Match the depression in both faces and the edge binding under the strap.
  const press=(u,y)=>Math.exp(-180*u*u)*Math.max(0,y-.77)
  group(x,-.0015,z,Math.PI,()=>{
    box(0,.122,0,.796,.024,.074)
    for(const s of [-1,1]){
      box(.399*s,.122,0,.028,.032,.31)
      const cushion=new RoundedBoxGeometry(.784,.986,.104,4,.051)
      const p=cushion.attributes.position
      for(let i=0;i<p.count;i++){
        const u=p.getX(i), y=p.getY(i)+.678, v=p.getZ(i)
        const fold=Math.sin(y*43+s)*Math.sin(u*21+y*11)*.0021
        p.setXYZ(i,u+fold,y-.045*press(u,y),v*(1-.49*press(u,y))+fold)
      }
      // Retain smooth rounded-box normals across the unindexed fabric panels.
      a.put(cushion,0,0,s*.054,1,1,1,0xb7bac4,cloth)
      for(const t of [-1,1]){
        const edge=[]
        for(const [cx,cy,start] of [[.339,1.118,0],[-.339,1.118,1],[-.339,.238,2],[.339,.238,3]]){
          for(let i=0;i<=5;i++){
            const angle=(start+i/5)*Math.PI/2
            const u=cx+.048*Math.cos(angle), y=cy+.048*Math.sin(angle)
            edge.push([u,y-.045*press(u,y),s*.054+t*.024])
          }
          if(start===0)for(let j=5;j>=-5;j--)edge.push([.056*j,1.166-.045*press(.056*j,1.166),s*.054+t*.024])
        }
        tube([...edge,edge[0]],.0032,0xcfccd0,cloth)
      }
      const d=s*.123
      tube([[-.39,.213,d],[-.39,.82,d],[-.39,1.038,d],[-.384,1.072,d],[-.367,1.096,d],[-.344,1.108,d],[-.31,1.112,d],[0,1.112,d],[.31,1.112,d],[.344,1.108,d],[.367,1.096,d],[.384,1.072,d],[.39,1.038,d],[.39,.82,d],[.39,.213,d]],.016,black)
      for(const y of [.256,.813])box(0,y,s*.147,.777,.03,.021)
      for(const t of [-1,1]){
        const u=t*.399
        box(u,.487,s*.15,.034,.791,.025)
        box(u,.82,s*.14,.041,.069,.057)
        box(t*.366,.535,s*.15,.023,.553,.021)
        for(const y of [.171,.814]){
          pin(u,y,s*.17,.012,.006,steel,6)
          pin(u,y,s*.174,.005,.004,black,6)
        }
        pin(t*.366,.787,s*.163,.007,.005)
        group(u,0,s*.143,t*.33,()=>{
          a.cyl(0,.092,0,.024,.013,steel,metal)
          ring(.011,.038,0,.028,.01,0x191919,cloth,[0,0,0],18)
          pin(.011,.038,0,.022,.018,black,16)
          for(const side of [-1,1])a.box(.005,.063,.013*side,.023,.052,.004,steel,metal,[0,0,.23])
          pin(.011,.038,0,.007,.034)
        })
      }
      box(0,.99,s*.144,.056,.33,.007,strap,cloth)
      box(0,1.159,s*.096,.056,.007,.067,strap,cloth)
      a.box(0,1.14,s*.136,.056,.053,.007,strap,cloth,[-s*.49,0,0])
      box(s*.025,.984,.153,.007,.084,.012)
      for(const y of [.95,1.018])pin(s*.016,y,.162,.003,.004)
    }
    box(0,1.159,0,.056,.007,.129,strap,cloth)
    for(const y of [.947,.98,1.021])box(0,y,.156,.052,.009,.014)
    box(0,.994,.154,.04,.017,.012,0x414043)
  })
  a.uvShift=shift
  block(x,z,.842,.36,0,1.18)
}
