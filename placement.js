// Capture primitive ranges before batching. After portable triangles have
// been detached, retain only local clearance volumes near support planes.
const bins=new Map()
const cell=x=>Math.floor(x*3)
export function indexSurfaces(ranges,positions,index,inverse,tops){
  bins.clear()
  const e=inverse.elements
  for(let j=0;j<ranges.length;j+=3){
    const offset=ranges[j],first=ranges[j+1],end=ranges[j+2]
    const id=index[offset]
    if(id==null || id<first || id>=end || id===index[offset+1])continue
    let l=Infinity,b=l,low=l,u=l,v=l,r=-l,t=r,high=r,U=r,V=r
    for(let i=first*3;i<end*3;i+=3){
      const x=e[0]*positions[i]+e[8]*positions[i+2]+e[12]
      const z=e[2]*positions[i]+e[10]*positions[i+2]+e[14]
      const y=positions[i+1]
      l=Math.min(l,x);r=Math.max(r,x);b=Math.min(b,z);t=Math.max(t,z)
      u=Math.min(u,x+z);U=Math.max(U,x+z);v=Math.min(v,x-z);V=Math.max(V,x-z)
      low=Math.min(low,y);high=Math.max(high,y)
    }
    if(!tops.some(([x,z,y,w,d])=>high>y+.003&&low<y+.55&&l<x+w/2&&r>x-w/2&&b<z+(d||w)/2&&t>z-(d||w)/2))continue
    const bounds={l,r,b,t,low,high,u,U,v,V}
    for(let i=cell(l);i<=cell(r);i++)for(let k=cell(b);k<=cell(t);k++){
      const key=i*512+k
      if(!bins.has(key))bins.set(key,[])
      bins.get(key).push(bounds)
    }
  }
}
export function obstructed(x,y,z,w,d,h){
  w+=.005;d+=.005
  for(let i=cell(x-w);i<=cell(x+w);i++)for(let k=cell(z-d);k<=cell(z+d);k++){
    const bucket=bins.get(i*512+k)
    if(!bucket)continue
    for(const o of bucket){
      if(o.high<=y+.003 || o.low>=y+h+.005)continue
      if(o.l<x+w && o.r>x-w && o.b<z+d && o.t>z-d &&
        o.u<x+z+w+d && o.U>x+z-w-d && o.v<x-z+w+d && o.V>x-z-w-d)return true
    }
  }
  return false
}
