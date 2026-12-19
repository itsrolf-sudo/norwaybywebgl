import { lidDepth } from './lid-depth.js'
import * as T from 'three'
import { keyVisibility } from './shaders.js'

// The eye aperture is shaded on the undeformed scan. Share its exact
// upper/lower contours and the subsequent vertex motion with the lashes.
export const lidContour=`
  float arch=max(0.,1.-x*x);
  if(lipLine.w>0.)arch*=1.+.24*x*x;
  float closeLid=mix(blink,1.,expression.z);
  float rest=lids.w*x-.95*x*x;
  // Follow vertical pursuit with a little more travel in the upper lid.
  float pursuit=lipLine.w>0. ? lidFollow*1000.*arch : 0.;
  float seam=rest-1.65*arch+.2*pursuit;
  if(lipLine.w>0.){
    // The inner corner closes a little later, with no gap at full blink.
    closeLid+=blink*(1.-blink)*(.18*x+.068*side);
    seam+=.92*x*x*arch-.26*arch;
    // Inner and outer corners stay attached while the lids sweep.
    rest+=arch*(.26*side*muscles.x-.38*x-.31*smoothstep(.3,.93,-x));
    // AU6 raises the lower margin on the more active side of a smile.
    float cheek=clamp(muscles.y+.34*side*nuance.x,0.,1.);
    rest+=arch*(1.-blink)*(.24+.28*x)*cheek;
    closeLid+=arch*(1.-blink)*(side*.032*muscles.x+.072*cheek);
    // Shift the peak of the upper lid toward the rotating cornea.
    rest+=arch*(1.-blink)*(.52*x*side*clamp(190.*gaze.x,-1.,1.)
      +.41*muscles.y-.22*muscles.w);
  }
  float upper=mix(rest+(lids.y-(lipLine.w>0.?.39:0.))*arch*(1.+.16*x)+.38*pursuit,seam,closeLid);
  float lower=mix(rest-lids.z*arch*(1.-.15*x)+.09*pursuit,seam,closeLid);
`
export const lidSkin=`
    vec2 eye=faceMM.xy-(q.x<0.?sockets.xy:sockets.zw);
    float mask=(1.-smoothstep(.64,1.35,abs(eye.x)/lids.x))*smoothstep(-55.,-32.,faceMM.z)*detail;
    float lid=mask*(1.-smoothstep(5.,13.,abs(eye.y)));
    float shut=blink+(1.-blink)*expression.z;
    if(lipLine.w>0.){
      // Match the scan's curved lid margins, pinning both canthi.
      float span=eye.x/lids.x;
      float lidArc=max(0.,1.-span*span);
      float upperLid=smoothstep(-4.,3.,eye.y-lids.w*span*sign(q.x));
      float travel=lidArc*(mix(.063,.21,upperLid)*lidFollow
        -.00033*shut*clamp(eye.y+1.55,-3.,5.));
      faceDelta.y+=lid*travel;
      // Convex corneal cap inside the original socket. Rotate the apex
      // with each visual axis. The eyelids glide along the scleral arc.
      vec2 pole=(gaze*1000.+vec2(-sign(q.x)*convergence,.43))*1.10;
      vec2 radial=eye-pole;
      float dome=max(0.,1.-dot(radial,radial)/60.);
      faceDelta.z+=lid*(.00104*dome*dome*(1.-.43*shut)
        -travel*(eye.y+500.*travel)*.057);
    }else faceDelta.y+=lid*(.24*gaze.y-.00033*shut*clamp(eye.y+1.2,-3.,5.));
    float arch=mask*(1.-smoothstep(4.,14.,abs(eye.y-17.)));
    if(lipLine.w>0.){
      // AU1/2 inner and outer brow lift, AU4 knit, AU6 cheek lift.
      float outside=smoothstep(-11.,12.,sign(q.x)*eye.x);
      float lift=brow+sign(q.x)*muscles.x*(.45+.55*outside);
      float field=detail*smoothstep(-56.,-28.,faceMM.z)*(1.-smoothstep(.44,1.85,abs(eye.x)/lids.x));
      // Bring the medial brow down very slightly on a full blink and
      // spread frontalis motion into the forehead, fading at the hairline.
      float forehead=field*(1.-smoothstep(10.,26.,abs(eye.y-17.)));
      float fold=arch*(.00029*shut+.00036*muscles.w)*(1.-.57*outside);
      faceDelta.y-=fold;
      faceDelta.z+=fold*.63;
      float concern=nuance.y*(1.-outside);
      faceDelta.y+=forehead*(.00095*lift+.00042*muscles.x*sign(q.x)+.00124*concern);
      faceDelta.z+=arch*(.00051*lift+.00086*concern-.00046*muscles.w);
      faceDelta.y+=field*(1.-smoothstep(3.,15.,abs(eye.y-17.)))*(.00148*lift-.00082*outside*brow);
      // Draw the brows medially on effort, pinning the eye corners.
      float pinch=arch*muscles.w*(1.-outside);
      faceDelta.x-=pinch*sign(q.x)*.00159;
      faceDelta.y-=pinch*.00074;
      faceDelta.z+=pinch*.00063;
      float lower=mask*(1.-smoothstep(4.,16.,abs(eye.y+9.)));
      // A little orbital compression below the closing lid. Carry cheek
      // volume out towards the temple without displacing either canthus.
      float squeeze=lower*(.00039*shut+.00047*muscles.y)*outside;
      faceDelta.z+=squeeze;
      faceDelta.y+=squeeze*.75;
      faceDelta.y+=lower*(.00139*muscles.y+.00051*sign(q.x)*nuance.x);
      faceDelta.z+=lower*.00067*muscles.y;
    }else{
      faceDelta.y+=arch*(brow+sign(q.x)*muscles.x)*(.0017-.00061*smoothstep(-5.,13.,sign(q.x)*eye.x));
      faceDelta.x+=arch*q.x*.019*min(0.,brow);
    }
`


const strandVertex=`
uniform sampler2D surface;
uniform vec4 sockets,lids,expression,muscles,lipLine,nuance;
uniform vec2 gaze,res;
uniform float lag,blink,lidFollow,convergence;
attribute vec4 follicle, shape;
attribute vec2 profile;
varying vec3 fibre,worldPos;
varying vec4 coverage;

void main(){
  float side=follicle.x, x=follicle.y;
  float row=follicle.z, t=position.x;
  bool top=row>0.;
  ${lidContour}
  // The moving waterline stays exposed. Embed the bulb just inside the
  // scanned surface, above/below the seam even on a completely closed eye.
  float y=(top?upper:lower)+row*follicle.w;
  vec2 uv=vec2((side<0.?0.:96.)+47.5*(1.+x),2.*(y+8.));
  float z=(lids.x>17.?0.:-12.)-31.875*texture2D(surface,(uv+.5)/vec2(192.,37.)).r;
  vec2 socket=side<0.?sockets.xy:sockets.zw;
  vec3 faceMM=vec3(socket+vec2(x*side*lids.x,y),z);
  vec3 q=faceMM*.001, faceDelta=vec3(0.);
  float detail=expression.w,brow=expression.y;
  { ${lidSkin} }
  vec3 root=faceMM+faceDelta*1000.;
  root.z-=.22;

  // Constant arc length through closure. Blink inertia changes curvature
  // at the tips only. The lower fan turns down and clears the upper row.
  float closure=clamp(closeLid,-.18,1.);
  float pitch=(top?.056-.69*closure:-.33-.65*closure)+shape.z;
  float curl=row*shape.y*(1.-.17*closure)+lag*(top?.095:.036);
  float halfArc=.5*curl*t;
  float reach=shape.x*t*(1.-halfArc*halfArc*(.166667-.008333*halfArc*halfArc));
  vec3 fan=vec3(sin(shape.w),0.,cos(shape.w));
  vec3 up=vec3(0.,1.,0.);
  vec3 strand=root+reach*(fan*cos(pitch+halfArc)+up*sin(pitch+halfArc));
  vec3 tangent=fan*cos(pitch+2.*halfArc)+up*sin(pitch+2.*halfArc);
  worldPos=(modelMatrix*vec4(strand,1.)).xyz;
  fibre=normalize(mat3(modelMatrix)*tangent);
  vec4 view=viewMatrix*vec4(worldPos,1.);
  vec4 clip=projectionMatrix*view;
  vec3 dir=mat3(viewMatrix)*fibre;
  vec2 along=dir.xy;
  if(!isOrthographic)along-=dir.z*view.xy/min(view.z,-.001);
  vec2 across=vec2(-along.y,along.x)*inversesqrt(max(.000001,dot(along,along)));
  // Integrate subpixel fibres over a pixel footprint. Preserve their
  // optical density under minification instead of alpha testing thin tips.
  float pixels=.5*res.y*projectionMatrix[1][1]*length(modelMatrix[1].xyz)/max(.001,clip.w);
  // Keep the follicle a little denser and taper the last third to a fine tip.
  // At gameplay distance several roots share one pixel. Integrate a
  // little more density at their base without thickening the tips.
  float bundle=(1.-smoothstep(1.3,6.,pixels))*(1.-t);
  float width=profile.x*(1.-.94*t*t)*pixels*(1.+(top?.74:.32)*bundle);
  float radius=.5*width+.82;
  float metres=length(view.xyz);
  float fade=lids.x>17. ? (1.-smoothstep(2.2,3.65,metres))*smoothstep(.14,.64,pixels)
                        : (1.-smoothstep(1.38,2.50,metres))*smoothstep(.22,.82,pixels);
  gl_Position=clip;
  gl_Position.xy+=across*position.y*radius*2.*clip.w/res;
  coverage=vec4(position.y*radius,width,fade*(1.-smoothstep(.82,1.,t)),profile.y);
}
`
const strandFragment=`
uniform vec3 actorAmbient,actorRadiance,actorDirection,solar,sunTint;
uniform sampler2D weather;
varying vec3 fibre,worldPos;
varying vec4 coverage;
${keyVisibility}
vec3 scatter(vec3 l,vec3 v,vec3 t,vec3 dye){
  float tl=dot(t,l);
  float diffuse=sqrt(max(0.,1.-tl*tl));
  float lobe=dot(t,l+v)-.13;
  return dye*(.20+.80*diffuse)+.031*exp(-17.*lobe*lobe);
}
void main(){
  float width=coverage.y;
  float a=1.-smoothstep(max(0.,width*.5-.60),width*.5+.78,abs(coverage.x));
  a*=min(1.,width*1.04)*coverage.z;
  vec3 t=normalize(fibre),v=normalize(cameraPosition-worldPos);
  vec3 dye=mix(vec3(.042,.020,.010),vec3(.155,.086,.040),coverage.w);
  float sun=lightAt(worldPos)*texture2D(weather,(worldPos.xz-worldPos.y*vec2(-.52,-1.)/.322)/5600.+.5).r;
  vec3 light=actorAmbient*dye+actorRadiance*scatter(actorDirection,v,t,dye)
     +sunTint*vec3(7.85,8.58,8.39)*sun*scatter(solar,v,t,dye);
  gl_FragColor=vec4(light*.31831,a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

// Both eyes share a single instanced strip. No extra skinning pass, physics
// loop or shadow caster. Roots follow the face's existing contact shading.
function lashGeometry(female){
  const segments=female?5:4
  const geo=new T.InstancedBufferGeometry()
  const vertex=[],index=[],roots=[],arcs=[],tones=[]
  for(let i=0;i<=segments;i++){
    vertex.push(i/segments,-1,0,i/segments,1,0)
    const k=2*i
    if(i)index.push(k-2,k-1,k,k,k-1,k+1)
  }
  // Keep the follicle pattern stable across sessions and independent of
  // the RNG used for blinks, navigation and dinner.
  let seed=female?67781:13839
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  for(const side of [-1,1])for(const row of [1,-1]){
    const top=row>0,count=top?(female?112:76):(female?52:36)
    for(let i=0;i<count;i++){
      // Loosely group neighbours into little fans, with sparse fine
      // regrowth between the mature strands, especially on the lower lid.
      const tuft=Math.sin(i*(top?1.74:2.31)+side*1.81)
      const u=(i+.5+.67*(random()-.5)+.21*tuft)/count
      const x=-.84+1.79*u
      const sweep=Math.sin(Math.PI*u)
      const growth=random()<(top?.14:.26)?.52+.28*random():.82+.32*random()
      const length=(top?(female?10.7:7.1):(female?5.3:3.8))*(.35+.67*sweep+.15*x)*growth
      const fan=side*(.20+.67*x+(top?.24:.31)*(random()-.5)-.088*tuft)
      const offset=random()
      const curl=top?(female?1.12:.79):.49
      const width=top?(female?.104:.088):(female?.064:.058)
      roots.push(side,x,row,(top?.24:.29)+.44*offset)
      arcs.push(length,curl*(.85+.29*random()+.11*tuft),.18*(random()-.5)+row*(offset-.5)*.10,fan)
      tones.push(width*(.78+.37*random())*Math.sqrt(growth),.04+.58*random()+.13*(1.-sweep)+(top?0:.21))
    }
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(vertex,3))
  geo.setIndex(index)
  geo.setAttribute('follicle',new T.InstancedBufferAttribute(new Float32Array(roots),4))
  geo.setAttribute('shape',new T.InstancedBufferAttribute(new Float32Array(arcs),4))
  geo.setAttribute('profile',new T.InstancedBufferAttribute(new Float32Array(tones),2))
  geo.instanceCount=roots.length/4
  geo.boundingSphere=new T.Sphere(new T.Vector3(.3,67,-16),68)
  return geo
}

export function attachLashes(mesh,head,origin,sockets,lids,U){
  const data=mesh.userData,light=mesh.material.userData.incident
  const female=lids.x>17
  const surface=new T.DataTexture(Uint8Array.from(atob(lidDepth[+female]),c=>c.charCodeAt(0)),192,37,T.RedFormat)
  surface.magFilter=surface.minFilter=T.LinearFilter
  surface.needsUpdate=true
  const {res,solar,sunTint,weather,smat,priorMatrix,shadowPair,shadowTex}=U
  const {gaze,expression,blink,convergence,lidFollow}=data
  const material=new T.ShaderMaterial({
    uniforms:{
      surface:{value:surface},sockets:{value:sockets},lids:{value:lids},
      lipLine:{value:data.mouth.line},muscles:{value:data.muscles},nuance:{value:data.nuance},lag:{value:0},
      gaze,expression,blink,convergence,lidFollow,res,solar,sunTint,weather,
      smat,priorMatrix,shadowPair,shadowTex,
      actorAmbient:{value:light?.fill},actorRadiance:{value:light?.local},actorDirection:{value:light?.axis}
    },
    vertexShader:strandVertex,fragmentShader:strandFragment,
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true
  })
  const lashes=data.lashes=new T.Mesh(lashGeometry(female),material)
  lashes.name='Eyelashes'
  // Scan millimetres -> mesh bind pose -> Head. The baked patches are
  // entirely head weighted, including the skin along the lower waterline.
  const sk=mesh.skeleton
  lashes.matrixAutoUpdate=false
  lashes.matrix.makeScale(.001,.001,.001).setPosition(origin)
    .premultiply(new T.Matrix4().makeScale(1/mesh.scale.x,1/mesh.scale.y,1/mesh.scale.z))
    .premultiply(mesh.bindMatrix).premultiply(sk.boneInverses[sk.bones.indexOf(head)])
  head.add(lashes)
}
