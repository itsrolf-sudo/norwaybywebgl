// Run with Node when changing the cutters. No tessellation or baking at load.
const fs=require('node:fs'),zlib=require('node:zlib'),T=require('three')
require('esbuild').build({
  stdin:{contents:"export {Batch} from './geo.js';export {pepperkaker} from './pepperkaker.js'",resolveDir:process.cwd()},
  write:false,bundle:true,platform:'node',external:['three','three/*'],define:{DEBUG:'false'},
  plugins:[{name:'geometry',setup(b){
    b.onResolve({filter:/^\.\/main\.js$/},()=>({path:require('path').resolve('dummy.js')}))
  }}]
}).then(result=>{
  const mod={}
  new Function('module','require',result.outputFiles[0].text)(mod,require)
  const {Batch,pepperkaker}=mod.exports
  const batch=new Batch()
  batch.panels=[]
  pepperkaker(batch)
  pack(batch)
})
function pack({p,n,a,u,i:indices,cookieEnds}){
  // Rasterize a half-millimetre height field for local, object-space occlusion.
  const width=576,top=new Float32Array(width*width)
  const X=i=>288+p[3*i]*2000,Z=i=>288+p[3*i+2]*2000,Y=i=>p[3*i+1]*1000
  for(let i=0;i<indices.length;i+=3){
    const l=indices[i],m=indices[i+1],r=indices[i+2]
    const x=X(l),z=Z(l),dx=X(m)-x,dz=Z(m)-z,ex=X(r)-x,ez=Z(r)-z
    const det=dx*ez-dz*ex
    if(det>=-1e-6)continue
    for(let j=Math.ceil(Math.min(z,Z(m),Z(r)));j<=Math.max(z,Z(m),Z(r));j++)
      for(let k=Math.ceil(Math.min(x,X(m),X(r)));k<=Math.max(x,X(m),X(r));k++){
        const v=((k-x)*ez-(j-z)*ex)/det,w=((j-z)*dx-(k-x)*dz)/det
        if(v<0||w<0||v+w>1)continue
        const id=k+width*j
        top[id]=Math.max(top[id],Y(l)*(1-v-w)+Y(m)*v+Y(r)*w)
      }
  }
  const records=[],seen=new Map(),remap=[]
  for(let i=0;i<p.length/3;i++){
    let amount=0
    for(let j=0;j<32;j++){
      const d=2+j*.94,t=j*2.4
      const x=Math.round(X(i)+d*Math.cos(t)),z=Math.round(Z(i)+d*Math.sin(t))
      const gap=top[x+width*z]-Y(i)-.6
      if(gap>0)amount+=gap/(gap+d*.26)
    }
    const ao=1-.65*amount/32
    // 24 bytes per welded vertex. Store normal and irradiance as normalized
    // bytes and UV and linear material values as half floats.
    const row=Buffer.alloc(24)
    for(let k=0;k<3;k++){
      row.writeInt16LE(Math.round(p[i*3+k]*200000),2*k)
      row.writeInt8(Math.round(n[i*3+k]*127),6+k)
    }
    row[9]=Math.round((.23+.105*n[i*3+1])*255)
    row[10]=5
    row[11]=Math.round(.96*ao*255)
    for(let k=0;k<4;k++)row.writeUInt16LE(T.DataUtils.toHalfFloat(a[4*i+k]),12+2*k)
    for(let k=0;k<2;k++)row.writeUInt16LE(T.DataUtils.toHalfFloat(u[2*i+k]),20+2*k)
    const key=row.toString('hex')
    if(!seen.has(key)){seen.set(key,records.length);records.push(row)}
    remap.push(seen.get(key))
  }
  if(records.length>=65536)throw Error('Index overflow')
  const count=Buffer.alloc(8+cookieEnds.length*4)
  count.writeUInt32LE(cookieEnds.length,4)
  cookieEnds.forEach((end,i)=>count.writeUInt32LE(end,8+i*4))
  count.writeUInt32LE(records.length)
  const packed=Buffer.alloc(records.length*24)
  let cursor=0
  for(const [offset,size] of [[0,6],[6,3],[9,3],[12,8],[20,4]])
    for(const row of records)cursor+=row.copy(packed,cursor,offset,offset+size)
  const blob=Buffer.concat([count,packed,Buffer.from(Uint16Array.from(indices,i=>remap[i]).buffer)])
  fs.writeFileSync('pepperkaker.gz',zlib.gzipSync(blob,{level:9}))
  console.log(records.length,'vertices',indices.length/3,'triangles')
}
