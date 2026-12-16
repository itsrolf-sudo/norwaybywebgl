import * as T from 'three'

// Millimetres from the foot ring. Everything shares the plate's index range,
// including the icing, so pickup never needs to reparent the decorations.
export function marzipan(batch) {
  const a = Object.create(batch)
  a.uvShift = 0
  a.base = batch.base.clone().multiply(new T.Matrix4().makeRotationY(-.64)
    .setPosition(-4.951,.9655,-9.59)).scale(new T.Vector3(.001,.001,.001))
  const first = a.p.length/3
  const {sin,cos,PI,abs,pow,exp} = Math
  const v=(...args)=>new T.Vector3(...args)
  const almond=0xf4c88e, cocoa=0x52251a, sugar=0xffe9bf
  function add(g,c,m,shade=()=>1){
    const p=g.attributes.position,uv=g.attributes.uv
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(m!==51)uv.setXY(i,(x+.54*z)*.017,(y-.81*z)*.017)
    }
    a.put(g,0,0,0,1,1,1,c,m,null,(_,n,i)=>shade(p.getX(i),p.getY(i),p.getZ(i))*
      (.82+.18*Math.min(1,p.getY(i)/30)))
  }
  function oval(center,r,c,m,n=16,warp,shade){
    const g=new T.SphereGeometry(1,n,Math.ceil(n*.68)),p=g.attributes.position
    if(warp){
      for(let i=0;i<p.count;i++)p.setXYZ(i,...warp(p.getX(i),p.getY(i),p.getZ(i)))
      g.computeVertexNormals()
      // Weld normals at the longitude seam and poles of deformed sugar pieces.
      for(let j=0;j<p.count;j+=n+1){
        const N=g.attributes.normal, pole=j===0||j+n===p.count-1, sum=v()
        for(let k=0;k<=n;k+=pole?1:n)sum.add(v().fromBufferAttribute(N,j+k))
        sum.normalize()
        for(let k=0;k<=n;k+=pole?1:n)N.setXYZ(j+k,...sum)
      }
    }
    add(g.scale(...r).translate(...center),c,m,shade)
  }
  function cord(points,r,c=cocoa,m=53,steps=16,sides=8){
    const curve=new T.CatmullRomCurve3(points.map(q=>v(...q)))
    add(new T.TubeGeometry(curve,steps,r,sides),c,m)
  }
  // Undercut foot, shallow well, rising coupe and rolled scarlet lip.
  const profile=[[0,4],[74,4],[76,0],[80,0],[82,4],[105,7],[122,11],[135,17],
    [139,20],[140,22],[139,23],[137,23],[134,22],[122,16],[106,12],[94,10],[88,9.75],[82,9.5],[76,9.25],[70,9],[61,9],[52,9],[43,9],[34,9],[0,9]]
  const plate=new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),88)
  const {position:p,uv}=plate.attributes
  for(let i=0;i<p.count;i++)uv.setY(i,(i%profile.length>=9?1:-1)*Math.hypot(p.getX(i),p.getZ(i)))
  add(plate,0xfff6e9,51,(x,y,z)=>{
    if(y<8)return 1
    const feet=exp(-((abs(x)-40)**2)/260)*(exp(-((z-70)**2)/397)+exp(-((z+43)**2)/546))
    return (1-.51*feet)*(1-.48*exp(-pow(x/59,4)-pow(z/81,4)))
  })
  const soft=t=>Math.sign(t)*pow(abs(t),.86)
  oval([0,54,-11],[54,45,81],almond,52,36,(x,y,z)=>[soft(x),soft(y),soft(z)],
    (x,y,z)=>1-.26*exp(-((z-40)**2)/260)*Math.min(1,y/55))
  for(const s of [-1,1]){
    for(const front of [true,false]){
      const x=s*(front?36:44),z=front?52:-50
      oval([x,27,z],[17,17,29],almond,52,18,(x,y,z)=>[x+.21*s*z,y-.27*z,z])
      oval([x+4*s,23,z+21],[15,13,13],cocoa,53,20,(x,y,z)=>
        [soft(x),soft(y),soft(z)-.29*exp(-x*x*27)*Math.max(0,z)])
    }
  }
  cord([[0,62,-87],[4,68,-96],[11,75,-98],[6,80,-98],[-2,77,-97],[0,71,-96],[5,72,-96]],3,almond,52,25)
  oval([0,63,49],[48,44,43],almond,52,34,(x,y,z)=>[x*(1-.10*y),y,z],
    (x,y,z)=>1-.23*exp(-((y-98)**2)/60)-.21*exp(-(x*x+(y-57)**2)/400)*Math.max(0,(z-65)/26))
  for(const s of [-1,1]){
    oval([s*15,78,87],[4.8,4.9,4.3],0x441f16,53)
    // Fold from the crown, thinning to a rounded, drooping tip.
    oval([s*43,79,68],[17,23,9],0xf6bd84,52,22,(x,y,z)=>
      [x*(1+.42*y)-s*.39*y,y,z+.72*x*x-.24*y],
      (x,y,z)=>.81+.19*Math.min(1,abs(x-43*s)/12))
  }
  oval([0,56,91],[23,19,13],0xf4ae7d,52,60,(x,y,z)=>{
    const d=(abs(x)-.34)**2+(y-.12)**2
    return [x,y,z-.68*exp(-d*25)*Math.max(0,z)]
  },(x,y,z)=>1-.96*exp(-((abs(x)-7.82)**2+(y-58.28)**2)/29))
  // Hand-piped couverture follows the actual superellipsoid cross sections.
  for(const z of [-57,-26,-12,2,16]){
    const points=[]
    for(let k=0;k<=22;k++){
      const t=-1.53+k*.139, q=z+2.1*sin(t*2+z)
      const r=pow(1-pow(abs((q+11)/81),2/.86),.43)
      points.push([55*r*soft(sin(t)),54+46*r*soft(cos(t)),q])
    }
    cord(points,2.7,cocoa,53,28)
    for(const end of [points[0],points[22]])oval(end,[3.2,5,3],cocoa,53,10)
  }
  for(const s of [-1,1]){
    cord([[2*s,102,-10],[16*s,114,-15],[27*s,116,-14],[31*s,108,-11],[24*s,103,-8],[2*s,102,-9]],5.5,cocoa,53,22,10)
    cord([[0,100,-8],[19*s,99,-21],[37*s,90,-30],[44*s,82,-35]],5)
    // Serrated holly, with a raised central vein.
    oval([s*22,101,1],[19,2.5,10],0x788321,54,22,(x,y,z)=>
      [x,y-2.8*s*x-1.2*abs(z),z*(1+.15*cos(15*x))+.41*s*x])
    cord([[s*9,108,-2],[s*23,104,1],[s*39,97,5]],.7,0x9b982e,54,6,5)
    oval([s*6,108,2],[6.3,6.5,6],0xbc2419,53)
  }
  oval([0,116,-3],[7,7,7],0xd43120,53)
  // A bent cone with decreasing radius, swept along a soft hook.
  const hook=new T.CatmullRomCurve3([[0,99,49],[0,118,49],[6,134,47],[19,142,45],[33,140,45],[39,130,45]].map(q=>v(...q)))
  const hat=new T.TubeGeometry(hook,24,1,32), hp=hat.attributes.position
  for(let i=0;i<hp.count;i++){
    const t=hat.attributes.uv.getX(i),o=hook.getPointAt(t)
    const pt=v().fromBufferAttribute(hp,i).sub(o).multiplyScalar(3+28*(1-t)**2).add(o)
    hp.setXYZ(i,...pt)
  }
  hat.computeVertexNormals()
  add(hat,0xd72013,55)
  oval([0,99,49],[35,11,34],sugar,56,32,(x,y,z)=>[x,y+.28*z+.06*sin(13*x),z])
  oval([39,128,45],[11,12,11],sugar,56,20)
  return [first,a.p.length/3]
}
