// Shared instance order for plates, stemware, liquid and cutlery.
// The two guests face each other at the window end. The player sits beside the man.
export const places = [
  {side:-1,row:1},
  {side: 1,row:1},
  {side:-1,row:0},
]
export const guestSeats = [0,1]
export const playerSeats = [2]
export const playerSeat = i => i === playerSeats[0]
export const placeIndex = (side,row) => places.findIndex(p=>p.side===side && p.row===row)
export const wineReady = (levels,capacity) => places.every((_,i)=>levels[i]>=capacity)
