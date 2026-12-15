import * as T from 'three'
export let seed = 95753
export const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
export const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z)
export const near = new T.Group(),
  scene = new T.Scene(),
  U = {},
  add = (data) => Object.assign(U, data),
  mat = () => new T.MeshBasicMaterial(),
  camera = new T.PerspectiveCamera()
export const gl=null, complete=()=>{},prepared=()=>false
