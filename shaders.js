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
uniform float tm,exterior;
uniform vec2 roomLights;
uniform vec3 solar,eye;
uniform mat4 smat;
uniform sampler2DShadow shadowTex;
uniform samplerCube envMapLocal;
const vec3 sunTint=vec3(1.,.425,.187);
const vec3 cold=vec3(.154,.195,.333);
float sat(float x){return clamp(x,0.,1.);}
float sq(float x){return x*x;}
float noise(vec3 p){return texture(noise3,p).r;}
float hash(vec2 st){return fract(52.982 * fract(dot(st,vec2(.06711056,.00583715))));}
float sunlit(vec3 p){
 vec2 coord=(p.xz-p.y*solar.xz/solar.y)/5600.;
 float edge=smoothstep(.38,.495,max(abs(coord.x),abs(coord.y)));
 return mix(texture(weather,coord+.5).r,.4,edge);
}
float lightAt(vec3 p){
 vec3 uv=(smat*vec4(p,1.)).xyz*.5+.5;
 if(max(abs(uv.x-.5),abs(uv.y-.5))>.495)return 1.;
 return texture(shadowTex,uv-vec3(0,0,.00009));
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
vec3 ray(vec2 xy){return normalize((inv*vec4(xy*2.-1.,1.,1.)).xyz);}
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
 g-=vec2(53.*sin(tm*.025),tm*.57);
 vec2 bend=vec2(noise(vec3(g*.00083,tm*.0032)),noise(vec3(g*.0014,tm*.0014)));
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
 vec2 v=(g-vec2(tm*3.9+11.,tm*.96))*vec2(.00142,.00098);
 float q=noise(vec3(v.x,.439,v.y))+.33*noise(vec3(v.x*3.7,.219,v.y*3.7))+.19*noise(vec3(v.x*7.8,.662,v.y*7.8));
 float fade=smoothstep(11.,101.,length(g));
 return smoothstep(.667,.827,q)*mix(.012,1.,fade)*(1.-broken(g));
}
// Every point on one solar ray has the same projected weather coordinates.
float erosionAt(vec3 p){
 vec2 delta=p.xz-p.y*solar.xz/solar.y;
 float aperture=(1.-smoothstep(18.,243.,length((delta-vec2(sin(tm*.043)*48.,.0))*vec2(1.,.62))))*(.799+.201*cos(tm*.081));
 float cut=.388*aperture;
 if(delta.y<50.&&delta.y> -2230.&&abs(delta.x)<1250.)cut+=.482*broken(delta);
 return cut;
}
float cloud(vec3 p,float cut){
 float height=(p.y-1270.)/352.;
 if(abs(height)>1.)return 0.;
 vec3 wind=vec3(5.9,-.27,1.62)*tm;
 vec3 u=(p-wind)/2360.;
 float thick=noise(u*vec3(1.,1.36,1.)+vec3(.7,.23,.65));
 float n=noise(u*5.46+vec3(.25,0.,.17))* .34+noise((p-wind*1.18)/171.)*.148;
 float body=thick+n-.675-.331*height*height-cut;
 return smoothstep(-.044,.131,body)*sat(7.*(1.-abs(height)));
}
`
export const cloudmap =
  screen +
  layer +
  `
void main(){
 vec3 p=vec3((st.x-.5)*5600.,921.,(st.y-.5)*5600.)+vec3(solar.x,0,solar.z)*921./solar.y;
 float density=0.;
 float cut=erosionAt(p);
 for(int i=0;i<28;i++){
  density+=cloud(p,cut);
  if(density>7.6)break;
  p+=solar*(25./solar.y);
 }
 float tr=exp(-density*.874-fringe((st-.5)*5600.)*10.2);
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
 if(max(horizonDepth,texture(zbuf,st).r)<.99999986){gl_FragColor=vec4(.32,.275,.37,1.);return;}
 if(rd.y<0.){gl_FragColor=vec4(.8,.47,.35,1.);return;}
 float mu=length(rd-solar);
 float tMin=918./max(.025,rd.y),tMax=1622./max(.025,rd.y);
 float len=(tMax-tMin)/float(skySteps);
 vec3 horizon=vec3(.788,.412,.345);
 vec3 base=mix(horizon,vec3(.124,.208,.432),smoothstep(0.,.56,rd.y));
 float upper=noise(rd*1.5+vec3(-tm*.00047,.1,.75))+.32*noise(rd*5.2-tm*.00082);
 base=mix(base,vec3(.68,.502,.52),.64*smoothstep(.61,.93,upper));
 vec3 direct=vec3(1.,.501,.168);
 base+=direct*(.049/(.086+mu*2.6)+.0021/(.0028+mu*mu));
 vec3 acc=vec3(0);
 float T=1.;
 float jitter=hash(gl_FragCoord.xy);
 for(int i=0;i<68;i++){
  if(i>=skySteps||T<.008)break;
  vec3 p=eye+rd*(tMin+(float(i)+.23+.5*jitter)*len);
  vec2 foot=(p.xz-p.y*solar.xz/solar.y)/5600.;
  float cut=textureLod(weather,foot+.5,0.).g;
  if(max(abs(foot.x),abs(foot.y))>.5)cut=0.;
  float den=cloud(p,cut);
  if(den<.0001)continue;
  float od=0.;
  float stride=52.;
  vec3 sp=p;
  for(int j=0;j<4;j++){
    sp+=solar*stride;
    od+=stride*cloud(sp,cut);
    stride*=2.23;
  }
  float absorption=1.-exp(-den*len*.016);
  float transmit=.81*exp(-od*.012)+.19*exp(-od*.0028);
  float ambient=smoothstep(929.,1510.,p.y);
  vec3 scattered=mix(vec3(.047,.06,.116),vec3(.246,.249,.372),ambient);
  scattered+=vec3(1.,.469,.217)*(.024/(.26+mu*2.)+transmit*(.84+1.55/(.142+mu*6.4)));
  acc+=T*absorption*scattered;
  T*=1.-absorption;
 }
 vec3 color=base*T+acc;
 vec3 stratus=eye+rd*(895./max(.03,rd.y));
 float detailD=fringe(stratus.xz-stratus.y*solar.xz/solar.y);
 float tau=exp(-detailD*1.73);
 vec3 rim=vec3(.113,.104,.168)+sunTint*(.018+.0077/(mu*mu+.012))*(.28+.72*tau);
 color=mix(rim,color,.48+.52*tau);
 color+=sunTint*(.00032/(mu*mu+.00084))*(.082+.91*T);
 T*=tau;
 gl_FragColor=vec4(mix(horizon,color,smoothstep(.013,.18,rd.y)),T);
}
`
export const worldVert = `
varying vec3 w;
void main(){
 w=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
export const mountain =
  common +
  `
varying vec3 w;
void main(){
 if(w.y < -300.) discard;
 vec3 alb=texture(chart,atlas(w.xz)).rgb;
 vec2 p=(w.xy+vec2(.41,-.67)*w.z)*.0024;
 vec3 crag=texture(detail,vec2(p.x+p.y*.5,p.y)*vec2(1.9,.89)).rgb;
 vec3 fine=textureLod(detail,p*vec2(1.94,1.41),2.06).rgb;
 float erosion=crag.r-.5+.58*(fine.r-.5)+.62*(fine.b-.5);
 float deposit=smoothstep(.39,.85,alb.b+erosion*.93);
 float sky=alb.r*alb.r;
 float lit=alb.g*alb.g;
 float base=mix(sky,smoothstep(.322,.681,sky+erosion*.9),.62);
 vec3 coldLight=vec3(.158,.224,.369);
 vec3 col=(coldLight*(.042+1.04*base)+vec3(.009,.012,.019))*(.987+1.69*erosion);
 float direct=lit*(2.35+2.13*sunlit(w))*(.774+.442*deposit);
 direct*=smoothstep(.014,.286,lit)+.27;
 col+=vec3(1.,.462,.172)*direct*max(.1,1.+1.42*erosion);
 float village=fine.b*smoothstep(-185.,-290.,w.y)*smoothstep(-302.,-280.,w.y);
 col+=vec3(2.7,1.1,.36)*smoothstep(.693,.83,village);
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
 vec2 axis=normalize(solar.xz), across=vec2(-axis.y,axis.x);
 vec2 p=vec2(dot(w.xz,across),dot(w.xz,axis));
 vec2 flow=p*vec2(.00066,.0031);
 float wind=noise(vec3(p*.0012,tm*.003));
 float bands=noise(vec3(flow*1.55,tm*.009));
 float chop=smoothstep(.27,.76,.54*wind+.46*bands);
 vec2 waves=texture(detail,flow+vec2(.00031,-.0011)*tm).rb
           +texture(detail,flow*vec2(-2.1,1.76)+tm*.0016).br-1.;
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
 float facing=dot(normalize(rd.xz),axis);
 float az=dot(normalize(rd.xz),across);
 float glancing=pow(1.-abs(rd.y),4.);
 vec3 v=vec3(.011,.023,.044)+ref*(.39+.44*glancing);
 v+=vec3(.075,.073,.096)*(.15+.84*chop)*(.52+glancing);
 float offset=az+slope.x*.94;
 float gloss=exp(-sq(offset/(.019+.025*chop)));
 float spark=exp(-sq((rd.y+solar.y+2.*slope.y)/.077));
 float halo=exp(-abs(offset)*10.);
 float power=(.28+1.2*sunlit(w))*smoothstep(.8,.98,facing);
 v+=power*(vec3(.56,.225,.084)*halo*(.32+chop)+
   vec3(1.,.402,.087)*gloss*(.72+spark*7.9)*clamp(.92+waves.y*4.8+1.55*(textureLod(detail,flow*4.+tm*.003,1.).b-.5),.06,2.4));
 gl_FragColor=vec4(v,1.);
}`
export const air =
  screen +
  `
uniform int fogSteps;
void main(){
 vec3 dir=ray(st);
 float maxT=min(5210.,length(project(st)-eye));
 float phase=length(dir-solar),jitter=hash(gl_FragCoord.xy);
 float rayL=0.,fog=0.,local=0.;
 if(maxT<145.){
  float ds=min(maxT,66.)/11.;
  for(int i=0;i<11;i++){
   vec3 p=eye+dir*((float(i)+jitter)*ds);
   local+=ds*lightAt(p)*sunlit(p);
  }
  gl_FragColor=vec4(local*mix(.011,.003,exterior),0.,maxT,1.);return;
 }
 float ds=maxT/float(fogSteps);
 for(int i=0;i<64;i++){
  if(i>=fogSteps) break;
  vec3 p=eye+dir*(ds*(float(i)+jitter));
  float sun=sunlit(p);
  float a=(1.-smoothstep(665.,1280.,p.y))*smoothstep(60.,552.,length(p-eye));
  float bank=exp(-sq((p.y-93.+.048*p.x)/89.))+.88*exp(-sq((p.y-388.-.24*p.x)/76.));
  // Thin inversion layers following the lower slopes and inlets.
  float low=exp(-sq((p.y+228.+.031*p.x+24.*sin(p.z*.007))/46.));
  bank+=low*.86;
  float f=0.;
  if(bank>.017){
   vec3 c=(p-vec3(2.85,0.,.9)*tm)*vec3(.00095,.00211,.0014);
   float d=noise(c)+noise(c*3.9)*.33;
   f=smoothstep(.78-.063*low,1.002,d)*bank*smoothstep(390.,1350.,float(i)*ds);
  }
  fog+=f*ds;
  rayL+=sun*a*ds*(1.+2.85*f);
 }
 gl_FragColor=vec4(rayL*.000583,fog*.0046,maxT,1.);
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
uniform vec3 bowl;
uniform vec4 saunaPlume;
uniform vec4 wineVision, wineOptics;
uniform float fire1;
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
  c=(c+.137*bloom)*expGain*vignette;
  c=pow(film(max(c,vec3(0))),vec3(.476));
  c=mix(c,vec3(.069,.056,.095),.032);
  float luma=dot(c,vec3(.24,.68,.08));
  c=mix(vec3(luma),c,mix(1.012,1.233,exterior));
  c=(c-.42)*1.104+.424;
  c+=vec3(.016,-.003,.009)*smoothstep(.04,.65,luma);
  c+=(hash(gl_FragCoord.xy)-.5)*.019;
  gl_FragColor=vec4(c,1.);return;
 }
 float z=texture(zbuf,st).r;
 vec3 p=project(st);
 vec3 rd=ray(st);
 float d=length(p-eye);
 float mu=length(rd-solar);
 // Refract only behind the rising hot air, using the current HDR pass.
 vec2 sampleUV=st;
 vec3 plume=bowl+vec3(.14,.93,0.)-eye;
 float along=dot(plume,rd);
 if(along>0. && along<min(d,14.) && fire1>.01){
   vec3 offset=rd*along-plume;
   float weight=1.-smoothstep(.04,.51,length(offset*vec3(1.,.58,1.)));
   if(weight>0.)sampleUV+=fire1*weight*vec2(.0016,.0007)*(noise(offset*2.6-vec3(0.,tm*.83,0.))-.5);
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
 vec3 c=texture(hdr,sampleUV).rgb;
 bool isSky=z>.9999999;
 vec4 sky=texture(skymap,st);
 if(isSky){
  c=sky.rgb;
  c+=smoothstep(.0198,.0181,mu)*vec3(15.,13.,10.)*(.006+sky.a);
 }else if(d<62.){
  vec3 dx=dFdx(p),dy=dFdy(p);
  vec3 normal=normalize(cross(dx,dy));
  float occ=0.;
  float theta=hash(gl_FragCoord.xy)*6.28;
  float rad=min(65.,res.y*.57/max(d,1.));
  for(int i=0;i<12;i++){
   vec2 u=st+(vec2(cos(theta),sin(theta))*max(2.,float(i+1)*rad*.083))/res;
   vec3 diff=project(u)-p;
   occ+=sat(dot(normal,normalize(diff))-.075)*sat(1.-length(diff)*1.21);
   theta+=2.4;
  }
  c*=max(.32,1.-occ*.134);
 }
 vec3 a=texture(airmap,st).xyz;
 if(abs(a.z-min(d,5210.))>max(5.,d*.18))a.xy*=sat(d/max(.1,a.z));
 float phase=.014+.407/(.075+mu*2.22);
 vec3 haze=mix(vec3(.167,.211,.332),vec3(.548,.306,.194),exp(-mu*9.8));
 if(!isSky)c=mix(c,haze,1.-exp(-.000049*d));
 c=mix(c,vec3(.661,.498,.515),.864*(1.-exp(-a.y)));
 c+=vec3(1.,.435,.157)*phase*a.x;
 gl_FragColor=vec4(c,1.);
}`
