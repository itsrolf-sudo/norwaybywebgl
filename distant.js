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
      let h = 6 + 14 * rand() ** 1.3,
        rad = h * 0.266
      pos.push(u, y - 3, v, u, y + h, v, u, y - 3, v)
      let t = rand()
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
   float ambient=.27+.5*crown.x+.15*crown.y;
   float shadow=texture(chart,atlas(wp.xz)).g;
   gl_FragColor=vec4((cold+shadow*sunTint*.52)*ambient*(.18+crown.y*.39),1.);
  }`,
    { side: T.DoubleSide },
  )
  distant.add(new T.Mesh(g, m))
}
