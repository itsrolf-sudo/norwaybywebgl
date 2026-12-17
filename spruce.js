import * as T from 'three'
import { V, rand, near, scene, camera } from './main.js'
import {
  Batch,
  tint,
  stone,
  wood,
  snow,
  leaf,
  bark,
  local,
  noise,
  fbm,
  clamp,
  sm,
  surface,
  obstacle,
} from './geo.js'
import { ground, outsideRoom } from './land.js'
const { PI, sin, cos, abs, max, min, sqrt, atan, floor, hypot } = Math
const tau = PI * 2
function tree(shape) {
  // Record contiguous strips on the original spruce. Every tier reuses
  // the same branch anchors, snow coverage, surface colours and normals.
  const strips = []
  let rank = 3
  let a = new Batch(),
    branch = 0x24332f
  let seed = 521 + shape * 1843,
    unit = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  function needles(stem, axis, width) {
    let th = unit() * 6.28
    for (let j = 0; j < 10; j++) {
      let u = j * 0.091
      let s = stem.clone().addScaledVector(axis, u)
      let e = s.clone().addScaledVector(axis, 0.283 + unit() * 0.421)
      let rad = width * (1.22 - u * 0.68)
      e.x += rad * cos(th)
      e.z += rad * sin(th)
      e.y -= rad * unit() * 0.897
      let l = V(-sin(th) * 0.009, 0, cos(th) * 0.009)
      let idx = a.p.length / 3
      for (let point of [s.clone().sub(l), s.clone().add(l), e]) {
        a.p.push(point.x, point.y, point.z)
        a.n.push(cos(th), 0.48, sin(th))
        let c = 0.67 + unit() * 0.53
        a.a.push(0.055 * c, 0.075 * c, 0.052 * c, leaf)
        a.u.push(0, 0)
      }
      a.i.push(idx, idx + 1, idx + 2)
      th += 2.404
    }
  }
  let count = 112
  let wide = 0.927 + shape * 0.112
  a.cyl(0, 4.888, 0, 0.154, 10.44, 0x50382c, bark, null, 0.019, 12)
  function bough(base, dir, end, side, w, h, m, c, ao, segments = 4) {
    if (rank >= 0) strips.push({ first: a.p.length / 3, segments, rank })
    let off = a.p.length / 3,
      top = m === snow
    for (let j = 0; j <= segments; j++) {
      let f = j / segments,
        u = 1 - (1 - f) ** 2
      let center = base.clone().lerp(end, f)
      center.y += dir * f * (1 - f) * 3
      let r =
        (segments === 1 ? 1.72 : 1) *
        (0.74 + 0.45 * rand()) *
        (1 - 0.95 * f * f) *
        (0.59 + 0.47 * sin(f * 3.44))
      if (j === segments) r = segments === 1 ? 0.116 : top ? 0.246 : 0.094
      for (let k = 0; k < 4; k++) {
        let theta = (k * PI) / 2,
          rad = sin(theta),
          ny = cos(theta)
        let pt = center.clone().addScaledVector(side, rad * w * r)
        pt.y += ny * r * h
        a.p.push(pt.x, pt.y, pt.z)
        a.n.push(side.x * rad, ny, side.z * rad)
        let shade = ao * (0.85 + 0.15 * ny) * (0.77 + 0.29 * u)
        a.a.push(c.r * shade, c.g * shade, c.b * shade, m)
        a.u.push(0, 0)
        if (j > 0) {
          let l = off + 4 * (j - 1) + k,
            nx = off + 4 * (j - 1) + ((k + 1) % 4)
          a.i.push(l, nx, l + 4, nx, nx + 4, l + 4)
        }
      }
    }
  }
  for (let j = 0; j < count; j++) {
    let f = (j + 0.36 * rand()) / count,
      y = 0.881 + 9.13 * f,
      th = j * 2.39996 + 0.471 * rand()
    let axis = V(cos(th), 0, sin(th)),
      perp = V(-sin(th), 0, cos(th))
    let len = (1.97 - 1.74 * f) * wide * (0.64 + 0.53 * rand()),
      w = 0.12 + 0.198 * (1 - f),
      drop = len * (0.123 + 0.334 * rand() - 0.19 * f)
    let base = V(0, y, 0),
      tip = axis.clone().multiplyScalar(len)
    tip.y = y - drop + 0.096
    let bulk = 0.113 + 0.105 * rand(),
      lift = 0.08 - 0.215 * rand()
    let green = tint(branch, 0.56 + rand() * 0.812),
      white = tint(0xe6efff, 0.784 + rand() * 0.255)
    let ao = 0.663 + f * 0.22
    rank = 3
    const rodStart = a.p.length / 3
    a.rod(base, tip, 0.033, 0x47352f, bark, 0.006, 4)
    strips.push({ first: rodStart, end: a.p.length / 3, rank: 0 })
    bough(base, lift, tip, perp, w, bulk, leaf, green, ao, 4)
    let t = tip.clone().add(V(0, bulk * 0.58, 0))
    t.x *= 0.986
    t.z *= 0.986
    if (rand() > 0.087)
      bough(
        base.clone().add(V(0, bulk * 0.69, 0)),
        lift + 0.04,
        t,
        perp,
        w * 0.92,
        bulk * 0.84,
        snow,
        white,
        ao,
        3,
      )
    let pairs = 7
    for (let i = 0; i < pairs; i++) {
      let f = (i + 0.315 * rand()) / pairs
      let stem = base.clone().lerp(tip, f)
      stem.y += lift * f * (1 - f) * 3
      let sign = i % 2 ? 1 : -1,
        span = (0.62 - 0.36 * f) * (0.63 + rand() * 0.692) * clamp(len, 0.58, 1)
      let dest = stem
        .clone()
        .addScaledVector(perp, sign * span * 0.687)
        .addScaledVector(axis, span * 0.875)
      dest.y -= span * (0.19 + 0.65 * rand())
      let sd = perp
        .clone()
        .addScaledVector(axis, -0.73 * sign)
        .normalize()
      let sz = span * 0.347 + 0.039
      rank = i === 1 || i === 4 || i === 5 ? 1 : 0
      const anchor = a.p.length / 3
      bough(stem, 0.048, dest, sd, sz, sz * 0.79, leaf, green, ao + 0.113, 3)
      if (rand() > 0.183) {
        let d = stem.clone().lerp(dest, 0.989)
        d.y += sz * 0.558
        bough(
          stem.clone().add(V(0, bulk * 0.73, 0)),
          0.098,
          d,
          sd,
          sz * 1.07,
          sz * 0.963,
          snow,
          white,
          ao + 0.178,
          3,
        )
      }
      const retained = rank === 1
      rank = -1
      for (let k = 0; k < 3; k++) {
        const first = a.p.length / 3
        let s = stem.clone().lerp(dest, 0.29 + rand() * 0.67)
        let e = s
          .clone()
          .addScaledVector(sd, (rand() - 0.49) * sz * 3.08)
          .addScaledVector(axis, sz * rand())
        e.y -= sz * (0.46 + rand() * 0.84)
        bough(s, 0, e, sd, sz * 0.228, sz * 0.253, leaf, green, ao, 1)
        needles(s, e.clone().sub(s), sz * 0.44)
        strips.push({ first, end: a.p.length / 3, rank: 0, anchor: retained ? first : anchor })
      }
    }
  }
  for (let i = 0; i < 9; i++) {
    let y = 9.6 + rand() * 0.512
    a.cyl(
      0,
      y,
      0,
      0.144 * (10.58 - y),
      0.345,
      i % 2 ? 0xd5dfed : 0x253b34,
      i % 2 ? snow : leaf,
      null,
      0.018,
      5,
    )
  }
  // Collapse whole twigs to their stems, and intermediate rings onto
  // retained rings. Degenerate triangles are omitted from the next index
  // buffer, so either side of a switch has the same projected geometry.
  const n = a.p.length / 3
  const target = Uint32Array.from({ length: n }, (_, i) => i)
  let indices = a.i
  const levels = []
  for (let level = 0; level < 4; level++) {
    const ids = new Int32Array(n).fill(-1)
    let count = 0
    for (const i of indices) if (ids[i] < 0) ids[i] = count++
    const g = new T.BufferGeometry()
    g.setIndex(Array.from(indices, (i) => ids[i]))
    for (const { first, segments, rank, end, anchor } of strips) {
      if (rank === level && level < 3) {
        target.fill(anchor ?? first, first, end ?? first + 4 * (segments + 1))
      } else if (rank > level && level === 0) {
        for (let j = 1; j < segments; j++) {
          const keep = rank === 3 && j >= 2 ? 2 : 0
          for (let k = 0; k < 4; k++) target[first + 4 * j + k] = first + 4 * keep + k
        }
      } else if (rank === 3 && (level === 1 || level === 2)) {
        const ring = first + (level === 1 ? 4 * segments : 0)
        target.fill(ring, ring, ring + 4)
      }
    }
    const pos = new Float32Array(count * 3),
      next = new Float32Array(count * 3)
    const normals = new Int8Array(count * 3),
      colors = new Float32Array(count * 4)
    for (let i = 0; i < n; i++) {
      const id = ids[i]
      if (id < 0) continue
      for (let k = 0; k < 3; k++) {
        pos[id * 3 + k] = a.p[i * 3 + k]
        next[id * 3 + k] = a.p[target[i] * 3 + k]
        normals[id * 3 + k] = Math.round(clamp(a.n[i * 3 + k], -1, 1) * 127)
      }
      for (let k = 0; k < 4; k++) colors[id * 4 + k] = a.a[i * 4 + k]
    }
    g.setAttribute('position', new T.BufferAttribute(pos, 3))
    g.setAttribute('normal', new T.BufferAttribute(normals, 3, true))
    g.setAttribute('surface', new T.BufferAttribute(colors, 4))
    g.setAttribute('crownTarget', new T.BufferAttribute(next, 3))
    levels.push(g)
    const reduced = []
    for (let i = 0; i < indices.length; i += 3) {
      const x = target[indices[i]],
        y = target[indices[i + 1]],
        z = target[indices[i + 2]]
      if (x !== y && y !== z && x !== z) reduced.push(x, y, z)
    }
    indices = reduced
  }
  return levels
}
let forest = [],
  batches = [],
  last = V(10000, 0, 0)
const cells = []
export async function trees(yieldFrame) {
  let material = surface({ TREE: 1 }, { side: T.DoubleSide })
  function plant(x, z, h, side = 1) {
    ;[x, z] = outsideRoom(x, z, 0.24 * h)
    let y = ground(x, z) - 0.34
    const q = local(x, 0, z)
    // A lower stand along the edge of the bedroom cove.
    if (q.z < -15 && q.z > -31 && q.x < -2 && q.x > -10)
      h = min(h, 1.14 - y + 0.092 * (-q.z - 15) + 0.56 * sin(x * 3))
    if (q.z < -15 && q.z > -21 && q.x > 0 && q.x < 2.3) h *= 0.715
    let mtx = new T.Matrix4().compose(
      V(x, y, z),
      new T.Quaternion().setFromEuler(
        new T.Euler((rand() - 0.5) * 0.051, rand() * tau, (rand() - 0.5) * 0.065),
      ),
      V(h * 0.1 * side, h * 0.1, h * 0.1 * side),
    )
    forest.push({
      x,
      z,
      h,
      mtx: new Float32Array(mtx.elements),
      bounds: new T.Sphere(V(x, y + h * 0.5, z), 0.583 * h + 1.5),
      kind: floor(rand() * 3),
    })
    if (h > 3.1) obstacle(x, z, h * 0.016)
  }
  for (let v of [
    [-6.97, -9.59, 6.26],
    [-5.85, -8.8, 4.49],
    [-4.063, -4.49, 10.18, 0.859],
    [6.91, -7.59, 11.51, 0.917],
    [4.51, -4.64, 4.55],
    [-4.78, -27.84, 7.71],
    [-7.12, -33.97, 6.36],
    [-2.9, -31.53, 10.66],
    [-1.142, -35.7, 12.26],
    [2.243, -36.35, 13.58],
    [-11, -20.51, 7.11],
    [-14.5, -20, 9.36],
    [-11.3, -31.74, 4.86],
    [-20.17, -34, 7.086],
    [15.47, -20.616, 13.72],
    [13.74, -16.2, 9.76],
    [15.26, -12.6, 10.5],
  ])
    plant(...v)
  for (let i = 0; i < 3150; i++) {
    let angle = rand() * tau,
      r = 9 + Math.sqrt(rand()) * 119,
      x = 4 + sin(angle) * r,
      z = -15 + cos(angle) * r
    let p = local(x, 0, z)
    if ((p.x > -13 && p.x < 9 && p.z < 14 && p.z > -14) || hypot(x, z) < 11) continue
    let edge = r > 51 && r < 69
    if (!edge && noise(x * 0.068, z * 0.081) < 0.326) continue
    let h = 3.32 + rand() ** 1.51 * 10.2
    if (z < 0 && x > z * 0.68 && x < -0.054 * -z) {
      let limit = -2.09 + z * 0.224 - ground(x, z)
      if (limit < 1.73 || -z < 38) continue
      h = min(h, limit * (0.68 + 0.31 * rand()))
    }
    if (x < 1 && x > -14 && z < -15 && z > -38) continue
    plant(x, z, h, 0.761 + rand() * 0.38)
  }
  const grid = new Map(),
    sizes = [0, 0, 0]
  for (const t of forest) {
    sizes[t.kind]++
    // Distance to the cabin wings, spa yard and spawn approach, including
    // the walking margin in explore.onProperty. Horizon membership never
    // changes with the camera, even on teleport or a field-of-view change.
    const { x, z } = local(t.x, 0, t.z)
    const distance = (left, right, back, front) =>
      hypot(max(left - x, 0, x - right), max(back - z, 0, z - front))
    const clearance = min(
      distance(-9.28, 6.04, -10.22, 3.97) - 7.1,
      distance(-3.23, 4.99, -16.55, -10) - 7.1,
      distance(5, 11, -22, -14),
      distance(1, 4, 6, 21) - 4.6,
    )
    const size = clamp((t.h - 4) / 8)
    t.card = clearance > 31 + 19 * size
    if (t.card && clearance > 59) continue
    t.lod = 3
    t.bands = [7 + 3 * size, 18 + 8 * size, 28 + 10 * size]
    const key = floor(t.x / 16) * 256 + floor(t.z / 16)
    let cell = grid.get(key)
    if (!cell) {
      cell = { bounds: new T.Sphere(), trees: [], casters: [] }
      grid.set(key, cell)
      cells.push(cell)
    }
    cell.bounds.union(t.bounds)
    cell.casters.push(t)
    if (!t.card) cell.trees.push(t)
  }
  function batch(g, mat, capacity) {
    const band = new T.InstancedBufferAttribute(new Float32Array(capacity * 3), 3)
    g.setAttribute('lodBand', band.setUsage(T.DynamicDrawUsage))
    const mesh = new T.InstancedMesh(g, mat, capacity)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false // culled by cell and crown below
    near.add(mesh)
    batches.push(mesh)
  }
  const crowns = []
  for (let i = 0; i < 3; i++) {
    if (yieldFrame) await yieldFrame()
    crowns.push(tree(i))
  }
  for (let lod = 0; lod < 4; lod++)
    for (let i = 0; i < 3; i++) {
      batch(crowns[i][lod], material, sizes[i])
    }
  batch(
    new T.PlaneGeometry(6, 11.2).translate(0, 5, 0),
    surface({ TREE: 1, TREE_CARD: 1 }),
    forest.length,
  )
  // One immutable buffer for the entire horizon. No per-frame matrix
  // uploads, no distant shadow pass and no streaming holes during fast pans.
  const horizon = batches[12]
  horizon.count = 0
  for (const t of forest) emit(t, 4, +t.card)
  updateTrees(true, true)
}
const view = new T.Frustum(),
  proj = new T.Matrix4(),
  rot = new T.Quaternion()
const widths = [3, 6, 7, 0]
let prevAspect = 0,
  prevFov = 0,
  lastTime = 0
function emit(t, lod, center = 0, width = 1) {
  const b = batches[lod === 4 ? 12 : lod * 3 + t.kind]
  b.geometry.attributes.lodBand.setXYZ(b.count, center, width, t.kind)
  b.instanceMatrix.array.set(t.mtx, b.count++ * 16)
}
export function updateTrees(force = false, shadow = false) {
  const eye = camera.position
  if (
    !force &&
    eye.distanceToSquared(last) < 0.25 &&
    rot.angleTo(camera.quaternion) < 0.035 &&
    prevAspect === camera.aspect &&
    prevFov === camera.fov
  )
    return
  for (let i = 0; i < 12; i++) batches[i].count = 0
  batches[12].count = shadow ? 0 : forest.length
  const c = shadow?.isCamera ? shadow : camera
  c.updateMatrixWorld()
  view.setFromProjectionMatrix(proj.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse))
  if (!shadow) {
    // Stream the union of the current and predicted view into the instance
    // buffers. Cap prediction on teleports and retain a guard for camera turns.
    const now = performance.now(),
      ahead = min(5, 220 / max(16, now - lastTime))
    const dx = (eye.x - last.x) * ahead,
      dz = (eye.z - last.z) * ahead
    // Expand the four lateral planes by the maximum cached angular motion.
    const e = c.matrixWorld.elements
    for (let j = 0; j < 4; j++) {
      const plane = view.planes[j]
      plane.normal.x -= 0.055 * e[8]
      plane.normal.y -= 0.055 * e[9]
      plane.normal.z -= 0.055 * e[10]
      plane.normal.normalize()
      plane.constant = -plane.normal.dot(eye)
      const n = plane.normal
      plane.constant += 0.55 + min(1.25, max(0, -dx * n.x - dz * n.z))
    }
    lastTime = now
    last.copy(eye)
    rot.copy(camera.quaternion)
    prevAspect = camera.aspect
    prevFov = camera.fov
  }
  // Projected crown height relative to the reference vertical field of view.
  const scale = clamp(c.projectionMatrix.elements[5] * 0.625, 0.76, 1.15)
  for (const cell of cells) {
    if (shadow !== true && !view.intersectsSphere(cell.bounds)) continue
    for (const t of shadow ? cell.casters : cell.trees) {
      if (shadow !== true && !view.intersectsSphere(t.bounds)) continue
      const dx = eye.x - t.x,
        dz = eye.z - t.z,
        d = sqrt(dx * dx + dz * dz)
      if (shadow) {
        if (d <= 59) emit(t, d < 25 ? 1 : d < 49 || t.h > 6.4 ? 2 : 3)
        continue
      }
      const bands = t.bands
      let level = t.lod
      while (level < 3 && d > bands[level] * scale + 1.4) level++
      while (level > 0 && d < bands[level - 1] * scale + 0.55) level--
      t.lod = level
      emit(t, level, level === 3 ? 0 : bands[level] * scale, widths[level] * scale)
    }
  }
  for (let i = 0; i < 12; i++) {
    const b = batches[i]
    if (!b.count) continue
    for (const a of [b.instanceMatrix, b.geometry.attributes.lodBand]) {
      a.clearUpdateRanges()
      a.addUpdateRange(0, b.count * a.itemSize)
      a.needsUpdate = true
    }
  }
}
