import * as T from 'three'
import { metal, block } from './geo.js'
const vec = (...p) => new T.Vector3(...p)

// Bend a thin veneer blank around its neutral surface. The perimeter rolls
// between both skins, with continuous normals and grain along each bend.
export function lcw(a) {
  const base = a.base,
    scale = 1.368,
    x = -1.625,
    z = -3.824,
    turn = Math.PI * 0.42
  a.base = base
    .clone()
    .multiply(new T.Matrix4().makeRotationY(turn).setPosition(x, 0.03, z))
    .scale(vec(scale, scale, scale))
  let blank = 0
  function ply(nx, ny, h, l, surface) {
    const pos = [],
      uv = [],
      depth = [],
      indices = [],
      edge = []
    function point(u, v, d, expand = 0) {
      const p = surface(u, v),
        du = surface(u + 0.0001, v)
          .sub(surface(u - 0.0001, v))
          .normalize(),
        dv = surface(u, v + 0.0001)
          .sub(surface(u, v - 0.0001))
          .normalize()
      // Measure across the untrimmed sheet so tapering the legs and
      // rounding the seat corners never pinch the grain at the edges.
      const across = Math.sign(u) * p.distanceTo(surface(0, v))
      p.addScaledVector(du, expand * u)
        .addScaledVector(dv, expand * v)
        .addScaledVector(du.cross(dv).normalize(), d)
      // Grain follows the bend, with a different cut for each piece.
      uv.push(2 * scale * across + blank * 0.237, 1 - (scale * l * v + blank * 0.151))
      depth.push(0.5 + (0.5 * d) / h)
      pos.push(...p.toArray())
      return pos.length / 3 - 1
    }
    const row = nx + 1,
      size = row * (ny + 1)
    for (const sign of [1, -1])
      for (let j = 0; j <= ny; j++)
        for (let i = 0; i <= nx; i++) {
          const k = point((i * 2) / nx - 1, (j * 2) / ny - 1, sign * h)
          if (i && j) {
            let face = [k - row - 1, k - row, k, k, k - 1, k - row - 1]
            indices.push(...(sign > 0 ? face : face.reverse()))
          }
        }
    for (let i = 0; i < nx; i++) edge.push(i)
    for (let j = 0; j < ny; j++) edge.push(nx + row * j)
    for (let i = 0; i < nx; i++) edge.push(size - 1 - i)
    for (let j = ny; j > 0; j--) edge.push(j * row)
    let prev = edge
    for (const [d, r] of [
      [h - 0.00065, 0.0016],
      [h - 0.0022, 0.0022],
      [-h + 0.0022, 0.0022],
      [-h + 0.00065, 0.0016],
      [-h, 0],
    ]) {
      const ring = edge.map((i) =>
        r
          ? point(
              ((i % row) * 2) / nx - 1,
              (Math.floor(i / row) * 2) / ny - 1,
              d,
              r,
            )
          : i + size,
      )
      prev.forEach((k, i) => {
        let j = (i + 1) % edge.length
        indices.push(k, ring[i], ring[j], k, ring[j], prev[j])
      })
      prev = ring
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    // The red channel stores depth through the pressed veneer stack.
    const start = a.a.length
    a.put(g, 0, 0, 0, 1, 1, 1, 0x107553, 34)
    depth.forEach((t, i) => {
      a.a[start + 4 * i] = t
    })
    blank++
  }
  // Seat and back are compound curves with softly squared corners.
  ply(36, 28, 0.006, 0.46, (u, v) => {
    let X = 0.273 * u * (1 - 0.13 * v ** 4 - 0.036 * v),
      Z = 0.064 + 0.233 * v * (1 - 0.18 * u ** 4)
    return vec(
      X,
      0.328 +
        0.044 * v +
        0.023 * v * v +
        0.047 * u * u -
        0.021 * Math.max(0, v) ** 8,
      Z,
    )
  })
  ply(32, 20, 0.006, 0.28, (u, v) => {
    let X = 0.237 * u * (1 - 0.15 * v ** 4 - 0.044 * v)
    return vec(
      X,
      0.547 + 0.131 * v * (1 - 0.19 * u ** 4) + 0.012 * u * u,
      -0.264 - 0.046 * v + 0.061 * u * u + 0.009 * v * v,
    )
  })
  function bend(points, width, h, across) {
    const path = new T.CatmullRomCurve3(points.map((p) => vec(...p)))
    const n = 60
    const frames = Array.from({ length: n + 1 }, (_, i) =>
      path.getPointAt(i / n),
    )
    ply(4, n, h, path.getLength(), (u, v) => {
      const t = (v + 1) * 0.5,
        k = Math.min(n - 1, Math.max(0, Math.floor(t * n)))
      const p = frames[k].clone().lerp(frames[k + 1], t * n - k)
      p[across] += u * width(p)
      return p
    })
  }
  for (const front of [false, true]) {
    const Z = front ? 0.207 : -0.148,
      H = front ? 0.333 : 0.255
    const half = [
      [0.237, 0.012, front ? 0.295 : -0.248],
      [0.211, H - 0.091, Z + (front ? 0.02 : -0.024)],
      [0.196, H - 0.04, Z],
      [0.164, H - 0.009, Z],
      [0.115, H, Z],
    ]
    bend(
      [
        ...half,
        [0, H, Z],
        ...half
          .slice()
          .reverse()
          .map(([x, y, z]) => [-x, y, z]),
      ],
      (p) => 0.021 + (0.024 * p.y) / H,
      0.01,
      'z',
    )
  }
  bend(
    [
      [0, 0.574, -0.302],
      [0, 0.492, -0.276],
      [0, 0.389, -0.29],
      [0, 0.319, -0.282],
      [0, 0.281, -0.245],
      [0, 0.275, -0.148],
      [0, 0.282, -0.06],
      [0, 0.329, 0.075],
      [0, 0.353, 0.207],
      [0, 0.353, 0.244],
    ],
    (p) => 0.051 + 0.009 * Math.sin(p.y * 21),
    0.01,
    'x',
  )
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) {
      a.cyl(
        0.237 * s,
        0.007,
        t > 0 ? 0.295 : -0.248,
        0.011,
        0.014,
        0x242423,
        metal,
      )
      const front = t > 0
      a.cyl(
        0.119 * s,
        front ? 0.354 : 0.285,
        front ? 0.207 : -0.117,
        0.024,
        front ? 0.028 : 0.042,
        0x202021,
        metal,
      )
    }
    a.cyl(
      0.031 * s,
      0.548,
      -0.277,
      0.022,
      0.021,
      0x232124,
      metal,
      [1.25, 0, 0],
      0.022,
      24,
    )
    a.cyl(
      0.031 * s,
      0.551,
      -0.306,
      0.006,
      0.004,
      0x99958c,
      metal,
      [1.25, 0, 0],
      0.006,
      16,
    )
  }
  for (const Z of [-0.148, 0.181, 0.223])
    a.cyl(0, Z < 0 ? 0.244 : 0.322, Z, 0.006, 0.004, 0x88877e, metal)
  a.base = base
  // Rotated footprint includes the splayed front feet.
  block(x + 0.0225 * scale, z + 0.006 * scale, 0.697 * scale, 0.626 * scale, 0.03, 0.03 + 0.682 * scale)
}
