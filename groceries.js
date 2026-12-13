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
        // Rotate the kraft section to leave the full width for fine print.
        if (x >= 1024) uv.setXY(i, (2048 - y) / 2048, 1 - (1024 + x) / 2944)
        else uv.setXY(i, (x * 1.432) / 2048, 1 - (2048 + y * 1.433) / 2944)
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
  a.box(0, 266, 0, 384, 16, 200, 0x583625, 93)
  function place(x, y, z, turn, tilt = 0, yaw = 0) {
    a.base = root
      .clone()
      .multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(tilt, yaw, turn)).setPosition(x, y, z))
  }
  // Four measured corners from the photo, clockwise from upper left.
  const quad =
    ([x, y, r, t, R, B, l, b]) =>
    (u, v) => [
      (x + (r - x) * u) * (1 - v) + (l + (R - l) * u) * v,
      (y + (t - y) * u) * (1 - v) + (b + (B - b) * u) * v,
    ]
  function print(w, h, y, z, c, m = 91, bow = 0) {
    surface(
      8,
      6,
      (u, v) => [
        (u - 0.5) * w,
        y + (0.5 - v) * h,
        z + bow * sin(PI * u) * sin(PI * v) * (1 + 0.12 * sin(u * 20 + v * 15)),
      ],
      white,
      m,
      quad(c),
    )
  }
  // Shallow pressed trays, rolled seals and taut film over photographic contents.
  function tray(w, h, fish) {
    const c = fish ? 0xef713a : 0x811619
    a.box(0, 0, 0, w - 10, h - 10, 26, c, 94, null, 8)
    a.box(0, 0, 11, w, h, 4, 0xe4d7c8, 94, null, 2)
    a.box(0, 0, 13, w - 4, h - 4, 2, 0xbda798, 94, null, 1)
    print(
      w - 6,
      h - 6,
      0,
      14.3,
      fish ? [236, 167, 423, 143, 438, 311, 264, 334] : [598, 160, 812, 207, 773, 359, 579, 319],
      96,
      3,
    )
    for (const side of [-1, 1]) {
      surface(
        8,
        2,
        (u, v) => [(u - 0.5) * (w - 19), side * (h / 2 - 5), 12 - 20 * v],
        white,
        96,
        fish ? (u, v) => [341 + 70 * u, 169 + 18 * v] : (u, v) => [585 + 23 * u, 235 + 50 * v],
        true,
      )
    }
  }
  place(-106, 438, -68, 0.12, -0.075, 0.05)
  tray(125, 119, true)
  place(94, 433, -84, -0.19, -0.04, -0.08)
  tray(104, 91, false)
  // Gable, folded end triangles, heat seal and knurled closure.
  place(0, 433, -61, -0.035)
  a.box(0, -25, 0, 71, 165, 70, 0xfffcf5, 93, null, 1.4)
  print(70, 76, 19, 35.2, [457, 171, 580, 177, 579, 306, 452, 301])
  for (const s of [-1, 1]) {
    a.box(0, 70, s * 17.5, 71, 1.6, 43, 0xd50b1b, 94, [s * 0.62, 0, 0])
    surface(
      1,
      1,
      (u, v) => [s * (34 - 9 * sin(PI * v)), 83 - 26 * v, (u - 0.5) * 68 * v],
      0xe3d9c8,
      93,
      null,
      true,
    )
  }
  a.box(0, 87, 0, 71, 10, 2, white, 93)
  print(70, 9, 87, 1.3, [458, 109, 578, 113, 578, 129, 457, 127], 92)
  const axis = V(0, 0.814, 0.581)
  const cap = (t) => V(0, 70, 18).addScaledVector(axis, t)
  a.rod(cap(0), cap(3), 16, 0xe2ddd3, 93, 16, 24)
  a.rod(cap(3), cap(14), 14.7, white, 93, 14, 32)
  const ribs = new T.CylinderGeometry(14.6, 15, 9, 80, 1, true)
  const pos = ribs.attributes.position
  for (let i = 1; i < pos.count; i += 2)
    if (i !== 81) {
      pos.setX(i, pos.getX(i) * 0.94)
      pos.setZ(i, pos.getZ(i) * 0.94)
    }
  ribs.computeVertexNormals()
  a.put(ribs, ...cap(8.5).toArray(), 1, 1, 1, white, 93, [0.62, 0, 0])
  // Cheese wrapper and crispbread with folded, crimped top seams.
  for (const cheese of [true, false]) {
    const w = cheese ? 81 : 107,
      d = cheese ? 57 : 44,
      c = cheese ? 0xb80a11 : 0xe2bd86
    if (cheese) place(-108, 359, 0, 0.088, -0.085, 0.1)
    else place(-10, 350, 1, -0.055, -0.06)
    a.box(0, 0, 0, w, 94, d, c, cheese ? 94 : 93, null, 5)
    print(
      w - 5,
      cheese ? 58 : 61,
      cheese ? 15 : 14,
      d / 2 + 0.25,
      cheese ? [245, 347, 390, 330, 400, 445, 256, 453] : [422, 362, 611, 366, 608, 466, 426, 447],
      cheese ? 92 : 91,
      1.2,
    )
    surface(
      5,
      3,
      (u, v) => [(u - 0.5) * (w - 7), 47.4 + 1.2 * sin(v * PI), (v - 0.5) * (d - 6)],
      white,
      cheese ? 92 : 91,
      quad(cheese ? [255, 334, 360, 322, 382, 328, 254, 341] : [505, 349, 601, 355, 608, 366, 524, 361]),
    )
    a.box(0, 48.7, -3, w - 5, 1.3, 3, c, 93)
    for (const s of [-1, 1])
      surface(
        1,
        1,
        (u, v) => [s * (w / 2 + 0.3), 46 - 22 * v, (u - 0.5) * (d - 7) * (1 - v)],
        cheese ? 0x921411 : 0xc49561,
        93,
        null,
        true,
      )
  }
  // Tilt the pulp lid towards the player so the label is legible from standing height.
  place(3, 326, 68, -0.13, -0.38)
  a.box(0, 0, 0, 84, 62, 45, 0xc5b7a4, 93, null, 8)
  a.box(0, 0, 4, 89, 65, 4, 0xf2e8d5, 93, null, 2)
  a.box(0, 0, 15, 84, 61, 21, 0xf6efe3, 93, null, 8)
  print(73, 47, 1, 25.8, [487, 457, 610, 475, 604, 548, 472, 531])
  for (let j = -1; j <= 1; j++) a.ball(j * 25, 26, -9, 12, 7, 11, 0xdcd0ba, 93, null, 8)
  // Curved jam photograph under glass, rolled red enamel cap.
  place(92, 6, 5, 0, 0, 0.11)
  a.cyl(0, 334, 0, 35, 95, 0x650606, 94, null, 35, 22)
  a.cyl(0, 386, 0, 35, 10, 0x4e0706, 94, null, 29, 22)
  a.cyl(0, 398, 0, 36, 14, 0xc80916, 94, null, 36, 24)
  for (const y of [392, 404]) a.cyl(0, y, 0, 37, 2, 0xe81d24, 94, null, 37, 24)
  a.cyl(0, 405, 0, 31, 1, 0xb70b19, 94, null, 31, 24)
  surface(
    16,
    3,
    (u, v) => [35.4 * sin(2.68 * u - 1.34), 387 - 80 * v, 35.4 * cos(2.68 * u - 1.34)],
    white,
    97,
    (u, v) => [655 + 88 * u, 386 + 113 * v],
  )
  a.base = root
  // Map the visible seeds over the curved loaf with no separate seed meshes.
  surface(
    22,
    13,
    (u, v) => {
      const t = 2 * PI * u,
        k = PI * v,
        r = sin(k) ** 0.66 * (1 + 0.04 * sin(7 * t + 5 * v))
      return [165 + 21 * cos(k) + 39 * r * sin(t), 388 + 83 * cos(k), -34 + 41 * r * cos(t)]
    },
    white,
    96,
    (u, v) => [850 + 48 * sin(2 * PI * u) + 20 * (0.5 - v), 264 + 112 * v],
  )
  a.cyl(186, 470, -34, 13, 7, 0x633417, 94, null, 12)
  surface(
    22,
    3,
    (u, v) => {
      const t = 2 * PI * u,
        r = (26 - 17 * v) * (1 + 0.24 * cos(9 * t))
      return [186 + 9 * (1 - v) + r * sin(t), 510 - 40 * v + 4 * sin(5 * t), -34 + r * cos(t)]
    },
    white,
    96,
    (u, v) => [906 + 28 * sin(2 * PI * u), 144 + 58 * v],
    true,
  )
  for (let i = 0; i < 2; i++) {
    const x = -122 + 67 * i
    surface(
      18,
      11,
      (u, v) => {
        const t = 2 * PI * u,
          k = PI * v,
          r = 34 * sin(k) * (1 + 0.09 * cos(k) + 0.035 * cos(5 * t))
        return [
          x + r * sin(t),
          316 + 35 * cos(k) - 10 * Math.exp(-v * v * 95) + 2 * sin(5 * t) * cos(k),
          69 + r * cos(t),
        ]
      },
      white,
      98,
      (u, v) => [289 + 34 * sin(2 * PI * u + i), 451 + 51 * v],
    )
    a.rod(V(x, 340, 69), V(x + 10, 359, 66), 2, 0x523419, 93, 1.6)
  }
  // Hollow green tops with individually curved shafts and a pale lower sheath.
  for (let i = 0; i < 9; i++) {
    const x = -172 + 14 * cos(i * 2.4),
      z = 17 + 28 * sin(i * 2.4)
    const end = V(x - 27 + 28 * cos(i * 4), 449 + 53 * sin(i * 7), z - 17)
    const mid = V(x - 6, 364, z)
    a.rod(V(x, 281, z), mid, 8, 0xd7df91, 93, 6)
    surface(
      8,
      4,
      (u, v) => {
        const t = u * 2 * PI,
          p = end.clone().lerp(mid, v)
        return [p.x + 6 * sin(t) + 6 * sin(v * PI), p.y + 2 * cos(t), p.z + 6 * cos(t)]
      },
      i % 2 ? white : 0xc3cb84,
      99,
      (u, v) => [184 + 8 * sin(2 * PI * u) + 11 * v, 102 + 55 * v],
      true,
    )
  }
  for (let i = 0; i < 3; i++) {
    const curve = new T.QuadraticBezierCurve3(
      V(58 + 33 * i, 284, 59 + 15 * i),
      V(93 + 31 * i, 347, 45 + 21 * i),
      V(151, 369, 69),
    )
    surface(
      10,
      10,
      (u, v) => {
        const t = 2 * PI * u,
          p = curve.getPoint(1 - v),
          n = curve.getTangent(1 - v),
          r = (5 + 11 * sin(PI * v) ** 0.65) * (1 + 0.05 * cos(5 * t))
        return [p.x + n.y * r * sin(t), p.y - n.x * r * sin(t), p.z + r * cos(t)]
      },
      i === 1 ? 0xffedbf : white,
      99,
      (u, v) => [801 - 61 * v + 9 * sin(2 * PI * u), 468 + 58 * v],
    )
  }
  a.rod(V(147, 365, 68), V(156, 379, 71), 8, 0x88612c, 93, 6)
  a.ball(156, 378, 71, 8, 4, 6, 0xbd915c, 95)
  for (let i = 0; i < 12; i++) {
    const t = i * 2.4
    surface(
      7,
      7,
      (u, v) => {
        const s = 2 * u - 1,
          r = (1 - v) * (42 + 17 * sin(i)) + 10 * s * s,
          w = s * 33 * sin(v * PI) ** 0.39 * (0.96 + 0.18 * cos(22 * v))
        return [
          162 + cos(t) * r - sin(t) * w,
          298 + (1 - v) * (79 + 22 * cos(i * 5)) + 5 * sin(17 * u + 26 * v) + 9 * s * s,
          33 + sin(t) * r + cos(t) * w,
        ]
      },
      i % 2 ? white : 0xc9f2a3,
      99,
      (u, v) => [862 + 68 * u, 420 + 74 * v],
      true,
    )
  }
}
