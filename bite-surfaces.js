import * as T from 'three'
import {common} from './shaders.js'
import {U} from './main.js'

function interior(food,code){
  if(food==='marzipan pig')return code===53?1:code===55?6:code===56?5:0
  if(food==='brunost toast')return code===110?3:2
  if(food==='pepperkake')return code===56?5:4
  if(food==='riskrem')return code===1?7:6
  return 8
}


// Each entry contains only seams, interpolation weights and delta-coded
// indices. The skin, normals and texture data come from the original mesh.
const recipes=new Map()
export function installBites(bytes){
  const words=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)
  for(let i=0;i<words.length;){
    const key=words[i++],length=words[i++] + 65536*words[i++]
    recipes.set(key,words.subarray(i,i+length))
    i+=length
  }
}
export function prepareBites(g,food,key){
  const data=recipes.get(key)
  const p=g.attributes.position,n=p.count
  if(!data || data[0]!==n)throw Error('Stale bite recipe '+key)
  const kind=new Uint8Array(n),s=g.attributes.surface
  for(let i=0;i<n;i++){
    const code=s?.isFloat16BufferAttribute?T.DataUtils.fromHalfFloat(s.array[i*4+3]):s?s.getW(i):g.attributes.kind.getX(i)
    kind[i]=interior(food,code)
  }
  g.setAttribute('crumbKind',new T.BufferAttribute(kind,1))
  const count=g.index.count
  if(data[1]){
    const indices=new Uint16Array(count+data[1])
    indices.set(g.index.array)
    indices.set(data.subarray(2,2+data[1]),count)
    g.setIndex(new T.BufferAttribute(indices,1))
    g.addGroup(count,data[1],1)
  }
  if(data[1])g.setAttribute('biteGradient',new T.BufferAttribute(new Int8Array(n*3),3,true))
  g.addGroup(0,count,0)
  return {data,cursor:2+data[1]}
}
export function cutBite(source,cuts){
  const {data}=cuts
  let at=cuts.cursor
  const n=data[0],extra=data[at++],skin=data[at++]+65536*data[at++],cap=data[at++]
  const bits=new Uint16Array(2),float=new Float32Array(bits.buffer)
  const indices=new Uint16Array(skin+cap)
  const g=new T.BufferGeometry()
  for(const [name,attr] of Object.entries(source.attributes)){
    const k=attr.itemSize,arr=new attr.array.constructor((n+extra)*k)
    arr.set(attr.array)
    let offset=n*k
    for(let i=at;i<at+extra*4;i+=4){
      const a=data[i]*k,b=data[i+1]*k
      bits[0]=data[i+2];bits[1]=data[i+3]
      const f=float[0]
      for(let j=0;j<k;j++){
        const x=arr[a+j],y=arr[b+j]
        if(x===y)arr[offset++]=x
        else if(attr.isFloat16BufferAttribute)arr[offset++]=T.DataUtils.toHalfFloat(
          T.MathUtils.lerp(T.DataUtils.fromHalfFloat(x),T.DataUtils.fromHalfFloat(y),f))
        else arr[offset++]=x+(y-x)*f
      }
    }
    const out=new T.BufferAttribute(arr,k,attr.normalized)
    if(attr.isFloat16BufferAttribute)out.isFloat16BufferAttribute=true
    g.setAttribute(name,out)
  }
  // Smooth the long cap triangles with the tooth profile gradient.
  // Preserve the original normals at the skin and on repaired end faces.
  const gradient=new Int8Array(3*(n+extra)),positions=g.attributes.position
  const size=source.boundingBox.getSize(new T.Vector3())
  const center=source.boundingBox.getCenter(new T.Vector3())
  const normal=new T.Vector3()
  for(let i=n;i<n+extra;i++){
    const x=(positions.getX(i)-center.x)/size.x,y=(positions.getY(i)-center.y)/size.y
    const ridge=Math.sin(39*x+1.2*y)
    normal.set((-.544*Math.sin(6.4*x)-.624*ridge)/size.x,
      (.076-.0192*ridge)/size.y,1/size.z).normalize().multiplyScalar(127).toArray(gradient,i*3)
  }
  g.setAttribute('biteGradient',new T.BufferAttribute(gradient,3,true))
  at+=extra*4
  let last=0
  const box=g.boundingBox=new T.Box3(),p=g.attributes.position,v=new T.Vector3()
  for(let j=0;j<indices.length;j++){
    last=indices[j]=(last+data[at++])&65535
    box.expandByPoint(v.fromBufferAttribute(p,last))
  }
  cuts.cursor=at
  g.setIndex(new T.BufferAttribute(indices,1))
  g.addGroup(0,skin,0)
  if(cap)g.addGroup(skin,cap,1)
  return g
}
let cutMaterial
export function crumbMaterial(){
  return cutMaterial??=new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:U,
    vertexShader:`
      attribute float crumbKind;
      attribute vec3 biteGradient;
      varying float foodKind;
      varying vec3 w,grainPosition,cutNormal;
      void main(){
        foodKind=crumbKind;
        cutNormal=mat3(modelMatrix)*biteGradient/max(length(modelMatrix[0].xyz),.00001);
        w=(modelMatrix*vec4(position,1.)).xyz;
        grainPosition=position*length(modelMatrix[0].xyz);
        gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
      }`,
    fragmentShader:common+`
      uniform sampler2D powder;
      varying vec3 w,grainPosition,cutNormal;
      varying float foodKind;
      void main(){
        vec3 v=normalize(eye-w);
        vec3 n=normalize(cross(dFdx(w),dFdy(w)));
        n=normalize(n+3.*(dot(cutNormal,v)<0.?-cutNormal:cutNormal));
        vec2 uv=grainPosition.xy+grainPosition.z*vec2(.57,.29);
        vec3 grit=texture(powder,uv*7.8).rgb;
        float pore=texture(powder,uv*2.2).b;
        int m=int(foodKind+.5);
        vec3 base=vec3(.93,.653,.346);
        float relief=.14,gloss=.027;
        if(m==1){base=vec3(.096,.025,.012);gloss=.124;relief=.09;}
        if(m==2){base=vec3(.69,.414,.204);relief=.42;}
        if(m==3){base=vec3(.69,.299,.094);gloss=.082;relief=.05;}
        if(m==4){base=vec3(.493,.185,.049);relief=.29;}
        if(m==5)base=vec3(.98,.9,.76);
        if(m==6){base=vec3(.39,.009,.014);gloss=.15;}
        if(m==7){base=vec3(.98,.86,.68);gloss=.064;relief=.26;}
        if(m==8)base=vec3(.51,.234,.113);
        base*=1.+relief*(grit.b-.57-1.3*smoothstep(.64,.88,pore));
        n=normalize(n+relief*(grit-.5));
        vec2 p=mat2(.924909,-.380188,.380188,.924909)*(w.xz-vec2(6.32,-19.6));
        float power=p.y< -10.?1.:mix(roomLights.y,roomLights.x,smoothstep(-6.,-3.,p.x));
        vec3 fill=cold*.72+vec3(.051,.036,.029)+power*vec3(.49,.33,.21)*(.66+.34*n.y);
        vec3 key=sunTint*surfaceShadow(w,n)*(.2+.8*sunlit(w));
        vec3 r=reflect(-v,n);
        vec3 spec=skyRatio*textureLod(envMapLocal,r,3.).rgb+key*pow(sat(dot(r,solar)),39.);
        gl_FragColor=vec4(base*(fill+key*2.6*sat(dot(n,solar)))+spec*gloss,1.);
      }`
  })
}
