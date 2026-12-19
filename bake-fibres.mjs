// Regenerate with node bake-fibres.mjs after changing the adult meshes.
import * as T from 'three'
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {openLips} from './mouth.js'

// Sample the original triangles in lip-relative millimetres, once offline.
// A few raised fibres supply parallax and break the silhouette. The filtered skin and lock materials supply the undercoat.
function fibreSeeds(mesh,origin,female) {
  const g=mesh.geometry, indices=g.index.array
  const {position,normal,scanNormal}=g.attributes
  const scale=mesh.scale.x*1000, offset=origin.clone().multiplyScalar(-1000)
  const first=mesh.userData.mouth.ids.x
  const samples=[]
  let seed=female?31723:14952
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const jitter=()=>rand()+rand()-1
  const smooth=(a,b,x)=>T.MathUtils.smoothstep(x,a,b)
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),p=a.clone(),n=a.clone(),scratch=a.clone(),flow=a.clone()
  const point=(v,k)=>v.fromBufferAttribute(position,k).multiplyScalar(scale).add(offset)
  const low=female ? -57 : -65
  const minY=(low-offset.y)/scale
  for(let j=0;j<indices.length;j+=3){
    const i0=indices[j],i1=indices[j+1],i2=indices[j+2]
    if(position.getY(i0)<minY || i0>=first || i1>=first || i2>=first)continue
    point(a,i0)
    if(Math.abs(a.x)>139 || a.z< -336 || a.z>60)continue
    point(b,i1).sub(a)
    point(c,i2).sub(a)
    const area=.5*scratch.crossVectors(b,c).length()
    if(area<.003)continue
    // Stochastic rounding preserves area density across triangle sizes.
    const row=a.y>68 && a.y<101 && a.z> -47 && Math.abs(a.x)<66
    const upper=!female && Math.abs(a.x)<41 && a.y> -16 && a.y<27
    const density=row ? (female?.79:.45) : upper ? .36 : female ? .021 : .063
    const count=Math.floor(area*density+rand())
    for(let k=0;k<count;k++){
      const u=Math.sqrt(rand()),v=u*rand(),w=u-v
      p.copy(a).addScaledVector(b,w).addScaledVector(c,v)
      const r=Math.abs(p.x), side=p.x<0?-1:1, y=p.y, z=p.z
      const id=1-u>Math.max(w,v)?i0:w>v?i1:i2
      n.fromBufferAttribute(normal,i0).multiplyScalar(1-u)
        .addScaledVector(scratch.fromBufferAttribute(normal,i1),w)
        .addScaledVector(scratch.fromBufferAttribute(normal,i2),v).normalize()
      const back=Math.max(0,-z-15)
      const arc=r+smooth(25,54,r)*.95*back
      const h=y-.43*back*smooth(0,34,-y)
      let length, lift, width, tone
      const brow=female ? arc : .86*r
      if(brow>12 && brow<52 && y>75 && y<96 && z> -39 && n.z>.23){
        const t=(brow-12)/40, start=1-smooth(0,.3,t)
        const dy=y-(82.7+6.45*Math.sin(1.87*t)+side*(1.28*t-.62))
        if(Math.abs(dy)>(3.75-2.06*t)*((female?.71:.87)+.44*rand()))continue
        length=(3.4+rand()*4.1)*(1-.38*t*t)
        flow.set(side*(1-.57*start),.15+.73*start-.19*dy-.51*t*t+.15*jitter(),-.24*t)
        lift=.14+.23*rand()
        width=.079+.062*rand()
        tone=(female?.1:.18)+rand()*(female?.86:.80)
      }else if(!female){
        if(r>81 || z< -113 || n.z<-.36 || n.x*side<-.49 || h< -63 || arc>157)continue
        const t=arc/34
        const lip=arc<34 && y>6.7-9*t*t && y<17.8-9.6*t*t && z> -24 && z<6
        if(lip){
          length=Math.min(y-4.5+9*t*t,2.9+rand()*3.5)
          flow.set(side*(.23+.72*t+.3*jitter()),-1,-.08)
        }else{
          const top=2+.00186*(arc-45)**2+5*smooth(68,127,arc)+52*smooth(105,145,arc)
          const chin=smooth(12,23,-h)*(1-smooth(9,31,arc))
          const jaw=smooth(24,43,arc)*smooth(-15,6,arc*.86-h-32)
          const field=Math.max(chin,jaw,smooth(5,24,arc)*smooth(8,24,-h))
          const strength=smooth(-7,12,top-h+2.8*Math.sin(.21*arc+side))*
            smooth(-5,9,h+56-.0015*arc*arc)*field*(1-smooth(145,159,arc))
          if(rand()>strength || (r<29 && y> -12 && y<7))continue
          const temple=smooth(104,149,arc)
          length=(1.7+rand()*3.9+temple*3)*(.54+.46*strength)
          flow.set(side*(.55*Math.sin(.036*arc)-.15+.43*jitter()),-1,-.16+.32*jitter())
        }
        lift=.26+rand()*.42
        width=.081+.056*rand()
        tone=.06+rand()**2*.89
      }else{
        const code=scanNormal.data.array[4*id+3]&65535
        const fringe=z> -40 && r<66 && y>126 && y<151
        if((code>>>12)<(fringe?2:11) || (!fringe && rand()>.17))continue
        if(y<90 && z> -115 && r<65)continue
        // Pin each lifted lock exactly to the vertex supplying its skin
        // palette. Even the ends of the bangs can move by centimetres.
        point(p,id)
        n.fromBufferAttribute(normal,id).normalize()
        // Decode the same octahedral root tangent as the opaque locks.
        const x=(code&63)/31.5-1, f=((code>>6)&63)/31.5-1, d=1-Math.abs(x)-Math.abs(f)
        flow.set(d<0?Math.sign(x)*(1-Math.abs(f)):x,d<0?Math.sign(f)*(1-Math.abs(x)):f,d)
        if(fringe && flow.x*side<0)flow.negate()
        flow.addScaledVector(scratch.crossVectors(n,flow),.23*jitter())
        length=fringe?4.8+9*rand():7+rand()*19
        lift=fringe ? .6+1.3*rand() : .83+3.2*rand()**2
        width=.094+.081*rand()
        tone=1.1+.88*rand()
      }
      flow.addScaledVector(n,-n.dot(flow)).normalize().multiplyScalar(length)
      if(id>=16777216)throw Error('Fibre source index overflow')
      const record=Buffer.alloc(21)
      for(let j=0;j<3;j++){
        record.writeInt16LE(Math.round(64*p.getComponent(j)),2*j)
        record.writeInt16LE(Math.round(1024*flow.getComponent(j)),8+2*j)
        record.writeInt8(Math.round(127*n.getComponent(j)),14+j)
      }
      record[6]=Math.round(width*1000)
      record[7]=Math.round(tone*125)
      record[17]=Math.round(lift*60)
      // Store the source vertex instead of duplicating the bone palette.
      record.writeUIntLE(id,18,3)
      samples.push(record)
    }
  }
  // Shuffle once for uniformly distributed, nested distance tiers.
  for(let k=samples.length-1;k>0;k--){
    const j=Math.floor((k+1)*rand())
    ;[samples[j],samples[k]]=[samples[k],samples[j]]
  }
  return Buffer.concat(samples).toString('base64')
}

await MeshoptDecoder.ready
const output=[]
for(let i=0;i<2;i++){
  const file=fs.readFileSync('family'+i+'.glb'),length=file.readUInt32LE(12)
  const doc=JSON.parse(file.subarray(20,20+length))
  delete doc.textures
  delete doc.images
  doc.materials=[{}]
  file.fill(32,20,20+length)
  file.write(JSON.stringify(doc),20)
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene}=await loader.parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
  const mesh=scene.getObjectByProperty('isSkinnedMesh',true)
  openLips(mesh,i)
  const origin=new T.Vector3(0,i?1.6805:1.692,i?.114:.122).sub(mesh.position)
  output.push(fibreSeeds(mesh,origin,i===1))
}
fs.writeFileSync('fibre-roots.js','// Generated by bake-fibres.mjs\nexport const fibreRoots='+JSON.stringify(output)+'\n')
