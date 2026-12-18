const assert = require('node:assert/strict')
const code = require('fs').readFileSync('sound.js','utf8').split('let mountainClip,')[1].split('export function bottleShake')[0]
const starts=[], stops=[], levels=[], positions=[]
function node(){
  return {connect:n=>n,disconnect(){},frequency:{},Q:{},
    gain:{setTargetAtTime:v=>levels.push(v)},setPosition:(...p)=>positions.push(p),
    start:(t,p)=>starts.push(p),stop:t=>stops.push(t)}
}
const ctx={currentTime:0,createGain:node,createBufferSource:node,createPanner:node,createBiquadFilter:node}
const play=new Function('ctx','let enabled=true,master={},mountainClip={duration:37},'+code.replace('export function','function')+';return mountainBreath')(ctx)
const point={x:-42,y:0,z:21}
play(point,0)
assert.equal(starts.length,0)
play(point,1)
play(point,1)
play(point,0)
ctx.currentTime=.3
play(point,1)
assert.deepEqual(positions,[[-42,0,21]])
assert.deepEqual(levels,[.75,0,.75])
play(point,0)
ctx.currentTime=2
play(point,0)
assert.equal(stops.length,1)
play(point,1)
assert.deepEqual(starts,[0,2])
play(null,0)
assert.equal(stops.length,2)
assert.equal(stops.at(-1),ctx.currentTime+.01)
play(null,0)
assert.equal(stops.length,2)
play(point,1)
play(point,0)
play(null,0)
assert.equal(stops.length,3)
assert.equal(stops.at(-1),ctx.currentTime+.01)
