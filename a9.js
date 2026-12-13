import { a9Scale } from './speaker-scale.js'
import * as T from 'three'
import { block } from './geo.js'

const V = (...v) => new T.Vector3(...v)
const { sin, cos, PI } = Math
const textile = 100,
  alloy = 101,
  shell = 102,
  grille = 103,
  oak = 104,
  rubber = 105
const white = 0xf4f3ee,
  seal = 0x211f1c

export function beoplay(batch) {
  const x = 4.06,
    z = -1.12,
    yaw = -2.18
  const a = Object.create(batch)
  a.panels = []
  a.uvShift = 0
  const stand = new T.Matrix4().makeRotationY(yaw).setPosition(x, -0.0015, z)
  stand.scale(V(a9Scale, a9Scale, a9Scale))
  const frame = batch.base.clone().multiply(stand)
  const tilt = new T.Matrix4().makeRotationX(-0.345).setPosition(0, 0.578, 0)
  a.base = frame.clone().multiply(tilt)

  // Continuous rings in the tilted baffle's XY plane. Move the rear
  // rings down to form the asymmetric motor housing around the sockets.
  function skin(profile, tint, material, count = 96) {
    const positions = [],
      indices = [],
      uv = []
    for (let row = 0; row < profile.length; row++) {
      const [rx, d, offset = 0, ry = rx] = profile[row]
      for (let i = 0; i < count; i++) {
        const t = (2 * PI * i) / count,
          u = rx * cos(t),
          v = ry * sin(t) + offset
        positions.push(u, v, d)
        uv.push(u, 1 - v)
        if (row) {
          const j = (row - 1) * count + i,
            k = (row - 1) * count + ((i + 1) % count)
          if (profile[row - 1][0]) indices.push(j, j + count, k)
          if (rx) indices.push(k, j + count, k + count)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(indices)
    g.computeVertexNormals()
    a.put(g, 0, 0, 0, 1, 1, 1, tint, material)
  }
  skin(
    [
      [0, 0.026],
      [0.105, 0.024],
      [0.212, 0.019],
      [0.298, 0.012],
      [0.33, 0.008],
      [0.34, 0.006],
      [0.344, 0.004],
      [0.345, 0.001],
    ],
    0xcacccf,
    textile,
  )
  skin(
    [
      [0.3449, 0.002],
      [0.348, 0],
      [0.348, -0.011],
    ],
    seal,
    rubber,
  )
  skin(
    [
      [0.3468, -0.003],
      [0.3477, -0.001],
      [0.3499, -0.001],
      [0.3505, -0.002],
      [0.3505, -0.011],
      [0.349, -0.013],
      [0.346, -0.013],
    ],
    0xbcbcbc,
    alloy,
  )
  skin(
    [
      [0.349, -0.012],
      [0.347, -0.015],
      [0.345, -0.017],
    ],
    seal,
    rubber,
  )
  const edge = [0.194, -0.125, -0.153, 0.157],
    hub = [0.124, -0.155, -0.153, 0.105]
  skin(
    [
      [0.347, -0.014],
      [0.344, -0.026],
      [0.336, -0.04, -0.005],
      [0.316, -0.058, -0.03, 0.303],
      [0.285, -0.076, -0.065, 0.264],
      [0.251, -0.093, -0.103, 0.217],
      [0.214, -0.112, -0.138, 0.174],
      edge,
    ],
    white,
    shell,
  )
  skin([edge, [0.174, -0.138, -0.153, 0.142], [0.149, -0.149, -0.153, 0.123], hub], white, grille)
  skin([hub, [0.112, -0.157, -0.153, 0.096], [0, -0.157, -0.153]], white, shell)
  // Inset service panel and cable notch, below the centre leg.
  skin(
    [
      [0.058, -0.157, -0.201, 0.039],
      [0.057, -0.158, -0.201, 0.038],
      [0, -0.158, -0.201],
    ],
    0xb0aea7,
    rubber,
    48,
  )
  skin(
    [
      [0.056, -0.158, -0.201, 0.037],
      [0.055, -0.159, -0.201, 0.036],
      [0, -0.159, -0.201],
    ],
    white,
    shell,
    48,
  )
  a.box(0, -0.165, -0.159, 0.035, 0.006, 0.002, seal, rubber, null, 0.001)

  a.base = frame
  for (const s of [-1, 0, 1]) {
    const foot = V(0.274 * s, 0, s ? -0.066 : -0.403)
    const socket = V(0.082 * s, s ? -0.17 : -0.104, -0.157).applyMatrix4(tilt)
    const axis = socket.clone().sub(foot).normalize()
    const at = (d) => socket.clone().addScaledVector(axis, d)
    const start = foot.clone().addScaledVector(axis, 0.012)
    // Continue the oak into the housing. The shell shader follows the
    // dowel axes to recess the socket rims even on the oblique front pair.
    a.rod(
      start,
      at(s ? 0.116 : 0.054),
      0.0108,
      s === 0 ? 0xdcb487 : s < 0 ? 0xe4bb8b : 0xe2b989,
      oak,
      0.021,
      24,
    )
    a.rod(foot.clone().addScaledVector(axis, 0.008), start, 0.01, seal, rubber, 0.0108, 16)
    a.cyl(foot.x, 0.0037, foot.z, 0.0087, 0.0074, seal, rubber, null, 0.0095, 16)
    // One small collision footprint per leg keeps the surrounding aisle clear.
    const p = foot
      .clone()
      .lerp(V(0, 0, -0.045), 0.36)
      .applyMatrix4(stand)
    block(p.x, p.z, 0.32 * a9Scale, 0.31 * a9Scale, 0, 0.91 * a9Scale)
  }
}
