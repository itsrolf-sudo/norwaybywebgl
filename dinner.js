import * as T from 'three'

// The atlas is linear RGBA8 with one zlib-compressed KTX2 level. Use the
// browser's existing inflater and generate mips once on the GPU.
export async function dinnerAtlas(url) {
  const bytes = await (await fetch(url)).arrayBuffer()
  const view = new DataView(bytes)
  const word = i => view.getUint32(i, true)
  if (word(12) !== 37 || word(44) !== 3) throw Error('Invalid dinner atlas format')
  const start = word(80), length = word(88)
  const data = new Blob([bytes.slice(start, start + length)]).stream()
    .pipeThrough(new DecompressionStream('deflate'))
  const pixels = new Uint8Array(await new Response(data).arrayBuffer())
  if (pixels.length !== word(20)*word(24)*4) throw Error('Invalid dinner atlas dimensions')
  const map = new T.DataTexture(pixels,word(20),word(24))
  map.generateMipmaps = map.needsUpdate = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  return map
}

export function counterDinner(bytes, {cabinFrame, surface}, near) {
  const buffer = bytes.buffer
  let offset = bytes.byteOffset
  function take(Type, size) {
    const values = new Type(buffer, offset, size)
    offset += values.byteLength
    return values
  }
  const [n,count] = take(Uint32Array, 2)
  const g = new T.BufferGeometry()
  const xyz = Float32Array.from(take(Int16Array, 3*n), x => x/128000)
  g.setAttribute('position', new T.BufferAttribute(xyz,3))
  g.setAttribute('uv', new T.BufferAttribute(take(Uint16Array,2*n),2,true))
  g.setAttribute('normal', new T.BufferAttribute(take(Int8Array,3*n),3,true))
  const data = take(Uint8Array,6*n)
  const finish = new Float32Array(n*4), light = new Uint8Array(n*3)
  const color = new T.Color()
  for(let i=0;i<n;i++){
    const j=i*6
    color.setRGB(data[j]/255,data[j+1]/255,data[j+2]/255,T.SRGBColorSpace).toArray(finish,4*i)
    finish[4*i+3]=data[j+3]
    light[3*i]=data[j+5]
    light[3*i+1]=5
    light[3*i+2]=data[j+4]
  }
  g.setAttribute('surface',new T.BufferAttribute(finish,4))
  g.setAttribute('baked',new T.BufferAttribute(light,3,true))
  g.setAttribute('circuit',new T.BufferAttribute(new Uint8Array(n).fill(15),1))
  offset += offset%2
  g.setIndex(new T.BufferAttribute(take(Uint16Array,count),1))
  const plate = new T.Mesh(g,surface({LODGE:1, DINNER:1},{side:T.DoubleSide}))
  plate.name='Juletallerken'
  plate.applyMatrix4(cabinFrame.clone().multiply(new T.Matrix4().makeTranslation(-6.331,.9655,-9.363)))
  near.add(plate)
}
