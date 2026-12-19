import * as T from 'three'
import { places, guestSeats } from './seating.js'
import { Batch, cabinFrame, surface, obstacles } from './geo.js'

// Sweep rounded sections along each member. The second texture coordinate
// follows the fibre even where a rear stile bends into the crest.
function chairGeometry() {
  const b = new Batch()
  b.uvShift = 0
  const wood = 60,
    leather = 11,
    oak = 0xe1b782
  function sweep(sections, shape, color, material = wood, steps = 2) {
    const positions = [],
      uv = [],
      idx = [],
      ring = 4 * (steps + 1),
      phase = b.p.length * 0.173
    const add = (point, u, v) => {
      positions.push(...point)
      uv.push(u + phase, v + phase * 0.73)
    }
    for (const [i, [t, w, d, r]] of sections.entries()) {
      for (let c = 0; c < 4; c++)
        for (let k = 0; k <= steps; k++) {
          const a = ((c + k / steps) * Math.PI) / 2
          const x = (c === 0 || c === 3 ? w - r : r - w) + r * Math.cos(a)
          const z = (c < 2 ? d - r : r - d) + r * Math.sin(a)
          const p = shape(x, t, z)
          if (material === leather) add(p, x, z)
          else add(p, x + z, t)
        }
      if (i)
        for (let j = 0; j < ring; j++) {
          const a = (i - 1) * ring + j,
            next = (i - 1) * ring + ((j + 1) % ring)
          idx.push(a, a + ring, next, next, a + ring, next + ring)
        }
    }
    // Split the end normals so the oak feet land flat on the rug.
    for (const side of [0, 1]) {
      const start = side * (sections.length - 1) * ring,
        cap = positions.length / 3
      for (let j = 0; j < ring; j++) {
        const k = (start + j) * 3,
          p = positions.slice(k, k + 3)
        add(p, p[0] + p[1], p[2])
      }
      for (let j = 1; j < ring - 1; j++) idx.push(cap, cap + j + side, cap + j + 1 - side)
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
    g.setIndex(idx)
    g.computeVertexNormals()
    const start = b.u.length
    b.put(g, 0, 0, 0, 1, 1, 1, color, material)
    // Batch normally projects box UVs. Preserve this bent section's own unwrap.
    for (let j = 0; j < uv.length; j++) b.u[start + j] = uv[j]
  }

  // Local +Z faces the table. The rear legs rake forwards below the
  // shoulder and lean back above it, continuous from foot to backrest.
  const back = (y) => -0.175 - 0.126 * Math.max(0, 0.64 - y) - 0.286 * Math.max(0, y - 0.64)
  for (const side of [-1, 1]) {
    sweep(
      [
        [0, 0.015, 0.014, 0.002],
        [0.003, 0.017, 0.016, 0.002],
        [0.37, 0.019, 0.018, 0.002],
        [0.426, 0.019, 0.018, 0.002],
        [0.429, 0.017, 0.016, 0.002],
      ],
      (x, y, z) => [x + side * (0.213 + 0.01 * (0.429 - y)), y, z + 0.202 + 0.02 * (0.429 - y)],
      oak,
    )
    sweep(
      [
        [0, 0.016, 0.016, 0.002],
        [0.003, 0.018, 0.018, 0.002],
        [0.38, 0.02, 0.022, 0.002],
        [0.61, 0.021, 0.023, 0.002],
        [0.631, 0.021, 0.023, 0.002],
        [0.641, 0.021, 0.023, 0.002],
        [0.652, 0.021, 0.023, 0.002],
        [0.691, 0.021, 0.022, 0.002],
        [0.825, 0.02, 0.018, 0.002],
        [0.828, 0.018, 0.016, 0.002],
      ],
      (x, y, z) => [x + side * 0.213, y, z + back(y)],
      0xdbaf7e,
    )
    const rail = [
      [-0.202, 0.027, 0.014, 0.002],
      [0.19, 0.027, 0.014, 0.002],
    ]
    sweep(rail, (x, t, z) => [side * 0.213 - z, 0.399 - x, t], 0xd6a978)
    sweep(
      [
        [-0.198, 0.027, 0.015, 0.002],
        [0.198, 0.027, 0.015, 0.002],
      ],
      (x, t, z) => [t, 0.399 - x, z + (side > 0 ? 0.202 : back(0.399))],
      oak,
    )
  }
  // Curved, undercut back with eased transitions into the uprights.
  const sections = []
  for (let j = -14; j <= 14; j++) sections.push([(0.194 * j) / 14, 0.061, 0.014, 0.003])
  sweep(
    sections,
    (x, t, z) => {
      const u = t / 0.194,
        fillet = 0.014 * Math.pow(u, 16)
      const y = 0.767 - x - 0.009 * (1 - u * u) - (fillet * (0.061 + x)) / 0.122
      return [t, y, back(y) + z - 0.043 * (1 - u * u)]
    },
    0xe5bc89,
    wood,
    3,
  )
  // Inset plywood seat pan supports the cushion between the four aprons.
  sweep(
    [[-0.201, 0.007, 0.202, 0.001], [0.201, 0.007, 0.202, 0.001]],
    (x, t, z) => [t, 0.416 - x, z],
    0xae8055,
  )
  // The cover rolls over the foam and tucks under a compressed edge.
  sweep(
    [
      [0.422, 0.208, 0.19, 0.035],
      [0.428, 0.214, 0.196, 0.038],
      [0.433, 0.215, 0.197, 0.038],
      [0.442, 0.211, 0.193, 0.04],
      [0.45, 0.2, 0.182, 0.045],
      [0.457, 0.176, 0.158, 0.053],
      [0.462, 0.13, 0.114, 0.064],
      [0.464, 0.062, 0.057, 0.05],
    ],
    (x, y, z) => [x, y, z + 0.006],
    0xe8c79f,
    leather,
    6,
  )
  return b.geo()
}

// Reproject the existing chair lighting samples onto the new joinery.
// Each instance keeps its own occlusion, hearth bounce and circuit shares.
export function installDining(mesh, placements) {
  const g = chairGeometry(),
    src = mesh.geometry.attributes
  const { position, normal } = g.attributes
  const chairs = new T.InstancedMesh(
    g,
    surface({ LODGE: 1, DINING: 1 }, { side: T.FrontSide }),
    placements.length,
  )
  chairs.name = 'Oak dining chairs'
  const p = new T.Vector3(),
    n = new T.Vector3()
  placements.forEach(({ x, z, s, first, end }, index) => {
    const m = cabinFrame
      .clone()
      .multiply(new T.Matrix4().makeRotationY((-s * Math.PI) / 2).setPosition(x, 0.02, z))
    chairs.setMatrixAt(index, m)
    // Only the two guest chairs move. Translate along the chair's own
    // rearward axis and move its collision bounds with the same offset.
    const place=guestSeats.map(id=>places[id]).find(p=>p.side===s && Math.abs(z+5.128-p.row*.941)<.001)
    if(place){
      const bounds=obstacles.find(b=>b.x===x && b.z===z && b.w===.287)
      const home=m.clone()
      let current=0
      place.pull=offset=>{
        if(current===offset)return
        current=offset
        m.makeTranslation(0,0,-offset).premultiply(home)
        chairs.setMatrixAt(index,m)
        chairs.instanceMatrix.needsUpdate=true
        if(bounds)bounds.x=x+s*offset
      }
    }
    const data = new Uint8Array(4 * position.count)
    const P = src.position.array,
      N = src.normal.array,
      B = src.baked.array,
      C = src.circuit.array
    // Rounded probe boxes repeat the same vertices across triangles.
    // Collapse those duplicates before the one-time light transfer.
    const samples = [],
      seen = new Set()
    for (let j = first; j < end; j++) {
      const k = j * 3
      const key = [P[k], P[k + 1], P[k + 2], N[k], N[k + 1], N[k + 2]].join(',')
      if (!seen.has(key)) samples.push(j)
      seen.add(key)
    }
    for (let i = 0; i < position.count; i++) {
      p.fromBufferAttribute(position, i).applyMatrix4(m)
      n.fromBufferAttribute(normal, i).transformDirection(m)
      let total = 0,
        lamp = 0,
        fire = 0,
        ao = 0,
        kitchen = 0,
        living = 0
      for (const j of samples) {
        const k = j * 3,
          cosine = n.x * N[k] + n.y * N[k + 1] + n.z * N[k + 2]
        if (cosine <= 0) continue
        const d = 0.009 + (P[k] - p.x) ** 2 + (P[k + 1] - p.y) ** 2 + (P[k + 2] - p.z) ** 2
        const weight = ((cosine * cosine) / d) ** 2
        total += weight
        lamp += weight * B[k]
        fire += weight * B[k + 1]
        ao += weight * B[k + 2]
        living += weight * B[k] * (C[j] >> 4)
        kitchen += weight * B[k] * (C[j] & 15)
      }
      const l = Math.round(living / (lamp || 1)),
        k = Math.min(15 - l, Math.round(kitchen / (lamp || 1)))
      data.set(
        [
          Math.round((255 * lamp) / total),
          Math.round((255 * fire) / total),
          Math.round((255 * ao) / total),
          16 * l + k,
        ],
        i * 4,
      )
    }
    g.setAttribute('seatLight' + index, new T.BufferAttribute(data, 4, true))
  })
  chairs.computeBoundingSphere()
  chairs.boundingSphere.radius+=.3
  chairs.renderOrder = mesh.renderOrder
  mesh.parent.add(chairs)
}
