import * as T from 'three'
import { block } from './geo.js'

// Millimetres from the rear of the cistern. Front faces the shower.
export function sanitarySet(batch) {
  const a = Object.create(batch)
  a.uvShift = 0
  a.base = batch.base
    .clone()
    .multiply(new T.Matrix4().makeTranslation(5.84, 0.002, -10.39))
    .scale(new T.Vector3(0.001, 0.001, 0.001))
  const glaze = 57,
    steel = 58,
    paper = 59,
    white = 0xfafafa,
    nickel = 0xb1b2b5
  const { PI, cos, sin, abs, sign } = Math
  // Each horizontal contour describes height, half width, back and front depths,
  // and the roundness of the front corners. The back stays nearly square.
  function shell(rows, c = white) {
    const g = new T.LatheGeometry(
      rows.map(([y]) => new T.Vector2(1, y)),
      64,
    )
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const [y, w, b, f, e] = rows[i % rows.length],
        t = (Math.floor(i / rows.length) * PI) / 32
      const power = (q) => sign(q) * abs(q) ** (cos(t) < 0 ? e : 0.34)
      p.setXYZ(i, w * power(sin(t)), y, ((f - b) * power(cos(t)) - f - b) / 2)
    }
    g.computeVertexNormals()
    a.put(g, 0, 0, 0, 1, 1, 1, c, glaze)
  }
  shell([
    [0, 124, 60, 553, 0.77],
    [4, 129, 56, 558, 0.77],
    [24, 130, 55, 560, 0.77],
    [98, 136, 51, 572, 0.78],
    [177, 148, 46, 600, 0.8],
    [257, 167, 37, 643, 0.84],
    [320, 178, 24, 669, 0.86],
    [368, 182, 6, 679, 0.87],
    [389, 182, 1, 680, 0.87],
    [395, 180, 0, 678, 0.87],
    [398, 175, 0, 673, 0.87],
    [398, 0, 330, 330, 1],
  ])
  shell([
    [345, 166, 13, 186, 0.34],
    [392, 180, 0, 201, 0.34],
    [408, 181, 0, 199, 0.34],
    [440, 180, 0, 191, 0.34],
    [570, 178, 0, 177, 0.34],
    [712, 176, 0, 165, 0.34],
    [723, 174, 2, 163, 0.34],
    [725, 169, 5, 160, 0.34],
    [725, 0, 82, 82, 0.34],
  ])
  function slab(y, h, w, b, f, e, c) {
    const mid = (f + b) / 2
    shell(
      [
        [y, 0, mid, mid, e],
        [y, w - 5, b + 5, f - 5, e],
        [y + 2, w - 1, b + 1, f - 1, e],
        [y + 5, w, b, f, e],
        [y + h - 5, w, b, f, e],
        [y + h - 1, w - 2, b + 2, f - 2, e],
        [y + h, w - 6, b + 6, f - 6, e],
        [y + h + 1, 0, mid, mid, e],
      ],
      c,
    )
  }
  slab(727, 29, 177, 0, 166, 0.34, white)
  slab(401, 19, 180, 206, 679, 0.88, 0xe9e9e8)
  slab(423, 15, 183, 203, 681, 0.88, white)
  for (const x of [-109, 109]) a.cyl(x, 410, -237, 15, 28, nickel, steel)
  const metal = (x, y, z, r, h, c = nickel, turn = null) => a.cyl(x, y, z, r, h, c, steel, turn, r, 40)
  metal(0, 757, -83, 29, 3, 0x494949)
  metal(0, 759, -83, 28, 3)
  metal(0, 761, -83, 24, 1, 0x262729)
  metal(0, 762, -83, 22, 2)
  metal(8, 763, -83, 11, 1, 0x434247)
  metal(8, 764, -83, 10, 1)
  block(5.84, -10.73, 0.364, 0.68, 0, 0.44)
  // Weighted plinth, central spindle and horizontal arm.
  const x = 342,
    z = -523,
    turn = [0, 0, PI / 2]
  metal(x, 2, z, 96, 4, 0x292928)
  metal(x, 14, z, 101, 21)
  metal(x, 25, z, 99, 2)
  metal(x, 30, z, 16, 9)
  metal(x, 322, z, 11, 580)
  a.ball(x, 612, z, 11, 5, 11, nickel, steel, null, 20)
  metal(x + 83, 591, z, 8, 166, nickel, turn)
  metal(x + 164, 591, z, 14, 6, nickel, turn)
  block(6.182, -10.913, 0.202, 0.202, 0, 0.62)
  // Hollow paper roll and kraft core.
  function roll(inner, outer, c, m) {
    const profile = [
      [inner, -54],
      [outer - 1, -54],
      [outer, -53],
      [outer, 53],
      [outer - 1, 54],
      [inner, 54],
      [inner, -54],
    ]
    a.put(
      new T.LatheGeometry(
        profile.map((pair) => new T.Vector2(...pair)),
        48,
      ),
      x + 85,
      581,
      z,
      1,
      1,
      1,
      c,
      m,
      turn,
    )
  }
  roll(18, 20, 0x937859, glaze)
  roll(20, 59, 0xfffdf7, paper)
  const g = new T.PlaneGeometry(1, 1, 12, 20),
    p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = (i % 13) / 12 - 0.5,
      v = Math.floor(i / 13) / 20
    p.setXYZ(
      i,
      108 * u,
      -122 * v + v * v * (3 * sin(9 * u) + 1.2 * sin(28 * u)),
      -59.3 - 8 * sin(v * 2.8) - v * v * (5 + 4 * cos(u * 8)),
    )
  }
  g.computeVertexNormals()
  const idx = Array.from(g.index.array)
  g.setIndex(idx.concat(idx.slice().reverse()))
  a.put(g, x + 85, 581, z, 1, 1, 1, 0xfffdf7, paper)
}
