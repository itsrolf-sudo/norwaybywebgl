import * as T from 'three'

// Millimetres in the platter frame. Positive Z faces the kitchen aisle.
export function julemiddag(a,x,y,z){
  const saved=a.base, shift=a.uvShift
  a.base=saved.clone().multiply(new T.Matrix4().makeRotationY(Math.PI/2)
    .setPosition(x,y,z)).scale(new T.Vector3(.001,.001,.001))
  a.uvShift=0
  let seed=253
  const rand=()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
  const {sin,cos,PI,abs,pow}=Math
  const glaze=112, meat=113, skin=114, potato=115, parsley=116, cabbage=117, prune=118, jus=119
  const profile=[[0,3],[139,2],[144,0],[154,0],[158,3],[188,6],[212,11],[230,18],
    [242,28],[245,32],[244,34],[241,35],[238,33],[230,25],[220,19],[205,14],[182,10],[0,10]]
  const dish=new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),64)
  a.put(dish,0,0,0,1,1,.54,0xf7ecdc,glaze)

  // Closed contours from bottom to top, with continuous normals around each ring.
  function loft(n,rows,point,c,m){
    const g=new T.BufferGeometry(),pos=[],idx=[],uv=[]
    for(let j=0;j<rows.length;j++)for(let i=0;i<n;i++){
      const k=j*n+i,b=j*n+(i+1)%n
      pos.push(...point(i*2*PI/n,...rows[j]))
      uv.push(i/n,j/rows.length)
      if(j)idx.push(k-n,k,b,b,b-n,k-n)
    }
    g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(idx)
    g.computeVertexNormals()
    a.put(g,0,0,0,1,1,1,c,m)
  }
  loft(72,[[1,9],[.985,12],[.93,13],[.6,13],[0,13]],(t,r,h)=>{
    r*=1+.041*sin(7*t)+.024*sin(13*t)+.012*sin(21*t)
    return [37+154*r*cos(t),h,18+83*r*sin(t)]
  },0x893907,jus)

  const corner=v=>Math.sign(v)*pow(abs(v),.21)
  const arch=(u,v)=>4*cos((u-45)*.016)+1.4*sin(v*.071+u*.042)
  loft(48,[[.91,10],[.99,16],[1,22],[.97,33],[1,44],[.986,53],[1,61],[.99,77],[.96,80],[0,80]],
    (t,r,h)=>{
      const u=45+109*r*corner(cos(t)),v=22+51*r*corner(sin(t))
      return [u+rand()*2,h+arch(u,v)+rand()*1.7,v+rand()*2]
    },0xf1b080,meat)
  // Separate domes on a common roast leave narrow caramelised channels.
  for(let i=0;i<8;i++)for(let j=0;j<4;j++){
    const u=-49.5+27*i+.7*sin(j),v=-15.5+25*j+.86*sin(i),rise=3*rand()
    loft(12,[[1.04,74],[1,81],[.91,86],[.66,89],[0,90]],(t,r,h)=>{
      const X=u+13.4*r*corner(cos(t)),Z=v+12.45*r*corner(sin(t))
      return [X,h+arch(X,Z)+rise+2*rand(),Z]
    },[0xca5314,0xe37318,0xcb4809,0xe98125][Math.floor(rand()*4)],skin)
  }
  function fruit(u,h,v,w,b,d,c,m){
    const g=new T.SphereGeometry(1,12,8),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const X=p.getX(i),Y=p.getY(i),Z=p.getZ(i)
      const r=1+(m===prune?.068:.033)*sin(6*X+3*Z+u)*cos(5*Y+Z)
      p.setXYZ(i,X*r,Y*r,Z*r)
    }
    g.computeVertexNormals()
    a.put(g,u,h,v,w,b,d,c,m)
  }
  for(const [u,v,w,b] of [[-151,-46,26,25],[-101,-68,27,26],[-48,-74,27,24],[6,-77,28,27],
    [60,-72,26,25],[110,-62,25,22],[-82,-29,24,23]]){
    fruit(u,b+11,v,w,b,b*.91,0xffce48,potato)
    for(let i=0;i<14;i++){
      const X=rand()-.5,Z=rand()-.5,Y=Math.sqrt(1-X*X-Z*Z)
      a.ball(u+w*X,11+b*(1+Y),v+b*.91*Z,2+rand()*2,1.2,2, i%2?0x52630c:0x364d07,parsley,
        new T.Quaternion().setFromEuler(new T.Euler(Z,rand()*3,-X,'ZXY')),5)
    }
  }
  fruit(-132,27,14,59,30,43,0x51001e,cabbage)
  // Interleaving curled shreds follow the mound down to the plate.
  for(let i=0;i<86;i++){
    const angle=rand()*PI*2,rad=.83*Math.sqrt(rand()),theta=rand()*PI
    const points=[]
    for(let j=-3;j<=3;j++){
      const U=rad*cos(angle)+.116*j*cos(theta)+.061*sin(j*2+i)
      const V=rad*sin(angle)+.16*j*sin(theta)+.07*cos(j*2+i)
      points.push(new T.Vector3(-132+59*U,16+44*Math.sqrt(Math.max(0,1-U*U-V*V))+4*sin(j+i)+rand()*6,14+44*V))
    }
    const strand=new T.TubeGeometry(new T.CatmullRomCurve3(points),7,2+rand()*2,4,false)
    a.put(strand,0,0,0,1,1,1,[0x84072e,0x60031f,0x960c39,0x650029][i%4],cabbage)
  }
  for(const [u,v,w,b] of [[-96,60,22,16],[-60,82,19,15],[-25,90,16,12],[-74,48,16,14]])
    fruit(u,b+12,v,w,b,15,0x482111,prune)
  a.base=saved
  a.uvShift=shift
}
