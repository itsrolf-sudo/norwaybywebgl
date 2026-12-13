// Generate a deterministic secondary UV set for panels. Small ornaments and
// upholstery use irradiance sampled on the original vertices instead.
import * as T from 'three'
export function unwrap(batch, samples) {
  const charts = [],
    light = new Float32Array(batch.p.length)
  const at = (i) => new T.Vector3().fromArray(batch.p, i * 3)
  for (let [start, step] of batch.panels) {
    for (let f = 0; f < 6; f++) {
      let j = start + f * step
      let p = at(j),
        u = at(j + 1).sub(p),
        v = at(j + 2).sub(p)
      let w = u.length(),
        h = v.length()
      if (w * h < 0.045 || Math.min(w, h) < 0.043) continue
      let normal = new T.Vector3().fromArray(batch.n, j * 3)
      let density = p.y > 4.2 || p.y < -0.3 || normal.y < -0.99 || p.z < -31 ? 10 : 27
      if (w * h > 12) density = 16
      if (p.y < 1 && normal.y > 0.9 && p.y > -0.1) density = 39
      if (j >= batch.suiteStart && normal.y > -0.98 && p.y >= -0.1 && p.y < 2.9) density = 30
      if (h > w) {
        ;[u, v] = [v, u]
        ;[w, h] = [h, w]
      }
      let width = Math.ceil(w * density) + 1,
        height = Math.ceil(h * density) + 1
      charts.push({ j, p, u, v, normal, width, height })
    }
  }
  let x = 0,
    y = 0,
    h = 0,
    boxes = []
  const side = 2048,
    rows = 2848
  for (let c of charts.sort((a, b) => b.height - a.height)) {
    const { j, p, u, v, normal, width, height } = c
    if (x + width + 2 > side) {
      y += h
      x = h = 0
    }
    if (y + height + 2 > rows) throw Error('Lightmap atlas overflow')
    for (let i = j; i < j + 4; i++) {
      let d = at(i).sub(p)
      light[3 * i] = (x + 1.5 + (d.dot(u) / u.lengthSq()) * (width - 1)) / side
      light[3 * i + 1] = (y + 1.5 + (d.dot(v) / v.lengthSq()) * (height - 1)) / rows
      light[3 * i + 2] = -1
    }
    boxes.push(x + 1, y + 1, width, height, ...p, ...u, ...v, ...normal)
    x += width + 2
    h = Math.max(h, height + 2)
  }
  let count = 0
  for (let i = 0; i < light.length; i += 3)
    if (light[i + 2] >= 0) {
      if (samples) {
        for (let k = 0; k < 3; k++) light[i + k] = samples[count + k] / 255
      }
      count += 3
    }
  if (samples && samples.length !== count) throw Error('Rebuild the cabin lightmaps')
  return { boxes, light, count, height: y + h }
}
