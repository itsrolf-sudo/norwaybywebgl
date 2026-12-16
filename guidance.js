// Guest indices match the first two dinner instances. A refill is visible
// before the diner starts eating it, so both plating flags suppress the cue.
function emptyPlate(m) {
  return m?.food === 8 && !m.newFood && !m.secondPlate && !m.departed
}
export const guidancePulse = time => .61 - .31 * Math.cos(time * (2 * Math.PI / 1.5))

export function updateGuidance(out, diners, emptyBottle, time) {
  const man = emptyPlate(diners[0]), woman = emptyPlate(diners[1])
  if (!man && !woman && !emptyBottle) return out.set(0,0,0)
  const pulse = guidancePulse(time)
  return out.set(man ? pulse : 0, woman ? pulse : 0, emptyBottle ? pulse : 0)
}

// Each confirmed disposal belongs to the current guest instance. Resetting
// the family discards its backlog without sharing callbacks with a new day.
export function queueDisposal(man, now) {
  if (!man?.active || man.p.z > 0) return
  ;(man.disposals ??= []).push(now + .5)
}
export function playDisposal(man, exchange) {
  if (!man.disposals?.length || man.commentPending || man.talking != null) return
  const m = man.meal
  const dining = m && !m.departed && !m.done
  if (m?.paused || m?.conversing) return
  if (dining) {
    if (m.sip ? m.t >= 1.32 && m.t < 4.65 : m.t >= 2.28 && m.t < 5.84) return
    m.paused = 'bin'
  }
  man.commentPending = true
  Promise.resolve(exchange([man], 11, undefined, man.disposals.shift())).finally(() => {
    man.commentPending = false
    if (dining && m.paused === 'bin') m.paused = false
  })
}
