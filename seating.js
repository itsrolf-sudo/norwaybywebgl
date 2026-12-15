// Place IDs run from the kitchen end to the window on each side.
// Prefer facing pairs, then opposite sides, then the two ends of one row.
export const guestSeats = [2,5]
export const playerSeats = [0,1,3,4]
export const playerSeat = i => playerSeats.includes(i)
export function chooseSeats(levels,capacity){
  const full = i => levels[i] >= capacity
  if(levels.filter((_,i)=>full(i)).length < 3)return
  for(const row of [2,0,1])if(full(row)&&full(row+3))return [row,row+3]
  const left=[2,0,1].find(full), right=[5,3,4].find(full)
  if(left===undefined)return [3,5]
  if(right===undefined)return [0,2]
  return [left,right]
}
