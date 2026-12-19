// Both shadow projections share one sampler, including on devices with
// only 16 fragment texture units. Never read a tile until it has been cast.
export const keyVisibility = `
uniform mat4 smat,priorMatrix;
uniform highp sampler2DShadow shadowTex;
uniform vec2 shadowPair;
float sampleKey(vec3 uv,float tile){
 float border=max(max(abs(uv.x-.5),abs(uv.y-.5)),abs(uv.z-.5));
 if(border>=.495)return 1.;
 uv.y=(uv.y+tile)*.5;
 float vis=texture(shadowTex,uv-vec3(0,0,.000020));
 return mix(vis,1.,smoothstep(.435,.495,border));
}
float projectedKey(mat4 projection,vec3 p,float tile){
 return sampleKey((projection*vec4(p,1.)).xyz*.5+.5,tile);
}
float lightAt(vec3 p){
 float s=projectedKey(smat,p,shadowPair.x);
 if(shadowPair.y>=1.)return s;
 return mix(projectedKey(priorMatrix,p,1.-shadowPair.x),s,shadowPair.y);
}
`
export const common = `
precision highp sampler3D;
precision highp sampler2DShadow;
uniform sampler3D noise3;
uniform sampler2D detail,weather,chart;
vec2 atlas(vec2 p){
 vec2 lo=vec2(-2520.,-5930.),hi=vec2(2520.,-1640.);
 vec2 x=clamp(p,lo,hi);
 return .15625+.6875*(x-lo)/(hi-lo)+.15625*(p-x)/mix(vec2(5880.,3870.),vec2(5880.,8640.),step(hi,p))+.5/4096.;
}
uniform float tm,weatherTime,exterior,gradeExterior;
uniform vec2 roomLights;
uniform vec3 solar,eye;
${keyVisibility}
uniform samplerCube envMapLocal;
uniform vec3 sunTint,skyRatio,zenith,horizonLight,afterglow,diskDir,moonDir;
uniform float dusk,sunPower,penumbra;
#define cold (vec3(.154,.195,.333)*skyRatio)
// Fixed weather coordinates keep clouds anchored to the valley, including
// when the sun crosses the horizon. Lighting uses the moving key.
const vec3 cloudAxis=vec3(-.52,.322,-1.);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
// Cloud rays exit at different depths. Never request implicit derivatives
// in divergent loops. The repeating 3D field has exactly one mip level.
float noise(vec3 p){return textureLod(noise3,p,0.).r;}
float hash(vec2 st){return fract(52.982 * fract(dot(st,vec2(.06711056,.00583715))));}
float cloudTransmission(vec2 coord){
 coord/=5600.;
 float edge=smoothstep(.38,.495,max(abs(coord.x),abs(coord.y)));
 return mix(textureLod(weather,coord+.5,0.).r,.4,edge);
}
float sunlit(vec3 p){
 return cloudTransmission(p.xz-p.y*cloudAxis.xz/cloudAxis.y);
}
uniform float shadowStep,shadowRise,focusShadow;
// Project the geometric normal onto the two actual texel axes. A
// comparison footprint spans a full texel either way at a cell boundary.
// Only the component along the receiver normal needs a displacement.
float receiverBias(vec3 n){
 vec2 stepSize=vec2(shadowStep,shadowRise);
 vec2 projected=abs((mat3(smat)*n).xy);
 return dot(projected,stepSize*stepSize)*(.5*float(textureSize(shadowTex,0).x));
}
// The close tile occupies the inactive half of the existing comparison
// texture. Keep the two projections' receiver offsets independent.
float surfaceShadow(vec3 p,vec3 n){
 if(dusk>=.36 && dusk<.56)return 1.;
 vec3 delta=p-eye;
 float d2=dot(delta,delta);
 vec3 tangent=cross(n,solar);
 float weight=0.,fine=0.;
 if(focusShadow>0. && d2<256.){
   float cell=1./float(textureSize(shadowTex,0).x);
   vec2 slope=(mat3(priorMatrix)*n).xy*vec2(9.,5.);
   float bias=cell*dot(abs(slope),vec2(18.,10.));
   vec3 uv=(priorMatrix*vec4(p+n*bias,1.)).xyz*.5+.5;
   vec2 edge=abs(uv.xy-.5);
   weight=focusShadow*(1.-smoothstep(.33,.476,max(edge.x,edge.y)))
                     *(1.-smoothstep(100.,256.,d2));
   if(weight>0.){
     uv.y=(uv.y+1.-shadowPair.x)*.5;
     uv.z-=.000019;
     // Probe along the light ray above the surface. Nearby blockers keep
     // sharp contact. Use a wider footprint for branches and window mullions.
     float blocker=1.-texture(shadowTex,uv-vec3(0.,0.,.00298));
     // A narrow contact footprint widens for high branches and rakes
     // across the snow as the sun lowers. Never exceed the tile guard.
     float radius=cell*(.57+.49*blocker+.105*penumbra);
     // Rotate an isotropic disk onto the geometric receiver plane in
     // light space. This has no tangent-axis switch or singularity on
     // upward-facing normals. Project its depth along with each tap.
     float facing=dot(n,solar);
     if(facing<0.)slope=-slope;
     vec2 u=vec2(11.8,6.1),v=vec2(-6.1,11.8);
     vec2 depth=vec2(dot(u,slope),dot(v,slope));
     vec2 tilt=slope/(1.+abs(facing));
     vec3 scale=radius*vec3(1./18.,1./20.,1./116.);
     vec3 a=vec3(u-tilt*depth.x,depth.x)*scale;
     vec3 b=vec3(v-tilt*depth.y,depth.y)*scale;
     fine=.25*(texture(shadowTex,uv+a)+texture(shadowTex,uv-a)
              +texture(shadowTex,uv+b)+texture(shadowTex,uv-b));
     if(weight>=1.)return fine;
   }
 }
 vec3 base=p+n*receiverBias(n);
 float close=1.-smoothstep(16.,81.,d2);
 float fade=max(close,penumbra*(1.-smoothstep(64.,144.,d2)));
 vec3 offset=(tangent+.61*cross(tangent,n))*(shadowStep*(.64+.18*penumbra)*fade);
 float broad=fade<=0.?lightAt(base):.5*(lightAt(base+offset)+lightAt(base-offset));
 return mix(broad,fine,weight);
}
`
const screen =
  common +
  `
varying vec2 st;
uniform mat4 inv;
uniform vec2 res;
uniform sampler2D zbuf,skymap,airmap,hdr,frame,blurTex,halo;
uniform int passID;
uniform float expGain;
// Independent of world translation and far-plane inverse depth precision.
uniform mat3 viewRay;
vec3 ray(vec2 xy){return normalize(viewRay*vec3(xy*2.-1.,-1.));}
// Decorrelate neighbouring 2x2 blocks without a repeating screen grid.
// Use one of four strata per pixel and keep the seed fixed across frames.
float marchJitter(){
 uvec2 px=uvec2(gl_FragCoord.xy);
 uvec2 block=px>>1u;
 uint h=(block.x*0x9e3779b9u)^(block.y*0x85ebca6bu);
 h=(h^(h>>16u))*0x7feb352du;
 h^=h>>15u;
 uint stratum=((px.x&1u)+2u*(px.y&1u))^(h&3u);
 return .25*(float(stratum)+float((h>>2u)&65535u)/65536.);
}
float range(vec2 uv){
 float z=texture(zbuf,uv).r;
 return min(16000.,.055/(1.0000033333-z));
}
vec3 project(vec2 uv){
 vec4 a=inv*vec4(uv*2.-1.,texture(zbuf,uv).r*2.-1.,1.);
 return a.xyz/a.w;
}
`
const layer = `
// Weather cells projected along the solar vector onto the horizontal datum.
float gap(vec2 g,vec2 center,vec2 extent,float shear){
 vec2 v=g-center;v.x-=v.y*shear;
 return 1.-smoothstep(.376,1.196,length(v/extent));
}
float broken(vec2 g){
 g-=vec2(53.*sin(weatherTime*.025),weatherTime*.57);
 vec2 bend=vec2(noise(vec3(g*.00083,weatherTime*.0032)),noise(vec3(g*.0014,weatherTime*.0014)));
 g+=vec2(149.,268.)*(bend-.5);
 float a=gap(g,vec2(-431.,-604.),vec2(89.,362.),.43);
 a=max(a,gap(g,vec2(-176.,-699.),vec2(83.,465.),.07));
 a=max(a,gap(g,vec2(22.,-416.),vec2(47.,228.),-.16));
 a=max(a,gap(g,vec2(-139.,-1244.),vec2(76.,320.),.12));
 a=max(a,gap(g,vec2(-516.,-1410.),vec2(108.,584.),.23));
 a=max(a,gap(g,vec2(-873.,-693.),vec2(164.,239.),.92));
 a=max(a,gap(g,vec2(223.,-287.),vec2(76.,271.),-.22));
 return a;
}
float fringe(vec2 g){
 // The ragged lower deck shears across the main bank.
 vec2 v=(g-vec2(weatherTime*3.9+11.,weatherTime*-.72))*vec2(.00142,.00098);
 float q=noise(vec3(v.x,.439,v.y))+.33*noise(vec3(v.x*3.7,.219,v.y*3.7))+.19*noise(vec3(v.x*7.8,.662,v.y*7.8));
 float fade=smoothstep(11.,101.,length(g));
 return smoothstep(.642,.81,q)*mix(.012,1.,fade)*(1.-broken(g));
}
// Every point on one solar ray has the same projected weather coordinates.
float erosionAt(vec3 p){
 vec2 delta=p.xz-p.y*cloudAxis.xz/cloudAxis.y;
 float aperture=(1.-smoothstep(18.,243.,length((delta-vec2(sin(weatherTime*.043)*48.,.0))*vec2(1.,.62))))*(.799+.201*cos(weatherTime*.081));
 float cut=.388*aperture;
 vec2 margin=vec2(1250.-abs(delta.x),min(50.-delta.y,2230.+delta.y));
 float inside=min(margin.x,margin.y);
 if(inside>0.)cut+=.482*broken(delta)*smoothstep(0.,96.,inside);
 return cut;
}
// Shear with height and rotate the octaves so repeat boundaries do not line up.
// The distant light probes integrate a wider cone and use the mean of
// the finest octave. The field and its sun visibility atlas share this shape.
float cloud(vec3 p,float cut,float detailWeight){
 float height=(p.y-1270.)/352.;
 if(abs(height)>=1.)return 0.;
 vec3 wind=vec3(5.9,-.27,1.62)*weatherTime;
 vec3 u=(p-wind)/2360.;
 u.xz+=height*vec2(.041,-.019);
 float thick=noise(u*vec3(1.,1.36,1.)+vec3(.7,.23,.65));
 float shape=thick-.696-.132*smoothstep(.44,.95,dusk)-.355*height*height-cut;
 if(shape<=-.542)return 0.;
 float envelope=1.-smoothstep(.82,1.,abs(height));
 if(shape>=.143)return envelope;
 vec2 r=mat2(.8,.6,-.6,.8)*u.xz;
 float tuft=noise(vec3(r.x,u.y,r.y)*5.46+vec3(.25,0.,.17));
 float billow=shape+.365*tuft;
 if(billow<=-.202)return 0.;
 if(billow>=.143)return envelope;
 float edge=.5;
 if(detailWeight>0.)edge+=detailWeight*(noise((p.zxy-wind.zxy*1.18)/171.+.075*tuft)-.5);
 return smoothstep(-.044,.133,billow+edge*.148)*envelope;
}
`
export const cloudmap =
  screen +
  layer +
  `
void main(){
 // Integrate at interval midpoints along the same rays as the sky field.
 const float stepY=704./22.;
 vec3 slope=cloudAxis/cloudAxis.y;
 vec3 p=vec3((st.x-.5)*5600.,0.,(st.y-.5)*5600.)+slope*(918.+.5*stepY);
 float opticalDepth=fringe((st-.5)*5600.)*10.2;
 float cut=erosionAt(p);
 // Stop when the remaining transmission rounds to zero in the R8 channel.
 for(int i=0;i<22;i++){
  if(opticalDepth>6.25)break;
  // The oblique stride undersamples the finest 43 m billows. Integrate
  // their mean here to avoid scintillation on the snow as the wind moves.
  opticalDepth+=(.874/25.)*stepY*cloud(p,cut,0.);
  p+=slope*stepY;
 }
 float tr=exp(-opticalDepth);
 gl_FragColor=vec4(tr,cut,0.,1.);
}
`
export const sky =
  screen +
  layer +
  `
uniform int skySteps;
void main(){
 vec3 rd=ray(st);
 vec2 dx=vec2(1.2,1.2)/res;
 float horizonDepth=max(max(texture(zbuf,st+dx).r,texture(zbuf,st-dx).r),
              max(texture(zbuf,st+vec2(dx.x,-dx.y)).r,texture(zbuf,st+vec2(-dx.x,dx.y)).r));
 if(max(horizonDepth,texture(zbuf,st).r)<.99999986){gl_FragColor=vec4(vec3(.32,.275,.37)*skyRatio,0.);return;}
 if(rd.y<0.){gl_FragColor=vec4(horizonLight,0.);return;}
 float mu=length(rd-diskDir);
 float rise=max(.025,rd.y);
 float tMin=(918.-eye.y)/rise,tMax=(1622.-eye.y)/rise;
 float len=(tMax-tMin)/float(skySteps);
 vec3 horizon=horizonLight;
 vec3 base=mix(horizon,zenith,smoothstep(0.,mix(.56,.35,dusk),rd.y));
 // High, wind-stretched ice crystals above the two lower cloud fields.
 vec3 cirrus=rd*vec3(1.72,3.6,1.36)+vec3(-.0014,0.,.00072)*weatherTime;
 float upper=noise(cirrus+vec3(0.,.1,.75))+.32*noise(cirrus*vec3(3.3,5.7,2.3));
 float veil=.48*smoothstep(.59,.94,upper);
 base=mix(base,mix(vec3(.68,.502,.52)*skyRatio,zenith*1.65,dusk),veil);
 vec3 direct=afterglow*vec3(1.,1.15,.91);
 base+=direct*(.049/(.086+mu*2.6)+.0021/(.0028+mu*mu));
 vec3 acc=vec3(0);
 float T=1.;
 float jitter=marchJitter();
 float detailWeight=1.-smoothstep(46.,112.,len);
 // HG forward lobe and a wide multiple-scattering lobe in linear radiance.
 float g=.72;
 float q=sq(1.-g)+g*mu*mu;
 float forward=(1.-g*g)*inversesqrt(q)/q;
 float rimLight=.64+.32/(.31+mu)+.147*forward;
 vec3 upperSky=vec3(.188,.226,.353)*skyRatio;
 vec3 underSky=vec3(.042,.055,.096)*skyRatio+.015*afterglow;
 vec3 lunar=smoothstep(.57,.96,dusk)*vec3(.01,.017,.037);
 float twilight=smoothstep(.33,.5,dusk)*(1.-smoothstep(.5,.64,dusk));
 vec3 lightDir=normalize(mix(diskDir,solar,smoothstep(.4,.63,dusk)));
 float moonGap=.19*smoothstep(.61,.97,dusk)*exp(-48.*sq(length(rd-moonDir)));
 for(int i=0;i<68;i++){
  if(i>=skySteps||T<.008)break;
  vec3 p=eye+rd*(tMin+(float(i)+.34+.32*jitter)*len);
  vec2 foot=(p.xz-p.y*cloudAxis.xz/cloudAxis.y)/5600.;
  float cut=textureLod(weather,foot+.5,0.).g;
  cut*=1.-smoothstep(.475,.5,max(abs(foot.x),abs(foot.y)));
  cut+=moonGap;
  float den=cloud(p,cut,detailWeight);
  if(den<.0001)continue;
  float od=0.;
  // Sample at the centres of expanding intervals. Stop once the
  // remaining direct transmittance is negligible, or above the deck.
  float stride=46.;
  vec3 sp=p;
  for(int j=0;j<4;j++){
    vec3 samplePos=sp+lightDir*(stride*.5);
    if(samplePos.y>1622. || od>470.)break;
    od+=stride*cloud(samplePos,cut,j==0?detailWeight:0.);
    sp+=lightDir*stride;
    stride*=2.28;
  }
  float absorption=1.-exp(-den*len*.016);
  float transmit=exp(-od*.0145);
  float diffuse=exp(-od*.0034);
  float ambient=smoothstep(918.,1510.,p.y);
  vec3 scattered=mix(underSky,upperSky,ambient)*(.87+.13*diffuse);
  scattered+=lunar*(.21+.79*transmit);
  // Warm upper faces remain sunlit after the valley has entered shade.
  // The thin, directly illuminated edges scatter more light forward
  // than the optically dense core. Reuse the four light-cone probes.
  float bounce=.093*diffuse+.034*ambient+.009;
  float edge=(1.-den)*transmit;
  float light=(.78*transmit+.59*edge)*rimLight+bounce;
  scattered+=afterglow*vec3(1.05,.87,.83)*mix(light,bounce+.27*ambient,twilight);
  acc+=T*absorption*scattered;
  T*=1.-absorption;
 }
 vec3 color=base*T+acc;
 vec3 stratus=eye+rd*((895.-eye.y)/max(.03,rd.y));
 float detailD=fringe(stratus.xz-stratus.y*cloudAxis.xz/cloudAxis.y);
 float tau=exp(-detailD*(1.73-1.17*dusk));
 vec3 rim=vec3(.081,.091,.143)*skyRatio+afterglow*(.024+.0089/(mu*mu+.012))*(.23+.77*tau);
 color=mix(rim,color,.33+.67*tau);
 color+=afterglow*(.00032/(mu*mu+.00084))*(.082+.91*T);
 T*=tau*(1.-veil*.72);
 gl_FragColor=vec4(mix(horizon,color,smoothstep(.013,.18,rd.y)),T);
}
`
export const worldVert = `
varying vec3 w;
void main(){
 w=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
// The packed map stores diffuse visibility, key visibility and coverage.
// The terrain's original plane normals carry a continuous slope estimate.
export const mountainVert = `
varying vec3 w;
varying float upSlope;
void main(){
 upSlope=normal.y;
 w=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const mountain =
  common +
  `
varying vec3 w;
varying float upSlope;
void main(){
 if(w.y < -300.) discard;
 vec3 alb=texture(chart,atlas(w.xz)).rgb;
 // Fold the strata across two oblique planes. Break up horizontal shelves
 // without repeating the same rock features on neighbouring faces.
 vec2 strata=vec2(w.x+.57*w.z,w.y+.29*w.x-.18*w.z);
 vec3 seam=texture(detail,strata*vec2(.00113,.0037)).rgb;
 vec2 fracture=vec2(.63*w.x-.85*w.z,w.y-.53*w.x+.14*w.z);
 vec3 crag=texture(detail,fracture*vec2(.0041,.0067)+.046*seam.rr).rgb;
 float erosion=crag.r-.5+.48*(seam.r-.5)+.23*(seam.b-.5);
 float snowline=.054*smoothstep(-245.,535.,w.y);
 float catchment=alb.b+.158*(upSlope-.81)+snowline+.31*erosion;
 float deposit=smoothstep(.76,.87,catchment);
 float sky=alb.r*alb.r;
 float lit=alb.g*alb.g;
 float base=mix(sky,smoothstep(.29,.766,sky+erosion*.58),.43);
 vec3 stone=vec3(.029,.04,.074)*(.76+.52*base);
 vec3 snow=vec3(.151,.219,.365)*(.16+1.04*base);
 vec3 col=mix(stone,snow,deposit)*skyRatio*max(.31,1.+erosion*(1.28-.63*deposit));
 // Diffuse snow bounce on the shaded side, a narrow warm edge on ridges.
 float direct=lit*(1.69+1.88*sunlit(w))*(.19+1.07*deposit);
 direct*=smoothstep(.014,.286,lit)+.23;
 col+=(sunTint*vec3(1.,1.12,.95)+afterglow*.36*smoothstep(.23,.39,dusk)
       *smoothstep(30.,710.,w.y))*direct*max(.19,1.+1.09*erosion);
 float village=seam.b*(1.-smoothstep(-290.,-185.,w.y))*smoothstep(-302.,-280.,w.y);
 col+=vec3(2.7,1.1,.36)*smoothstep(.71,.87,village);
 gl_FragColor=vec4(col,1.);
}`
export const ocean =
  common +
  `
varying vec3 w;
uniform sampler2D shoreMap;
uniform mat4 shoreVP;
void main(){
 vec3 rd=normalize(w-eye);
 vec2 axis=normalize(cloudAxis.xz), across=vec2(-axis.y,axis.x);
 vec2 p=vec2(dot(w.xz,across),dot(w.xz,axis));
 vec2 flow=p*vec2(.00066,.0031);
 float wind=noise(vec3(p*.0012,weatherTime*.003));
 float bands=noise(vec3(flow*1.55,weatherTime*.009));
 float chop=smoothstep(.27,.76,.54*wind+.46*bands);
 vec2 waves=texture(detail,flow+vec2(.00031,-.0011)*weatherTime).rb
           +texture(detail,flow*vec2(-2.1,1.76)+weatherTime*.0016).br-1.;
 float swell=(bands-.5)*.011;
 vec2 slope=waves*(.026+.053*chop)+vec2(swell*.36,swell);
 vec4 proj=shoreVP*vec4(w,1.);
 vec2 uv=.5+.5*proj.xy/max(1.,proj.w);
 vec2 edge=min(uv,1.-uv);
 float valid=smoothstep(.0,.05,min(edge.x,edge.y))*step(1.,proj.w);
 vec2 tap=uv+vec2(slope.x*.16,-slope.y*1.48);
 vec3 ref=texture(shoreMap,tap).rgb*.5+
     .25*(texture(shoreMap,tap+vec2(0,.006)).rgb+texture(shoreMap,tap-vec2(0,.006)).rgb);
 ref=mix(vec3(.069,.092,.143),ref,valid);
 axis=normalize(solar.xz);
 across=vec2(-axis.y,axis.x);
 float facing=dot(normalize(rd.xz),axis);
 float az=dot(normalize(rd.xz),across);
 float glancing=pow(1.-abs(rd.y),4.);
 vec3 v=vec3(.012,.026,.052)+ref*(.35+.45*glancing);
 v+=vec3(.071,.082,.133)*(.16+.7*chop)*(.48+glancing);
 float offset=az+slope.x*.94;
 float gloss=exp(-sq(offset/(.014+.022*chop)));
 float spark=exp(-sq((rd.y+solar.y+2.*slope.y)/.077));
 float halo=exp(-abs(offset)*10.);
 float power=(.28+1.2*sunlit(w))*smoothstep(.8,.98,facing);
 v*=skyRatio;
 v+=power*sunTint*(vec3(.41,.426,.425)*halo*(.31+chop)+
   vec3(1.,1.06,.77)*gloss*(.91+spark*7.25)*clamp(.61+waves.y*5.5+2.45*(textureLod(detail,flow*4.+weatherTime*.003,1.).b-.5),.06,2.4));
 gl_FragColor=vec4(v,1.);
}`
export const air =
  screen +
  `
uniform int fogSteps;
// The first segment always sees the cabin and forest depth maps, including
// rays that end in the sky. March the distant valley only beyond that.
void main(){
 vec3 dir=ray(st);
 float maxT=min(5210.,length(project(st)-eye));
 float jitter=marchJitter();
 float rayL=0.,fog=0.;
 float nearEnd=min(maxT,44.);
 if(sunPower>0.){
   float local=0.;
   int samples=fogSteps<30?6:9;
   float ds=nearEnd/float(samples);
   // The weather map texels span 14.6 m. Evaluate the slowly varying
   // transmission at the ends and middle instead of per shadow tap.
   vec3 path=dir*nearEnd;
   float start=sunlit(eye), mid=sunlit(eye+.5*path), end=sunlit(eye+path);
   // Orthographic projection is affine. Project the segment once, then
   // interpolate sample coordinates, including during a shadow tile blend.
   vec3 origin=(smat*vec4(eye,1.)).xyz*.5+.5;
   vec3 advance=(smat*vec4(path,0.)).xyz*.5;
   vec3 priorOrigin, priorAdvance;
   if(shadowPair.y<1.){
     priorOrigin=(priorMatrix*vec4(eye,1.)).xyz*.5+.5;
     priorAdvance=(priorMatrix*vec4(path,0.)).xyz*.5;
   }
   for(int i=0;i<9;i++){
     if(i>=samples)break;
     float u=(float(i)+jitter)/float(samples);
     float vis=sampleKey(origin+u*advance,shadowPair.x);
     if(shadowPair.y<1.)
       vis=mix(sampleKey(priorOrigin+u*priorAdvance,1.-shadowPair.x),vis,shadowPair.y);
     float tr=mid+max(0.,1.-2.*u)*(start-mid)+max(0.,2.*u-1.)*(end-mid);
     local+=vis*tr;
   }
   rayL=local*ds*mix(.0082,.0037,gradeExterior);
 }
 // No distant fog before the valley. Clip upward rays at the highest bank.
 float limit=min(maxT,(1280.-eye.y)/max(.001,dir.y));
 if(limit>60.){
   float span=limit-60.;
   float ds=max(span/float(fogSteps),min(66.,span*.125));
   vec2 drift=solar.xz/max(.09,solar.y);
   for(int i=0;i<48;i++){
     // Shorten the last interval instead of redistributing every sample
     // when a moving receiver crosses the next step boundary.
     float start=ds*float(i);
     if(i>=fogSteps || start>=span)break;
     float stepLen=min(ds,span-start);
     float t=60.+start+stepLen*jitter;
     vec3 p=eye+dir*t;
     float sun=sunPower>0.?cloudTransmission(p.xz-p.y*drift):0.;
     float a=(1.-smoothstep(665.,1280.,p.y))*smoothstep(60.,552.,t);
     // Narrow inversions in the valley and a higher bank wrapping the
     // sunward ridges. Both are clipped by the real scene depth.
     float bank=exp(-sq((p.y-113.+.063*p.x)/58.))+.82*exp(-sq((p.y-417.-.185*p.x)/71.));
     float low=exp(-sq((p.y+228.+.031*p.x+24.*sin(p.z*.007))/46.));
     bank+=low*.86;
     float f=0.;
     if(bank>.017 && t>390.){
       vec3 c=(p-vec3(3.32,.047,.85)*weatherTime)*vec3(.00139,.0028,.00115);
       float density=noise(c)+noise(c*3.9)*.33;
       f=smoothstep(.792-.067*low,1.014,density)*bank*smoothstep(470.,1560.,t);
     }
     fog+=f*stepLen;
     rayL+=sun*a*stepLen*.00057*(1.+2.15*f);
   }
 }
 // Encode distance monotonically, even on the unsigned-byte fallback.
 float opticalDepth=fog*(.0032-.0008*dusk);
 gl_FragColor=vec4(rayL*.25,opticalDepth*.125,log2(1.+maxT)/13.,1.);
}`
export const blur =
  screen +
  `
vec3 thresh(vec2 u){
 if(passID==2)return texture(blurTex,u).rgb;
 vec3 c=texture(frame,u).rgb;return min(c,vec3(6.))*smoothstep(.59,1.48,max(c.r,c.b));
}
void main(){
 vec2 off=(passID==1?vec2(4,0):vec2(0,4))/res;
 vec3 c=thresh(st)*.227;
 c+=(thresh(st+off*1.3846)+thresh(st-off*1.3846))*.3162;
 c+=(thresh(st+off*3.2308)+thresh(st-off*3.2308))*.0703;
 gl_FragColor=vec4(c,1.);
}`
export const finish =
  screen +
  `
uniform mat3 skyHistory;
// Joint bilateral upsampling keeps shafts on the correct side of the
// window frame and pine needles. Flat regions use one hardware lookup.
vec2 scatterAt(float d){
 float depth=log2(1.+min(d,5210.))/13.;
 vec3 linearAir=texture(airmap,st).xyz;
 vec2 decode=vec2(4.,8.);
 float delta=abs(linearAir.z-depth);
 if(delta<.009)return linearAir.xy*decode;
 ivec2 size=textureSize(airmap,0);
 vec2 xy=st*vec2(size)-.5;
 ivec2 base=ivec2(floor(xy));
 vec2 f=fract(xy);
 vec3 sum=vec3(0.);
 for(int i=0;i<4;i++){
   ivec2 off=ivec2(i%2,i/2);
   vec3 a=texelFetch(airmap,clamp(base+off,ivec2(0),size-1),0).xyz;
   vec2 bilinear=mix(1.-f,f,vec2(off));
   float w=bilinear.x*bilinear.y*(1.-smoothstep(.014,.085,abs(a.z-depth)));
   sum+=vec3(a.xy,1.)*w;
 }
 return sum.xy*decode/max(.08,sum.z);
}
uniform sampler2DShadow guestDepth;
uniform mat4 guestMatrix[4];
uniform vec4 guestCenter[4], guestLight[4];
uniform float guestActive;
uniform vec4 guestFeet[8],guestRest[4];
// Resolve contact against visible depth instead of a floating floor card.
// The two foot frames are independent even on separate stair treads.
float guestContact(int i,vec3 p,vec3 delta){
 vec4 rest=guestRest[i];
 float r2=dot(delta.xz,delta.xz);
 float cushion=rest.w*(1.-smoothstep(.035,.133,abs(p.y-rest.z)));
 float shade=.34*cushion*(1.-smoothstep(.005,.105,r2));
 float halfLength=i==2?.15:.174;
 for(int j=0;j<2;j++){
   float gap=rest[j]-p.y;
   if(gap<-.065 || gap>.24)continue;
   vec4 foot=guestFeet[i*2+j];
   vec2 xz=p.xz-foot.xy;
   vec2 q=vec2(dot(xz,vec2(foot.w,-foot.z)),dot(xz,foot.zw));
   q/=vec2(.086,halfLength)+max(gap,0.)*.38;
   float amount=(1.-smoothstep(.018,.24,abs(gap)))*smoothstep(-.065,-.025,gap);
   shade=max(shade,.53*amount*(1.-smoothstep(.15,1.8,dot(q,q))));
 }
 return shade;
}
// Use the existing full-resolution AO receiver. The shadow atlas never
// competes for samplers with the cabin's material and baked-light textures.
float guestVisibility(vec3 p,vec3 n){
 float cover=0.;
 float rows=float(textureSize(guestDepth,0).y)/float(textureSize(guestDepth,0).x);
 for(int i=0;i<4;i++){
  vec4 center=guestCenter[i];
  if(center.w<=0.)continue;
  vec3 diff=p-center.xyz;
  float range2=dot(diff,diff);
  if(range2>31.36 || diff.y< -1.24 || diff.y>1.16)continue;
  if(range2<2.1 && n.y>.35 && diff.y<-.12)
    cover=max(cover,guestContact(i,p,diff)*smoothstep(.35,.83,n.y));
  vec4 light=guestLight[i];
  float cosine=dot(light.xyz,n);
  if(cosine<=0.)continue;
  float outside=smoothstep(-.48,.65,dot(center.xz-vec2(6.32,-19.6),vec2(-.380188,.924909)));
  float range=mix(2.25,5.6,outside);
  if(range2>range*range)continue;
  float texel=1./(float(textureSize(guestDepth,0).x)*light.w);
  // Receiver-normal offset and a small depth bias avoid detached soles
  // and suppress self-acne even at low winter sun angles.
  vec3 q=p+n*(texel*(2.6-1.9*cosine));
  vec3 uv=(guestMatrix[i]*vec4(q,1.)).xyz*.5+.5;
  if(any(greaterThan(abs(uv-.5),vec3(.478))))continue;
  uv.z-=.00029+.039*texel;
  uv.xy=uv.xy*vec2(light.w,light.w/rows)+vec2(0.,float(i)/rows);
  float blocked;
  if(light.w<.99){
    blocked=1.-texture(guestDepth,uv);
  }else{
    // Four bilinear depth comparisons spread along the receiver plane.
    // Broaden the penumbra farther from the guest.
    float separation=max(0.,-dot(diff,light.xyz));
    float radius=(.0036+.008*smoothstep(.25,2.4,separation))*(1.+.32*penumbra);
    vec3 tangent=cross(n,abs(n.y)<.85?vec3(0,1,0):vec3(1,0,0));
    vec3 s=normalize(tangent)*radius;
    vec3 a=(guestMatrix[i]*vec4(s,0.)).xyz*vec3(.5,.5/rows,.5);
    vec3 b=(guestMatrix[i]*vec4(cross(n,s),0.)).xyz*vec3(.5,.5/rows,.5);
    blocked=1.-.25*(texture(guestDepth,uv+a)+texture(guestDepth,uv-a)
                       +texture(guestDepth,uv+b)+texture(guestDepth,uv-b));
  }
  float falloff=1.-smoothstep(.42*range*range,range*range,range2);
  float intensity=center.w*falloff*smoothstep(0.,.23,cosine);
  // Don't shadow a second storey through the floor or darken a surface
  // a second time when the roof has already screened direct sunlight.
  intensity*=smoothstep(-1.24,-.97,diff.y);
  if(blocked>.001 && outside*sunPower>.01)
    intensity*=1.-.75*outside*sunPower*(1.-lightAt(p+.018*n));
  cover=max(cover,blocked*intensity);
 }
 return 1.-cover;
}
uniform vec3 bowl,torchHeat;
uniform vec4 saunaPlume;
uniform vec4 wineVision, wineOptics, focusPoint;
uniform vec3 focusScale,taskScale;
uniform vec4 taskTarget;
uniform float fire1;
// An isotropic shell of jittered star cells. Evaluate at full resolution
// only on sky pixels. A finite pixel footprint suppresses subpixel sparkle.
vec3 stars(vec3 dir){
 vec3 s=dir*65.;
 vec3 id=floor(s);
 vec3 h=fract(id*vec3(.1031,.1030,.0973));
 h+=dot(h,h.yxz+33.33);
 vec3 j=fract((h.xxy+h.yxx)*h.zyx);
 vec3 offset=fract(s)-.19-.62*j;
 float luminosity=fract(dot(j,vec3(23.41,17.67,31.13)));
 float core=luminosity*luminosity;
 float radius=.027+.029*core;
 float width=clamp(32./res.y,.019,.133);
 float variance=radius*radius+width*width;
 float flux=exp(-dot(offset,offset)/variance)*radius*radius/variance;
 return mix(vec3(.59,.75,1.),vec3(1.,.84,.63),j.z)*flux*(.28+4.5*core*core);
}
vec3 film(vec3 v){
 return (v*(1.94*v+.18))/(v*(1.87*v+1.08)+.215);
}
void main(){
 if(passID==3){
  vec2 pixel=1./res;
  vec2 uv=st;
  float strength=wineVision.x, edge=0.;
  if(strength>0.){
    vec2 p=st-.5;
    edge=smoothstep(.08,.6,length(p));
    float heavy=smoothstep(.42,1.,strength);
    vec2 roll=vec2(-p.y,p.x)*min(res.x,res.y)/res*wineVision.w;
    vec2 wave=sin(p.yx*vec2(12.,9.)+wineOptics.zw*2.4);
    vec2 offset=wineVision.yz+roll+.012*heavy*wave;
    // Ease motion around the reticle and taper displacement at the frame edges.
    uv+=strength*offset*(.32+.68*edge)*(1.-smoothstep(vec2(.42),vec2(.5),abs(p)));
    pixel*=1.+strength*(.35+edge+heavy*wineOptics.x)*min(1.8,.0016*min(res.x,res.y));
  }
  vec3 c=texture(frame,uv).rgb;
  vec3 w1=texture(frame,uv+vec2(pixel.x,0.)).rgb;
  vec3 w2=texture(frame,uv-vec2(pixel.x,0.)).rgb;
  vec3 w3=texture(frame,uv+vec2(0.,pixel.y)).rgb;
  vec3 w4=texture(frame,uv-vec2(0.,pixel.y)).rgb;
  vec2 gradient=vec2(w1.g-w2.g,w3.g-w4.g);
  vec2 tangent=normalize(vec2(-gradient.y,gradient.x)+.00001);
  vec3 smoothColor=.5*(texture(frame,uv+tangent*pixel*.79).rgb+texture(frame,uv-tangent*pixel*.79).rgb);
  c=mix(c,smoothColor,smoothstep(.044,.27,length(gradient))*.454);
  if(strength>0.){
    vec3 soft=.25*(w1+w2+w3+w4);
    float splitWeight=smoothstep(.25,1.,strength);
    soft.rb+=.24*splitWeight*(w1.rb-w2.rb)*vec2(1.,-1.);
    float defocus=strength*(.31+.52*edge)+.27*splitWeight*wineOptics.x;
    c=mix(c,soft,min(.89,defocus));
    if(strength>.25){
      vec2 split=vec2(wineOptics.y,.004*wineOptics.z)*min(res.x,res.y)/res;
      vec3 echo=texture(frame,uv+split*strength).rgb;
      c=mix(c,echo,(.28+.08*edge)*splitWeight);
    }
  }
  vec3 bloom=texture(halo,uv).rgb;
  float vignette=1.-.358*dot(st-.5,st-.5);
  c=(c+(.137-.029*gradeExterior)*bloom)*expGain*vignette;
  c=pow(film(max(c,vec3(0))),vec3(.476));
  c=mix(c,vec3(.069,.056,.095),.032);
  float luma=dot(c,vec3(.24,.68,.08));
  c=mix(vec3(luma),c,mix(1.012,1.163,gradeExterior));
  c=(c-.42)*1.104+.424;
  c+=(vec3(.016,-.003,.009)+gradeExterior*vec3(-.013,.007,-.011))*smoothstep(.04,.65,luma);
  // Subtle triangular dither in display space without a periodic grid.
  c+=(hash(gl_FragCoord.xy)+hash(gl_FragCoord.yx+11.)-1.)*.007;
  gl_FragColor=vec4(c,1.);return;
 }
 float z=texture(zbuf,st).r;
 vec3 p=project(st);
 vec3 dx=dFdx(p),dy=dFdy(p);
 vec3 rd=ray(st);
 float d=length(p-eye);
 float mu=length(rd-diskDir);
 // Refract only behind the rising hot air, using the current HDR pass.
 vec2 sampleUV=st;
 vec3 plume=bowl+vec3(.14,.93,0.)-eye;
 float along=dot(plume,rd);
 if(along>0. && along<min(d,14.) && fire1>.01){
   vec3 offset=rd*along-plume;
   float weight=1.-smoothstep(.04,.51,length(offset*vec3(1.,.58,1.)));
   if(weight>0.)sampleUV+=fire1*weight*vec2(.0016,.0007)*(noise(offset*2.6-vec3(0.,tm*.83,0.))-.5);
 }
 if(torchHeat.y> -50.){
   vec3 delta=torchHeat-eye;
   float t=dot(rd,delta);
   if(t>0. && t<d){
     vec3 q=rd*t-delta;
     float haze=1.-smoothstep(.018,.184,length(q*vec3(1.,.56,1.)));
     if(haze>0.)sampleUV+=vec2(.0013,.00086)*haze*(1.-smoothstep(5.,12.,t))*(noise(q*3.-vec3(0.,tm,0.))-.5);
   }
 }
 if(saunaPlume.w>0.){
   vec3 delta=saunaPlume.xyz-eye;
   float t=dot(delta,rd);
   if(t>0. && t<d){
     vec3 q=rd*t-delta;
     float haze=1.-smoothstep(.025,.255,length(q*vec3(1.,.49,1.)));
     if(haze>0.){
       vec3 flow=q*9.-vec3(0.,tm*2.5,0.);
       sampleUV+=vec2(.004,.0026)*saunaPlume.w*haze*(vec2(noise(flow),noise(flow*1.63+3.))-.5);
     }
   }
 }
 vec4 foreground=texture(hdr,sampleUV);
 vec3 c=foreground.rgb;
 bool isSky=z>.9999999;
 if(isSky){
  vec3 previous=skyHistory*rd;
  vec4 sky=textureLod(skymap,.5-.5*previous.xy/previous.z,0.);
  c=sky.rgb;
  c+=(1.-smoothstep(.0181,.0198,mu))*vec3(15.,13.,10.)*(.006+sky.a)
     *afterglow*vec3(1.,2.132,4.608)*smoothstep(-.02,.068,diskDir.y);
  if(dusk>.5 && rd.y>.025){
    float moon=length(rd-moonDir);
    float night=smoothstep(.5,.94,dusk);
    float clearSky=sky.a*smoothstep(.025,.23,rd.y);
    c+=clearSky*night*stars(rd);
    float disk=1.-smoothstep(.014,.0165,moon);
    if(disk>0.){
      float maria=noise(rd*92.)+.44*noise(rd*262.);
      disk*=mix(.49,1.,smoothstep(.45,.9,maria))*(1.-.26*sq(moon/.0165));
    }
    c+=night*vec3(.55,.74,1.)*(clearSky*2.45*disk
      +clearSky*.00045/(.003+moon*moon));
  }
 }else if(d<62.){
  vec3 normal=cross(dx,dy);
  normal*=inversesqrt(max(1e-26,dot(normal,normal)));
  float occ=0.;
  // One rotation per pixel. A quadratic spiral puts more samples at
  // contact, with a finite horizon and no clamped screen-edge streaks.
  float theta=hash(gl_FragCoord.xy)*6.283185;
  vec2 axis=vec2(cos(theta),sin(theta));
  float radius=min(64.,res.y*.48/max(d,1.));
  vec2 invSize=1./res;
  // Depth uses nearest sampling. Reconstruct from the actual texel centre
  // so a flat floor does not shadow itself at shallow viewing angles.
  int taps=d<12.?9:6;
  float stride=1./float(taps);
  for(int i=0;i<9;i++){
    if(i>=taps)break;
    float t=float(i+1)*stride;
    vec2 u=st+round(axis*(1.35+radius*t*t))*invSize;
    vec3 diff=project(u)-p;
    float r2=max(dot(diff,diff),.0000001);
    float horizon=sat((dot(normal,diff)-.0007)*inversesqrt(r2)-.062);
    float weight=(1.-smoothstep(.003,.29,r2))/(1.+3.5*r2);
    if(all(lessThan(abs(u-.5),vec2(.5))))occ+=horizon*weight;
    axis=mat2(-.73739,.67549,-.67549,-.73739)*axis;
  }
  c*=1./(1.+occ*stride*1.87*(1.-smoothstep(30.,62.,d)));
  if(guestActive>.5 && d<36.)c*=guestVisibility(p,normal);
  // Reuse the visible surface position so occluders hide the selection.
  if(taskTarget.w>0. && d<16.){
    vec3 q=p-taskTarget.xyz;
    vec3 u=abs(vec3(.924909*q.x+.380188*q.z,q.y,.924909*q.z-.380188*q.x))*taskScale;
    float edge=taskScale.x==taskScale.z ? max(length(u.xz),u.y) : max(max(u.x,u.y),u.z);
    float cue=taskTarget.w*(1.-smoothstep(.86,1.,edge));
    c+=cue*(vec3(-.54,.56,-.39)*c+vec3(.012,.175,.035));
  }
  if(focusPoint.w>0. && d<4.5){
    vec3 q=p-focusPoint.xyz;
    vec3 local=vec3(.924909*q.x+.380188*q.z,q.y,.924909*q.z-.380188*q.x);
    vec3 u=abs(local)*focusScale;
    float edge=focusScale.x==focusScale.z ? max(length(u.xz),u.y) : max(max(u.x,u.y),u.z);
    float mask=(1.-smoothstep(.81,1.,edge))*focusPoint.w;
    float rim=1.-abs(dot(normal,rd));
    c+=mask*(c*.19+vec3(1.,.78,.41)*(.038+.082*rim*rim));
  }
 }
 vec2 a=scatterAt(d);
 // Bound the forward peak and account for extinction in the fog bank.
 float phase=(.008+.483/(.117+mu*3.52))/(1.+.24*a.y);
 vec3 haze=mix(vec3(.14,.203,.354),vec3(.543,.296,.176),exp(-mu*11.8));
 haze=mix(haze*skyRatio,horizonLight*.72,smoothstep(.16,.78,dusk));
 if(!isSky)c=mix(c,haze,1.-exp(-.000041*d*(1.34-.66*smoothstep(0.,820.,p.y))));
 c=mix(c,mix(vec3(.516,.422,.472)*skyRatio,horizonLight*.76,dusk),.864*(1.-exp(-a.y)));
 c+=vec3(1.06,.95,.886)*sunTint*phase*a.x;
 // Normal blending over clear black already accumulated premultiplied RGB.
 // Resolve the sky behind local particles after distant cloud and shaft lighting.
 if(isSky)c=foreground.rgb+c*(1.-clamp(foreground.a,0.,1.));
 gl_FragColor=vec4(c,1.);
}`
