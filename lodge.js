import { lightSprigs } from './sprig.js'
import {indexSurfaces} from './placement.js'
import {yarnTops} from './glass-carry.js'
import {floorItems} from './floor-data.js'
import {record,mountProps,register} from './props.js'
import { installScratcher } from './scratcher.js'
import { installCatBed } from './cat-bed.js'
import { placeIndex } from './seating.js'
import { mountSettings } from './dinner.js'
import { matrixDock, chassis } from './matrix.js'
import { designLibrary } from './library.js'
import { loftSofa } from './loft-sofa.js'
import { installDining } from './dining.js'
import { riskrem } from './riskrem.js'
import { wineRack } from './wine.js'
import {suitcase} from './suitcase.js'
import { julemiddag } from './julemiddag.js'
import { matpakke } from './matpakke.js'
import { flue } from './flue.js'
import {mountPantry} from "./pantry.js"
import { dish } from './feeding.js'
import { power } from './power.js'
import { beoplay } from './a9.js'
import { groceries } from './groceries.js'
import { gifts } from './gifts.js'
import { guestBed } from './guest.js'
import { sinkX as sx, sinkZ as sz, drainZ } from "./kitchen-sink.js"
import { slicer } from './slicer.js'
import { hearth } from './hearth.js'
import { kitchenBin } from './bin.js'
import { monstera } from './monstera.js'
import { patioChairs } from './vaughn.js'
import { cookiePlate } from './cookie-plate.js'
import { marzipan } from './marzipan.js'
import { brunost } from './brunost.js'
import { bonsaiSofa } from './sofa.js'
import { saucer } from './saucer.js'
import { refrigerator } from './refrigerator.js'
import { appendVinyl, vinylBounds } from './vinyl.js'
import { lcw } from './lcw.js'
import { fitBath, renderCabin, bathShadow } from './bath-view.js'
export { renderCabin }
import { bathroom } from './bathroom.js'
import { skis } from './skis.js'
import { office } from './office.js'
import { gallery } from './gallery.js'
import { bedroom } from './bedroom.js'
import { partition } from './geo.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
const ceramic = 17,
  brass = 0xb78851
import { workshop } from './decor.js'
import { unwrap } from './lightmap.js'
import * as T from 'three'
import { U, V, rand, mat, near, scene, add } from './main.js'
import {
  Batch,
  surface,
  cabinFrame,
  local,
  block,
  world,
  tint,
  stone,
  wood,
  metal,
  cloth,
  snow,
  leaf,
  emissive,
  glass,
  ice,
  opaque,
  transparent,
  quat,
  noise,
} from './geo.js'
const { PI, sin, cos, abs, max, min, sqrt, atan } = Math
const frame = 0x392b29,
  cedar = 0x65412e,
  oak = 0xae7651,
  black = 0x241d1c,
  bronze = 0x856044,
  ivory = 0xf6ede2,
  linen = 0xd3bfa6,
  slate = 0x676069
const tvX = 0.05, tvY = 4.53, tvZ = -7.55
export const television = { frame: { value: null }, visible: { value: false }, on: false }
const screenW = 1.952, screenH = screenW * 9 / 16
export let slider
let bedding
export function bedroomVisibility(eye) {
  if (!bedding) return
  if (!eye) {
    bathShadow()
    bedding.visible = true
    return
  }
  const p = local(eye.x, eye.y, eye.z)
  // The continuous opaque stretch of the shared wall occludes the entire
  // bed from this part of the lodge. Always include it in the solar pass.
  bedding.visible = !(p.z > -9.92 && p.x > -8.95 && p.x < 3.27 && p.y < 3.1 && p.y > 0.04)
}
export function lodge(samples, sculpture, circuits, cookies) {
  let a = new Batch(cabinFrame),
    b = new Batch(cabinFrame)
  if(samples)a.ranges=[]
  a.panels = []
  let B = (...args) => a.box(...args),
    L = (...args) => a.ball(...args),
    R = (...args) => a.rod(...args),
    Y = (...args) => a.cyl(...args)
  const { vase, stack, photo, candle, curate, pad, throwRug, cup, setting, group, pot, ring, wire, print } =
    workshop(a, b)
  let lamps = []
  const glow = (f = 5) => tint(0xffad55, f)
  function lamp(x, y, z, k) {
    lamps.push(new T.Vector4(x, y, z, k))
  }
  function sconce(x, y, z) {
    B(x, y, z - 0.053, 0.224, 0.443, 0.116, black, metal, null, 0.018)
    B(x, y, z, 0.17, 0.34, 0.18, 0x3b3027, metal, null, 0.021)
    for (let i of [-1, 1])
      for (let h of [-1, 1]) B(x + i * 0.066, y + h * 0.125, z + 0.094, 0.023, 0.098, 0.029, bronze, metal)
    for (let j = 0; j < 5; j++) B(x, y - 0.092 + j * 0.046, z + 0.107, 0.163, 0.013, 0.024, black, metal)
    for (let s of [-1, 1]) B(x, y + 0.171 * s, z, 0.14, 0.016, 0.132, glow(7), emissive)
    B(x, y, z + 0.092, 0.087, 0.196, 0.012, glow(2.6), emissive)
    lamp(x, y, z + 0.254, 2.63)
  }
  function masonry(x, y, z, w, h, d, split = 0) {
    const core = (x, y, z, w, h, d) => B(x, y + h / 2, z, w - .078, h, d - .018, 0x524b47, stone)
    const shift = a.uvShift
    if (!split) core(x, y, z, w, h, d)
    else {
      core(x, y, z, w, 5.47, d)
      a.uvShift = 0
      core(flue.x, flue.base, flue.z, 1.62, flue.shoulder - flue.base, .91)
      a.uvShift = shift
    }
    let rows = Math.round(h / 0.209),
      levels = Array.from({ length: rows }, () => 0.66 + rand() * 0.667)
    // Reuse the upper courses of the facade pier on the ridge. Preserve
    // the original stone count, UV random sequence and furniture layout.
    const seam = levels.slice(0, split).reduce((a,b) => a+b, 0)
    let total = levels.reduce((x, y) => x + y, 0),
      base = y
    for (let j = 0; j < rows; j++) {
      const upper = split && j >= split
      if (split && j === split) base = flue.base
      const factor = !split ? h / total : upper ? (flue.shoulder-flue.base)/(total-seam) : 5.47/seam
      let height = factor * levels[j],
        top = base + height / 2,
        edge = -w / 2
      while (edge < w / 2 - 0.001) {
        let u = 0.166 + rand() * 0.448
        if (edge + u > w / 2 - 0.173) u = w / 2 - edge
        let g = new RoundedBoxGeometry(
            u * (upper ? 1.62 / w : 1) - 0.007,
            height - 0.008,
            (upper ? .91 : d) + 0.03 + rand() * 0.063,
            1,
            0.019 + rand() * 0.023,
          ),
          p = g.attributes.position
        let phase = rand() * 91
        for (let i = 0; i < p.count; i++) {
          let X = p.getX(i),
            Y = p.getY(i),
            Z = p.getZ(i)
          p.setXYZ(
            i,
            X + 0.011 * sin(Y * 21 + phase + Z * 7),
            Y + 0.011 * cos(phase + X * 16 + Z * 5),
            Z + 0.026 * sin(phase + X * 9 + Y * 15),
          )
        }
        a.put(
          g,
          upper ? flue.x + (edge + u / 2) * 1.62 / w : x + edge + u / 2,
          top,
          upper ? flue.z : z,
          1,
          1,
          1,
          tint([0x847c72, 0x686569, 0x625f5b, 0x66656a][~~(rand() * 4)], 0.71 + rand() * 0.44),
          stone,
          [0.012 * (rand() - 0.5), 0.037 * (rand() - 0.5), 0.026 * (rand() - 0.5)],
        )
        edge += u
      }
      base += height
    }
  }
  function panel(x, y, z, w, h, d) {
    let count = Math.ceil(max(w, d) / 0.166),
      hor = w > d
    for (let i = 0; i < count; i++)
      B(
        x + (hor ? w * ((i + 0.5) / count - 0.5) : 0),
        y,
        z + (hor ? 0 : d * ((i + 0.5) / count - 0.5)),
        hor ? w / count : w,
        h,
        hor ? d : d / count,
        tint(cedar, 0.6 + rand() * 0.46),
        wood,
      )
  }
  // Cantilever deck, foundation and snow-covered approach
  B(-1.59, -0.27, -3.28, 15.5, 0.47, 14.36, frame, wood)
  for (let i = 0; i < 78; i++) {
    let z = 3.8075 - i * 0.184
    B(-1.59, -0.05, z, 15.55, 0.097, 0.184, tint(z > 0 ? 0x996e53 : oak, 0.77 + rand() * 0.34), wood)
  }
  B(-1.59, -0.18, 3.928, 15.56, 0.338, 0.104, 0x614338, wood, null, 0.018)
  B(-1.59, -0.425, 3.92, 15.56, 0.11, 0.11, black, metal)
  for (let x of [-8.8, -6, -2, 2, 5.58]) {
    B(x, -3.22, 3.32, 0.48, 5.71, 0.48, 0x514449, stone)
    R(V(x, -1.69, 3.32), V(x + 1.12, -0.41, 3.32), 0.12, frame, wood)
  }
  panel(-1.58, -2.34, 2.31, 15.1, 4, 0.25)
  for (let x of [-9.08, 5.91]) panel(x, -2.31, -3.9, 0.29, 4, 12.7)
  for (let i = 0; i < 5; i++) {
    let z = 4.131 + i * 0.379,
      y = -0.156 * (i + 1)
    B(3.8, y - 0.19, z, 3.24, 0.38, 0.389, frame, wood)
    B(3.8, y - 0.044, z, 3.35, 0.09, 0.43, oak, wood, null, 0.015)
    for (let s of [-1, 1]) {
      B(3.8 + s * 1.42, y - 0.082, z + 0.212, 0.337, 0.047, 0.032, glow(9), emissive)
      if (i % 2 === 0) lamp(3.8 + s * 1.42, y + 0.084, z + 0.278, 0.315)
      for (let k = 0; k < 3; k++) rand() // preserve the original furniture seed
    }
  }
  function rail(x, z, x2, z2, h = 1.045, floor = 0) {
    let count = Math.ceil(Math.hypot(x - x2, z - z2) / 1.64)
    for (let i = 0; i <= count; i++) {
      let u = x + ((x2 - x) * i) / count,
        t = z + ((z2 - z) * i) / count
      B(u, floor + h * 0.5, t, 0.046, h, 0.046, black, metal)
      B(u, floor + 0.023, t, 0.121, 0.048, 0.124, 0x584837, metal)
      B(u, floor + 0.078, t, 0.069, 0.114, 0.071, black, metal)
      for (let v of [0.166, h - 0.156])
        B(u, floor + v, t, x === x2 ? 0.061 : 0.118, 0.052, x === x2 ? 0.118 : 0.061, 0x927456, metal)
      if (i < count)
        b.box(
          u + ((x2 - x) * 0.5) / count,
          floor + h * 0.51,
          t + ((z2 - z) * 0.5) / count,
          abs(x2 - x) / count || 0.024,
          h - 0.086,
          abs(z2 - z) / count || 0.024,
          ivory,
          glass,
        )
    }
    B((x + x2) / 2, h + floor, (z + z2) / 2, abs(x - x2) + 0.068, 0.048, abs(z - z2) + 0.068, bronze, metal)
    if (x === 6.02) z2 = -7.25
    block((x + x2) / 2, (z + z2) / 2, abs(x - x2) + 0.05, abs(z2 - z) + 0.05, floor, floor + h)
  }
  rail(-9.29, 3.855, -4.95, 3.855)
  rail(-9.29, 3.855, -9.29, -1)
  // Terminate the side deck at the sauna. Keep the original nine panels
  // for the seeded geometry and resize them after lightmap allocation.
  const railStarts = [a.p.length,b.p.length]
  rail(6.02, 3.82, 6.02, -10.29)
  const railEnds = [a.p.length,b.p.length]
  // Snow is now a continuous surface in thaw.js. Retain the seeded layout.
  for (let k = 0; k < 148; k++) rand()
  // Pitched roof, verge flashing, projecting eaves
  let angle = atan(0.49),
    slope = sqrt(1 + 0.49 * 0.49)
  for (let s of [-1, 1]) {
    let turn = [0, 0, -s * angle]
    for (let z of [0.77, -10.67]) {
      B(s * 2.873, 5.53, z, 5.81 * slope, 0.362, 0.29, frame, wood, turn, 0.036)
      B(s * 2.889, 5.64, z + 0.03, 5.89 * slope, 0.092, 0.33, black, metal, turn)
    }
    B(s * 2.875, 5.515, -4.955, 5.76 * slope, 0.311, 11.6, cedar, wood, turn)
    for (let i = 0; i < 33; i++) {
      let u = ((i + 0.5) * 5.75) / 33
      B(u * s, 6.737 - u * 0.49, -4.95, 0.1941, 0.048, 11.55, tint(oak, 0.75 + rand() * 0.24), wood, turn)
    }
    B(s * 2.923, 5.825, -4.955, 5.947 * slope, 0.356, 11.89, 0xfffaff, snow, turn, 0.17)
    for (let i = 0; i < 55; i++) {
      let x = rand() * 5.81,
        y = 7.08 - 0.49 * x,
        len = 0.034 + 0.48 * rand() ** 3
      b.cyl(
        s * x,
        y - len * 0.43,
        0.955 + rand() * 0.05,
        0.002,
        len,
        ivory,
        ice,
        [rand() * 0.07, 0, 0.023],
        0.012 + rand() * 0.029,
        6,
      )
    }
    for (let z = -10; z < 1; z += 1.86) B(s * 5.09, 3.92, z, 0.9, 0.195, 0.16, frame, wood, turn)
    B(s * 5.71, 4.043, -4.95, 0.19, 0.391, 11.63, frame, wood)
  }
  B(0, 6.632, -4.94, 0.236, 0.325, 11.64, frame, wood)
  // Build each downlight in beam coordinates, measured from its underside.
  const downlights = []
  const beamDepth = 0.14
  for (const z of [-0.25, -5.84, -9.62])
    for (const s of [-1, 1]) {
      const onBeam = (fn) => group(2.44 * s, 5.441, z, [0, 0, -s * angle], fn)
      onBeam(() => {
        B(0, 0, 0, 4.96 * slope, beamDepth, 0.185, frame, wood)
        for (let i = 0; i < 4; i++) {
          const x = s * (1.25 + i * 0.91 - 2.44) * slope
          const underside = -beamDepth / 2
          B(x, underside - 0.019, 0, 0.081, 0.008, 0.093, glow(4), emissive)
          // Add trim after furnishing so seeded material choices remain stable.
          downlights.push(() => onBeam(() => {
            B(x, underside - 0.008, 0, 0.111, 0.022, 0.123, bronze, metal, null, 0.004)
          }))
        }
      })
    }
  B(-7.12, 3.29, -5.13, 5.64, 0.31, 10.73, frame, wood, [0, 0, 0.089])
  // Terminate the kitchen snow inside the timber wall above the stairs.
  // Move along the slope to keep the outer eave and snow depth fixed.
  const pitch = 0.089, kitchenWall = -4.97
  const snowWidth = 5.83 / 2 + (kitchenWall + 7.13) / cos(pitch)
  const inset = (5.83 - snowWidth) / 2
  B(-7.13 - inset * cos(pitch), 3.591 - inset * sin(pitch), -5.13,
    snowWidth, 0.34, 10.96, 0xffffff, snow, [0, 0, pitch], 0.161)
  for (let i = 0; i < 31; i++) {
    let x = (i - 15) * 0.178
    B(
      -7.15 + x,
      3.169 + 0.089 * x,
      -5.13,
      0.179,
      0.092,
      10.68,
      tint(oak, 0.77 + 0.27 * rand()),
      wood,
      [0, 0, 0.089],
    )
  }
  B(-7.093, 0.073, -0.999, 4.19, 0.147, 0.162, frame, metal)
  B(-9.107, 0.073, -5.521, 0.178, 0.147, 9.15, frame, metal)
  B(-7.11, 3.186, 0.221, 5.592, 0.199, 0.127, frame, wood, [0, 0, 0.089])
  B(-7.11, 3.261, 0.298, 5.64, 0.043, 0.066, black, metal, [0, 0, 0.089])
  for (let i = 0; i < 46; i++)
    b.cyl(-9.83 + rand() * 4.73, 3.005, 0.307, 0.004, 0.08 + rand() * 0.44, ivory, ice, null, 0.024, 6)
  // Timber walls and panorama glazing
  panel(4.98, 2.21, -5.039, 0.172, 4.42, 10.2)
  block(4.98, -5.05, 0.21, 10.33, 0, 6)
  // Shorten boards above the bedroom passage, preserving the slat spacing.
  for (let j = 0; j < 86; j++) {
    const x = -9.0715 + ((j + 0.5) * 14.183) / 86
    const sill = x > 3.3 && x < 4.635 ? 2.397 : 0
    B(x, (3.28 + sill) / 2, -10.05, 14.183 / 86, 3.28 - sill, 0.21, tint(cedar, 0.6 + rand() * 0.46), wood)
  }
  block(-2.89, -10.05, 12.52, 0.27, 0, 8)
  block(4.82, -10.05, 0.58, 0.27, 0, 8)
  block(3.95, -10.05, 1.2, 0.27, 2.39, 8)
  for (let x = -4.88; x < 5; x += 0.152) {
    let y = 6.802 - 0.49 * abs(x)
    if (x > -3.71 && x < -1.29) {
      B(x, (y + 4.86) * 0.5, -10.059, 0.152, y - 4.86, 0.198, tint(cedar, 0.62 + rand() * 0.41), wood)
      continue
    }
    B(x, (y + 3.217) * 0.5, -10.059, 0.152, y - 3.217, 0.198, tint(cedar, 0.62 + rand() * 0.41), wood)
  }
  b.box(-2.497, 4.034, -10.048, 2.49, 1.687, 0.026, ivory, glass)
  for (let x of [-3.683, -2.49, -1.285]) B(x, 4.061, -10.057, 0.082, 1.74, 0.23, frame, metal)
  B(-2.494, 4.864, -10.055, 2.49, 0.105, 0.208, frame, wood)
  for (let x of [-4.97, -2.89, -0.86, 0.86, 2.74, 4.93]) {
    let h = 6.8 - 0.49 * abs(x),
      sz = abs(x) > 0.9 ? 0.151 : 0.102
    B(x, h * 0.5, 0, sz, h, 0.216, black, wood)
    B(x, h * 0.5, 0.119, 0.044, h, 0.041, 0x4d3931, metal)
  }
  B(0, 4.806, 0.01, 0.123, 3.855, 0.205, black, wood)
  B(0, 2.857, 0, 10, 0.178, 0.222, black, wood)
  B(0, 0.064, 0, 9.97, 0.11, 0.132, black, wood)
  for (let s of [-1, 1]) {
    B(2.47 * s, 5.5, 0.012, 5.04 * slope, 0.16, 0.212, frame, wood, [0, 0, -s * angle])
    b.box(2.48 * s, 3.49, 0, 4.96, 1.21, 0.028, ivory, glass)
    b.tri(V(0, 4.09, 0), V(4.97 * s, 4.09, 0), V(0, 6.697, 0), ivory, glass)
    for (let u of [1.867, 3.838]) {
      let h = 6.756 - 0.49 * u - 2.882
      B(s * u, 2.882 + h / 2, 0.022, 0.059, h, 0.132, black, metal)
    }
  }
  b.box(-2.918, 1.45, 0, 4.123, 2.74, 0.02, ivory, glass)
  b.box(1.814, 1.45, 0, 1.91, 2.74, 0.02, ivory, glass)
  block(-2.945, 0, 4.12, 0.18)
  block(1.821, 0, 1.922, 0.18)
  let sliding = new Batch(cabinFrame)
  sliding.box(0, 1.441, 0.043, 1.638, 2.706, 0.018, ivory, glass)
  slider = sliding.emit(transparent, scene)
  let trim = new Batch(cabinFrame)
  for (let s of [-1, 1]) {
    trim.box(s * 0.795, 1.43, 0.071, 0.036, 2.675, 0.07, frame, metal)
  }
  trim.box(0.67, 1.22, 0.144, 0.039, 0.62, 0.074, bronze, metal)
  slider.add(new T.Mesh(trim.geo(), opaque))
  panel(4.504, 2.22, -0.044, 0.88, 4.44, 0.21)
  B(3.708, 1.398, 0, 0.768, 2.79, 0.19, frame, wood)
  for (let i = 0; i < 5; i++) B(3.405 + 0.151 * i, 1.365, 0.085, 0.141, 2.661, 0.035, cedar, wood)
  B(3.962, 1.236, 0.166, 0.038, 0.758, 0.055, bronze, metal)
  block(3.87, 0, 2.31, 0.25)
  const pierStart = a.p.length
  masonry(2.99, 0, -0.058, 1.157, 7.41, 1.06, 23)
  // Follow the ceiling pitch only at the head of the front pier.
  for (let i = pierStart; i < a.p.length; i += 3) {
    const q = local(a.p[i], a.p[i+1], a.p[i+2])
    if (q.x > 2 && q.y > 4.55) a.p[i+1] += (.49*(2.99-q.x) - .018)*(q.y-4.55)/.92
  }
  block(2.99, 0, 1.3, 1.2, 0, 7)
  const { x: cx, z: cz, shoulder } = flue
  B(cx, shoulder, cz, 1.73, .113, 1.10, frame, stone)
  for (const side of [-1, 1])
    for (const end of [-1, 1])
      B(cx + .71 * side, shoulder + .182, cz + .41 * end, .075, .43, .07, black, metal)
  B(cx, shoulder + .363, cz, 1.89, .102, 1.23, black, metal)
  B(cx, shoulder + .432, cz, 1.85, .082, 1.20, ivory, snow, null, .037)
  const shift = a.uvShift
  a.uvShift = 0
  B(cx, shoulder + .117, cz, 1.13, .139, .68, 0x181719, metal, null, .014)
  a.uvShift = shift
  sconce(2.99, 2.114, 0.593)
  sconce(4.574, 2.052, 0.185)
  for (let x of [-9.08, -7.722, -6.41, -4.947]) B(x, 1.514, -0.992, 0.129, 3.177, 0.164, frame, wood)
  b.box(-7, 1.519, -0.991, 4.26, 3.055, 0.026, ivory, glass)
  block(-7, -0.99, 4.32, 0.17)
  for (let z = -1; z >= -10; z -= 1.47) B(-9.107, 1.437, z, 0.16, 2.962, 0.128, frame, wood)
  b.box(-9.107, 1.448, -5.521, 0.02, 2.951, 9.15, ivory, glass)
  block(-9.1, -5.53, 0.196, 9.2)
  panel(-4.966, 2.279, -0.472, 0.388, 4.576, 1.194)
  panel(kitchenWall, 3.798, -5.51, 0.176, 1.226, 9.1)
  sconce(-4.94, 2.018, 0.237)
  for (let x of [-4.63, 4.662]) {
    for (let j = 0; j < 12; j++) {
      let d = sin(j * 1.3)
      B(
        x + (0.5 - j / 11) * 0.6,
        1.382,
        -0.275 + 0.05 * d,
        0.081,
        2.73,
        0.127,
        tint(linen, 0.63 + d * 0.19),
        cloth,
        null,
        0.036,
      )
    }
  }
  // Preserve the procedural seed for the rest of the cabin.
  for (let i = 0; i < 20; i++) rand()
  block(4, 0.31, 0.65, 0.44, 0, 2.04)
  // Stainless shoe plates and timber threshold at the glazed entrance
  for (let s of [-1, 1]) {
    B(s * 0.851, 1.389, 0.147, 0.052, 2.768, 0.071, 0x332a28, metal)
    B(s * 0.915, 1.403, 0.126, 0.079, 2.817, 0.042, 0x694933, wood)
    for (let j of [0, 1]) {
      B(s * 1.621, 2.782 - j * 2.624, 0.13, 1.423, 0.033, 0.054, 0x584034, metal)
      B(-6.983, 3.049 - j * 2.938, -0.901, 4.351, 0.111, 0.126, black, wood)
    }
    B(s * 2.894, 5.411, 0.921, 5.92 * slope, 0.057, 0.083, 0x4b3530, wood, [0, 0, -s * angle])
    for (let j = 0; j < 12; j++) {
      let x = s * (0.25 + j * 0.48),
        y = 5.411 + (2.894 - abs(x)) * 0.49
      R(V(x, y, 0.926), V(x, y, 0.973), 0.017, 0x73574a, metal, 0.017, 8)
    }
    for (let u of [1.77, 3.78]) {
      // The eave trim and lens share the cladding normal.
      group(u * s, 6.737 - 0.49 * u, 0.513, [0, 0, -s * angle], () => {
        Y(0, -0.054, 0, 0.094, 0.077, black, metal, null, 0.094, 16)
        Y(0, -0.096, 0, 0.073, 0.017, glow(5), emissive, null, 0.073, 16)
      })
    }
  }
  for (let j = 0; j < 3; j++) B(0, 0.013, 0.114 + j * 0.034, 1.67, 0.024, 0.016, bronze, metal)
  for (let z = -1.8; z > -9.84; z -= 2.23) {
    B(5.134, 2.174, z, 0.143, 4.348, 0.169, frame, wood)
    B(5.18, 2.024, z, 0.194, 0.269, 0.146, black, metal)
    for (let j of [-1, 1]) B(5.191, 2.024 + j * 0.141, z, 0.153, 0.016, 0.104, glow(4), emissive)
  }
  function lantern(x, y, z, k) {
    group(x, y, z, 0, () => {
      B(0, 0.028, 0, k, 0.056, k, black, metal)
      for (let i of [-1, 1])
        for (let j of [-1, 1])
          B(k * 0.462 * i, k * 0.76, k * 0.462 * j, 0.016, k * 1.42, 0.016, bronze, metal)
      B(0, k * 1.49, 0, k, 0.049, k, black, metal)
      Y(0, k * 1.59, 0, k * 0.44, 0.066, black, metal, null, k * 0.29)
      ring(0, k * 1.872, 0, k * 0.268, 0.008, bronze, metal, [0.031, -0.16, 0])
      candle(0, 0.056, 0, k * 0.711, k * 0.233)
      Y(0, 0.038 + k * 0.635, 0, k * 0.231, 0.089, glow(3.483), emissive)
    })
  }
  lantern(1.919, 0, 3.512, 0.31)
  lantern(1.616, 0, 3.296, 0.233)
  lantern(-8.931, 0, 3.413, 0.392)
  lantern(-5.329, 0, 3.473, 0.34)
  lantern(5.719, 0, 3.437, 0.24)

  // Fireplace, double-height lounge, loft and staircase
  B(-0.008, 3.003, -8.253, 9.82, 0.25, 3.55, oak, wood)
  B(0.464, 3.012, -6.425, 8.77, 0.298, 0.142, frame, wood)
  B(4.35, 3.01, -5.73, 1.32, 0.245, 1.406, oak, wood)
  rail(-3.51, -6.54, 3.68, -6.54, 0.91, 3.13)
  rail(3.68, -6.54, 3.68, -5.08, 0.91, 3.13)
  rail(3.68, -5.08, 4.93, -5.08, 0.91, 3.13)
  for (let i = 0; i < 17; i++) {
    let z = -1.98 - (i + 0.5) * 0.265,
      y = (3.125 * (i + 1)) / 17
    B(-4.011, y * 0.5 - 0.021, z, 1.046, y - 0.034, 0.272, cedar, wood)
    B(-4.011, y - 0.034, z + 0.012, 1.087, 0.067, 0.285, oak, wood)
    if (i % 2 === 0) B(-3.487, y + 0.439, z, 0.04, 0.914, 0.043, black, metal)
  }
  R(V(-3.489, 1.01, -1.977), V(-3.489, 4.04, -6.5), 0.044, oak, wood)
  block(-3.49, -4.224, 0.09, 4.531, 0, 3.71)
  masonry(flue.x, 0, flue.z, 2.22, flue.base, 0.87)
  block(0.05, -6.95, 2.35, 1.12, 0, 6.5)
  hearth(a)
  // Retain the seeded layout of the original furnishings.
  for (let i = 0; i < 149; i++) rand()
  // Mantel clock with brass bezel, hands and ebonised base
  B(-0.284, 1.913, -6.147, 0.367, 0.065, 0.191, frame, wood, null, 0.021)
  R(V(-0.284, 2.094, -6.195), V(-0.284, 2.094, -6.081), 0.182, black, metal, 0.182, 36)
  R(V(-0.284, 2.094, -6.081), V(-0.284, 2.094, -6.071), 0.16, 0x241f1a, ceramic, 0.16, 36)
  ring(-0.284, 2.094, -6.064, 0.162, 0.014, brass, metal, [0, 0, 0], 36)
  for (let i = 0; i < 12; i++) {
    let t = (i * PI) / 6
    B(-0.284 + 0.129 * sin(t), 2.094 + 0.129 * cos(t), -6.062, 0.008, 0.028, 0.008, brass, metal, [0, 0, -t])
  }
  for (let [u, v] of [
    [-0.061, 0.037],
    [0.069, 0.084],
  ])
    R(V(-0.284, 2.094, -6.046), V(-0.284 + u, 2.094 + v, -6.046), 0.006, brass, metal)
  L(-0.284, 2.094, -6.041, 0.014, 0.014, 0.014, brass, metal)
  vase(0.283, 1.88, -6.096, 0.206, 6, 0x443127)
  function shelves(x, z, w, h, floor = 0) {
    // Fit the back and boards between the stiles, keeping the front edges fixed.
    const stile = 0.065
    const span = w - 2 * stile
    const backFace = -0.144 + 0.1 / 2
    B(x, h / 2 + floor, z - 0.144, span, h, 0.1, frame, wood)
    for (let s of [-1, 1]) B(x + (s * (w - stile)) / 2, h / 2 + floor, z, stile, h, 0.412, cedar, wood)
    let count = Math.round(h / 0.47)
    for (let i = 0; i < count; i++) {
      let y = floor + 0.098 + (i * (h - 0.12)) / count
      B(x, y, z + (0.2045 + backFace) / 2, span, 0.053, 0.2045 - backFace, oak, wood)
      B(x, y - 0.025, z + 0.156, span, 0.012, 0.026, glow(1.54), emissive)
      B(x, y, z + 0.2085, span, 0.013, 0.008, bronze, metal)
      curate(x, y + 0.027, z + 0.03, w, i + (x > 0 ? 2 : 0))
    }
    B(x, floor + h - 0.037, z + (0.214 + backFace) / 2, span, 0.072, 0.214 - backFace, oak, wood)
    B(x, floor + h - 0.074, z + 0.159, span, 0.015, 0.017, glow(1.54), emissive)
    if (!floor) block(x, z, w, 0.43, floor, floor + h)
  }
  // Keep the seeded book arrangements and furnishings beyond the removed left shelf.
  for (let i = 0; i < 1179; i++) rand()
  omitLoftItem(() => shelves(2.17, -6.423, 1.817, 2.78))
  // Preserve the seeded layout and vertex addresses used by the light atlas.
  // Retire both the opaque and transparent indices of the former furniture.
  function omitLoftItem(build) {
    const opaqueStart = a.i.length, glassStart = b.i.length
    build()
    a.i.length = opaqueStart
    b.i.length = glassStart
  }
  omitLoftItem(() => shelves(0.27, -9.73, 2.59, 2.248, 3.135))
  function seat(x, y, z, turn, w, c, blanket = false, collide = true) {
    let saved = a.base
    a.base = cabinFrame.clone().multiply(new T.Matrix4().makeRotationY(turn).setPosition(x, y, z))
    for (let s of [-1, 1])
      for (let t of [-1, 1])
        B(s * (w / 2 - 0.117), 0.119, t * 0.351, 0.079, 0.241, 0.078, frame, wood, [t * 0.19, 0, -s * 0.114])
    B(0, 0.221, 0, w, 0.157, 0.936, frame, wood, null, 0.049)
    const fabric = c === linen ? cloth : 11
    for (let s of [-1, 1]) {
      let u = s * (w / 2 - 0.071)
      pad(u, 0.462, 0, 0.153, 0.424, 0.971, c, fabric, null, 0.068)
      B(u, 0.677, 0, 0.157, 0.039, 0.913, oak, wood, null, 0.019)
      B(u, 0.427, 0.478, 0.066, 0.376, 0.039, 0x683819, wood, null, 0.014)
      for (let dz of [-0.35, 0.35]) Y(u, 0.697, dz, 0.013, 0.005, bronze, metal)
    }
    let n = w > 1.8 ? 3 : w > 1.45 ? 2 : 1
    for (let j = 0; j < n; j++) {
      let width = (w - 0.275) / n,
        u = (j - (n - 1) / 2) * width
      pad(u, 0.366, 0.064, width, 0.236, 0.828, c, fabric, null, 0.098)
      pad(u, 0.716, -0.324, width, 0.742, 0.269, tint(c, 0.87), fabric, [-0.2, 0, 0], 0.118)
      for (let h of [0.309, 0.428])
        wire(
          [
            V(u - width * 0.47, h, 0.437),
            V(u - width * 0.388, h, 0.482),
            V(u, h, 0.497),
            V(u + width * 0.388, h, 0.482),
            V(u + width * 0.47, h, 0.437),
          ],
          0.005,
          tint(c, 0.624),
          fabric,
          9,
        )
      if (j % 2 === 0) {
        pad(
          u + 0.091,
          0.726,
          -0.061,
          0.429,
          0.457,
          0.177,
          j === 0 ? 0xb87850 : 0x6a756d,
          j ? 12 : cloth,
          [-0.32, 0.067, 0.209],
          0.081,
          true,
        )
        if (n > 1)
          pad(
            u - 0.223,
            0.72,
            0.103,
            0.376,
            0.407,
            0.164,
            0xe9d9bf,
            cloth,
            [-0.373, -0.184, -0.139],
            0.074,
            true,
          )
      }
    }
    if (blanket) throwRug(-w / 2 + 0.163, 0.015)
    a.base = saved
    // Follow the angled armrests so their empty bounding-box corners stay walkable.
    if (!collide) return
    if (y > 3) block(x, z, w, .99, y, y + 1.02, .145, turn)
    else block(x, z, abs(cos(turn))*w + abs(sin(turn))*.91,
      abs(sin(turn))*w + abs(cos(turn))*.91, y, y + 1.02)
  }
  function table(x, y, z, w, d, h) {
    B(x, y + h - 0.064, z, w, 0.078, d, oak, wood, null, 0.033)
    B(x, y + h - 0.013, z, w - 0.022, 0.026, d - 0.022, 0xab7850, wood)
    for (let s of [-1, 1])
      for (let t of [-1, 1]) {
        let u = x + s * (w * 0.5 - 0.111),
          v = z + t * (d * 0.5 - 0.118)
        B(u, y + h * 0.5 - 0.045, v, 0.063, h - 0.099, 0.063, black, metal)
        B(u, y + 0.033, v, 0.067, 0.051, 0.067, bronze, metal)
      }
    block(x, z, w, d, y, y + h, y > 3 ? .115 : undefined)
  }
  B(0.38, 0.013, -3.69, 4.92, 0.034, 3.722, 0xc2b29d, 16)
  for (let i of [-1, 1])
    for (let j = 0; j < 88; j++) {
      let x = -1.998 + j * 0.054
      B(x, 0.018, -3.69 + i * 1.891, 0.033, 0.01, 0.082 + rand() * 0.052, linen, cloth, [0, rand() * 0.1, 0])
    }
  bonsaiSofa(a)
  lcw(a)
  table(0.288, 0.034, -3.48, 1.37, 0.884, 0.41)
  stack(0.112, 0.444, -3.39, 3, 1.216, 'coffee')
  vase(0.68, 0.444, -3.615, 0.239, 7, 0x848880)
  candle(0.723, 0.444, -3.258, 0.108, 0.041)
  cup(-0.156, 0.444, -3.705)
  seat(2.24, 3.13, -9.18, -0.613, 1.009, linen, true)
  omitLoftItem(() => seat(-1.82, 3.13, -9.14, 0.662, 1.122, 0x915631, false, false))
  table(0.138, 3.14, -7.855, 0.824, 0.564, 0.441)
  // Preserve the seeded layout of the remaining decor after removing five stems.
  for (let i = 0; i < 5 * (4 + 7 * 3); i++) rand()
  const lunchStart=a.i.length, toastFirst=a.p.length/3
  matpakke(a, 0.316, 3.581, -7.838)
  const toastEnd=a.p.length/3
  record(a,lunchStart,"sandwich plate",{food:"brunost toast",pieces:[a.sandwichEnd-lunchStart]})
  for (let i = 0; i < 5; i++) rand() // Preserve the five former cup UV offsets.
  // Kitchen and dining wing
  B(-6.85, 0.358, -9.534, 4.23, 0.716, 0.81, frame, wood)
  block(-6.85, -9.534, 4.23, 0.819)
  B(-6.85, 0.8, -9.102, 4.23, 0.16, 0.043, frame, wood)
  for (let i = 0; i < 7; i++) {
    let x = -8.65 + i * 0.603
    B(x, 0.493, -9.117, 0.598, 0.767, 0.093, 0x79492d, wood, null, 0.003)
    if (i !== 5) B(x, 0.755, -9.043, 0.205, 0.027, 0.074, brass, metal, null, 0.002)
    const cupboardStart=a.i.length
    B(x, 1.833, -9.478, 0.189, 0.023, 0.067, brass, metal, null, 0.002)

    B(x, 2.237, -9.764, 0.599, 1.074, 0.51, tint(0x70432c, 0.87 + rand() * 0.199), wood)
    if(i===3 && samples)a.i.length=cupboardStart
    B(x + 0.295, 2.246, -9.507, 0.009, 1.052, 0.007, 0x503222, wood)
    B(x, 1.706, -9.571, 0.593, 0.029, 0.061, glow(2), emissive)
  }
  // Integrated graphite oven with steel trims and backlit controls
  B(-5.632, 0.493, -9.049, 0.817, 0.758, 0.086, black, metal, null, 0.021)
  B(-5.632, 0.438, -8.997, 0.74, 0.48, 0.023, 0x101217, ceramic)
  for (let i = 0; i < 3; i++)
    B(-5.632, 0.266 + 0.129 * i, -8.981, 0.638, 0.008, 0.008, 0x393330, metal)
  for (let u of [-5.942, -5.322]) {
    R(V(u, 0.666, -9.04), V(u, 0.666, -8.905), 0.018, bronze, metal)
    R(V(u, 0.804, -9.027), V(u, 0.804, -8.948), 0.049, 0x939296, metal, 0.045, 20)
    B(u, 0.835, -8.946, 0.005, 0.023, 0.007, black, metal)
  }
  R(V(-6.014, 0.666, -8.913), V(-5.25, 0.666, -8.913), 0.024, 0xb2aaa7, metal, 0.024, 16)
  for (let j = 0; j < 5; j++)
    B(-5.713 + j * 0.041, 0.803, -8.998, 0.021, 0.018, 0.017, glow(1.7), emissive)
  // Honed slab backsplash with under-counter lighting
  B(-6.84, 1.355, -9.891, 4.224, 0.779, 0.087, 0x928b82, 18)
  B(-6.85, 1.701, -9.531, 4.217, 0.059, 0.058, bronze, metal)
  B(-6.85, 1.67, -9.511, 4.202, 0.009, 0.051, glow(4.2), emissive)
  B(-6.847, 2.81, -9.737, 4.258, 0.087, 0.571, frame, wood)
  B(-5.635, 0.978, -9.466, 0.924, 0.022, 0.619, black, ceramic)
  for (let i of [-1, 1])
    for (let j of [-1, 1])
      ring(-5.637 + i * 0.212, 0.991, -9.46 + j * 0.147, 0.126, 0.002, 0x726960)
  // Enamel kettle, spout, bail and lid
  let kettle = 0x46574d
  pot(-5.422, 0.991, -9.388, 0.186, 0.122, kettle, [
    [0, 0],
    [0.87, 0],
    [1, 0.14],
    [1, 0.44],
    [0.94, 0.66],
    [0.76, 0.921],
    [0.67, 1],
    [0, 1],
  ])
  pot(
    -5.422,
    1.177,
    -9.388,
    0.029,
    0.092,
    bronze,
    [
      [1, 0],
      [0.94, 0.5],
      [0.54, 0.91],
      [0, 1],
    ],
    metal,
  )
  Y(-5.422, 1.219, -9.388, 0.033, 0.036, black, wood)
  R(V(-5.528, 1.052, -9.388), V(-5.652, 1.191, -9.388), 0.048, kettle, ceramic, 0.021, 16)
  wire(
    [
      V(-5.316, 1.119, -9.388),
      V(-5.297, 1.281, -9.388),
      V(-5.422, 1.312, -9.388),
      V(-5.56, 1.281, -9.388),
      V(-5.53, 1.119, -9.388),
    ],
    0.011,
    brass,
  )
  R(V(-5.512, 1.309, -9.388), V(-5.329, 1.309, -9.388), 0.022, oak, wood)
  // Inset steel bowl. Four slabs leave the cabinet open beneath the rim.
  const steel = 0x78736c,
    satin = 0xc99a61
  function slab(left, right, back, front) {
    B(
      (left + right) / 2,
      0.923,
      (back + front) / 2,
      right - left,
      0.085,
      front - back,
      0x89827c,
      18,
    )
  }
  slab(-8.9825, sx - 0.354, -9.978, -9.088)
  slab(sx + 0.354, -4.7175, -9.978, -9.088)
  slab(sx - 0.354, sx + 0.354, -9.978, sz - 0.213)
  slab(sx - 0.354, sx + 0.354, sz + 0.213, -9.088)
  // Rolled flange, sloped inner walls and radiused bottom, swept as one mesh.
  const bowl = new T.BufferGeometry(),
    vertices = [],
    indices = []
  const profile = [
    [0.374, 0.233, 0.965, 0.015],
    [0.374, 0.233, 0.969, 0.015],
    [0.371, 0.23, 0.972, 0.014],
    [0.351, 0.21, 0.972, 0.018],
    [0.346, 0.205, 0.968, 0.022],
    [0.345, 0.204, 0.96, 0.023],
    [0.337, 0.196, 0.851, 0.026],
    [0.334, 0.193, 0.84, 0.027],
    [0.325, 0.184, 0.832, 0.028],
    [0.316, 0.175, 0.829, 0.029],
    [0.056, 0.056, 0.82, 0.055],
  ]
  for (const [i, [w, d, y, r]] of profile.entries()) {
    for (let j = 0; j < 20; j++) {
      const k = Math.floor(j / 5),
        theta = ((k + (j % 5) / 4) * PI) / 2
      vertices.push(
        (k === 0 || k === 3 ? 1 : -1) * (w - r) + r * cos(theta),
        y,
        (k < 2 ? 1 : -1) * (d - r) + r * sin(theta) + (i === profile.length - 1 ? drainZ - sz : 0),
      )
      const u = i * 20 + j,
        v = i * 20 + ((j + 1) % 20)
      if (i) indices.push(u - 20, u, v - 20, v - 20, u, v)
    }
  }
  bowl.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  bowl.setIndex(indices)
  bowl.computeVertexNormals()
  a.put(bowl, sx, 0, sz, 1, 1, 1, steel, metal)
  Y(sx, 0.818, drainZ, 0.059, 0.005, steel, metal, null, 0.059, 32)
  ring(sx, 0.821, drainZ, 0.052, 0.0025, satin)
  Y(sx, 0.821, drainZ, 0.043, 0.002, 0x24201b, metal, null, 0.043, 24)
  Y(sx, 0.823, drainZ, 0.039, 0.002, 0xa29a87, metal, null, 0.039, 24)
  for (let j = 0; j < 14; j++) {
    const t = (j * PI) / 7
    B(sx + 0.029 * cos(t), 0.8245, drainZ + 0.029 * sin(t), 0.013, 0.0015, 0.005, 0x161413, metal, [
      0,
      -t,
      0,
    ])
  }
  Y(sx, 0.826, drainZ, 0.009, 0.005, satin, metal)
  // Swivel spout and side lever
  const tapZ = -9.782
  Y(sx, 1.054, tapZ, 0.028, 0.176, satin, metal, null, 0.028, 24)
  for (const [y, r, h] of [
    [0.971, 0.043, 0.011],
    [0.982, 0.032, 0.012],
    [1.145, 0.026, 0.009],
  ])
    Y(sx, y, tapZ, r, h, satin, metal, null, r, 24)
  const reach = drainZ - tapZ
  const arch = new T.CatmullRomCurve3([
    V(0, 1.145, 0),
    V(0, 1.292, 0),
    V(0, 1.364, reach * .15),
    V(0, 1.397, reach * .5),
    V(0, 1.369, reach * .85),
    V(0, 1.304, reach),
    V(0, 1.227, reach),
  ])
  a.put(new T.TubeGeometry(arch, 28, 0.016, 12, false), sx, 0, tapZ, 1, 1, 1, satin, metal)
  Y(sx, 1.222, drainZ, 0.024, 0.058, steel, metal, null, 0.024, 20)
  ring(sx, 1.246, drainZ, 0.024, 0.0025, satin)
  Y(sx, 1.192, drainZ, 0.019, 0.004, black, metal)
  R(V(sx, 1.059, tapZ), V(sx + 0.111, 1.059, tapZ), 0.026, satin, metal, 0.026, 20)
  R(V(sx + 0.071, 1.059, tapZ), V(sx + 0.075, 1.059, tapZ), 0.027, black, metal, 0.027, 20)
  R(V(sx + 0.093, 1.069, tapZ), V(sx + 0.149, 1.128, tapZ), 0.007, satin, 77)
  for (let i = 0; i < 3; i++) {
    let x = -8.753 + 0.186 * i,
      h = 0.191 + i * 0.042
    Y(x, 0.966 + h / 2, -9.622, 0.077, h, i === 0 ? 0x292927 : 0xa7a19a, metal, null, 0.077, 20)
    Y(x, 0.979 + h, -9.622, 0.082, 0.028, oak, wood, null, 0.082, 20)
    Y(x, 1.004 + h, -9.622, 0.025, 0.024, oak, wood)
    ring(x, 0.966 + h, -9.622, 0.077, 0.002, brass)
  }
  // Espresso machine with portafilter, gauges and drip tray
  B(-6.895, 1.242, -9.638, 0.467, 0.552, 0.282, 0x383b38, ceramic, null, 0.038)
  B(-6.895, 1.026, -9.446, 0.456, 0.109, 0.338, black, metal, null, 0.024)
  B(-6.895, 1.436, -9.482, 0.489, 0.186, 0.319, 0x353432, metal, null, 0.031)
  for (let j = 0; j < 8; j++)
    B(-7.063 + j * 0.05, 1.083, -9.386, 0.036, 0.006, 0.192, 0x6f6864, metal)
  for (let j of [-1, 1]) {
    let x = -6.894 + j * 0.159
    R(V(x, 1.441, -9.348), V(x, 1.441, -9.284), 0.041, brass, metal, 0.041, 8)
    b.cyl(x, 1.59, -9.582, 0.054, 0.116, ivory, glass, null, 0.039, 16)
    ring(x, 1.533, -9.582, 0.054, 0.0025, steel)
    ring(x, 1.649, -9.582, 0.039, 0.003, steel)
  }
  R(V(-6.895, 1.44, -9.339), V(-6.895, 1.44, -9.307), 0.065, 0x19191a, ceramic, 0.065, 22)
  ring(-6.895, 1.44, -9.306, 0.061, 0.008, brass, metal, [0, 0, 0])
  R(V(-6.895, 1.44, -9.302), V(-6.928, 1.472, -9.302), 0.003, 0xf48d43, metal)
  Y(-6.895, 1.315, -9.395, 0.073, 0.111, brass, metal, null, 0.079, 20)
  R(V(-6.895, 1.307, -9.395), V(-6.774, 1.299, -9.143), 0.017, black, wood, 0.029)
  for (let i = 0; i < 13; i++) {
    const t = (i - 6) * 0.35
    B(
      -6.895 + 0.048 * sin(t),
      1.44 + 0.048 * cos(t),
      -9.304,
      0.0025,
      0.009,
      0.002,
      ivory,
      ceramic,
      [0, 0, -t],
    )
  }
  Y(-6.902, 1.087, -9.384, 0.093, 0.008, ivory, ceramic, null, 0.097, 24)
  cup(-6.902, 1.091, -9.384)
  for (let j = 0; j < 2; j++) {
    let x = -6.405 + j * 0.221
    B(x, 1.167, -9.762, 0.266, 0.423 - j * 0.084, 0.042, oak, wood, [-0.143, 0, 0.036], 0.021)
    B(x, 1.397 - j * 0.043, -9.793, 0.072, 0.143, 0.034, oak, wood, [-0.143, 0, 0.036], 0.016)
    ring(x, 1.424 - j * 0.043, -9.781, 0.014, 0.004, brass, metal, [0, 0, 0])
  }
  // Preserve the seeded layout after removing the vase and stems.
  for (let i = 0; i < 206; i++) rand()
  const dessertStart=a.i.length
  const [pigStart,pigEnd]=marzipan(a)
  record(a,dessertStart,"marzipan pig",{food:"marzipan pig",pieces:[a.pigEnd-dessertStart]})
  // Keep subsequent irradiance and circuit addresses in the shipped bake.
  // The napkin sprigs use spare slots without shifting subsequent light samples.
  const spare=pigStart+23255-pigEnd
  if(spare<0)throw Error('Rebuild counter lighting')
  for(const [buffer,stride] of [[a.p,3],[a.n,3],[a.u,2],[a.a,4]]){
    const end=buffer.length
    buffer.length+=spare*stride
    buffer.fill(0,end)
  }

  a.sprigs={next:pigEnd,limit:pigEnd+spare,groups:[]}
  const dining = [], dishes = []
  table(-6.943, 0, -5.178, 1.095, 2.968, 0.786)
  for (let s of [-1, 1])
    for (let j = -1; j <= 1; j++) {
      let z = -5.128 + j * 0.941,
        x = -6.948 + s * 0.915
      // Retain the original light probes and seeded offsets, but omit
      // the proxy triangles from the rendered cabin.
      const first = a.p.length / 3, start = a.i.length
      B(x, 0.427, z, 0.49, 0.105, 0.508, linen, cloth, null, 0.049)
      for (let u of [-1, 1])
        for (let f of [-1, 1]) B(x + u * 0.173, 0.198, z + f * 0.184, 0.056, 0.415, 0.049, cedar, wood)
      B(x + s * 0.242, 0.684, z, 0.098, 0.568, 0.516, oak, wood, [0, 0, -s * 0.106], 0.049)
      dining.push({ x, z, s, first, end: a.p.length / 3 })
      if (samples) a.i.length = start
      block(x, z, 0.574, 0.531)
      setting(-6.948 + s * 0.299, 0.786, z, s, samples ? dishes : null, placeIndex(s,j))
    }
  julemiddag(a, -6.948, .786, -5.078)
  for(let i=0;i<308;i++)rand() // Keep subsequent seeded decor identical.
  for (let j of [-1, 1]) candle(-6.938, 0.786, -5.07 + j * 0.431, 0.16, 0.036)
  function pendant(x, y, z, ceiling, k, r = 0.16) {
    R(V(x, y, z), V(x, ceiling, z), 0.014, black, metal)
    let c = 0x4b4036
    Y(x, ceiling - 0.051, z, 0.098, 0.094, black, metal)
    Y(x, y + 0.218, z, 0.031, 0.19, bronze, metal)
    for (let i = 0; i < 3; i++) {
      let radius = r * (1.462 - 0.283 * i),
        base = y + i * 0.068
      pot(
        x,
        base,
        z,
        0.119,
        radius,
        i === 1 ? 0xad7746 : c,
        [
          [0.15, 0],
          [0.97, 0],
          [1, 0.047],
          [0.97, 0.134],
          [0.73, 0.684],
          [0.54, 0.908],
          [0.19, 1],
          [0, 1],
        ],
        metal,
        26,
      )
      ring(x, base + 0.006, z, radius * 0.982, 0.004, 0xd09758)
      Y(x, base - 0.006, z, 0.824 * radius, 0.019, tint(0xffb65b, 4), emissive, null, 0.824 * radius, 24)
    }
    L(x, y - 0.041, z, r * 0.71, r * 0.398, r * 0.71, glow(6), emissive, null, 16)
    lamp(x, y - 0.21, z, k)
  }
  for (let j = 0; j < 3; j++) pendant(-6.928, 2.089, -6.083 + j * 0.996, 3.29, 1.423)
  // Stagger the wider shades below the two roof planes and central ridge beam.
  for (const [x, y, z, diameter, power] of [
    [-1.09, 3.46, -2.02, .91, 2.41],
    [0, 3.94, -2.37, 1.12, 2.65],
    [1.09, 3.08, -2.16, .91, 2.11],
  ]) {
    const ceiling = x ? 6.737 - .49 * abs(x) - .024 * slope : 6.632 - .325 / 2
    saucer(a, x, y, z, diameter, ceiling, -Math.sign(x) * angle, 13)
    lamp(x, y, z, power)
  }
  // Preserve the seeded finishes after removing the 13 counter pendant parts.
  for (let i = 0; i < 13; i++) rand()
  // Framed ski painting beside the lounge
  const printW = 2.057, printH = printW * 941 / 1672

  const lightY = 1.986 + printH / 2 + 0.14
  // Back panel ends at x=4.795. Recess the level print 12 mm behind the rails.
  B(4.834, 1.986, -3.636, .078, printH+.146, printW+.146, frame, wood, null, .008)
  const oldShift = a.uvShift
  a.uvShift = 0
  for (const side of [-1,1]) {
    B(4.789, 1.986 + side*(printH+.0735)/2, -3.636, .022, .0815, printW+.155, frame, wood, null, .003)
    B(4.789, 1.986, -3.636 + side*(printW+.0735)/2, .022, printH-.008, .0815, frame, wood, null, .003)
  }
  a.uvShift = oldShift
  rand() // retain the second original panel's texture offset sequence
  a.put(new T.PlaneGeometry(printW, printH, 48, 27), 4.79, 1.986, -3.636, 1, 1, 1, 0xffffff, 25, [0, -PI / 2, 0])
  for (let i of [-1, 1]) B(4.634, lightY, -3.636 + i * 0.33, 0.332, 0.023, 0.026, bronze, metal)
  B(4.484, lightY - 0.021, -3.636, 0.081, 0.065, 0.946, bronze, metal, null, 0.024)
  B(4.484, lightY - 0.056, -3.636, 0.069, 0.012, 0.936, glow(2), emissive)

  Y(2.973, 3.164, -8.519, 0.267, 0.045, frame, metal)
  Y(2.973, 3.762, -8.519, 0.022, 1.186, bronze, metal)
  Y(2.973, 4.438, -8.519, 0.309, 0.388, tint(0xffbc66, 1.72), emissive, null, 0.197, 24)
  L(2.973, 4.256, -8.519, 0.089, 0.097, 0.088, glow(5), emissive)
  B(0.25, 3.14, -8.386, 4.752, 0.019, 2.053, 0xaf8f73, cloth)
  for (let j of [-1, 1]) B(0.25, 3.155, -8.386 + j * 0.864, 4.698, 0.009, 0.079, 0x774f37, cloth)
  B(-6.945, 0.011, -5.134, 3.179, 0.018, 3.958, 0xab9180, 12)

  // Preserve the procedural sequence used by the firepit and remaining props.
  for (let i = 0; i < 271; i++) rand()
  const instanceChairs = patioChairs(a)
  pot(
    -5,
    0.006,
    2.68,
    0.463,
    0.761,
    0x51433c,
    [[0,0],[.403,0],[.414,.03],[.414,.124],[.39,.142],[.39,.18],
     [.53,.226],[.676,.303],[.793,.408],[.884,.536],[.95,.71],[.988,.88],
     [1,.987],[1,1],[.986,1],[.971,.881],[.927,.71],[.86,.56],[.755,.435],
     [.622,.338],[.43,.267],[0,.24]],
    75, 64,
  )
  ring(-5,.466,2.68,.756,.005,0x9e7760,75,[PI/2,0,0],64)
  Y(-5,.299,2.68,.615,.054,0x372323,69,null,.646,48)
  block(-5,2.68,1.43,1.43)
  const pit = Object.create(a)
  pit.uvShift = 0
  // Distribute charcoal across the bed without changing the cabin seed.
  for(let i=0;i<104;i++){
    const t=i*2.39996, r=.608*sqrt((i+.5)/104)
    pit.ball(-5+cos(t)*r,.338+.011*sin(t*6),2.68+sin(t)*r,
      .074+.019*cos(t*7),.036,.056,i%7?0x392f2a:0x877e75,69,[t,.7*t,0],5)
  }
  for(const [x,z,y,t,tilt] of [[0,-.195,.434,.04,.03],[0,.172,.436,-.14,-.04],
      [-.155,0,.583,1.32,.09],[.172,.01,.58,1.77,-.08],[0,.012,.722,.59,.014]]){
    const axis=V(cos(t),tilt,sin(t)), center=V(x-5,y,z+2.68)
    const point=(l,b,r)=>center.clone().addScaledVector(axis,l)
      .addScaledVector(V(-sin(t)*cos(b),sin(b),cos(t)*cos(b)),r)
    pit.rod(point(-.388,0,0),point(.388,0,0),.093,0x48372e,68,.079,13)
    for(let k=0;k<12;k++){
      const b=k*.524
      pit.rod(point(-.35+.038*sin(k*8),b,.083),point(.35+.03*cos(k),b,.069),
        .018,0x42352c,68,.013,5)
    }
  }
  for(let i=0;i<111;i++) rand()
  for (let i = 0; i < 118; i++) rand()
  // Split birch beside the hearth
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 4 - i; j++) {
      let x = -1.93 + 0.142 * j + 0.072 * i,
        y = 0.087 + 0.122 * i,
        z = -5.927 + rand() * 0.072
      R(V(x, y, -6.163), V(x, y, z), 0.071, i % 2 ? 0xb3a392 : 0x644737, stone, 0.069, 8)
      R(V(x, y, z), V(x, y, z + 0.005), 0.057, 0xc6976c, wood, 0.057, 8)
    }
  block(-1.721, -6.016, 0.616, 0.384, 0, 0.496)
  for (let s of [-1, 1]) B(-1.716 + s * 0.295, 0.213, -6.005, 0.021, 0.426, 0.313, black, metal)
  B(-1.716, 0.026, -6.005, 0.59, 0.039, 0.313, black, metal)
  // Scalloped powder over the eaves
  for (let s of [-1, 1]) {
    for (let j = 0; j < 33; j++) {
      let x = (j + 0.5) * 0.175
      L(
        x * s,
        7.285 - x * 0.49,
        0.861,
        0.274 + rand() * 0.147,
        0.136 + rand() * 0.047,
        0.123 + rand() * 0.069,
        0xf9f9ff,
        snow,
        [0, 0, -s * angle],
        9,
      )
    }
  }
  for (let j = 0; j < 23; j++)
    L(
      -9.825 + j * 0.222,
      3.405 + j * 0.019,
      0.203,
      0.32 + rand() * 0.153,
      0.154 + rand() * 0.046,
      0.124 + rand() * 0.031,
      0xf9f9ff,
      snow,
      null,
      8,
    )
  for (let x of [-8.8, -5.021, 2.871, 4.507, 5.87]) {
    for (let j = 0; j < 3; j++)
      L(
        x + 0.208 * (j - 1),
        0.004,
        x < -6 ? -0.794 : x > 2 && x < 4 ? 0.498 : 0.141,
        0.296 + rand() * 0.207,
        0.061 + rand() * 0.084,
        0.13 + rand() * 0.18,
        ivory,
        snow,
        null,
        12,
      )
  }
  bedroom(a, b, seat, panel)
  gallery(a, b)
  const luggage=a.i.length
  suitcase(a)
  a.floorItems=[{start:luggage,end:a.i.length,x:1.19,y:-.0015,z:-10.4,w:.584,d:.363,h:1.028,yaw:0,label:'suitcase'}]
  // Loft television, facing the sofa and reading chair. Stand the panel clear
  // of the irregular masonry on two recessed steel mounting rails.
  for (const side of [-1, 1]) {
    B(tvX + side * 0.31, tvY, -7.436, 0.058, 0.564, 0.155, black, metal)
    B(tvX, tvY + side * 0.18, -7.504, 0.862, 0.041, 0.024, black, metal)
  }
  B(tvX, tvY, tvZ + 0.042, 1.58, 0.814, 0.042, 0x151619, metal, null, 0.016)
  B(tvX, tvY, tvZ + 0.016, screenW + 0.028, screenH + 0.028, 0.031, 0x454649, metal, null, 0.007)
  B(tvX, tvY, tvZ, screenW + 0.018, screenH + 0.018, 0.005, 0x08090b, ceramic, null, 0.002)
  const chin = tvY - screenH / 2 - 0.014
  television.chin = world(tvX, chin, tvZ + 0.006)
  B(tvX, chin, tvZ + 0.006, screenW + 0.022, 0.012, 0.019, 0x343438, metal, null, 0.003)
  B(tvX, chin - 0.009, tvZ + 0.006, 0.069, 0.01, 0.016, black, ceramic, null, 0.003)
  B(tvX, chin - 0.009, tvZ - 0.003, 0.004, 0.002, 0.002, 0x902617, emissive)
  add({ tvGlow: V(), lamps, fire1: 1, fire2: 1 })
  wineRack()
  block(-4.588, -5.32, .108, .32, 1.21, 1.83, .105)
  for (const mount of downlights) mount()
  skis(a, b)
  const officeStart = a.i.length
  office(a, b)
  const officeEnd = a.i.length
  const movable = refrigerator(a)
  monstera(a)
  const mountBin = kitchenBin(a)
  brunost(a)
  slicer(a)
  guestBed(a)
  gifts(a)
  const bagStart=a.i.length
  groceries(a)
  movable.push([[bagStart,a.i.length]])
  beoplay(a)
  power(a)
  dish(a)
  const {start:bathStart,lining} = bathroom(a,b)
  vinylBounds()
  if (sculpture) appendVinyl(a, sculpture)
  // Exclude registered prop triangles from offline visibility, retaining UV addresses.
  if (!samples) for (const {start,end,first} of a.props||[]) {
    if(a.i[start]===first)movable.push([[start,end]])
  }
  if(!samples)movable.push(a.floorItems.map(o=>[o.start,o.end]))
  let bake = unwrap(a, samples)
  // Fit the full ski print below the picture light after assigning the original light charts.
  const [first, last, width, height] = a.bedroomPrint
  const extra = width * 941 / 1672 - height
  for (let j = first + 1; j < last; j += 3) {
    if (a.p[j] < 1.963) a.p[j] -= extra
  }
  for (const [i,batch] of [a,b].entries()) {
    for(let j=railStarts[i];j<railEnds[i];j+=3){
      const p=local(batch.p[j],batch.p[j+1],batch.p[j+2])
      world(p.x,p.y,3.82+(p.z-3.82)*11.07/14.11).toArray(batch.p,j)
    }
  }
  // Keep panel indices and the existing room light atlas stable. Trim the
  // wall skins to the jamb and stop the exterior battens above the track.
  a.saunaCut.forEach((start,i) => {
    for (let j=start;j<start+72;j+=3) {
      const p=local(a.p[j],a.p[j+1],a.p[j+2])
      if (i && i<a.saunaCut.length-1) a.p[j+1]=Math.max(p.y,2.21)
      else if (p.x<6.11) world(6.11,p.y,p.z).toArray(a.p,j)
    }
  })
  // Turn the entire freestanding bath, mixer and bridge together. Keep
  // the original vertex order and rotate normals with their surfaces.
  for(const {start,end,mode} of a.spaCuts){
    for(let i=start;i<end;i+=3){
      const p=local(a.p[i],a.p[i+1],a.p[i+2])
      if(mode==='header') p.y=Math.max(2.23,p.y)
      else if(mode==='wall') p.x=Math.min(7.92,p.x)
      else if(mode==='ledge') p.x=6.78+(p.x-6.78)*.456
      else {
        p.set(7.32+p.z+14.21,p.y,-13.94-(p.x-8.001))
        const nx=a.n[i]
        a.n[i]=a.n[i+2]
        a.n[i+2]=-nx
      }
      world(p.x,p.y,p.z).toArray(a.p,i)
    }
  }
  const mesh = a.emit(surface({ LODGE: 1 }, { side: T.FrontSide }))
  mesh.geometry.setAttribute('baked', new T.BufferAttribute(bake.light, 3))
  mesh.renderOrder = -1
  if (samples) {
    if (circuits.length !== mesh.geometry.attributes.position.count) throw Error('Stale cabin light bake')
    // The toast footprint is controlled by loafTaken. Do not also imprint
    // the occupied lightmap on the porcelain shared by both states.
    for(let i=toastFirst;i<toastEnd;i++){
      if(mesh.geometry.attributes.surface.getW(i)!==107)continue
      const up=mesh.geometry.attributes.normal.getY(i)
      if(up<=0)continue
      bake.light[i*3]=.23+.105*up
      bake.light[i*3+1]=.019
      bake.light[i*3+2]=.94
    }
    // Replace the old bowl samples with soft overhead irradiance. The
    // portable shader switches to the destination room circuit on pickup.
    for(let i=pigStart;i<pigEnd;i++){
      bake.light[i*3]=.246+.11*mesh.geometry.attributes.normal.getY(i)
      bake.light[i*3+1]=.019
      bake.light[i*3+2]=.94
      circuits[i]=15
    }
    lightSprigs(a,bake.light,circuits,mesh.geometry.attributes.normal)
    mesh.geometry.setAttribute('circuit', new T.BufferAttribute(circuits, 1))
    // Keep the lightmap vertex layout, but remove portable geometry from
    // the static depth pass and the bedroom visibility partition.
    for(const o of a.floorItems){
      const g=mesh.geometry,ids=g.index.array
      o.indices=ids.slice(o.start,o.end)
      ids.fill(ids[o.start],o.start,o.end)
      o.geometry=g
      floorItems.push(o)
    }
    mountProps(a,mesh)
    designLibrary()
    near.add(loftSofa(mesh.material))
    mountSettings(mesh, dishes, scene,mountProps)
    installDining(mesh, dining)
    mountBin(mesh.material)
    const g = mesh.geometry,
      bed = new T.BufferGeometry(),
      idx = g.index.array
    for (let k in g.attributes) bed.setAttribute(k, g.attributes[k])
    // Combine the two bedroom ranges without duplicating vertex data.
    const bedCount = a.beddingEnd - a.beddingStart
    const suite = new Uint32Array(bedCount + officeEnd - officeStart)
    suite.set(idx.subarray(a.beddingStart, a.beddingEnd))
    suite.set(idx.subarray(officeStart, officeEnd), bedCount)
    bed.setIndex(new T.BufferAttribute(suite, 1))
    const rest = new Uint32Array(lining - bed.index.count)
    rest.set(idx.subarray(0, a.beddingStart))
    rest.set(idx.subarray(a.beddingEnd, officeStart), a.beddingStart)
    rest.set(idx.subarray(officeEnd, lining), officeStart-bedCount)
    mountPantry(mesh,movable,rest,bedCount+officeEnd-officeStart)
    g.setIndex(new T.BufferAttribute(instanceChairs(mesh, rest), 1))
    bedding = new T.Mesh(bed, mesh.material)
    bedding.renderOrder = -1
    const bounds = new T.Box3(),
      pos = bed.attributes.position,
      v = V()
    for (let i of bed.index.array) bounds.expandByPoint(v.fromBufferAttribute(pos, i))
    bed.boundingSphere = bounds.getBoundingSphere(new T.Sphere())
    const tray=cookiePlate(cookies,surface({LODGE:1,MOVED_PROP:1},{side:T.FrontSide}))
    const home=V(-.04,3.581,-7.875)
    tray.position.copy(world(...home))
    tray.rotation.y=Math.PI-.39+.08
    scene.add(tray)
    register("pepperkaker",home,.14,.14,.043,pos=>tray.position.copy(pos),{food:"pepperkake",mesh:tray,pieces:tray.userData.pieces})
    const dessert=riskrem()
    scene.add(dessert)
    register("dessert",V(1.097,.502,-14.922),.111,.111,.104,pos=>dessert.position.copy(pos),{food:"riskrem",mesh:dessert,pieces:dessert.userData.pieces})
    matrixDock(new Batch(cabinFrame), bedding)
    const bedHome={x:-3.87,y:3.128,z:-9.46,yaw:.55}
    const postHome={x:-.716,y:-.0015,z:-10.55,yaw:Math.PI}
    installCatBed(bedding,bedHome)
    installScratcher(bedding,postHome)
    floorItems.push(
      {node:bedding.getObjectByName('Plush cat bed'),label:'cat bed',...bedHome,w:.616,d:.58,h:.27},
      {node:bedding.getObjectByName('Sisal scratcher'),label:'cat scratcher',...postHome,w:.47,d:.47,h:.69}
    )
    for(const item of floorItems)if(item.node)item.node.userData.liveShadow=true
    scene.add(chassis)
    near.add(bedding)
    indexSurfaces(a.ranges,pos.array,idx,cabinFrame.clone().invert(),yarnTops)
    partition(mesh, 6, 6, -19.6)
    fitBath(g, mesh.material, idx.slice(bathStart), idx.slice(lining,bathStart))
  }
  b.emit(transparent, scene)
  bake.movable=movable.flat()
  return bake
}

// A static loft needs only one reflection capture. Project reflected rays
// onto the rear wall to retain parallax as the viewer moves past the glass.
export function loftScreen(renderer, target) {
  const probe = new T.PerspectiveCamera(124, target.width / target.height, 0.04, 8)
  probe.position.copy(world(tvX, tvY, tvZ - 0.012))
  probe.quaternion.setFromRotationMatrix(cabinFrame)
  function capture() {
    const prev = renderer.getRenderTarget(), eye = U.eye.value
    try {
      U.eye.value = probe.position
      renderer.setRenderTarget(target)
      renderer.render(near, probe)
    } finally {
      renderer.setRenderTarget(prev)
      U.eye.value = eye
    }
  }
  capture()

  television.position = probe.position.clone()
  const glassPanel = new T.ShaderMaterial({
    uniforms: {
      skyRatio: U.skyRatio,
      movie: television.frame,
      playing: television.visible,
      roomImage: { value: target.texture },
      projectionScale: { value: new T.Vector2(
        probe.projectionMatrix.elements[0], probe.projectionMatrix.elements[5],
      ) },
    },
    vertexShader: `
      varying vec3 toEye;
      varying vec2 panel;
      void main() {
        vec4 wp=modelMatrix*vec4(position,1.);
        panel=position.xy;
        toEye=(cameraPosition-wp.xyz)*mat3(modelMatrix);
        gl_Position=projectionMatrix*viewMatrix*wp;
      }`,
    fragmentShader: `
      uniform sampler2D roomImage, movie; uniform vec3 skyRatio;
      uniform bool playing;
      uniform vec2 projectionScale;
      varying vec3 toEye;
      varying vec2 panel;
      void main() {
        vec3 v=normalize(toEye);
        vec2 ray=panel/1.96-v.xy/max(v.z,.001);
        vec2 uv=.5+.5*vec2(-1.,1.)*projectionScale*ray;
        vec2 edge=min(uv,1.-uv);
        float coverage=smoothstep(.0,.085,min(edge.x,edge.y));
        vec3 room=mix(skyRatio,vec3(1.),.58)*textureLod(roomImage,uv,1.32).rgb;
        float fresnel=pow(1.-clamp(v.z,0.,1.),4.);
        vec3 coated=vec3(.0024,.0027,.0036)+fresnel*vec3(.019,.021,.027);
        vec3 reflected=room/(1.+room*.52)*(.062+.26*fresnel);
        vec3 glass=coated+reflected*coverage;
        if(playing){
          vec2 st=panel/vec2(${screenW},${screenH})+.5;
          vec3 rgb=texture2D(movie,st).rgb;
          glass=glass*.52+1.42*pow(rgb,vec3(2.2));
        }
        gl_FragColor=vec4(glass,1.);
      }`,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(screenW, screenH), glassPanel)
  screen.position.copy(world(tvX, tvY, tvZ - 0.0035))
  screen.quaternion.copy(probe.quaternion)
  screen.rotateY(PI)
  near.add(screen)
  return () => {
    const visible = screen.visible
    screen.visible = false
    try { capture() } finally { screen.visible = visible }
  }
}
