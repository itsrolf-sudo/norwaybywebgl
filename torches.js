import * as T from 'three'
import {Batch,world,local,obstacle,wood,metal,snow,surface} from './geo.js'
import {near,V,mat,add} from './main.js'
import {common} from './shaders.js'

const {sin,cos,PI}=Math
// All dimensions relative to the undisturbed snow, including the buried foot.
function timber(){
  const b=new Batch()
  b.uvShift=0
  b.cyl(0,.56,0,.043,1.46,0x925433,wood,null,.034,11)
  b.cyl(0,1.39,0,.033,.25,0x32180e,wood,null,.063)
  for(let i=0;i<9;i++){
    const a=i*2*PI/9
    b.uvShift=i*.173
    b.rod(V(.032*sin(a),1.255,.032*cos(a)),V(.092*sin(a),1.608+.024*cos(i*7.2),.092*cos(a)),
      .012,[0xb06739,0x98512c,0xbf814c][i%3],wood,.025,6)
    for(const [y,r] of [[1.333,.063],[1.551,.107]])
      b.ball(r*sin(a),y,r*cos(a),.005,.005,.005,0x806451,metal,null,5)
  }
  for(const [y,r,h] of [[1.24,.043,.022],[1.333,.063,.027],[1.551,.106,.022]]){
    b.cyl(0,y,0,r,h,0x352c28,metal,null,r+.003,28)
    for(const dy of [-1,1])b.cyl(0,y+dy*h*.46,0,r+.002+dy*.0015,.003,0x645046,metal,null,r+.003+dy*.0015,28)
  }
  // A continuous drift with a compressed socket and a buried feather edge.
  const drift=new T.BufferGeometry(),positions=[],indices=[],steps=36
  const rings=[[.036,.031,.45],[.046,.047,.62],[.056,.062,.85],
    [.077,.068,.98],[.109,.056,1],[.151,.033,1],[.192,.014,1],
    [.227,.005,1],[.256,-.008,1],[.28,-.045,1]]
  for(const [j,[radius,height]] of rings.entries()){
    for(let i=0;i<steps;i++){
      const angle=i*2*PI/steps
      const ripple=sin(3*angle+.3)+.53*cos(7*angle)+.24*sin(13*angle+j*.43)
      const r=radius+Math.max(0,radius-.048)*(.082*ripple+.112*cos(angle))
      const lift=(.012*cos(angle+.6)+.006*ripple)*sin(PI*j/(rings.length-1))
      positions.push(r*sin(angle),height+lift,r*cos(angle))
      if(j){
        const k=j*steps+i,next=j*steps+(i+1)%steps
        indices.push(k-steps,k,next,next,next-steps,k-steps)
      }
    }
  }
  drift.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  drift.setIndex(indices)
  drift.computeVertexNormals()
  b.put(drift,0,0,0,1,1,1,0xe6edff,snow,null,(_,n,i)=>rings[Math.floor(i/steps)][2])
  return b.geo()
}

// One camera-facing batch for layered flame, optically thin smoke and sparks.
function plume(){
  const g=new T.BufferGeometry(), vertices=[],indices=[]
  for(let i=0;i<14;i++){
    for(const [x,y] of [[-1,0],[1,0],[1,1],[-1,1]])vertices.push(x,y,i)
    const k=i*4
    indices.push(k,k+1,k+2,k,k+2,k+3)
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  g.boundingSphere=new T.Sphere(V(0,2.22,0),1.16)
  return g
}
const vertex=`
uniform float tm;
varying vec4 q;
varying float phase;
void main(){
  vec3 base=instanceMatrix[3].xyz;
  phase=base.x*1.94;
  float t=tm+phase, k=position.z;
  float d=distance(cameraPosition,base);
  if(d>38. || (k>3. && d>24.-k)){
    gl_Position=vec4(2.,2.,2.,1.);
    return;
  }
  vec2 front=normalize(cameraPosition.xz-base.xz+vec2(.0001));
  vec2 right=vec2(front.y,-front.x);
  float h=position.y;
  q=vec4(position.xy,k,1.-smoothstep(24.,38.,d));
  vec3 p=base+vec3(0.,1.47,0.);
  float wind=.105+.036*sin(tm*1.84+phase*.08);
  if(k<3.){
    // Start at the upper iron band. Keep all three layers inside the
    // narrowest gap between the staves until they clear the tallest tip.
    p.y+=.092+.7*h*(.56+.058*sin(t*7.2+k)+.027*sin(t*16.4));
    p.xz+=right*position.x*.077+front*(k-1.)*.012+vec2(wind,.035)*(.13*h);
  }else if(k<3.5){
    p.y+=.207+h*1.38;
    p.xz+=right*position.x*.42+vec2(wind,.035)*(.43+3.6*h);
    q.w*=1.-smoothstep(11.,22.,d);
  }else{
    float a=fract(t*(.48+.16*sin(k*43.))+k*.7803);
    float radius=.0028*(1.-.8*a);
    p.y+=.101+a*.7*(.58+.32*sin(k))+.016*h;
    p.xz+=right*(radius*position.x+.054*sin(k*37.+a*6.))+vec2(wind,.035)*a*1.84;
    q.w*=sin(a*3.14159)*(1.-smoothstep(20.-k,24.-k,d))*smoothstep(.05,.66,sin(floor(t*(.48+.16*sin(k*43.))+k*.7803)*71.+k));
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
}`
const fragment=common+`
varying vec4 q;
varying float phase;
void main(){
  float k=q.z,h=q.y,t=tm+phase,x=q.x;
  if(k>3.5){
    gl_FragColor=vec4(6.,1.52,.087,q.w*(1.-abs(x)));
    return;
  }
  float w=noise(vec3(x*.32,h*.66-t*.45,k*.29+phase))-.5;
  float f=noise(vec3(x*1.32,h*1.38-t*.93,k*.38+phase));
  x+=w*(.27+.72*h)+.12*sin(12.*h-8.*t+k)*h;
  float fade=smoothstep(0.,.16,h)*(1.-smoothstep(.55,1.,h));
  if(k>2.5){
    float a=1.-smoothstep(.03,.25+.57*h,abs(x));
    gl_FragColor=vec4(.22*skyRatio+vec3(.26,.106,.038)*(1.-h),a*fade*f*q.w*.24);
    return;
  }
  // Bound the turbulent field in the undistorted crown coordinates.
  fade*=1.-smoothstep(.54,.74+.18*smoothstep(.17,.42,h),abs(q.x));
  float field=.68-.77*h-abs(x)+w*.39+(f-.5)*.34+.082*cos(18.*x+2.*k);
  vec3 fire=mix(vec3(2.7,.19,.004),vec3(6.,3.34,.74),smoothstep(.01,.48,field));
  gl_FragColor=vec4(fire,.87*q.w*fade*smoothstep(-.09,.11,field));
}`

export function torches(ground){
  const sites=[V(-.92,0,-3.8),V(2.65,0,-6.38),world(6.49,0,-18.29)]
  const lights=[],roomLights=[],heat=new T.Vector3()
  for(const p of sites){
    p.y=ground(p.x,p.z)
    obstacle(p.x,p.z,.115)
    lights.push(new T.Vector4(p.x,p.y+1.68,p.z,1))
    roomLights.push(local(p.x,p.y+1.68,p.z))
  }
  add({torchLights:lights,torchLocal:roomLights,torchHeat:heat})
  const body=timber(),fx=plume(),finish=surface({TORCH:1})
  const flame=mat(vertex,fragment,{transparent:true,depthWrite:false})
  // Separate the front and rear clearings for frustum and shadow culling.
  for(const group of [sites.slice(0,2),sites.slice(2)]){
    for(const [geo,material] of [[body,finish],[fx,flame]]){
      const m=new T.InstancedMesh(geo,material,group.length)
      group.forEach((p,i)=>m.setMatrixAt(i,new T.Matrix4().makeRotationY(p.x).setPosition(p)))
      if(geo===fx)m.renderOrder=3
      near.add(m)
    }
  }
  const direction=V(),offset=V()
  return (t,eye,rotation)=>{
    direction.set(0,0,-1).applyQuaternion(rotation)
    let best=144
    heat.set(0,-100,0)
    for(const l of lights){
      const a=l.x*1.94
      l.w=1.21+.109*sin((t+a)*7.2)+.062*sin((t+a)*16.4)+.035*sin(t*27+a)
      offset.subVectors(l,eye)
      offset.y+=.255
      const d=offset.lengthSq()
      if(d<best && offset.dot(direction)>.36*Math.sqrt(d)){best=d;heat.set(l.x+.009,l.y+.255,l.z+.003)}
    }
  }
}
