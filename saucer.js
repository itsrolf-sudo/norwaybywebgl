import * as T from 'three'
import { metal, emissive } from './geo.js'
import { rand } from './main.js'

// Unit diameter, traced from the side profile. The taut skin bows slightly
// between the 44 meridians of the wire cage. UVs follow the wire from rim to rim.
const profile = [
  [0.091, 0.216],
  [0.15, 0.209],
  [0.212, 0.196],
  [0.269, 0.178],
  [0.323, 0.156],
  [0.38, 0.126],
  [0.431, 0.093],
  [0.47, 0.064],
  [0.488, 0.044],
  [0.497, 0.023],
  [0.5, 0],
]
const skin = new T.LatheGeometry(
  profile
    .slice(0, -1)
    .map(([r, h]) => new T.Vector2(r, -h))
    .concat(
      profile
        .slice()
        .reverse()
        .map(([r, h]) => new T.Vector2(r, h)),
    ),
  88,
)
const { position, uv, normal } = skin.attributes
for (let j = 0; j < position.count; j++) {
  const t = uv.getY(j),
    u = uv.getX(j)
  const dip = 0.00185 * Math.sin(Math.PI * t) * Math.sin(44 * Math.PI * u) ** 2
  position.setXYZ(
    j,
    position.getX(j) - dip * normal.getX(j),
    position.getY(j) - dip * normal.getY(j),
    position.getZ(j) - dip * normal.getZ(j),
  )
}
const lip = new T.TorusGeometry(0.091, 0.0036, 6, 44)
const nickel = 0xafa99f
export function saucer(batch, x, y, z, d, ceiling, pitch, oldParts) {
  // Keep the procedural wood and decoration sequence independent of fixture detail.
  for (let j = 0; j < oldParts; j++) rand()
  const a = Object.create(batch)
  a.uvShift = 0
  const top = y + 0.216 * d,
    bottom = y - 0.216 * d
  const plateY = ceiling - 0.012 / Math.cos(pitch)
  a.cyl(x, plateY, z, 0.069, 0.026, nickel, metal, [0, 0, pitch], 0.071, 28)
  a.ball(x, plateY - 0.012, z, 0.014, 0.016, 0.014, 0x686361, metal)
  a.cyl(x, (plateY + top) / 2, z, 0.0046, plateY - top, 0xf2eee7, 42)
  a.cyl(x, top + 0.01, z, 0.012, 0.023, nickel, metal, null, 0.009, 16)
  a.cyl(x, top, z, 0.092 * d, 0.009, 0x88847e, metal, null, 0.078 * d, 44)
  a.put(skin, x, y, z, d, d, d, 0xffffff, 41)
  for (const h of [top, bottom]) {
    a.put(lip, x, h, z, d, d, d, nickel, metal, [Math.PI / 2, 0, 0])
  }
  // A recessed opal disc and rolled inner edge close the underside.
  a.cyl(x, bottom + 0.004 * d, z, 0.091 * d, 0.01 * d, 0x706d67, metal, null, 0.09 * d, 44)
  a.cyl(
    x,
    bottom - 0.0015 * d,
    z,
    0.084 * d,
    0.002 * d,
    new T.Color(3.6, 2.47, 1.43),
    emissive,
    null,
    0.084 * d,
    44,
  )
}
