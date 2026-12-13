import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

// Millimetres in package space, with the front of the label facing the aisle.
export function brunost(batch) {
  const a = Object.create(batch)
  a.uvShift = 0
  a.base = batch.base
    .clone()
    .multiply(new T.Matrix4().makeRotationY(-0.22).setPosition(-4.951, 0.9655, -9.263))
    .scale(new T.Vector3(1.1, 1.1, 1.1))
  const { sin, cos, abs, PI } = Math
  const cheese = new RoundedBoxGeometry(86, 106, 67, 3, 4.7)
  const pos = cheese.attributes.position
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      y = pos.getY(i),
      z = pos.getZ(i)
    pos.setY(
      i,
      y + Math.max(0, y / 53) * (0.24 * sin(x * 0.19 + z * 0.03) + 0.08 * cos(z * 0.38) - 0.008 * x),
    )
  }
  a.put(cheese, 0, 0.0545, 0, 0.001, 0.001, 0.001, 0xc47b3e, 47)

  // Sweep the paper in four panels around a rounded rectangular block.
  // Each row gives elevation, outward flare and amount of crumpling.
  const rows = [
    [0, -2, 0.4],
    [1, -0.7, 0.9],
    [3, 0, 1],
    [8, 0.3, 0.75],
    [18, 0.08, 0.36],
    [36, 0.18, 0.25],
    [53, 0.15, 0.42],
    [62, 0.3, 0.54],
    [68, 0.72, 0.95],
    [72, 0.65, 1],
    [73, 0.09, 0.91],
    [74, 0.62, 1],
    [76, 1.6, 1.1],
    [80, 3, 1.35],
    [85, 6.3, 1.7],
    [90, 10, 2],
  ]
  const N = 24
  const path = []
  for (let side = 0; side < 4; side++)
    for (let i = 0; i < N; i++) {
      const u = i / N,
        ang = (side * PI) / 2
      const w = side % 2 ? 35.5 : 45,
        d = side % 2 ? 45 : 35.5
      const t = (2 * u - 1) * (w - 4 + Math.sqrt(8))
      const arc = Math.max(0, abs(t) - w + 4)
      const f = d - 4 + Math.sqrt(16 - arc * arc)
      path.push([t * cos(ang) + f * sin(ang), f * cos(ang) - t * sin(ang)])
    }
  function point(k, j) {
    k %= path.length
    const [x, z] = path[k],
      [h, flare, wr] = rows[j]
    const edge = Math.pow(abs(x) / 45, 6) * Math.pow(abs(z) / 35.5, 5)
    const wave = sin(k * 1.31 + h * 0.18) + 0.43 * cos(k * 2.91 - h * 0.31) + 0.26 * sin(k * 3.34 + h * 0.48)
    const rise = Math.max(0, (h - 72) / 18)
    const rear = (35.5 - z) / 71
    // Low folded front edge, higher open side gussets and rear liner.
    const fold = 0.48 + 0.52 * sin(k * 0.51 + h * 0.13)
    const lift = rise * (rear * 20 + 1.6 * sin(k * PI / 12) + .45 * wave)
    const centre = Math.max(0, 1 - ((x + 3) / 41) ** 4) * Math.max(0, z / 35.5)
    const inset = rise * (13.8 * centre + 1.4 * sin(k * PI / 16))
    const puff = flare * (1 - 0.68 * centre) + wr * wave * (0.32 + 0.67 * edge) + rise * 2 * fold
    return [
      x * (1 + puff / 45),
      Math.max(0, h + lift - inset + (h > 67 ? 1.23 * sin(k * 0.35) : 0)),
      z * (1 + puff / 35.5),
    ]
  }
  function sheet(side, first, last, mat, ink, inside = false) {
    const p = [],
      uv = [],
      idx = []
    for (let j = first; j <= last; j++)
      for (let i = 0; i <= N; i++) {
        const k = p.length / 3
        p.push(...point(side * N + i, j))
        uv.push(i / N, (rows[j][0] - rows[first][0]) / (rows[last][0] - rows[first][0]))
        if (j > first && i > 0) {
          const b = k - N - 2
          if (inside) idx.push(b, k - 1, b + 1, b + 1, k - 1, k)
          else idx.push(b, b + 1, k - 1, b + 1, k, k - 1)
        }
      }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    a.put(g, 0, 0, 0, 0.001, 0.001, 0.001, ink, mat)
  }
  for (let side = 0; side < 4; side++) {
    if (!side) {
      sheet(side, 0, 9, 48, 0xffffff)
    } else sheet(side, 0, 9, 50, 0x932d20)
    sheet(side, 9, rows.length - 1, 50, 0xf3e3c9)
    sheet(side, 6, rows.length - 1, 50, 0xfff5e4, true)
  }
}
