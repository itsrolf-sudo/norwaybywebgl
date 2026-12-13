import * as T from 'three'
import { block } from './geo.js'

const V = (...p) => new T.Vector3(...p)
const { sin, cos, PI } = Math
const red = 0x9d0515,
  pine = 0x234331,
  kraft = 0xdcb785,
  foil = 0xc78b3b
const velvet = 0x990414,
  satin = 0xffd694,
  cord = 0xe2a74e
const paper = [
  [red, 80],
  [pine, 81],
  [kraft, 82],
  [foil, 83],
  [0xbe1420, 86],
  [0x204332, 87],
  [0xc79460, 88],
  [0x760d14, 89],
  [0xe4ac42, 83],
]
// Centres are measured along the wall and out from its face. A stacked
// parcel names its support so its underside follows changes to the wrapping.
export const parcels = [
  // x, depth from wall, width, depth, height, yaw, wrap, tie, finish, support
  [-1.873, 0.353, 0.934, 0.566, 0.585, -0.035, 3, velvet, 'front'],
  [-1.74, 0.268, 0.556, 0.333, 0.479, 0.019, 0, cord, 'bauble', 0],
  [-2.188, 0.494, 0.29, 0.185, 0.166, -0.093, 5, 0xc8ac78, 'sprig', 0],
  [-1.091, 0.319, 0.558, 0.478, 0.528, 0.022, 7, cord, 'plain'],
  [-1.103, 0.312, 0.485, 0.406, 0.468, -0.051, 2, velvet, 'front', 3],
  [-0.463, 0.359, 0.624, 0.548, 0.462, -0.05, 1, cord, 'plain'],
  [-0.468, 0.34, 0.503, 0.399, 0.515, 0.076, 1, satin, 'frontPine', 5],
  [0.145, 0.333, 0.515, 0.476, 0.432, 0.026, 6, cord, 'plain'],
  [0.138, 0.306, 0.406, 0.338, 0.142, -0.095, 7, cord, 'small', 7],
  [0.762, 0.321, 0.594, 0.444, 0.663, -0.034, 6, 0xb36c39, 'plain'],
  [0.742, 0.294, 0.355, 0.302, 0.159, 0.119, 5, cord, 'small', 9],
  [-1.057, 0.874, 0.608, 0.375, 0.426, 0.098, 2, 0x90613b, 'plain'],
  [-1.052, 0.867, 0.324, 0.252, 0.187, -0.117, 8, satin, 'small', 11],
  [-0.389, 0.953, 0.526, 0.386, 0.321, -0.102, 4, velvet, 'top'],
  [0.99, 0.787, 0.433, 0.348, 0.31, -0.106, 7, cord, 'tag'],
  [0.298, 0.857, 0.226, 0.219, 0.202, 0.128, 8, cord, 'small'],
]
export function gifts(batch) {
  const a = Object.create(batch)
  a.uvShift = 0
  a.panels = []
  let seed = 251224
  const rng = () => (seed = Math.imul(seed, 16807) >>> 0) / 4294967296
  const floor = -0.0015,
    wall = -9.945,
    heights = []
  const rod = (p, q, r, c, m = 85) => a.rod(p, q, r, c, m, r, 5)
  const at = (x, y, z, yaw) =>
    batch.base.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, y, z))
  // Extra samples at the edges hold a 4 mm radius and the folded return seam.
  function parcel(w, h, d, pattern) {
    const g = new T.BoxGeometry(w, h, d, 7, 7, 7)
    const { position: p, normal: n, uv } = g.attributes
    const half = V(w / 2, h / 2, d / 2),
      inside = half.clone().addScalar(-0.004)
    const lo = inside.clone().negate()
    const v = V(),
      normal = V()
    const steps = [0, 0.004, 0.055, 0.31, 0.69, 0.945, 0.996, 1]
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i)
      normal.fromBufferAttribute(n, i)
      for (const key of ['x', 'y', 'z']) {
        const l = half[key]
        v[key] = (steps[Math.round((v[key] / l + 1) * 3.5)] * 2 - 1) * l
      }
      const end = Math.abs(normal.x) > 0.5,
        top = Math.abs(normal.y) > 0.5
      const u = end ? -v.z * normal.x : v.x * (top ? 1 : normal.z),
        t = top ? -v.z * normal.y : v.y
      // Negative U selects the folded short ends. Pack face size in the integer part.
      uv.setXY(
        i,
        (end ? -1 : 1) * (Math.round((end ? d : w) * 1000) + 0.5 + u),
        Math.round((top ? d : h) * 1000) + 0.5 + t,
      )
      const center = v.clone().clamp(lo, inside)
      normal.copy(v).sub(center).normalize()
      v.copy(center).addScaledVector(normal, 0.004)
      p.setXYZ(i, v.x, v.y, v.z)
      n.setXYZ(i, normal.x, normal.y, normal.z)
    }
    a.put(g, 0, h / 2, 0, 1, 1, 1, ...paper[pattern])
  }
  // A pleated strip follows each loop and tail. Both sides are lit, including
  // the interior of the loop. Width narrows where the knot gathers the cloth.
  function bow(size, color, front) {
    const mat = color === velvet ? 84 : 85
    function strip(points, side, tail, roll) {
      const path = new T.CatmullRomCurve3(points.map(([x, y, z]) => V(side * x, y, z)))
      const vertices = [],
        uv = [],
        indices = []
      const count = tail ? 9 : 15
      for (let i = 0; i <= count; i++) {
        const t = i / count,
          p = path.getPoint(t),
          dir = path.getTangent(t)
        const across = V(-dir.y, dir.x, 0)
          .normalize()
          .applyAxisAngle(dir, roll * sin(PI * t) + 0.07)
        const out = dir.clone().cross(across).normalize()
        for (let j = 0; j < 5; j++) {
          const u = (j - 2) * 0.5
          const q = p
            .clone()
            .addScaledVector(across, u * 0.194 * (0.44 + 0.6 * sin(PI * t) + 0.42 * t * (tail ? 1 : 0)))
          q.addScaledVector(out, 0.032 * cos(u * 4.2 + t * 2) * (0.44 + 0.56 * (1 - t)))
          if (tail && i === count) q.addScaledVector(dir, -0.104 * (1 - Math.abs(u)))
          vertices.push(...q.multiplyScalar(size).toArray())
          uv.push(u, t * 6)
          if (i && j) {
            const k = i * 5 + j
            indices.push(k - 6, k - 1, k, k - 6, k, k - 5)
          }
        }
      }
      const g = new T.BufferGeometry()
      g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
      g.setIndex(indices)
      g.computeVertexNormals()
      a.put(g, 0, 0, 0, 1, 1, 1, color, mat)
      g.setIndex(indices.reverse())
      g.computeVertexNormals()
      a.put(g, 0, 0, 0, 1, 1, 1, color, mat)
    }
    for (const s of [-1, 1]) {
      const lift = s === 1 ? 0.09 : 0
      strip(
        [
          [0.02, 0, 0.25],
          [0.49, 0.33, 0.39],
          [0.846, 0.475 + lift, 0.39],
          [0.99, 0.25, 0.3],
          [0.86, 0.046, 0.235],
          [0.59, 0.007, 0.19],
          [0.1, 0.014, 0.19],
        ],
        s,
        false,
        1.12,
      )
      strip(
        [
          [0, 0, 0.15],
          [0.266, -0.23, 0.35],
          [0.424, -0.48, 0.21],
          [0.51, -0.77, 0.188],
          [0.73, front ? -1.11 : -0.91, 0.405],
        ],
        s,
        true,
        -0.48,
      )
    }
    a.ball(0, 0, 0.108 * size, 0.136 * size, 0.115 * size, 0.109 * size + 0.001, color, mat)
    a.ball(0, 0, 0.233 * size, 0.184 * size, 0.145 * size, 0.154 * size, color, mat, null, 12)
    for (let k = -1; k <= 1; k++)
      a.ball(
        k * 0.076 * size,
        0,
        0.283 * size,
        0.061 * size,
        0.151 * size,
        0.117 * size,
        color,
        mat,
        [0, 0, k * 0.15],
        9,
      )
  }
  function greenery(withCone) {
    const root = V(0, 0.012, 0)
    a.ball(0, 0.006, 0, 0.017, 0.008, 0.012, cord, 85)
    for (let i = 0; i < 6; i++) {
      const side = i % 2 ? -1 : 1
      const end = V(side * (0.055 + rng() * 0.075), 0.051 + rng() * 0.089, (i - 2) * 0.038)
      rod(root, end, 0.0026, 0x65451c, 4)
      for (let j = 0; j < 17; j++) {
        const p = root.clone().lerp(end, j / 18)
        for (let s of [-1, 1]) {
          const q = p
            .clone()
            .add(V(side * 0.014, 0.013 + (rng() - 0.5) * 0.03, s * (0.011 + 0.017 * rng())))
          a.rod(p, q, 0.0024, j % 3 ? 0x3c6334 : 0x6c8f4e, 4, 0.00025, 3)
        }
      }
    }
    for (let j = 0; j < 9; j++) {
      const pos = V((rng() - 0.5) * 0.097, 0.028 + 0.064 * rng(), 0.012 + rng() * 0.045)
      rod(root, pos, 0.0015, 0x542b16, 4)
      a.ball(...pos.toArray(), 0.014, 0.014, 0.014, 0xc40017, 17, null, 8)
    }
    if (withCone)
      for (let j = 0; j < 42; j++) {
        if (!j) a.ball(0.098, 0.06, 0.032, 0.025, 0.056, 0.025, 0x553119, 4)
        const u = j / 42,
          t = j * 2.4,
          r = 0.031 * sin(0.37 + u * 2.6)
        a.ball(
          0.098 + r * sin(t),
          0.014 + u * 0.104,
          0.032 + r * cos(t),
          0.015,
          0.014,
          0.008,
          j % 2 ? 0x9d6332 : 0x83471b,
          4,
          [0.52, t, 0, 'YXZ'],
          5,
        )
      }
  }
  for (const [i, [x, t, w, d, h, yaw, wrap, color, finish, support]] of parcels.entries()) {
    // The small green parcel sits on the bare corner, away from the ribbon.
    const foot = support === undefined ? floor : heights[support] + (finish === 'sprig' ? 0 : 0.00213)
    heights[i] = foot + h
    const base = (a.base = at(x, foot, wall + t, yaw))
    parcel(w, h, d, wrap)
    const width = Math.min(
      0.1,
      w *
        (finish === 'plain' || finish === 'sprig' || finish === 'tag'
          ? 0.014
          : color === cord
            ? 0.064
            : 0.126),
    )
    const material = color === velvet ? 84 : 85
    // Carry both ribbon bands across the top and down the exposed faces.
    for (const sign of [-1, 1]) {
      a.box(0, h * 0.5, sign * (d / 2 + 0.0007), width, h, 0.0016, color, material)
      a.box(0, h * 0.5, sign * (d / 2 + 0.0016), w, width, 0.0015, color, material)
      a.box(sign * (w / 2 + 0.0007), h * 0.5, 0, 0.0016, width, d, color, material)
    }
    a.box(0, h + 0.00062, 0, width, 0.00135, d, color, material)
    a.box(0, h + 0.00146, 0, w, 0.00135, width, color, material)
    function place(y, z, tilt = 0) {
      a.base = base.clone().multiply(new T.Matrix4().makeRotationX(tilt).setPosition(0, y, z))
    }
    if (finish.startsWith('front')) {
      place(h / 2, d / 2 + 0.003)
      bow(Math.min(h * 0.39, w * 0.349), color, true)
    }
    if (finish === 'top') {
      place(h + 0.003, 0, -PI / 2)
      for (let j = 0; j < 3; j++) {
        if (j) a.base.multiply(new T.Matrix4().makeRotationZ(PI / 3))
        const scale = 0.142 - j * 0.023
        bow(scale, color, false)
        a.base.multiply(new T.Matrix4().makeTranslation(0, 0, 0.011))
      }
    }
    if (finish === 'small' || finish === 'bauble') {
      place(h + 0.003, 0, -PI / 2)
      bow(Math.min(w * 0.295, d * 0.324), color, false)
    }
    if (finish === 'sprig' || finish === 'frontPine' || finish === 'tag') {
      place(h + 0.002, 0)
      greenery(finish === 'frontPine')
    }
    if (finish === 'bauble' || finish === 'front') {
      place(0, d / 2 + 0.003)
      const height = finish === 'bauble' ? h : h * 0.5
      if (w < 0.7) {
        rod(V(0, height, -0.002), V(0.067, height - 0.117, 0.039), 0.0021, cord)
        a.cyl(0.067, height - 0.121, 0.039, 0.009, 0.012, cord, 85)
        a.ball(0.067, height - 0.158, 0.039, 0.034, 0.034, 0.034, cord, 85, null, 14)
      }
    }
    if (finish === 'tag' || finish === 'sprig') {
      place(0, d / 2 + 0.004)
      rod(V(0, h, -0.003), V(0.05, h - 0.04, 0.012), 0.0018, cord)
      a.box(0.054, h - 0.085, 0.013, 0.07, 0.1, 0.0025, 0xfce0ad, 90, [0, 0, 0.117])
      a.put(new T.TorusGeometry(0.0041, 0.001, 4, 10), 0.05, h - 0.043, 0.0148, 1, 1, 1, cord, 85)
      a.ball(0.05, h - 0.043, 0.014, 0.0036, 0.0036, 0.001, 0x372314, 4)
    }
    if (width < 0.012) {
      // Spun cord runs twice around the kraft parcels, crossing at the knot.
      a.base = base
      for (const side of [-1, 1]) {
        const dz = side * (d / 2 + 0.002)
        rod(V(-w / 2, h * 0.5 - 0.005, dz), V(w / 2, h * 0.5 + 0.009, dz), 0.0019, cord)
        rod(V(-0.008, 0, dz), V(0.008, h, dz), 0.0019, cord)
      }
      rod(V(0.008, h + 0.0008, d / 2), V(0.008, h + 0.0008, -d / 2), 0.0013, cord)
    }
    if (support === undefined) {
      const c = Math.abs(cos(yaw)),
        s = Math.abs(sin(yaw))
      block(x, wall + t, c * w + s * d, s * w + c * d, 0, 1.2)
    }
  }
}
