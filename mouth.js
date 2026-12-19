import * as T from 'three'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {mouthShapes} from './mouth-shapes.js'

function bytes(encoded){
  if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded)
  const text=atob(encoded), data=new Uint8Array(text.length)
  for(let j=0;j<text.length;j++)data[j]=text.charCodeAt(j)
  return data
}

// Keep off-camera boots and trousers out of a close-up without a second
// draw call. Partition once, using the old index array as scratch. Preserve
// the order within each set, including the appended oral draw range.
function lowerBodyRange(mesh,indices,scratch){
  if(scratch.BYTES_PER_ELEMENT!==4 || !mesh.bindMatrix.equals(new T.Matrix4()) || mesh.bindMode!==T.AttachedBindMode)return
  const {position,skinWeight,skinIndex}=mesh.geometry.attributes
  const shin=(.74-mesh.position.y)/mesh.scale.y, waist=(1.32-mesh.position.y)/mesh.scale.y
  const center=-mesh.position.x/mesh.scale.x, halfWidth=.259/mesh.scale.x
  const groups=[new Map(),new Map()]
  // Classify in the retired index storage before sorting the new stream.
  const group=new Uint8Array(scratch.buffer,scratch.byteOffset,position.count)
  for(let id=0;id<position.count;id++){
    const x=position.getX(id),y=position.getY(id),z=position.getZ(id)
    group[id]=y<shin?0:y<waist && Math.abs(x-center)<halfWidth?1:2
    if(group[id]===2)continue
    const bounds=groups[group[id]]
    for(let j=0;j<4;j++){
      if(!skinWeight.getComponent(id,j))continue
      const joint=skinIndex.getComponent(id,j)
      let box=bounds.get(joint)
      if(!box){
        box={offset:joint*16,x,y,z,right:x,top:y,front:z}
        bounds.set(joint,box)
      }
      box.x=Math.min(box.x,x);box.right=Math.max(box.right,x)
      box.y=Math.min(box.y,y);box.top=Math.max(box.top,y)
      box.z=Math.min(box.z,z);box.front=Math.max(box.front,z)
    }
  }
  // Tag the first index of each triangle in its two unused high bits.
  // A boundary face can only be removed with the higher of its regions.
  const end=scratch.length
  let legs=0,body=0
  for(let k=0;k<end;k+=3){
    const region=Math.max(group[indices[k]],group[indices[k+1]],group[indices[k+2]])
    indices[k]|=region<<30
    if(region===0)legs+=3
    if(region<2)body+=3
  }
  const cursor=[0,legs,body]
  for(let k=0;k<end;k+=3){
    const region=indices[k]>>>30,offset=cursor[region]
    scratch[offset]=indices[k]&0x3fffffff
    scratch[offset+1]=indices[k+1]
    scratch[offset+2]=indices[k+2]
    cursor[region]+=3
  }
  indices.set(scratch)
  const boxes=groups.map(map=>Array.from(map.values()))
  const clip=new T.Matrix4(),high=mesh.geometry
  // A skinned vertex is a convex combination of its joint transforms.
  // Cull only when ALL contributing joint boxes are below the same plane.
  // Use the actual render camera, including mirrors. Depth LODs are separate.
  mesh.onBeforeRender=(_,scene,camera,geometry)=>{
    if(geometry!==high)return
    const e=clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).elements
    const x=e[1]+e[3],y=e[5]+e[7],z=e[9]+e[11],w=e[13]+e[15]
    const m=mesh.skeleton.boneMatrices
    let count=0
    batches: for(let batch=0;batch<2;batch++){
      const rows=boxes[batch]
      for(let j=0;j<rows.length;j++){
        const box=rows[j],k=box.offset
        const a=x*m[k]+y*m[k+1]+z*m[k+2]
        const b=x*m[k+4]+y*m[k+5]+z*m[k+6]
        const c=x*m[k+8]+y*m[k+9]+z*m[k+10]
        const d=x*m[k+12]+y*m[k+13]+z*m[k+14]+w
        if(d+a*(a>0?box.right:box.x)+b*(b>0?box.top:box.y)+c*(c>0?box.front:box.z)>=-.01)break batches
      }
      count=batch?body:legs
    }
    if(count)high.setDrawRange(count,high.drawRange.count-count)
  }
  mesh.onAfterRender=()=>{
    const {start,count}=high.drawRange
    if(start)high.setDrawRange(0,start+count)
  }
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
  // Bind after extending the interleaved streams so the hair, hand and
  // speech layers all reference the same buffers, including distance LODs.
  const {position,normal}=attrs
  if(position.data?.stride===4 && normal.data?.stride===4){
    geometry.setAttribute('scanPosition',new T.InterleavedBufferAttribute(position.data,4,0))
    geometry.setAttribute('scanNormal',new T.InterleavedBufferAttribute(normal.data,4,0,true))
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
  lowerBodyRange(mesh,all,original)
  geometry.setIndex(new T.BufferAttribute(all,1))
  geometry.setDrawRange(0,baseCount)
  mesh.userData.mouth={geometry,baseCount,line:new T.Vector4(...line),ids:new T.Vector2(first,start),
    hinge:new T.Vector4(),aperture:new T.Vector4(),sweep:new T.Vector2(),female:i===1}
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
  const grind=meal?.grind||0,load=meal?.pressure||0,swallow=meal?.swallow||0
  const volume=Math.min(1.06,(jaw+part)*(1+.085*accent-.115*frown))
  // Relax the corners into a rounded vowel or labial closure. Retain
  // cheek lift during a smiling line without stretching the dental seal.
  const freeCorner=(1-press)*(1-.76*fv)*(1-.84*round)
  const breadth=stretch*(1-.48*round)*(1-.59*press)
  // Vowels recruit the upper lip before the inertial mandible peaks.
  // At F/V the inner lower lip meets the incisors, not the upper lip.
  const speech=voice.mandible>=0
  const lick=!speech && meal?.lick ? meal.lick : 0
  data.mouth.sweep?.set(lick,lick?meal.sweep:0)
  const lead=speech?Math.max(-.24,Math.min(.24,jaw-voice.mandible))*Math.min(1,9*jaw):0
  const lift=volume*(female?2.43:2.19)+1.92*breadth+1.13*fv+.54*tongue+.47*cheeks*volume
  // Fricatives narrow the aperture at the incisors. Tongue contact
  // raises the centre while leaving a short channel beside the teeth.
  const dental=1-.34*fv
  const raise=seal*Math.max(0,lift+1.33*lead-.33*round*volume)
  const drop=seal*dental*Math.max(0,(female?10:10.6)*volume+1.13*round+2.55*breadth+
    .64*tongue-.62*fv-1.33*lead)
  const radius=24.1+3.55*breadth+1.6*smile*freeCorner-10.8*round-2.3*fv
  // Keep the chin moving through M/B/P but decouple the closed lips
  // from any residual jaw momentum on a stressed syllable.
  aperture.set(raise,drop,radius,tongue)
  const drive=speech?.31*volume+.69*voice.mandible*(1-.18*fv-.37*press):volume
  hinge.set((female?.108:.114)*drive+.012*load,
    1.19*lateral+1.63*grind,.76*press+.98*volume+.86*load+.44*round-.51*swallow,swallow)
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
      if(lipSweep.x>0.){
        // The existing tongue patch has a rounded leading edge at -15.6 mm.
        // Lift it between the incisors before moving it to the lower lip.
        // Only the central blade moves forward, leaving the dorsum fixed.
        float wing=1.-smoothstep(2.,9.,abs(faceMM.x));
        float tip=wing*smoothstep(-29.,-16.,faceMM.z);
        float path=smoothstep(.03,.44,lipSweep.x)*detail*tip;
        float seam=lipLine.x-.73*aperture.y;
        faceDelta.y=mix(faceDelta.y,.001*(seam-faceMM.y),path);
        faceDelta.z+=.0159*detail*lipSweep.x*tip;
        faceDelta.x+=.0037*detail*lipSweep.y*tip;
      }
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
  // Let the lower cheek ride the mandible behind the mouth corners.
  // Leave both seam edges and the upper lip under the lip solver.
  float masseter=smoothstep(.026,.047,x)*(1.-smoothstep(.048,.067,x))*
    smoothstep(-.069,-.032,q.z)*(1.-smoothstep(-.033,-.004,q.y))*smoothstep(-.08,-.047,q.y);
  float weight=chin*front+.36*detail*masseter*(1.-chin);
  vec3 shift=jaw*weight;
  objectNormal.yz=mix(objectNormal.yz,rotation*objectNormal.yz,weight);
  float r=clamp(1000.*x/aperture.z,0.,1.);
  float curve=(1.-r*r)*(1.-smoothstep(.79,1.,r));
  float side=sign(q.x);
  float degree=mix(-aperture.y,aperture.x,upper)*curve;
  float roundLip=speech.z*(1.-.57*press);
  float stretch=speech.w*(1.-.47*roundLip);
  float lift=muscles.y+.16*muscles.x*side;
  float dimple=side*nuance.x;
  float full=side*nuance.z;
  // Both seam vertices receive identical offsets at closure. The lip
  // border, fuller cheek and mouth corners move on independent arcs.
  // The red border rolls outward as the jaw opens. The transition to
  // cheek skin is continuous even with the lips sealed during a chew.
  float margin=1.-smoothstep(.002,.020,edge);
  float closure=margin*(1.-smoothstep(.72,1.4,width));
  shift.y=mix(shift.y,front*.001*degree,closure);
  shift.x*=1.-.82*closure;
  shift.z*=1.-closure;
  shift.x+=front*(q.x*lip*(.119*stretch-.204*roundLip)+
          corner*q.x*(.056*smile-.014*muscles.w+.023*dimple-.021*nuance.w)+.00043*lip*muscles.x);
  shift.y+=front*(corner*(.00372*smile+.0012*stretch+.0009*lift+.00163*dimple+
          .00045*side*muscles.x)+cheek*(.00172*smile+.00154*lift+.0006*stretch+.00068*full));
  shift.z+=front*cheek*(.00076*speech.y+.00093*lift+
          .00092*side*muscles.z*(.39+press)+.00112*full+.0006*nuance.w);
  // Subtle alternating fullness and a softer nasolabial fold. Release
  // both with the same muscle weights as chewing, sipping and speech.
  float fold=front*(1.-smoothstep(.002,.012,abs(x-.033+.43*q.y)))*
    smoothstep(-.002,.011,q.y)*(1.-smoothstep(.02,.034,q.y));
  float tension=.00071*smile+.00041*lift+.00026*stretch;
  shift.z-=fold*tension;
  // Roll the normal with the cheek as the fold compresses. Hold the
  // paired lip border still so its two sides meet cleanly on closure.
  float rollOff=fold*clamp((x-.033+.43*q.y)*160.,-1.,1.)*tension*126.;
  objectNormal.xy-=vec2(side,.43)*rollOff*(1.-closure);
  shift.x+=side*(.00077*masseter*detail*(muscles.w+full+.49*nuance.w)+.00049*cheek*front*full);
  // A small working-side bulge below the cheekbone, clear of the lip seam.
  shift.z+=masseter*detail*(.00141*max(0.,full)+.00053*nuance.w);
  // The chin pad gathers under a closed lower lip. Release as the
  // aperture opens. This does not move either side of the split seam.
  float padLoad=front*chin*(1.-closure)*(1.-smoothstep(.021,.042,edge))*
    (.6*nuance.w+.27*affect.y+.32*press);
  shift.yz+=padLoad*vec2(.00156,.00094);
  float roll=1.-smoothstep(.0,.007,abs(edge-.004));
  shift.z+=front*lip*(.00445*roundLip-.0011*stretch+.00075*press+.0008*roll
        +.00044*speech.x-.00235*(1.-upper)*articulation.y*curve*(1.-smoothstep(.48,.8,press)));
  float pad=front*lip*roll*(1.-smoothstep(.48,.8,press))*curve;
  shift.z+=pad*((.32+.68*upper)*.00116*roundLip-.00073*upper*stretch);
  if(lipSweep.x>0.){
    float tuck=lipSweep.x*(1.-upper)*curve;
    shift.z-=pad*.00085*tuck;
    shift.x+=lip*front*.00072*lipSweep.y*curve;
  }
  shift.y+=pad*(.00081*upper*stretch+.00097*(1.-upper)*articulation.y);
  shift.y-=front*lip*clamp(seam,-.005,.005)*(.26*press+.31*affect.y+.15*nuance.w);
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
