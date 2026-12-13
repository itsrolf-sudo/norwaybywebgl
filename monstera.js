import * as T from 'three'
import { block } from './geo.js'

const V = (x, y, z) => new T.Vector3(x, y, z)
const { sin, cos, PI, abs, min, max } = Math
const leaf = 61,
  stem = 62,
  concrete = 63,
  earth = 64
// One side of a heart-shaped blade, from the basal sinus around to the drip tip.
const margin = new T.CatmullRomCurve3(
  [
    [0.026, -0.146],
    [0.135, -0.295],
    [0.355, -0.255],
    [0.54, -0.073],
    [0.622, 0.19],
    [0.575, 0.486],
    [0.423, 0.718],
    [0.218, 0.874],
    [0.071, 0.937],
    [0, 1],
  ].map(([x, y]) => V(x, y, 0)),
)

// Loft each lobe from the central rib to the margin. Matched vertices close
// the gaps at the rib, while paired offsets cut the slots and inner windows.
function blade(id, lobes, width) {
  const pos = [],
    uv = [],
    index = []
  const columns =
    lobes > 5 ? [0, 0.058, 0.116, 0.169, 0.221, 0.34, 0.58, 0.862, 1] : [0, 0.14, 0.3, 0.56, 0.87, 1]
  const phase = id * 13.1
  for (const side of [-1, 1]) {
    const wave = phase + side * 2
    const cuts = Array.from({ length: lobes + 1 }, (_, j) => {
      const free = j > 0 && j < lobes
      return {
        t: (j + (free ? 0.138 * sin(7.7 * j + wave) : 0)) / lobes,
        depth:
          !free || lobes < 4
            ? 2
            : j === 1
              ? 0.91
              : j === lobes - 1
                ? 0.62
                : 0.275 + 0.094 * (1 + sin(wave + j * 4)),
        hole: free && lobes > 5 && j > 1 && j < lobes - 1 && cos(j * 9 + wave) > -0.55,
      }
    })
    for (let j = 0; j < lobes; j++) {
      const offset = pos.length / 3
      const steps = [0, 0.19, 0.5, 0.79, 1]
      for (const [row, f] of steps.entries()) {
        for (const [col, u] of columns.entries()) {
          const gap = ({ depth, hole }) => {
            if (hole && u > 0.058 && u < 0.221) return 0.067 * sin(((u - 0.058) * PI) / 0.163)
            return u > depth ? (0.046 + 0.031 * u) * Math.sqrt(min(1, (u - depth) * 5)) : 0
          }
          const from = cuts[j],
            to = cuts[j + 1]
          const t = from.t * (1 - f) + to.t * f + (gap(from) * (1 - f) - gap(to) * f) / lobes
          const outer = margin.getPoint(t)
          const s = (j + f) / lobes
          const root = s ** 1.62
          const curl = sin(PI * s)
          const round = u === 1 ? (0.065 + 0.023 * sin(wave + j)) * (1 - sin(PI * f)) * curl : 0
          const span = u * (1 - round)
          const x = outer.x * span * side * width * (1 + 0.038 * sin(wave + 4 * t))
          const y = root + (outer.y - root) * span - 0.084 * sin(PI * span) * curl
          const ripple =
            (0.024 * sin(PI * f) * u + 0.023 * sin(wave + 17 * t) * u * u) * Math.min(1, 7 * (1 - s))
          const z = 0.105 * sin(y * PI) - 0.215 * x * x + 0.127 * x * sin(phase + 4 * y) + ripple
          if (s === 1 && col) continue
          pos.push(x, -y, z)
          uv.push(abs(x), 1 - (j + f))
          // The last strip tapers to a single vertex, avoiding folded faces at the tip.
          if (s === 1) {
            const tip = pos.length / 3 - 1
            for (let k = tip - columns.length; k < tip - 1; k++) {
              if (side === 1) index.push(k, tip, k + 1)
              else index.push(k, k + 1, tip)
            }
          }
          if (row && col) {
            const i = offset + row * columns.length + col,
              k = i - columns.length
            if (side === 1) index.push(k - 1, i - 1, i, k - 1, i, k)
            else index.push(k - 1, i, i - 1, k - 1, k, i)
          }
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  // Render both faces in the cabin's opaque pass.
  g.setIndex(index.concat(index.slice().reverse()))
  return g
}

export function monstera(batch) {
  const x = -3.065,
    z = -9.35
  const a = Object.create(batch)
  a.uvShift = 0
  a.base = batch.base.clone().multiply(new T.Matrix4().makeTranslation(x, -0.0015, z))
  block(x, z, 0.46, 0.46, 0, 0.42)
  const profile = [
    [0, 0],
    [0.136, 0],
    [0.155, 0.005],
    [0.179, 0.016],
    [0.197, 0.031],
    [0.211, 0.052],
    [0.222, 0.086],
    [0.227, 0.128],
    [0.23, 0.206],
    [0.23, 0.375],
    [0.229, 0.38],
    [0.226, 0.382],
    [0.214, 0.382],
    [0.211, 0.379],
    [0.21, 0.375],
    [0.21, 0.316],
    [0, 0.316],
  ]
  const vessel = new T.LatheGeometry(
    profile.map((pair) => new T.Vector2(...pair)),
    64,
  )
  a.put(vessel, 0, 0, 0, 1, 1, 1, 0xbab4a8, concrete)
  a.ball(0, 0.335, 0, 0.212, 0.019, 0.212, 0x352218, earth, null, 30)
  for (let j = 0; j < 56; j++) {
    const r = 0.202 * Math.sqrt((j + 0.5) / 56),
      t = j * 2.4
    a.ball(
      r * sin(t),
      0.354 - 0.016 * (r / 0.202) ** 2,
      r * cos(t),
      0.008,
      0.006,
      0.012,
      j % 3 ? 0x50301c : 0x806049,
      earth,
      [0, t, t],
      5,
    )
  }
  function shoot(points, r, c, m = stem, segments = 12) {
    const path = new T.CatmullRomCurve3(points)
    const tube = new T.TubeGeometry(path, segments, r, 7, false)
    const p = tube.attributes.position
    for (let i = 0; i <= segments; i++) {
      const center = path.getPointAt(i / segments)
      const taper = m === earth ? 1 + 0.035 * sin(i * 7) : 1 - (0.42 * i) / segments
      for (let n = i * 8; n < i * 8 + 8; n++) {
        const v = V()
          .fromBufferAttribute(p, n)
          .lerp(center, 1 - taper)
        p.setXYZ(n, v.x, v.y, v.z)
      }
    }
    a.put(tube, 0, 0, 0, 1, 1, 1, c, m)
  }
  // Coir pole, climbing vine and descending aerial roots.
  shoot([V(0, 0.337, -0.035), V(-0.005, 0.883, -0.061), V(-0.018, 1.326, -0.087)], 0.029, 0x69502b, earth, 22)
  a.ball(-0.018, 1.326, -0.087, 0.029, 0.009, 0.029, 0x82643c, earth)
  shoot(
    [V(-0.06, 0.34, 0), V(0.027, 0.664, 0.013), V(-0.048, 0.963, -0.026), V(0.016, 1.304, -0.048)],
    0.022,
    0x587227,
  )
  for (let i = 0; i < 6; i++) {
    const s = i % 2 ? 1 : -1
    shoot(
      [
        V(0.023 * s, 0.61 + 0.108 * i, 0),
        V(0.052 * s, 0.56 + 0.083 * i, 0.015 * i),
        V(0.068 * s, 0.405, 0.02 * i),
        V(0.111 * s, 0.338, 0.024 * i),
      ],
      0.0045,
      0x80502b,
    )
  }
  // Petiole tip, length, forward tilt, yaw, roll and number of lobes per side.
  const leaves = [
    [-0.17, 1.677, 0.108, 0.42, 0.39, -0.17, -0.39, 7],
    [0.207, 1.487, 0.066, 0.381, 0.48, 0.22, 0.14, 6],
    [0.249, 1.557, -0.137, 0.224, 0.86, 0.71, 0.45, 4],
    [-0.291, 1.411, -0.078, 0.335, 0.88, -0.93, -0.29, 6],
    [0.273, 1.267, -0.093, 0.36, 1.05, 0.98, 0.35, 6],
    [-0.193, 1.17, 0.169, 0.392, 0.38, -0.45, -0.34, 6],
    [0.243, 1.043, 0.211, 0.415, 0.44, 0.45, 0.41, 7],
    [-0.019, 1.245, -0.214, 0.319, 0.94, 3.06, 0.23, 5],
    [0.043, 1.137, 0.158, 0.26, 0.67, -0.13, -0.23, 4],
    [-0.225, 0.73, 0.153, 0.339, 0.33, -0.04, 0.01, 6],
    [0.112, 0.852, -0.122, 0.266, 0.98, 1.89, 0.64, 5],
    [0.101, 0.584, 0.105, 0.176, 0.31, 0.56, 0.38, 3],
    [-0.105, 0.963, -0.134, 0.264, 0.84, -1.75, -0.61, 5],
    [0.012, 1.36, -0.022, 0.224, 0.27, -0.68, -0.18, 3],
  ]
  const greens = [0x42751c, 0x366417, 0x629323, 0x4b7917, 0x335e16, 0x487c22, 0x396b14]
  for (const [i, [dx, h, dz, len, pitch, yaw, roll, count]] of leaves.entries()) {
    const end = V(dx, h, dz),
      y = 0.34 + (h - 0.49) * (0.28 + 0.115 * (i % 4))
    const axis = V(0.012 * sin(9 * y), y, -0.028)
    const turn = new T.Euler(-pitch, yaw, roll, 'YXZ')
    const elbow = end.clone().add(V(0, -0.046, -0.055).applyEuler(turn))
    shoot(
      [axis, V(dx * 0.45, y + (h - y) * 0.62, dz * 0.43), elbow, end],
      0.0055 + len * 0.012,
      i % 3 ? 0x69842d : 0x88a637,
    )
    a.ball(dx, h, dz, 0.007, 0.006, 0.006, 0x86a631, stem, null, 7)
    const g = blade(i, count, 1 + 0.07 * sin(i * 12.9))
    a.put(g, dx, h, dz, len, len, len, greens[i % greens.length], leaf, turn)
  }
}
