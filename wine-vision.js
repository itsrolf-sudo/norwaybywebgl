// Only completed player sips contribute. Count volume across partial refills.
let glasses = 0, start = -Infinity, initial = 0

export function intensity(now) {
  const age = now - start
  if (age >= 30) return 0
  const t = age < 2.5 ? age / 2.5 : Math.min(1, (30 - age) / 7)
  const smooth = t * t * (3 - 2 * t)
  return age < 2.5 ? initial + (1 - initial) * smooth : smooth
}

export function finishSip(fraction, now) {
  const before = Math.floor(glasses + 1e-8)
  glasses += fraction
  if (before < 3 || Math.floor(glasses + 1e-8) === before) return
  initial = intensity(now)
  start = now
}

// Keep the view offset separate from aiming, movement and the camera cache.
export function updateVision(v, now) {
  const strength = intensity(now)
  if (!strength) {
    if (v.x) v.set(0,0,0,0)
    return
  }
  v.set(strength, .0026 * Math.sin(now * .89),
    .0015 * Math.sin(now * 1.13), .0036 * Math.sin(now * .73))
}
