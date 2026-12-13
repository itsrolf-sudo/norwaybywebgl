import * as T from 'three'
import { block } from './geo.js'

// Dimensions in metres, local z=0 at the front of the stainless doors.
export function refrigerator(a) {
  const base = a.base,
    x = -4.245,
    z = -9.075
  a.base = base.clone().multiply(new T.Matrix4().makeTranslation(x, 0, z))
  const steel = 38,
    polish = 39,
    black = 17,
    ink = 0x151619,
    silver = 0xd4d6da
  const box = (...args) => a.box(...args)
  const trim = (x, y, z, w, h, d, r = 0.002) => box(x, y, z, w, h, d, silver, polish, null, r)
  // Add height above the freezer without stretching controls or hardware.
  const rise = 1.821 * 0.15
  // Insulated enclosure, shadow gaps, rubber seals and levelling feet.
  box(0, 0.913 + rise / 2, -0.522, 0.907, 1.75 + rise, 0.684, 0xa9aeb3, steel, null, 0.009)
  box(0, 0.042, -0.448, 0.876, 0.075, 0.767, ink, black)
  for (const side of [-1, 1]) {
    for (const foot of [-0.075, -0.789])
      a.cyl(side * 0.408, 0.018, foot, 0.029, 0.039, ink, black, null, 0.029, 16)
    box(side * 0.228, 1.278 + rise / 2, -0.177, 0.444, 1.069 + rise, 0.026, ink, black, null, 0.004)
    box(side * 0.222, 1.806 + rise, -0.195, 0.424, 0.027, 0.178, 0x454447, black, null, 0.005)
  }
  box(0, 0.389, -0.177, 0.896, 0.681, 0.028, ink, black, null, 0.004)
  box(0, 0.733, -0.107, 0.905, 0.027, 0.185, ink, black)
  box(0, 1.272 + rise / 2, -0.101, 0.029, 1.08 + rise, 0.171, ink, black)
  box(0, 0.387, -0.085, 0.918, 0.682, 0.17, silver, steel, null, 0.009)
  box(0.232, 1.28 + rise / 2, -0.085, 0.454, 1.082 + rise, 0.17, silver, steel, null, 0.008)

  // Continuous front pressing with a radiused through-cut for the dispenser.
  function outline(path, l, b, r, t, k) {
    path.moveTo(l + k, b)
    path.lineTo(r - k, b)
    path.quadraticCurveTo(r, b, r, b + k)
    path.lineTo(r, t - k)
    path.quadraticCurveTo(r, t, r - k, t)
    path.lineTo(l + k, t)
    path.quadraticCurveTo(l, t, l, t - k)
    path.lineTo(l, b + k)
    path.quadraticCurveTo(l, b, l + k, b)
    return path
  }
  const face = outline(new T.Shape(), -0.454, 0.744, -0.01, 1.816 + rise, 0.006)
  face.holes.push(outline(new T.Path(), -0.382, 0.938, -0.127, 1.383, 0.012))
  const door = new T.ExtrudeGeometry(face, {
    depth: 0.16,
    bevelThickness: 0.005,
    bevelSize: 0.005,
    bevelSegments: 3,
    curveSegments: 4,
  })
  a.put(door, 0, 0, -0.165, 1, 1, 1, silver, steel)
  // Rectangular pulls with polished edges and inset mounting blocks.
  for (const side of [-1, 1]) {
    const u = side * 0.042
    for (const y of [0.915, 1.832]) trim(u, y, 0.024, 0.026, 0.045, 0.056, 0.004)
    trim(u, 1.374, 0.062, 0.034, 0.974, 0.034, 0.005)
    trim(side * 0.348, 0.673, 0.023, 0.048, 0.022, 0.05, 0.003)
  }
  trim(0, 0.673, 0.061, 0.782, 0.032, 0.033, 0.005)
  // Deep well, liner, paddle and drain grille.
  const u = -0.2545
  box(u, 1.16, -0.151, 0.248, 0.438, 0.043, ink, black, null, 0.006)
  for (const side of [-1, 1]) {
    box(u + side * 0.118, 1.073, -0.067, 0.009, 0.264, 0.134, 0x202225, black, null, 0.003)
    box(u + side * 0.122, 1.16, -0.006, 0.003, 0.429, 0.008, 0x46474b, black)
  }
  box(u, 0.952, -0.065, 0.241, 0.018, 0.134, ink, black, null, 0.005)
  box(u, 0.965, -0.061, 0.218, 0.008, 0.109, 0x37383b, black, null, 0.003)
  for (let j = -9; j <= 9; j++) box(u + j * 0.011, 0.9692, -0.061, 0.005, 0.001, 0.082, 0x080808, black)
  box(u, 1.117, -0.122, 0.057, 0.11, 0.017, 0x39393b, black, null, 0.007)
  box(u, 1.212, -0.063, 0.243, 0.024, 0.138, ink, black, null, 0.004)
  a.cyl(u, 1.187, -0.047, 0.032, 0.036, silver, polish, null, 0.032, 32)
  a.cyl(u, 1.167, -0.047, 0.027, 0.006, ink, black, null, 0.027, 28)
  a.cyl(u, 1.161, -0.047, 0.009, 0.008, silver, polish, null, 0.009, 20)
  box(u, 1.294, -0.017, 0.244, 0.168, 0.037, 0x090b0f, black, null, 0.005)
  trim(u, 1.21, 0.001, 0.236, 0.002, 0.003, 0.0007)
  a.put(new T.PlaneGeometry(0.234, 0.158), u, 1.294, 0.002, 1, 1, 1, 0xffffff, 40)
  // Recessed toe grille, hinge caps and narrow gaskets under each pull.
  for (let i = 0; i < 4; i++) box(0, 0.009 + i * 0.009, -0.061, 0.742, 0.003, 0.01, 0x47484a, black)
  for (const side of [-1, 1]) {
    box(side * 0.389, 1.8 + rise, -0.134, 0.096, 0.037, 0.146, 0x363638, black, null, 0.006)
    for (const y of [0.915, 1.832]) {
      box(side * 0.042, y, 0.002, 0.03, 0.05, 0.006, ink, black, null, 0.002)
      trim(side * 0.042, y, 0.009, 0.029, 0.048, 0.009)
    }
    trim(side * 0.348, 0.673, 0.006, 0.052, 0.026, 0.01)
  }
  // Satin surround, removable steel drip tray and dispenser light.
  for (const side of [-1, 1]) trim(u + side * 0.122, 1.16, 0.001, 0.003, 0.421, 0.004, 0.001)
  trim(u, 0.949, 0.003, 0.232, 0.006, 0.005, 0.001)
  trim(u, 0.971, -0.009, 0.211, 0.003, 0.004, 0.001)
  box(u, 1.199, -0.095, 0.112, 0.004, 0.009, 0xcadcff, 7)
  a.cyl(u, 1.156, -0.047, 0.006, 0.003, ink, black, null, 0.006, 16)
  a.base = base
  block(x, z - 0.391, 0.92, 0.944, 0, 1.823 + rise)
}
