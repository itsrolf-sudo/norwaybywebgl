import * as T from 'three'
import { Batch } from './geo.js'

// Same topology as the original gold ring, fitted around folded linen.
// The low, nearly flat underside sits on the mat instead of piercing it.
export function linenRing(){
  const ring=new T.TorusGeometry(.041,.004,5,22)
  const {position:p,normal:n}=ring.attributes
  for(let i=0;i<p.count;i++){
    const t=2*Math.PI*(i%23)/22, c=Math.cos(t), s=i%23===22?0:Math.sin(t)
    const u=2*Math.PI*Math.floor(i/23)/5
    const x=.044*c, y=s>0?.019*s:Math.max(-.00898,-.019*Math.abs(s))
    const normal=new T.Vector3((s>0?.019:.009)*c,.044*s,0).normalize()
    const w=s>0?.003:.00051
    p.setXYZ(i,x+normal.x*w*Math.cos(u),y+normal.y*w*Math.cos(u),.004*Math.sin(u))
    n.setXYZ(i,normal.x*Math.cos(u),normal.y*Math.cos(u),Math.sin(u))
  }
  return ring
}

// Work in millimetres above the linen. Independent seeded variation keeps
// the cabin's shared random sequence and the light atlas unchanged.
export function sprig(batch,x,y,probe){
  const slot=batch.sprigs
  let seed=73691+slot.groups.length*5077
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const v=(...args)=>new T.Vector3(...args)
  const base=batch.base.clone().multiply(new T.Matrix4().makeRotationY(.111)
    .setPosition(x,y+.0085,0)).scale(v(.001,.001,.001))
  const a=new Batch(base)
  a.uvShift=0
  const pine=[0x214323,0x345425,0x2d512d,0x41652e,0x24482b]
  const direction=random()<.5?-1:1
  const lean=(random()-.5)*.075
  // Paired tapered needles share a triangular root along the twig.
  const color=new T.Color(), normal=v(), pt=v()
  function pair(root,forward,across,t){
    const first=a.p.length/3
    const width=1.65+.43*random()
    const crest=v(0,1,0)
    color.set(pine[Math.floor(random()*pine.length)])
    function vertex(point,n,shade){
      pt.copy(point).applyMatrix4(base)
      normal.copy(n).transformDirection(base)
      a.p.push(...pt);a.n.push(...normal)
      a.a.push(color.r*shade,color.g*shade,color.b*shade,6)
      a.u.push(0,0)
    }
    vertex(root.clone().addScaledVector(forward,-width),crest,.54)
    vertex(root.clone().addScaledVector(forward,width),crest,.67)
    vertex(root.clone().addScaledVector(crest,.56),crest,.76)
    for(const sign of [1,-1]){
      const fan=(12+random()*5)*(1-.62*t*t)
      const tip=root.clone().addScaledVector(forward,9+random()*5).addScaledVector(across,sign*fan)
      tip.y+=random()*(Math.abs(root.z)<7?1.6:6)-.36
      vertex(tip,crest.clone().addScaledVector(across,sign*.69),.92+.32*t)
    }
    for(const k of [0,1,3,1,2,3,2,0,3,0,4,1,1,4,2,2,4,0])a.i.push(first+k)
  }
  const joint=v(0,1.6,-4)
  function branch(end,count){
    end.x+=lean*end.z
    const axis=end.clone().sub(joint), forward=axis.clone().normalize()
    const across=v(-forward.z,0,forward.x)
    a.rod(joint,end,1.38,0x835833,0,.65,5)
    for(let j=0;j<count;j++){
      const t=(j+.24+random()*.5)/count
      const root=joint.clone().addScaledVector(axis,t)
      pair(root,forward,across,t)
    }
  }
  branch(v(1,3,55+random()*5),35)
  branch(v(direction*5,4,-59-random()*6),35)
  branch(v(-direction*(17+random()*4),3,-47),29)
  branch(v(direction*19,3,-37-random()*4),23)
  const shift=random()*3-1.5
  for(const [j,[dx,z,r]] of [[-6,-15,5.25],[5,-16,4.88],[-1,-25,5.08]].entries()){
    const center=v(direction*dx+shift,8.4+random()*1.8,z)
    a.rod(joint,center,.69,0x663620,0,.42,4)
    a.ball(...center,r,r*.98,r,[0xa50e1b,0x810d15,0xbc1721][j],17.125,null,10,
      (_,n)=>n.y>.997?.29:.76+.24*n.y)
  }
  // Reuse vacant baked vertices. Keep the new triangles in the napkin's
  // original pickup range so no separate meshes or frame callbacks are needed.
  const first=slot.next,end=first+a.p.length/3
  if(end>slot.limit)throw Error('Dining decoration exceeds reserved vertices')
  for(const [key,stride] of [['p',3],['n',3],['a',4],['u',2]]){
    const offset=first*stride
    for(let i=0;i<a[key].length;i++)batch[key][offset+i]=a[key][i]
  }
  batch.ranges?.push(batch.i.length,first,end)
  for(const i of a.i)batch.i.push(first+i)
  slot.groups.push({first,end,probe})
  slot.next=end
}

export function lightSprigs(batch,light,circuits,normals){
  for(const {first,end,probe} of batch.sprigs.groups){
    for(let i=first;i<end;i++){
      const sky=.79+.21*normals.getY(i)
      light[i*3]=light[probe*3]*sky
      light[i*3+1]=light[probe*3+1]
      light[i*3+2]=.92*sky
      circuits[i]=circuits[probe]
    }
  }
}
