import * as T from 'three'
import { Batch } from './geo.js'
import { V } from './main.js'

const { PI, sin, cos } = Math
const gold = 0xfbc061,
  straw = 0xffcf76,
  scarlet = 0xde101a,
  flax = 0xfce7ab
// Material codes shared by the ornament templates and the tree shader.
export const satin = 1,
  gilt = 2,
  glass = 3,
  porcelain = 4,
  felt = 5,
  banner = 6,
  lamp = 7,
  reed = 8
export function blank() {
  const b = new Batch()
  b.uvShift = 0
  return b
}

function bindings(b, x, y, z, r, h) {
  b.cyl(x, y, z, r, h, scarlet, felt, null, r, 9)
}

function bauble(kind) {
  const b = blank()
  b.ball(0, 0, 0, 0.046, 0.046, 0.046, kind === porcelain ? 0xfff5dc : scarlet, kind, null, 16)
  b.cyl(0, 0.047, 0, 0.01, 0.011, gold, gilt, null, 0.009, 12)
  b.put(new T.TorusGeometry(0.005, 0.0013, 4, 10), 0, 0.056, 0, 1, 1, 1, gold, gilt)
  return b
}

function flag() {
  const b = blank(),
    g = new T.PlaneGeometry(0.117, 0.086, 9, 6),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i)
    p.setZ(i, 0.007 * sin(58 * x + 11 * y) * (0.7 - 6 * y) + 0.003 * cos(68 * y))
  }
  g.computeVertexNormals()
  b.put(g, 0, 0, 0, 1, 1, 1, scarlet, banner)
  b.rod(V(-0.058, 0.043, -0.002), V(0.058, 0.043, -0.002), 0.0017, flax, gilt)
  return b
}

function heart() {
  const b = blank()
  const shape = new T.Shape()
  // Parametric lobes with a stitched inset following the cloth edge.
  for (let j = 0; j <= 60; j++) {
    const t = (2 * PI * j) / 60
    const x = 0.059 * sin(t) ** 3,
      y = 0.00345 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) + 0.004
    if (j === 0) shape.moveTo(x, y)
    else shape.lineTo(x, y)
  }
  const g = new T.ExtrudeGeometry(shape, {
    depth: 0.012,
    bevelSize: 0.004,
    bevelThickness: 0.006,
    bevelSegments: 2,
  })
  g.translate(0, 0, -0.006)
  b.put(g, 0, 0, 0, 1, 1, 1, 0xd40819, felt)
  const pts = shape.getSpacedPoints(54)
  for (let j = 0; j < 54; j++) {
    const p = pts[j],
      q = p.clone().lerp(pts[j + 1], 0.67)
    b.rod(
      V(p.x * 0.946, p.y * 0.94, 0.0122),
      V(q.x * 0.946, q.y * 0.94, 0.0122),
      0.00082,
      flax,
      satin,
      0.00082,
      3,
    )
  }
  return b
}

function strawStar() {
  const b = blank()
  for (let i = 0; i < 12; i++) {
    const a = (i * PI) / 6
    for (let j = -1; j <= 1; j++) {
      const r = (i % 2 ? 0.057 : 0.073) - 0.009 * Math.abs(j)
      b.rod(
        V(0.006 * sin(a), 0.006 * cos(a), 0),
        V(r * sin(a + j * 0.076), r * cos(a + j * 0.076), j * 0.003),
        0.0023,
        j === 0 ? flax : straw,
        reed,
        0.00155,
        5,
      )
    }
  }
  b.ball(0, 0, 0, 0.014, 0.014, 0.009, gold, reed)
  b.put(new T.TorusGeometry(0.02, 0.0012, 4, 18), 0, 0, 0.003, 1, 1, 1, scarlet, felt)
  return b
}

function angel() {
  const b = blank()
  for (let i = 0; i < 29; i++) {
    const t = (i * 2 * PI) / 29
    b.rod(
      V(0.006 * sin(t), 0.015, 0.006 * cos(t)),
      V(0.049 * sin(t), -0.065, 0.039 * cos(t)),
      0.002,
      straw,
      reed,
      0.004,
      5,
    )
  }
  for (let s of [-1, 1])
    for (let i = -5; i <= 5; i++) {
      b.rod(
        V(0, 0.017, 0),
        V(s * (0.059 - i * i * 0.00031), 0.02 + i * 0.006, -0.009),
        0.002,
        flax,
        reed,
        0.0028,
        5,
      )
    }
  bindings(b, 0, 0.016, 0, 0.011, 0.009)
  b.ball(0, 0.042, 0, 0.017, 0.019, 0.017, straw, reed, null, 12)
  b.put(new T.TorusGeometry(0.02, 0.002, 4, 14), 0, 0.068, 0, 1, 1, 1, gold, gilt, [1.32, 0, 0])
  return b
}

function goat() {
  const b = blank()
  function bundle(a, c, r) {
    b.rod(a, c, r, straw, reed, r, 10)
    for (const t of [0.14, 0.83])
      b.rod(a.clone().lerp(c, t), a.clone().lerp(c, t + 0.08), r + 0.001, scarlet, felt, r + 0.001, 9)
  }
  bundle(V(-0.04, 0, 0), V(0.041, 0.008, 0), 0.019)
  for (const s of [-1, 1])
    for (const j of [-1, 1]) bundle(V(0.027 * s, 0.003, j * 0.009), V(0.041 * s, -0.07, j * 0.015), 0.009)
  bundle(V(-0.029, 0, 0), V(-0.048, 0.049, 0), 0.013)
  bundle(V(-0.046, 0.052, 0), V(-0.082, 0.041, 0), 0.01)
  for (const s of [-1, 1]) {
    const curve = new T.CatmullRomCurve3([
      V(-0.055, 0.052, 0),
      V(-0.04, 0.081, s * 0.011),
      V(-0.008, 0.071, s * 0.018),
      V(-0.026, 0.05, s * 0.012),
    ])
    b.put(new T.TubeGeometry(curve, 13, 0.004, 5), 0, 0, 0, 1, 1, 1, straw, reed)
  }
  b.rod(V(0.039, 0.009, 0), V(0.058, 0.03, 0), 0.005, straw, reed)
  return b
}

function cone() {
  const b = blank()
  b.ball(0, 0, 0, 0.021, 0.044, 0.021, 0x562f19, satin)
  for (let k = 0; k < 7; k++)
    for (let j = 0; j < 7; j++) {
      const a = ((j + 0.5 * k) * 2 * PI) / 7,
        r = 0.023 * Math.sqrt(1 - ((k - 3) / 4) ** 2)
      b.ball(
        sin(a) * r,
        0.029 - k * 0.01,
        cos(a) * r,
        0.012,
        0.011,
        0.004,
        k % 2 ? 0xad6733 : 0xc48c54,
        reed,
        [0, a, 0, 'YXZ'],
        5,
      )
    }
  return b
}
export function ornaments() {
  return [
    bauble(glass),
    flag(),
    heart(),
    bauble(porcelain),
    goat(),
    bauble(satin),
    strawStar(),
    angel(),
    cone(),
  ]
}

export function topper(b, y) {
  const p = (i) => {
    const a = (i * PI) / 8,
      r = i % 2 ? 0.052 : i % 4 ? 0.134 : 0.16
    return V(r * sin(a), y + r * cos(a), 0)
  }
  for (let i = 0; i < 16; i++)
    for (const s of [-1, 1]) {
      b.tri(p(i), p(i + 1), V(0, y, 0.057 * s), i % 2 ? 0xf1a32b : 0xffda79, gilt)
    }
  b.cyl(0, y - 0.137, 0, 0.008, 0.126, gold, gilt)
}

export function basket(b) {
  b.cyl(0, 0.139, 0, 0.223, 0.278, 0x160e07, satin, null, 0.269, 40)
  for (let i = 0; i < 48; i++) {
    const a = (i * PI) / 24
    b.rod(
      V(0.224 * sin(a), 0.008, 0.224 * cos(a)),
      V(0.273 * sin(a), 0.29, 0.273 * cos(a)),
      0.0053,
      0xb86b30,
      reed,
    )
  }
  for (let k = 0; k < 24; k++) {
    const y = 0.011 + k * 0.0116,
      r = 0.231 + (0.049 * k) / 24
    const path = []
    for (let i = 0; i < 96; i++) {
      const a = (i * PI) / 48,
        d = r + 0.008 * cos((i * PI) / 2 + k * PI)
      path.push(V(d * sin(a), y, d * cos(a)))
    }
    b.put(
      new T.TubeGeometry(new T.CatmullRomCurve3(path, true), 96, 0.0057, 4, true),
      0,
      0,
      0,
      1,
      1,
      1,
      k % 3 ? 0xbd783b : 0xd39452,
      reed,
    )
  }
  for (const y of [0.009, 0.286])
    b.put(new T.TorusGeometry(y < 0.1 ? 0.231 : 0.281, 0.009, 7, 52), 0, y, 0, 1, 1, 1, 0xaa6126, reed, [
      PI / 2,
      0,
      0,
    ])
}

// At outdoor viewing distances the stitching and individual straw strands
// project to less than a pixel. Retain the palette and silhouette in one batch.
export function distantTrim(placements) {
  const b = blank()
  const colors = [scarlet, scarlet, scarlet, 0xfff2db, straw, scarlet, flax, straw, 0x7b4727]
  const paper = new T.PlaneGeometry(0.117, 0.086)
  const sphere = new T.IcosahedronGeometry(0.046, 0)
  placements.forEach((list, i) =>
    list.forEach((transform) => {
      b.base = transform
      if (i === 1) {
        b.put(paper, 0, 0, 0, 1, 1, 1, scarlet, satin)
        b.box(-0.016, 0, 0.001, 0.014, 0.086, 0.002, 0x1a2641, satin)
        b.box(0, 0, 0.001, 0.117, 0.014, 0.002, 0x1a2641, satin)
      } else
        b.put(
          sphere,
          0,
          0,
          0,
          i === 8 ? 0.64 : 1,
          1,
          i === 2 || i === 6 || i === 7 ? 0.23 : 1,
          colors[i],
          i === 0 ? glass : satin,
        )
    }),
  )
  b.base = new T.Matrix4()
  b.cyl(0, 0.139, 0, 0.233, 0.278, 0xab6934, satin, null, 0.278, 16)
  b.cyl(0, 1.02, 0, 0.039, 1.72, 0x6d4928, satin, null, 0.008)
  topper(b, 2.06)
  return b
}
