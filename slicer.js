import * as T from 'three'

// Millimetres from the ferrule. Keep the entire utensil in the room batch.
export function slicer(batch) {
  const a = Object.create(batch)
  a.uvShift = 0
  a.base = batch.base.clone()
    .multiply(new T.Matrix4().makeRotationY(.24).setPosition(-5.071, .9655, -9.249))
    .scale(new T.Vector3(.001, .001, .001))
  const steel = 73, beech = 74
  function put(g, material) {
    a.put(g, 0, 0, 0, 1, 1, 1, material === steel ? 0xe0e1df : 0xd79d60, material)
  }

  // Slightly flattened turned grip, rolled butt and stepped stainless collar.
  function turned(profile, material) {
    const g = new T.LatheGeometry(profile.map(([z,r])=>new T.Vector2(r,z)), 28)
    g.rotateX(Math.PI/2)
    g.scale(1,.88,1)
    g.translate(0,11.44,0)
    put(g,material)
  }
  turned([[9.6,0],[9.6,8.1],[9.9,8.65],[11,8.99],[45,11.26],[76,12.82],
    [87,13],[94,12.68],[99,11.9],[102,10.6],[104,8.7],[105.1,6],[105.5,0]],beech)
  turned([[-1,4.5],[-.86,6.1],[-.38,7.05],[.3,7.31],[8.8,8.08],[9.4,8.15],[9.77,7.84],[9.77,0]],steel)
  turned([[-23,0],[-21,3.85],[-16,4.11],[-8,4.68],[-.52,5.42],[.2,5.42]],steel)

  // Pressed head. Each row gives length, half-width, surface height,
  // crown and optional slot half-width. Split rows leave the slot open.
  const rows = [
    [-122,1,1.5,0],[-121.75,8,1.5,.1],[-121,13,1.5,.2],
    [-119,17.6,1.5,.35],[-116,20.4,1.48,.47],[-111,22.8,1.43,.54],
    [-95,29.4,1.36,.6],[-78,36.1,1.23,.7],[-68,39.75,1.16,.62],
    [-64,41.1,1.28,.44],[-61,42.1,1.75,.25],[-59,42.67,2.8,.15],
    [-57.8,43,3.51,.1],[-57.1,43.16,3.58,.08],
    [-57.1,43.16,3.58,.08,30.4],[-56.55,43.26,2.63,.08,32.1],
    [-55.4,43.44,1.58,.14,33],[-53.4,43.55,1,.2,33.35],
    [-51.9,43.53,.97,.19,32.97],[-50.85,43.46,.95,.17,31.96],
    [-50.42,43.4,.95,.15,30.4],[-50.42,43.4,.95,.15],
    [-47,42.9,.95,.13],[-44,41.8,1,.18],[-41,39.6,1.1,.24],
    [-38,35.5,1.23,.35],[-36,29.9,1.4,.6],[-33,17,1.83,1.2],
    [-31,11,2.35,1.8],[-29,8,3.18,2.5],[-27,6,4.52,3.2],
    [-24,4.9,6.5,4.15],[-21,4.25,8.5,4.3],[-17,3.9,10,3.65],
    [-13,3.7,11,3.2]
  ]
  const pos=[], uv=[], idx=[], edges=new Map()
  function vertex(x,y,z) {
    pos.push(x,y,z)
    uv.push(x*.01+.5,z*.01)
    return pos.length/3-1
  }
  function quad(i,j,k,l) {
    idx.push(i,j,k,k,l,i)
    for(const [u,v] of [[i,j],[j,k],[k,l],[l,i]]) {
      if(!edges.delete(v+','+u)) edges.set(u+','+v,[u,v])
    }
  }
  let last
  for(const [z,r,h,c,gap] of rows) {
    const row=[]
    for(let i=-12;i<=12;i++){
      const t=i/12
      let x=t*r
      // Maintain the same shoulder vertices where the opening starts and ends.
      if(gap || z===-57.1 || z===-50.42) {
        const w=gap || 30.4
        x=Math.sign(i)*(Math.abs(i)<=8?w*Math.abs(i)/8:w+(r-w)*(Math.abs(i)-8)/4)
      }
      const y=h+c*(1-(x/r)**2)
      const j=i+12
      const prev=last?.[j]
      row.push(prev!==undefined && pos[prev*3+2]===z ? prev : vertex(x,y,z))
      if(last && j && prev!==row[j] && !(gap && i>-8 && i<=8))
        quad(last[j-1],row[j-1],row[j],prev)
    }
    last=row
  }
  // Close the underside and the slot wall with a honed edge along the lip.
  const count=pos.length/3
  for(let i=0;i<count;i++){
    const [x,y,z]=pos.slice(i*3,i*3+3)
    vertex(x,y-(z===-57.1 && Math.abs(x)<31?.2:.91),z)
  }
  for(let i=idx.length-3;i>=0;i-=3)idx.push(idx[i]+count,idx[i+2]+count,idx[i+1]+count)
  for(const [u,v] of edges.values()){
    const n=pos.length/3
    for(const i of [v,u,u+count,v+count])vertex(...pos.slice(i*3,i*3+3))
    idx.push(n,n+1,n+2,n,n+2,n+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx)
  g.computeVertexNormals()
  put(g,steel)
}
