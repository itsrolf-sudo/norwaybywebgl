import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {cabinFrame} from './geo.js'
import {U} from './main.js'

// Millimetres above the reading table. Single indexed draw, no animation.
export function riskrem(){
  const parts=[], {sin,cos,PI}=Math
  function piece(g,id){
    g.setAttribute('kind',new T.BufferAttribute(new Float32Array(g.attributes.position.count).fill(id),1))
    parts.push(g)
  }
  function revolve(rows,n,id,warp){
    const g=new T.LatheGeometry(rows.map(([r,y])=>new T.Vector2(r,y)),n)
    const {position:p,uv}=g.attributes
    for(let i=0;i<p.count;i++){
      const j=i%rows.length, t=uv.getX(i)*2*PI
      warp(p,i,t,j,uv)
    }
    g.computeVertexNormals()
    const normals=g.attributes.normal
    for(let i=0;i<rows.length;i++){
      const k=i+n*rows.length
      const v=new T.Vector3().fromBufferAttribute(normals,i).add(new T.Vector3().fromBufferAttribute(normals,k)).normalize()
      normals.setXYZ(i,v.x,v.y,v.z);normals.setXYZ(k,v.x,v.y,v.z)
    }
    piece(g,id)
  }
  revolve([[0,4],[38,4],[39,0],[44,0],[46,4],[58,7],[65,13],[72,26],[80,31],[91,34],[93,36],[93,37],[92,38],[90,38],[80,35],[72,31],[68,26],[62,15],[54,10],[0,10]],96,0,(p,i,t,j,uv)=>{
    const d=Math.max(0,(Math.hypot(p.getX(i),p.getZ(i))-68)/25)*cos(16*t)
    p.setXYZ(i,p.getX(i)+1.2*d*sin(t),p.getY(i)+.84*d,p.getZ(i)+1.2*d*cos(t))
    uv.setXY(i,t*4/PI,[0,0,0,0,0,0,0,0,0,0,0,0,11,27,108,184,191,191,191,191][j])
  })
  piece(new T.CylinderGeometry(63,58,5,64).translate(0,13,0),2)
  const rows=[]
  for(let j=0;j<=23;j++){
    const a=j*PI/46
    rows.push([59*cos(a),14+42*sin(a)])
  }
  revolve(rows,64,1,(p,i,t,j)=>{
    const x=p.getX(i),z=p.getZ(i),y=p.getY(i)
    const f=2.25*sin(.27*x+.13*z)*cos(.32*z)+1.55*cos(.53*x-.23*z)*sin(.42*z)+2.3*sin(.12*x)*sin(.16*z)
    p.setXYZ(i,x*(1+f/64),y+f,z*(1+f/64))
  })
  // A few intact berries and broken segments sunk into the glaze.
  for(const [x,z,r] of [[-8,-9,9],[12,7,7],[-15,18,8],[19,-13,6],[-31,25,6],[1,-22,5],[29,12,4]]){
    const y=13+42*Math.sqrt(1-(x*x+z*z)/3481)
    const g=new T.SphereGeometry(r,16,12),p=g.attributes.position
    for(let i=0;i<p.count;i++){
      const a=g.attributes.uv.getX(i)*2*PI,b=g.attributes.uv.getY(i)*PI
      const f=1+.085*cos(a*8+b*3)*sin(b)*cos(b*6)
      p.setXYZ(i,x+p.getX(i)*f,y+p.getY(i)*f*.86,z+p.getZ(i)*f)
    }
    g.computeVertexNormals()
    piece(g,3)
  }
  const mat=new T.ShaderMaterial({
    uniforms:{emptyBowl:{value:0},atlas:U.riskremMap,solar:U.solar,skyRatio:U.skyRatio,sunTint:U.sunTint},
    vertexShader:`
      attribute float kind;
      varying float m;
      varying vec3 P,N,V,S;
      varying vec2 st;
      uniform vec3 solar;
      void main(){
        m=kind;P=position;N=normal;st=uv;
        vec4 w=modelMatrix*vec4(position,1.);
        V=(cameraPosition-w.xyz)*mat3(modelMatrix);
        S=normalize(solar*mat3(modelMatrix));
        gl_Position=projectionMatrix*viewMatrix*w;
      }`,
    fragmentShader:`
      uniform float emptyBowl;uniform sampler2D atlas;uniform vec3 skyRatio,sunTint;
      varying float m;
      varying vec3 P,N,V,S;
      varying vec2 st;
      void main(){
        vec3 n=normalize(N),v=normalize(V),base=vec3(.97,.911,.836);
        float gloss=.28,ao=1.;
        if(m<.5){
          if(st.y>1.)base=pow(texture2D(atlas,vec2(fract(st.x),(768.+st.y)/960.)).rgb,vec3(2.2));
          ao=mix(.29+.71*smoothstep(1.,34.,P.y),.92,emptyBowl*step(10.,P.y));
        }else{
          vec4 food=texture2D(atlas,(P.xz*(6.16-.035*(P.y-14.))+384.)/vec2(768.,960.));
          float syrup=m<1.5?smoothstep(.09,.96,food.b):1.;
          vec2 bump=(food.rg-.5)*(m<1.5?2.5:.48);
          n=normalize(n+vec3(bump.x,0.,bump.y));
          base=mix(vec3(1.,.914,.72),vec3(.38,.002,.012),syrup)*(.16+1.16*food.a);
          if(m>2.5)base*=.72+.26*cos(st.y*37.)*sin(st.x*50.+st.y*9.);
          gloss=mix(.12,.63,syrup);
          ao=.56+.44*smoothstep(13.,41.,P.y);
        }
        vec3 h=reflect(-v,n);
        vec3 lamp=normalize(vec3(.05,1.,.055)),candle=normalize(vec3(-.168,.10,-.184));
        vec3 light=vec3(.18,.18,.215)+vec3(.56,.36,.21)*max(0.,dot(n,lamp))+
          skyRatio*vec3(.26,.31,.37)*max(0.,-n.z)+sunTint*vec3(.21,.285,.364)*max(0.,dot(n,S))+
          vec3(.21,.084,.027)*max(0.,dot(n,candle));
        float window=smoothstep(.74,.98,-h.z)*smoothstep(-.25,.12,h.y);
        vec3 highlight=skyRatio*vec3(.78,.87,1.)*window+vec3(1.,.68,.4)*(pow(max(0.,dot(h,lamp)),76.)+pow(max(0.,dot(h,candle)),125.));
        gl_FragColor=vec4(ao*(base*light+gloss*highlight),1.);
      }`
  })
  const bowl=new T.Mesh(mergeGeometries(parts),mat)
  bowl.userData.pieces=[parts[0].index.count]
  bowl.applyMatrix4(cabinFrame.clone().multiply(new T.Matrix4().makeTranslation(1.097,.502,-14.922)))
  bowl.scale.setScalar(.001)
  return bowl
}
