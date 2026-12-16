// Offline only. Regenerate with meshoptimizer 1.3.0 and the shipped GLBs.
// Keep the existing distance LOD intact. Add a depth-only LOD with all
// primary hand joints locked and the original bind positions and weights.
import fs from 'node:fs'
import {MeshoptEncoder,MeshoptSimplifier} from 'meshoptimizer'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'

await Promise.all([MeshoptEncoder.ready,MeshoptSimplifier.ready,MeshoptDecoder.ready])
function encode(indices){
  const bytes=new Uint8Array(indices.buffer,indices.byteOffset,indices.byteLength)
  return MeshoptEncoder.encodeIndexBuffer(bytes,indices.length,4)
}
for(let i=0;i<3;i++){
  const src=fs.readFileSync('family'+i+'.glb')
  const length=src.readUInt32LE(12)
  const json=JSON.parse(src.subarray(20,20+length))
  delete json.textures
  delete json.images
  json.materials=[{}]
  src.fill(32,20,20+length)
  src.write(JSON.stringify(json),20)
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  const {scene}=await loader.parseAsync(src.buffer.slice(src.byteOffset,src.byteOffset+src.length),'')
  const mesh=scene.getObjectByProperty('isSkinnedMesh',true)
  const {position,skinIndex}=mesh.geometry.attributes
  const joints=mesh.skeleton.bones.map(b=>Number(b.name.includes('Hand')))
  const locks=new Uint8Array(position.count),positions=new Float32Array(3*position.count)
  for(let k=0;k<position.count;k++){
    locks[k]=joints[skinIndex.getX(k)]
    positions.set([position.getX(k),position.getY(k),position.getZ(k)],k*3)
  }
  const [depth]=MeshoptSimplifier.simplifyWithAttributes(mesh.geometry.index.array,positions,3,
    new Float32Array(0),0,[],locks,3*15500,.0028,['Permissive'])
  const file='family'+i+'.lod',old=fs.readFileSync(file)
  const packed=old.readUInt32LE(0)===0x4c4f4432
  const count=packed?old.readUInt32LE(4):old.length/4
  const far=packed?old.subarray(16,16+old.readUInt32LE(12)):encode(new Uint32Array(old.buffer,old.byteOffset,count))
  const header=Buffer.from(new Uint32Array([0x4c4f4432,count,depth.length,far.length]).buffer)
  fs.writeFileSync(file,Buffer.concat([header,far,encode(depth)]))
}
