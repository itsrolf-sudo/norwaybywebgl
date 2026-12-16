import * as T from 'three'

// Millimetres in plate space. Each cutter is reused for the lower biscuits
// and the iced layer. X is across the plate, positive drawing Y is up.
export function pepperkaker(batch) {
  const a=Object.create(batch)
  a.base=batch.base.clone().scale(new T.Vector3(.001,.001,.001))
  a.uvShift=0
  const {PI,cos,sin,hypot}=Math
  const radial=(r,t)=>[r*sin(t),r*cos(t)]
  const star=Array.from({length:12},(_,i)=>radial(i%2?26:46,i*PI/6))
  const heart=Array.from({length:42},(_,i)=>{
    const t=2*PI*i/42
    return [38*sin(t)**3,2.26*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))+5]
  })
  const tree=[[0,44],[20,18],[12,18],[30,-5],[17,-5],[37,-29],[8,-28],[8,-38],
    [-8,-38],[-8,-28],[-37,-29],[-17,-5],[-30,-5],[-12,18],[-20,18]]
  const man=[[0,58],[14,55],[21,44],[20,31],[14,23],[33,23],[43,18],[44,6],[36,0],
    [20,-1],[21,-10],[34,-38],[31,-48],[21,-54],[12,-51],[0,-27],[-12,-51],[-21,-54],
    [-31,-48],[-34,-38],[-21,-10],[-20,-1],[-36,0],[-44,6],[-43,18],[-33,23],
    [-14,23],[-20,31],[-21,44],[-14,55]]
  function round(points,f){
    return points.flatMap(([x,y],i)=>[-1,1].map(sign=>{
      const [u,v]=points[(i+sign+points.length)%points.length]
      return [x+(u-x)*f,y+(v-y)*f]
    }))
  }
  const cutters=[round(round(man,.24),.22),round(tree,.106),round(star,.09),heart]
  const shapes=cutters.map(path=>{
    const g=new T.ExtrudeGeometry(new T.Shape(path.map(p=>new T.Vector2(...p))),{
      depth:5.1,bevelSize:1.65,bevelThickness:1.85,bevelSegments:2,steps:1
    })
    g.rotateX(-PI/2).translate(0,1.85,0)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
      p.setY(i,y+.21*sin(x*.26+z*.07)*cos(z*.31)*y/8.8)
      uv.setXY(i,12+x*.013,z*.013)
    }
    return g
  })
  // Each row gives cutter, centre, rotation, base, size and slight pitch.
  const layout=[
    [3,-57,-52,.54,9,.94],[1,-68,25,-.58,9,.88],[0,1,48,1.43,9,.94],
    [2,67,6,.56,9,.94],[3,19,-55,-.52,9,.91],
    [3,11,-3,.16,9,.58],
    [0,-58,13,.36,18.05,1],[1,-12,-51,.16,18.1,.93],
    [2,58,-44,-.22,18.1,.94],[3,57,28,-.35,18.15,1.03],
    [2,4,37,.13,29.6,1.13,.046]
  ]
  const rows=[[0,4],[71,4],[73,0],[78,0],[80,4],[100,5],[118,9],[131,15],[138,18],
    [140,20],[139,21],[137,21],[134,20],[131,20],[127,18],[118,14],[108,10],
    [99,9],[91,9],[84,9],[77,9],[67,9],[55,9],[41,9],[25,9],[0,9]]
  const plate=new T.LatheGeometry(rows.map(q=>new T.Vector2(...q)),96)
  const {position:p,uv}=plate.attributes
  for(let i=0;i<p.count;i++){
    const r=hypot(p.getX(i),p.getZ(i))
    const t=uv.getX(i)*2*PI
    if(r>118)p.setY(i,p.getY(i)+.42*sin(16*t)*(r-118)/22)
    uv.setXY(i,uv.getX(i)+2,(i%rows.length>=9?1:-1)*r)
  }
  a.put(plate,0,0,0,1,1,1,0xfff2da,51)
  const plateFrame=a.base
  const bead=new T.SphereGeometry(1,7,5)
  const icing=0xfff6e6
  function dot(x,y,r=2.2){
    a.put(bead,x,9.36,-y,r,r*.83,r,icing,56)
  }
  function pipe(path,r=1.32,closed=false,steps=path.length*2){
    const curve=new T.CatmullRomCurve3(path.map(([x,y])=>new T.Vector3(x,9.22+.14*sin(x*.49+y),-y)),closed)
    const line=new T.TubeGeometry(curve,steps,r,6,closed)
    a.put(line,0,0,0,1,1,1,icing,56)
    if(!closed && steps>5){dot(...path[0],r);dot(...path.at(-1),r)}
  }
  function wave(x,y,length,angle,n){
    pipe(Array.from({length:n+1},(_,j)=>{
      const s=j*length/n,t=1.46*sin(j*PI*.5)
      return [x+s*cos(angle)-t*sin(angle),y+s*sin(angle)+t*cos(angle)]
    }),1.42)
  }
  batch.cookieEnds=[]
  for(const [i,[id,x,z,angle,h,size,pitch=0]] of layout.entries()){
    batch.cookieEnds.push(a.i.length)
    a.base=plateFrame.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x,h,z))
      .multiply(new T.Matrix4().makeRotationX(pitch)).scale(new T.Vector3(size,1,size))
    const g=shapes[id],q=g.attributes.position
    a.put(g,0,0,0,1,1,1,[0xb96428,0xc47734,0xb96629,0xbe6d30][id],54,null,(_,n,j)=>{
      const edge=.53+.47*T.MathUtils.smoothstep(q.getY(j),4,8.8)
      return edge
    })
    if(i<6){
      if(i===0||id===2||id===1)pipe(cutters[id].map(([a,b])=>[a*.8,b*.8]),1.14,true,cutters[id].length)
      else if(id===0)wave(-25,-33,16,.45,11)
    }else if(id===0){
      dot(-6,42,2.4);dot(6,42,2.4)
      pipe([[-7,35],[-4,32],[0,31],[4,32],[7,35]],1.42,false,12)
      for(const y of [14,4,-6])dot(0,y,3.3)
      for(const s of [-1,1]){
        wave(29*s,4,14,PI/2,10)
        wave(20*s-9,-31-4*s,19,.49*s,12)
      }
    }else if(id===1){
      for(const [w,y] of [[10,23],[17,3],[25,-18]])wave(-w,y,w*2,0,Math.round(w*.8))
      for(const [u,v] of [[0,33],[-7,14],[6,12],[-12,-6],[0,-10],[14,-6]])dot(u,v)
    }else if(id===2){
      for(let k=0;k<6;k++){
        const t=k*PI/3
        pipe([[0,0],radial(36,t)],1.27,false,4)
        for(const s of [-1,1]){
          pipe([radial(22,t),radial(30,t+s*.225)],1.05,false,3)
          pipe([radial(12,t),radial(18,t+s*.32)],1.09,false,3)
          dot(...radial(20,t+s*.51),2.05)
        }
        dot(...radial(35,t),1.9)
      }
      dot(0,0,4)
    }else pipe(heart.map(([x,y])=>[x*.79,y*.79]),1.55,true,60)
  }
}
