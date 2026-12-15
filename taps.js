import { sinkX, drainZ } from "./kitchen-sink.js"
import * as T from 'three'
import { U, V, camera, scene } from './main.js'
import { world, clamp } from './geo.js'
import { runningWater } from './sound.js'
import { mirrorZ } from './bathroom.js'

export const taps = [
  [world(sinkX,1.191,drainZ),world(sinkX,.8285,drainZ)],
  ...[-1,1].map(s => {
    const z = mirrorZ+s*.636
    return [world(8.905,1.027,z),world(8.827,.7945,z)]
  })
].map(([head,drain])=>({head,drain,on:false,travel:0}))

// One shared parametric mesh. UV.x is azimuth, UV.y is flight time.
let geometry
function buildWater(tap,id) {
  if(!geometry){
    const p=[],idx=[]
    function surface(rows,cols,kind){
      const base=p.length/3
      for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
        const n=p.length/3
        p.push(i/cols,j/rows,kind)
        if(i&&j)idx.push(n-cols-2,n-1,n,n-cols-2,n,n-cols-1)
      }
    }
    surface(36,14,0)
    surface(7,32,1)
    for(let j=0;j<18;j++)surface(4,5,2+j)
    geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(p,3))
    geometry.setIndex(idx)
    geometry.boundingSphere=new T.Sphere(V(0,.18,0),.41)
  }
  const material=new T.ShaderMaterial({
    uniforms:{tm:U.tm,env:U.envMapLocal,solar:U.solar,skyRatio:U.skyRatio,sunTint:U.sunTint,flow:{value:0},
      start:{value:tap.head.clone().sub(tap.drain)},bath:{value:id?1:0}},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      uniform float tm,flow,bath;
      uniform vec3 start;
      varying vec3 norm,view;
      varying vec2 data;
      void main(){
        float a=position.x*6.283185,t=position.y,k=position.z;
        vec3 radial=vec3(cos(a),0.,sin(a));
        vec3 p;
        data=vec2(t,k);
        if(k<.5){
          float drop=-start.y;
          float wave=sin(41.*t-37.*tm+2.*a)+.5*sin(79.*t-46.*tm+3.*a);
          float r=mix(.011,.008,bath)*sqrt(flow/(1.+1.82*t))*(1.+.035*wave);
          vec3 tangent=normalize(vec3(-start.x,drop*(.59+.82*t),-start.z));
          norm=normalize(radial-tangent*dot(tangent,radial)+vec3(0.,wave*.092,0.));
          p=start*(1.-t);
          p.y+=start.y*.41*t*(1.-t);
          p+=r*radial;
        }else if(k<1.5){
          float r=t*mix(.049,.026,bath);
          norm=normalize(vec3(0.,1.,0.)+radial*.36*cos(t*22.-tm*18.));
          p=r*radial;
          p.y=.001+.002*flow*(1.-t)+.0005*sin(t*22.-tm*18.)-(1.-bath)*.004*smoothstep(.16,.29,t);
        }else{
          float age=fract(k*.618+tm*(4.1+sin(k)));
          float phi=k*17.32+floor(k*.618+tm*(4.1+sin(k)))*2.4;
          norm=radial*sin(t*3.14159)+vec3(0.,cos(t*3.14159),0.);
          p=vec3(cos(phi),0.,sin(phi))*age*(.018+.014*fract(k*.39));
          p.y=.003+age*(1.-age)*(.086+.045*sin(k))*flow;
          p+=norm*.00165*sin(age*3.14159)*flow;
        }
        view=cameraPosition-(modelMatrix*vec4(p,1.)).xyz;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform samplerCube env;
      uniform vec3 solar,skyRatio,sunTint;
      uniform float tm,flow,bath;
      varying vec3 norm,view;
      varying vec2 data;
      void main(){
        vec3 v=normalize(view),n=normalize(norm);
        if(dot(n,v)<0.)n=-n;
        vec3 r=reflect(-v,n);
        float f=pow(1.-abs(dot(n,v)),3.);
        vec3 sky=skyRatio*textureLod(env,r,2.).rgb;
        vec3 transmitted=skyRatio*textureLod(env,refract(-v,n,.75),3.).rgb;
        float strip=pow(max(0.,dot(r,normalize(vec3(.2,.87,-.47)))),24.);
        float sun=pow(max(0.,dot(r,solar)),32.);
        vec3 col=vec3(.22,.27,.3)+.18*transmitted+(.24+.52*f)*sky+
          vec3(1.,.75,.44)*(strip*2.1+sunTint*sun*.68)+f*.42;
        // Narrow room reflections travel down the stream with its corrugations.
        float side=dot(n,normalize(cross(v,vec3(0.,1.,.0001))));
        float streak=sin(data.x*39.-tm*32.);
        float glint=exp(-150.*pow(abs(side-.52-.055*streak),2.));
        float dark=exp(-36.*pow(abs(side+.43+.07*streak),2.));
        col*=1.-dark*.9;
        col+=vec3(1.,.91,.74)*glint*(.85+.25*streak);
        float alpha=.21+.47*f+.12*strip+glint*.34+dark*(.19+.25*bath);
        if(data.y>.5 && data.y<1.5){
          float ring=.5+.5*cos(data.x*22.-tm*18.);
          alpha=(.13+.56*ring*ring)*(1.-smoothstep(.42,1.,data.x));
          col+=.31*ring;
        }else if(data.y>1.5){alpha=.64;col+=.43;}
        gl_FragColor=vec4(col,min(1.,alpha)*flow);
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.position.copy(tap.drain)
  mesh.renderOrder=2
  if(id)mesh.layers.enable(1)
  scene.add(mesh)
  return mesh
}

const dir=V(), delta=V()
export function updateTaps(dt,p){
  camera.getWorldDirection(dir)
  let target=-1,best=.56
  for(const [i,tap] of taps.entries()){
    const range=delta.copy(tap.head).sub(camera.position).length()
    if(range<1.86 && (i?p.x>5 && p.z< -10.3:p.z> -9.9)){
      const score=delta.dot(dir)/range-.08*range
      if(score>best){best=score;target=i}
    }
    if(!tap.on && !tap.travel)continue
    tap.travel=clamp(tap.travel+dt*(tap.on?3.65:-4.25))
    const flow=tap.travel*tap.travel*(3-2*tap.travel)
    U.tapAngles.value.setComponent(i,flow*(i?.49:.97))
    if(flow && range<5 && !tap.mesh)tap.mesh=buildWater(tap,i)
    if(tap.mesh){
      tap.mesh.visible=flow>0 && range<5
      tap.mesh.material.uniforms.flow.value=flow
    }
    if(flow && range<9 && !tap.audio)tap.audio=runningWater(tap.drain,i)
    if(tap.audio){
      const volume=flow*clamp((9-range)/3)
      if(volume!==tap.volume)tap.audio(volume)
      tap.volume=volume
      if(!volume)tap.audio=null
    }
  }
  return target
}
