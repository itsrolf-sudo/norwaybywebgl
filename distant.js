import * as T from 'three'
import { mat, distant, V } from './main.js'
import { common } from './shaders.js'
export function woodland(heights) {
  let seed = 91832
  let rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function altitude(x, z) {
    let gx = ((x + 8400) / 16800) * 512,
      gz = ((z + 9800) / 16800) * 512
    let i = (gx | 0) + (gz | 0) * 513
    let a = gx % 1,
      b = gz % 1
    return (
      0.1 *
      (a + b <= 1
        ? heights[i] * (1 - a - b) + heights[i + 1] * a + heights[i + 513] * b
        : heights[i + 514] * (a + b - 1) + heights[i + 1] * (1 - b) + heights[i + 513] * (1 - a))
    )
  }
  let pos = [],
    id = []
  for (let i = 0; i < 16838; i++) {
    let z = rand() * 3600 - 3400,
      x = rand() * 3700 - 2650,
      d = Math.hypot(x, z)
    if (d < 400 || d > 3700) continue
    let e = altitude(x, z)
    if (e < -308 || e > 80) continue
    let n = rand() * 16
    for (let j = 0; j < n; j++) {
      let u = x + (rand() - 0.5) * 118,
        v = z + (rand() - 0.5) * 126,
        y = altitude(u, v)
      if (y < -295 || y > 97) continue
      // Smaller, narrower crowns on exposed slopes. Reuse each tree's
      // existing seed so village lots and forest positions stay fixed.
      const h = (6 + 14 * rand() ** 1.3) * (1 - .23 * Math.min(1, Math.abs(y-e)/60)),
        t = rand(),
        rad = h * (.189 + .118*t)
      pos.push(u, y - 3, v, u, y + h, v, u, y - 3, v)
      id.push(-rad, 0, t, 0, 1, t, rad, 0, t)
    }
  }
  let g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('info', new T.Float32BufferAttribute(id, 3))
  let m = mat(
    common +
      `
  attribute vec3 info;
  varying vec3 wp;
  varying vec2 crown;
  void main(){
   vec3 dir=normalize(eye-position);
   wp=position;
   wp.xz+=vec2(dir.z,-dir.x)*info.x;
   crown=info.yz;
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }`,
    common +
      `
  varying vec3 wp;varying vec2 crown;
  void main(){
   float ambient=.24+.54*crown.x+.16*crown.y;
   float mantle=smoothstep(.52,.98,crown.x+.36*crown.y);
   float shadow=texture(chart,atlas(wp.xz)).g;
   gl_FragColor=vec4((cold+shadow*sunTint*.52)*ambient*(.17+crown.y*.34+.27*mantle),1.);
  }`,
    { side: T.DoubleSide },
  )
  distant.add(new T.Mesh(g, m))
  // Cluster gabled houses along gentle, snow-covered stretches of shore.
  const vertices = [],
    colors = [],
    lights = [],
    lots = []
  function face(a, b, c, d, color) {
    for (const pt of [a, b, c, a, c, d]) {
      vertices.push(...pt)
      colors.push(...color)
    }
  }
  for (let i = 0; i < 14000; i++) {
    const x = -2090 + rand() * 1950,
      z = -4200 + rand() * 3510
    const y = altitude(x, z)
    if (
      y < -296 ||
      y > -252 ||
      Math.sin(x * 0.022) + Math.sin(z * 0.016) < 0.22 ||
      Math.abs(altitude(x + 9, z) - altitude(x - 9, z)) > 6 ||
      Math.abs(altitude(x, z + 6) - altitude(x, z - 6)) > 5 ||
      lots.some(([u, v]) => Math.hypot(x - u, z - v) < 23)
    )
      continue
    lots.push([x, z])
    const a = rand() * 1.4 - 0.7,
      h = 4 + rand() * 3,
      size = 0.76 + 0.48 * rand()
    const pt = (u, v, t) => [
      x + size * (u * Math.cos(a) - t * Math.sin(a)),
      y + v,
      z + size * (t * Math.cos(a) + u * Math.sin(a)),
    ]
    const wall = rand() < 0.65 ? [0.062, 0.032, 0.029] : [0.121, 0.143, 0.19]
    const lamp = rand() < 0.79 ? [7.8, 2.68, 0.43] : [0.03, 0.04, 0.06]
    if (lamp[0] > 1) lights.push(...pt(0, h - 1.6, 5.45))
    for (const k of [-1, 1]) {
      face(pt(-8, -5, k * 5), pt(8, -5, k * 5), pt(8, h, k * 5), pt(-8, h, k * 5), wall)
      face(pt(k * 8, -5, -5), pt(k * 8, -5, 5), pt(k * 8, h, 5), pt(k * 8, h, -5), wall)
      face(pt(k * 8, h, -5), pt(k * 8, h, 5), pt(k * 8, h + 4, 0), pt(k * 8, h + 4, 0), wall)
      face(
        pt(-9, h, k * 6),
        pt(9, h, k * 6),
        pt(9, h + 4, 0),
        pt(-9, h + 4, 0),
        k > 0 ? [0.21, 0.252, 0.36] : [0.39, 0.36, 0.39],
      )
      for (const u of [-5, 0, 5])
        face(
          pt(u - 1.2, h - 3.6, k * 5.1),
          pt(u + 1.2, h - 3.6, k * 5.1),
          pt(u + 1.2, h - 1, k * 5.1),
          pt(u - 1.2, h - 1, k * 5.1),
          lamp,
        )
    }
  }
  const houses = new T.BufferGeometry()
  houses.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  houses.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  distant.add(
    new T.Mesh(houses, mat(
      `attribute vec3 color; varying vec3 radiance; uniform vec3 skyRatio;
       void main(){
         radiance=color.r>1.?color:color*skyRatio;
         gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
       }`,
      `varying vec3 radiance; void main(){gl_FragColor=vec4(radiance,1.);}`,
      {side:T.DoubleSide},
    )),
  )

  // Preserve the integrated light of windows smaller than a screen pixel.
  const dots = new T.BufferGeometry()
  dots.setAttribute('position', new T.Float32BufferAttribute(lights, 3))
  distant.add(
    new T.Points(
      dots,
      mat(
        `
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_PointSize=clamp(8700./gl_Position.w,2.,7.);
    }`,
        `
    void main(){
      vec2 q=gl_PointCoord-.5;
      float radius=dot(q,q);
      gl_FragColor=vec4(vec3(1.,.36,.056)*(5.*exp(-radius*52.)+.46*exp(-radius*14.)),1.);
    }`,
        { transparent: true, depthWrite: false, blending: T.AdditiveBlending },
      ),
    ),
  )
}
