import { chisel } from './chisel.js'
import * as T from 'three'
import { V, rand } from './main.js'
import { wood, stone, metal, cloth, glass, snow, emissive, block, tint } from './geo.js'
import { workshop } from './decor.js'
const { PI, sin, cos, abs, min, max, pow, exp } = Math
const walnut = 0x724732,
  oak = 0xad7953,
  ash = 0x51372e,
  black = 0x211e22,
  gold = 0xbd8651,
  almond = 0xdecbb8,
  ivory = 0xfff4e5,
  fir = 0x45534a,
  sienna = 0xb3603e
const glow = (n = 4) => tint(0xffbd76, n)
export function bedroom(a, b, seat, panel) {
  const { group, wire, ring, pad, vase, stack, candle, photo, cup, pot } = workshop(a, b)
  const B = (...p) => a.box(...p),
    R = (...p) => a.rod(...p),
    L = (...p) => a.ball(...p),
    Y = (...p) => a.cyl(...p)
  // Flush trim with a dark, tapered baffle shielding the warm recessed lens.
  function spot(x, z, oldParts) {
    // Preserve the seeded upholstery and timber variations.
    for (let i = 0; i < oldParts; i++) rand()
    const fixture = Object.create(a)
    fixture.uvShift = 0
    fixture.cyl(x, 2.826, z, .063, .008, 0x302822, metal, null, .064, 32)
    const bevel = new T.LatheGeometry(
      [[.061, 2.823], [.059, 2.819], [.048, 2.819], [.035, 2.821]].reverse()
        .map(([r,h]) => new T.Vector2(r,h)), 32)
    fixture.put(bevel, x, 0, z, 1, 1, 1, 0x796048, metal)
    fixture.cyl(x, 2.822, z, .0355, .003, glow(1.55), emissive, null, .0355, 32)
  }
  a.suiteStart = a.p.length / 3
  // Floor, plinth and snow-covered low roof below the loft window
  B(0.85, -2.91, -13.48, 8.22, 5.56, 6.18, ash, stone)
  B(0.85, -0.16, -13.46, 8.33, 0.225, 6.22, walnut, wood)
  for (let i = 78; i <= 110; i++)
    B(0.86, -0.05, 3.8075 - i * 0.184, 8.27, 0.097, 0.184, tint(oak, 0.76 + rand() * 0.22), wood)
  B(0.84, 2.991, -13.57, 9.24, 0.27, 7.09, ash, wood)
  B(0.84, 3.244, -13.62, 9.31, 0.256, 7.123, 0xfffaff, snow, null, 0.12)
  B(0.84, 3.054, -17.13, 9.26, 0.124, 0.088, black, metal)
  for (let j = 0; j < 51; j++)
    B(-3.68 + j * 0.181, 2.852, -13.57, 0.181, 0.048, 7.09, tint(oak, 0.69 + 0.26 * rand()), wood)
  for (let z of [-10.28, -12.13, -14.07, -16.37]) B(0.85, 2.748, z, 8.36, 0.174, 0.164, ash, wood)
  for (let x of [-1.22, 1.2, 3.91])
    for (let z of [-11.02, -14.8]) spot(x, z, 2)
  // 39 boards, preserving the seeded bedroom decoration. Leave a door pocket.
  panel(4.911, 1.42, -13.99, 0.036, 2.84, 5.02)
  panel(4.98, 2.587, -10.9, 0.174, 0.506, 1.16)
  B(4.98, 1.42, -10.23, .174, 2.84, .18, tint(ash,.85+rand()*.24), wood)
  block(4.98,-10.23,.18,.18)
  panel(-3.226, 1.42, -12.64, 0.177, 2.84, 5.0)
  for (let [x, z, w, d] of [
    [4.98, -14.02, 0.195, 5.08],
    [-3.226, -13.295, 0.191, 6.54],
    [0.87, -16.49, 8.41, 0.16],
  ]) {
    block(x, z, w, d, -0.48, 3.3)
    B(x, 0.068, z, w + 0.066, 0.14, d + 0.066, ash, wood)
    B(x, 2.697, z, w + 0.053, 0.198, d + 0.053, ash, wood)
  }
  for (let x of [-3.219, -1.19, 0.92, 3.02, 4.975]) {
    B(x, 1.364, -16.49, 0.079, 2.707, 0.134, black, metal)
    B(x, 1.365, -16.413, 0.052, 2.71, 0.028, walnut, wood)
  }
  B(-3.217, 1.36, -15.136, 0.196, 2.72, 0.154, black, metal)
  b.box(0.876, 1.352, -16.494, 8.142, 2.519, 0.019, ivory, glass)
  b.box(-3.227, 1.354, -15.807, 0.02, 2.551, 1.348, ivory, glass)
  B(0.841, -0.195, -16.537, 8.379, 0.394, 0.171, walnut, wood)
  for (let j = 0; j < 25; j++)
    b.cyl(-3.56 + rand() * 8.94, 3.113, -17.176, 0.002, 0.09 + rand() * 0.351, ivory, 9, null, 0.02, 6)
  // Recessed doorway with open sliding panel, track and pulls
  for (let x of [3.355, 4.557]) {
    B(x, 1.21, -10.05, 0.106, 2.422, 0.316, ash, wood)
    B(x, 1.214, -9.88, 0.061, 2.43, 0.042, oak, wood)
  }
  B(3.956, 2.39, -10.05, 1.306, 0.124, 0.316, ash, wood)
  B(3.956, 2.311, -10.05, 1.091, 0.018, 0.028, glow(2), emissive)
  B(3.27, 2.506, -10.238, 2.743, 0.061, 0.058, black, metal)
  B(2.57, 1.196, -10.215, 1.412, 2.345, 0.092, ash, wood)
  for (let j = -5; j <= 5; j++)
    B(2.57 + j * 0.125, 1.194, -10.264, 0.119, 2.308, 0.023, tint(oak, 0.54 + rand() * 0.24), wood)
  for (let x of [2.111, 3.073]) {
    B(x, 2.371, -10.286, 0.062, 0.234, 0.035, black, metal)
    R(V(x, 2.53, -10.217), V(x, 2.53, -10.302), 0.062, black, metal, 0.062, 16)
  }
  B(3.103, 1.179, -10.32, 0.025, 0.473, 0.046, gold, metal)
  block(2.57, -10.26, 1.44, 0.172)
  // Mesh grid with fabric-space UVs, preserving weave over folds
  function textile(n, m, sample, c, material = cloth, twosided = false) {
    const g = new T.PlaneGeometry(1, 1, n, m),
      P = g.attributes.position
    let uv = []
    for (let i = 0; i < P.count; i++) {
      const u = (i % (n + 1)) / n,
        v = Math.floor(i / (n + 1)) / m
      let [p, s, t] = sample(u, v)
      P.setXYZ(i, ...p)
      uv.push(s, t)
    }
    g.computeVertexNormals()
    const first = a.u.length
    a.put(g, 0, 0, 0, 1, 1, 1, c, material)
    for (let i = 0; i < uv.length; i++) a.u[first + i] = uv[i]
    if (twosided) {
      const index = g.index.array
      for (let i = 0; i < index.length; i += 3) {
        const offset = first / 2
        a.i.push(offset + index[i + 1], offset + index[i], offset + index[i + 2])
      }
    }
  }
  // Pleated curtains on a full-length pole
  R(V(-3.12, 2.623, -16.186), V(4.843, 2.623, -16.186), 0.022, gold, metal)
  for (let side of [-1, 1]) {
    let left = side < 0 ? -3.121 : 3.95
    textile(
      68,
      14,
      (u, v) => {
        let wave = PI * 16 * u + 0.34 * cos(6 * u + v * 4)
        let x = left + 0.86 * u + 0.091 * (u - 0.5) * v * v + 0.047 * sin(v * 5) * side
        return [
          V(
            x,
            2.606 - 2.574 * v + 0.018 * v * sin(37 * u),
            -16.183 + 0.081 * cos(wave) + 0.016 * sin(2 * wave),
          ),
          u * 1.52,
          v * 2.59,
        ]
      },
      0xb7a590,
      cloth,
      true,
    )
    for (let j = 0; j < 9; j++)
      ring(left + j * 0.107, 2.62, -16.186, 0.041, 0.006, gold, metal, [0, PI / 2, 0], 12)
  }
  a.beddingStart = a.i.length
  // Bed-local X runs along the headboard, Z toward the foot of the bed.
  group(-3.138, 0, -12.96, PI / 2, () => {
    B(0, 0.011, 1.818, 3.96, 0.024, 3.64, 0xc7af95, 16)
    for (let j = 0; j < 75; j++)
      B(-1.936 + j * 0.052, 0.012, 3.682, 0.029, 0.011, 0.114 + rand() * 0.056, almond, cloth, [
        0,
        rand() * 0.17,
        0,
      ])
    B(0, 1.388, 0.018, 4.299, 2.77, 0.05, black, wood)
    for (let j = -31; j <= 31; j++) {
      B(j * 0.068, 1.404, 0.051, 0.052, 2.808, 0.053, tint(walnut, 0.711 + 0.48 * rand()), wood)
    }
    B(0, 0.639, 0.128, 3.963, 1.231, 0.091, ash, wood)
    B(0, 1.254, 0.125, 3.801, 0.019, 0.059, glow(.86), emissive)
    B(0, 1.278, 0.172, 3.982, 0.054, 0.066, oak, wood)
    for (let j = -5; j <= 5; j++) B(j * 0.201, 0.857, 0.203, 0.199, 0.751, 0.119, 0x96745c, 11, null, 0.044)
    B(0, 0.164, 1.245, 1.811, 0.271, 1.961, black, wood, null, 0.043)
    B(0, 0.299, 1.258, 2.149, 0.158, 2.259, walnut, wood, null, 0.061)
    B(0, 0.332, 1.26, 2.161, 0.018, 2.271, oak, wood)
    B(0, 0.485, 1.242, 1.978, 0.275, 2.084, almond, cloth, null, 0.097)
    // Duvet curves around the mattress and bunches at the corners
    function fold(a, edge) {
      let k = max(0, a - edge)
      return [min(a, edge) + 0.135 * (1 - exp(-k * 9)), k - 0.091 * (1 - exp(-k * 11))]
    }
    function duvet(s, t) {
      let [x, dx] = fold(abs(s), 0.968),
        [z, dz] = fold(t, 2.288)
      let l = max(dx, dz) + 0.233 * min(dx, dz)
      let ridge = 0.012 * cos(12 * s + sin(t * 7)) + 0.009 * sin(20 * t + 4 * s) + 0.005 * cos(33 * s - 8 * t)
      let crease = 0.021 * sin(22 * t + 7 * s) + 0.016 * sin(41 * t + 13 * s)
      let loft = 0.017 * sin(7 * t + 2 * s) + ridge + 0.035 * (1 - x * x)
      let quilt =
        0.012 * pow(abs(cos(9 * s + 0.228 * sin(t * 6))), 12) +
        0.015 * pow(abs(cos(9 * t + 0.23 * sin(s * 7))), 12)
      let y = 0.732 + loft - quilt - l + 0.064 * exp(-((t - 1.06) ** 2) * 72)
      return V(
        Math.sign(s) * (x + min(1, dx * 5) * crease),
        y,
        z + min(1, dz * 5) * (0.019 * sin(19 * s + 0.85 * dz) + 0.011 * sin(31 * s - 1.24)),
      )
    }
    const front = (u, v) => duvet((u - 0.5) * 2.924, 0.577 + v * 2.179)
    textile(80, 59, (u, v) => [front(u, v), u * 2.92, v * 2.179], ivory, cloth, true)
    for (let q of [0, 1]) {
      wire(
        Array.from({ length: 35 }, (_, i) => front(q, i / 34)),
        0.011,
        almond,
        cloth,
        48,
      )
    }
    wire(
      Array.from({ length: 52 }, (_, i) => front(i / 51, 1)),
      0.013,
      almond,
      cloth,
      62,
    )
    // Turned-back cotton edge
    textile(
      62,
      14,
      (u, v) => {
        let s = (u - 0.5) * 2.914,
          t = 0.837 + 0.431 * sin(v * 1.75) + 0.032 * cos(s * 6)
        let p = duvet(s, t)
        p.y += 0.006 + 0.051 * sin(PI * v)
        p.x *= 1.031
        return [p, s, t]
      },
      0xe7dbc8,
      cloth,
      true,
    )
    // Wool coverlet, woven border and loose fringe
    function cover(u, v) {
      let s = (u - 0.5) * 3.142,
        t = 1.514 + 0.618 * v + 0.112 * s + 0.056 * cos(4 * s + v * 2)
      let p = duvet(s, t)
      p.y += 0.029 + 0.013 * cos(32 * t + 5 * s) + 0.009 * cos(48 * t - 6 * s) + 0.014 * sin(PI * v)
      p.x *= 1.055 + 0.011 * sin(49 * t)
      return p
    }
    textile(78, 28, (u, v) => [cover(u, v), u * 3.141, v * 0.618], 0xa15536, 21, true)
    for (let j of [0, 1]) {
      for (let i = 0; i < 23; i++) {
        let p = cover(j, i / 22)
        R(
          p,
          p.clone().add(V((j - 0.5) * 0.026, -0.049 - rand() * 0.056, 0.014 * sin(i))),
          0.006,
          sienna,
          cloth,
          0.003,
          4,
        )
      }
      wire(
        Array.from({ length: 46 }, (_, i) => cover(i / 45, j)),
        0.011,
        sienna,
        cloth,
        64,
      )
    }
    for (let j of [0, 1]) {
      // Return the edges of the coverlet inward, around the side of the mattress.
      textile(
        68,
        4,
        (u, v) => {
          let p = cover(j ? u : 1 - u, j)
          p.y -= 0.032 * v
          p.x *= 1 - 0.034 * v
          return [p, 3.14 * (j ? u : 1 - u), 0.618 * j]
        },
        sienna,
        21,
        true,
      )
    }
    // Separate piped cushions with tapered corners and pressure creases
    function pillow(x, y, z, w, h, d, rot, c, mat) {
      group(x, y, z, rot, () => {
        function point(u, v, side) {
          let shape = max(0, (1 - u * u) * (1 - v * v))
          let pleat = 0.012 * (cos(22 * u + v * 4) * v ** 6 + sin(14 * v + u * 3) * u ** 6)
          return V(
            w * 0.5 * u * (1 - 0.094 * v * v),
            h * 0.5 * v * (1 - 0.097 * u * u),
            side * d * pow(shape, 0.44) + pleat,
          )
        }
        for (let f of [-1, 1])
          textile(20, 16, (u, v) => [point((2 * u - 1) * f, 1 - 2 * v, f), u * w, v * h], c, mat)
        let line = []
        for (let i = 0; i < 64; i++) {
          let t = (i % 16) / 8 - 1
          let [u, v] = [
            [t, 1],
            [1, -t],
            [-t, -1],
            [-1, t],
          ][Math.floor(i / 16)]
          line.push(point(u, v, 1))
        }
        wire([...line, line[0]], 0.009, tint(c, 1.14), cloth, 88)
      })
    }
    for (let s of [-1, 1]) {
      pillow(0.503 * s, 0.926, 0.51, 1.042, 0.653, 0.169, [-0.327, 0.03 * s, 0.037 * s], ivory, cloth)
      pillow(
        0.512 * s,
        0.898,
        0.781,
        0.936,
        0.5,
        0.144,
        [-0.38, -0.062 * s, -0.057 * s],
        s < 0 ? 0xc8ac8c : 0xd5baa3,
        cloth,
      )
      pillow(
        0.574 * s,
        0.906,
        1.021,
        0.513,
        0.5,
        0.113,
        [-0.364, 0.081 * s, -0.155 * s],
        s < 0 ? fir : 0xb66a42,
        s < 0 ? cloth : 12,
      )
    }
    pillow(0.008, 0.873, 1.111, 0.719, 0.309, 0.106, [-0.309, 0.014, 0.03], 0x896046, 11)
    // Record the original panel dimensions for the baked lighting atlas.
    const frameStart = a.p.length
    const printW = 1.68, printH = printW / 2
    B(0, 1.963, 0.099, printW + 0.16, printH + 0.16, 0.062, black, wood)
    B(0, 1.963, 0.135, printW + 0.127, printH + 0.127, 0.021, gold, metal)
    B(0, 1.963, 0.151, printW + 0.104, printH + 0.104, 0.013, ivory, cloth)
    a.put(new T.PlaneGeometry(printW, printH), 0, 1.963, 0.161, 1, 1, 1, 0xffffff, 20)
    a.bedroomPrint = [frameStart, a.p.length, printW, printH]
    for (let x of [-0.43, 0.43]) B(x, 2.531, 0.233, 0.019, 0.022, 0.349, gold, metal)
    B(0, 2.522, 0.405, 1.127, 0.049, 0.058, gold, metal, null, 0.016)
    B(0, 2.493, 0.405, 1.086, 0.012, 0.047, glow(1.25), emissive)
    for (let s of [-1, 1]) {
      const x = s * 1.43
      B(x, 0.412, 0.406, 0.654, 0.253, 0.461, walnut, wood, null, 0.022)
      B(x, 0.411, 0.641, 0.625, 0.222, 0.028, oak, wood)
      B(x, 0.453, 0.671, 0.163, 0.014, 0.031, gold, metal)
      B(x, 0.551, 0.419, 0.686, 0.045, 0.489, 0x998674, 18)
      spot(x, .478, 6)
      if (s < 0) {
        stack(x - 0.065, 0.574, 0.415, 2, 0.94, 2)
        candle(x + 0.168, 0.574, 0.478, 0.109, 0.043)
      } else {
        vase(x + 0.042, 0.574, 0.376, 0.193, 8, 0x617064)
        cup(x - 0.164, 0.574, 0.531)
      }
    }
    // End bench with a saddle leather seat and brass foot caps
    for (let x of [-0.796, 0.796])
      for (let z of [2.757, 3.112]) {
        B(x, 0.203, z, 0.049, 0.359, 0.051, ash, wood)
        B(x, 0.058, z, 0.052, 0.069, 0.054, gold, metal)
      }
    B(0, 0.342, 2.934, 1.773, 0.072, 0.464, ash, wood)
    B(0, 0.438, 2.934, 1.817, 0.133, 0.479, 0x935133, 11, null, 0.061)
    for (let j of [-1, 1]) B(0.622 * j, 0.507, 2.934, 0.053, 0.009, 0.441, 0x52342b, 11)
    stack(0.311, 0.506, 2.935, 2, 1.063, 'cat')
  })
  block(-1.871, -12.96, 2.38, 2.166)
  for (let z of [-11.53, -14.39]) block(-2.735, z, 0.547, 0.699)
  block(-0.202, -12.96, 0.489, 1.809)
  a.beddingEnd = a.i.length
  // Wardrobe, writing alcove and lounge chair
  B(4.558, 1.346, -12.85, 0.674, 2.691, 2.588, ash, wood)
  for (let i = 0; i < 4; i++) {
    let z = -11.887 - i * 0.643
    B(4.196, 1.41, z, 0.067, 2.514, 0.635, tint(walnut, 0.88 + rand() * 0.21), wood)
    for (let j = 0; j < 8; j++) B(4.146, 1.41, z - 0.273 + j * 0.078, 0.041, 2.511, 0.053, oak, wood)
    B(4.09, 1.131, z + (i % 2 ? 0.24 : -0.24), 0.077, 0.553, 0.022, gold, metal)
  }
  block(4.49, -12.85, 0.814, 2.609)
  B(4.548, 0.742, -15.066, 0.714, 0.081, 1.801, oak, wood)
  B(4.677, 0.379, -15.873, 0.446, 0.718, 0.162, walnut, wood)
  B(4.715, 1.854, -15.07, 0.385, 0.071, 1.77, oak, wood)
  B(4.563, 1.813, -15.07, 0.033, 0.012, 1.684, glow(2), emissive)
  block(4.541, -15.066, 0.719, 1.813)
  group(4.597, 0.786, -15.077, -PI / 2, () => {
    photo(0.316, 0, -0.133, 0.311, 0.367, 47)
    stack(-0.484, 0, 0.043, 3, 0.958, 1)
    vase(0.576, 0, 0.043, 0.225, 5)
    const oldCup = a.i.length
    cup(-0.073, 0, 0.176)
    a.i.length = oldCup // Preserve the baked vertex addresses.
    stack(0.283, 1.105, -0.145, 4)
    vase(-0.42, 1.105, -0.11, 0.303, 0, 0xb68463)
  })
  seat(3.531, 0.01, -14.982, 1.313, 0.925, 0x9c653f)
  chisel(a, 1.984, -15.361, -0.624)
  Y(1.003, 0.234, -15.058, 0.213, 0.454, ash, wood, null, 0.083, 24)
  Y(1.003, 0.468, -15.058, 0.337, 0.068, oak, wood, null, 0.337, 32)
  block(1.003, -15.058, 0.64, 0.64)
  candle(0.929, 0.503, -15.106, 0.121, 0.047)
  // Preserve the cached vertex lighting offsets and random sequence only.
  const beforeCup = a.i.length
  cup(1.097, 0.503, -14.922)
  a.i.length = beforeCup
}
