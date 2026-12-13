import * as T from 'three'

// Millimetres relative to the centre of the foot ring.
export function salad(batch) {
  const a = Object.create(batch)
  a.uvShift = 0
  a.base = batch.base
    .clone()
    .multiply(new T.Matrix4().makeTranslation(-6.331, 0.9655, -9.363))
    .scale(new T.Vector3(0.001, 0.001, 0.001))
  const { sin, cos, PI, abs, sqrt } = Math
  let seed = 451
  const R = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const profile = [
    [0, 4],
    [54, 4],
    [56, 0],
    [63, 0],
    [65, 3],
    [77, 6],
    [92, 12],
    [107, 21],
    [121, 33],
    [134, 48],
    [144, 65],
    [151, 83],
    [154, 97],
    [154, 100],
    [153, 102],
    [151, 103],
    [149, 102],
    [148, 100],
    [145, 85],
    [139, 68],
    [129, 51],
    [116, 37],
    [99, 24],
    [80, 16],
    [60, 12],
    [0, 12],
  ]
  const bowl = new T.LatheGeometry(
    profile.map((p) => new T.Vector2(...p)),
    80,
  )
  const bp = bowl.attributes.position
  for (let i = 0; i < bp.count; i++) {
    const t = Math.atan2(bp.getZ(i), bp.getX(i))
    bp.setY(i, bp.getY(i) * (1 + 0.004 * sin(5 * t) + 0.0015 * sin(13 * t)))
  }
  bowl.computeVertexNormals()
  a.put(bowl, 0, 0, 0, 1, 1, 1, 0xe0ceb4, 51)
  a.put(new T.SphereGeometry(1, 28, 10), 0, 74, 0, 136, 34, 136, 0x374a15, 52)
  // Fold the blade along the rib, then curl and twist the lobes independently.
  for (let i = 0; i < 113; i++) {
    const t = i * 2.4,
      d = i < 82 ? 108 * sqrt(R()) : i < 105 ? 118 : 31,
      l = 58 + R() * 39,
      w = 12 + R() * 10,
      phase = R() * 6
    const leaf = new T.PlaneGeometry(1, 1, 4, 16),
      p = leaf.attributes.position
    for (let j = 0; j < p.count; j++) {
      const u = ((j % 5) - 2) / 2,
        v = Math.floor(j / 5) / 16
      const breadth =
        w * (0.04 + Math.pow(sin(PI * v), 0.54) * (0.74 + 0.26 * cos(24 * v + phase + u)) * (0.6 + 0.65 * v))
      p.setXYZ(
        j,
        u * breadth + 4 * sin(v * 5 + phase),
        abs(u) * breadth * 0.32 + u * 7 * sin(6 * v + phase) + 7 * sin(v * 5 + phase),
        l * (v - 0.5),
      )
    }
    leaf.computeVertexNormals()
    const indices = Array.from(leaf.index.array)
    leaf.setIndex(indices.concat(indices.slice().reverse()))
    a.put(
      leaf,
      d * cos(t),
      i < 82 ? 99 + R() * 21 - d * d * 0.001 : i < 105 ? 98 : 115,
      d * sin(t),
      1,
      1,
      1,
      [0x628820, 0x86a82c, 0x425e0e, 0x547a17, 0x96aa31, 0x502429][i % 6],
      52,
      [(R() - 0.5) * 0.83, i < 82 ? 6 * R() : -t, R() - 0.5, 'YXZ'],
    )
  }
  // Cut surfaces and skins share a local coordinate system.
  const half = new T.SphereGeometry(1, 20, 6, 0, 2 * PI, PI / 2, PI / 2)
  const face = new T.CircleGeometry(1, 24).rotateX(-PI / 2)
  const slice = new T.CylinderGeometry(1, 1, 1, 24, 1, true)
  for (const [i, [x, z, tilt]] of [
    [-106, 12, 0.75],
    [8, 110, 0.53],
    [99, 46, 0.42],
    [-27, -91, 0.19],
    [20, 36, -0.38],
    [64, -57, 0.7],
    [-49, -36, 0.54],
    [-74, 68, 0.73],
    [56, 63, 0.36],
    [-76, -62, 0.95],
    [0, -58, 0.76],
    [111, -18, 0.44],
  ].entries()) {
    const tomato = i < 7,
      r = tomato ? 21 + 2 * cos(i * 3) : 18
    const turn = new T.Quaternion().setFromEuler(new T.Euler(tilt, R() * 1.55 - 0.78, R() - 0.5, 'YXZ'))
    const y = (tomato ? 123 : 119) - (x * x + z * z) * 0.001 + 4 * sin(4 * i)
    a.put(tomato ? half : slice, x, y, z, r, tomato ? 21 : 2.7, r, tomato ? 0xd5280c : 0xc40b44, 53, turn)
    for (const s of tomato ? [1] : [1, -1]) {
      const off = new T.Vector3(0, tomato ? 0 : s * 1.35, 0).applyQuaternion(turn)
      const q = turn
        .clone()
        .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), s < 0 ? PI : 0))
      a.put(face, x + off.x, y + off.y, z + off.z, r, 1, r, tomato ? 0xff4820 : 0xfff9e3, tomato ? 54 : 55, q)
    }
  }
  for (let i = 0; i < 22; i++) {
    const d = sqrt(R()) * 120,
      t = i * 2.4
    for (let j = 0; j < 4; j++) {
      const size = (j ? 2 : 5) + R() * 4
      const crumb = new T.DodecahedronGeometry(1),
        p = crumb.attributes.position
      for (let k = 0; k < p.count; k++) {
        const f = 1 + 0.16 * sin(p.getY(k) * 11 + p.getX(k) * 7 + i)
        p.setXYZ(k, p.getX(k) * f, p.getY(k) * f, p.getZ(k) * f)
      }
      crumb.computeVertexNormals()
      a.put(
        crumb,
        d * cos(t) + R() * 14 - 7,
        117 - d * d * 0.001 + R() * 6,
        d * sin(t) + R() * 14 - 7,
        size,
        size * 0.85,
        size * 1.17,
        0xfff6db,
        56,
        [R() * 3, R() * 3, R() * 3],
      )
    }
  }
}
