// Offline reconstruction of independent area-light and sky estimates.
// Never mix unrelated atlas neighbours, even at the one-pixel gutters.
const fs = require('node:fs')
const sharp = require('sharp')
const { gzipSync } = require('node:zlib')
const data = fs.readFileSync('room.bin')
const [n, t, count] = new Int32Array(data.buffer, data.byteOffset, 3)
const charts = new Float32Array(data.buffer, data.byteOffset+16+36*n+12*t, count*16)
const rgb = fs.readFileSync('radiance.bin')
const mask = fs.readFileSync('circuits.bin')
const points = fs.readFileSync('points.bin')
const width = 2048, height = 2848, size = width*height
if(rgb.length!==size*3 || mask.length!==size+n || points.length!==3*(n-count*4))
  throw Error('Incomplete visibility bake')
const out = Buffer.alloc(rgb.length)
const circuits = Buffer.from(mask)
const kernel = [1,4,6,4,1]
for(let k=0;k<charts.length;k+=16) {
  const [x,y,w,h] = charts.subarray(k,k+4)
  // Robust local estimate in linear radiance. A real contact edge
  // substantially exceeds the residual sampling error of the bake.
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const dst=(y+j)*width+x+i
    const red=rgb[dst*3], green=rgb[dst*3+1], blue=rgb[dst*3+2]
    let lamp=0, fire=0, sky=0, living=0, kitchen=0, rl=0, gl=0, bl=0
    for(let v=Math.max(0,j-2);v<=Math.min(h-1,j+2);v++)
      for(let u=Math.max(0,i-2);u<=Math.min(w-1,i+2);u++){
        const id=(y+v)*width+x+u
        const r=rgb[id*3],g=rgb[id*3+1],b=rgb[id*3+2]
        const weight=kernel[u-i+2]*kernel[v-j+2]
        const db=(b-blue)/32,dr=(r-red)/(13+.09*red),dg=(g-green)/(12+.085*green)
        const wb=weight/(1+db*db*db*db)
        const wr=wb/(1+dr*dr*dr*dr),wg=wb/(1+dg*dg*dg*dg)
        const energy=r*r*wr
        lamp+=energy
        living+=energy*(mask[id]>>4)
        kitchen+=energy*(mask[id]&15)
        fire+=wg*g*g
        sky+=wb*b*b
        rl+=wr;gl+=wg;bl+=wb
      }
    const a=lamp ? Math.round(living/lamp) : 0
    const b=lamp ? Math.min(15-a,Math.round(kitchen/lamp)) : 0
    circuits[dst]=a*16+b
    out[dst*3]=Math.round(Math.sqrt(lamp/rl))
    out[dst*3+1]=Math.round(Math.sqrt(fire/gl))
    out[dst*3+2]=Math.round(Math.sqrt(sky/bl))
  }
  for(let j=-1;j<=h;j++)for(let i=-1;i<=w;i++){
    if(i>=0 && i<w && j>=0 && j<h)continue
    const dst=(y+j)*width+x+i
    const src=(y+Math.max(0,Math.min(h-1,j)))*width+x+Math.max(0,Math.min(w-1,i))
    circuits[dst]=circuits[src]
    for(let c=0;c<3;c++)out[dst*3+c]=out[src*3+c]
  }
}
// RGB represents three unrelated signals. A photographic codec's block
// quantization and colour conversion corrupt shadowed texels near chart edges.
sharp(out,{raw:{width,height,channels:3}}).webp({lossless:true,effort:5})
  .toFile('room.webp').then(()=>{
    fs.writeFileSync('circuits.gz',gzipSync(circuits,{level:9}))
    fs.writeFileSync('lamps.gz',gzipSync(points,{level:9}))
  })
