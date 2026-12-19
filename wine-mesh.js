import * as T from 'three'
import {bowl,rim,radius} from './wine-bowl.js'

// A single dynamic batch. Clip planar frustum faces in glass space, sharing
// their cut edges with the free surface. No texture mask or open back wall.
const sides=48, rings=bowl.length
const wall=sides*rings
// A plane cuts at most two sides of each ring and two edges per meridian.
const cuts=2*(sides+rings)
const stride=wall+cuts*6+1
const indexBudget=6*wall+12*cuts
const vertices=[], normals=[]
for(let j=0;j<rings;j++){
  const [y,r]=bowl[j],a=bowl[Math.max(0,j-1)],b=bowl[Math.min(j+1,rings-1)]
  for(let k=0;k<sides;k++){
    const x=Math.sin(k*2*Math.PI/sides),z=Math.cos(k*2*Math.PI/sides)
    vertices.push(new T.Vector3(x*r,y,z*r))
    normals.push(new T.Vector3(x*(b[0]-a[0]),a[1]-b[1],z*(b[0]-a[0])).normalize())
  }
}
const tmp=new T.Vector3(),normal=new T.Vector3(),center=new T.Vector3()
const distances=new Float64Array(wall),corners=new Int32Array(4),polygon=new Int32Array(5)
const edges=Array.from({length:cuts*2},()=>new T.Vector3())

export function wineMesh(glasses,material){
  const geo=new T.BufferGeometry(),count=stride*glasses.length
  const dynamic=(array,size)=>new T.BufferAttribute(array,size).setUsage(T.DynamicDrawUsage)
  const position=dynamic(new Float32Array(count*3),3)
  const direction=dynamic(new Float32Array(count*3),3)
  // Signed depth, inward distance on cap (-1 on sides), glass index.
  const optics=dynamic(new Float32Array(count*3),3)
  const index=dynamic(new Uint16Array(indexBudget*glasses.length),1)
  geo.setAttribute('position',position).setAttribute('normal',direction).setAttribute('wine',optics)
  geo.setIndex(index)
  const mesh=new T.Mesh(geo,material)
  mesh.name='Dining wine levels'
  mesh.frustumCulled=mesh.visible=false
  for(const g of glasses){
    g.indices=new Uint16Array(indexBudget)
    g.count=0
    g.caster=new T.BufferGeometry().setAttribute('position',position).setIndex(index)
    g.caster.setDrawRange(0,0)
  }

  function shape(i,pose,up,h,far){
    const origin=i*stride, glass=glasses[i],out=glass.indices
    const step=far?2:1
    // Extend the wetted wall slightly above the bulk liquid. Fade the
    // capillary rise to zero when there is no headroom at the pouring lip.
    const rise=Math.max(0,Math.min(.42,(rim*up.y-radius*Math.hypot(up.x,up.z)-h)*.48,(h-94*up.y+9*Math.hypot(up.x,up.z))*.16))
    h+=rise
    let used=0,num=0,limit=origin
    // Uniform glass scale cancels when the shader normalizes the
    // direction. The remaining transform is affine, including in POV.
    const e=pose.elements
    function vertex(id,p,n,depth,band){
      position.setXYZ(id,
        e[12]+.001*(e[0]*p.x+e[4]*p.y+e[8]*p.z),
        e[13]+.001*(e[1]*p.x+e[5]*p.y+e[9]*p.z),
        e[14]+.001*(e[2]*p.x+e[6]*p.y+e[10]*p.z))
      direction.setXYZ(id,e[0]*n.x+e[4]*n.y+e[8]*n.z,
        e[1]*n.x+e[5]*n.y+e[9]*n.z,e[2]*n.x+e[6]*n.y+e[10]*n.z)
      optics.setXYZ(id,depth,band,i)
      limit=Math.max(limit,id+1)
      return id
    }
    function tri(a,b,c){
      out[used++]=a;out[used++]=b;out[used++]=c
    }
    center.set(0,0,0)
    let end=0
    for(let k=0;k<wall;k+=step){
      const depth=h-up.dot(vertices[k])
      distances[k]=depth
      if(depth>=0){
        vertex(origin+k,vertices[k],normals[k],depth,-1)
        end=k+1
      }
    }
    end=Math.min(wall-sides,Math.ceil(end/sides)*sides)
    for(let k=0;k<end;k+=step){
      const b=k% sides===sides-step?k+step-sides:k+step
      const c=b+sides,d=k+sides
      const mask=(distances[k]>=0)|((distances[b]>=0)<<1)|((distances[c]>=0)<<2)|((distances[d]>=0)<<3)
      if(!mask)continue
      if(mask===15){
        tri(origin+k,origin+b,origin+c);tri(origin+k,origin+c,origin+d)
        continue
      }
      corners[0]=k;corners[1]=b;corners[2]=c;corners[3]=d
      let length=0
      for(let j=0;j<4;j++){
        const u=corners[j],v=corners[(j+1)%4],a=distances[u],b=distances[v]
        if(a>=0)polygon[length++]=origin+u
        if((a>=0)===(b>=0))continue
        // Always interpolate from the wet end so neighbouring faces agree.
        const wet=a>=0?u:v,dry=a>=0?v:u
        const t=distances[wet]/(distances[wet]-distances[dry])
        const id=2*num+(a>=0?0:1)
        const p=edges[id].lerpVectors(vertices[wet],vertices[dry],t)
        center.add(p)
        polygon[length++]=vertex(origin+wall+id,p,normal.lerpVectors(normals[wet],normals[dry],t),0,-1)
      }
      for(let j=2;j<length;j++)tri(polygon[0],polygon[j-1],polygon[j])
      num++
    }
    if(num){
      center.multiplyScalar(.5/num)
      // A convex combination with this interior point cannot cross the
      // glass, even for a very shallow puddle on a nearly horizontal wall.
      const mid=vertex(origin+wall+6*num,tmp.copy(center).addScaledVector(up,-rise),up,rise,1)
      const radial=Math.hypot(center.x,center.z)
      let clearance=Infinity
      for(let k=1;k<rings;k++){
        const [y,r]=bowl[k-1],[top,b]=bowl[k]
        const slope=(b-r)/(top-y)
        clearance=Math.min(clearance,(r+slope*(center.y-y)-radial)/Math.sqrt(1+slope*slope))
      }
      for(let j=0;j<2*num;j++){
        const p=edges[j],id=origin+wall+2*num+j*2
        vertex(id,p,up,0,0)
        // Draw the centre slightly down from the wetted rim. Convex
        // interpolation keeps the curved meniscus inside the bowl.
        const inset=Math.min(.42,1.55/Math.max(1,center.distanceTo(p)))
        tmp.lerpVectors(p,center,inset)
        const sag=Math.min(rise,Math.max(0,clearance*inset*.95))
        tmp.addScaledVector(up,-sag)
        vertex(id+1,tmp,up,sag,inset)
        if(j%2){
          tri(id,id-2,id-1);tri(id,id-1,id+1);tri(id+1,id-1,mid)
        }
      }
    }
    glass.count=used
    for(const attr of [position,direction,optics]){
      if(!attr.updateRanges.length || !attr.updateRanges.some(range=>range.start===origin*3))
        attr.addUpdateRange(origin*3,(limit-origin)*3)
      else for(const range of attr.updateRanges)if(range.start===origin*3)range.count=Math.max(range.count,(limit-origin)*3)
      attr.needsUpdate=true
    }
  }
  // Compact just the indices. Stationary glasses keep their vertex data
  // and held shadows use the exact same draw range as the visible liquid.
  function commit(){
    let n=0
    for(const g of glasses){
      g.caster.setDrawRange(n,g.count)
      if(g.count)index.array.set(g.indices.subarray(0,g.count),n)
      n+=g.count
    }
    mesh.visible=n>0
    geo.setDrawRange(0,n)
    index.clearUpdateRanges()
    if(n)index.addUpdateRange(0,n)
    index.needsUpdate=true
  }
  return {mesh,shape,commit}
}
