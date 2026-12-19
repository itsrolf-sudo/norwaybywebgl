import * as T from 'three'
import { keyVisibility } from './shaders.js'
import { fibreRoots } from './fibre-roots.js'

// Only raised fibres use geometry. The filtered skin and lock materials
// supply the dense undercoat. Each cluster is one contiguous indexed batch.
function fibreGeometry(mesh,female) {
  const {skinIndex,skinWeight}=mesh.geometry.attributes
  const text=atob(fibreRoots[+female])
  const count=text.length/21
  const bytes=new Uint8Array(text.length)
  for(let i=0;i<bytes.length;i++)bytes[i]=text.charCodeAt(i)
  const data=new DataView(bytes.buffer)
  const indices=new Uint16Array(count*12)
  const centers=new Int16Array(count*24), tips=new Int16Array(count*24)
  const normals=new Int8Array(count*24), bones=new Uint8Array(count*24), weights=new Uint8Array(count*24)
  const streams=[centers,tips,normals,bones,weights]
  const pattern=[0,1,2,2,1,3,2,3,4,4,3,5]
  for(let k=0;k<count;k++){
    const base=k*21,id=data.getUint16(base+18,true)+65536*bytes[base+20],offset=k*24
    for(let j=0;j<3;j++){
      centers[offset+j]=data.getInt16(base+2*j,true)
      tips[offset+j]=data.getInt16(base+8+2*j,true)
      normals[offset+j]=data.getInt8(base+14+j)
    }
    centers[offset+3]=bytes[base+6]
    tips[offset+3]=bytes[base+7]
    normals[offset+3]=bytes[base+17]-127
    // Read the final weights after the guest's secondary joints exist.
    for(let j=0;j<4;j++){
      bones[offset+j]=skinIndex.getComponent(id,j)
      weights[offset+j]=Math.round(255*skinWeight.getComponent(id,j))
    }
    for(let j=0;j<12;j++)indices[12*k+j]=6*k+pattern[j]
    for(const stream of streams){
      stream.copyWithin(offset+4,offset,offset+4)
      stream.copyWithin(offset+8,offset,offset+8)
      stream.copyWithin(offset+16,offset,offset+8)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setIndex(new T.BufferAttribute(indices,1))
  const root=new T.InterleavedBuffer(centers,4)
  geo.setAttribute('position',new T.InterleavedBufferAttribute(root,3,0))
  geo.setAttribute('rootData',new T.InterleavedBufferAttribute(root,4,0))
  geo.setAttribute('tipData',new T.BufferAttribute(tips,4))
  geo.setAttribute('normalData',new T.BufferAttribute(normals,4))
  geo.setAttribute('skinIndex',new T.BufferAttribute(bones,4))
  geo.setAttribute('skinWeight',new T.BufferAttribute(weights,4,true))
  return geo
}

const fibreVertex=`
#include <skinning_pars_vertex>
attribute vec4 rootData,tipData,normalData;
uniform vec2 res;
uniform float strandBudget;
varying vec4 coverage;
varying vec3 fibre,worldPos,rootNormal;
void main(){
  vec4 follicle=rootData*vec4(vec3(1./64.),.001);
  vec4 growth=tipData*vec4(vec3(1./1024.),.008);
  vec4 outward=vec4(normalData.xyz/127.,(normalData.w+127.)/60.);
  vec3 objectNormal=outward.xyz;
  // Reuse the lip, jaw, cheek and brow deformation in the parent scan.
  #include <guest_face>
  mat4 skin=getBoneMatrix(skinIndex.x)*skinWeight.x;
  if(skinWeight.y>0.)skin+=getBoneMatrix(skinIndex.y)*skinWeight.y;
  if(skinWeight.z>0.)skin+=getBoneMatrix(skinIndex.z)*skinWeight.z;
  if(skinWeight.w>0.)skin+=getBoneMatrix(skinIndex.w)*skinWeight.w;
  int index=gl_VertexID%6;
  float t=.5*float(index/2);
  float edge=float(2*(index&1)-1);
  vec3 n=normalize(objectNormal);
  vec3 axis=growth.xyz;
  float curl=outward.w;
  vec3 tip=axis*t+n*(curl*t*(3.4-2.74*t)-.045);
  vec3 pt=(lips+faceDelta+.001*(follicle.xyz+tip))/unitScale;
  worldPos=(skin*vec4(pt,1.)).xyz;
  rootNormal=normalize(mat3(skin)*n);
  fibre=normalize(mat3(skin)*(axis+n*(curl*(3.4-5.48*t))));
  vec4 view=viewMatrix*vec4(worldPos,1.);
  vec4 clip=projectionMatrix*view;
  vec3 dir=mat3(viewMatrix)*fibre;
  vec2 line=dir.xy;
  if(!isOrthographic)line-=dir.z*view.xy/min(view.z,-.001);
  vec2 across=vec2(-line.y,line.x)*inversesqrt(max(dot(line,line),.000001));
  float pixels=.0005*res.y*projectionMatrix[1][1]*length(skin[1].xyz)/(unitScale*max(.001,clip.w));
  float width=follicle.w*pixels*(1.-.94*t*t);
  float radius=.5*width+.78;
  float fade=smoothstep(.28,1.12,pixels)*(1.-smoothstep(1.12,2.15,length(view.xyz)));
  // Fade the end of the shuffled prefix to zero before shortening it.
  fade*=smoothstep(0.,64.,strandBudget-float(gl_VertexID/6));
  gl_Position=clip;
  gl_Position.xy+=across*edge*radius*2.*clip.w/res;
  coverage=vec4(edge*radius,width,fade*(1.-.78*t*t*t),growth.w);
}`
const fibreFragment=`
uniform vec3 actorAmbient,actorRadiance,actorDirection,solar,sunTint;
uniform sampler2D weather;
varying vec4 coverage;
varying vec3 fibre,worldPos,rootNormal;
${keyVisibility}
void main(){
  float r=coverage.y*.5;
  float alpha=coverage.z*min(.9,1.97*r)*(1.-smoothstep(max(0.,r-.54),r+.77,abs(coverage.x)));
  vec3 t=normalize(fibre),n=normalize(rootNormal),v=normalize(cameraPosition-worldPos);
  float dye=fract(coverage.w);
  vec3 base=coverage.w>1.?mix(vec3(.175,.084,.035),vec3(.79,.556,.31),dye)
                         :mix(vec3(.041,.018,.008),vec3(.286,.16,.072),dye*dye);
  float visible=lightAt(worldPos)*texture2D(weather,(worldPos.xz-worldPos.y*vec2(-.52,-1.)/.322)/5600.+.5).r;
  vec2 tl=vec2(dot(t,actorDirection),dot(t,solar));
  vec2 h=tl+dot(t,v)-.075;
  vec2 hemi=clamp(.28+.72*vec2(dot(n,actorDirection),dot(n,solar)),0.,1.);
  vec2 diffuse=hemi*(1.-.63*tl*tl);
  vec2 glint=hemi*exp2(-19.*h*h)*(.041+.104*dye);
  vec3 key=sunTint*vec3(7.85,8.58,8.39)*visible;
  vec3 light=base*(actorAmbient+actorRadiance*diffuse.x+key*diffuse.y);
  light+=glint.x*actorRadiance+glint.y*key;
  gl_FragColor=vec4(light*.31831,alpha*(coverage.w>1.?.96:.84));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`

export function attachGroom(mesh,female,U,pose,faceUniforms,faceMotion){
  const light=mesh.material.userData.incident
  const {res,solar,sunTint,weather,smat,priorMatrix,shadowPair,shadowTex}=U
  const geometry=fibreGeometry(mesh,female)
  const strandBudget={value:geometry.index.count/12+64}
  const material=new T.ShaderMaterial({
    uniforms:{...pose,strandBudget,res,solar,sunTint,weather,smat,priorMatrix,shadowPair,shadowTex,
      actorAmbient:{value:light?.fill},actorRadiance:{value:light?.local},actorDirection:{value:light?.axis}},
    defines:{RAISED_FIBRE:1},
    vertexShader:faceUniforms+fibreVertex.replace('#include <guest_face>',faceMotion),
    fragmentShader:fibreFragment,transparent:true,side:T.DoubleSide,forceSinglePass:true,depthWrite:false
  })
  const strands=new T.SkinnedMesh(geometry,material)
  strands.name=female?'Brow and flyaway fibres':'Facial hair'
  strands.bind(mesh.skeleton,mesh.bindMatrix)
  strands.frustumCulled=false
  // The position attribute is packed in bind millimetres. Supply a sort
  // centre explicitly so Three never tries to skin that packed data on CPU.
  strands.boundingSphere=new T.Sphere(mesh.skeleton.bones.find(b=>b.name==='Head').getWorldPosition(new T.Vector3()),.36)
  mesh.parent.worldToLocal(strands.boundingSphere.center)
  // A sibling shares the palette without being included in the guest
  // shadow caster, which renders only the main mesh and the held props.
  mesh.parent.add(strands)
  mesh.userData.fibres=strands
}

// Cull by projected density as well as distance. A phone sees fewer
// raised fibres at the same distance, with the filtered coat underneath.
const groomBounds=new T.Sphere(new T.Vector3(),.36)
export function updateGroom(strands,eye,camera,frustum,height){
  groomBounds.center.copy(eye)
  const d=eye.distanceTo(camera.position)
  if(d>=2.36 || !frustum.intersectsSphere(groomBounds)){
    strands.visible=false
    return
  }
  const pixels=.00046*height*camera.projectionMatrix.elements[5]/Math.max(.1,d)
  const fraction=T.MathUtils.smoothstep(pixels,.38,2.18)
  const count=strands.geometry.index.count/12
  const budget=(count+64)*fraction
  strands.material.uniforms.strandBudget.value=budget
  strands.geometry.setDrawRange(0,12*Math.min(count,Math.ceil(budget)))
  strands.visible=budget>0
}
