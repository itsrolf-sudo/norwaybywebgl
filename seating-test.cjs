const assert = require('node:assert/strict')
;(async()=>{
  const {places,placeIndex,playerSeat,guestSeats,wineReady}=await import('./seating.js')
  assert.equal(places.length,3)
  assert.deepEqual(guestSeats.map(i=>places[i]),[{side:-1,row:1},{side:1,row:1}])
  assert.deepEqual(places.filter((_,i)=>playerSeat(i)),[{side:-1,row:0}])
  for(const side of [-1,1])for(const row of [-1,0,1]){
    assert.equal(placeIndex(side,row)>=0,row===1 || (side===-1 && row===0))
  }
  for(let mask=0;mask<8;mask++)
    assert.equal(wineReady(places.map((_,i)=>mask&(1<<i)?125:124),125),mask===7)
})()
