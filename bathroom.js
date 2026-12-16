import { sanitarySet } from './sanitary.js'
import * as T from 'three'
import { V, rand } from './main.js'
import { block, wood, metal, cloth, stone, snow, emissive, tint } from './geo.js'
import { workshop } from './decor.js'

const { PI, sin, cos } = Math
const ceramic = 17,
  tile = 29,
  bone = 0xeeeae1,
  linen = 0xdbcdb9,
  oak = 0x995f39,
  charcoal = 0x272527,
  brass = 0xb08a5c,
  walnut = 0x56372a,
  limestone = 0xb6afa2,
  slate = 0x665f58
const glow = (n) => tint(0xffca89, n)
export const mirrorX = 9.087,
  mirrorZ = -11.96,
  mirrorY = 1.696,
  mirrorWidth = 2.454,
  mirrorHeight = 1.148
export const doorZ = -10.9

// A continuous shell across the outer wall, rolled rim, inner bowl and drain.
function vessel(a, x, y, z, rx, rz, h, exponent) {
  const profile = [
    [0, 0.001],
    [0.69, 0.001],
    [0.74, 0.025],
    [0.812, 0.17],
    [0.915, 0.51],
    [0.987, 0.885],
    [1, 0.968],
    [0.997, 0.99],
    [0.985, 1],
    [0.945, 1],
    [0.93, 0.99],
    [0.919, 0.96],
    [0.897, 0.79],
    [0.81, 0.46],
    [0.726, 0.282],
    [0.651, 0.212],
    [0.56, 0.18],
    [0.33, 0.16],
    [0.08, 0.148],
    [0, 0.148],
  ]
  const g = new T.LatheGeometry(
    profile.map(([r, t]) => new T.Vector2(r, t * h)),
    64,
  )
  const p = g.attributes.position
  const curve = (n) => Math.sign(n) * Math.abs(n) ** exponent
  for (let j = 0; j < p.count; j++) {
    const r = profile[j % profile.length][0]
    if (r) p.setXYZ(j, rx * r * curve(p.getX(j) / r), p.getY(j), rz * r * curve(p.getZ(j) / r))
  }
  g.computeVertexNormals()
  // Close the normal seam at the duplicated latitude and flatten the poles.
  const normals=g.attributes.normal, stride=profile.length
  for(let j=0;j<stride;j++){
    const k=64*stride+j
    const n=new T.Vector3().fromBufferAttribute(normals,j)
    n.add(new T.Vector3().fromBufferAttribute(normals,k)).normalize()
    normals.setXYZ(j,n.x,n.y,n.z)
    normals.setXYZ(k,n.x,n.y,n.z)
  }
  for(let j=0;j<p.count;j+=stride){
    normals.setXYZ(j,0,-1,0)
    normals.setXYZ(j+stride-1,0,1,0)
  }
  a.put(g, x, y, z, 1, 1, 1, 0xffffff, ceramic+.5)
  a.cyl(x, y + 0.148 * h + 0.002, z, 0.031, 0.005, charcoal, metal, null, 0.031, 22)
  a.cyl(x, y + 0.148 * h + 0.006, z, 0.027, 0.004, brass, metal, null, 0.027, 22)
}

export function bathroom(a, b) {
  const { group, wire, ring, vase, candle, pot } = workshop(a, b)
  const B = a.box.bind(a),
    Y = a.cyl.bind(a),
    R = a.rod.bind(a)
  const rod = (from, to, r, c = brass) => R(V(...from), V(...to), r, c, metal, r, 18)
  const brassBox = (x, y, z, w, h, d) => B(x, y, z, w, h, d, brass, metal, null, 0.003)
  // Shell remains visible outdoors even when all interior detail is culled.
  B(7.19, -2.56, -12.7, 4.39, 4.98, 4.99, 0x584e47, stone)
  B(7.18, 2.846, -12.7, 4.64, 0.254, 5.32, walnut, wood)
  B(7.19, 3.09, -12.7, 4.71, 0.274, 5.39, 0xfffaff, snow, null, 0.116)
  // Record the original panels so the light atlas can be addressed before
  // trimming the rear wall, limestone lining, oak fins and display ledge.
  a.spaCuts = []
  function trim(mode, fn) {
    const start = a.p.length
    fn()
    a.spaCuts.push({start, end:a.p.length, mode})
  }
  a.saunaCut = []
  for (let z of [-10.27, -15.13]) {
    if (z === -10.27) a.saunaCut.push(a.p.length)
    const wall = () => B(7.225, 1.34, z, 4.33, 2.76, 0.164, walnut, wood)
    if(z===-15.13) trim('wall',wall)
    else wall()
    if (z === -10.27) {
      block(5.17,z,.3,.22,0,3.3)
      block(7.75,z,3.28,.22,0,3.3)
    } else {
      block(6.51,z,2.94,.22,0,3.3)
      block(9.16,z,.47,.22,0,3.3)
    }
  }
  B(9.3, 1.34, -12.7, 0.18, 2.76, 4.69, walnut, wood)
  block(9.3, -12.7, 0.2, 4.72, 0, 3.3)
  for (let i = 0; i < 26; i++) {
    let x = 5.065 + (i + 0.5) * 0.166
    for (let z of [-10.177, -15.223]) {
      if (z === -10.177 && i < 7) a.saunaCut.push(a.p.length)
      const board = () => B(x, 1.35, z, 0.16, 2.72, 0.036, tint(walnut, 0.72 + rand() * 0.38), wood)
      if(z===-15.223 && i>=17 && i<=23) trim('header',board)
      else board()
    }
  }
  for (let i = 0; i < 30; i++)
    B(9.405, 1.35, -15.19 + (i + 0.5) * 0.166, 0.04, 2.72, 0.16, tint(walnut, 0.75 + rand() * 0.4), wood)
  // Pocket behind the wardrobe. The door slides between the two finish skins.
  const lining = a.i.length
  for (const z of [-11.455, -10.345]) {
    B(4.98, 1.166, z, 0.25, 2.332, 0.062, walnut, wood)
    B(4.845, 1.166, z, 0.03, 2.332, 0.092, oak, wood)
    block(4.98, z, 0.25, 0.072)
  }
  B(4.976, 2.33, doorZ, 0.29, 0.09, 1.208, oak, wood)
  B(4.977, 2.273, doorZ, 0.22, 0.032, 1.06, charcoal, metal)
  B(4.98, 0.003, doorZ, 0.272, 0.009, 1.05, brass, metal)

  B(5.077, 1.363, -13.27, 0.032, 2.726, 3.58, slate, tile)
  B(5.08, 2.536, doorZ, 0.036, 0.408, 1.11, slate, tile)
  block(5.046, -13.26, 0.114, 3.59, 0, 3)
  const start = a.i.length

  // Large porcelain slabs with grout lines and a flush stone threshold.
  B(7.16, -0.053, -12.7, 4.12, 0.099, 4.68, 0x645d55, stone)
  // Continuous substrate with filtered joints in the limestone material.
  B(7.15, -0.01, -12.7, 4.1, 0.024, 4.68, 0xb0aa9f, tile)
  B(9.2, 1.359, -12.7, 0.023, 2.718, 4.68, limestone, tile)
  a.saunaCut.push(a.p.length)
  B(7.15, 1.359, -10.36, 4.1, 2.718, 0.024, 0xa2998e, tile)
  trim('wall',()=>B(7.15, 1.359, -15.04, 4.1, 2.718, 0.024, slate, tile))
  B(5.104, 1.359, -13.48, 0.023, 2.718, 3.12, slate, tile)
  for (let i = 0; i < 25; i++)
    B(5.1 + 0.164 * (i + 0.5), 2.698, -12.7, 0.164, 0.053, 4.67, tint(oak, 0.58 + rand() * 0.24), wood)
  for (const x of [5.94, 7.26, 8.59])
    for (const z of [-11.18, -12.68, -14.23]) {
      Y(x, 2.666, z, 0.075, 0.016, charcoal, metal, null, 0.075, 28)
      Y(x, 2.657, z, 0.056, 0.006, glow(4), emissive, null, 0.056, 26)
      ring(x, 2.655, z, 0.063, 0.0035, brass)
    }
  // Suspended vanity. Brass finger pulls and book-matched ribbed drawer faces.
  B(8.902, 0.467, mirrorZ, 0.542, 0.513, 2.588, charcoal, wood)
  B(8.872, 0.734, mirrorZ, 0.625, 0.065, 2.65, 0xd5ccbb, tile, null, 0.009)
  B(9.163, 0.866, mirrorZ, 0.042, 0.2, 2.65, 0xd5ccbb, tile)
  B(8.699, 0.207, mirrorZ, 0.027, 0.01, 2.39, glow(2), emissive)
  block(8.883, mirrorZ, 0.67, 2.67, 0, 1.12)
  for (let i = 0; i < 4; i++) {
    const z = mirrorZ + (i - 1.5) * 0.644
    for (const y of [0.341, 0.589]) {
      B(8.61, y, z, 0.051, 0.236, 0.637, walnut, wood, null, 0.004)
      for (let j = -9; j <= 9; j++)
        B(8.581, y, z + 0.0335 * j, 0.019, 0.23, 0.03, tint(oak, 0.77 + rand() * 0.24), wood)
      brassBox(8.556, y + 0.081, z, 0.036, 0.013, 0.191)
    }
  }
  // Backlit mirror edging and shadow gap
  B(9.145, mirrorY, mirrorZ, 0.069, 1.19, 2.498, glow(1.8), emissive, null, 0.02)
  B(9.106, mirrorY, mirrorZ, 0.031, 1.167, 2.473, brass, metal, null, 0.006)
  function bottle(x, y, z, h, r, c) {
    pot(
      x,
      y,
      z,
      h,
      r,
      c,
      [
        [0, 0],
        [0.86, 0],
        [1, 0.05],
        [1, 0.72],
        [0.94, 0.78],
        [0.43, 0.86],
        [0.43, 0.94],
        [0, 0.94],
      ],
      17,
      16,
    )
    Y(x, y + h * 0.405, z, r * 1.016, h * 0.342, linen, cloth, null, r * 1.016, 16)
    Y(x, y + h * 0.929, z, r * 0.45, 0.03, charcoal, metal)
    B(x - 0.009, y + h + 0.012, z, 0.056, 0.011, 0.013, charcoal, metal, null, 0.003)
  }
  for (let s of [-1, 1]) {
    const z = mirrorZ + s * 0.636
    vessel(a, 8.827, 0.766, z, 0.211, 0.306, 0.138, 0.61)
    Y(9.105, 0.92, z, 0.019, 0.31, brass, metal, null, 0.019, 20)
    Y(9.105, 0.771, z, 0.034, 0.01, brass, metal)
    rod([9.105, 1.063, z], [8.905, 1.063, z], 0.016)
    Y(8.905, 1.05, z, 0.016, 0.041, brass, metal)
    Y(8.905, 1.028, z, 0.012, 0.004, charcoal, metal)
    R(V(9.105, 1.08, z), V(9.018, 1.087, z), 0.006, brass, s < 0 ? 78 : 79, 0.006, 18)
    bottle(8.924, 0.767, z + s * 0.443, 0.175, 0.039, 0x472616)
    Y(8.79, 0.769, z + s * 0.446, 0.066, 0.007, walnut, wood, null, 0.066, 22)
    B(8.79, 0.789, z + s * 0.446, 0.067, 0.032, 0.095, bone, ceramic, null, 0.014)
  }
  vase(8.902, 0.767, mirrorZ, 0.176, 5, 0x717364)
  candle(8.72, 0.767, mirrorZ + 0.065, 0.087, 0.036)
  B(8.04, 0.011, mirrorZ, 0.721, 0.018, 2.204, 0xd1c2aa, cloth, null, 0.008)
  for (let s of [-1, 1])
    for (let u of [1, 1.019]) B(8.04, 0.0205, mirrorZ + s * u, 0.69, 0.0015, 0.008, 0x846d55, cloth)

  // Oval soaking tub against illuminated oak fins.
  trim('ledge',()=>{
    B(7.98, 1.35, -14.995, 2.392, 2.699, 0.047, walnut, wood)
    for (let j = 0; j < 42; j++)
      B(6.817 + j * 0.0565, 1.35, -14.953, 0.042, 2.7, 0.047, tint(oak, 0.76 + rand() * 0.31), wood)
    // Concealed grazing light above the oak wall.
    B(7.98, 2.606, -14.831, 2.396, 0.127, 0.274, walnut, wood)
    B(7.98, 2.54, -14.801, 2.302, 0.009, 0.026, glow(2.2), emissive)
    B(7.992, 0.768, -14.824, 2.363, 0.054, 0.214, 0xb9ad96, tile, null, 0.006)
    B(7.992, 0.738, -14.743, 2.297, 0.008, 0.018, glow(2.3), emissive)
  })
  trim('turn',()=>{
    vessel(a, 8.001, 0.003, -14.21, 0.935, 0.456, 0.604, 0.81)
    for (let i = -4; i <= 4; i++)
      block(7.32, -13.94 - i * .204, .923 * Math.sqrt(1 - (i * .19) ** 2), .209, 0, 0.64)
    Y(8.891, 0.414, -13.889, 0.025, 0.824, brass, metal, null, 0.025, 22)
    Y(8.891, 0.021, -13.889, 0.061, 0.041, brass, metal)
    wire(
      [
        V(8.891, 0.8, -13.889),
        V(8.891, 0.897, -13.889),
        V(8.817, 0.936, -13.928),
        V(8.649, 0.936, -14.041),
        V(8.601, 0.88, -14.07),
      ],
      0.022,
      brass,
      metal,
      24,
    )
    rod([8.89, 0.722, -13.89], [8.955, 0.722, -13.89], 0.029)
    rod([8.952, 0.72, -13.89], [8.952, 0.81, -13.89], 0.006)
    block(7.641, -14.829, 0.126, 0.126, 0, 0.95)
  })
  vase(7.08, 0.796, -14.827, 0.224, 6, 0x44423a)
  for (let i = 0; i < 3; i++) candle(7.255 + i * 0.128, 0.796, -14.821, 0.103 + i * 0.042, 0.049)
  // Tub bridge, rolled linens and a soap dish.
  trim('turn',()=>{
    B(7.663, 0.626, -14.21, 0.265, 0.036, 0.979, oak, wood, null, 0.009)
    for (let i = -1; i <= 1; i++) {
      const z = -14.19 + i * 0.106
      Y(7.663, 0.697, z, 0.051, 0.226, linen, cloth, [0, 0, PI / 2], 0.051, 24)
      for (let r of [0.015, 0.029, 0.043]) ring(7.777, 0.697, z, r, 0.002, 0xb7a489, cloth, [0, PI / 2, 0], 18)
    }
    pot(7.654, 0.645, -13.884, 0.045, 0.078, 0x686152, [
      [0, 0],
      [0.6, 0],
      [1, 0.91],
      [1, 1],
      [0.93, 1],
      [0.69, 0.28],
      [0, 0.28],
    ])
    B(7.654, 0.676, -13.884, 0.081, 0.038, 0.06, linen, ceramic, null, 0.016)
    candle(7.672, 0.645, -14.49, 0.085, 0.043)
  })
  B(7.13, 0.011, -12.714, 0.981, 0.018, 0.494, linen, cloth, null, 0.008)

  // Shower fittings, rain head, handheld shower and thermostatic bar.
  block(6.72, -14.055, 0.032, 1.95, 0, 2.23)
  block(6.426, -13.08, 0.588, 0.031, 0, 2.23)
  for (let y of [0.013, 2.188]) {
    B(6.72, y, -14.055, 0.019, 0.019, 1.95, 0x578282, metal)
    B(6.426, y, -13.08, 0.588, 0.019, 0.019, 0x578282, metal)
  }
  for (let [x, z] of [
    [6.72, -13.08],
    [6.132, -13.08],
    [6.72, -15.017],
  ])
    B(x, 1.1, z, 0.015, 2.19, 0.015, 0x6c9891, metal)
  for (let z of [-14.87, -13.3]) brassBox(6.72, 0.041, z, 0.046, 0.081, 0.086)
  rod([6.72, 2.14, -13.3], [5.11, 2.14, -13.3], 0.009)
  rod([5.84, 2.68, -14.18], [5.84, 2.286, -14.18], 0.016)
  Y(5.84, 2.651, -14.18, 0.051, 0.046, brass, metal)
  Y(5.84, 2.282, -14.18, 0.197, 0.031, brass, metal, null, 0.197, 36)
  Y(5.84, 2.264, -14.18, 0.188, 0.009, charcoal, metal, null, 0.188, 36)
  for (let j = 1; j <= 4; j++)
    for (let k = 0; k < j * 6; k++) {
      let a = (k * PI) / (3 * j)
      Y(5.84 + 0.042 * j * cos(a), 2.256, -14.18 + 0.042 * j * sin(a), 0.005, 0.008, brass, metal)
    }
  for (let x of [5.64, 6.11]) {
    rod([x, 1.058, -15.04], [x, 1.058, -14.91], 0.023)
    rod([x, 1.058, -15.04], [x, 1.058, -15.006], 0.054)
    if (x === 5.64) rod([x, 1.955, -15.04], [x, 1.955, -14.95], 0.016)
  }
  rod([5.59, 1.058, -14.918], [6.16, 1.058, -14.918], 0.038)
  for (let x of [5.62, 6.13]) rod([x - 0.009, 1.058, -14.918], [x + 0.009, 1.058, -14.918], 0.039, charcoal)
  rod([5.64, 1.05, -14.95], [5.64, 2.051, -14.95], 0.014)
  wire(
    [
      V(6.02, 1.029, -14.91),
      V(6.021, 0.56, -14.778),
      V(5.878, 0.457, -14.763),
      V(5.745, 0.719, -14.81),
      V(5.727, 1.541, -14.84),
    ],
    0.009,
    brass,
    metal,
    28,
  )
  rod([5.64, 1.657, -14.95], [5.724, 1.657, -14.82], 0.022)
  rod([5.727, 1.533, -14.84], [5.727, 1.78, -14.771], 0.021)
  Y(5.727, 1.811, -14.761, 0.067, 0.027, brass, metal, [1.267, 0, 0], 0.067, 24)
  Y(5.727, 1.805, -14.744, 0.061, 0.011, charcoal, metal, [1.267, 0, 0], 0.061, 24)
  B(5.218, 1.198, -13.69, 0.219, 0.031, 0.883, oak, wood, null, 0.006)
  for (let j = 0; j < 3; j++)
    bottle(5.243, 1.214, -13.88 + j * 0.162, 0.226 - j * 0.024, 0.043, j === 1 ? linen : 0x463128)
  B(5.89, 0.004, -14.83, 1.234, 0.005, 0.072, charcoal, metal)
  for (let i = -2; i < 3; i++) B(5.89, 0.008, -14.83 + i * 0.014, 1.217, 0.004, 0.009, brass, metal)
  // Warm towel ladder on the wall beside the pocket.
  for (const z of [-11.796, -12.727]) rod([5.221, 0.476, z], [5.221, 1.884, z], 0.016)
  for (let i = 0; i < 9; i++)
    rod([5.221, 0.57 + i * 0.149, -11.796], [5.221, 0.57 + i * 0.149, -12.727], 0.012)
  for (const z of [-11.796, -12.727]) for (const y of [0.536, 1.82]) rod([5.099, y, z], [5.221, y, z], 0.014)
  for (let i = 0; i < 2; i++) {
    let z = -12.047 - i * 0.438,
      y = 1.786 - i * 0.149
    // Drape a folded terry towel around each of the upper bars.
    const towel = new T.PlaneGeometry(0.372, 1, 28, 28)
    const pos = towel.attributes.position
    for (let k = 0; k < pos.count; k++) {
      const u = pos.getX(k),
        t = (0.5 - pos.getY(k)) * 1.48
      const theta = Math.max(0, Math.min(PI, (t - 0.56) / 0.045))
      const hem = Math.max(0, t - 0.56 - 0.045 * PI)
      const wave = 0.009 * sin(87 * u + i) + 0.004 * sin(129 * u + 0.48 * t)
      pos.setXYZ(
        k,
        -0.045 * cos(theta) - wave * (0.28 + hem),
        Math.min(0, t - 0.56) + 0.045 * sin(theta) - hem + 0.006 * sin(31 * u) * hem,
        u,
      )
    }
    towel.computeVertexNormals()
    for (let side = 0; side < 2; side++) {
      a.put(towel, 5.221, y, z, 1, 1, 1, i ? 0xb19a86 : bone, cloth)
      towel.index.array.reverse()
      towel.computeVertexNormals()
    }
    for (let h of [0.716, 0.741]) {
      const points = []
      for (let j = -12; j <= 12; j++) {
        const u = j * 0.01545,
          t = h + 0.56 + 0.045 * PI
        points.push(
          V(
            5.269 - (0.009 * sin(87 * u + i) + 0.004 * sin(129 * u + 0.48 * t)) * (0.28 + h),
            y - h + 0.006 * sin(31 * u) * h,
            z + u,
          ),
        )
      }
      wire(points, 0.0035, 0x88725c, cloth, 34)
    }
  }
  block(5.21, -12.26, 0.22, 0.97, 0, 1.95)
  // Built-in linen shelf facing the tub
  B(7.474, 0.545, -10.558, 1.19, 0.076, 0.379, oak, wood, null, 0.009)
  B(7.474, 0.313, -10.565, 1.19, 0.067, 0.366, walnut, wood, null, 0.007)
  block(7.474, -10.56, 1.19, 0.385, 0, 0.67)
  for (let i = 0; i < 4; i++)
    B(7.55, 0.374 + 0.047 * i, -10.548, 0.48, 0.047, 0.314, linen, cloth, null, 0.022)
  for (let i = 0; i < 3; i++)
    Y(7.055 + i * 0.175, 0.67, -10.548, 0.084, 0.301, bone, cloth, [PI / 2, 0, 0], 0.084, 24)
  vase(7.808, 0.584, -10.554, 0.262, 7, 0x665c46)
  sanitarySet(a)
  return { start, lining }
}
