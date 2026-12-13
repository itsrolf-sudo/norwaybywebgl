import * as T from 'three'
const { sin, cos, PI } = Math
const V = (...p) => new T.Vector3(...p)
const white = 0xffffff
// Local measurements in mm. Join the existing static interior and its vertex bake.
export function groceries(batch) {
  const a = Object.create(batch)
  a.panels = []
  a.uvShift = 0
  const root = batch.base
    .clone()
    .multiply(new T.Matrix4().makeRotationY(0.19).setPosition(-8.54, 0.9656, -9.312))
    .scale(V(0.001, 0.001, 0.001))
  a.base = root
  function surface(w, h, point, color, m, coords, both = false) {
    const g = new T.PlaneGeometry(1, 1, w, h)
    const { position, uv } = g.attributes
    for (let i = 0; i < position.count; i++) {
      const u = uv.getX(i),
        v = 1 - uv.getY(i)
      position.setXYZ(i, ...point(u, v))
      if (coords) {
        const [x, y] = coords(u, v)
        uv.setXY(i, x / 2048, 1 - (2048 + y) / 2688)
      }
    }
    g.computeVertexNormals()
    const emit = () => a.put(g, 0, 0, 0, 1, 1, 1, color, m)
    emit()
    if (both) {
      g.index.array.reverse()
      g.computeVertexNormals()
      emit()
    }
  }
  // Folded kraft sides. Front and rear share their vertical seams with the gussets.
  const rim = (x, z) => 312 + 10 * x * x + 3 * sin(4 * x + 2 * z) + 2 * sin(9 * x - z)
  function paper(x, z, v) {
    const bend = sin(PI * v)
    return [
      x * (201 + 5 * v + 4 * sin(11 * v + z) * bend - 18 * (1 - Math.abs(z)) ** 3 * (0.5 + 0.5 * bend)),
      rim(x, z) * (1 - v),
      z * (107 + 4 * v + (1 - x * x) * 7 + sin(16 * x + 4 * v) * 2 + 3 * sin(21 * v + 5 * x) * bend),
    ]
  }
  for (const side of [-1, 1]) {
    surface(
      24,
      12,
      (u, v) => paper(side * (2 * u - 1), side, v),
      white,
      91,
      (u, v) => [1030 + 838 * u, 5 + 593 * v],
      true,
    )
    surface(
      10,
      12,
      (u, v) => paper(side, side * (1 - 2 * u), v),
      0xf2e2cd,
      91,
      (u, v) => [1028 + 142 * u, 4 + 584 * v],
      true,
    )
    const loop = new T.CatmullRomCurve3(
      [
        [-59, 263, 118],
        [-58, 377, 116],
        [-47, 408, 110],
        [-25, 423, 101],
        [35, 424, 97],
        [55, 409, 107],
        [61, 364, 116],
        [61, 265, 119],
      ].map(([x, y, z]) => V(x, y, side * z)),
    )
    surface(
      2,
      30,
      (u, v) => {
        const t = loop.getTangent(v),
          p = loop.getPoint(v)
        return [p.x + t.y * (u - 0.5) * 17, p.y - t.x * (u - 0.5) * 17, p.z + sin(v * 11 + u) * 2]
      },
      0xfff5ed,
      91,
      (u, v) => [1095 + 29 * u, 20 + 480 * v],
      true,
    )
  }
  a.ball(152, 290, 59, 39, 29, 37, 0x66871f, 95, null, 9)
  a.box(0, 266, 0, 384, 16, 200, 0x583625, 93)
  // Source quadrilaterals rectify the photographed packs onto their front faces.
  function label(w, h, y, z, [l, t, r, b, L = l, T = b, R = r, B = b], m = 92) {
    surface(
      3,
      3,
      (u, v) => [(u - 0.5) * w, y + (0.5 - v) * h, z],
      white,
      m,
      (u, v) => [(l + (r - l) * u) * (1 - v) + (L + (R - L) * u) * v, t * (1 - v) + (T + (B - T) * u) * v],
    )
  }
  function pack(x, y, z, w, h, d, turn, color, print, m = 92) {
    a.base = root.clone().multiply(new T.Matrix4().makeRotationZ(turn).setPosition(x, y, z))
    a.box(0, 0, 0, w, h, d, color, m === 92 ? 94 : 93, null, 4)
    const face = Math.min(h - 5, (w * (print[5] - print[1])) / (print[2] - print[0]))
    label(w - 5, face, (h - face) / 2 - 2.5, d / 2 + 0.3, print, m)
  }
  pack(-106, 387, -70, 115, 187, 37, 0.135, 0xf37235, [232, 175, 415, 358, 257, 342, 437, 322])
  pack(82, 385, -65, 109, 170, 43, -0.19, 0x981527, [625, 182, 810, 347, 596, 317, 775, 358])
  pack(0, 374, -57, 66, 207, 65, -0.042, 0xfff8ec, [456, 174, 580, 321, 450, 310, 579, 310], 91)
  for (const s of [-1, 1]) a.box(0, 489 - 374, s * 16, 66, 3, 40, 0xcc0817, 94, [s * 0.68, 0, 0])
  a.box(0, 133, 0, 65, 13, 3, white, 93)
  a.cyl(0, 119, 22, 14, 12, white, 93, [0.89, 0, 0], 14, 16)
  pack(-109, 341, 0, 78, 110, 61, 0.085, 0xb90910, [247, 351, 389, 455, 257, 451, 398, 438])
  pack(-11, 339, 0, 109, 100, 45, -0.07, 0xe2bf80, [422, 361, 613, 462, 425, 455, 608, 464], 91)
  pack(5, 321, 70, 90, 63, 61, -0.12, 0xded9c8, [487, 464, 610, 540, 476, 530, 605, 548], 91)
  a.base = root
  // Jam jar, paper label and crimped lid.
  a.cyl(89, 326, 3, 36, 92, 0x680c09, 94, null, 36, 18)
  a.cyl(89, 378, 3, 36, 12, 0x790707, 94, null, 31, 18)
  a.cyl(89, 389, 3, 37, 11, 0xe90020, 94, null, 37, 18)
  surface(
    12,
    1,
    (u, v) => [89 + 36.5 * sin(2.6 * u - 1.3), 358 - 55 * v, 3 + 36.5 * cos(2.6 * u - 1.3)],
    white,
    91,
    (u, v) => [655 + 86 * u, 419 + 70 * v],
  )
  // Seeded loaf and gathered wrapper.
  function fruit(x, y, z, w, h, d, angle, rect) {
    const g = new T.SphereGeometry(1, 18, 12)
    const { uv } = g.attributes
    for (let i = 0; i < uv.count; i++) {
      const t = uv.getX(i) * PI * 2,
        v = 1 - uv.getY(i)
      uv.setXY(i, (rect[0] - rect[2] * cos(t)) / 2048, 1 - (2048 + rect[1] + rect[3] * v) / 2688)
    }
    a.put(g, x, y, z, w, h, d, white, 92, [0, 0, angle])
  }
  fruit(161, 389, -52, 41, 83, 44, -0.24, [851, 279, 52, 99])
  for (let i = 0; i < 24; i++) {
    const t = i * 2.4,
      y = (i / 24) * 1.45 - 0.4
    a.ball(
      159 + 20 * sin(y) + 41 * cos(y) * cos(t),
      389 + 82 * sin(y),
      -52 + 44 * cos(y) * sin(t),
      2,
      4,
      2,
      0xf0bd72,
      93,
      [0, t, t],
      5,
    )
  }
  a.cyl(181, 470, -52, 13, 7, 0x633417, 94, null, 12)
  surface(
    22,
    3,
    (u, v) => {
      const t = 2 * PI * u,
        r = (26 - 17 * v) * (1 + 0.24 * cos(9 * t))
      return [181 + 9 * (1 - v) + r * sin(t), 510 - 40 * v + 4 * sin(5 * t), -52 + r * cos(t)]
    },
    white,
    92,
    (u, v) => [906 + 28 * sin(2 * PI * u), 144 + 58 * v],
    true,
  )
  for (let i = 0; i < 2; i++) {
    let x = -120 + i * 65
    fruit(x, 315, 69, 35, 32, 34, i * 0.47, [287, 458, 31, 47])
    a.rod(V(x, 340, 69), V(x + 7, 355, 69), 2, 0x50300e, 93)
  }
  for (let i = 0; i < 10; i++) {
    const x = -173 + 13 * cos(i * 2.4),
      z = 32 + 28 * sin(i * 2.4)
    const end = V(x - 25 + 29 * cos(i * 4), 437 + 54 * sin(i * 7), z - 11)
    const mid = V(x - 6, 366, z)
    a.rod(V(x, 274, z), mid, 8, 0xc9d077, 93, 6)
    a.rod(mid, end, 6, i % 2 ? 0x598418 : 0x375711, 93, 7)
  }
  for (let i = 0; i < 3; i++) {
    const curve = new T.QuadraticBezierCurve3(
      V(60 + 18 * i, 285, 66 + 14 * i),
      V(100 + 23 * i, 355, 47 + 21 * i),
      V(149, 367, 69),
    )
    a.put(new T.TubeGeometry(curve, 8, 12, 7), 0, 0, 0, 1, 1, 1, i ? 0xffd129 : 0xfab918, 93)
  }
  a.rod(V(147, 365, 68), V(156, 379, 71), 8, 0x95662e, 93)
  for (let i = 0; i < 15; i++) {
    const t = i * 2.4
    surface(
      6,
      7,
      (u, v) => {
        const s = 2 * u - 1,
          k = (1 - v) * PI
        const r = (1 - v) * (40 + 19 * sin(i)) + 10 * s * s
        const w = s * 29 * sin(k) * (0.9 + 0.15 * cos(19 * v))
        return [
          159 + cos(t) * r - sin(t) * w,
          301 + (1 - v) * (70 + 25 * cos(i * 5)) + 6 * sin(17 * u + 26 * v) + 7 * s * s,
          19 + sin(t) * r + cos(t) * w,
        ]
      },
      [0x375b09, 0x668b1e, 0x244913][i % 3],
      95,
      null,
      true,
    )
  }
}
