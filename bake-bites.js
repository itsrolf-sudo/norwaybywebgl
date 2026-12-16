import * as T from 'three'
// Keep UV and shading seams on the skin, but pair coincident positions
// for topology. Walk each rim separately so curls, ears and icing don't
// acquire a single sheet bridging the air between them.
function seal(p,edges,faces){
  const links=new Map(),directed=new Set()
  function link(a,b){
    if(!links.has(a))links.set(a,[])
    links.get(a).push(b)
  }
  for(const [a,b] of edges){link(a,b);link(b,a);directed.add(a*4294967296+b)}
  for(const [start,list] of links)while(list.length){
    const loop=[start]
    let a=start
    do{
      const b=links.get(a).pop()
      const other=links.get(b)
      other.splice(other.indexOf(a),1)
      a=b
      if(a!==start)loop.push(a)
    }while(a!==start)
    if(loop.length<3)continue
    if(!directed.has(loop[0]*4294967296+loop[1]))loop.reverse()
    // Project to the plane with greatest area, including vertical cuts.
    const area=[0,0,0]
    for(let j=0;j<loop.length;j++){
      const i=3*loop[j],k=3*loop[(j+1)%loop.length]
      for(let d=0;d<3;d++){
        const e=(d+1)%3
        area[d]+=p[i+d]*p[k+e]-p[k+d]*p[i+e]
      }
    }
    const axis=area.map(Math.abs).indexOf(Math.max(...area.map(Math.abs)))
    const contour=loop.map(i=>new T.Vector2(p[3*i+axis],p[3*i+(axis+1)%3]))
    const tris=T.ShapeUtils.triangulateShape(contour,[])
    if(tris.length===loop.length-2){
      for(const [i,j,k] of tris){
        if(area[axis]>0)faces.push(loop[i],loop[j],loop[k])
        else faces.push(loop[k],loop[j],loop[i])
      }
    }else{
      // Retain even collinear points on tiny seams in quantized icing.
      for(let j=2;j<loop.length;j++)faces.push(loop[0],loop[j-1],loop[j])
    }
  }
}
// Repair open ends of swept profiles once, before the first cut. Work
// only on the detached serving. Never modify the shared plate buffers.
function prepare(g){
  const p=g.attributes.position,n=p.count
  const coords=new Float32Array(n*3),field=new Float32Array(n)
  const size=g.boundingBox.getSize(new T.Vector3()),center=g.boundingBox.getCenter(new T.Vector3())
  const ids=new Map(),weld=new Uint32Array(n)
  for(let i=0;i<n;i++){
    const j=i*3
    coords[j]=p.getX(i);coords[j+1]=p.getY(i);coords[j+2]=p.getZ(i)
    const key=coords[j]+','+coords[j+1]+','+coords[j+2]
    if(!ids.has(key))ids.set(key,i)
    weld[i]=ids.get(key)
    const x=(coords[j]-center.x)/size.x,y=(coords[j+1]-center.y)/size.y,z=(coords[j+2]-center.z)/size.z
    field[i]=z+.076*y+.085*Math.cos(6.4*x)+.016*Math.cos(39*x+1.2*y)+.006*Math.sin(107*x-3*y)
  }
  const open=new Map(),idx=g.index.array
  function edge(a,b){
    if(a===b)return
    const key=Math.min(a,b)*n+Math.max(a,b)
    if(!open.delete(key))open.set(key,[b,a])
  }
  for(let i=0;i<idx.length;i+=3){
    const a=weld[idx[i]],b=weld[idx[i+1]],c=weld[idx[i+2]]
    edge(a,b);edge(b,c);edge(c,a)
  }
  const ends=[]
  seal(coords,open.values(),ends)
  g.setAttribute('position',new T.BufferAttribute(coords,3))
  group(g,Array.from(idx),ends)
  return {field,skin:idx.length,ends}
}
function group(g,skin,ends){
  g.setIndex(skin.concat(ends))
  g.addGroup(0,skin.length,0)
  if(ends.length)g.addGroup(skin.length,ends.length,1)
}

// One scalar per vertex. Only triangles crossed by the current tooth
// profile need new vertices. Interpolate all skin attributes on that
// edge and reference the exact same position from the opaque cut face.
function cutBite(source,{field,skin},limit){
  const index=source.index.array,n=field.length,split=new Map(),pairs=[],edges=[]
  const outer=[],caps=[],rim=new Map()
  const pos=source.attributes.position.array
  const coords=Array.from(pos)
  function cross(a,b){
    if(field[a]>field[b])[a,b]=[b,a]
    const key=a*n+b
    if(split.has(key))return split.get(key)
    const f=(limit-field[a])/(field[b]-field[a])
    const id=n+pairs.length
    split.set(key,id)
    pairs.push([a,b,f])
    for(let d=0;d<3;d++)coords.push(Math.fround(pos[3*a+d]+(pos[3*b+d]-pos[3*a+d])*f))
    return id
  }
  function weld(i){
    const j=i*3,k=coords[j]+','+coords[j+1]+','+coords[j+2]
    if(!rim.has(k))rim.set(k,i)
    return rim.get(k)
  }
  for(let i=0;i<index.length;i+=3){
    const a=index[i],b=index[i+1],c=index[i+2],dst=i<skin?outer:caps
    const inside=(field[a]<limit)+(field[b]<limit)+(field[c]<limit)
    if(!inside)continue
    if(inside===3){dst.push(a,b,c);continue}
    const poly=[],line=[]
    for(let j=0;j<3;j++){
      const u=index[i+j],v=index[i+(j+1)%3]
      if(field[u]<limit)poly.push(u)
      if((field[u]<limit)!==(field[v]<limit)){
        const id=cross(u,v)
        poly.push(id);line[field[u]<limit?1:0]=weld(id)
      }
    }
    if(line[0]!==line[1])edges.push(line)
    dst.push(poly[0],poly[1],poly[2])
    if(poly.length===4)dst.push(poly[0],poly[2],poly[3])
  }
  seal(coords,edges,caps)

  return {pairs,outer,caps,coords}
}

// Integrate signed tetrahedra about a nearby origin. Vertex density
// varies wildly between crumbs and the broad flat faces of the toast.
function volume(p,indices){
  let sum=0
  for(let i=0;i<indices.length;i+=3){
    const a=indices[i]*3,b=indices[i+1]*3,c=indices[i+2]*3
    const bx=p[b]-p[0],by=p[b+1]-p[1],bz=p[b+2]-p[2]
    const cx=p[c]-p[0],cy=p[c+1]-p[1],cz=p[c+2]-p[2]
    sum+=(p[a]-p[0])*(by*cz-bz*cy)+(p[a+1]-p[1])*(bz*cx-bx*cz)+(p[a+2]-p[2])*(bx*cy-by*cx)
  }
  return sum
}

// Run with BAKE_BITES=1 node kitchen-test.cjs. The integration fixture
// visits every serving through the same extraction order used in play.
export function bake(g,total){
  const source=g.clone()
  const cuts=prepare(source), result=[source.attributes.position.count,cuts.ends.length,...cuts.ends]
  const full=volume(source.attributes.position.array,source.index.array)
  for(let step=1;step<total;step++){
    let low=-.75,high=.75,cut,error=Infinity
    for(let i=0;i<12;i++){
      const threshold=(low+high)/2
      const trial=cutBite(source,cuts,threshold)
      const fraction=(volume(trial.coords,trial.outer)+volume(trial.coords,trial.caps))/full
      const diff=Math.abs(fraction-(1-step/total))
      if(diff<error){cut=trial;error=diff}
      if(fraction<1-step/total)low=threshold
      else high=threshold
    }
    const {pairs,outer,caps}=cut
    result.push(pairs.length,outer.length&65535,outer.length>>>16,caps.length)
    const bits=new Uint16Array(2),float=new Float32Array(bits.buffer)
    for(const [a,b,f] of pairs){
      float[0]=f
      result.push(a,b,bits[0],bits[1])
    }
    let previous=0
    for(const id of outer.concat(caps)){
      if(id>=65536)throw Error('Bite recipe exceeds 16 bit indices')
      result.push((id-previous)&65535)
      previous=id
    }
  }
  return new Uint16Array(result)
}
