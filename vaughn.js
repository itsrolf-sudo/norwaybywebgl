import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { block } from './geo.js'

export const placements = [
  [-6.876, 1.722, 1.071],
  [-3.19, 1.319, -0.732],
  [-1.826, 2.076, -1.189],
]
const { sin, cos, abs, PI } = Math

// Build the joinery once. Static batching lets each copy retain its own baked
// illumination while sharing the deck's shader, textures and shadow pass.
export function patioChairs(batch) {
  const parts = []
  const blanks = new Map()
  function plank(x, y, z, w, h, d, angle = 0, tone = 0xdba269, bevel = 0.003) {
    const key = [w, h, d, bevel].join()
    if (!blanks.has(key)) blanks.set(key, new RoundedBoxGeometry(w, h, d, 1, bevel))
    parts.push([blanks.get(key), x, y, z, tone, [angle, 0, 0], [w, h, d].indexOf(Math.max(w, h, d))])
  }
  // Side elevations are cut to a flat foot rather than burying a tilted
  // rectangular end in the deck. Local profile axes are depth and height.
  function cheek(x, outline, thick, slant, tone) {
    const shape = new T.Shape(outline.map((p) => new T.Vector2(...p)))
    const g = new T.ExtrudeGeometry(shape, {
      depth: thick - 0.004,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 2,
    })
    g.translate(0, 0, -(thick - 0.004) / 2).rotateY(-PI / 2)
    parts.push([g, x, 0, 0, tone, null, 2, slant])
  }
  const pitch = -Math.atan(0.22),
    recline = -Math.atan(0.407)
  for (const side of [-1, 1]) {
    // Bookmatched halves with a drainage gap down the centre.
    plank(
      0.153 * side,
      0.306 + 0.22 * 0.123,
      0.123,
      0.293,
      0.031,
      0.598,
      pitch,
      side < 0 ? 0xe0a56b : 0xdba16a,
      0.004,
    )
    plank(0.153 * side, 0.598, -0.322, 0.292, 0.724, 0.03, recline, side < 0 ? 0xd69c61 : 0xe2aa72, 0.004)
    // Front uprights are two interlocking flat boards with a T section.
    plank(side * 0.329, 0.284, 0.304, 0.043, 0.568, 0.115, 0, 0xcc9156)
    plank(side * 0.365, 0.284, 0.324, 0.029, 0.568, 0.112, 0, 0xd99d60)
    plank(side * 0.372, 0.584, 0.01, 0.136, 0.032, 0.84, 0, 0xdda368, 0.004)
    cheek(
      side * 0.326,
      [
        [-0.397, 0.565],
        [-0.279, 0.565],
        [-0.343, 0.459],
        [-0.397, 0.459],
      ],
      0.042,
      0,
      0xc78c50,
    )
    cheek(
      side * 0.265,
      [
        [-0.523, 0.002],
        [-0.414, 0.002],
        [0.334, 0.244],
        [0.334, 0.36],
        [-0.177, 0.248],
        [-0.216, 0.225],
      ],
      0.05,
      0.32,
      0xcf9359,
    )
    // Inset end-grain plugs over the apron fasteners.
    const peg = new T.CylinderGeometry(0.005, 0.005, 0.002, 14)
    for (const y of [0.281, 0.336]) parts.push([peg, side * 0.265, y, 0.395, 0xbd8246, [PI / 2, 0, 0], 1])
  }
  plank(0, 0.31, 0.373, 0.603, 0.094, 0.043, 0, 0xd49759)
  plank(0, 0.208, -0.15, 0.507, 0.088, 0.045, pitch, 0xbd8148)
  plank(0, 0.509, -0.323, 0.61, 0.095, 0.046, recline, 0xc98e54)
  // Unwrap in metres along the grain, including end grain on crosscuts.
  for (const [g, , , , , , axis, slope = 0] of parts) {
    if (g.userData.mapped) continue
    g.userData.mapped = true
    const { position: p, normal: n, uv } = g.attributes
    for (let i = 0; i < p.count; i++) {
      const dir = (axis + 1) % 3,
        other = (axis + 2) % 3
      const end = abs(n.getComponent(i, axis)) > 0.93
      const u = p.getComponent(i, abs(n.getComponent(i, dir)) > 0.7 ? other : dir)
      const along = p.getComponent(i, axis)
      uv.setXY(i, u - (axis === 2 ? slope * along : 0), end ? p.getComponent(i, other) : along)
    }
  }
  const first = batch.p.length / 3,
    start = batch.i.length,
    frames = []
  const a = Object.create(batch)
  a.uvShift = 0
  for (const [k, [x, z, yaw]] of placements.entries()) {
    a.base = batch.base.clone().multiply(new T.Matrix4().makeRotationY(yaw).setPosition(x, -0.0015, z))
    frames.push(a.base)
    for (const [j, [g, px, py, pz, color, rot]] of parts.entries()) {
      const start = a.u.length
      a.put(g, px, py, pz, 1, 1, 1, color, 60, rot)
      for (let i = start; i < a.u.length; i += 2) {
        a.u[i] += j * 0.317 + k * 0.491
        a.u[i + 1] += j * 0.713 + k * 0.267
      }
    }
    block(
      x,
      z,
      0.88 * abs(cos(yaw)) + 0.96 * abs(sin(yaw)),
      0.88 * abs(sin(yaw)) + 0.96 * abs(cos(yaw)),
      0,
      0.94,
    )
  }

  const end = batch.i.length,
    count = (batch.p.length / 3 - first) / frames.length
  // The light baker needs all three meshes. At runtime use one index range,
  // selecting the corresponding irradiance stream for each instance.
  return function instance(mesh, rest) {
    const g = new T.BufferGeometry()
    const src = mesh.geometry.attributes
    for (const key of ['position', 'normal', 'surface', 'uv', 'baked']) {
      const { array, itemSize: n } = src[key]
      g.setAttribute(key, new T.BufferAttribute(array.slice(first * n, (first + count) * n), n))
    }
    for (let i = 1; i < frames.length; i++) {
      const offset = (first + i * count) * 3
      g.setAttribute('baked' + i, new T.BufferAttribute(src.baked.array.slice(offset, offset + count * 3), 3))
    }
    const indices = rest.subarray(start, start + (end - start) / frames.length)
    g.setIndex(Array.from(indices, (n) => n - first))
    const chairs = new T.InstancedMesh(g, mesh.material, frames.length)
    const inverse = frames[0].clone().invert()
    frames.forEach((frame, i) => chairs.setMatrixAt(i, frame.clone().multiply(inverse)))
    chairs.renderOrder = mesh.renderOrder
    mesh.parent.add(chairs)
    rest.copyWithin(start, end)
    return rest.subarray(0, rest.length - (end - start))
  }
}
