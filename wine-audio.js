// Parallel send keeps the unprocessed path sample-accurate when sober.
// Modulating a short delay bends pitch without retiming dialogue or videos.
export function wineAudio(ctx, master) {
  const dry = ctx.createGain()
  master.connect(dry).connect(ctx.destination)
  let fx, last = -1
  function create() {
    const filter = ctx.createBiquadFilter(), drift = ctx.createDelay(.08)
    const wet = ctx.createGain(), pan = ctx.createStereoPanner()
    const lfo = ctx.createOscillator(), depth = ctx.createGain()
    filter.Q.value = -.7
    wet.gain.value = depth.gain.value = 0
    drift.delayTime.value = .015
    lfo.frequency.value = .58
    lfo.connect(depth).connect(drift.delayTime)
    master.connect(filter).connect(drift).connect(pan).connect(wet).connect(ctx.destination)
    // Unequal, damped stereo reflections with short decaying tails.
    const room = ctx.createGain()
    room.gain.value = 0
    drift.connect(room)
    for (const side of [-1,1]) {
      const delay = ctx.createDelay(.2), feedback = ctx.createGain()
      const spread = ctx.createStereoPanner(), damp = ctx.createBiquadFilter()
      delay.delayTime.value = side < 0 ? .071 : .107
      spread.pan.value = side * .78
      feedback.gain.value = .34
      damp.frequency.value = 2200
      room.connect(delay).connect(damp).connect(spread).connect(wet)
      damp.connect(feedback).connect(delay)
    }
    lfo.start()
    return { filter, wet, pan, depth, room, lfo }
  }
  return (strength, now) => {
    if (!strength && !fx) return
    const t = ctx.currentTime
    if (t - last < .04) return
    last = t
    if (!strength) {
      master.disconnect(fx.filter)
      fx.lfo.stop()
      fx.wet.disconnect()
      dry.gain.setTargetAtTime(1,t,.025)
      fx = null
      return
    }
    fx ??= create()
    const set = (param,value) => param.setTargetAtTime(value,t,.05)
    const heavy = strength ** 3
    const mix = Math.min(1,strength * 1.18)
    set(dry.gain,1-mix)
    set(fx.wet.gain,mix)
    set(fx.filter.frequency,18000 * Math.exp(-2.62 * strength))
    set(fx.depth.gain,.011 * heavy * (.8 + .2 * Math.sin(now*.83)))
    set(fx.pan.pan,.29 * heavy * Math.sin(now*.97))
    set(fx.room.gain,.34 * strength * strength)
  }
}
