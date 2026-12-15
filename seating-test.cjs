const assert = require('node:assert/strict')
;(async()=>{
  const {chooseSeats}=await import('./seating.js')
  for(let bits=0;bits<64;bits++){
    const levels=Array.from({length:6},(_,i)=>bits&(1<<i)?125:124)
    const pair=chooseSeats(levels,125)
    const count=levels.filter(v=>v===125).length
    if(count<3)assert.equal(pair,undefined)
    else {
      assert.equal(new Set(pair).size,2)
      assert.ok(pair.every(i=>levels[i]===125))
      assert.equal(levels.filter((v,i)=>v===125&&!pair.includes(i)).length,count-2)
    }
  }
})()
