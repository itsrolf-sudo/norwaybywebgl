// Check the production geometry builders without creating a WebGL context.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const T = require('three')
const { gunzipSync } = require('node:zlib')
const read = name => fs.readFileSync(name + '.js', 'utf8')
const geo = read('geo').split('const vs =')[0].replace(/^import .*$/gm,'').replace(/export /g,'')
const spruce = read('spruce')
const tree = new Function('T', `
  let seed = 95753
  const rand = () => (seed = (Math.imul(seed,1664525)+1013904223) >>> 0) / 4294967296
  const V = (...v) => new T.Vector3(...v)
  ${geo}
  ${spruce.slice(spruce.indexOf('function tree('),spruce.indexOf('let horizonCount'))}
  return tree
`)(T)

// The last pose of each tier must be the first pose of the next tier.
// Skip triangles that have collapsed to lines or points.
function* triangles(g, attribute) {
  const p = g.attributes[attribute].array
  const idx = g.index.array
  const same = (a,b) => p[a]===p[b] && p[a+1]===p[b+1] && p[a+2]===p[b+2]
  for (let i=0; i<idx.length; i+=3) {
    const a=idx[i]*3, b=idx[i+1]*3, c=idx[i+2]*3
    if (same(a,b) || same(b,c) || same(c,a)) continue
    for (let j=i; j<i+3; j++)
      for (let k=0; k<3; k++) yield p[3*idx[j]+k]
  }
}
let bytes=0, trianglesPerTier=[0,0,0,0]
for (let shape=0; shape<3; shape++) {
  const levels=tree(shape)
  assert.equal(levels.length,4)
  for (const [i,g] of levels.entries()) {
    const {surface,position,normal,crownTarget}=g.attributes
    assert(surface.normalized && surface.array instanceof Uint8Array)
    assert.equal(surface.count,position.count)
    assert.equal(normal.count,position.count)
    assert.equal(crownTarget.count,position.count)
    assert(position.array.every(Number.isFinite))
    assert(crownTarget.array.every(Number.isFinite))
    const ids=new Set()
    for(let j=0;j<surface.count;j++) ids.add(Math.round(surface.getW(j)*255))
    assert.deepEqual(ids,new Set([5,6,10]))
    trianglesPerTier[i]+=g.index.count/3
    for (const a of [g.index,...Object.values(g.attributes)]) bytes+=a.array.byteLength
    if (i===0) continue
    assert(g.index.count<levels[i-1].index.count)
    const target=triangles(levels[i-1],'crownTarget')
    for (const value of triangles(g,'position')) assert.equal(value,target.next().value)
    assert(target.next().done)
  }
}
console.log({bytes,trianglesPerTier})

const main=read('main')
const data=gunzipSync(fs.readFileSync('map.gz'))
const elevations=new Int16Array(data.buffer,data.byteOffset,data.byteLength/2)
const distant=new T.Group()
new Function('T','distant','elevations',`
  const mat=()=>new T.MeshBasicMaterial(), mountainVert='', mountain=''
  ${main.slice(main.indexOf('function terrain()'), main.indexOf('let reflecting ='))}
  }
  terrain()
`)(T,distant,elevations)
assert.equal(distant.children.length,64)
// Sample both sides of every mountain tile boundary at the finer interval.
function height(x,z,i,j) {
  const g=distant.children[x+z*8].geometry
  const w=g.parameters.widthSegments
  const sample=(u,v)=>g.attributes.position.getY(u+(w+1)*v)
  if(w===64) return sample(i,j)
  return .5*(sample(i>>1,j>>1)+sample(Math.ceil(i/2),Math.ceil(j/2)))
}
for(let x=0;x<8;x++) for(let z=0;z<8;z++) {
  const {normal}=distant.children[x+z*8].geometry.attributes
  for(let i=0;i<normal.count;i++) assert(normal.getY(i)>0)
  for(let k=0;k<=64;k++) {
    if (x<7) assert(Math.abs(height(x,z,64,k)-height(x+1,z,0,k))<.0002)
    if (z<7) assert(Math.abs(height(x,z,k,64)-height(x,z+1,k,0))<.0002)
  }
}
console.log('All spruce morphs and 112 terrain boundaries continuous')

// Bake a root at a known point of the nonlinear grid. AO should affect
// only the neighbourhood, preserving the material ID and terrain position.
const land=read('land')
const bake = new Function('T','assert',`
  const max=Math.max
  ${land.slice(land.indexOf('const groundSegments'),land.indexOf('function groundMesh')).replace('export ','')}
  const n=groundSegments, stride=n+1
  const grid=new T.PlaneGeometry(1,1,n,n)
  const position=grid.attributes.position
  const surface=new T.BufferAttribute(new Float32Array(position.count*4).fill(1),4)
  const span=i=>(i-n/2)*(.105+.000057*(i-n/2)**2)
  for (let j=0;j<=n;j++) for(let i=0;i<=n;i++)
    position.setXYZ(j*stride+i,span(i),0,span(j)+groundCenterZ)
  snowfield={surface,position}
  const root=139*stride+121
  const x=position.getX(root),z=position.getZ(root)
  groundContact(x,z,.57,.45)
  for(let i=0;i<position.count;i++){
    const d=Math.hypot(position.getX(i)-x,position.getZ(i)-z)
    const shade=1-.45*Math.max(0,1-(d/.57)**2)**2
    assert(Math.abs(surface.getX(i)-shade)<1e-6)
    assert.equal(surface.getW(i),1)
  }
`)
bake(T,assert)
