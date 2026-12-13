import * as T from 'three'
import { Batch, block, cabinFrame, surface } from './geo.js'

// Shared by the light baker and renderer. Keep the soles on the boards
// and leave a small gap behind the ears at the rear wall.
const x = 1.81,
  z = -9.687,
  floor = -0.0015,
  height = 0.888
export function vinylBounds() {
  block(x, z, 0.55, 0.44, floor, floor + height)
}
export function appendVinyl(batch, bytes) {
  // Header: vertex and triangle counts. Eight 16-bit components per vertex.
  const data = new Uint16Array(bytes.buffer, bytes.byteOffset, bytes.byteLength / 2)
  const signed = new Int16Array(data.buffer, data.byteOffset, data.length)
  const n = data[0],
    p = new Float32Array(3 * n),
    norm = new Float32Array(3 * n),
    uv = new Float32Array(2 * n)
  let min = Infinity,
    max = -Infinity
  for (let i = 0; i < n; i++) {
    const j = 2 + 8 * i
    p[3 * i] = signed[j]
    p[3 * i + 1] = data[j + 1]
    p[3 * i + 2] = signed[j + 2]
    min = Math.min(min, p[3 * i + 1])
    max = Math.max(max, p[3 * i + 1])
    for (let k = 0; k < 3; k++) norm[3 * i + k] = signed[j + 3 + k] / 32767
    uv[2 * i] = data[j + 6] / 65535
    uv[2 * i + 1] = 1 - data[j + 7] / 65535
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  g.setAttribute('normal', new T.BufferAttribute(norm, 3))
  g.setAttribute('uv', new T.BufferAttribute(uv, 2))
  g.setIndex(new T.BufferAttribute(data.subarray(2 + n * 8), 1))
  const scale = height / (max - min)
  batch.put(g, x, floor - min * scale, z, scale, scale, scale, 0xffffff, 36)
}
export function displayVinyl(bytes, light, circuits) {
  const batch = new Batch(cabinFrame)
  batch.panels = []
  appendVinyl(batch, bytes)
  const mesh = batch.emit(surface({ LODGE: 1, VINYL: 1 }, { side: T.FrontSide }))
  mesh.geometry.setAttribute('circuit', new T.BufferAttribute(circuits, 1))
  mesh.geometry.setAttribute('baked', new T.BufferAttribute(light, 3, true))
  mesh.renderOrder = -1
}
