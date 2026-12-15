// Count only completed player sips, including partial refills.
let remainder = 0, level = 0, start = -Infinity, initial = 0
const rise = 2.5, hold = 30, recovery = 9
function smooth(t) {
  return t * t * (3 - 2 * t)
}
export function intensity(now) {
  const age = Math.max(0, now - start)
  const target = level / 4
  if (age < rise) return initial + (target - initial) * smooth(age / rise)
  if (level < 4) return target
  const fade = (age - rise - hold) / recovery
  return fade <= 0 ? 1 : fade >= 1 ? 0 : 1 - smooth(fade)
}

export function finishSip(fraction, now) {
  remainder += fraction
  if (remainder < 1 - 1e-8) return
  remainder = Math.max(0, remainder - 1)
  initial = intensity(now)
  level = initial === 0 && now > start + rise ? 1 : Math.min(4, level + 1)
  // A fifth glass at full strength renews the hold without another ramp.
  start = initial === 1 ? now - rise : now
}

// Measure turning without changing the aim ray or the camera cache.
let previous, last = 0, focus = 0
export function updateVision(v, optics, now, rotation) {
  const s = intensity(now)
  if (!s) {
    if (v.x) v.set(0,0,0,0)
    last = focus = 0
    return
  }
  previous ??= rotation.clone()
  const dt = Math.max(.001, now - last)
  const turn = last ? Math.min(1, previous.angleTo(rotation) / (dt * 1.4)) : 0
  focus += (turn - focus) * (1 - Math.exp(-dt / (turn > focus ? .13 : .68)))
  previous.copy(rotation)
  last = now
  v.set(s, .009 * Math.sin(now * .89) + .003 * Math.sin(now * 1.45),
    .006 * Math.sin(now * 1.13), .017 * Math.sin(now * .73))
  optics.set(.78 + .2 * Math.sin(now * 1.57) + focus * .85,
    .019 + .005 * Math.sin(now * 1.22), Math.sin(now * .95), Math.cos(now * .81))
}

export function sober(){
  remainder=level=initial=last=focus=0
  start=-Infinity
  previous=undefined
}
