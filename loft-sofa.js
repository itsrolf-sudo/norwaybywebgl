import * as T from 'three'
import { Batch, block, cabinFrame, clamp } from './geo.js'
import { V } from './main.js'

const { sin, cos, abs, exp, PI, sqrt } = Math
const X = -0.65,
  Y = 3.151,
  Z = -9.375
const linen = 0xd9c3a6,
  wool = 0xffecd2
const bell = (x) => exp(-x * x)

// Map a regular grid to a radiused box with a slight crown between seams.
// Keep the grid denser at turned edges and the nap continuous around them.
function upholstered(b, w, h, d, r, x, y, z, kind, color, turn) {
  const pillow = kind === 'pillow',
    seat = kind === 'seat'
  const g = new T.BoxGeometry(2, 2, 2, pillow ? 14 : 10, pillow ? 14 : 10, 10)
  const { position: p, normal: n, uv } = g.attributes
  const local = V(),
    core = V(),
    half = V(w / 2, h / 2, d / 2)
  const inset = half.clone().subScalar(r)
  for (let i = 0; i < p.count; i++) {
    const u = sin(PI * 0.5 * p.getX(i)),
      v = sin(PI * 0.5 * p.getY(i)),
      t = sin(PI * 0.5 * p.getZ(i))
    local.set(u, v, t).multiply(half)
    core.copy(local)
    for (const k of ['x', 'y', 'z']) core[k] = clamp(local[k], -inset[k], inset[k])
    local.sub(core).normalize().multiplyScalar(r).add(core)
    const crown = (1 - u * u) * (1 - t * t)
    if (pillow) {
      const pinch = (1 - u * u) * (1 - v * v)
      const crease =
        bell(8 * (v + 0.53 + 0.19 * u)) * u ** 6 + 0.54 * bell(12 * (u - 0.56 - 0.23 * v)) * v ** 6
      local.z += t * (0.086 * pinch - 0.025 * crease + 0.004 * sin(12 * u + v * 3) * v ** 6)
      local.x *= 1 + 0.066 * v * v - 0.047 * (1 - t * t) * (1 - v * v)
      local.x += Math.sign(x) * 0.052 * v
      local.y += 0.041 * u * u * v + 0.009 * sin(u * 4 + 0.3) * v ** 4
    } else {
      local.y += Math.max(v, 0) * crown * (seat ? 0.036 : 0.017)
      local.x += 0.009 * u * (1 - v * v) * (1 - t * t)
      local.z += 0.012 * t * (1 - u * u) * (1 - v * v)
      if (seat) local.z -= 0.0025 * bell((local.y - 0.104) * 280) * Math.max(0, t)
    }
    p.setXYZ(i, local.x, local.y, local.z)
    const vertical = abs(n.getY(i)) < 0.5
    uv.setXY(
      i,
      (abs(n.getX(i)) > 0.5 ? local.z : local.x) + x,
      1 - (vertical ? local.y - (seat ? 0.104 : 0) : local.z + 0.64),
    )
  }
  g.computeVertexNormals()
  b.put(g, x, y, z, 1, 1, 1, color, seat ? 43 : 46, turn)
}

function throwBlanket(b) {
  // Paired hem paths turn the throw from the front lip across the seat,
  // up the inner arm, then down the outside. The shorter hem falls first.
  const paths = [
    [
      [0.047, 0.263, 0.544],
      [0.064, 0.31, 0.54],
      [0.083, 0.385, 0.521],
      [0.119, 0.451, 0.455],
      [0.19, 0.47, 0.307],
      [0.32, 0.476, 0.145],
      [0.52, 0.472, 0.064],
      [0.754, 0.469, 0.019],
      [0.913, 0.459, -0.008],
      [0.946, 0.492, -0.018],
      [0.959, 0.621, -0.036],
      [0.982, 0.692, -0.042],
      [1.045, 0.733, -0.048],
      [1.162, 0.733, -0.055],
      [1.241, 0.706, -0.061],
      [1.28, 0.618, -0.078],
      [1.294, 0.428, -0.11],
    ],
    [
      [0.595, 0.082, 0.538],
      [0.606, 0.151, 0.533],
      [0.638, 0.345, 0.524],
      [0.694, 0.431, 0.473],
      [0.747, 0.462, 0.438],
      [0.815, 0.467, 0.411],
      [0.874, 0.463, 0.392],
      [0.92, 0.458, 0.382],
      [0.944, 0.453, 0.369],
      [0.964, 0.492, 0.362],
      [0.972, 0.611, 0.356],
      [0.995, 0.683, 0.349],
      [1.056, 0.725, 0.346],
      [1.16, 0.726, 0.34],
      [1.242, 0.69, 0.328],
      [1.285, 0.605, 0.316],
      [1.299, 0.304, 0.279],
    ],
  ].map((path) => new T.CatmullRomCurve3(path.map((q) => V(...q))))
  const cols = 52,
    rows = 64,
    g = new T.PlaneGeometry(1, 1, cols, rows)
  const { position: p, uv } = g.attributes
  const arc = new Float32Array(cols + 1),
    last = Array.from({ length: cols + 1 }, () => V())
  for (let j = 0; j <= rows; j++) {
    const t = j / rows,
      left = paths[0].getPoint(t),
      right = paths[1].getPoint(t)
    for (let i = 0; i <= cols; i++) {
      const u = i / cols,
        k = j * (cols + 1) + i
      const q = left.clone().lerp(right, u)
      const wave = u + 0.04 * sin(t * 8 + u * 4) + 0.024 * sin(t * 14)
      const fold =
        0.046 * bell((wave - 0.29) * 16) +
        0.037 * bell((wave - 0.69) * 18) +
        0.012 * bell((wave - 0.5) * 20) +
        0.0045 * (1 + sin(50 * u + 8 * t)) +
        0.009 * (u ** 16 + (1 - u) ** 16)
      const a = (clamp((t - 0.103) * 10) * PI) / 2,
        bend = clamp((t - 0.49) * 8) - clamp((t - 0.654) * 7)
      const outer = clamp((t - 0.846) * 9)
      q.z += cos(a) * fold
      q.y += sin(a) * (1 - bend) * (1 - outer) * fold - 0.012 * bell(t * 15) * sin(PI * u)
      q.x += (outer - bend) * fold
      // Settle against the rolled arm and tuck the outer turn against its side.
      q.y -= 0.019 * clamp((t - 0.61) * 9) * (1 - outer)
      q.x -= 0.026 * clamp((t - 0.84) * 10)
      q.y -= 0.011 * bell((t - 0.32) * 6) * u
      // Clear the crowned seat at the trough between the first two folds.
      q.y += 0.008 * bell((t - 0.365) * 10) * bell((u - 0.16) * 6)
      if (j) arc[i] += q.distanceTo(last[i])
      last[i].copy(q)
      p.setXYZ(k, q.x, q.y, q.z)
      uv.setXY(k, u * 0.57, 1 - arc[i])
    }
  }
  // Plane rows run up from the front hem, opposite to PlaneGeometry.
  const indices = g.index.array
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i]
    indices[i] = indices[i + 1]
    indices[i + 1] = a
  }
  g.computeVertexNormals()
  b.put(g, 0, 0, 0, 1, 1, 1, wool, 46)
  // A coarse underside closes the folds seen from below the hem.
  const underside = new T.PlaneGeometry(1, 1, cols / 2, rows / 2)
  for (let j = 0; j <= rows / 2; j++)
    for (let i = 0; i <= cols / 2; i++) {
      const k = 2 * j * (cols + 1) + 2 * i
      const q = V()
        .fromBufferAttribute(p, k)
        .addScaledVector(V().fromBufferAttribute(g.attributes.normal, k), -0.012)
      underside.attributes.position.setXYZ(j * (cols / 2 + 1) + i, q.x, q.y, q.z)
    }
  underside.computeVertexNormals()
  b.put(underside, 0, 0, 0, 1, 1, 1, 0xb39e87, 46)
  // Narrow rolled selvage and individually drooping twisted ends.
  function cord(points, r, segments) {
    const tube = new T.TubeGeometry(new T.CatmullRomCurve3(points), segments, r, 5, false)
    b.put(tube, 0, 0, 0, 1, 1, 1, 0xead6ba, 46)
  }
  for (const i of [0, cols])
    cord(
      Array.from({ length: rows + 1 }, (_, j) => {
        const k = j * (cols + 1) + i
        return V()
          .fromBufferAttribute(p, k)
          .addScaledVector(V().fromBufferAttribute(g.attributes.normal, k), -0.008)
      }),
      0.012,
      rows,
    )
  for (const j of [0, rows])
    cord(
      Array.from({ length: cols + 1 }, (_, i) => V().fromBufferAttribute(p, j * (cols + 1) + i)),
      0.007,
      cols,
    )
  for (let i = 0; i <= 40; i++) {
    const k = (cols * i) / 40
    const q = V()
      .fromBufferAttribute(p, Math.floor(k))
      .lerp(V().fromBufferAttribute(p, Math.ceil(k)), k % 1)
    const len = Math.min(q.y - 0.005, 0.088 + 0.009 * sin(i * 13))
    cord(
      [
        q,
        q.clone().add(V(-0.003, -0.034, 0.007)),
        q.clone().add(V(-0.01 + 0.006 * sin(i * 7), -len, 0.012 + 0.009 * cos(i * 2))),
      ],
      0.0045,
      4,
    )
  }
}

export function loftSofa(material) {
  const b = new Batch()
  b.uvShift = 0
  b.panels = []
  for (const s of [-1, 1]) {
    upholstered(b, 0.978, 0.408, 0.775, 0.075, s * 0.49, 0.234, 0.112, 'seat', linen)
    upholstered(b, 0.978, 0.666, 0.265, 0.062, s * 0.49, 0.363, -0.372, 'back', 0xcdb79c, [-0.052, 0, 0])
    upholstered(b, 0.27, 0.66, 0.992, 0.091, s * 1.113, 0.361, 0, 'arm', linen)
    upholstered(
      b,
      0.49,
      0.434,
      0.137,
      0.05,
      s * 0.674,
      s > 0 ? 0.65 : 0.673,
      s > 0 ? -0.109 : -0.081,
      'pillow',
      s > 0 ? 0xc6b091 : 0xd4bea2,
      [-0.291, s * 0.13, s * (s > 0 ? 0.085 : 0.034)],
    )
    for (const t of [-1, 1]) {
      const bottom = t < 0 ? -0.023 : -0.002
      b.cyl(s * 1.055, (0.052 + bottom) / 2, t * 0.379, 0.044, 0.052 - bottom, 0x211911, 1, null, 0.044, 12)
    }
  }
  throwBlanket(b)
  const g = b.geo(),
    { position, normal, surface } = g.attributes
  const baked = new T.BufferAttribute(new Float32Array(position.count * 3), 3)
  const circuit = new T.BufferAttribute(new Uint8Array(position.count), 1)
  const n = V(),
    p = V()
  // Static visibility at cushion junctions and falloff from the existing
  // loft lamps. Keep the same per-vertex circuit decoding as the cabin.
  for (let i = 0; i < position.count; i++) {
    p.fromBufferAttribute(position, i)
    n.fromBufferAttribute(normal, i)
    const { x, y, z } = p
    const seat = surface.getW(i) === 43
    let ao = 0.93 - 0.44 * exp(-Math.max(0, y) * 12)
    if (seat) {
      ao *= 1 - 0.57 * exp(-abs(x) * 64) - 0.37 * exp(-abs(abs(x) - 0.98) * 41)
      ao *= 1 - 0.48 * bell((abs(x) - 0.68) * 3.8) * bell((z + 0.1) * 6)
      if (x > 0) ao *= 1 - 0.51 * bell((x - 0.6 + 0.52 * z) * 3.5) * bell((z - 0.24) * 2)
    }
    if (seat || (abs(x) > 0.99 && surface.getX(i) < 0.75)) {
      const shade = seat
        ? 1 -
          0.31 * bell((abs(x) - 0.7) * 4) * bell((z + 0.08) * 7) -
          0.22 * bell((x - 0.6 + 0.55 * z) * 4) * bell((z - 0.24) * 2)
        : 1 - 0.29 * bell((x - 1.1) * 6) * bell((z - 0.15) * 3.8)
      for (let c = 0; c < 3; c++) surface.array[4 * i + c] *= shade
    }
    const light = (dx, dy, dz) => {
      const d = dx * dx + dy * dy + dz * dz
      return (0.13 + 0.87 * Math.max(0, (dx * n.x + dy * n.y + dz * n.z) / sqrt(d))) / (1 + d)
    }
    const fill = 0.18 + 0.2 * light(3.62 - x, 1.12 - y, 0.875 - z)
    const switched = 1.38 * light(-1.24 - x, 1.83 - y, 1.065 - z)
    baked.setXYZ(i, sqrt(((fill + switched) * ao) / 6), 0.019, sqrt(ao))
    circuit.setX(i, 16 * Math.round((15 * switched) / (switched + fill)))
  }
  g.setAttribute('baked', baked)
  g.setAttribute('circuit', circuit)
  const sofa = new T.Mesh(g, material)
  sofa.name = 'Loft wool sofa'
  sofa.applyMatrix4(cabinFrame.clone().multiply(new T.Matrix4().makeTranslation(X, Y, Z)))
  sofa.renderOrder = -1
  block(X, Z + 0.015, 2.55, 1.04, 3.125, 4.08, 0.153)
  return sofa
}
