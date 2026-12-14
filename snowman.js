import * as T from 'three'
import {obstacle,surface} from './geo.js'
import {near} from './main.js'

// Three quantized versions of the supplied mesh, sharing the original UV atlas.
export function snowman(ground,bytes){
  const x=1.55,z=-7.82
  const lod=new T.LOD(), material=surface({FROST:1})
  lod.position.set(x,ground(x,z)-.085,z)
  lod.rotation.y=-.18
  const data=new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2)
  let offset=0
  for(const distance of [0,7,18]){
    const count=data[offset++],indices=(data[offset++] & 65535)*3
    const g=new T.BufferGeometry(),pos=[],norm=[],uv=[],surfaceData=[]
    for(let i=0;i<count;i++){
      for(let k=0;k<3;k++)pos.push(data[offset++]/16000)
      for(let k=0;k<3;k++)norm.push(data[offset++])
      uv.push(data[offset++],data[offset++])
      const ao=.58+.42*Math.min(1,pos[i*3+1]*3)
      surfaceData.push(ao,ao,ao,5)
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('normal',new T.Int16BufferAttribute(norm,3,true))
    g.setAttribute('uv',new T.Int16BufferAttribute(uv,2,true))
    g.setAttribute('surface',new T.Float32BufferAttribute(surfaceData,4))
    g.setIndex(new T.Uint16BufferAttribute(data.subarray(offset,offset+indices),1))
    offset+=indices
    lod.addLevel(new T.Mesh(g,material),distance,.1)
  }
  near.add(lod)
  obstacle(x,z,.48)
}
