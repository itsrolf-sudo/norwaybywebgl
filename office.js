import {record} from './props.js'
import * as T from 'three'
import { V } from './main.js'
import { wood, metal, cloth, emissive, tint, block } from './geo.js'
import { workshop } from './decor.js'

const { PI, cos, sin, sqrt } = Math
const graphite = 0x29292b,
  black = 0x121215,
  silver = 0xcccfd3,
  bronze = 0xb47b3e
const walnut = 0x805237,
  dark = 0x44261c,
  porcelain = 17
export const desk = [-1.425, 0, -15.658],
  chair = [-1.49, 0.023, -14.94],
  swivel = 0.16
export const macScale = 1.2
const centre = [-.132, 1.037, -.166]
export const display = [-.132, .76 + macScale * (centre[1] - .76), -.191 + macScale * .003],
  coffee = [0.595, 0.76, 0.172]
const up = [PI / 2, 0, 0],
  axle = [0, 0, PI / 2]

// Key size, cap position and printed legend share one layout.
export function* keys() {
  const rows = [
    ['esc', '☀', '☼', '⌘', '⌕', '◉', '☾', '◀', '▶', '▶▶', '◁', '◀', '▶', '▲', '●'],
    [...'§1234567890+´', ['⌫', 1.7]],
    [['⇥', 1.45], ...'QWERTYUIOPÅ¨', ['↵', 1.25]],
    [['⇪', 1.72], ...'ASDFGHJKLØÆ', ['↵', 1.98]],
    [['⇧', 2.24], ...'ZXCVBNM,.-', ['⇧', 2.46]],
    ['fn', '⌃', '⌥', ['⌘', 1.22], ['', 5.82], ['⌘', 1.22], '⌥', '←', '↕', '→'],
  ]
  for (let j = 0; j < rows.length; j++) {
    let x = -0.15
    for (const key of rows[j]) {
      const [text, span] = typeof key === 'string' ? [key, 1] : key
      const w = span * (j === 0 ? 0.02 : 0.0204)
      yield [x + w / 2, -0.044 + j * 0.018, w, text]
      x += w
    }
  }
}

// Rounded, tensioned sling. Both the frame and the fabric use this surface.
export function sling(back, u, v) {
  let x = u * sqrt(1 - 0.21 * v * v),
    y = v * sqrt(1 - 0.21 * u * u)
  if (back)
    return V(
      x * (0.215 + 0.036 * y + 0.018 * cos(4 * y - 2)),
      0.727 + 0.273 * y,
      0.228 + 0.049 * y - 0.077 * x * x - 0.048 * cos(4 * y + 1.13),
    )
  return V(0.237 * x, 0.444 + 0.03 * x * x - 0.036 * Math.pow(Math.max(0, -y), 4), 0.232 * y - 0.028)
}
function aeron(a, tools) {
  const { group, wire, ring } = tools
  const B = a.box.bind(a),
    Y = a.cyl.bind(a),
    R = a.rod.bind(a),
    L = a.ball.bind(a)
  block(chair[0], chair[2], 0.706, 0.714, 0, 1.07)
  group(...chair, swivel, () => {
    for (let i = 0; i < 5; i++) {
      const angle = (2 * PI * i) / 5
      group(0, 0, 0, angle, () => {
        // The leading pair rolls off the rug onto the lower oak floor.
        const drop = cos(angle + swivel) < 0 ? 0.0245 : 0
        const g = new T.BoxGeometry(1, 1, 1),
          p = g.attributes.position
        for (let j = 0; j < p.count; j++) {
          const t = p.getZ(j) + 0.5
          p.setXYZ(
            j,
            p.getX(j) * (0.058 - 0.028 * t),
            0.169 - 0.069 * t + p.getY(j) * (0.045 - 0.019 * t),
            t * 0.309,
          )
        }
        g.computeVertexNormals()
        a.put(g, 0, 0, 0, 1, 1, 1, graphite, metal)
        Y(0, 0.084 - drop / 2, 0.3, 0.016, 0.045 + drop, graphite, metal)
        group(0, -drop, 0.3, 0.45 + i * 0.38, () => {
          B(0, 0.049, 0.011, 0.028, 0.031, 0.054, graphite, metal, null, 0.009)
          for (let s of [-1, 1]) {
            Y(0.014 * s, 0.031, 0.016, 0.031, 0.021, black, 11, axle, 0.031, 14)
            Y(0.025 * s, 0.031, 0.016, 0.021, 0.003, graphite, metal, axle)
            Y(0.027 * s, 0.031, 0.016, 0.006, 0.002, 0x545352, metal, axle)
          }
        })
      })
    }
    for (const [y, r, h, c] of [
      [0.19, 0.047, 0.116, graphite],
      [0.251, 0.038, 0.014, black],
      [0.298, 0.023, 0.093, 0x959595],
      [0.335, 0.053, 0.025, black],
    ])
      Y(0, y, 0, r, h, c, metal, null, r, 18)
    B(0, 0.375, 0, 0.244, 0.09, 0.27, graphite, metal, null, 0.039)
    for (let j = 0; j < 6; j++) B(0, 0.351, -0.086 + j * 0.035, 0.257, 0.015, 0.011, black, metal)
    R(V(-0.154, 0.384, 0), V(0.154, 0.384, 0), 0.043, black, metal)
    for (let back of [false, true]) {
      let edges = []
      for (let i = 0; i < 4; i++)
        for (let j = 0; j < 14; j++) {
          let t = j / 7 - 1
          edges.push(
            sling(
              back,
              ...[
                [t, -1],
                [1, t],
                [-t, 1],
                [-1, -t],
              ][i],
            ),
          )
        }
      const path = new T.CatmullRomCurve3(edges, true)
      a.put(new T.TubeGeometry(path, 72, 0.018, 8, true), 0, 0, 0, 1, 1, 1, graphite, metal)
      a.put(
        new T.TubeGeometry(path, 72, 0.005, 5, true),
        0,
        back ? 0 : 0.015,
        back ? 0.015 : 0,
        1,
        1,
        1,
        black,
        11,
      )
    }
    for (let s of [-1, 1]) {
      const path = (points, r, c = graphite) =>
        wire(
          points.map(([x, y, z]) => V(x * s, y, z)),
          r,
          c,
          metal,
          14,
        )
      path(
        [
          [0.064, 0.36, 0],
          [0.198, 0.381, 0.014],
          [0.244, 0.448, 0.046],
          [0.218, 0.486, 0.17],
          [0.168, 0.656, 0.13],
        ],
        0.024,
      )
      path(
        [
          [0.228, 0.42, 0.06],
          [0.26, 0.461, 0.116],
          [0.264, 0.53, 0.127],
          [0.271, 0.608, 0.083],
        ],
        0.024,
      )
      path(
        [
          [0.26, 0.536, 0.113],
          [0.274, 0.615, 0.09],
          [0.277, 0.661, 0.027],
        ],
        0.017,
        0x555457,
      )
      B(0.278 * s, 0.654, 0.01, 0.062, 0.036, 0.174, graphite, metal, null, 0.016)
      B(0.278 * s, 0.68, -0.013, 0.093, 0.046, 0.26, 0x302d2c, 11, [0.025, 0.06 * s, 0], 0.022)
      L(0.278 * s, 0.693, -0.013, 0.046, 0.016, 0.124, 0x302d2c, 11, null, 12)
      for (let [x, y, z, r] of [
        [0.247, 0.438, 0.034, 0.037],
        [0.266, 0.56, 0.127, 0.028],
        [0.19, 0.628, 0.125, 0.022],
      ]) {
        Y(x * s, y, z, r, 0.041, black, metal, axle, r, 16)
        Y((x + 0.022) * s, y, z, r * 0.67, 0.006, 0x464648, metal, axle)
        Y((x + 0.026) * s, y, z, r * 0.23, 0.003, black, metal, axle, r * 0.23, 6)
      }
      R(V(0.107 * s, 0.371, -0.066), V(0.23 * s, 0.386, -0.13), 0.008, graphite, metal)
      B(0.228 * s, 0.389, -0.132, 0.057, 0.019, 0.036, black, metal, null, 0.007)
      path(
        [
          [0, 0.454, 0.228],
          [0.12, 0.46, 0.201],
          [0.161, 0.516, 0.185],
          [0.158, 0.66, 0.132],
          [0.214, 0.78, 0.151],
        ],
        0.017,
      )
      path(
        [
          [0, 0.553, 0.252],
          [0.04, 0.633, 0.209],
          [0.161, 0.762, 0.167],
          [0.222, 0.862, 0.22],
        ],
        0.012,
      )
    }
    wire(
      [V(0, 0.369, 0.097), V(0, 0.369, 0.204), V(0, 0.438, 0.257), V(0, 0.565, 0.254), V(0, 0.669, 0.198)],
      0.023,
      graphite,
      metal,
    )
    for (let y of [0.575, 0.683]) L(0, y, 0.197, 0.086, 0.063, 0.021, 0x353439, 11, null, 14)
    Y(0, 0.58, 0.267, 0.026, 0.038, graphite, metal, up, 0.026, 20)
    ring(0, 0.58, 0.286, 0.018, 0.002, 0x565556, metal, [0, 0, 0])
    B(0, 0.993, 0.266, 0.041, 0.016, 0.006, 0x514d49, metal, null, 0.003)
  })
}

export function office(a, b) {
  const tools = workshop(a, b),
    { group, wire, ring, pot } = tools
  const B = a.box.bind(a),
    Y = a.cyl.bind(a),
    R = a.rod.bind(a),
    L = a.ball.bind(a)
  block(desk[0], desk[2], 2.35, 0.75, 0, 0.76)
  group(...desk, 0, () => {
    B(0, 0.735, 0, 2.35, 0.05, 0.75, walnut, wood, null, 0.005)
    B(0, 0.703, 0, 2.31, 0.014, 0.718, dark, wood)
    for (let z of [-0.315, 0.315]) {
      B(-1.114, 0.352, z, 0.065, 0.704, 0.065, walnut, wood, null, 0.005)
      B(-0.274, 0.661, z, 1.624, 0.073, 0.035, 0x74402d, wood)
      for (let y of [0.057, 0.663]) Y(-1.114, y, z + 0.033, 0.007, 0.002, dark, wood, up)
    }
    B(-1.114, 0.039, 0, 0.061, 0.068, 0.605, walnut, wood, null, 0.004)
    B(-0.292, 0.18, -0.314, 1.605, 0.075, 0.044, walnut, wood, null, 0.003)
    B(0.824, 0.355, -0.015, 0.622, 0.694, 0.657, dark, wood)
    for (let x of [0.526, 1.122]) B(x, 0.352, 0, 0.041, 0.704, 0.712, walnut, wood, null, 0.003)
    B(0.824, 0.043, 0.31, 0.557, 0.065, 0.048, 0x683920, wood)
    for (let [bottom, top] of [
      [0.078, 0.353],
      [0.358, 0.528],
      [0.533, 0.692],
    ]) {
      B(0.824, (bottom + top) / 2, 0.334, 0.551, top - bottom, 0.041, walnut, wood, null, 0.0025)
      for (let s of [-1, 1]) B(0.824 + s * 0.079, top - 0.025, 0.367, 0.009, 0.01, 0.032, black, metal)
      B(0.824, top - 0.027, 0.384, 0.19, 0.01, 0.013, 0x302723, metal, null, 0.003)
    }
    // Leather blotter and edge saddle stitching
    B(-0.064, 0.762, 0.132, 0.952, 0.004, 0.405, 0x653b28, 11, null, 0.002)
    for (let z of [-0.063, 0.327]) B(-0.064, 0.7642, z, 0.935, 0.0004, 0.001, 0xaa734f, cloth)
    for (let x of [-0.533, 0.405]) B(x, 0.7642, 0.132, 0.0015, 0.0004, 0.39, 0x542f20, 11)
    // Scale around the desktop contact point. Set back the foot to clear the mat.
    const desktopFrame = a.base
    a.base = desktopFrame.clone().multiply(new T.Matrix4().makeTranslation(-.132,.76,-.191))
      .multiply(new T.Matrix4().makeScale(macScale,macScale,macScale))
      .multiply(new T.Matrix4().makeTranslation(.132,-.76,.169))
    // Cast aluminium foot, canted support and the display enclosure
    B(-0.132, 0.764, -0.169, 0.213, 0.008, 0.197, silver, 76, null, 0.003)
    B(-0.132, 0.856, -0.235, 0.126, 0.188, 0.01, silver, 76, [-0.28, 0, 0], 0.004)
    Y(-0.132, 0.948, -0.208, 0.022, 0.142, 0x939294, 76, axle, 0.022, 20)
    group(...centre, [-0.093, 0, 0], () => {
      B(0, -0.029, -0.024, 0.595, 0.35, 0.043, 0xa8a8a8, 76, null, 0.019)
      B(0, -0.033, 0, 0.651, 0.45, 0.021, silver, 76, null, 0.009)
      B(0, 0, 0.011, 0.65, 0.384, 0.005, 0x0b0b0d, porcelain, null, 0.002)
      Y(0, 0.183, 0.014, 0.004, 0.001, 0x2a313e, metal, up)
      // Recessed optical stack, mic, rear ventilation and inset sockets.
      const detail = Object.create(a)
      detail.uvShift = 0
      detail.cyl(0,.183,.01465,.00285,.0004,0x090c12,17,up,.00285,24)
      detail.cyl(0,.183,.01492,.00164,.00024,0x234065,3,up,.00164,24)
      detail.ball(-.0006,.1836,.0151,.00043,.00043,.00012,0x98b2d0,17)
      detail.cyl(.013,.183,.01365,.00076,.0004,black,17,up)
      for(let i=-32;i<=32;i++)
        detail.box(i*.006,.131,-.0456,.0036,.009,.0006,black,17)
      for(let i=0;i<4;i++)
        detail.box(.171+i*.024,-.165,-.0457,.014,.005,.0008,black,17,null,.00035)
      // Small inset silhouette on the chin
      const shape = new T.Shape()
      shape.moveTo(0, 0.013)
      shape.bezierCurveTo(-0.014, 0.02, -0.021, 0.006, -0.011, -0.009)
      shape.bezierCurveTo(-0.005, -0.018, -0.004, -0.011, 0.002, -0.013)
      shape.bezierCurveTo(0.01, -0.017, 0.011, -0.009, 0.014, -0.005)
      shape.bezierCurveTo(0.008, -0.001, 0.008, 0.006, 0.014, 0.009)
      shape.quadraticCurveTo(0.01, 0.017, 0, 0.013)
      a.put(new T.ShapeGeometry(shape, 5), 0, -0.226, 0.0108, 1, 1, 1, black, metal)
      L(0.003, -0.208, 0.011, 0.0024, 0.005, 0.0006, black, metal, [0, 0, -0.65])
    })
    a.base = desktopFrame
    wire(
      [
        V(-0.13, 1.007, -0.245),
        V(-0.115, 0.82, -0.32),
        V(-0.032, 0.767, -0.34),
        V(0.146, 0.76, -0.394),
        V(0.34, 0.613, -0.39),
        V(0.59, 0.606, -0.331),
      ],
      0.0035,
      0x99948f,
      cloth,
    )
    // Keyboard with individual keycaps, modifiers and arrow cluster
    group(-0.123, 0.764, 0.158, 0, () => {
      B(0, 0.005, 0, 0.309, 0.01, 0.119, silver, metal, null, 0.004)
      for (const [x, z, w] of keys()) B(x, 0.012, z, w - 0.0018, 0.004, 0.0165, 0xf7f6ef, porcelain)
    })
    L(0.252, 0.769, 0.164, 0.031, 0.007, 0.055, silver, metal, [0, -0.105, 0], 20)
    L(0.252, 0.774, 0.164, 0.032, 0.018, 0.056, 0xf9f9f9, porcelain, [0, -0.105, 0], 22)
    // Spun brass lamp with rolled lip, opal diffuser and finial
    group(-0.912, 0.76, -0.16, 0, () => {
      pot(
        0,
        0,
        0,
        0.315,
        0.062,
        bronze,
        [
          [0, 0],
          [1, 0],
          [1, 0.04],
          [0.86, 0.06],
          [0.86, 0.64],
          [0.78, 0.76],
          [0.5, 0.86],
          [0.4, 0.92],
          [0, 0.92],
        ],
        metal,
        32,
      )
      Y(0, 0.027, 0, 0.094, 0.032, walnut, wood, null, 0.094, 32)
      Y(0, 0.045, 0, 0.084, 0.006, bronze, metal, null, 0.084, 32)
      pot(
        0,
        0.268,
        0,
        0.097,
        0.191,
        bronze,
        [
          [0.99, 0],
          [1, 0.036],
          [0.96, 0.28],
          [0.85, 0.54],
          [0.69, 0.74],
          [0.51, 0.87],
          [0.29, 0.96],
          [0, 1],
        ],
        metal,
        44,
      )
      ring(0, 0.269, 0, 0.189, 0.0035, 0xe3b37b, metal, up, 44)
      Y(0, 0.27, 0, 0.186, 0.006, tint(0xffb757, 4.3), emissive, null, 0.186, 40)
      Y(0, 0.368, 0, 0.018, 0.009, bronze, metal)
      L(0, 0.38, 0, 0.011, 0.012, 0.011, bronze, metal)
    })
    function book(x, y, z, w, d, h, angle, c) {
      const start=a.i.length
      group(x, y, z, angle, () => {
        B(0, h / 2, 0, w - 0.007, h - 0.007, d - 0.009, 0xead9ba, cloth)
        for (let dy of [0.002, h - 0.002]) B(0, dy, 0, w, 0.004, d, c, 11)
        B(0, h / 2, d / 2 - 0.003, w, h, 0.008, c, 11, null, 0.003)
        for (let j of [-0.41, -0.37, 0.37, 0.41])
          B(w * j, h / 2, d / 2 + 0.0013, 0.002, h * 0.84, 0.001, bronze, metal)
      })
      record(a,start)
    }
    book(-0.716, 0.76, 0.127, 0.242, 0.166, 0.019, -0.087, 0x492b25)
    book(-0.705, 0.779, 0.13, 0.223, 0.152, 0.016, 0.037, 0xb18b5e)
    const penStart=a.i.length
    R(V(-0.789, 0.801, 0.154), V(-0.646, 0.801, 0.105), 0.005, black, metal)
    R(V(-0.666, 0.801, 0.112), V(-0.646, 0.801, 0.105), 0.0056, bronze, metal)
    record(a,penStart,'pen')
    pot(-0.628, 0.76, -0.17, 0.119, 0.051, 0xb59877, [
      [0, 0],
      [0.93, 0],
      [1, 1],
      [0.9, 1],
      [0.85, 0.15],
      [0, 0.15],
    ])
    for (let j = 0; j < 9; j++) {
      const t = j * 2.4,
        r = 0.019 + 0.006 * (j % 3)
      let end = V(-0.628 + r * 2 * cos(t), 0.96 + 0.026 * sin(j), -0.17 + r * 2 * sin(t))
      R(V(-0.628, 0.79, -0.17), end, 0.005, [black, bronze, 0x86432b][j % 3], metal)
      R(end, end.clone().add(V(0.004 * cos(t), 0.012, 0.004 * sin(t))), 0.005, 0xd5b187, wood, 0.0008)
    }
    group(...coffee, 0, () => {
      Y(0, 0.004, 0, 0.079, 0.008, 0x56301a, 11, null, 0.079, 28)
      const oldCup = a.i.length
      pot(
        0,
        0.008,
        0,
        0.123,
        0.059,
        0xdec6aa,
        [
          [0, 0],
          [0.69, 0],
          [0.87, 0.03],
          [0.96, 0.13],
          [1, 0.98],
          [0.98, 1],
          [0.92, 1],
          [0.89, 0.15],
          [0, 0.15],
        ],
        porcelain,
        32,
      )
      ring(0.068, 0.068, 0, 0.035, 0.008, 0xdec6aa, porcelain, [0, 0, 0])
      Y(0, 0.121, 0, 0.054, 0.002, 0x291306, porcelain, null, 0.054, 32)
      ring(0, 0.122, 0, 0.052, 0.0016, 0x985527, porcelain)
      a.i.length = oldCup // Keep the coaster and the existing light atlas.
    })
    book(0.876, 0.76, -0.116, 0.307, 0.23, 0.034, -0.08, 0xcab79e)
    book(0.881, 0.794, -0.116, 0.288, 0.216, 0.027, 0.024, 0x493830)
    group(0.881, 0.821, -0.116, 0, () => {
      pot(
        0,
        0,
        0,
        0.172,
        0.103,
        0xc8af95,
        [
          [0, 0],
          [0.62, 0],
          [0.87, 0.14],
          [1, 0.41],
          [0.99, 0.75],
          [0.91, 1],
          [0.82, 1],
          [0.82, 0.5],
          [0, 0.45],
        ],
        porcelain,
        30,
      )
      Y(0, 0.159, 0, 0.087, 0.007, dark, 11)
      for (let j = 0; j < 21; j++) {
        const t = 2.4 * j,
          r = 0.135 + 0.091 * sin(j * 13),
          h = 0.353 - 0.63 * r
        const points = [
          V(0, 0.14, 0),
          V(0.47 * r * cos(t), h, 0.47 * r * sin(t)),
          V(r * cos(t), h + 0.052, r * sin(t)),
        ]
        if (j === 0) points.push(V(0.317, 0.141, 0.027), V(0.355, -0.039, 0.04), V(0.361, -0.246, 0.017))
        wire(points, 0.002, 0x465124, cloth, 10)
        let curve = new T.CatmullRomCurve3(points)
        for (let i = 0; i < (j === 0 ? 22 : 7); i++) {
          const v = curve.getPoint(0.35 + (0.65 * i) / (j === 0 ? 21 : 6)),
            angle = t + (i % 2 ? 1 : -1) * 1.07
          const length = 0.041 + 0.021 * sin(i * 8 + j)
          const g = new T.PlaneGeometry(2, 1, 2, 3),
            p = g.attributes.position
          for (let k = 0; k < p.count; k++) {
            let u = p.getX(k),
              f = p.getY(k) + 0.5
            p.setXYZ(
              k,
              u * length * 0.48 * sin(PI * f),
              length * (0.28 * sin(f * PI) - 0.17 * Math.abs(u) - 0.42 * f * f),
              -length * 1.8 * f,
            )
          }
          g.computeVertexNormals()
          const color = [0x607728, 0x849236, 0x344f21, 0x4c682a][(i + j) % 4]
          for (let s of [1, -1]) {
            a.put(g, v.x, v.y, v.z, 1, 1, 1, color, cloth, [
              0.42 * sin(i + j),
              -angle - PI / 2,
              0.52 * cos(i * 3 + j),
              'YXZ',
            ])
            g.index.array.reverse()
            g.computeVertexNormals()
          }
        }
      }
    })
  })
  aeron(a, tools)
}
