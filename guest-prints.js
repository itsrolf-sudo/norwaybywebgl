import * as T from 'three'

// Centred on the loaded portion of the walk cycle, after heel strike.
// The IK solver starts stance at .33 (left) and .83 (right).
export function plantCrossing(before,after) {
  if(Math.floor(before+.61)!==Math.floor(after+.61))return 0
  if(Math.floor(before+.11)!==Math.floor(after+.11))return 1
  return -1
}
const capacity=96, life=155
// Sole widths, lengths and ankle offsets measured in the unscaled GLBs.
const boots=[[.149,.343,.062],[.135,.337,.063],[.189,.393,.074],[.17,.32,.06]]
const foot=new T.Vector3(), toe=new T.Vector3(), contact=new T.Vector3()
let pool, hooves, snowHeight
export const trackHeight=(x,z)=>snowHeight(x,z)
export function stampHoof(point, direction, time, front){
  hooves.stamp(point,direction,front?.159:.143,front?.204:.188,5,time)
}
export function printPlayer(x,z,yaw,side,time){
  if(!pool)return
  const offset=.093*side, angle=yaw-.075*side
  foot.set(x+offset*Math.cos(yaw),0,z-offset*Math.sin(yaw))
  toe.set(-Math.sin(angle),0,-Math.cos(angle))
  pool.stamp(foot,toe,.132,.314,-4*side,time)
}
export function printBoot(g,side,inverse,time){
  if(!pool || g.p.z<=6 || g.inside)return
  const ankle=g.legs[side][2]
  ankle.getWorldPosition(foot)
  g.toes[side].getWorldPosition(toe).sub(foot)
  toe.y=0
  toe.normalize()
  const [width,length,offset]=boots[g.i]
  foot.addScaledVector(toe,offset*g.scale)
  // Only the arrival snowfield. Reject the entire sole at the lowest
  // wooden tread, including a forward step before the root reaches it.
  if(contact.copy(foot).applyMatrix4(inverse).z<=6+.55*length*g.scale)return
  pool.stamp(foot,toe,width*g.scale,length*g.scale,(side?-1:1)*(g.i+1),time)
}

export const printVertex=`
uniform sampler2D terrain;
uniform float tm;
attribute vec4 shoe,grid;
attribute vec2 boot;
varying vec2 uvBoot,keyDir;
varying vec3 relief;
void main(){
 float age=grid.z==5.?min(1.,tm-grid.w):tm-grid.w;
 float range2=dot(cameraPosition.xz-shoe.xy,cameraPosition.xz-shoe.xy);
 if(age>=155. || range2>=225.){
   gl_Position=vec4(2.,2.,2.,1.);
   return;
 }
 // Re-evaluate exactly the same triangles
 // as GROUND. Do not float a horizontal quad over a snow slope.
 ivec2 cell=ivec2(grid.xy)+ivec2(gl_VertexID%6,gl_VertexID/6);
 vec3 w=texelFetch(terrain,cell,0).xyz;
 mat2 axes=mat2(shoe.w,shoe.z,-shoe.z,shoe.w);
 uvBoot=axes*(w.xz-shoe.xy)*boot;
 keyDir=shoe.zw;
 relief=vec3(grid.z,(1.-smoothstep(56.,155.,age))*(1.-smoothstep(100.,225.,range2)),
             smoothstep(0.,.105,age));
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const printFragment=`
uniform vec3 solar;
uniform float sunPower,dusk;
varying vec2 uvBoot,keyDir;
varying vec3 relief;
void main(){
 vec2 p=uvBoot;
 p.x*=sign(relief.x);
 float model=abs(relief.x);
 float aa=clamp(fwidth(p.x)+fwidth(p.y),.014,.28);
 if(any(greaterThan(abs(p),vec2(1.55))))discard;
 // Rounded toe, narrowed instep and a separate heel pressure region.
 float waist=1.-smoothstep(.0,.46,abs(p.y+.27));
 float x=p.x+.105*waist-.05*p.y;
 float width=.93+.06*p.y-.205*waist;
 vec2 edge=vec2(x/width,max(abs(p.y)-.58,0.)/.42);
 float sd=length(edge)-1.;
 float detail=1.-smoothstep(.03,.18,aa);
 float grit=sin(dot(p,vec2(53.,65.)))*sin(dot(p,vec2(-87.,17.)));
 float crystal=fract(52.982*fract(dot(floor(p*vec2(51.,117.)),vec2(.06711,.00584))))-.5;
 float grain=detail*(.58*grit+.84*crystal);
 sd+=.052*grain;
 // Split, tapered toes, splayed toward the tip, with two shallow dewclaws.
 if(model==5.){
   float side=sign(p.x);
   x=(abs(p.x)-.49-.055*p.y)/(.424-.095*p.y);
   edge=vec2(x,p.y*1.13-.07);
   sd=length(edge)-1.+.045*grain;
   vec2 claw=vec2((abs(p.x)-.65)*5.,(p.y+1.09)*4.9);
   if(length(claw)-1.<sd){sd=length(claw)-1.;edge=claw;}
   edge.x*=side;
 }
 float inner=1.-smoothstep(-.16-aa,.04+aa,sd);
 float lip=1.-smoothstep(.03,.2+aa,abs(sd-.075));
 vec2 normal=normalize(vec2(x,sign(p.y)*edge.y)+.00001);
 if(model==5.)normal=normalize(edge+vec2(.0001));
 vec2 light=mat2(keyDir.y,keyDir.x,-keyDir.x,keyDir.y)*solar.xz;
 light.x*=sign(relief.x);
 float wall=dot(normal,light)*(.16+.84*max(sunPower,.6*smoothstep(.56,.99,dusk)));
 // Four tread families, mirrored left/right. Fade detail before it aliases.
 float heel=1.-smoothstep(-.51,-.34,p.y);
 float fore=smoothstep(-.26,-.04,p.y);
 float row=p.y*(model>2.5?5.:6.)+(model<1.5?abs(x)*.77:model<2.5?x*.48:-abs(x)*.54);
 if(model>3.5)row=5.4*p.y+.82*abs(x);
 row=mix(row,6.7*p.y-.28*abs(x),heel);
 float slots=abs(fract(row)-.5);
 float lug=1.-smoothstep(.17,.31,slots+grain*.077);
 lug*=smoothstep(.045,.14,abs(x))*(1.-smoothstep(.53,.67,abs(x)));
 lug+=smoothstep(.64,.75,abs(x))*(1.-smoothstep(.2,.36,abs(fract(7.*p.y)-.5)));
 float pressure=.36+.64*max(heel,fore);
 float weight=relief.y*relief.z;
 float bevel=1.-smoothstep(.015,.21+aa,abs(sd+.07));
 float ridge=lip*(.73+.34*grain);
 float dent=pressure*(inner*(.24+.155*lug*detail+.041*grain)+bevel*(.13+.21*wall)
           -ridge*(.082+.19*wall));
 if(model==5.)dent=(inner*(.60+.054*grain)+bevel*(.18+.25*wall)-ridge*(.15+.235*wall))*(.54+.46*smoothstep(-1.,-.69,p.y));
 vec3 shade=vec3(1.)-weight*vec3(1.05,.97,.83)*dent;
 gl_FragColor=vec4(shade,1.);
}`

export function initBootprints(scene,U,pos,n){
  // Retain only the central snowfield, in exactly the terrain grid's order.
  // One static vertex lookup texture. Only two transforms and a size per step.
  const size=192, start=(n-size)/2, data=new Float32Array(size*size*4)
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const id=i+start+(j+start)*(n+1),k=(j*size+i)*4
    data[k]=pos.getX(id);data[k+1]=pos.getY(id);data[k+2]=pos.getZ(id)
  }
  const terrain=new T.DataTexture(data,size,size,T.RGBAFormat,T.FloatType)
  terrain.needsUpdate=true
  function cell(value,stride,channel){
    let lo=0,hi=size-1
    while(hi-lo>1){
      const mid=(lo+hi)>>1
      if(data[mid*stride+channel]<=value)lo=mid
      else hi=mid
    }
    return lo
  }
  // Interpolate the same two triangles as the rendered terrain, without
  // repeating the landscape noise functions for each foot on each frame.
  snowHeight=(x,z)=>{
    const i=cell(x,4,0),j=cell(z,size*4,2),k=(i+j*size)*4,r=size*4
    const u=(x-data[k])/(data[k+4]-data[k]),v=(z-data[k+2])/(data[k+r+2]-data[k+2])
    return data[k+5]*Math.min(u,1-v)+data[k+r+1]*Math.min(v,1-u)+
      (u+v<1?data[k+1]*(1-u-v):data[k+r+5]*(u+v-1))
  }
  pool=createPool(capacity,false)
  hooves=createPool(48,true)
  function createPool(capacity,persistent){
    const geometry=new T.InstancedBufferGeometry()
    const patch=new T.PlaneGeometry(1,1,5,5)
    geometry.setIndex(patch.index)
    geometry.setAttribute('position',patch.attributes.position)
    function attribute(name,count){
      const a=new T.InstancedBufferAttribute(new Float32Array(count*capacity),count)
      a.setUsage(T.DynamicDrawUsage)
      geometry.setAttribute(name,a)
      return a
    }
    const shoe=attribute('shoe',4),grid=attribute('grid',4),boot=attribute('boot',2)
    geometry.instanceCount=0
    const surface=new T.ShaderMaterial({
      uniforms:{terrain:{value:terrain},solar:U.solar,
        dusk:U.dusk,sunPower:U.sunPower,tm:U.tm},
      vertexShader:printVertex,fragmentShader:printFragment,
      depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,
      transparent:true,blending:T.CustomBlending,blendSrc:T.DstColorFactor,blendDst:T.ZeroFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor
    })
    const mesh=new T.Mesh(geometry,surface)
    mesh.name=persistent?'Moose tracks':'Snow boot impressions'
    mesh.visible=false
    mesh.renderOrder=-3
    scene.add(mesh)
    const bounds=new T.Box3()
    geometry.boundingSphere=new T.Sphere()
    let cursor=0,expires=0
    return {
      stamp(p,dir,width,length,id,time){
        const x=cell(p.x,4,0)-2,z=cell(p.z,size*4,2)-2
        if(x<0||z<0||x+5>=size||z+5>=size)return
        const k=cursor++%capacity
        shoe.setXYZW(k,p.x,p.z,dir.x,dir.z)
        grid.setXYZW(k,x,z,id,time)
        boot.setXY(k,2/width,2/length)
        shoe.needsUpdate=grid.needsUpdate=boot.needsUpdate=true
        geometry.instanceCount=Math.min(capacity,cursor)
        bounds.expandByPoint(p).getBoundingSphere(geometry.boundingSphere)
        geometry.boundingSphere.radius+=.6
        expires=persistent?Infinity:time+life
        mesh.visible=true
      },
      tick(time,eye){
        if(!cursor)return
        if(time>=expires)this.reset()
        else mesh.visible=geometry.boundingSphere.distanceToPoint(eye)<15
      },
      reset(){
        mesh.visible=false
        cursor=geometry.instanceCount=0
        bounds.makeEmpty()
      }
    }
  }
}
export function updateBootprints(time,eye){pool?.tick(time,eye);hooves?.tick(time,eye)}
export function resetBootprints(){pool?.reset();hooves?.reset()}
