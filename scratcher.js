import * as T from 'three'
import { Batch, block } from './geo.js'
import { plushLighting } from './cat-bed.js'

const plush=0xaaa7af, trim=0x918d99, felt=46
const half=Math.PI/2
function scratcher(fine){
  const b=new Batch(), n=fine?48:20
  b.panels=[]
  b.uvShift=0
  b.box(0,.024,0,.47,.048,.47,plush,felt,null,.021,
    p=>p.y<.018?.63:p.x<-.03?.68:.97)
  // Paw appliqué on the front right corner.
  for(const [x,z,r] of [[-.128,.158,.026],[-.167,.137,.012],[-.145,.113,.013],[-.116,.11,.013],[-.093,.13,.012]])
    b.ball(-x,.048,z,r,.002,r*.76,0x504a53,felt,null,fine?12:8)
  // Curved board with recessed backing and rolled plush bindings.
  const turn=[0,0,half]
  function arch(radius,width,c,m,ao){
    const g=new T.CylinderGeometry(radius,radius,width,n/2,1,true,0,Math.PI)
    b.put(g,-.115,.044,0,1,1,1,c,m,turn,ao)
  }
  arch(.222,.168,0xe3b578,131,1)
  arch(.199,.172,0x846043,131,.43)
  for(const x of [.025,.205]){
    const rim=new T.TorusGeometry(.21,.017,fine?10:6,n/2,Math.PI)
    b.put(rim,-x,.044,0,1,1,1,trim,felt,[0,half,0])
  }
  b.cyl(.091,.302,-.025,.052,.52,0xffe6ae,130,null,.052,n)
  // One turned section, including the lower piping and recessed cushion.
  const profile=[[0,.551],[.172,.551],[.199,.555],[.212,.564],[.213,.576],
    [.208,.582],[.216,.595],[.218,.629],[.213,.65],[.203,.661],
    [.187,.664],[.174,.657],[.165,.643],[.162,.609],[.157,.591],
    [.146,.6],[.124,.606],[.062,.61],[.002,.604],[0,.604]]
  const perch=new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),n)
  const pos=perch.attributes.position
  for(let i=0;i<pos.count;i++){
    const t=2*Math.PI*Math.floor(i/profile.length)/n
    const wrinkle=.0021*Math.sin(11*t)+.0016*Math.cos(7*t)
    if(pos.getY(i)>.59 && pos.getZ(i)**2+pos.getX(i)**2>.02)
      pos.setY(i,pos.getY(i)+wrinkle)
  }
  b.put(perch,.022,0,0,1,1,1,plush,felt,null,(_,normal,i)=>{
    const row=i%profile.length
    return row===14?.49:row===5?.66:row===13?.67:.88+.12*normal.y
  })
  b.cyl(-.156,.478,.076,.0024,.158,0x302733,132,null,.0024,6)
  b.ball(-.156,.386,.076,.041,.038,.041,trim,132,null,fine?18:10)
  b.ball(-.14,.419,.091,.011,.011,.011,0xeab54e,133,null,10)
  return plushLighting(b.geo())
}
export function installScratcher(bedroom){
  const bed=bedroom.getObjectByName('Plush cat bed')
  const post=new T.LOD()
  post.name='Sisal scratcher'
  post.position.copy(bed.position)
  post.quaternion.copy(bed.quaternion)
  post.translateX(.641)
  for(const d of [0,3.6]){
    const mesh=new T.Mesh(scratcher(!d),bedroom.material)
    mesh.renderOrder=-1
    post.addLevel(mesh,d,.12)
  }
  bedroom.add(post)
  block(-.716,-10.55,.47,.47,0,.665,.195)
}
