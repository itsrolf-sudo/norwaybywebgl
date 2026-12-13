import * as T from 'three'
import { block } from './geo.js'
import { rand } from './main.js'

const { abs, cos, sin, exp, PI, hypot } = Math
const bell = (x) => exp(-x * x)
const spacing = 0.39
// Closed section curves in metres, running over the crown towards the front.
// Closely spaced controls describe the turned edges and pinched seat junction.
const seat = [
  [0.16, -0.323],
  [0.324, -0.319],
  [0.396, -0.285],
  [0.419, -0.222],
  [0.43, -0.139],
  [0.435, -0.057],
  [0.435, 0.005],
  [0.434, 0.053],
  [0.434, 0.086],
  [0.434, 0.104],
  [0.434, 0.112],
  [0.434, 0.12],
  [0.434, 0.138],
  [0.435, 0.17],
  [0.436, 0.24],
  [0.434, 0.314],
  [0.427, 0.386],
  [0.414, 0.448],
  [0.39, 0.493],
  [0.358, 0.521],
  [0.319, 0.538],
  [0.27, 0.545],
  [0.22, 0.544],
  [0.168, 0.541],
  [0.138, 0.536],
  [0.12, 0.528],
  [0.115, 0.509],
  [0.113, 0.41],
  [0.112, 0.17],
  [0.112, -0.09],
  [0.117, -0.26],
  [0.129, -0.305],
]
const back = [
  [0.107, -0.505],
  [0.242, -0.525],
  [0.457, -0.529],
  [0.65, -0.525],
  [0.729, -0.515],
  [0.772, -0.495],
  [0.793, -0.463],
  [0.801, -0.427],
  [0.802, -0.387],
  [0.797, -0.345],
  [0.784, -0.307],
  [0.761, -0.273],
  [0.724, -0.247],
  [0.673, -0.226],
  [0.609, -0.208],
  [0.546, -0.195],
  [0.487, -0.188],
  [0.446, -0.19],
  [0.408, -0.21],
  [0.362, -0.247],
  [0.252, -0.273],
  [0.142, -0.279],
  [0.106, -0.332],
  [0.099, -0.429],
]
const arm = [
  [0.079, -0.14],
  [0.154, -0.158],
  [0.338, -0.164],
  [0.565, -0.163],
  [0.688, -0.156],
  [0.745, -0.145],
  [0.775, -0.124],
  [0.791, -0.092],
  [0.796, -0.047],
  [0.795, 0.008],
  [0.79, 0.055],
  [0.777, 0.092],
  [0.749, 0.12],
  [0.704, 0.14],
  [0.638, 0.151],
  [0.552, 0.165],
  [0.469, 0.174],
  [0.422, 0.169],
  [0.377, 0.151],
  [0.309, 0.136],
  [0.165, 0.128],
  [0.08, 0.118],
  [0.042, 0.087],
  [0.029, 0.039],
  [0.028, -0.038],
  [0.039, -0.101],
]
const plinth = [
  [0.064, -0.515],
  [0.096, -0.509],
  [0.108, -0.482],
  [0.114, -0.36],
  [0.114, 0.21],
  [0.114, 0.46],
  [0.115, 0.508],
  [0.111, 0.527],
  [0.098, 0.535],
  [0.072, 0.533],
  [0.047, 0.515],
  [0.034, 0.494],
  [0.024, 0.456],
  [0.022, 0.284],
  [0.022, -0.302],
  [0.025, -0.455],
  [0.033, -0.493],
]

// Sweep a padded section along a nonuniform grid. Only the seam valleys
// and the rolled ends need dense sampling. The same arclength coordinates
// drive the woven material and the topstitching, even around the front roll.
function upholstery(a, profile, half, radius, id, x = 0, z = 0, turn = 0) {
  const pos = [],
    tex = [],
    idx = [],
    weights = []
  const count = profile.length
  let length = 0
  const outline = profile.map(([y, d], i) => {
    const [py, pd] = profile[(i + count - 1) % count],
      [ny, nd] = profile[(i + 1) % count]
    const mag = hypot(nd - pd, ny - py)
    if (i) length += hypot(y - py, d - pd)
    return { y, d, sy: (nd - pd) / mag, sd: (py - ny) / mag, v: length }
  })
  length += hypot(profile[0][0] - profile[count - 1][0], profile[0][1] - profile[count - 1][1])
  const rows = []
  const edge = half - radius
  const seams = id === 43 ? 3 : id === 44 ? 2 : 0
  if (id < 46) {
    for (let n = -seams; n <= seams; n++) {
      for (const q of [
        -0.195, -0.126, -0.073, -0.041, -0.022, -0.011, -0.004, 0, 0.004, 0.011, 0.022, 0.041, 0.073, 0.126,
      ]) {
        const u = n * spacing + q
        if (abs(u) < edge - 0.008) rows.push(u)
      }
    }
  }
  // Fill broad panels uniformly, then bevel both ends.
  rows.push(-edge, edge)
  rows.sort((u, v) => u - v)
  const rings = []
  for (let i = 0; i < rows.length; i++) {
    const u = rows[i],
      next = rows[i + 1]
    rings.push([u, 0])
    const steps = next === undefined ? 0 : Math.ceil((next - u) / 0.072)
    for (let k = 1; k < steps; k++) rings.push([u + ((next - u) * k) / steps, 0])
  }
  for (let k = 1; k <= 6; k++) {
    const theta = (k * PI) / 12,
      u = edge + radius * sin(theta),
      inset = radius * (1 - cos(theta))
    rings.unshift([-u, inset])
    rings.push([u, inset])
  }
  const midY = id === 43 ? 0.265 : id === 46 ? 0.069 : 0.416
  const midD = id === 43 ? 0.11 : id === 44 ? -0.39 : 0
  const [height, depth] =
    id === 43 ? [0.163, 0.433] : id === 44 ? [0.35, 0.15] : id === 45 ? [0.38, 0.16] : [0.045, 0.522]
  const stride = count + 1
  for (const [u, inset] of rings) {
    const dist = id === 45 ? abs(u) : abs(u - spacing * Math.round(u / spacing))
    // The fabric travels around the roll, farther than the projected width.
    const clothU = inset === 0 ? u : Math.sign(u) * (edge + radius * Math.acos(1 - inset / radius))
    for (let j = 0; j <= count; j++) {
      const { y, d, sy, sd, v } = outline[j % count]
      const arc = (j === count ? length : v) - (id === 43 ? outline[10].v : 0)
      const channel = bell(dist / 0.042),
        pinch = bell(dist / 0.006)
      const across = id === 43 ? bell(arc / 0.048) : 0
      const weight = id === 46 ? 0 : id === 45 ? Math.max(0, Math.min(1, sy + sd + 0.22)) : 1
      const tuft = across * channel
      const crease = weight * (0.008 * channel + 0.004 * pinch + 0.009 * across + 0.018 * tuft)
      const crown = 0.0021 * cos(u * 8 + v * 5) + 0.0013 * sin(u * 17 - v * 9)
      const ripple = 0.0011 * sin(113 * v + 12 * u + sin(32 * u)) * channel
      const relief = (id === 46 ? 0 : crown + ripple) - crease
      // Contract the entire contour at each end so tight corners never fold.
      const ry = (y - midY) / height,
        rd = (d - midD) / depth
      pos.push(u, y + sy * relief - inset * ry, d + sd * relief - inset * rd)
      tex.push(clothU, 1 - arc)
      weights.push(1 - weight * (0.16 * channel + 0.24 * pinch + 0.13 * across + 0.17 * tuft))
      if (j < count && pos.length / 3 > stride) {
        const i = pos.length / 3 - 1 - stride
        idx.push(i, i + 1, i + stride, i + 1, i + 1 + stride, i + stride)
      }
    }
  }
  // Slightly convex side panels with their own fabric grain. Keep their UVs
  // separate from the wrap, without splitting the silhouette.
  const wrapEnd = pos.length / 3
  for (const side of [-1, 1]) {
    const start = side < 0 ? 0 : wrapEnd - stride
    const steps = id === 45 ? 10 : 5
    for (let k = 0; k <= steps; k++) {
      const t = 1 - k / steps
      for (let j = 0; j <= count; j++) {
        const i = 3 * (start + j)
        const y = midY + (pos[i + 1] - midY) * t,
          d = midD + (pos[i + 2] - midD) * t
        pos.push(side * (half + (id === 46 ? 0.002 : 0.009) * (1 - t * t)), y, d)
        tex.push(d, 1 - y)
        weights.push(1)
        if (k && j < count) {
          const b = pos.length / 3 - 1 - stride
          const l = b + (side < 0 ? 1 : 0),
            r = b + (side < 0 ? 0 : 1)
          idx.push(l, r, l + stride)
          if (k < steps) idx.push(r, r + stride, l + stride)
        }
      }
    }
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new T.Float32BufferAttribute(tex, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  const normal = g.attributes.normal
  for (let i = 0; i < wrapEnd; i += stride) {
    const n = new T.Vector3()
      .fromBufferAttribute(normal, i)
      .add(new T.Vector3().fromBufferAttribute(normal, i + count))
      .normalize()
    for (const j of [i, i + count]) normal.setXYZ(j, n.x, n.y, n.z)
  }
  const offset = a.a.length
  a.put(g, x, 0, z, 1, 1, 1, 0x245b49, id, [0, turn, 0], (_, __, i) => weights[i])
  // The end panels use the same plain cloth as the plinth.
  for (let k = offset + 4 * wrapEnd + 3; k < a.a.length; k += 4) a.a[k] = 46
}

export function bonsaiSofa(batch) {
  // Preserve all subsequent decor and textile variations from the old seat.
  for (let i = 0; i < 134; i++) rand()
  const a = Object.create(batch)
  a.uvShift = 0
  const x = 2.487,
    z = -3.48
  a.base = batch.base.clone().multiply(new T.Matrix4().makeRotationY(-PI / 2).setPosition(x, 0.03, z))
  upholstery(a, plinth, 1.427, 0.023, 46)
  upholstery(a, seat, 1.436, 0.053, 43)
  upholstery(a, back, 1.204, 0.045, 44)
  for (const side of [-1, 1]) upholstery(a, arm, 0.45, 0.058, 45, side * 1.307, -0.082, (-side * PI) / 2)
  // Dark recessed foot sits on the rug, inside its edge.
  a.box(0, 0.012, 0.032, 2.692, 0.028, 0.765, 0x171512, 1, null, 0.008)
  block(x, z, 1.08, 2.951, 0, 0.835)
}
