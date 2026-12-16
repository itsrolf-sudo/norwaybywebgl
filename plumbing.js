import {bowlProfile} from './sanitary.js'
import {U} from './main.js'
import * as T from 'three'
import {world,C,S,sm} from './geo.js'
import {runningWater,switchClick} from './sound.js'

export const head=world(5.84,2.25,-14.18), mixer=world(5.88,1.06,-14.91)
export const button=world(6.34,.767,-10.473), bowl=world(6.34,.36,-10.835)
const rainSound=world(5.84,.74,-14.18)

export function plumbing(room){
  U.flushPress={value:0}
  let on=false, age=6, stream, drain, time=0
  const state=new T.Vector4(0,0,0,0)
  function mesh(g,at,vertexShader,fragmentShader){
    const m=new T.Mesh(g,new T.ShaderMaterial({uniforms:{flow:{value:state}},
      vertexShader,fragmentShader,transparent:true,depthWrite:false,side:T.DoubleSide}))
    m.material.forceSinglePass=true
    m.position.copy(at)
    m.rotation.y=-Math.atan2(S,C)
    room.add(m)
    return m
  }
  // A ribbon per nozzle and three short ballistic sprays per impact.
  const g=new T.BufferGeometry(), vertices=[], indices=[]
  for(let j=1;j<=4;j++)for(let k=0;k<6*j;k++){
    const a=Math.PI*k/(3*j)
    for(let l=0;l<4;l++){
      const start=vertices.length/3
      for(let side of [-1,1])for(let end of [0,1])
        vertices.push(.042*j*Math.cos(a),.042*j*Math.sin(a),side*(1+2*l+end))
      indices.push(start,start+1,start+2,start+2,start+1,start+3)
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  g.boundingSphere=new T.Sphere(new T.Vector3(0,-1.12,0),1.36)
  const spray=mesh(g,head,`
    uniform vec4 flow;
    varying vec3 data;
    void main(){
      float code=abs(position.z)-1., l=floor(code*.5), t=mod(code,2.);
      float seed=fract(sin(dot(position.xy,vec2(259.,431.))+l)*413.5);
      float phase=flow.x*(4.+seed)+seed*15.;
      vec3 p=vec3(position.x,0.,position.y);
      float width=.0024;
      if(l<.5){
        t=mix(flow.z,flow.y,t);
        p*=1.+t*(.54+seed*.36);
        p.y=-2.242*t;
      }else{
        float f=fract(phase);
        float a=seed*63.+floor(phase)*2.4;
        p*=1.72;
        p.xz+=vec2(cos(a),sin(a))*f*.119;
        p.y=-2.242+f*(1.-f)*(.14+.23*seed)+.012*t;
        width=.0018;
      }
      vec4 v=modelViewMatrix*vec4(p,1.);
      v.xy+=normalize(vec2(modelViewMatrix[1].y,-modelViewMatrix[1].x)+vec2(.0001))*sign(position.z)*width;
      data=vec3(position.z>0.?1.:-1.,t,phase);
      if(l>.5)data.y=-1.;
      gl_Position=projectionMatrix*v;
    }`,`
    uniform vec4 flow;
    varying vec3 data;
    void main(){
      float y=data.y;
      float glint=.5+.5*sin(153.*sqrt(max(0.,y)+.1)-data.z*31.);
      float a=y<0.? .61*smoothstep(.94,1.,flow.y)*(1.-smoothstep(.9,1.,flow.z)):
        .34+(.43*glint-.21)*y;
      gl_FragColor=vec4(.79,.88,.92,a*(1.-abs(data.x)));
    }`)
  spray.visible=false
  const pool=mesh(new T.RingGeometry(0,1,64,7),bowl,`
    uniform vec4 flow;
    varying vec2 q;
    void main(){
      q=uv*2.-1.;
      float r=length(q);
      vec3 p=vec3(position.x,flow.w*(1.-smoothstep(.68,1.,r))*(.004*sin(28.*r-flow.x*14.)-.036*exp(-9.*r*r)),position.y);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,`
    uniform vec4 flow;
    varying vec2 q;
    void main(){
      float r=length(q);
      float a=atan(q.y,q.x+.00001)+flow.x*6.+r*5.;
      float wave=sin(6.*a+3.*sin(13.*a+23.*r)+39.*r);
      float foam=smoothstep(.36,.98,wave)*smoothstep(.12,.74,r);
      vec3 water=mix(vec3(.21,.35,.38),vec3(.76,.86,.85),.48+.27*r+.19*q.y);
      water+=.095*flow.w*smoothstep(.93,1.,sin(36.*r+q.x*4.+wave));
      water+=.12*smoothstep(.92,.99,r)+.12*exp(-80.*pow(abs(q.y+.38+.12*q.x),2.));
      gl_FragColor=vec4(mix(water,vec3(.96,.99,1.),flow.w*foam),.42+.48*flow.w);
    }`)
  // Match each ring to the same cross section as the porcelain. The
  // outer millimetre sits inside the glaze to seal the waterline.
  function level(y){
    const h=(y-.002)*1000
    let i=1
    while(i<bowlProfile.length-1 && bowlProfile[i][0]>h)i++
    const a=bowlProfile[i-1], b=bowlProfile[i]
    const t=(h-a[0])/(b[0]-a[0])
    const rx=a[1]+t*(b[1]-a[1])
    const rz=(a[3]-a[2]+t*((b[3]-b[2])-(a[3]-a[2])))*.5
    pool.scale.set((rx+1)*.001,1,(rz+1)*.001)
    pool.position.y=y
  }
  level(.296)
  function use(command){
    if(command==='flush' && age>=5){
      age=0
      switchClick(button,true)
    }else if(command==='shower'){
      on=!on
      switchClick(mixer,on)
    }
  }
  function tick(dt){
    if(!on && !spray.visible && age>=5)return
    time=(time+dt)%1024
    state.x=time
    state.y=on?Math.min(1,state.y+dt*2.7):state.y
    state.z=on?Math.max(0,state.z-dt*5):Math.min(state.y,state.z+dt*2.7)
    spray.visible=state.y>state.z
    if(!spray.visible)state.y=state.z=0
    if(spray.visible){
      stream ||= runningWater(rainSound,1)
      stream?.(.92*(state.y-state.z))
    }else if(stream){stream(0);stream=null}
    if(age<5){
      age=Math.min(5,age+dt)
      U.flushPress.value=.003*sm(0,.085,age)*(1-sm(.11,.34,age))
      state.w=sm(0,.54,age)*(1-sm(2.1,4.95,age))
      level(.296+.05*sm(0,.71,age)-.107*sm(.8,2.42,age)+.057*sm(2.48,5,age))
      drain ||= runningWater(bowl,2,true)
      drain?.(state.w*(1.25+.46*sm(1.56,2.12,age)-1.26*sm(2.16,2.64,age)))
      if(age===5)drain=null
    }
  }
  function reset(){
    stream?.(0);drain?.(0)
    stream=drain=null
    on=spray.visible=false
    age=5
    U.flushPress.value=0
    level(.296)
    state.setScalar(0)
  }
  return {tick,use,reset,get on(){return on},get ready(){return age>=5}}
}
