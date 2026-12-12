import * as T from 'three'
import { workshop } from './decor.js'
import { tint, wood, metal, cloth, emissive } from './geo.js'

// Each local +Z axis points into the room. The origin lies on the cladding.
export function gallery(a, b) {
  const { group } = workshop(a, b)
  const box = (...args) => a.box(...args)
  function frame(x, z, angle, slot, w, h, mat, finish) {
    const W = w + 2 * mat,
      H = h + 2 * mat,
      rail = slot === 24 ? 0.041 : 0.027
    group(x, 1.56, z, angle, () => {
      box(0, 0, 0.014, W + 0.025, H + 0.025, 0.028, 0x292321, wood)
      box(0, 0, 0.033, W, H, 0.009, 0xf2e8d9, cloth)
      for (const s of [-1, 1]) {
        box((s * (W + rail)) / 2, 0, 0.036, rail, H, 0.068, finish, wood, null, 0.003)
        box(0, (s * (H + rail)) / 2, 0.036, W + 2 * rail, rail, 0.068, finish, wood, null, 0.003)
        box((s * (W - 0.004)) / 2, 0, 0.052, 0.006, H - 0.014, 0.012, 0xb69260, metal)
        box(0, (s * (H - 0.004)) / 2, 0.052, W - 0.002, 0.006, 0.012, 0xb69260, metal)
      }
      // Irradiance samples across the print pick up the lamp's falloff.
      a.put(new T.PlaneGeometry(w, h, 40, 36), 0, 0, 0.039, 1, 1, 1, 0xffffff, slot)
      const top = H / 2 + 0.165
      for (let s of [-1, 1]) box(s * w * 0.2, top, 0.127, 0.016, 0.017, 0.254, 0x96704c, metal)
      box(0, top, 0.249, w * 0.664, 0.043, 0.064, 0x815a36, metal, null, 0.012)
      box(0, top - 0.023, 0.247, w * 0.625, 0.01, 0.046, tint(0xffdfac, 2.6), emissive)
    })
  }
  // Paired posters between the lounge print and the doorway.
  frame(4.894, -8.41, -Math.PI / 2, 22, (1.12 * 1058) / 1486, 1.12, 0.066, 0x211e1d)
  frame(4.894, -7.13, -Math.PI / 2, 23, (1.12 * 1056) / 1490, 1.12, 0.066, 0x211e1d)
  // Bedroom wall opposite the corner window, west of the sliding door.
  frame(-0.369, -10.155, Math.PI, 24, 2.028, (2.028 * 962) / 1635, 0.044, 0x603d29)
}
