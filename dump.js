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
