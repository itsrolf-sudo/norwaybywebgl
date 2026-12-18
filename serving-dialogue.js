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

// One deadline for the table. Validate again when the shared voice queue
// reaches this turn, since a pour or a new gesture can happen while waiting.
export function wineDialogue(exchange, empty, exhausted, onReaction) {
  let due, now, next = 0, pending = false, reacted = false
  const seated = g => g.active && g.returning && !g.watch && !g.rising &&
    !g.lounge && g.settle === 1 && g.meal?.wineOnly && !g.meal.departed
  const quiet = g => g.talking == null && !g.meal.paused && !g.meal.conversing
  const idle = (g,last) => !g.meal.held && (last ? (g.meal.done || g.meal.t < 0) : g.meal.done && !g.meal.newWine)
  return (guests, clock) => {
    if (reacted) return
    now = clock
    const man = guests[0], woman = guests[1]
    if (!seated(man) || !seated(woman)) {
      due = undefined
      return
    }
    const last = exhausted()
    if (last && (!empty(0) || !empty(1))) return
    if (!last && !empty(0) && !empty(1)) {
      due = undefined
      next = 0
      return
    }
    due ??= clock + 10
    if (pending || (!last && clock < due) || !quiet(man) || !quiet(woman)) return
    const i = last ? 0 : empty(next) ? next : 1-next
    if (!idle(guests[i],last)) return
    pending = true
    Promise.resolve(exchange([guests[i]], last ? 27 : 25+i, () => {
      if (!seated(man) || !seated(woman) || !quiet(man) || !quiet(woman) ||
          !idle(guests[i],last) || last !== exhausted()) return false
      if (last) {
        if (!empty(0) || !empty(1)) return false
        reacted = true
      }
      else {
        if (!empty(i) || due == null || now < due) return false
        next = 1-i
        due = now + 10
      }
      return true
    })).finally(() => { pending = false; if(last && reacted)onReaction?.(man) })
  }
}
