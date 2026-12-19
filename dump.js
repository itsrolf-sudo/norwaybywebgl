import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { lodge } from './lodge.js'
import { U, near, seed } from './dummy.js'
import { writeFileSync } from 'node:fs'
let batch = lodge(null, gunzipSync(readFileSync('vinyl.gz')))
let { boxes, light, count, height } = batch
let g = near.children.find(m=>m.geometry?.attributes.baked?.count===light.length/3).geometry
let P = g.attributes.position.array,
  N = g.attributes.normal.array,
  I = g.index.array
// UV allocation precedes the final cuts and rotations in lodge(). Reconstruct
// the physical basis from those final vertices, keeping the packed atlas IDs.
const addresses = new Map()
for (let k=0;k<boxes.length;k+=16) addresses.set(boxes[k]+2048*boxes[k+1],k)
for (let j=0;j<light.length;j+=3) {
  if (light[j+2]>=0) continue
  const x=Math.floor(light[j]*2048), y=Math.floor(light[j+1]*2848)
  const k=addresses.get(x+2048*y)
  if(k===undefined) continue
  const u=light[j+3]>light[j]?3:6
  const basis=new Float32Array(12)
  for(let d=0;d<3;d++){
    basis[d]=P[j+d]
    basis[3+d]=P[j+u+d]-P[j+d]
    basis[6+d]=P[j+9-u+d]-P[j+d]
    basis[9+d]=N[j+d]
  }
  // Preserve the unquantized basis for charts without modelling changes.
  if(basis.some((v,i)=>Math.abs(v-Math.fround(boxes[k+4+i]))>1e-5))
    boxes.splice(k+4,12,...basis)
  addresses.delete(x+2048*y)
}
if(addresses.size) throw Error('Incomplete lightmap chart bindings')
let index = []
// Emitting surfaces and translucent pendant skins transmit the light inside.
for (let i = 0; i < I.length; i += 3) {
  if(batch.movable.some(([start,end])=>i>=start && i<end))continue
  const material = g.attributes.surface.getW(I[i])
  if (material !== 7 && material !== 41) index.push(I[i], I[i + 1], I[i + 2])
}
console.log(
  P.length / 3,
  'vertices',
  I.length / 3,
  'triangles',
  count / 3,
  'samples',
  boxes.length / 16,
  'panels',
  height,
  'rows',
)
const lamps = U.lamps.flatMap((l) => l.toArray())
writeFileSync(
  'room.bin',
  Buffer.concat(
    [
      new Int32Array([P.length / 3, index.length / 3, boxes.length / 16, lamps.length / 4]),
      P,
      N,
      new Uint32Array(index),
      light,
      new Float32Array(boxes),
      new Float32Array(lamps),
    ].map((a) => Buffer.from(a.buffer)),
  ),
)
