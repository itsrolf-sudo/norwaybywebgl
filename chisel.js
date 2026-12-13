import * as T from 'three'
import { block } from './geo.js'
import { rand } from './main.js'

const V = (x, y, z) => new T.Vector3(x, y, z)
const { abs, sqrt, sin, cos, sign } = Math

// Both faces and the routed perimeter share vertices. The cut follows
// the sheet normal, so thickness stays constant through the waterfall.
function blank(nx, ny, thickness, shape, grain) {
  const positions = [],
    tex = [],
    depth = [],
    index = [],
    outline = []
  const row = nx + 1,
    count = row * (ny + 1),
    h = thickness / 2
  const bevel = Math.min(0.0022, h * 0.5)
  function vertex(i, j, offset, extra = 0) {
    // Sample the curves more closely near the corners and the front lip.
    const sample = (t) => (nx < 10 ? t : t * (1.26 - 0.26 * t * t))
    const u = sample((2 * i) / nx - 1),
      v = sample((2 * j) / ny - 1)
    const p = shape(u, v)
    // Stay inside the trimmed sheet. At a rounded corner the two
    // derivatives become parallel if evaluated on the exact boundary.
    const tangent = shape(Math.min(1, u + 0.002), v)
      .sub(shape(Math.max(-1, u - 0.002), v))
      .normalize()
    const along = shape(u, Math.min(1, v + 0.002))
      .sub(shape(u, Math.max(-1, v - 0.002)))
      .normalize()
    const normal = V().crossVectors(tangent, along).normalize()
    const rim = V()
    if (abs(u) === 1) rim.addScaledVector(V().crossVectors(along, normal), u)
    if (abs(v) === 1) rim.addScaledVector(V().crossVectors(normal, tangent), v)
    rim.normalize()
    const [s, t] = grain(p, u, v)
    tex.push(s, 1 - t)
    depth.push(0.5 + (0.5 * offset) / h)
    p.addScaledVector(normal, offset).addScaledVector(rim, extra)
    positions.push(p.x, p.y, p.z)
    return depth.length - 1
  }
  for (const side of [1, -1]) {
    for (let j = 0; j <= ny; j++)
      for (let i = 0; i <= nx; i++) {
        const k = vertex(i, j, side * h)
        if (i && j) {
          const face = [k - row - 1, k - row, k, k, k - 1, k - row - 1]
          index.push(...(side === 1 ? face : face.reverse()))
        }
      }
  }
  for (let i = 0; i < nx; i++) outline.push(i)
  for (let j = 0; j < ny; j++) outline.push(nx + j * row)
  for (let i = 0; i < nx; i++) outline.push(count - 1 - i)
  for (let j = ny; j > 0; j--) outline.push(j * row)
  let previous = outline
  for (const [d, r] of [
    [h - 0.293 * bevel, 0.707 * bevel],
    [h - bevel, bevel],
    [-h + bevel, bevel],
    [-h + 0.293 * bevel, 0.707 * bevel],
    [-h, 0],
  ]) {
    const ring = outline.map((k) => (r ? vertex(k % row, Math.floor(k / row), d, r) : k + count))
    previous.forEach((k, i) => {
      const next = (i + 1) % ring.length
      index.push(k, ring[i], ring[next], k, ring[next], previous[next])
    })
    previous = ring
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return { g, depth }
}

// Ease the corners independently of the crown and the bent leading edge.
function corner(u, v, radius) {
  const x = Math.max(0, abs(u) - 1 + radius),
    y = Math.max(0, abs(v) - 1 + radius)
  const f = 1 / (2 * radius * radius)
  return [u - sign(u) * x * (1 - sqrt(1 - f * y * y)), v - sign(v) * y * (1 - sqrt(1 - f * x * x))]
}

export function chisel(batch, x, z, yaw) {
  const base = batch.base
  const scale = 1.45
  const floor = -0.0015
  batch.base = base.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, floor, z)).scale(V(scale, scale, scale))
  let cuts = 0
  function fit(part, shade) {
    const { g, depth } = part
    const start = batch.a.length
    batch.put(g, 0, 0, 0, 1, 1, 1, 0xffffff, 35)
    // Per-vertex veneer depth, stain density and grain offset. A single
    // shader and existing normal map serve all ten members.
    for (let i = 0; i < depth.length; i++) {
      const k = start + 4 * i
      batch.a[k] = depth[i]
      batch.a[k + 1] = shade
      batch.a[k + 2] = cuts * 0.137
    }
    cuts++
  }
  const backZ = (x, y) => -0.154 - 0.435 * (y - 0.33) + 0.041 * (x / 0.3) ** 2
  const seatY = (x, z) => {
    const f = (z + 0.154) / 0.493
    const rise = f * f * (3 - 2 * f)
    return 0.327 + 0.066 * rise + 0.021 * (x / 0.313) ** 2 - 0.034 * Math.max(0, (f - 0.72) / 0.28) ** 2
  }
  fit(
    blank(
      18,
      14,
      0.0105,
      (u, v) => {
        const [s, t] = corner(u, v, v > 0 ? 0.33 : 0.16)
        const x = s * (0.286 - 0.014 * t)
        const y = 0.483 + 0.197 * t + 0.006 * (1 - s * s)
        return V(x, y, backZ(x, y))
      },
      (p) => [p.x, 1.09 * p.y],
    ),
    1,
  )
  fit(
    blank(
      18,
      16,
      0.0105,
      (u, v) => {
        const [s, t] = corner(u, v, v > 0 ? 0.32 : 0.09)
        const x = s * (0.301 + 0.012 * t)
        const rear = backZ(x, seatY(x, -0.154)) + 0.003
        const z = rear + ((0.335 - rear) * (t + 1)) / 2
        return V(x, seatY(x, z), z)
      },
      (p) => [p.x, p.z],
    ),
    1.04,
  )

  // The rear blades are cut on a bias to carry the reclined shell.
  // The front pair flares in the opposite direction under the seat.
  for (const side of [-1, 1]) {
    for (const front of [false, true]) {
      const angle = side * (front ? 0.36 : -0.36)
      fit(
        blank(
          2,
          4,
          0.022,
          (u, v) => {
            const x = side * 0.187 + 0.061 * u * sin(angle)
            const z = (front ? 0.157 : -0.193) + 0.061 * u * cos(angle)
            const top = front ? seatY(x, z) - 0.005 : 0.33 + (backZ(x, 0.33) - z - 0.005) / 0.435
            return V(x, 0.0022 + ((top - 0.0044) * (v + 1)) / 2, z)
          },
          (p, u) => [u * 0.061, p.y],
        ),
        front ? 0.76 : 0.69,
      )
    }
    fit(
      blank(
        5,
        1,
        0.019,
        (u, v) => {
          const z = 0.149 * u + 0.009
          const x = side * 0.171
          const top = seatY(x, z) - 0.006
          return V(x, top - 0.045 * (1 - v), z)
        },
        (p) => [p.y, p.z],
      ),
      0.73,
    )
    fit(
      blank(
        4,
        1,
        0.018,
        (u, v) => {
          const x = 0.18 * u,
            z = side > 0 ? 0.155 : -0.129
          return V(x, seatY(x, z) - 0.007 - 0.04 * (1 - v), z)
        },
        (p) => [p.y, p.x],
      ),
      0.77,
    )
  }
  batch.base = base
  // Preserve the seeded decor after the former armchair and throw.
  for (let i = cuts; i < 123; i++) rand()
  const c = abs(cos(yaw)),
    s = abs(sin(yaw))
  block(x, z, scale * (0.63 * c + 0.65 * s), scale * (0.63 * s + 0.65 * c), floor, floor + scale * 0.699)
}
