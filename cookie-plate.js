import * as T from 'three'

// One indexed draw, using the same cabin shader and moving contact receiver
// as the other plates. Share the decompressed storage with the GPU attributes.
export function cookiePlate(bytes,material){
  const {buffer,byteOffset}=bytes
  const count=new DataView(buffer,byteOffset).getUint32(0,true)
  const geometry=new T.BufferGeometry()
  const pieces=new Uint32Array(buffer,byteOffset+8,new DataView(buffer,byteOffset).getUint32(4,true))
  let offset=byteOffset+8+pieces.byteLength
  function attribute(name,Type,size,half=false){
    const storage=new Type(buffer,offset,count*size)
    offset+=storage.byteLength
    const attr=new T.BufferAttribute(storage,size,!half)
    if(half)attr.isFloat16BufferAttribute=true
    geometry.setAttribute(name,attr)
  }
  attribute('position',Int16Array,3)
  attribute('normal',Int8Array,3)
  attribute('baked',Uint8Array,3)
  attribute('surface',Uint16Array,4,true)
  attribute('uv',Uint16Array,2,true)
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(buffer,offset,(bytes.byteLength-8-pieces.byteLength-24*count)/2),1))
  const tray=new T.Mesh(geometry,material)
  tray.scale.setScalar(32767/200000)
  tray.userData.pieces=pieces
  tray.userData.liveShadow=true
  return tray
}
