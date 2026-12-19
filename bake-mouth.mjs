// Offline only. Run node bake-mouth.mjs after editing a guest scan or
// oral geometry. Requires meshoptimizer 1.3.0. Never modifies the GLBs.
import fs from 'node:fs'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {MeshoptEncoder} from 'meshoptimizer'

await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
async function scan(i){
  const b=fs.readFileSync('family'+i+'.glb'),len=b.readUInt32LE(12)
  const json=JSON.parse(b.subarray(20,20+len))
  delete json.images
  delete json.textures
  json.materials=[{}]
  b.fill(32,20,20+len)
  b.write(JSON.stringify(json),20)
  const gltf=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
  return gltf.scene.getObjectByProperty('isSkinnedMesh',true)
}
const base64=bytes=>Buffer.from(bytes).toString('base64')
// All measurements use the scan's bind frame, in millimetres from the
// centre of the lips. The original vertices stay at their original indices
// so the distant and shadow index streams can still share these buffers.
function build(mesh,i,height,depth) {
  const geometry=mesh.geometry, attrs=geometry.attributes
  const {position:p,normal,uv,skinIndex}=attrs
  const scale=1000*mesh.scale.x, first=p.count
  const ox=mesh.position.x*1000,oy=(mesh.position.y-height)*1000,oz=(mesh.position.z-depth)*1000
  const X=k=>p.getX(k)*scale+ox,Y=k=>p.getY(k)*scale+oy,Z=k=>p.getZ(k)*scale+oz
  const line=i?new T.Vector4(-.19,.37,3.9,32):new T.Vector4(-.5,.23,-1.42,32)
  const seam=k=>{
    const x=Math.abs(X(k))/line.w
    return Y(k)-line.x-line.y*T.MathUtils.smoothstep(x,.08,.46)-line.z*T.MathUtils.smoothstep(x,.42,1.15)
  }
  const add=[], edges=new Map(), inside=[], faces=[]
  // Split only triangles straddling the lip crease. The cut meets at both
  // commissures. Keep both copies at identical depth, with the original UV.
  function split(a,b,da,db){
    if(a>b)return split(b,a,db,da)
    const key=a*first+b
    if(edges.has(key))return edges.get(key)
    const t=da/(da-db), mix=(u,v)=>u+t*(v-u)
    const v=[mix(X(a),X(b)),mix(Y(a),Y(b)),mix(Z(a),Z(b)),
      mix(normal.getX(a),normal.getX(b)),mix(normal.getY(a),normal.getY(b)),
      mix(normal.getZ(a),normal.getZ(b)),mix(uv.getX(a),uv.getX(b)),mix(uv.getY(a),uv.getY(b))]
    const id=first+add.length
    edges.set(key,id)
    add.push(v,v)
    return id
  }
  const indices=geometry.index.array
  const changes=[]
  let head
  for(let k=0;k<indices.length;k+=3){
    const a=indices[k],b=indices[k+1],c=indices[k+2]
    if(Math.abs(Y(a))>15 || Math.abs(X(a))>39 || Z(a)<-39)continue
    const da=seam(a),db=seam(b),dc=seam(c)
    if((da>=0)===(db>=0) && (db>=0)===(dc>=0))continue
    if(Math.min(Z(a),Z(b),Z(c))< -38)continue
    head=skinIndex.getX(a)
    for(const v of [a,b,c]){
      if(skinIndex.getX(v)!==head || attrs.skinWeight.getX(v)!==1 || mesh.skeleton.bones[head].name!=='Head')
        throw Error('Lip border has multiple skin influences')
    }
    const tri=[a,b,c],dist=[da,db,dc]
    let n=0
    while((dist[n]>=0)===(dist[(n+1)%3]>=0) || (dist[n]>=0)===(dist[(n+2)%3]>=0))n++
    const j=(n+1)%3,h=(n+2)%3
    const l=split(tri[n],tri[j],dist[n],dist[j])
    const r=split(tri[n],tri[h],dist[n],dist[h])
    const side=+(dist[n]<0)
    changes.push(k,tri[n],l+side,r+side)
    faces.push(l+1-side,tri[j],tri[h], l+1-side,tri[h],r+1-side)
    inside.push(side?[l,r]:[r,l])
  }
  if(!changes.length)throw Error('Missing guest lip seam')
  const start=first+add.length
  // Interior vertices carry tissue class and occlusion in their unused UVs.
  // A single material and skinning pass covers skin, enamel and soft tissue.
  function vertex(x,y,z,nx,ny,nz,part,shade){
    const len=Math.hypot(nx,ny,nz)
    add.push([x,y,z,nx/len,ny/len,nz/len,part/10,shade])
    return first+add.length-1
  }
  const lining=new Map()
  function wall(a){
    if(lining.has(a))return lining.get(a)
    const [x,y,z]=add[a-first]
    const id=vertex(x,y,z,0,-1,.38,1,0)
    vertex(x,y,z,0,1,.38,2,0)
    vertex(x,y,z,0,-1,.12,1,.35)
    vertex(x,y,z,0,1,.12,2,.35)
    // Close the two strips into a concave inner cheek and palate,
    // including the sides seen from oblique angles.
    const factor=1-T.MathUtils.smoothstep(Math.abs(x),16,27)
    const back=-48+.003*x*x
    vertex(x,8*factor-2,back,-x*.035,-.34,1,3,1)
    vertex(x,-14*factor-2,back,-x*.035,.34,1,3,1)
    lining.set(a,id)
    return id
  }
  const baseCount=indices.length+faces.length
  for(const [a,b] of inside){
    if(Math.min(Math.abs(add[a-first][0]),Math.abs(add[b-first][0]))>30)continue
    const l=wall(a),r=wall(b)
    for(let j=0;j<=2;j+=2){
      const u=l+j,v=r+j
      faces.push(u,v,u+2,v,v+2,u+2, v+1,u+1,v+3,u+1,u+3,v+3)
    }
    faces.push(l+4,r+4,l+5,r+4,r+5,l+5)
  }
  // Parametric patches, ordered left to right and bottom to top.
  function grid(nx,ny,point){
    const base=first+add.length
    for(let j=0;j<=ny;j++)for(let k=0;k<=nx;k++){
      point(2*k/nx-1,j/ny)
      if(k && j){
        const a=base+(nx+1)*(j-1)+k-1,b=a+nx+1
        faces.push(a,a+1,b,b,a+1,b+1)
      }
    }
  }
  for(const lower of [false,true]){
    const sign=lower?-1:1
    const arch=x=>(lower?-11.3:-8.4)-.033*x*x
    // Gingiva collars the tooth roots and joins the recessed palate.
    grid(20,4,(u,v)=>{
      const x=25*u,t=lower?1-v:v
      vertex(x,(lower?-10:6)+sign*(t*7+.48*Math.cos(x*.85)),
        arch(x)-1.05+1.1*Math.sin(t*3.14),.066*x,-sign*.3,1,lower?5:4,.9-.7*t)
    })
    for(const side of [-1,1]){
      let edge=.04
      // Central and lateral incisors, canines, first premolars.
      const widths=lower?[5.4,5.65,5.45,4.8]:[8.18,6.15,5.35,4.1]
      for(let j=0;j<widths.length;j++){
        const width=widths[j],center=side*(edge+width*.5)
        const tip=(lower?-2.42:-.98)+sign*(j===1?.51:j===3?.87:.02)+side*(.11-.075*j)
        const base=first+add.length
        grid(6,5,(u,v)=>{
          const t=lower?1-v:v, round=Math.abs(u)**4
          const rim=1-Math.min(1,5*t)
          const x=center+u*(.498*width-.24*rim-.28*t*t)
          const y=tip+sign*(t*(lower?8.3:9.2)+rim*(.32*round+(j===2?1.3*u*u:0)))
          const z=arch(x)-.52*u*u-.67*round-.52*rim-1.5*t*t*t
          vertex(x,y,z,.066*x+.3*u+.58*u**3,sign*(.46*t-.41*rim),1,lower?7:6,
            1-.36*round-.29*t*t-.11*rim-.025*j)
        })
        // Return the incisal edge and proximal faces into the arch,
        // so the enamel has a visible underside and side wall in profile.
        const rim=lower?base+35:base
        function cap(from,step,count,nx,ny){
          let previous
          for(let k=0;k<=count;k++){
            const a=from+k*step,[x,y,z]=add[a-first]
            const b=vertex(x-.25*(x-center),y+.78*sign,z-2.07,nx,ny,-.3,lower?7:6,.62)
            if(k)faces.push(a-step,previous,a,a,previous,b)
            previous=b
          }
        }
        cap(lower?rim+6:rim,sign,6,0,-sign)
        cap(base+35,-7,5,-1,0)
        cap(base+6,7,5,1,0)
        edge+=width
      }
    }
  }
  // Rounded mobile tongue blade, central sulcus and a deeper dorsum.
  grid(16,12,(u,t)=>{
    const v=Math.max(0,1.2*t-.2),tip=Math.max(0,1-6*t)
    const x=17*u, z=-15.6-9*u*u-19*v-tip*tip*3
    const y=-5.43+3.55*Math.sin(v*2.75)-3*u*u-.47*Math.exp(-u*u*60)-tip*5
    vertex(x,y,z,.4*u,1-tip,.65*Math.cos(v*2.75)+tip,8,(1-.54*v-.27*u*u)*(1-.78*tip))
  })
  // Encode just the extra vertices in the original quantized attribute
  // formats. Unchanged skin, UVs and all animation data stay in the GLB.
  const streams={}
  for(const [name,src] of Object.entries(attrs)){
    const stride=src.isInterleavedBufferAttribute?src.data.stride:src.itemSize
    const data=new src.array.constructor(add.length*stride)
    const attr=src.isInterleavedBufferAttribute
      ? new T.InterleavedBufferAttribute(new T.InterleavedBuffer(data,stride),src.itemSize,src.offset,src.normalized)
      : new T.BufferAttribute(data,src.itemSize,src.normalized)
    for(let k=0;k<add.length;k++){
      const [x,y,z,nx,ny,nz,u,v]=add[k]
      if(name==='position')attr.setXYZ(k,Math.round((x-ox)/scale),Math.round((y-oy)/scale),Math.round((z-oz)/scale))
      if(name==='normal')attr.setXYZ(k,nx,ny,nz)
      if(name==='uv')attr.setXY(k,u,v)
      if(name==='skinIndex')attr.setXYZW(k,head,0,0,0)
      if(name==='skinWeight')attr.setXYZW(k,1,0,0,0)
    }
    const bytes=new Uint8Array(data.buffer)
    streams[name]=base64(MeshoptEncoder.encodeGltfBuffer(bytes,add.length,bytes.length/add.length,'ATTRIBUTES',0))
  }
  const encoded=MeshoptEncoder.encodeIndexBuffer(new Uint8Array(new Uint32Array(faces).buffer),faces.length,4)
  return {first,start,baseCount,extra:add.length,size:faces.length,line:line.toArray(),changes,streams,indices:base64(encoded)}
}

const shapes=[build(await scan(0),0,1.692,.122),build(await scan(1),1,1.6805,.114)]
fs.writeFileSync('mouth-shapes.js','// Generated by bake-mouth.mjs from family0.glb and family1.glb.\nexport const mouthShapes = '+JSON.stringify(shapes)+'\n')
