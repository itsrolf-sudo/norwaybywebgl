import * as T from 'three'
import { metal } from './geo.js'
import { workshop } from './decor.js'

// Sweep a rounded cross-section from the tapered heel through the camber
// into a circular shovel. Keep the grain in arc-length space.
function ski() {
  const heights = [0, 0.002, 0.005, 0.012, 0.025]
  for (let i = 1; i < 34; i++) heights.push(i * 0.052)
  for (let i = 0; i <= 22; i++) heights.push(1.76 + i * 0.01)
  heights.push(1.99, 1.996, 2)
  const points = [],
    uv = [],
    idx = []
  for (let j = 0; j < heights.length; j++) {
    const h = heights[j],
      s = Math.max(0, h - 1.76),
      angle = s * 3.65
    const y = h - 1 - s + Math.sin(angle) / 3.65
    const z = (1 - Math.cos(angle)) / 3.65 + 0.011 * Math.sin((Math.PI * h) / 2)
    let width = 0.064 + 0.009 * Math.cos(h * Math.PI) + (0.005 * h) / 2
    const corner = h < 0.012 ? 0.012 : h > 1.963 ? 0.037 : 0
    if (corner) width += Math.sqrt(Math.max(0, corner ** 2 - (corner - Math.min(h, 2 - h)) ** 2)) - corner
    const depth = 0.009 + 0.009 * Math.sin((Math.PI * h) / 2) ** 2
    for (let k = 0; k < 16; k++) {
      const q = Math.floor(k / 4),
        a = ((q + (k % 4) / 3) * Math.PI) / 2
      const x = (q === 0 || q === 3 ? 1 : -1) * (width - 0.004) + 0.004 * Math.cos(a)
      const d = (q < 2 ? 1 : -1) * (depth - 0.004) + 0.004 * Math.sin(a)
      points.push(x, y - d * Math.sin(angle), z + d * Math.cos(angle))
      uv.push(x, 1 - h)
      if (j) {
        const i = j * 16 + k,
          l = j * 16 + ((k + 1) % 16)
        idx.push(i - 16, i, l, l, l - 16, i - 16)
      }
    }
  }
  const end = points.length / 3 - 16
  for (let i = 1; i < 15; i++) idx.push(0, i, i + 1, end, end + i + 1, end + i)
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}
export function skis(a, b) {
  const { group, wire } = workshop(a, b),
    blade = ski()
  const B = a.box.bind(a),
    Y = a.cyl.bind(a)
  for (let i = 0; i < 2; i++) {
    group(3.825 + 0.273 * i, 0.9899, 0.2295, [-0.154, 0, 0.046], () => {
      a.put(blade, 0, 0, 0, 1, 1, 1, i ? 0xc28949 : 0xc88a46, 28)
      B(0, -0.18, 0.035, 0.111, 0.444, 0.018, 0x38241c, 11, null, 0.007)
      for (let side of [-1, 1]) {
        wire(
          [
            new T.Vector3(side * 0.049, -0.349, 0.044),
            new T.Vector3(side * 0.049, -0.18, 0.045),
            new T.Vector3(side * 0.049, -0.011, 0.044),
          ],
          0.0015,
          0xb08b61,
          11,
          5,
        )
        const y = -0.18 + side * 0.176
        B(0, y, 0.056, 0.126, 0.101, 0.061, 0x29211c, metal, null, 0.012)
        B(0, y, 0.086, 0.116, 0.088, 0.015, 0x745336, 11, null, 0.007)
        B(0, y, 0.095, 0.102, 0.071, 0.013, 0xd4c5ad, metal, null, 0.006)
        B(0, y, 0.102, 0.087, 0.058, 0.003, 0xb2a18c, metal, null, 0.001)
        for (let x of [-0.039, 0.039])
          for (let v of [-0.024, 0.024]) {
            Y(x, y + v, 0.104, 0.0045, 0.003, 0x53463a, metal, [Math.PI / 2, 0, 0])
            B(x, y + v, 0.1057, 0.006, 0.001, 0.0006, 0x171413, metal, [0, 0, side * 0.46])
          }
      }
    })
  }
}
