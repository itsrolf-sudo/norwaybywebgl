// One batch of analytic receivers, separate from the static sun-depth pass.
// Shape, receiver and pose change only when an item moves. Light directions
// are evaluated per vertex from the same uniforms as the cabin.
import * as T from 'three'
import {scene,U} from './main.js'
import {cabinFrame} from './geo.js'
let surfaces=[],mesh,pose,shape,clip,source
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
    uniform float fire2,tm,sunPower;
    varying vec4 info,bounds;
    varying vec2 uvFoot;
    void main(){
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
      vec2 light=lamp*source.xy-sun*sunPower*.65+candle*flame+hearth*fire;
      float blur=gap/(.08+gap);
      float radius=1.32+blur*1.65;
      vec2 q=position.xy*radius;
      uvFoot=q;
      float c=cos(anchor.w),s=sin(anchor.w);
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
    varying vec2 uvFoot;
    void main(){
      if(bounds.w==0.?length(bounds.xy)>bounds.z:any(greaterThan(abs(bounds.xy),bounds.zw)))discard;
      vec2 q=abs(uvFoot);
      float d=mix(length(q),max(q.x,q.y),info.z);
      float shadow=1.-smoothstep(.48+.28*info.z,1.29+info.x*1.31,d);
      gl_FragColor=vec4(.011,.007,.006,shadow*info.y/(1.+9.*info.w));
    }`
  }))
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
    y=top?top[2]:p.y>=3.12?3.13:
      Math.abs(p.x-.38)<2.46&&Math.abs(p.z+3.69)<1.86?.03:
      p.x<.5&&p.z< -10.98&&p.z> -14.94?.023:0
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
  else if(ground!=null){
    const radius=(moving?3:1.32)*Math.hypot(w,d)
    clip.setXYZW(i,p.x,p.z,radius,radius)
  }else clip.setXYZW(i,p.x,p.z,w*(moving?4:1.22),d*(moving?4:1.22))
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
    source.setXYZW(i,dx*k,dz*k,sum/(1+sum),0)
    source.needsUpdate=true
    ;(o.litAt??=new T.Vector3()).set(p.x,y,p.z)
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
