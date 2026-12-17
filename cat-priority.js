// Inspect the guests' actual remaining waypoints, including the sideways
// step out of a dining chair. No extra navigation mesh or physics bodies.
const near = (a,b,r) => Math.abs(a.y-b.y)<.72 && (a.x-b.x)**2+(a.z-b.z)**2 < r*r
const onSteps = p => p.x > -4.49 && p.x < -3.48 && p.z < -1.94 && p.z > -6.8 && p.y < 3.13
const landing = p => onSteps(p) || near(p,lower, .82) || near(p,upper,.82)
const lower = {x:-4,y:0,z:-1.84}, upper = {x:-4,y:3.13,z:-6.88}

export function yieldRoute(nav, guests, p, route, player, yielding) {
  let stairs, direction
  const moving = guests.filter(g=>g.active && (g.route.length || g.settle<1 || g.riseAt!=null || (g.meal?.departed && !g.lounge && !g.returning)))
  if (!moving.length) return
  for (const g of moving) {
    const first = g.route.findIndex(onSteps)
    if (onSteps(g.p) || (first>=0 && first<34)) {
      stairs = g
      direction = g.target.y>2 ? 1 : -1
      break
    }
  }
  function reserved(q,r){
    if (stairs && landing(q)) return true
    for (const g of moving) {
      if (near(q,g.p,g.santa && g.atSpeaker && !g.leaving ? Math.max(1.34,r) : r)) return true
      if (!g.santa && !g.route.length && (near(q,g.seat,r) || (g.anchor && near(q,g.anchor,r)))) return true
      const limit = Math.min(g.route.length,20)
      for(let i=0;i<limit;i++) if(near(q,g.route[i],r))return true
    }
    return false
  }
  // Commit to the chosen refuge unless a guest changes course toward it.
  if (yielding && route.length && !reserved(route.at(-1),.57) &&
      !moving.some(g=>near(route[0],g.p,.49))) return route
  let danger=reserved(p,.64)
  if (!yielding) for(let i=0;!danger && i<Math.min(6,route.length);i++) danger=reserved(route[i],.54)
  if (!danger) return
  const safe = q => !reserved(q,.84) && !onSteps(q) && !near(q,player,.53)
  const occupied = q => guests.some(g=>g.active &&
    ((near(q,g.p,.49) && !near(p,g.p,.49)) || (g.shins && near(q,g.shins,.41))))
  // The entry landing is only usable if the cat can clear it before
  // the approaching human. Once committed, retreat ahead of the guest.
  const ramp = stairs && onSteps(p)
  const entry = direction===1 ? lower : upper
  const committed = ramp && (onSteps(stairs.p) ||
    Math.hypot(stairs.p.x-entry.x,stairs.p.z-entry.z) < 1.7 + Math.abs(p.z-entry.z))
  if (ramp && onSteps(stairs.p)) direction = stairs.p.z > p.z ? 1 : -1
  const avoid = q => occupied(q) || (stairs && !ramp && onSteps(q)) ||
    (committed && (q.z-p.z)*direction>.08)
  return nav.path(p, safe, q=>avoid(q)||near(q,player,.42)) ||
    nav.path(p,safe,avoid) || []
}
