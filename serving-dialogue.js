// Use simulation time. One pending turn covers both guests, including time
// spent behind an unrelated conversation in the shared spatial audio queue.
export function servingDialogue(exchange) {
  let due, now, next = 0, pending = false
  function waiting(g) {
    const m = g.meal
    return g.settle === 1 && !g.lounge && m?.seconds && !m.departed &&
      !m.newFood && !m.secondPlate
  }
  function available(g) {
    return waiting(g) && g.meal.done && !g.meal.newWine &&
      !g.meal.paused && !g.meal.conversing && g.talking == null
  }
  return function update(guests, clock) {
    now = clock
    if (pending || !(waiting(guests[0]) || waiting(guests[1]))) return
    due ??= clock + 15
    if (clock < due) return
    const i = available(guests[next]) ? next : 1 - next
    const speaker = guests[i]
    if (!available(speaker)) return
    pending = true
    // Recheck at playback, since a plate may have arrived while queued.
    let accepted = false
    Promise.resolve(exchange([speaker], 12 + i, () => {
      accepted = available(speaker)
      // Space reminders from actual playback if another voice ran long.
      if (accepted) due = now + 15
      return accepted
    })).finally(() => {
      if (accepted) next = 1 - i
      pending = false
    })
    due = clock + 15
  }
}
