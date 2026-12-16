import { linenRing, sprig } from './sprig.js'
import {record} from './props.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { rand, V } from './main.js'
import { tint, wood, metal, cloth, glass, stone } from './geo.js'
const { PI, sin, cos, abs, min, max } = Math
const black = 0x211e20,
  brass = 0xb9884a,
  oak = 0xa16b41,
  linen = 0xd6c7ac,
  ivory = 0xf2ebda
export function workshop(a, b) {
  const B = (...p) => a.box(...p),
    R = (...p) => a.rod(...p),
    Y = (...p) => a.cyl(...p),
    L = (...p) => a.ball(...p)
  const ceramic = 17,
    leather = 11
  function group(x, y, z, angle, fn) {
    let saved = a.base
    let r = Array.isArray(angle)
      ? new T.Matrix4().makeRotationFromEuler(new T.Euler(...angle))
      : new T.Matrix4().makeRotationY(angle)
    a.base = saved.clone().multiply(r.setPosition(x, y, z))
    fn()
    a.base = saved
  }
  // publishing.jpg keeps the 32 spines above a four-column nature collection.
  // Rows 0–2 below the spines are book jackets, row 3 is unlettered frame art.
  function print(x, y, z, w, h, rot, k, color = 0xffffff) {
    let g = new T.PlaneGeometry(w, h),
      uv = g.attributes.uv
    for (let j = 0; j < 4; j++) {
      let u = 0.013 + 0.974 * uv.getX(j),
        v = 0.009 + 0.982 * (1 - uv.getY(j))
      uv.setXY(
        j,
        k < 32 ? ((k % 16) + u) / 16 : ((k % 4) + u) / 4,
        1 - (k < 32 ? ((k >> 4) + v) / 4 : (4 + ((k - 32) >> 2) + v) / 8),
      )
    }
    a.put(g, x, y, z, 1, 1, 1, color, k < 32 ? 13 : 14, rot)
  }
  function pot(x, y, z, h, r, c, profile, m = ceramic, k = 18) {
    let g = new T.LatheGeometry(
      profile.map(([u, v]) => new T.Vector2(r * u, h * v)),
      k,
    )
    a.put(g, x, y, z, 1, 1, 1, c, m)
  }
  function ring(x, y, z, r, d, c = brass, m = metal, rot = [PI / 2, 0, 0], k = 22) {
    a.put(new T.TorusGeometry(r, d, 5, k), x, y, z, 1, 1, 1, c, m, rot)
  }
  function wire(points, r, c, m = metal, k = 16) {
    let g = new T.TubeGeometry(new T.CatmullRomCurve3(points), k, r, 5, false)
    a.put(g, 0, 0, 0, 1, 1, 1, c, m)
  }
  function vase(x, y, z, h = 0.32, branches = 0, c = 0xbdb7a4) {
    let r = h * 0.372
    pot(x, y, z, h, r, c, [
      [0, 0],
      [0.62, 0],
      [0.76, 0.041],
      [0.93, 0.22],
      [1, 0.4],
      [0.966, 0.554],
      [0.799, 0.688],
      [0.5, 0.779],
      [0.388, 0.85],
      [0.379, 0.98],
      [0.406, 1],
      [0.3, 1],
      [0.32, 0.79],
      [0, 0.61],
    ])
    ring(x, y + 0.97 * h, z, 0.39 * r, 0.004, 0x70533a)
    if (!branches) return
    for (let j = 0; j < branches; j++) {
      let base = V(x + (rand() - 0.5) * 0.1 * h, y + h * 0.81, z + (rand() - 0.5) * 0.11 * h)
      let l = h * (1.02 + rand() * 1.27),
        u = j * 2.4,
        spread = h * (0.45 + rand() * 0.78)
      let end = V(x + cos(u) * spread, y + h + l * 0.708, z + sin(u) * spread)
      let bend = base.clone().lerp(end, 0.484)
      bend.y += h * 0.132
      R(base, bend, 0.0042, 0x514026, wood, 0.003, 5)
      R(bend, end, 0.003, 0x4a4427, wood, 0.0014, 5)
      for (let f = 0; f < 7; f++) {
        let t = f / 7,
          bud = bend.clone().lerp(end, t),
          dir = u + f * 2.67
        let s = h * (0.168 + rand() * 0.184) * (1 - t * 0.47)
        let q = V(cos(dir), 0.43 + rand(), sin(dir)).normalize()
        let mid = bud.clone().addScaledVector(q, s * 0.62)
        L(
          mid.x,
          mid.y,
          mid.z,
          0.291 * s,
          0.722 * s,
          0.134 * s,
          tint(j % 3 ? 0x556c48 : 0x8e9b74, 0.66 + rand() * 0.67),
          cloth,
          new T.Quaternion().setFromUnitVectors(V(0, 1, 0), q),
          5,
        )
      }
    }
  }
  const palette = [
    0x312923, 0x425658, 0xb0a295, 0x61352c, 0x65554b, 0xc1b096, 0x343c44, 0x544432, 0x906849, 0x4d5347,
    0x805043, 0x31343d,
  ]
  function books(x, y, z, width, lean = false) {
    let edge = x,
      end = x + width
    while (end - edge > 0.034) {
      let w = min(end - edge, 0.029 + rand() * 0.043),
        h = 0.204 + rand() * 0.128,
        d = 0.168 + rand() * 0.067
      let face = z + rand() * 0.041,
        c = palette[~~(rand() * palette.length)],
        r = lean && edge + w + 0.076 > end ? 0.198 : 0
      const start=a.i.length
      group(edge + w * 0.5 + (r ? 0.013 : 0), y + 0.002, face, [0, 0, r], () => {
        B(0, h * 0.5, -d * 0.48, w - 0.009, h - 0.014, d * 0.921, 0xc9b695, cloth)
        for (let i of [-1, 1]) B(i * (w * 0.5 - 0.003), h * 0.5, -d / 2, 0.005, h, d, c, leather)
        B(0, h * 0.5, 0, w - 0.001, h, 0.013, c, leather)
        print(0, h * 0.5, 0.0068, w * 0.96, h * 0.988, null, ~~(rand() * 32), c)
      })
      record(a,start)
      edge += w + 0.002
      if (r) break
    }
  }
  const jacketSpines = [12, 11, 20, 23, 6, 0, 18, 31, 1, 7, 22, 16]
  // Jacket indices follow the atlas in reading order. Special editions use
  // their own materials. Explicit placement avoids random repeats on a shelf.
  function stack(x, y, z, n = 3, scale = 1, cover = 0) {
    for (let i = 0; i < n; i++) {
      let w = scale * (0.279 + rand() * 0.061),
        d = scale * 0.22,
        h = 0.03 + rand() * 0.021
      let c = palette[~~(rand() * palette.length)]
      const hiro = cover === 'hiro' && i === n - 1
      const featured = (hiro || cover === 'coffee') && i === n - 1
      if (featured) {
        d = hiro ? 0.264 : 0.318
        w = (d - 0.004) * (hiro ? 2 / 3 : 1055 / 1491) + 0.004
        h = hiro ? 0.032 : 0.025
        c = hiro ? 0x241b19 : 0x942a17
      }
      const start=a.i.length
      group(x, y, hiro ? z + 0.022 : z, (rand() - 0.5) * 0.342, () => {
        B(0, h / 2, 0, w - 0.014, h - 0.007, d - 0.009, ivory, cloth)
        for (let s of [0.002, h - 0.002]) B(0, s, 0, w, 0.004, d, c, cloth)
        if (featured) {
          B(-w / 2 + 0.003, h / 2, 0, 0.009, h, d, c, leather)
          rand() // Preserve the spine selection sequence for subsequent props.
          B(-w / 2 + 0.008, h - 0.003, 0, 0.002, 0.002, d, c, leather)
          a.put(new T.PlaneGeometry(w - 0.004, d - 0.004), 0, h + 0.0005, 0,
            1, 1, 1, 0xffffff, hiro ? 37 : 27, [-PI / 2, 0, 0])
          return
        }
        B(0, h / 2, d / 2, w, h, 0.009, c, leather)
        const randomSpine = ~~(rand() * 32)
        const spine = i === n - 1 ? jacketSpines[cover] ?? randomSpine : randomSpine
        print(0, h / 2, d / 2 + 0.0049, h, w, [0, 0, PI / 2], spine, c)
        if (cover === 'cat' && i === n - 1) {
          const height = d - 0.012
          a.put(new T.PlaneGeometry((height - 0.014) * 898 / 1056 + 0.014, height),
            0, h + 0.001, 0, 1, 1, 1, 0xffffff, 26, [-PI / 2, 0, 0])
        } else if (i === n - 1) print(0, h + 0.0005, 0, w * 0.981, d * 0.977, [-PI / 2, 0, 0], 32 + cover)
      })
      record(a,start)
      y += h
    }
    return y
  }
  function photo(x, y, z, w, h, k) {
    // The last row contains four square photographs packed at half height.
    w = h = Math.min(w, h)
    group(x, y, z, [-0.122, rand() * 0.118 - 0.06, 0], () => {
      B(0, h * 0.5, 0, w, h, 0.03, black, wood)
      B(0, h * 0.5, 0.017, w - 0.022, h - 0.022, 0.006, ivory, cloth)
      print(0, h * 0.5, 0.021, w - 0.061, h - 0.061, null, k)
      B(0, 0.067, -0.066, 0.028, 0.164, 0.012, black, wood, [0.831, 0, 0])
    })
  }
  function candle(x, y, z, h, r = 0.037) {
    Y(x, y + 0.009, z, r * 1.35, 0.018, brass, metal, null, r * 1.35, 18)
    Y(x, y + h * 0.5 + 0.013, z, r, h, ivory, ceramic, null, r, 18)
    Y(x, y + h + 0.022, z, 0.003, 0.021, black, wood)
    L(x, y + h + 0.047, z, 0.013, 0.028, 0.013, 0xffbd6a, 72)
  }
  function curate(x, y, z, w, i) {
    let l = x - w * 0.5 + 0.089,
      r = x + w * 0.5 - 0.089,
      d = z + 0.111
    switch (i % 6) {
      case 0:
        books(l, y, d, w * 0.47, true)
        stack(r - 0.275, y, z, 4, 1, w > 2 ? 5 : x < 0 ? 6 : 3)
        break
      case 1:
        vase(l + 0.128, y, z, 0.241, 0, 0x464b46)
        vase(l + 0.343, y, z, 0.163)
        books(l + 0.523, y, d, r - l - 0.523)
        break
      case 2:
        books(l, y, d, w * 0.251)
        photo(x, y, z + 0.046, 0.354, 0.331, w > 2 ? 46 : x < 0 ? 44 : 45)
        stack(r - 0.23, y, z, 3, 1, w > 2 ? 9 : x < 0 ? 4 : 7)
        break
      case 3:
        books(l, y, d, w * 0.34, true)
        books(r - 0.412, y, d, 0.41)
        break
      case 4:
        stack(l + 0.22, y, z, 3, 1, x > 0 && w < 2 ? 'hiro' : x < 0 ? 8 : 10)
        books(r - w * 0.303, y, d, w * 0.303)
        vase(x, y, z, 0.123, 5, 0xb87451)
        break
      case 5:
        books(l, y, d, w * 0.242)
        books(l + w * 0.256, y, d, w * 0.223, true)
        ring(r - 0.225, y + 0.18, z, 0.135, 0.018, brass, metal, [0.12, -0.416, 0], 30)
        ring(r - 0.225, y + 0.18, z, 0.119, 0.011, brass, metal, [0, 1.014, 0.21], 30)
        B(r - 0.225, y + 0.024, z, 0.283, 0.048, 0.123, black, stone)
        break
    }
    if (w > 2.2 && i % 6 === 3) stack(x, y, z, 5, 1.2, 11)
  }
  function pad(x, y, z, w, h, d, c, m, r, bevel, pillow = false) {
    let g = new RoundedBoxGeometry(w, h, d, pillow ? 3 : 2, bevel),
      pos = g.attributes.position
    g.dimensions = [w, h, d]
    for (let j = 0; j < pos.count; j++) {
      let u = (pos.getX(j) / w) * 2,
        v = (pos.getY(j) / h) * 2,
        t = (pos.getZ(j) / d) * 2
      let bulge = (1 - u * u) * (1 - v * v)
      let wrinkle = 0.009 * sin(16 * u + v * 4) * v ** 6 + 0.007 * sin(12 * v + u * 4) * u ** 6
      pos.setXYZ(
        j,
        ((u * w) / 2) * (1 + (pillow ? 0.084 : 0.037) * (1 - v * v) * (1 - t * t)),
        v * h * 0.5 * (1 + 0.069 * (1 - u * u) * (1 - t * t)),
        t * (d * 0.5 + (pillow ? 0.074 : 0.024) * bulge + wrinkle),
      )
    }
    a.put(g, x, y, z, 1, 1, 1, c, m, r)
  }
  function throwRug(x, z, dye = 0xe2d6c6) {
    let curve = new T.CatmullRomCurve3([
      V(0, 0.592, -0.196),
      V(0, 0.53, -0.025),
      V(0, 0.518, 0.261),
      V(0, 0.502, 0.462),
      V(0, 0.423, 0.535),
      V(0, 0.269, 0.554),
      V(0, 0.117, 0.602),
    ])
    function point(t, v) {
      let p = curve.getPoint(v),
        s = sin(29 * t + 1.24 * v) + 0.46 * cos(49 * t - 2 * v)
      p.x += x + t * 0.517 + 0.036 * sin(v * 5 + t * 3)
      p.z += z
      p.y += 0.029 * s * (1 - v) + 0.031 * cos(t * 8) * v
      p.z += 0.03 * s * v + 0.034 * t
      return p
    }
    let g = new T.PlaneGeometry(1, 1, 32, 24),
      pos = g.attributes.position
    for (let j = 0; j < pos.count; j++) {
      let p = point((j % 33) / 32, Math.floor(j / 33) / 24)
      pos.setXYZ(j, ...p)
    }
    g.computeVertexNormals()
    let start = a.u.length
    a.put(g, 0, 0, 0, 1, 1, 1, dye, 12)
    for (let j = 0; j < pos.count; j++) {
      a.u[start + 2 * j] = (0.53 * (j % 33)) / 32
      a.u[start + 2 * j + 1] = Math.floor(j / 33) / 22
    }
    for (let i = 0; i < 34; i++) {
      let p = point(i / 33, 1),
        q = p.clone().add(V(rand() * 0.024 - 0.012, -0.052 - rand() * 0.036, 0.012))
      R(p, q, 0.005, dye, cloth, 0.003, 4)
    }
  }
  function cup(x, y, z, c = 0xe3d5ba) {
    const start=a.i.length
    pot(x, y, z, 0.018, 0.111, c, [
      [0, 0],
      [0.5, 0],
      [1, 0.8],
      [1, 1],
      [0.5, 0.46],
      [0, 0.45],
    ])
    pot(
      x,
      y + 0.009,
      z,
      0.109,
      0.059,
      c,
      [
        [0, 0],
        [0.71, 0],
        [0.92, 0.17],
        [0.98, 0.4],
        [1, 1],
        [0.905, 1],
        [0.81, 0.26],
        [0, 0.22],
      ],
      ceramic,
      24,
    )
    ring(x, y + 0.112, z, 0.056, 0.0026, brass)
    Y(x, y + 0.101, z, 0.053, 0.002, 0x2e160c, ceramic, null, 0.053, 24)
    ring(x + 0.069, y + 0.068, z, 0.031, 0.008, c, ceramic, [0, 0, 0])
    record(a,start,"coffee cup")
  }
  function setting(x, y, z, s, dishes, seat) {
    group(x, y, z, (s * PI) / 2, () => {
      B(0, 0.003, 0, 0.593, 0.006, 0.392, 0x65584c, cloth)
      const start = a.i.length
      for (let [r, h, c] of [
        [0.151, 0.006, 0xeae1d4],
        [0.114, 0.022, 0xa9a593],
      ]) {
        pot(
          0,
          h,
          0,
          0.022,
          r,
          c,
          [
            [0, 0],
            [0.68, 0],
            [0.98, 0.82],
            [1, 1],
            [0.95, 1],
            [0.697, 0.33],
            [0, 0.33],
          ],
          ceramic,
          30,
        )
        ring(0, h + 0.021, 0, r * 0.989, 0.002, 0x6f654f, metal)
      }
      // Only the active crockery is swapped out for a dinner plate.
      if (!dishes && seat>=0) record(a,start,"plate")
      if (dishes && seat>=0) {
        const first=dishes.length
        dishes.push(...a.i.splice(start))
        record({i:dishes,props:dishes.props??=[]},first,'plate',{supported:true,active:()=>!dishes.served})
      }
      const napkinX = seat>=0 ? -.274 : .002
      const napkinY = seat>=0 ? .015 : .055
      const linenStart=a.p.length/3
      B(napkinX, napkinY, 0, 0.081, 0.017, 0.185, 0xd1b999, cloth+.5, [0, 0.111, 0], 0.008)
      // Store cloth-local coordinates for the contact shading, even in hand.
      const inv=a.base.clone().invert(),point=V()
      let probe=linenStart
      for(let i=linenStart;i<a.p.length/3;i++){
        point.fromArray(a.p,3*i).applyMatrix4(inv)
        const dx=point.x-napkinX
        a.u[i*2]=dx*cos(.111)-point.z*sin(.111)
        a.u[i*2+1]=dx*sin(.111)+point.z*cos(.111)
        if(a.n[3*i+1]>.99)probe=i
      }
      a.put(linenRing(),napkinX,napkinY,0,1,1,1,brass,metal,[0,.111,0])
      sprig(a,napkinX,napkinY,probe)
      if(seat<0)record(a,start,"plate")
      const toolsStart = a.i.length
      for (let u of [-0.198, 0.19, 0.231]) {
        const first = a.p.length, index = a.i.length
        B(u, 0.015, 0.051, 0.018, 0.012, 0.146, brass, metal, null, 0.006)
        if (u < 0) {
          B(u, 0.015, -0.029, 0.023, 0.007, 0.044, brass, metal)
          for (let i = -1; i <= 1; i++) B(u + i * 0.01, 0.015, -0.067, 0.004, 0.006, 0.051, brass, metal)
        } else if (u < 0.2) B(u - 0.004, 0.015, -0.052, 0.023, 0.008, 0.108, brass, metal)
        else L(u, 0.016, -0.045, 0.021, 0.006, 0.032, brass, metal)
        if (dishes && seat>=0) track(a, first, index, u < 0 ? 'fork' : u < .2 ? 'knife' : 'spoon')
      }
      // Keep baked light addresses stable while excluding unused triangles.
      if (seat<0) a.i.length=toolsStart
      else record(a,toolsStart,'cutlery',{animated:true})
    })
    function track(batch, first, index, key) {
      ;(batch.placeRanges ??= []).push({first, end: batch.p.length, seat, key, indices:batch.i.slice(index)})
    }
    const stemStart=a.i.length, bowlStart=b.i.length
    let u = x - s * 0.133,
      v = z - s * 0.211
    Y(u, y + 0.012, v, 0.038, 0.005, 0xb3afb0, metal, null, 0.038, 16)
    Y(u, y + 0.059, v, 0.004, 0.092, 0xe4ddd2, metal, null, 0.004, 8)
    let body = new T.LatheGeometry(
      [
        [0.001, 0.091],
        [0.032, 0.101],
        [0.046, 0.124],
        [0.046, 0.165],
        [0.038, 0.22],
      ].map(([x, y]) => new T.Vector2(x, y)),
      18,
    )
    b.put(body, u, y, v, 1, 1, 1, ivory, glass)
    ring(u, y + 0.22, v, 0.038, 0.0017, 0xd7cfbe, metal)
    if(!dishes && seat>=0)record(a,stemStart,"glass")
    if(dishes || seat<0) {
      // Retain the baked vertex offsets. All glasses are instanced separately.
      a.i.length=stemStart
      b.i.length=bowlStart
    }
  }
  return {
    vase,
    books,
    stack,
    photo,
    candle,
    curate,
    pad,
    throwRug,
    cup,
    setting,
    group,
    pot,
    ring,
    wire,
    print,
  }
}
