import { a9Scale } from './speaker-scale.js'
import * as T from 'three'

const V = (...p) => new T.Vector3(...p)
const floor = -0.0015
const plastic = 105,
  porcelain = 102,
  graphite = 0x242326
// Cords and fittings are part of the same opaque, light-baked interior mesh.
export function power(batch) {
  const a = Object.create(batch)
  a.panels = []
  a.uvShift = 0
  function socket(x, z, side, adapter) {
    const wall = new T.Matrix4().makeRotationY((side * Math.PI) / 2).setPosition(x, 0.215, z)
    a.base = batch.base.clone().multiply(wall)
    // Norwegian recessed socket, stepped escutcheon and moulded plug
    const axial = (lo, hi, r, c, m = plastic, rt = r) => a.rod(V(0, 0, lo), V(0, 0, hi), r, c, m, rt, 24)
    a.box(0, 0, 0.002, 0.085, 0.085, 0.005, 0x605751, plastic, null, 0.002)
    a.box(0, 0, 0.007, 0.084, 0.084, 0.012, 0xece9df, porcelain, null, 0.004)
    axial(0.013, 0.014, 0.032, 0x938d83)
    axial(0.014, 0.017, 0.031, 0xf3f2ed, porcelain, 0.029)
    axial(0.017, 0.018, 0.023, 0x453f39)
    axial(0.017, 0.026, 0.019, 0x19191b)
    const depth = adapter ? 0.049 : 0.033
    if (adapter) {
      a.box(0, 0, 0.041, 0.041, 0.066, 0.04, graphite, plastic, null, 0.005)
      a.box(0, 0, 0.032, 0.0415, 0.064, 0.001, 0x111111, plastic)
    } else {
      axial(0.025, 0.042, 0.02, graphite, plastic, 0.018)
      a.box(0, -0.012, 0.033, 0.025, 0.029, 0.019, graphite, plastic, null, 0.006)
    }
    const base = adapter ? -0.031 : -0.024
    a.cyl(0, base - 0.01, depth, 0.0048, 0.022, graphite, plastic, null, 0.007, 12)
    for (let i = 0; i < 4; i++)
      a.cyl(
        0,
        base - 0.005 - i * 0.004,
        depth,
        0.007 - i * 0.00042,
        0.002,
        0x343436,
        plastic,
        null,
        0.007 - i * 0.00042,
        12,
      )
    a.base = batch.base
    return V(0, base - 0.019, depth).applyMatrix4(wall)
  }
  function cord(path, r, c) {
    // Horizontal endpoint tangents keep the slack resting on the planks.
    const curve = new T.CatmullRomCurve3(path)
    const tube = new T.TubeGeometry(curve, 96, r, 8)
    const pos = tube.attributes.position
    for (let i = 0; i < pos.count; i++) pos.setY(i, Math.max(floor + 0.00005, pos.getY(i)))
    a.put(tube, 0, 0, 0, 1, 1, 1, c, plastic)
  }
  const speaker = socket(4.894, -1.48, -1, false)
  const y = floor + 0.0037
  // The service notch sits below the central rear leg socket.
  const port = new T.Matrix4()
    .makeRotationY(-2.18)
    .setPosition(4.06, floor, -1.12)
    .scale(V(a9Scale, a9Scale, a9Scale))
    .multiply(new T.Matrix4().makeRotationX(-0.345).setPosition(0, 0.578, 0))
  const inlet = V(-0.013, -0.165, -0.159).applyMatrix4(port)
  const tail = V(-0.032, -0.188, -0.174).applyMatrix4(port)
  a.rod(inlet, tail, 0.006, graphite, plastic, 0.0046, 12)
  cord(
    [
      tail,
      V(4.181, 0.289, -1.1),
      V(4.227, 0.119, -1.143),
      V(4.275, 0.035, -1.18),
      V(4.326, y, -1.202),
      V(4.427, y, -1.235),
      V(4.532, y, -1.34),
      V(4.71, y, -1.452),
      V(4.805, y, -1.476),
      V(4.85, 0.036, -1.48),
      V(speaker.x, 0.115, speaker.z),
      speaker,
    ],
    0.0037,
    graphite,
  )
  const tree = socket(-3.488, -5.05, 1, true)
  const h = floor + 0.0028
  // First lamp of the spiral in christmas.js, then back through the lower boughs.
  const t = 0.48,
    b = 0.446 + 0.032 * Math.sin(t * 3) + 0.013 * Math.cos(t * 6)
  const r = 0.617 - 0.359 * (b - 0.405) - 0.046 + 0.032 * Math.cos(t * 5)
  cord(
    [
      V(-2.13 + r * Math.sin(t), b + floor, -5.11 + r * Math.cos(t)),
      V(-2.04, 0.404, -4.84),
      V(-2.32, 0.386, -4.98),
      V(-2.435, 0.309, -5.066),
      V(-2.457, 0.148, -5.103),
      V(-2.494, 0.032, -5.12),
      V(-2.562, h, -5.122),
      V(-2.72, h, -5.117),
      V(-2.95, h, -5.025),
      V(-3.135, h, -4.986),
      V(-3.296, h, -5.041),
      V(-3.38, h, -5.055),
      V(-3.427, 0.027, -5.052),
      V(tree.x, 0.091, tree.z),
      tree,
    ],
    0.0028,
    0x1e271f,
  )
}
