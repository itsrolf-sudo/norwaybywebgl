// Run after node dump.cjs or bash bake.sh full. Exercise the shipped
// payloads together, including circuit decoding and filter guard bands.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const sharp = require('sharp')
const { gunzipSync } = require('node:zlib')

async function check() {
  const data = fs.readFileSync('room.bin')
  const [n,t,count] = new Int32Array(data.buffer,data.byteOffset,3)
  const charts = new Float32Array(data.buffer,data.byteOffset+16+36*n+12*t,16*count)
  const width=2048, height=2848
  const rgb = await sharp('room.webp').raw().toBuffer()
  const mask = gunzipSync(fs.readFileSync('circuits.gz'))
  const points = gunzipSync(fs.readFileSync('lamps.gz'))
  assert.equal(rgb.length,width*height*3)
  assert.equal(mask.length,width*height+n)
  assert.equal(points.length,(n-count*4)*3)
  for(const code of mask) assert((code>>4)+(code&15)<=15)

  let ceilings=0, rugs=0
  for(let k=0;k<charts.length;k+=16) {
    const [x,y,w,h,X,Y,Z,u,v,z,a,b,c,nx,ny] = charts.subarray(k,k+16)
    // Every lookup up to half a texel beyond a face must return its edge.
    for(let j=-1;j<=h;j++)for(let i=-1;i<=w;i++) {
      if(i>=0 && j>=0 && i<w && j<h)continue
      const pixel=x+i+width*(y+j)
      const edge=x+Math.min(w-1,Math.max(0,i))+width*(y+Math.min(h-1,Math.max(0,j)))
      for(let ch=0;ch<3;ch++)assert.equal(rgb[pixel*3+ch],rgb[edge*3+ch])
      assert.equal(mask[pixel],mask[edge])
    }
    const cx=.924909*(X+(u+a)/2-6.32)+.380188*(Z+(z+c)/2+19.6)
    const cy=Y+(v+b)/2
    const ceiling=ny<-.96 && cx< -4.5 && cy>2.82 && cy<3.6 && w>85 && h<6
    const rug=ny>.99 && cy>.015 && cy<.032 && w>125 && h>100
    if(!ceiling && !rug)continue
    if(ceiling)ceilings++
    if(rug)rugs++
    // Measure short-period variation in the lamp channel alone. Wood
    // grain and the textile pattern never enter this measurement.
    let curvature=0, min=255, max=0
    for(let j=0;j<h;j++)for(let i=1;i<w-1;i++) {
      const p=3*(x+i+(y+j)*width)
      curvature+=Math.abs(rgb[p-3]-2*rgb[p]+rgb[p+3])
      min=Math.min(min,rgb[p])
      max=Math.max(max,rgb[p])
    }
    assert(curvature/((w-2)*h)<5,'Excessive high-frequency lamp noise')
    if(rug)assert(max-min>30,'Lost furniture contact contrast')
  }
  assert(ceilings>0 && rugs>=2)
  console.log('Validated', count,'charts including',ceilings,'ceiling boards and',rugs,'rugs')
}
check()
