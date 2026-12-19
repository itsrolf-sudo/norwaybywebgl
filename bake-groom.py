"""Offline groom for the two adult GLBs. Requires NumPy, SciPy and Node.
Fit the direction of least normal variation over the welded surface, then
integrate the transverse direction into one continuous fibre coordinate.
Rewrites both GLBs in place, preserving all original attribute values.
Requires meshoptimizer 1.3.0 and an up-to-date bang-weights.js.
"""
import subprocess

import numpy as np
from scipy.sparse import coo_matrix, diags, eye
from scipy.sparse.linalg import spsolve


def node(js, data=b''):
    return subprocess.check_output(['node', '--input-type=module', '-e', js], input=data)


def scan(i):
    js = """
import fs from 'node:fs'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {bangWeights} from './bang-weights.js'
import {Vector3} from 'three'
const i=INDEX
const b=fs.readFileSync('family'+i+'.glb'),size=b.readUInt32LE(12)
const doc=JSON.parse(b.subarray(20,20+size))
delete doc.images;delete doc.textures;doc.materials=[{}]
b.fill(32,20,20+size);b.write(JSON.stringify(doc),20)
const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const {scene}=await loader.parseAsync(b.buffer.slice(b.byteOffset,b.byteOffset+b.length),'')
const mesh=scene.getObjectByProperty('isSkinnedMesh',true),g=mesh.geometry
const {position,normal,skinIndex}=g.attributes
const rows=new Float32Array(position.count*8)
for(let j=0;j<position.count;j++){
  const p=new Vector3().fromBufferAttribute(position,j).multiply(mesh.scale).add(mesh.position)
  p.sub(new Vector3(0,i?1.6805:1.692,i?.114:.122)).multiplyScalar(1000).toArray(rows,8*j)
  new Vector3().fromBufferAttribute(normal,j).toArray(rows,8*j+3)
  rows[j*8+6]=+mesh.skeleton.bones[skinIndex.getX(j)].name.includes('Hand')
}
if(i){
  const mask=Buffer.from(bangWeights,'base64')
  let k=0
  for(let p=0;p<mask.length;){
    const step=mask[p++]; k+=step
    if(step!==255)rows[8*k+7]=mask[p++]
  }
}
process.stdout.write(Buffer.from(new Uint32Array([position.count]).buffer))
process.stdout.write(Buffer.from(rows.buffer))
process.stdout.write(Buffer.from(Uint32Array.from(g.index.array).buffer))
"""
    raw = node(js.replace('INDEX', str(i)))
    count = int.from_bytes(raw[:4], 'little')
    verts = np.frombuffer(raw, '<f4', count*8, offset=4).reshape(-1, 8)
    faces = np.frombuffer(raw, '<u4', offset=4+count*32).reshape(-1, 3)
    return verts, faces


def unit(x):
    return x / np.maximum(1e-9, np.linalg.norm(x, axis=-1, keepdims=True))


def sm(lo, hi, value):
    t = np.clip((value-lo)/(hi-lo), 0, 1)
    return t*t*(3-2*t)


def groom(i):
    verts, tri = scan(i)
    p, ids = np.unique(verts[:, :3].astype(float), axis=0, return_inverse=True)
    ids = ids.ravel()
    normal = np.zeros_like(p)
    np.add.at(normal, ids, verts[:, 3:6])
    normal = unit(normal)
    x, y, z = p.T
    r = abs(x)
    # Lip-relative dimensions in mm. Keep the ears, collar and bare temples
    # clear. The swept front locks pass in front of the forehead and ears.
    hairline = (139 if i else 140) - (39 if i else 48)*sm(33,85,r)
    temple = sm(64,88,r)*sm(51,91,y)*(1-sm(-83,-36,z))
    back = sm(145,184,-z)*sm(-45,-12,y+12*sm(166,210,-z))
    mask = np.maximum.reduce([sm(hairline-8,hairline+3,y),temple,back])
    if i:
        bang = np.zeros(len(p))
        np.maximum.at(bang,ids,verts[:,7])
        fringe = sm(52,66,r)*sm(85,109,y)*sm(-84,-41,z)
        mask = np.maximum.reduce([mask,sm(0,20,bang),fringe])
    else:
        fringe = sm(41,64,-x)*sm(90,112,y)*sm(-26,-9,z)
        mask = np.maximum(mask,fringe)
    # Include the boundary ring so interpolation never stretches an edge
    # across an entire texture when a strand reaches the skin.
    tri = ids[tri]
    tri = tri[mask[tri].max(axis=1)>0]
    subset, local = np.unique(tri, return_inverse=True)
    f = local.reshape(-1, 3)
    p, normal, mask = p[subset], normal[subset], mask[subset]
    edges = np.stack([f.ravel(),np.roll(f,1,axis=1).ravel()],axis=1)
    a,b = np.unique(np.sort(edges,axis=1),axis=0).T
    n = len(p)
    d = p[b]-p[a]
    dist = np.linalg.norm(d,axis=1)
    weight = 1/np.maximum(1.,dist)
    graph = coo_matrix((weight,(a,b)),shape=(n,n)).tocsr()
    graph = graph+graph.T
    avg = diags(1/np.maximum(1e-7,graph.sum(axis=1).A1))@graph
    norm = unit(.72*normal+.28*(avg@normal))
    # Covariance of the local normal derivatives, restricted to the tangent
    # plane. On the rounded locks the minor eigenvector follows the curl.
    dn = (norm[b]-norm[a])/np.maximum(dist[:,None],1.)
    tensor = np.zeros((n,9))
    for k in (a,b):
        np.add.at(tensor,k,(dn[:,:,None]*dn[:,None,:]).reshape(-1,9))
    tensor = (.6*tensor+.4*(avg@tensor)).reshape(-1,3,3)
    x,y,z = p.T
    guide = np.stack((.22*x,-.28*(z+140),-110+1.25*(123-y)),axis=1)
    if i:
        front = sm(-103,-40,z)*(1-sm(112,153,y))
        guide = guide*(1-front[:,None])+front[:,None]*np.stack((.46*x,y*0-94,-.37*y),axis=1)
    ref = unit(np.cross(norm,guide))
    tensor += .002*(ref[:,:,None]*ref[:,None,:])+4*(norm[:,:,None]*norm[:,None,:])
    flow = np.linalg.eigh(tensor)[1][:,:,0]
    # Orient and smooth the line field across UV seams.
    for _ in range(6):
        flow *= np.where((flow*guide).sum(axis=1)<0,-1,1)[:,None]
        guide = unit(guide)*.23+avg@flow
        v = flow+.54*guide
        flow = unit(v-norm*(v*norm).sum(axis=1)[:,None])
    across = np.cross(flow,norm)
    desired = np.sum(d*(across[a]+across[b])*.5,axis=1)
    # Least-squares potential, prioritising continuity along a lock.
    w = weight**2*(1+4*(unit(d)*flow[a]).sum(axis=1)**2)
    diff = coo_matrix((np.r_[-np.ones(len(a)),np.ones(len(a))],
                       (np.tile(np.arange(len(a)),2),np.r_[a,b])),shape=(len(a),n)).tocsr()
    system = diff.T@diags(w)
    # The free fringe curls back in at the cheek. Use measured centreline
    # guides here, where narrow overlapping ribbons have two opposing normals.
    if i:
        from scipy.interpolate import PchipInterpolator
        level = [-50,-10,10,36,66,95,120,144,160,180]
        curve = PchipInterpolator(level, [[83,-60],[96,-56],[101,-54],[96,-46],
            [76,-24],[64,-14],[52,-7],[39,-2],[29,-9],[18,-43]])
        heights = np.clip(y,-50,180)
        cx,cz = curve(heights).T
        dx,dz = curve.derivative()(heights).T
        sign = np.sign(x)
        threshold = -85+42*sm(30,122,y)
        blend = sm(threshold-23,threshold,z)*(1-sm(137,174,y))*sm(9,37,abs(x))
        transverse = .78*(abs(x)-cx)-.47*(z-cz)
        direct = unit(np.stack((-dx*sign,-np.ones(n),-dz),axis=1))
        flow *= np.where((flow*direct).sum(axis=1)<0,-1,1)[:,None]
        flow = unit(flow*(1-blend[:,None])+direct*blend[:,None])
    else:
        blend = np.zeros(n)
        transverse = blend
    # Suppress sawtooth patterns on broad, nearly flat patches. A
    # second-order smoothness term leaves the ridges of tight curls intact.
    lap = eye(n)-avg
    weight = .35*blend*blend
    matrix = system@diff+diags(weight+.000012)+.16*(lap.T@lap)
    coord = spsolve(matrix,system@desired+weight*transverse)
    # Octahedral direction (6 + 6 bits) and coverage (4 bits).
    octant = flow/np.maximum(1e-9,abs(flow).sum(axis=1,keepdims=True))
    uv = np.where(octant[:,2:3]>=0,octant[:,:2],
                  (1-abs(octant[:,1::-1]))*np.sign(octant[:,:2]))
    u,v = np.rint((uv+1)*31.5).astype(int).T
    pairs = np.zeros((len(ids),2),dtype='<u2')
    pairs[subset,0] = np.rint(32768+coord*128).clip(2,65535)
    pairs[subset,1] = (u+64*v+4096*np.rint(15*mask)).astype(int)
    result = pairs[ids]
    result[verts[:,6]>0,0] = 1
    # Both xyz attributes are eight-byte aligned. Fill their fourth lanes
    # without allocating another vertex stream or changing the scan itself.
    node("""
import fs from 'node:fs'
import {MeshoptEncoder,MeshoptDecoder} from 'meshoptimizer'
await Promise.all([MeshoptEncoder.ready,MeshoptDecoder.ready])
const file='familyINDEX.glb',src=fs.readFileSync(file),size=src.readUInt32LE(12)
const data=fs.readFileSync(0),doc=JSON.parse(src.subarray(20,20+size))
const bin=src.subarray(28+size),chunks=[]
let offset=0
for(const view of doc.bufferViews){
  const part=view.extensions?.EXT_meshopt_compression||view
  if(part.buffer!==0)throw Error('unexpected external buffer')
  let bytes=bin.subarray(part.byteOffset||0,(part.byteOffset||0)+part.byteLength)
  const lane=doc.accessors.slice(0,2).findIndex(a=>doc.bufferViews[a.bufferView]===view)
  if(lane>=0){
    if(part.byteStride!==8||data.length!==part.count*4)throw Error('unexpected stride')
    const raw=Buffer.alloc(part.count*8)
    MeshoptDecoder.decodeVertexBuffer(raw,part.count,8,bytes)
    for(let k=0;k<part.count;k++)raw.writeUInt16LE(data.readUInt16LE(k*4+lane*2),k*8+6)
    bytes=MeshoptEncoder.encodeVertexBufferLevel(raw,part.count,8,3,bytes[0]&15)
    const check=Buffer.alloc(raw.length)
    MeshoptDecoder.decodeVertexBuffer(check,part.count,8,bytes,part.filter)
    for(let k=0;k<part.count;k++)
      if(check.readUInt16LE(k*8+6)!==raw.readUInt16LE(k*8+6))throw Error('lost groom')
  }
  part.byteOffset=offset
  part.byteLength=bytes.length
  const pad=Buffer.alloc((4-bytes.length%4)%4)
  chunks.push(bytes,pad)
  offset+=bytes.length+pad.length
}
doc.buffers[0].byteLength=offset
const json=Buffer.from(JSON.stringify(doc))
const aligned=Buffer.alloc((json.length+3)&~3,32)
json.copy(aligned)
const header=Buffer.from(src.subarray(0,20))
header.writeUInt32LE(28+aligned.length+offset,8)
header.writeUInt32LE(aligned.length,12)
const chunk=Buffer.from(src.subarray(20+size,28+size))
chunk.writeUInt32LE(offset,0)
fs.writeFileSync(file,Buffer.concat([header,aligned,chunk,...chunks]))
""".replace('INDEX',str(i)), result.tobytes())


for guest in range(2):
    groom(guest)
