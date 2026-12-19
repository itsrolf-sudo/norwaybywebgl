// Verify the baked curves against the decoded recordings, including short
// closures that could disappear between the audio keys and rendered frames.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const { execFileSync } = require('node:child_process')
const sound = fs.readFileSync('sound.js', 'utf8')
const {sample,sampleDelivery} = new Function(sound.slice(sound.indexOf('function sample(data'),
  sound.indexOf('async function line('))+'\nreturn {sample,sampleDelivery}')()
const {speech,delivery} = new Function(fs.readFileSync('speech.js','utf8').replaceAll('export const','const')+
  '\nreturn {speech,delivery}')()
const tracks=speech.map(track=>Buffer.from(track,'base64'))
assert.equal(tracks.length,38)
assert.equal(delivery.length,tracks.length)
const other=new Set([4,7,18,19,22,23,34,37])
for (const [id, encoded] of delivery.entries()){
  if(other.has(id)){
    assert.equal(encoded,'')
    continue
  }
  const keys=Buffer.from(encoded,'base64')
  assert.equal(keys.length*2,tracks[id].length,'Out of sync performance keys '+id)
  const art=new (require('three').Vector4)()
  let accent=0, pitch=0, lift=0
  for(let k=0;k<keys.length-2;k+=2){
    for(const t of [0,.5,1]){
      sampleDelivery(art,keys,k,t)
      assert(art.x>=0 && art.x<=1 && art.y>=0 && art.y<=1 && Math.abs(art.z)<=1 && art.w>=0 && art.w<=1)
      if((k===0 && !t) || (k===keys.length-4 && t===1))assert.equal(art.lengthSq(),0)
      accent=Math.max(accent,art.w)
      pitch=Math.max(pitch,Math.abs(art.z))
      lift=Math.max(lift,art.x)
    }
  }
  assert(accent>.3 && pitch>0 && lift>0,'Missing delivery cues '+id)
}
let frames=0, lines=0
for (const [id, data] of tracks.entries()) {
  if ([18,19,22].includes(id)) continue // Santa has a separate rig
  const pcm = execFileSync('ffmpeg',['-v','error','-i',`guest-${id}.mp3`,'-ar','16000','-ac','1','-f','s16le','-'])
  const count = Math.floor(pcm.length / 2 / 320) + 1
  assert.equal(data.length,4*count,`Timing for line ${id}`)
  assert.equal(data.readUInt32LE(0),0)
  assert.equal(data.readUInt32LE(data.length-4),0)
  let jaw=0,round=0,spread=0
  for (let k=0;k<data.length-4;k+=4) {
    jaw=Math.max(jaw,data[k])
    round=Math.max(round,data[k+1])
    spread=Math.max(spread,data[k+2])
    if(data[k+3]>=210) assert(data[k]<8,`Open mouth during closure in line ${id}`)
    for(let j=k;j<k+4;j++){
      const lo=Math.min(data[j],data[j+4]),hi=Math.max(data[j],data[j+4])
      for(const t of [0,.25,.5,.75,1]){
        const x=255*sample(data,j,t)
        assert(x>=lo-1e-6 && x<=hi+1e-6,`Interpolation overshoot in line ${id}`)
      }
    }
  }
  assert(jaw>50 && spread>0 && round>0,`Missing articulation in line ${id}`)
  frames+=count
  lines++
}
console.log('Guest speech timing and articulation passed',lines,'recordings,',frames,'keys')
