import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {cabinFrame} from './geo.js'
import {U} from './main.js'

// One static batch per hinge space. Coordinates in mm from the fridge centre.
// Atlas rectangles are measured in half-resolution reference pixels.
export function stockFridge(parent,right){
  const material=new T.ShaderMaterial({
    uniforms:{labels:U.stock,grain:U.schist,rooms:U.roomLights,hearth:U.fire2,clock:U.tm},
    vertexShader:`
    attribute vec4 finish;
    varying vec4 tint;
    varying vec3 N,V,P;
    varying vec2 st;
    void main(){
      vec4 w=modelMatrix*vec4(position,1.);
      P=position; N=normalize(mat3(modelMatrix)*normal);
      V=cameraPosition-w.xyz; st=uv; tint=finish;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader:`
    uniform sampler2D labels,grain;
    uniform vec2 rooms;
    uniform float hearth,clock;
    varying vec4 tint;
    varying vec3 N,V,P;
    varying vec2 st;
    void main(){
      vec3 g=texture2D(grain,(P.xy+.6*P.z)*5.).rgb;
      float r=clamp(tint.w+.21*(g.b-.5),.08,.98);
      vec3 n=normalize(N+vec3(g.rg-.5,0.)*(.035+.15*r));
      vec3 v=normalize(V), R=reflect(-v,n);
      vec3 albedo=tint.rgb;
      if(st.x>0.)albedo*=pow(texture2D(labels,st).rgb,vec3(2.2));
      vec3 L=normalize(vec3(-.32,.82,.48));
      float led=max(dot(n,L),0.);
      float strip=pow(max(dot(R,L),0.),mix(120.,8.,r));
      float edge=pow(1.-max(0.,dot(n,v)),4.);
      float vertical=pow(max(0.,1.-abs(abs(R.x)-.82)),36.);
      // Ceiling panel centred at (0,2.008,-.48), plus cool reflected light.
      vec3 panel=vec3(0.,2.008,-.48)-P;
      float ceiling=max(0.,dot(normalize(panel),normalize(cross(dFdx(P),dFdy(P)))));
      vec3 light=vec3(.64,.69,.76)+vec3(.48,.52,.54)*led+vec3(.26,.29,.32)*ceiling;

      // The refrigerator LED stays on when the room lights are off.
      float bounce=.79*rooms.y+.21*rooms.x;
      float flame=hearth*(1.+.084*sin(clock*11.)+.049*sin(clock*23.4));
      light*=.72+.28*bounce;
      light+=vec3(1.,.42,.13)*.072*flame*max(0.,dot(n,vec3(.47,-.1,.87)));
      vec3 color=albedo*light*(.94+.12*g.b)+vec3(.84,.93,1.)*(1.-r)*(.36*strip+(.07+.065*bounce)*vertical+.145*edge);
      // Project compact contact shadows only on rack floors.
      if(st.x < -1.5){
        float dx=abs(P.x-.221);
        float space=P.y>1.6?abs(dx-.097*step(.049,dx)):abs(dx-.062);
        vec2 q=vec2(space,P.z+.137);
        if(P.y<1.15) q=max(abs(vec2(P.y<.9?dx:space,q.y))-vec2(P.y<.9?.102:.032,.032),0.);
        float radius=P.y<1.15?.012:(P.y>1.6?.036:.05);
        color*=.32+.68*smoothstep(radius-.008,radius+.019,length(q));
      }
      gl_FragColor=vec4(color,1.);
    }`
  })
  let pieces=[],door=false
  function add(g,color,r,paint){
    const p=g.attributes.position, uv=g.attributes.uv, c=new T.Color(color),f=[]
    for(let i=0;i<p.count;i++){
      let shade=1
      if(paint){
        const [u,v,ao]=paint(p.getX(i),p.getY(i),p.getZ(i),i)
        if(door)uv.setXY(i,(1010-v)/970,(280+u)/580)
        else uv.setXY(i,u/970,v/580)
        shade=ao
      }else uv.setXY(i,color===0xc4ccd1 && g.attributes.normal.getY(i)>.9 ? -2 : -1,0)
      f.push(c.r*shade,c.g*shade,c.b*shade,r)
    }
    g.setAttribute('finish',new T.Float32BufferAttribute(f,4))
    pieces.push(g.index?g.toNonIndexed():g)
  }
  function batch(name){
    const g=mergeGeometries(pieces)
    pieces=[]
    g.scale(.001,.001,.001)
    const mesh=new T.Mesh(g,material)
    mesh.userData.liveShadow=true
    mesh.name=name
    mesh.applyMatrix4(cabinFrame.clone().multiply(new T.Matrix4().makeTranslation(-4.245,0,-9.075)))
    if(door)right.add(mesh)
    else parent.add(mesh)
    return mesh
  }
  const white=0xffffff
  function box(x,y,z,w,h,d,c,r=.36,b=2){
    add(new RoundedBoxGeometry(w,h,d,1,b).translate(x,y,z),c,r)
  }
  function cap(x,y,z,r,h,c,rough=.32){
    add(new T.CylinderGeometry(r,r,h,r<2?5:32).translate(x,y+h/2,z),c,rough)
  }
  // Superellipse sections range from circular jars to folded paperboard.
  // Section tuples hold height fraction, width fraction, source scanline and optional depth.
  function pack(x,y,z,w,h,d,left,right,rows,exponent=1,rough=.31){
    const points=[],indices=[],coords=[],n=32,sign=door?-1:1
    const curve=a=>Math.sign(a)*Math.pow(Math.abs(a),exponent)
    rows.forEach(([t,s,line,depth=s],j)=>{
      for(let i=0;i<n;i++){
        const a=i*2*Math.PI/n,u=curve(Math.sin(a)),v=curve(Math.cos(a))
        points.push(x+sign*w*.5*s*u,y+h*t,z+sign*d*.5*depth*v)
        // Keep a narrow bleed around the printed face, avoiding background pixels.
        const k=v < -.01 ? .965 : u
        coords.push([(left+right)/2+(right-left)*.5*s*k,line,
          (.62+.38*Math.min(1,t*7))*(.82+.18*v)])
        const b=j*n+i,l=j*n+(i+1)%n
        if(j)indices.push(b-n,l-n,b,b,l-n,l)
      }
    })
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(points,3))
    g.setAttribute('uv',new T.BufferAttribute(new Float32Array(coords.length*2),2))
    g.setIndex(indices);g.computeVertexNormals()
    add(g,white,rough,(_,__,___,i)=>coords[i])
  }
  function wrap(x,y,z,w,h,d,l,t,r,b,rough=.35,taper=1){
    const rows=[[0,.01,b],[0,.92*taper,b],[.04,taper,b-2],[.14,taper,b-(b-t)*.14],
      [.94,1,t+3],[1,.94,t],[1,.01,t]]
    pack(x,y,z,w,h,d,l,r,rows,.14,rough)
  }
  function tub(x,y,z,w,h,d,l,t,r,b,lid,e=1){
    pack(x,y,z,w,h,d,l,r,[[0,.01,b],[0,.77,b],[.04,.82,b-2],[.16,.84,b-(b-t)*.16],
      [.96,.97,t],[1,.96,t],[1,.01,t]],e)
    if(e===1)cap(x,y+h-1,z,w*.5,7,lid)
    else box(x,y+h+2,z,w+2,7,d+3,lid,.27,3)
  }
  function jar(x,y,z,w,h,l,t,r,b,c){
    pack(x,y,z,w,h,w,l,r,[[0,.01,b],[0,.83,b],[.04,.96,b-4],[.14,1,b-(b-t)*.14],
      [.8,1,t+14],[.87,.95,t+6],[.91,.8,t+2],[.96,.81,t],[.96,.01,t]],1,.13)
    cap(x,y+h*.92,z,w*.426,h*.09,c,.19)
    cap(x,y+h*1.006,z,w*.418,1.3,c,.28)
    cap(x,y+h*.925,z,w*.438,2,c,.15)
  }
  // Top shelf, back row set deeper than the two shallow spreads.
  tub(-319,1790,-318,126,88,126,43,210,183,324,0x123879)
  tub(-319,1885,-318,118,91,118,52,83,181,186,0x1779bd)
  jar(-204,1790,-310,91,141,201,177,303,323,0xc31220)
  jar(-112,1790,-310,86,129,318,197,411,323,0x181519)
  wrap(4,1790,-310,137,98,86,429,213,579,321,.22)
  // Keep the illustrated halves above the shorter tubs without elongating the logos.
  pack(145,1790,-401,139,194,82,562,721,[[0,.01,124],[0,.93,124],[.04,1,124],[.51,1,124],[.52,1,226],[.96,1,123],[1,.93,120],[1,.01,120]],.14,.32)
  pack(290,1790,-401,134,194,82,735,862,[[0,.01,123],[0,.7,123],[.04,.78,123],[.51,.84,123],[.52,.84,225],[.96,1,122],[1,.94,119],[1,.01,119]],.18,.29)
  // Oval Prim tub with its printed face toward the aisle.
  pack(145,1790,-301,129,80,95,592,733,[[0,.02,323],[0,.8,323],[.12,.96,313],[.5,1,279],[.88,.96,245],[1,.8,237],[1,.01,237]],.32)
  box(145,1871,-301,124,5,95,0xc51417,.25)
  tub(290,1790,-300,146,77,93,738,248,904,323,0xfff6d9,.23)
  const shelf=batch('Top shelf')
  door=true
  // Rails stop short of the door gasket and the shelf front at z=-203.
  for(const y of [812,1042,1410,1690]){
    box(221,y-6,-139,330,12,114,0xc4ccd1,.22,4)
    for(const x of [60,382])box(x,y+30,-139,8,72,114,0xa8b4bf)
    for(const h of [3,54])box(221,y+h,-195,323,5,4,0xb3c2cd,.16)
  }
  const z=-137
  function squeeze(x,w,h,l,r,top,bottom,c){
    pack(x,1690,z,w,h,w,l,r,[[0,.02,bottom],[0,.79,bottom],[.04,.88,bottom-3],
      [.17,.9,bottom-(bottom-top)*.17],[.88,.96,top+16],[.95,1,top+7],[1,.68,top],[1,.01,top]])
    cap(x,1690+h,z,w*.36,21,c)
    cap(x,1711+h,z,10,19,c)
    cap(x,1729+h,z,9,3,c)
    for(let j=0;j<28;j++){
      const a=j*Math.PI/14
      cap(x+w*.36*Math.sin(a),1693+h,z+w*.36*Math.cos(a),.8,16,c)
    }
  }
  squeeze(319,91,201,80,150,102,259,0xb41310)
  squeeze(223,86,176,155,215,124,259,0xb41310)
  pack(126,1723,z,94,199,67,215,285,[[0,.58,234],[.13,.6,213],[.52,.76,151],[.92,.99,81,.21],[1,1,71,.04]],.56)
  cap(126,1690,z,23,34,0xbe1417)
  box(126,1922,z,94,6,4,0xfffcf5)
  jar(286,1410,z,100,202,87,324,173,458,0xb69945)
  jar(154,1410,z,99,185,189,342,274,458,0x204f1f)
  for(const [x,l,r,c] of [[281,93,171,0xc51412],[161,193,269,0x1d72a7]]){
    pack(x,1042,z,88,290,88,l,r,[[0,.01,765],[0,.96,765],[.012,1,763],[.14,1,734],
      [.84,1,555],[.85,1,553],[.96,.99,520,.07],[1,.99,506,.06]],.055,.47)
    box(x,1327,z,88,10,6,0xf8f6ef)
    const lid=new T.CylinderGeometry(17,18,13,32).rotateX(-.9).translate(x,1304,z-31)
    add(lid,0xfcfbf5,.31)
    box(x,1290,z+44,85,3,1,c)
    for(let j=0;j<28;j++){
      const t=j*Math.PI/14
      const ridge=new T.CylinderGeometry(.73,.73,11,4).translate(17.5*Math.cos(t),0,17.5*Math.sin(t))
      add(ridge.rotateX(-.9).translate(x,1304,z-31),0xeeeae5,.42)
    }
  }
  wrap(221,812,z,236,73,96,93,934,268,989,.29)
  for(let j=0;j<6;j++)box(121+j*40,899,z,36,28,87,0xbfa887,.92,10)
  wrap(221,910,z,254,77,98,88,844,276,913,.86,.96)
  box(221,914,z,260,5,101,0xc6b49a,.87)
  const rack=batch('Door groceries')
  return visible=>{shelf.visible=rack.visible=visible}
}
