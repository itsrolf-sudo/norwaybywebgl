// One batch of analytic receivers, separate from the static sun-depth pass.
// Shape, receiver and pose change only when an item moves. Light directions
// are evaluated per vertex from the same uniforms as the cabin.
import * as T from 'three'
import {scene,U} from './main.js'
import {cabinFrame} from './geo.js'
let surfaces=[],mesh,pose,shape,clip,source
export function floorY(x,z,upper){
  if(upper)return Math.abs(x-.25)<2.376&&Math.abs(z+8.386)<1.027?3.1495:3.128
  if(x>5)return .002
  if(Math.abs(x-.38)<2.46&&Math.abs(z+3.69)<1.86)return .03
  if(Math.abs(x+1.32)<1.82&&Math.abs(z+12.96)<1.98)return .023
  if(Math.abs(x+6.945)<1.59&&Math.abs(z+5.134)<1.98)return .021
  return -.0015
}
let inverse
const point=new T.Vector3()
export function receivers(list){surfaces=list}
function allocate(capacity){
  const old=mesh?.geometry,g=new T.InstancedBufferGeometry()
  const quad=new T.PlaneGeometry(2,2)
  g.index=quad.index;g.setAttribute('position',quad.attributes.position)
  function attr(name){
    const a=new T.InstancedBufferAttribute(new Float32Array(capacity*4),4)
    a.setUsage(T.DynamicDrawUsage)
    if(old)a.array.set(old.attributes[name].array)
    g.setAttribute(name,a)
    return a
  }
  pose=attr('anchor');shape=attr('foot');clip=attr('receiver');source=attr('source')
  g.instanceCount=old?.instanceCount||0
  if(old){mesh.geometry=g;old.dispose();return}
  mesh=new T.Mesh(g,new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:U,
    vertexShader:`
    attribute vec4 anchor,foot,receiver,source;
    uniform vec3 solar,skyRatio;
    uniform vec2 roomLights;
    uniform float fire2,tm,sunPower,dusk;
    varying vec4 info,bounds;
    varying vec2 uvFoot,sweep;
    void main(){
      if(anchor.y< -90.){gl_Position=vec4(2.,2.,2.,1.);return;}
      vec3 p=anchor.xyz;
      vec2 halfSize=foot.xy;
      float gap=foot.z;
      float lamp=mix(roomLights.x,roomLights.y,step(p.x,-4.6));
      if(p.y>3.||p.z< -10.)lamp=1.;
      vec2 flame=p.xz-vec2(-6.938,p.z> -5.07?-4.639:-5.501);
      vec2 fire=p.xz-vec2(.05,-5.47);
      float candle=(.036+.002*sin(tm*7.))/(.09+dot(flame,flame));
      float hearth=fire2*.64/(1.+dot(fire,fire));
      vec2 sun=mat2(.925,-.38,.38,.925)*solar.xz;
      float key=sunPower+.17*smoothstep(.56,1.,dusk);
      vec2 light=lamp*source.xy-sun*key*.65+candle*flame+hearth*fire;
      float blur=gap/(.08+gap);
      float radius=1.32+blur*1.65;
      float c=cos(anchor.w),s=sin(anchor.w);
      // Rotate the projected height into the object's footprint coordinates.
      vec2 reach=light*min(.24,source.w*.45);
      sweep=clamp(mat2(c,s,-s,c)*reach/max(halfSize,vec2(.001)),vec2(-1.7),vec2(1.7));
      vec2 q=position.xy*(radius+.5*abs(sweep))+.5*sweep;
      uvFoot=q;
      vec2 xz=p.xz+mat2(c,-s,s,c)*(q*halfSize);
      xz+=light*(.16*min(halfSize.x,halfSize.y)+.23*gap);
      bounds.zw=receiver.zw;
      // Signed offsets are needed to interpolate across the receiver centre.
      bounds.xy=xz-receiver.xy;
      info=vec4(blur,abs(foot.w)*(.72+(.12+.08*source.z)*lamp+.12*skyRatio.r+.1*(candle+hearth)),step(foot.w,0.),gap);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(xz.x,p.y+.0012,xz.y,1.);
    }`,
    fragmentShader:`
    varying vec4 info,bounds;
    varying vec2 uvFoot,sweep;
    float footprint(vec2 q){
      q=abs(q);
      vec2 edge=q-.77;
      float rounded=.77+length(max(edge,vec2(0.)))+min(max(edge.x,edge.y),0.);
      return mix(length(q),rounded,info.z);
    }
    void main(){
      vec2 inset=bounds.zw-abs(bounds.xy);
      float edge=bounds.w==0.?bounds.z-length(bounds.xy):min(inset.x,inset.y);
      if(edge<=0.)discard;
      float t=clamp(dot(uvFoot,sweep)/(.0001+dot(sweep,sweep)),0.,1.);
      float core=.48+.22*info.z,limit=1.28+info.x*1.31;
      float contact=1.-smoothstep(core,limit,footprint(uvFoot));
      float projected=1.-smoothstep(core*.8,limit,footprint(uvFoot-t*sweep));
      float shadow=max(contact,projected*(1.-.62*t))*smoothstep(0.,.006,edge);
      gl_FragColor=vec4(vec3(0.),shadow*info.y/(1.+9.*info.w));
    }`
  }))
  mesh.layers.enable(1) // Same receivers in the closed bathroom.
  mesh.matrixAutoUpdate=false;mesh.matrix.copy(cabinFrame)
  mesh.name='Movable surface shadows';mesh.frustumCulled=false
  scene.add(mesh)
}
export function hide(o){
  if(o.bodyShadow)hide(o.bodyShadow)
  if(o.shadowId==null)return
  if(pose.getY(o.shadowId)===-100)return
  pose.setY(o.shadowId,-100);pose.needsUpdate=true
}
export function project(o,p,w,d,strength,moving=false,yaw=0,ground){
  let y=ground??p.y,top
  if(ground==null)for(const t of surfaces){
    const dx=Math.abs(p.x-t[0]),dz=Math.abs(p.z-t[1])
    if(p.y<t[2]-.012||p.y>t[2]+1.6)continue
    if(t[4]?dx>t[3]/2||dz>t[4]/2:Math.hypot(dx,dz)>t[3]/2)continue
    if(!top||t[2]>top[2])top=t
  }
  if(moving&&ground==null){
    y=top?top[2]:floorY(p.x,p.z,p.y>=3.12)
    if(top&&top[0]===-6.943&&Math.abs(Math.abs(p.x+6.948)-.299)<.196&&
      Math.abs(p.z+5.128-.941*Math.round((p.z+5.128)/.941))<.2965)y+=.006
    if(p.y-y>1.6||p.y-y<-.013)return hide(o)
  }
  if(!mesh)allocate(128)
  if(o.shadowId==null){
    if(mesh.geometry.instanceCount===pose.count)allocate(pose.count*2)
    o.shadowId=mesh.geometry.instanceCount++
  }
  const i=o.shadowId
  pose.setXYZW(i,p.x,y,p.z,yaw)
  shape.setXYZW(i,w,d,Math.max(0,p.y-y),strength)
  if(top)clip.setXYZW(i,top[0],top[1],top[3]/2,top[4]/2)
  else {
    // No table boundary. Allow the entire rotated footprint and penumbra.
    const radius=(moving?5:3.3)*Math.hypot(w,d)
    clip.setXYZW(i,p.x,p.z,radius,radius)
  }
  const height=o.shadowHeight??(o.h||0)*(o.scale??1)
  // Cache a local incident direction per object, so toggling the circuit
  // changes shading without rescanning the lamp list.
  if(!o.litAt||Math.abs(o.litAt.x-p.x)+Math.abs(o.litAt.z-p.z)+Math.abs(o.litAt.y-y)>.12){
    let dx=0,dz=0,sum=0
    for(const l of U.lamps.value){
      const h=l.y-y,x=p.x-l.x,z=p.z-l.z
      if(h<.04||h>3.3)continue
      const d=x*x+z*z+h*h
      const weight=l.w/(.2+d*d)
      dx+=weight*x;dz+=weight*z;sum+=weight
    }
    const k=.33/(1+Math.hypot(dx,dz))
    source.setXYZW(i,dx*k,dz*k,sum/(1+sum),height)
    source.needsUpdate=true
    ;(o.litAt??=new T.Vector3()).set(p.x,y,p.z)
  }else if(Math.abs(source.getW(i)-height)>.0001){
    source.setW(i,height);source.needsUpdate=true
  }
  pose.needsUpdate=shape.needsUpdate=clip.needsUpdate=true
}
export function fromWorld(o,p,w,d,strength,moving=true,yaw=0){
  project(o,point.copy(p).applyMatrix4(inverse??=cabinFrame.clone().invert()),w,d,strength,moving,yaw)
}

// Project the same centreline that drives the visible object. Two samples
// describe the handle and working end without putting either into sun depth.
const mid=new T.Vector3(), axis=new T.Vector3()
export function segment(owner,a,b,width,strength,flat=false){
  const inv=inverse??=cabinFrame.clone().invert()
  mid.lerpVectors(a,b,.5).applyMatrix4(inv)
  axis.copy(b).applyMatrix4(inv).sub(mid)
  const half=Math.hypot(axis.x,axis.z)
  mid.y-=flat ? .005 : 0
  project(owner,mid,half+width*.45,width,strength,true,Math.atan2(-axis.z,axis.x))
}
const bottom=new T.Vector3(),top=new T.Vector3()
export function vessel(o,base,rotation,height,radius,opacity){
  const body=o.bodyShadow??={}
  top.set(0,height,0).applyQuaternion(rotation).add(base)
  bottom.copy(base)
  const tilt=Math.min(1,Math.hypot(top.x-base.x,top.z-base.z)/height)
  o.shadowHeight=Math.abs(top.y-base.y)
  fromWorld(o,base,radius,radius,opacity*(1-.72*tilt))
  if(tilt<.02)return hide(body)
  segment(body,bottom,top,radius,opacity*.86*tilt)
}

// A tilted circular plate projects to an ellipse along the surface normal.
export function plateContact(o,center,q,radius){
  axis.set(0,1,0).applyQuaternion(q)
  const angle=Math.atan2(-axis.z,axis.x)-Math.PI/2+.39
  fromWorld(o,center,radius,radius*Math.max(.12,Math.abs(axis.y)),.49,true,angle)
}
