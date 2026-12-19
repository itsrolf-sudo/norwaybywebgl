import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {mouthShapes} from './mouth-shapes.js'

function bytes(encoded){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded)
  const text=atob(encoded), data=new Uint8Array(text.length)
  for(let j=0;j<text.length;j++)data[j]=text.charCodeAt(j)
  return data
}

// Append the precomputed split lip seam and recessed anatomy once, before
// uploading the GLB. Shadow and distance LODs retain their original indices
// and share these attributes. All surfaces use one skinned draw call.
export function openLips(mesh,i){
  const geometry=mesh.geometry, attrs=geometry.attributes
  const {first,start,baseCount,extra,size,line,changes,streams,indices}=mouthShapes[i]
  if(first!==attrs.position.count)throw Error('Rebuild guest mouth shapes for this model')
  for(const [name,stream] of Object.entries(streams)){
    const attr=attrs[name]
    const src=attr.isInterleavedBufferAttribute?attr.data:attr
    const stride=src.stride||attr.itemSize
    const data=new src.array.constructor((first+extra)*stride)
    data.set(src.array)
    const offset=src.array.byteLength
    MeshoptDecoder.decodeVertexBuffer(new Uint8Array(data.buffer,offset),extra,
      stride*data.BYTES_PER_ELEMENT,bytes(stream))
    const dst=attr.isInterleavedBufferAttribute
      ? new T.InterleavedBufferAttribute(new T.InterleavedBuffer(data,stride),attr.itemSize,attr.offset,attr.normalized)
      : new T.BufferAttribute(data,attr.itemSize,attr.normalized)
    geometry.setAttribute(name,dst)
  }
  const original=geometry.index.array
  const all=new Uint32Array(original.length+size)
  all.set(original)
  for(let j=0;j<changes.length;j+=4){
    const k=changes[j]
    all[k]=changes[j+1]
    all[k+1]=changes[j+2]
    all[k+2]=changes[j+3]
  }
  MeshoptDecoder.decodeIndexBuffer(new Uint8Array(all.buffer,original.byteLength),size,4,bytes(indices))
  geometry.setIndex(new T.BufferAttribute(all,1))
  geometry.setDrawRange(0,baseCount)
  mesh.userData.mouth={geometry,baseCount,line:new T.Vector4(...line),ids:new T.Vector2(first,start),
    hinge:new T.Vector4(),aperture:new T.Vector4(),female:i===1}
}

// Separate the mandible from the lip aperture. Chewing can move the chin
// and lower dentition with both lip borders still in full contact.
export function poseMouth(mesh,voice,meal){
  const data=mesh.userData
  const {hinge,aperture,geometry,baseCount,female}=data.mouth
  const {x:smile,w:detail}=data.expression.value
  const part=data.affect.value.x
  const {x:tongue,y:fv,w:accent}=voice.art
  const {x:jaw,z:round,w:stretch}=voice
  const {y:cheeks,z:lateral,w:frown}=data.muscles
  const press=voice.press.value
  const seal=1-T.MathUtils.smoothstep(press,.48,.8)
  const chew=meal?.cheek||0,load=meal?.pressure||0,swallow=meal?.swallow||0
  const volume=Math.min(1.06,(jaw+part)*(1+.085*accent-.115*frown))
  const breadth=stretch*(1-.48*round)
  const raise=seal*(volume*2.29+1.88*breadth+.82*fv+.54*tongue+.44*cheeks*volume)
  const drop=seal*((female?10:10.6)*volume+1.13*round+2.55*breadth+.64*tongue-.27*fv)
  const radius=24.1+3.55*breadth+1.6*smile-10.8*round-2.3*fv
  aperture.set(raise,Math.max(0,drop),radius,tongue)
  const drive=voice.mandible<0?volume:.4*volume+.6*voice.mandible
  hinge.set((female?.108:.114)*drive+.012*load,
    1.32*lateral+1.38*chew,.76*press+.98*volume+.75*load+.44*round,swallow)
  // Draw the lining and internal surfaces only when they can be seen.
  geometry.drawRange.count=detail>0 && aperture.x+aperture.y>.001?geometry.index.count:baseCount
}

// Drive the scan and its new internal surfaces in the same bind frame.
// hinge = angle, lateral travel, protrusion, swallow. Distances are mm.
export const mouthMotion = `
float vertexId=float(gl_VertexID);
bool rim=vertexId>=mouthIds.x;
if(vertexId>=mouthIds.y) oral=vec2(floor(uv.x*10.+.5),uv.y);
float id=oral.x;
bool mandible=id==5. || id==7. || id==8.;
float angle=hinge.x*detail;
float c=1.-.5*angle*angle;
mat2 rotation=mat2(c,angle,-angle,c);
vec2 lever=q.yz-vec2(faceRig.y,-faceRig.z);
vec3 jaw=vec3(.001*hinge.y*detail,rotation*lever-lever+vec2(0.,hinge.z*.001*detail));
if(id>2.5){
  if(mandible){
    faceDelta+=jaw;
    objectNormal.yz=rotation*objectNormal.yz;
    if(id==8.){
      // Lift just the blade to the alveolar ridge for L, T, D and N.
      float blade=smoothstep(-31.,-16.,faceMM.z);
      float rise=aperture.w*(.0055+.078*angle);
      faceDelta.y+=detail*(rise*blade+.0014*hinge.w-.48*jaw.y*(1.-aperture.w));
      faceDelta.z+=detail*(.00088*blade*aperture.w-.0019*speech.z);
      objectNormal.yz=normalize(objectNormal.yz+vec2(0.,-rise*blade*67.))*
                      length(objectNormal.yz);
    }
  }
}else{
  float width=x/faceRig.x;
  float seam=q.y-.001*(lipLine.x+lipLine.y*smoothstep(.08,.46,width)
                     +lipLine.z*smoothstep(.42,1.15,width));
  float upper=rim ? (id>0. ? 2.-id : 1.-mod(vertexId-mouthIds.x,2.)) : step(0.,seam);
  float edge=rim?0.:abs(seam);
  float lip=(1.-smoothstep(.64,1.17,width))*(1.-smoothstep(.003,.018,edge));
  float corner=smoothstep(.34,.94,width)*(1.-smoothstep(.004,.024,edge));
  float cheek=smoothstep(.012,.034,x)*(1.-smoothstep(.009,.036,abs(q.y-.017)));
  float chin=(1.-smoothstep(-.013,.002,seam))*smoothstep(-.088,-.047,q.y)
    *(1.-smoothstep(.92,1.79,width));
  vec3 shift=jaw*chin*front;
  objectNormal.yz=mix(objectNormal.yz,rotation*objectNormal.yz,chin*front);
  float r=clamp(1000.*x/aperture.z,0.,1.);
  float curve=(1.-r*r)*(1.-smoothstep(.79,1.,r));
  float side=sign(q.x);
  float degree=mix(-aperture.y,aperture.x,upper)*curve;
  float roundLip=speech.z*(1.-.57*press);
  float stretch=speech.w*(1.-.47*roundLip);
  float lift=muscles.y+.16*muscles.x*side;
  // The red border rolls outward as the jaw opens. The transition to
  // cheek skin is continuous even with the lips sealed during a chew.
  float margin=1.-smoothstep(.002,.020,edge);
  float closure=margin*(1.-smoothstep(.72,1.4,width));
  shift.y=mix(shift.y,front*.001*degree,closure);
  shift.x*=1.-.82*closure;
  shift.z*=1.-closure;
  shift.x+=front*(q.x*lip*(.119*stretch-.204*roundLip)+
          corner*q.x*(.045*smile-.014*muscles.w)+.00043*lip*muscles.x);
  shift.y+=front*(corner*(.00255*smile+.0012*stretch+.00057*lift+
          .00045*side*muscles.x)+cheek*(.00126*smile+.00116*lift+.0006*stretch));
  shift.z+=front*cheek*(.00076*speech.y+.00093*lift+
          .00112*side*muscles.z*(.39+press));
  float roll=1.-smoothstep(.0,.007,abs(edge-.004));
  shift.z+=front*lip*(.00445*roundLip-.0011*stretch+.00075*press+.0008*roll
        +.00044*speech.x-.00235*(1.-upper)*articulation.y*curve*(1.-smoothstep(.48,.8,press)));
  shift.y-=front*lip*clamp(seam,-.005,.005)*(.26*press+.31*affect.y);
  if(id>0.){
    // Thin strip of mucosa folds back into the cavity on either side.
    shift.z-=oral.y*.0115;
    shift.y+=oral.y*(upper-.5)*.009*curve;
  }else{
    crease=lip*(1.-smoothstep(.0003,.0037,edge))*(.22+.33*press);
  }
  faceDelta+=shift;
}
`

export const mouthMaterial = `
if(lipLine.w>0. && eyeDetail>0. && abs(faceMM.x)<38. && abs(faceMM.y)<32. && faceMM.z>-55.){
  float width=abs(faceMM.x)/lipLine.w;
  float seam=faceMM.y-lipLine.x-lipLine.y*smoothstep(.08,.46,width)
                        -lipLine.z*smoothstep(.42,1.15,width);
  float id=floor(oral.x+.5);
  if(id>.5){
    // Recess and lip occlusion modulate both indirect and direct light.
    // Keep the specular response in the guest's normal lighting pass.
    normal=normalize(vNormal);
    float shade=oral.y;
    float depth=max(0.,-faceMM.z-.029*faceMM.x*faceMM.x);
    float gap=aperture.x+aperture.y;
    float corners=1.-smoothstep(.37,1.06,abs(faceMM.x)/aperture.z);
    float access=(.31+.69*corners)*(.29+.71*smoothstep(.6,7.,gap));
    vec3 tissue=vec3(.061,.008,.008);
    float rough=.53;
    if(id<=3.){
      tissue=mix(vec3(.167,.035,.032),vec3(.04,.006,.006),smoothstep(.0,.75,shade));
      access*=.74;
    }else if(id<=5.){
      tissue=vec3(.32,.074,.065)*shade;
    }else if(id<=7.){
      // Enamel gets cooler near the thin incisal edge and warmer
      // towards the root. Tight contact shadows separate the crowns.
      float incisal=1.-smoothstep(1.,5.,abs(faceMM.y+2.4));
      tissue=mix(vec3(.57,.437,.307),vec3(.674,.602,.517),incisal)*shade;
      access*=(id==6.?.76:.53)*(.54+.46*corners);
      rough=.31+.12*(1.-shade);
    }else{
      float grain=sin(faceMM.x*11.3)*sin(faceMM.z*13.2);
      tissue=vec3(.283,.052,.047)*shade*(1.+.044*grain);
      rough=.39;
    }
    float ao=access*exp(-.052*max(0.,depth-8.));
    material.diffuseColor=tissue*ao;
    material.specularColor=vec3(.026*ao);
    material.roughness=rough;
  }else if(abs(seam)<11. && width<1.03 && faceMM.z>-27.){
    float edge=abs(seam);
    float bow=.95*smoothstep(.04,.29,width)*(1.-smoothstep(.3,.6,width));
    float band=(seam>0.?5.25+bow:7.26)*(1.-width*width);
    float lip=eyeDetail*(1.-smoothstep(band*.42,band+1.6,edge))*(1.-smoothstep(.77,1.03,width));
    float wet=lip*(1.-smoothstep(.45,4.2,edge));
    float furrow=sin(faceMM.x*6.3+.5*seam+sin(faceMM.x*1.86))*
                (1.-smoothstep(.25,.95,pixelWidth))*lip;
    material.diffuseColor*=mix(vec3(1.),vec3(1.022,.81,.827),lip);
    material.diffuseColor*=1.+.024*furrow;
    material.roughness=mix(material.roughness,.45+.026*furrow-.124*wet,lip);
    material.specularColor+=vec3(.0075*wet);
    vec3 direction=vec3(.048*furrow,.18*clamp(seam*.27,-1.,1.),0.);
    normal=normalize(normal+mat3(viewMatrix)*headAxes*direction*lip);
  }
}
`
