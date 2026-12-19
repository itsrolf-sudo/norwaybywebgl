import * as T from 'three'

// Bind-space millimetres. Bake short fibres into the skin's material so
// even a lip seam or a split UV island has just one deformation and depth.
function bakeSkin(){
  let seed=624139
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)/4294967296
  const jitter=()=>rand()+rand()-1
  const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)}
  // R is melanin coverage. G is the lighter, raised edge of the shaft.
  // Deposit a curved stroke with fractional coverage and a tapered tip.
  const fibres=new Uint8ClampedArray(1024*512*2)
  function deposit(k,w,light){
    fibres[k]+=(255-fibres[k])*w
    fibres[k+1]=Math.max(fibres[k+1],w*light)
  }
  function strand(x,y,dx,dy,curl,density){
    const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*1.25)
    const gloss=28+rand()**1.5*151
    for(let j=0;j<=n;j++){
      const t=j/n,b=curl*t*(1-t)
      const u=x+t*dx-dy*b,v=y+t*dy+dx*b
      const k=2*((u|0)+1024*(v|0))
      const a=u-(u|0),h=v-(v|0)
      const w=density*(1-t*t)*(.61+.39*Math.min(1,5*t))
      deposit(k,w*(1-a)*(1-h),gloss)
      deposit(k+2,w*a*(1-h),gloss)
      deposit(k+2048,w*(1-a)*h,gloss)
      deposit(k+2050,w*a*h,gloss)
    }
  }
  // Leave the centre of the upper beard chart free for the brow strips.
  // Each brow has its own apex and tail, measured on the female scan.
  for(const side of [-1,1]){
    for(let j=0;j<270;j++){
      const t=rand(),root=rand()
      const x=13.6+37.5*t+jitter()*1.8
      const inner=1-smooth(0,.28,t)
      const height=82.7+6.45*Math.sin(1.87*t)+side*(1.28*t-.62)
      const y=height+(root-.5)*(6.5-3.9*t)+jitter()*1.24
      const sweep=(2.9+rand()*4.25)*(1-inner*.56)
      const rise=inner*3+(1-root)*4.2-1.1-1.59*t*t+jitter()*.84
      strand(512+side*x*5.25,413+(y-86)*6,side*sweep*5.25,rise*6,
        side*(.31+jitter()*.34),(.34+.50*rand())*(1-.67*t*t))
    }
    // Arclength around the cheek, then down under the mandible. Growth
    // turns from vertical at the temple to a diagonal along the jaw.
    function hair(x,y,dx,dy,density){
      strand(512+side*x*3.02,228+y*3.15,side*dx*3.02,dy*3.15,
        side*(jitter()*.42+.13),density*(.39+.58*rand()))
    }
    for(let j=0;j<16000;j++){
      const x=rand()*163,y=rand()*145-61
      const base=3+.00186*(x-45)*(x-45)+6*smooth(68,127,x)
      const top=base+52*smooth(105,145,x)+side*1.5
      const line=-56+.0015*x*x
      const edge=smooth(-10,14,top-y+2.8*Math.sin(x*.21+side))*smooth(-8,11,y-line)
      const temple=1-smooth(150,161,x+.1*y)
      const chin=smooth(8,25,-y)*(1-smooth(9,34,x))
      const cheek=smooth(26,43,x)*smooth(-15,6,x*.86-y-32)
      const density=Math.max(cheek,chin,smooth(0,21,x-10)*smooth(6,26,-y))
      if(rand()>edge*temple*density*(.86+.12*Math.sin(x*.24+y*.31)))continue
      const length=1.9+rand()*3.85+smooth(28,66,y)*5.5
      const lean=.56*Math.sin(x*.036)-.16+jitter()*.46
      hair(x,y,lean*length,-length,.62+.35*smooth(24,62,y))
    }
    // Moustache fans away from the philtrum. Keep the wet lip clear.
    for(let j=0;j<405;j++){
      const t=rand(),x=.15+33*t+jitter()*2.6
      const y=8+rand()*9.9-10.9*t*t+jitter()*2
      const length=Math.min(y-5.1+10*t*t,2.4+rand()*3.5)
      if(length>.8)hair(x,y,1.12+2.3*t+jitter()*1.66,-length,.38+.27*rand())
    }
  }
  // Break up the transition between shaved cheek and fuller beard.
  // Keep the short, sparse outer hairs clear of the mouth and upper chart.
  for(const side of [-1,1])for(let j=0;j<740;j++){
    const x=39+rand()*96
    const y=.00186*(x-45)**2+6*smooth(68,127,x)+jitter()*13
    const n=.58+rand()*1.67
    strand(512+side*x*3.02,228+y*3.15,side*n*(.4+jitter()*1.6),-n*3,
      .16*jitter(),.12+rand()*.36)
  }
  // Seamless 18 mm patch. Pack the surface gradient, pore depth and a
  // slower change in pigmentation into one linearly filtered fetch.
  const relief=new Float32Array(128*128)
  const patch=new Uint8ClampedArray(relief.length*4)
  const index=(x,y)=>(x&127)+((y&127)<<7)
  for(let k=0;k<relief.length;k++)relief[k]=.18*jitter()
  for(let j=0;j<930;j++){
    const x=128*rand(),y=128*rand(),scale=.35+rand()*1.33
    for(let v=(y|0)-2;v<=(y|0)+2;v++)for(let u=(x|0)-2;u<=(x|0)+2;u++){
      const r=((x-u)**2+(y-v)**2*.72)/scale
      if(r<3)relief[index(u,v)]+=(r-1)*(1-r/3)**2
    }
  }
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const k=index(x,y)
    patch[k*4]=128+105*(relief[index(x-1,y)]-relief[index(x+1,y)])
    patch[k*4+1]=128+105*(relief[index(x,y-1)]-relief[index(x,y+1)])
    patch[k*4+2]=152+111*relief[k]
    patch[k*4+2]+=12*Math.sin(.147262*x+.8*Math.sin(.19635*y))*Math.sin(.19635*y-.098175*x)
  }
  // Alpha holds a tile of shafts and softer groups of neighbouring fibres.
  // Sample on the cross-lock axis. Slow meandering breaks up parallel lines.
  const dye=Float32Array.from({length:128},jitter)
  const tuft=Float32Array.from({length:16},jitter)
  for(let y=0;y<128;y++)for(let x=0;x<128;x++){
    const t=y*Math.PI/64
    const d=x+1.17*Math.sin(t+.098175*x)+.54*Math.sin(2*t+.19635*x)
    const lo=Math.floor(d),f=d-lo
    const shaft=(1-f)*dye[lo&127]+f*dye[(lo+1)&127]
    const v=d/8,a=Math.floor(v),b=v-a
    const group=(1-b)*tuft[a&15]+b*tuft[(a+1)&15]
    patch[4*index(x,y)+3]=128+192*shaft+46*group+7*jitter()
  }
  // Broad anatomical fields vary over centimetres, so a small symmetric
  // lookup suffices. Keep expression and left/right variation in the shader.
  const zones=new Uint8ClampedArray(128*128*4)
  for(let j=0;j<128;j++)for(let i=0;i<128;i++){
    const x=(i+.5)*.75,y=(j+.5)*2-88,k=4*(j*128+i)
    const temple=1-smooth(49,87,x)
    const cheek=temple*smooth(13,38,x)*(1-smooth(5,32,Math.abs(y-34)))
    const nose=(1-smooth(7,22,x))*(1-smooth(10,32,Math.abs(y-36)))
    const ear=smooth(70,84,x)*smooth(-5,27,y)*(1-smooth(55,89,y))
    const lid=1-smooth(6,16,Math.abs(y-67.5)+.34*Math.abs(x-36.5))
    const ridge=temple*(1-smooth(6,15,Math.abs(y-86)))*(1-smooth(20,33,Math.abs(x-36.5)))
    const forehead=1-smooth(9,30,Math.abs(y-108))
    const flush=.64*cheek+.61*nose+.43*lid+.8*ear
    zones[k]=255*flush
    zones[k+1]=255*(.555-.163*nose-.077*forehead-.084*lid+.038*cheek)
    zones[k+2]=255*ridge
    zones[k+3]=255*(1-lid)
  }
  // Pack sparse pigmentation below the brow band in the otherwise
  // unused part of B. The shader offsets the two cheeks independently.
  for(let j=0;j<156;j++){
    const x=5+rand()*87,y=55+rand()*15
    const strength=15+rand()*77
    for(let a=Math.floor(x)-1;a<=x+1;a++)for(let b=Math.floor(y);b<=y+1;b++){
      const r=(a-x)**2+2.1*(b-y)**2
      if(r<1.7)zones[4*(a+128*b)+2]+=strength*(1.-r/1.7)
    }
  }
  return {fibres,patch,zones}
}

// Start alongside the first GLB fetch. Transfer the buffers once, then
// retire the worker. A restart reuses the same maps and WebGL textures.
let pending
function generate(){
  if(typeof Worker==='undefined')return bakeSkin()
  return new Promise(resolve=>{
    let worker,url
    function finish(result){
      worker?.terminate()
      if(url)URL.revokeObjectURL(url)
      resolve(result||bakeSkin())
    }
    try{
      const body='const m=('+bakeSkin.toString()+')();postMessage(m,[m.fibres.buffer,m.patch.buffer,m.zones.buffer])'
      url=URL.createObjectURL(new Blob([body],{type:'text/javascript'}))
      worker=new Worker(url)
      worker.onmessage=e=>finish(e.data)
      worker.onerror=e=>{e.preventDefault();finish()}
    }catch{finish()}
  })
}
export function facialMaps(){
  if(!pending)pending=Promise.resolve(generate()).then(({fibres,patch,zones})=>{
    function texture(bytes,w,h,format){
      const tex=new T.DataTexture(new Uint8Array(bytes.buffer),w,h,format)
      tex.wrapS=tex.wrapT=T.RepeatWrapping
      tex.generateMipmaps=true
      tex.minFilter=T.LinearMipmapLinearFilter
      tex.magFilter=T.LinearFilter
      tex.needsUpdate=true
      return tex
    }
    const regions=texture(zones,128,128,T.RGBAFormat)
    regions.wrapS=regions.wrapT=T.ClampToEdgeWrapping
    return {fibres:texture(fibres,1024,512,T.RGFormat),
      patch:texture(patch,128,128,T.RGBAFormat),regions}
  })
  return pending
}

// Sample in the rest frame before the eye and mouth materials. Pores
// roll out first, then the individual fibres, then the broad undertones.
export const skinMaterial=`
// Scalar strand variation comes from the same filtered patch as the pores.
// Mip choice uses transverse spacing in pixels, not camera distance alone.
float scalp=0., sheen=0., fuzz=0., transmission=0.;
vec3 fibreAxis=vec3(0.);
#ifdef GUEST_GROOM
float fibrePixel=fwidth(strandFrame.w);
float profile=length(strandFrame.xyz);
float range2=dot(vViewPosition,vViewPosition);
if(profile>.01 && eyeDetail>0. && range2<49.){
  float female=step(17.,lids.x);
  float nearField=eyeDetail*(1.-smoothstep(12.,49.,range2));
  scalp=nearField*smoothstep(.05,.91,profile);
  fibreAxis=strandFrame.xyz/profile;
  // Carry a second comb direction across the triangle boundaries of
  // the swept updo. These fields are in scan millimetres, so neither
  // the reflected streaks nor the pigment swim when the locks move.
  float pitch=strandFrame.w-256.;
  float along=dot(faceMM,vec3(.003,.006,.004));
  float band=pitch;
  float sweep=0.;
  if(female>.5){
    float r=abs(faceMM.x),y=faceMM.y,z=-faceMM.z;
    // Angular distance over the crown becomes a horizontal fan at the
    // temples. Keep its radius finite below the bun and around the part.
    float rise=y-73.;
    float crown=71.*(rise-r)*inversesqrt(r*r+rise*rise+100.);
    crown-=.0023*(z-106.)*(z-106.)+.068*faceMM.x;
    float wrap=.72*(z-249.)-.56*(y-153.)-.0035*faceMM.x*faceMM.x;
    float bun=smoothstep(179.,217.,z+.24*(y-144.))*smoothstep(89.,144.,y);
    float bangs=(1.-smoothstep(36.,88.,z))*(1.-smoothstep(151.,182.,y));
    band=mix(crown,wrap,bun);
    along=.006*y-.005*z+.002*faceMM.x;
    sweep=1.-bangs;
    float edge=138.-.0067*r*r+3.*smoothstep(6.,24.,r);
    float hairline=(1.-smoothstep(33.,54.,z))*(1.-smoothstep(36.,60.,r));
    scalp*=1.-hairline*(1.-smoothstep(edge-3.,edge+6.,y));
  }
  // Filter across each comb independently. Blend the two colours,
  // never unrelated phases, at the part, the temples and the tie.
  float width=max(.33*pixelWidth,fibrePixel);
  float fine=textureLod(skinPatch,vec2(pitch*.033,along),max(0.,log2(3.76*width))).a-.5;
  float bandWidth=max(.38*pixelWidth,fwidth(band));
  float layer=textureLod(skinPatch,vec2(.026*band,along*.59+.25),max(0.,log2(3.03*bandWidth))).a-.5;
  float threads=mix((1.-smoothstep(.49,1.9,width))*fine,layer,.77*sweep);
  threads+=.16*layer*(1.-sweep)*(1.-female);
  threads*=1.-.41*smoothstep(174.,230.,-faceMM.z)*female;
  float root=1.-smoothstep(.18,.96,profile);
  vec3 colour=material.diffuseColor;
  vec3 dye=mix(vec3(.18,.084,.036),vec3(.422,.255,.133),female);
  // The scanned locks already contain a baked photographic highlight.
  // Compress that lobe before adding the current incident illumination.
  colour=mix(colour,dye,.13+.26*female);
  colour*=vec3(.89,.856,.813)+vec3(.97,1.08,1.13)*threads-.23*root;
  material.diffuseColor=mix(material.diffuseColor,max(colour,vec3(.002)),scalp);
  vec3 strand=mat3(viewMatrix)*fibreAxis;
  vec3 crossFlow=cross(strand,normal);
  normal=normalize(mix(normal,normalize(vNormal),.68*female*scalp)+crossFlow*(.38*scalp*threads));
  material.roughness=mix(material.roughness,.59-.16*threads,scalp);
  material.specularColor=mix(material.specularColor,vec3(.015),scalp);
  sheen=scalp*(.036+.026*female)*(.91+threads);

}
#endif
float tissueWrap=0.;
if(lipLine.w>0. && oral.x<.5 && faceMM.y>-81. && faceMM.y<150. && faceMM.z>-134. && eyeDetail>0. && dot(vViewPosition,vViewPosition)<32.49){
  vec3 p=faceMM;
  float x=abs(p.x);
  float female=step(17.,lids.x);
  float side=sign(p.x);
  float back=max(0.,-p.z-15.);
  float arc=p.x+side*smoothstep(25.,54.,x)*.95*back;
  float u=abs(arc);
  float v=p.y-.43*back*smoothstep(0.,34.,-p.y);
  float detail=eyeDetail*(1.-smoothstep(5.29,32.49,dot(vViewPosition,vViewPosition)));
  // Preserve hair, scarf, oral lining and the lash line. The hue gate
  // also leaves dark scalp hair in front of the temples untouched.
  float face=(1.-smoothstep(118.,147.,p.y))*smoothstep(-80.,-53.,v)*
    (1.-smoothstep(110.,135.,-p.z))*(1.-smoothstep(76.,92.,x));
  vec3 base=material.diffuseColor;
  float skin=(1.-scalp)*detail*face*smoothstep(.047,.21,base.r)*
    smoothstep(.008,.095,base.r-base.b);
  // Register the same feathered undercoat with the wider male brow.
  // This agrees with the two scans sampled in bake-fibres.mjs.
  float browArc=mix(.86*p.x,arc,female);
  float brow=smoothstep(73.,79.,p.y)*(1.-smoothstep(92.,98.,p.y))*
    (1.-smoothstep(51.,58.,abs(browArc)))*smoothstep(-44.,-33.,p.z);
  float beard=(1.-female)*smoothstep(-71.,-61.,v)*(1.-smoothstep(158.,166.,u))*
    (1.-smoothstep(25.,34.,v-53.*smoothstep(105.,135.,u)));
  float hair=max(brow,beard)*detail*(1.-scalp);
  if(skin+hair>.001 && detail>0.){
    float midFace=1.-smoothstep(7.,20.,abs(p.y-35.));
    vec2 asym=midFace*vec2(3.9*side+2.*female,2.7*side-2.*female);
    vec4 zone=textureLod(skinRegions,(vec2(x,p.y+88.)+asym)/vec2(96.,256.),0.);
    float ridge=zone.b*smoothstep(55.,69.,p.y);
    float flush=zone.r;
    float rough=zone.g;
    // Suppress split tangent highlights along the scanned brow ridge.
    normal=normalize(mix(normal,normalize(vNormal),detail*.68*ridge));
    float forehead=1.-smoothstep(9.,30.,abs(p.y-108.));
    vec3 shade=vec3(1.)+vec3(.071,-.157,-.138)*flush+vec3(.003,.012,.033)*forehead;
    vec2 slope=vec2(0.);
    float closeUp=1.-smoothstep(.47,1.6,pixelWidth);
    if(closeUp>.0 && skin>.0){
      vec2 uv=vec2(arc*.92+v*.21,v-arc*.18)/18.;
      uv+=.071*sin(vec2(v,arc)*.13);
      vec4 grain=textureLod(skinPatch,uv,max(0.,log2(4.2*pixelWidth)));
      vec2 speck=vec2(grain.b-.54,grain.g-grain.r);
      float fine=closeUp*(.34+.66*zone.a);
      // A second, oblique footprint for irregular capillary colour and
      // oil breakup. Sample a filtered octave of the same pore patch.
      vec4 tissue=textureLod(skinPatch,vec2(uv.y,-uv.x)*.41+.36,1.15);
      float blood=tissue.b-.54;
      slope=((grain.rg-.502)*(.49+.36*flush)+.24*(tissue.gr-.502))*fine;
      shade+=fine*(speck.x*.31+speck.y*vec3(.046,.085,.12)
        +blood*vec3(.13,.44,.52)*(.5+flush));
      rough+=fine*(.21*blood-.14*abs(speck.x));
      float pigment=midFace*zone.b*(1.-smoothstep(.62,1.54,pixelWidth));
      shade-=pigment*vec3(.31,.41,.48);
      rough+=fine*(speck.y*.16-speck.x*.13);
      float smile=max(0.,expression.x+.4*muscles.y+side*.27*nuance.x);
      float fold=u+.53*p.y-35.-.88*smile-.65*side*nuance.z;
      float furrow=(1.-smoothstep(1.,8.,abs(fold)))*smoothstep(-8.,6.,p.y)*
        (1.-smoothstep(15.,29.,p.y))*(.18+.67*smile);
      slope.x+=fine*side*fold*furrow*.045;
      shade*=1.-.13*furrow;
      // Compression beside the nose and on the working side of the jaw.
      float wing=1.-smoothstep(.6,4.8,abs(u-16.+.085*(p.y-25.)));
      float cheek=1.-smoothstep(1.,11.,abs(p.y-25.));
      shade*=1.-.092*wing*cheek;
      slope.x+=fine*side*(wing*cheek*.064+.027*nuance.z*flush);
      // A raised brow compresses skin above it, a smile creases the
      // outer eye. Fade as the lines become smaller than a pixel.
      float browLift=(.15-.091*female)+max(0.,expression.y+side*muscles.x*.51);
      float lines=forehead*(1.-smoothstep(39.,68.,x))*browLift;
      // The inner brow folds inwards when the guest concentrates.
      float effort=clamp(.09-.055*female+muscles.w-.51*expression.y+.23*nuance.y,0.,1.);
      float knit=(1.-smoothstep(4.,19.,abs(p.y-88.)))*effort;
      float crease=x-5.8-.18*(p.y-84.)-.91*side+.55*blood;
      float gather=knit*(1.-smoothstep(.18,2.78,abs(crease)));
      slope.x+=side*fine*crease*gather*.17;
      shade*=1.-.16*gather;
      float crows=smoothstep(47.,57.,x)*(1.-smoothstep(55.,72.,x))*
        (1.-smoothstep(4.,16.,abs(p.y-63.)))*(.15+max(0.,muscles.y+.29*blink));
      float line=sin(.81*p.y+.0017*x*x+grain.b*.51+.29*side+.014*x);
      float fan=sin(1.42*p.y+.049*(x-48.)*(p.y-62.)+.57*grain.b);
      slope.y+=fine*(.065*line*lines+.112*fan*crows);
      vec2 r=vec2(line*line,fan*fan);
      r*=r;
      shade-=fine*dot(r*r,vec2(.078*lines,.13*crows));
    }
    material.diffuseColor*=mix(vec3(1.),shade,skin);
    material.specularColor=mix(material.specularColor,vec3(.031,.029,.028),skin*.8);
    material.roughness=mix(material.roughness,clamp(rough,.39,.72),skin*.79);
    float lip=(1.-smoothstep(4.,11.,abs(v)))*(1.-smoothstep(25.,38.,u));
    float ear=smoothstep(72.,85.,x)*smoothstep(0.,26.,p.y);
    transmission=min(1.,.14+.33*flush+.6*lip+.69*ear);
    fuzz=zone.a*(1.-lip)*(.44+.5*smoothstep(24.,64.,x));
    tissueWrap=skin*(.69+.31*flush)*zone.a;
    if(hair>0.){
      float onBrow=step(beard,brow);
      vec2 uv=mix(vec2(512.+arc*3.02,228.+v*3.15),
        vec2(512.+browArc*5.25,413.+(p.y-86.)*6.),onBrow)/vec2(1024.,512.);
      float lod=max(0.,log2(pixelWidth*mix(2.9,5.25,onBrow)));
      vec2 strand=textureLod(follicles,uv,lod).rg;
      float roots=textureLod(follicles,uv,lod+1.85).r;
      // Resolve close follicles against their local root shadow. At
      // distance this folds into the mip-filtered mean without sharpening.
      float mass=hair*roots;
      float fibre=hair*clamp(strand.r+.43*closeUp*(strand.r-roots),0.,1.);
      float glint=hair*strand.g;
      vec3 tint=mix(vec3(.064,.034,.018),vec3(.108,.053,.024),onBrow);
      vec3 coat=material.diffuseColor;
      // Reduce only the baked pigment on the brow, preserving the
      // surrounding complexion, shading and the asymmetric natural arch.
      float under=onBrow*hair*smoothstep(.025,.43,roots);
      coat=mix(coat,vec3(.414,.221,.139),(.38+.16*female)*under);
      coat*=1.-mass*(.32-.18*onBrow);
      float amber=glint-.24*fibre;
      material.diffuseColor=mix(coat,tint,min(1.,fibre*(1.06-.11*onBrow)))+
        vec3(.28,.158,.071)*glint;
      material.specularColor=mix(material.specularColor,vec3(.018+.056*glint),fibre);
      material.roughness=mix(material.roughness,.56-.19*glint,fibre);
      slope+=vec2(side*(1.-onBrow),onBrow)*(.48*amber+.26*(fibre-mass));
      tissueWrap*=1.-fibre;
      if(fibre>.003){
        vec3 growth=mix(vec3(side*(.46-.004*u),-1.,-.28),vec3(side,.27-.012*u,0.),onBrow);
        fibreAxis=normalize(headAxes*growth);
        sheen=fibre*(.014+.046*strand.g);
      }
    }
    vec3 tangent=vec3(slope.x,slope.y,-side*slope.x*smoothstep(49.,87.,x));
    vec3 bump=mat3(viewMatrix)*(headAxes*tangent);
    normal=normalize(normal+skin*(bump-normal*dot(bump,normal)));
  }
}
// Neck and hands share the pore texture. Use the authored knuckle and
// cuticle normals as the base, without applying flesh tones to a cuff.
#ifdef GUEST_GROOM
if(eyeDetail>0. && range2<20. && (strandFrame.w<-.1 ||
    (faceMM.y< -52. && faceMM.y> -173. && abs(faceMM.x)<85. && faceMM.z> -192.))){
  vec3 base=material.diffuseColor;
  float bare=smoothstep(.06,.22,base.r)*smoothstep(.032,.14,base.r-base.b)*
    smoothstep(.005,.09,base.r-base.g);
  float hand=clamp(-strandFrame.w,0.,1.);
  float neck=(1.-smoothstep(53.,83.,abs(faceMM.x)))*smoothstep(-164.,-112.,faceMM.y)*
    smoothstep(52.,80.,-faceMM.y)*smoothstep(-192.,-137.,faceMM.z);
  float cover=max(hand,neck)*bare*(1.-smoothstep(4.,20.,range2))*(1.-scalp);
  if(cover>.001){
    vec2 uv=vec2(faceMM.x+.56*faceMM.z,faceMM.y-.42*faceMM.z)/18.;
    vec4 grain=textureLod(skinPatch,uv,max(0.,log2(6.*pixelWidth)));
    float pore=grain.b-.54;
    material.diffuseColor*=1.+cover*(vec3(.049,-.037,-.013)+.156*pore);
    material.roughness=mix(material.roughness,.566-.095*pore,cover*.68);
    material.specularColor=mix(material.specularColor,vec3(.029),.75*cover);
    #ifdef USE_NORMALMAP_TANGENTSPACE
      normal=normalize(normal+cover*.34*(tbn*vec3(grain.rg-.502,0.)));
    #endif
    tissueWrap+=.58*cover;
    fuzz+=.58*cover;
    transmission+=.24*hand;
  }
}
#endif
`

// Evaluate against the existing shadowed sky and the actor's local key.
// The warm component has a wider diffusion profile than blue. Transmission
// is restricted to thin tissue and disappears without an incident light.
export const skinWrap=`
if(tissueWrap>0.){
  vec3 n=normal*mat3(viewMatrix);
  vec2 mu=vec2(dot(n,actorDirection),dot(n,solar));
  vec2 band=max(vec2(0.),1.-abs(mu)*1.84);
  vec3 fill=actorRadiance*band.x*band.x+directLight.color*band.y*band.y;
  vec2 rim=max(-mu,vec2(0.));
  vec3 backlight=actorRadiance*rim.x+directLight.color*rim.y;
  vec3 scatter=fill*vec3(.073,.033,.017)+backlight*transmission*vec3(.097,.023,.011);
  float nv=1.-clamp(dot(normal,geometryViewDir),0.,1.);
  vec3 velvet=(actorAmbient+fill)*(.041*nv*nv*nv*fuzz);
  reflectedLight.directDiffuse+=tissueWrap*(material.diffuseColor*scatter-
    .026*reflectedLight.directDiffuse+velvet);
}
if(sheen>0.){
  // Shifted longitudinal reflection on a curved fibre. The secondary
  // wider, pigmented lobe simulates light passing through the hair shaft.
  vec3 axis=fibreAxis;
  vec2 tl=vec2(dot(axis,actorDirection),dot(axis,solar));
  float tv=dot(mat3(viewMatrix)*axis,geometryViewDir);
  vec2 h=tl+tv;
  vec2 primary=h-.089, secondary=h+.242;
  vec2 white=exp2(-21.*primary*primary);
  vec2 tint=exp2(-5.*secondary*secondary);
  vec3 n=normal*mat3(viewMatrix);
  vec2 weight=clamp(.21+.79*vec2(dot(n,actorDirection),dot(n,solar)),0.,1.)*sheen;
  vec3 key=weight.x*actorRadiance, sky=weight.y*directLight.color;
  reflectedLight.directSpecular+=key*white.x+sky*white.y+
    1.52*material.diffuseColor*(key*tint.x+sky*tint.y);
}
`
