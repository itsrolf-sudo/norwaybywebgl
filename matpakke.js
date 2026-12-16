import * as T from 'three'

// Profiles are in millimetres, relative to the top of the loft table.
// All parts join the cabin batch and its offline lighting pass.
export function matpakke(a, x, y, z) {
  const saved = a.base, shift = a.uvShift
  a.base = saved.clone().multiply(new T.Matrix4().makeRotationY(Math.PI+.34)
    .setPosition(x,y,z)).scale(new T.Vector3(.001,.001,.001))
  a.uvShift = 0
  let seed = 391
  const rand = () => (seed = (Math.imul(1664525,seed)+1013904223)>>>0)/4294967296
  const {sin,cos,PI,pow,abs}=Math
  const glaze=107, crust=108, crumb=109, cheese=110, grain=111
  const profile=[[0,2],[65,2],[68,1.8],[69,0],[73,0],[75,2],[90,3],[108,5],
    [119,8],[126,14],[130,21],[130,23],[129,24.4],[127,24.6],[125,23],
    [121,17],[116,13],[108,10.5],[96,9.2],[84,9],[70,9],[48,9],[0,9]]
  const plate=new T.LatheGeometry(profile.map(([u,h])=>new T.Vector2(u,h)),64)
  const pos=plate.attributes.position
  for(let i=0;i<pos.count;i++){
    const q=Math.atan2(pos.getX(i),pos.getZ(i))
    if(pos.getY(i)>12)pos.setY(i,pos.getY(i)+.31*sin(5*q)+.21*cos(9*q))
  }
  a.put(plate,0,0,0,1,1,1,0xf6ebd9,glaze)

  a.sandwichEnd=a.i.length
  function mesh(vertices,indices,color,material) {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    const uv=[]
    for(let i=0;i<vertices.length;i+=3)uv.push(vertices[i]*.01,1-(vertices[i+2]+vertices[i+1])*.01)
    g.setAttribute("uv",new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    g.computeVertexNormals()
    a.put(g,0,0,0,1,1,1,color,material)
  }
  const signed = t=>Math.sign(t)*pow(abs(t),.75)
  function edge(t) {
    const w=1+.018*sin(13*t)+.026*cos(7*t)+.011*sin(23*t)
    return [94*signed(cos(t))*w,55*signed(sin(t))*w*(1+.052*sin(4*t))]
  }
  // Round the crust over into the exposed cut face.
  const count=64
  function rings(rows,color,material){
    const v=[], idx=[]
    rows.forEach(([r,h],j)=>{
      for(let i=0;i<count;i++){
        const t=2*PI*i/count, [u,w]=edge(t)
        v.push(u*r,h+(h>10 ? (.33*sin(17*t)+.39*cos(9*t))*r : 0),w*r)
        const k=j*count+i, l=j*count+(i+1)%count
        if(j)idx.push(k-count,k,l,l,l-count,k-count)
      }
    })
    mesh(v,idx,color,material)
  }
  rings([[.001,9],[.91,9],[.98,10],[1,14],[1,25],[.985,27],[.94,28]],0x86431b,crust)
  rings([[.94,28],[.83,28.1],[.65,28],[.48,28],[.001,28]],0xd3a774,crumb)
  // Rolled oats embedded in the outer crust, aligned to the local tangent.
  for(let i=0;i<65;i++){
    const t=(i+rand())*2*PI/65, [u,w]=edge(t), [u1,w1]=edge(t+.016)
    const rot=new T.Quaternion().setFromEuler(new T.Euler(0,-Math.atan2(w1-w,u1-u),rand()*2-1,'YXZ'))
    a.ball(u*.995,13+rand()*11,w*.995,2+rand()*2,1+rand(),1.1,i%4?0xe6b876:0x744022,grain,rot,6)
  }
  // Sweep both sides and the thin cut edges of each shaving along a
  // curved cross section. The centre slice doubles back over itself.
  function slice(points,depth,offset,skew,color){
    const curve=new T.CatmullRomCurve3(points.map(([u,h])=>new T.Vector3(u,h,0)))
    const v=[],idx=[],n=Math.ceil(points.length*2.5),m=8,row=m+1,layer=(n+1)*row
    for(let side=0;side<2;side++)for(let i=0;i<=n;i++){
      const t=i/n,p=curve.getPoint(t),d=curve.getTangent(t)
      for(let j=0;j<=m;j++){
        const f=2*j/m-1, q=f*depth, thick=(side?-.67:.67)
        const curl=pow(abs(f),5)*(1.25+sin(t*7+offset))
        v.push(p.x+skew*q-thick*d.y+.52*sin(3*f+t*6),
          p.y+thick*d.x+curl+.43*sin(f*4+t*5),
          q+offset+1.3*cos(t*8+offset)+.6*sin(t*17))
        const k=v.length/3-1
        if(i&&j){
          const quad=[k-row-1,k-row,k,k,k-1,k-row-1]
          idx.push(...(side?quad.reverse():quad))
        }
        if(side){
          const connect=(a,b)=>idx.push(b,a,a-layer,a-layer,b-layer,b)
          if(i&&j===0)connect(k-row,k)
          if(i&&j===m)connect(k,k-row)
          if(j&&i===0)connect(k,k-1)
          if(j&&i===n)connect(k-1,k)
        }
      }
    }
    mesh(v,idx,color,cheese)
  }
  slice([[-78,30],[-65,29.1],[-47,30.8],[-30,29.1],[-12,29.2]],35,-5,.13,0xc47b37)
  slice([[1,29.1],[21,29.3],[32,32],[50,43],[62,41.3],[79,30.6]],36,-3,-.12,0xd48a40)
  slice([[-41,32.6],[-22,32.1],[4,32],[16,34],[20,40],[18,47],[10,51],[-2,49],[-28,38],[-64,33.4]],41,7,-.04,0xdb8b42)
  for(let i=0;i<19;i++){
    const t=rand()*2*PI,r=93+rand()*13,h=.45+rand()*1.25
    if(abs(sin(t))<.41) continue
    a.ball(r*cos(t),9+.086*Math.max(0,r-96)+h*.68,r*sin(t),h*1.28,h,h*.87,
      i%3?0xb67235:0xe1ab60,crust,[.31,t,.2],5)
  }
  a.base=saved
  a.uvShift=shift
}
