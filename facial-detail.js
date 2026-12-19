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
    const gloss=45+rand()*125
    for(let j=0;j<=n;j++){
      const t=j/n,b=curl*t*(1-t)
      const u=x+t*dx-dy*b,v=y+t*dy+dx*b
      const k=2*((u|0)+1024*(v|0))
      const a=u-(u|0),h=v-(v|0)
      const w=density*(1-t*t)*(.72+.28*Math.min(1,5*t))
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
      const y=height+(root-.5)*(6.5-3.9*t)+jitter()*.94
      const sweep=(2.9+rand()*4.25)*(1-inner*.56)
      const rise=inner*3+(1-root)*4.2-1.1-1.59*t*t+jitter()*.84
      strand(512+side*x*5.25,413+(y-86)*6,side*sweep*5.25,rise*6,
        side*(.38+jitter()*.32),(.49+.5*rand())*(1-.57*t*t))
    }
    // Arclength around the cheek, then down under the mandible. Growth
    // turns from vertical at the temple to a diagonal along the jaw.
    function hair(x,y,dx,dy,density){
      strand(512+side*x*3.02,228+y*3.15,side*dx*3.02,dy*3.15,
        side*(jitter()*.42+.13),density*(.48+.49*rand()))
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
  // Seamless 16 mm patch. Pack the surface gradient, pore depth and a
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
    patch[k*4+3]=128+55*Math.sin(.147262*x+.8*Math.sin(.19635*y))*Math.sin(.19635*y-.098175*x)+44*jitter()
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
    zones[k+1]=255*(.56-.105*nose-.044*forehead-.063*lid+.035*cheek)
    zones[k+2]=255*ridge
    zones[k+3]=255*(1-lid)
  }
  return {fibres,patch,zones}
}

// Start alongside the first GLB fetch. Transfer the two buffers once, then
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
  float skin=detail*face*smoothstep(.047,.21,base.r)*
    smoothstep(.008,.095,base.r-base.b);
  float brow=female*smoothstep(73.,79.,p.y)*(1.-smoothstep(92.,98.,p.y))*
    (1.-smoothstep(51.,58.,u));
  float beard=(1.-female)*smoothstep(-71.,-61.,v)*(1.-smoothstep(158.,166.,u))*
    (1.-smoothstep(25.,34.,v-53.*smoothstep(105.,135.,u)));
  float hair=max(brow,beard)*detail;
  if(skin+hair>.001 && detail>0.){
    vec4 zone=textureLod(skinRegions,vec2(x/96.,(p.y+88.)/256.),0.);
    float flush=zone.r;
    float rough=zone.g;
    // Suppress split tangent highlights along the scanned brow ridge.
    normal=normalize(mix(normal,normalize(vNormal),detail*.62*zone.b));
    float forehead=1.-smoothstep(9.,30.,abs(p.y-108.));
    vec3 shade=vec3(1.)+vec3(.049,-.077,-.048)*flush+vec3(.003,.012,.033)*forehead;
    vec2 slope=vec2(0.);
    float closeUp=1.-smoothstep(.47,1.6,pixelWidth);
    if(closeUp>.0 && skin>.0){
      vec2 uv=vec2(arc*.92+v*.21,v-arc*.18)/16.;
      vec4 grain=textureLod(skinPatch,uv,max(0.,log2(5.1*pixelWidth)));
      vec2 speck=grain.ba-vec2(.51,.5);
      float fine=closeUp*(.34+.66*zone.a);
      slope=(grain.rg-.502)*(.38+.26*flush)*fine;
      shade+=fine*(speck.x*.128+speck.y*vec3(.057,.085,.092));
      rough+=fine*(speck.y*.12-speck.x*.081);
      // A raised brow compresses skin above it, a smile creases the
      // outer eye. Fade as the lines become smaller than a pixel.
      float browLift=max(0.,expression.y+side*muscles.x*.51);
      float lines=forehead*(1.-smoothstep(49.,87.,x))*browLift;
      float crows=smoothstep(47.,57.,x)*(1.-smoothstep(55.,72.,x))*
        (1.-smoothstep(4.,16.,abs(p.y-63.)))*max(0.,muscles.y);
      float line=sin(.96*p.y+.003*x*x+grain.a*.38);
      float fan=sin(1.87*p.y+.028*(x-48.)*(p.y-62.));
      slope.y+=fine*(.065*line*lines+.112*fan*crows);
      vec2 r=vec2(line*line,fan*fan);
      r*=r;
      shade-=fine*dot(r*r,vec2(.078*lines,.13*crows));
    }
    material.diffuseColor*=mix(vec3(1.),shade,skin);
    material.specularColor=mix(material.specularColor,vec3(.031,.029,.028),skin*.8);
    material.roughness=mix(material.roughness,clamp(rough,.39,.72),skin*.68);
    tissueWrap=skin*(.57+.39*flush)*zone.a;
    if(hair>0.){
      vec2 uv=mix(vec2(512.+arc*3.02,228.+v*3.15),
        vec2(512.+arc*5.25,413.+(p.y-86.)*6.),female)/vec2(1024.,512.);
      float lod=max(0.,log2(pixelWidth*mix(2.9,5.25,female)));
      vec2 strand=textureLod(follicles,uv,lod).rg;
      float roots=textureLod(follicles,uv,lod+1.85).r;
      float fibre=hair*strand.r;
      float occlusion=1.-.37*hair*roots;
      // Chestnut and honey fibres catch the same direct light as skin.
      float glint=hair*strand.y;
      vec3 tint=mix(vec3(.083,.042,.018),vec3(.092,.044,.018),female);
      vec3 coat=material.diffuseColor;
      coat+=female*roots*hair*vec3(.067,.041,.023);
      material.diffuseColor=mix(coat,tint,min(1.,fibre*mix(1.04,1.16,female)))*occlusion+
        vec3(.32,.19,.083)*glint;
      material.specularColor=mix(material.specularColor,vec3(.024+.085*glint),fibre);
      material.roughness=mix(material.roughness,.54-.22*glint,fibre);
      slope+=vec2(side*(1.-female),female)*.37*(glint-.31*fibre);
      tissueWrap*=1.-fibre;
    }
    vec3 tangent=vec3(slope.x,slope.y,-side*slope.x*smoothstep(49.,87.,x));
    vec3 bump=mat3(viewMatrix)*(headAxes*tangent);
    normal=normalize(normal+skin*(bump-normal*dot(bump,normal)));
  }
}
`

// The two incident radiances already include local attenuation and solar
// visibility. Redistribute a little diffuse energy across the terminator.
export const skinWrap=`
if(tissueWrap>0.){
  vec3 n=normal*mat3(viewMatrix);
  float key=dot(n,actorDirection),sun=dot(n,solar);
  vec3 fill=actorRadiance*max(0.,1.-abs(key)*2.2)+
            directLight.color*max(0.,1.-abs(sun)*2.2);
  reflectedLight.directDiffuse+=tissueWrap*material.diffuseColor*
    vec3(.035,.016,.008)*(fill-.24*reflectedLight.directDiffuse);
}
`
