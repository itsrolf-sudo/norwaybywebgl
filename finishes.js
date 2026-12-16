import { a9Scale } from './speaker-scale.js'
export const catSize = 1.232
// Indirect fill and solar visibility change with the weather. Fixed light
// visibility is precomputed, including a separate response for each hearth.
export const definitions = `
#ifdef LODGE
attribute vec3 baked;
uniform vec2 roomLights;
#ifndef USE_INSTANCING
attribute float circuit;
#endif
varying vec3 irradiance;
#endif
`
export const materials = `
#ifdef LODGE
varying vec3 irradiance;
// World-space contact on the visible receiver, including split levels.
uniform vec3 tvGlow;
uniform vec4 doorPose;
uniform float spaDoor;
uniform vec2 fittings;
// Analytic occluders for hinged or sliding fittings. Use their live
// transforms without redrawing the forest and cabin as a door opens.
float fixtureVisibility(vec3 p){
 if(p.y<.08){
   float lift=smoothstep(.012,.08,p.y);
   if(abs(p.x-4.99)<.32 && p.z< -10.2){
     vec2 q=max(abs(p.xz-vec2(4.99,doorPose.w))-vec2(.025,.54),vec2(0.));
     return mix(.54+.46*smoothstep(.004,.19,length(q)),1.,lift);
   }
   if(abs(p.z+10.075)<.16 && p.x>5.2){
     vec2 q=max(abs(p.xz-vec2(5.715+fittings.y,-10.075))-vec2(.425,.01),vec2(0.));
     return mix(.82+.18*smoothstep(0.,.095,length(q)),1.,lift);
   }
   if(abs(p.x+4.245)<.8 && abs(p.z+8.91)<.62){
     vec2 q=vec2(.459-abs(p.x+4.245),p.z+9.09);
     vec2 axis=doorPose.yz;
     float d=length(q-axis*clamp(dot(q,axis),0.,.459));
     return mix(.84+.16*smoothstep(.04,.3,d),1.,lift);
   }
 }
 if(p.y>.36 && p.y<.64 && abs(p.x+4.01)<.19 && abs(p.z+6.775)<.19){
   float rim=smoothstep(.36,.51,p.y)*(1.-smoothstep(.60,.64,p.y));
   rim*=1.-smoothstep(.13,.19,length(p.xz+vec2(4.01,6.775)));
   return 1.-.34*rim*(1.-fittings.x);
 }
 return 1.;
}
uniform vec3 robotPose;
uniform float mealState,servingCue;
#ifdef DINNER
uniform vec3 utensilEnds[8];
#endif
uniform vec3 lunchBase;
uniform float loafTaken,pigTaken;
uniform vec3 catJoints[6];
float catContact(vec3 pos, float up){
 const float scaleCat=1.0/${catSize};
 vec3 offset=(catJoints[4]-pos)*scaleCat;
 if(up<.68 || dot(offset,offset)>.72) return 1.;
 vec3 axis=(catJoints[5]-catJoints[4])*scaleCat;
 float t=clamp(-dot(offset.xz,axis.xz)/max(dot(axis.xz,axis.xz),.0001),0.,1.);
 vec3 trunk=offset+t*axis;
 float shade=.42*exp(-dot(trunk.xz,trunk.xz)*69.)*smoothstep(.035,.15,trunk.y)
             *(1.-smoothstep(.24,.49,trunk.y));
 for(int i=0;i<4;i++){
   vec3 d=(catJoints[i]-pos)*scaleCat;
   float lift=max(0.,d.y-.021);
   float radius=.032+.44*lift;
   float contact=exp(-dot(d.xz,d.xz)/(radius*radius)-lift*34.);
   shade+=.68*contact*smoothstep(-.092,-.008,d.y);
 }
 return 1.-min(.88,shade);
}
uniform vec3 guidance;
#ifdef DINNER
varying float plateCue;
uniform sampler2D dinnerMap;
varying vec3 dishPosition;
#endif
#ifdef VINYL
uniform sampler2D vinylPaint,vinylDetail;
#endif
uniform sampler2D joinery,schist,twill,hide,checks,radiance,printing,painting,bauhaus,moma,fjordArt,skiPainting;
vec3 relief(vec3 n,vec3 wp,vec2 uv,vec2 slope){
 vec3 u=dFdx(wp),v=dFdy(wp);
 vec2 a=dFdx(uv),b=dFdy(uv);
 vec3 t=cross(v,n),s=cross(n,u);
 vec3 x=t*a.x+s*b.x,y=t*a.y+s*b.y;
 return normalize(n+(x*slope.x-y*slope.y)*inversesqrt(max(1e-18,max(dot(x,x),dot(y,y)))));
}
float highlight(vec3 v,vec3 n,vec3 l,float rough){
 float d2=dot(l,l)+.08;
 vec3 h=normalize(v+l*inversesqrt(d2));
 float cosine=sat(dot(h,n)),a2=rough*rough*rough*rough;
 float D=a2/(.001+sq(1.+cosine*cosine*(a2-1.)));
 return D*sat(dot(n,l)*inversesqrt(d2))/(1.+.38*d2);
}
// Decode before filtering so adjacent lamp contributions never bleed
// between nibbles. The atlas has a one-texel gutter on each panel.
float poweredLamp(ivec2 pixel){
 vec4 l=texelFetch(radiance,pixel,0);
 float code=floor(l.a*255.+.5);
 vec2 shares=vec2(floor(code/16.),mod(code,16.))/15.;
 return l.r*sqrt(max(0.,1.-dot(shares,1.-roomLights)));
}
vec3 cabin(vec3 n,vec3 p,vec3 v,float m){
 if(m==72.){
   float h=grain.x;
   vec3 flame=mix(vec3(.38,.31,.65),vec3(17.,9.,2.7),smoothstep(.02,.24,h));
   return mix(flame,vec3(5.,1.45,.13),smoothstep(.39,1.,h))*grain.y;
 }
 vec3 base=a.rgb;
 float rough=.59,shine=.034,fuzz=0.,strength=1.;
 vec2 uv=grain;
 vec3 dat=vec3(.5);vec3 on=n;
 vec3 bake=irradiance.z<0.?textureLod(radiance,irradiance.xy,0.).rgb:irradiance;
 if(irradiance.z<0. && min(roomLights.x,roomLights.y)<1.){
   vec2 q=irradiance.xy*vec2(textureSize(radiance,0))-.5;
   ivec2 i=ivec2(floor(q));
   vec2 f=fract(q);
   bake.r=mix(mix(poweredLamp(i),poweredLamp(i+ivec2(1,0)),f.x),
              mix(poweredLamp(i+ivec2(0,1)),poweredLamp(i+ivec2(1,1)),f.x),f.y);
 }
 // Negative fire weights are reserved for the separate spa batches.
 // The two leaf skins straddle the centre plane throughout its travel.
 bool leafPanel=irradiance.y<-.5 && irradiance.y> -1.5;
 bool trimPanel=irradiance.y< -1.5;
 bool innerLeaf=leafPanel && p.z> -15.313;
 bool reveal=trimPanel && p.z> -15.26 && p.z< -15.04;
 if(leafPanel||trimPanel){
   bake.g=0.;
   if(leafPanel||p.z< -15.04){
     float exposure=1.-smoothstep(.414,.528,abs(p.x-8.45));
     bake.r=innerLeaf?.13+.185*exposure:reveal?.24:.0;
     bake.b=.76+.21*exposure;
   }
 }
 bake*=bake;
 float ao=mix(.21,1.,bake.b);
 #ifdef DINNER
   // Baked normal slopes, browning/seasoning and perceptual roughness.
   vec4 food=texture(dinnerMap,uv);
   dat=vec3(food.rg,.5);
   rough=food.a;
   strength=1.;
   shine=.052;
   if(m==52.){
     base*=mix(vec3(.47,.19,.075),vec3(1.68,1.97,2.18),smoothstep(.1,.94,food.b));
     shine=.032;strength=.78;
   }else if(m==53.||m==0.){
     base*=max(.08,1.+1.45*(food.b-.53));
     if(m==0.)rough-=.08;
     // Gravy just laps over the lower face of the first slice.
     float edge=dishPosition.x*1000.+270.*dishPosition.z+.47*(dishPosition.y-.0145)*1000.;
     float curve=edge+2.*sin(dishPosition.z*204.)+5.*(food.b-.5);
     float sauce=1.-smoothstep(38.,42.,curve);
     base=mix(base,vec3(.265,.063,.016)*(1.+.18*cos(curve*.32)),sauce);
     shine=mix(.052,.1,sauce);
     rough=mix(rough,.23,sauce);
     strength=1.-.93*sauce;
     dat.r+=.36*exp(-sq(curve-40.)*.45);
   }else{
     base*=.59+.8*food.b;
     if(m==55.)shine=.102;
     if(m==56.)rough=.65;
   }
 #elif defined(VINYL)
   vec3 paint=texture(vinylPaint,uv).rgb;
   base=mix(paint/12.92,pow((paint+.055)/1.055,vec3(2.4)),step(vec3(.04045),paint));
   vec3 finish=texture(vinylDetail,uv).rgb;
   dat=vec3(finish.r,1.-finish.g,.5);
   rough=.235+.255*finish.b;
   strength=1.62;
   shine=.057;
 #else
 if(m==130. || m==131.){
   // Filter each repeating relief at its projected pixel size.
   vec3 fibre=texture(twill,uv*vec2(.78,1.6)).rgb;
   bool rope=m==130.;
   vec2 cell=rope?vec2(uv.x*39.,uv.y*57.+uv.x):uv*vec2(101.,32.);
   vec2 fade=1.-smoothstep(vec2(.16),vec2(.56),fwidth(cell));
   vec2 phase=6.283185*cell;
   if(rope)phase.x+=phase.y*2.;
   else phase.y+=.82*sin(phase.x)*fade.x;
   vec2 crest=.5+.5*cos(phase)*fade;
   vec2 slope=sin(phase)*fade;
   base*=rope?(.62+.65*sqrt(crest.y)+.12*crest.x):(.21+.93*max(pow(crest.x,3.),pow(crest.y,2.))+.28*(1.-fade.x*fade.y));
   base*=.99+1.45*(fibre.b-.5);
   dat=vec3(.5+(fibre.rg-.5)*.63+slope*(rope?vec2(.08,.44):vec2(.39,.33)),fibre.b);
   strength=1.18;rough=.78;shine=.022;fuzz=rope?.36:.08;
   m=46.;
 }else if(m>=120.){
   #ifdef PORTABLE
   vec3 d=casePoint;
   #else
   vec3 d=vec3(1.19-p.x,p.y+.0015,-10.40-p.z)/1.2;
   #endif
   if(m>=124.){
     float row=m==126.?18.:m==127.?39.:0.;
     if(m==125.)return mix(vec3(.13,.18,.27),vec3(1.42,1.72,2.4),robotPose.z);
     base=pow(texture(skiPainting,(vec2(1470.,1350.+5.*row)+uv*vec2(400.,m==127.?75.:70.))/vec2(2000.,2240.)).rgb,vec3(2.2));
     rough=.32;shine=.05;
   }else if(m==122.){
     base=pow(texture(skiPainting,(vec2(1160.,1246.)+uv*vec2(177.,66.))/vec2(2000.,2240.)).rgb,vec3(2.2));
     rough=.21;shine=.12;
   }else{
     uv=(d.xy+vec2(.72,.38)*d.z)*3.5;
     dat=texture(schist,uv).rgb;
     float vinyl=0.;
     if(m==120. && d.z>.08){
       vec2 q=vec2(d.x+.215,.638-d.y)/.0003;
       vec4 art=texture(skiPainting,(q+vec2(0.,1140.))/vec2(2000.,2240.));
       if(q.x>0.&&q.x<900.&&q.y>0.&&q.y<1100.)vinyl=art.a;
       base=mix(base,pow(art.rgb,vec3(2.2)),vinyl);
     }
     strength=mix(.046,.018,vinyl);
     rough=mix(m==121.?.48:.36,.235,vinyl)+.08*(dat.b-.5);
     shine=mix(.036,.045,vinyl);
     if(m==123.){rough=.17;shine=.105;strength=.012;}
   }
 }else if(m>=112.){
   // Reuse packed normal / grain textures at food scale, without new samplers.
   vec3 d=vec3(-p.z-5.078,p.y-.786,p.x+6.948)*1000.;
   uv=(d.xz+d.y*vec2(.51,.83))*.004;
   vec3 fleck=texture(schist,uv).rgb;
   vec3 micro=texture(twill,uv*2.1).rgb;
   dat=fleck;
   float graininess=fleck.b-.5;
   strength=.27; rough=.28+.12*graininess; shine=.087;
   if(m==112.||m==114.){
     vec2 grid=d.xz*(m==112.?.35:.134)+graininess*.27;
     vec2 cell=floor(grid);
     float seed=hash(cell);
     vec2 delta=fract(grid)-.32-.35*vec2(hash(cell+8.),hash(cell-2.));
     float aa=clamp(fwidth(grid.x)+fwidth(grid.y),.04,.64)*.38;
     if(m==112.){
       float edge=smoothstep(236.,245.,length(d.xz/vec2(1.,.54))+graininess*9.);
       float spot=step(.73,seed)*(1.-smoothstep(.13-aa,.13+aa,length(delta)));
       spot+=smoothstep(.61,.78,micro.b+.42*graininess);
       base*=mix(vec3(1.),vec3(.42,.205,.061),min(1.,spot+.87*edge));
       base*=.95+.37*graininess;
       strength=.097; rough=.24+.15*micro.b; shine=.14;
     }else{
       float blister=1.-smoothstep(.13,.48,length(delta));
       float salt=step(.899,seed)*(1.-smoothstep(.234-aa,.234+aa,max(abs(delta.x),abs(delta.y))));
       float top=smoothstep(80.,91.,d.y);
       base*=mix(vec3(.34,.13,.055),vec3(1.47,1.58,1.1),clamp(top*.65+graininess*2.+blister*.44,0.,1.));
       vec2 score=abs(fract((d.xz+vec2(63.,28.)+graininess*4.)/vec2(27.,25.))-.5);
       float sear=smoothstep(.31,.53,max(score.x,score.y)+graininess*.37);
       base*=vec3(.77,.54,.39)*(.56+.88*seed+.38*blister)*(1.-.69*sear);
       base=mix(base,vec3(1.28,1.18,1.),salt*top);
       dat.rg+=delta*blister*.7;
       strength=1.34; rough=.174+.21*micro.b; shine=.135;
     }
   }else if(m==113.){
     float h=d.y-4.*cos((d.x-45.)*.016)-1.4*sin(d.z*.071+d.x*.042)+graininess*4.+2.*sin(d.x*.057+d.z*.092);
     uv=vec2(d.x+d.z,h)*vec2(.002,.021);
     dat=texture(joinery,uv).rgb;
     h+=2.1*sin(.082*d.x+.12*d.z+.055*h)+.95*sin(.16*d.x-.08*d.z+.24*h);
     float fat=smoothstep(50.,54.,h)-smoothstep(72.,78.,h)+smoothstep(21.,24.,h)-smoothstep(29.,32.,h);
     base=mix(vec3(.46,.185,.084),vec3(1.,.66,.415),fat);
     base*=.64+.67*dat.b+graininess*.54;
     base*=.4+.6*smoothstep(12.,23.,h);
     float seam=abs(sin(h*.37+graininess*1.4+.8*sin(d.x*.073)+.037*d.z));
     base*=.67+.37*smoothstep(.04,.52,seam)+.32*graininess;
     base+=vec3(.37,.21,.098)*(1.-smoothstep(.2,2.3,abs(h-50.)));
     dat.rg+=.36*(fleck.rg-.5);
     strength=.84; shine=.151;
   }else if(m==115.){
     base*=.97+.29*graininess+.09*micro.b;
     strength=.14; shine=.125;
   }else if(m==116.){
     rough=.54; shine=.026;
   }else if(m==117.){
     base*=1.+.93*graininess;
     strength=.41; shine=.084;
   }else if(m==118.){
     strength=1.46; shine=.144; base*=.45;
     base*=1.+1.52*graininess;
   }else{
     base*=.68+.65*fleck.b;
     strength=.046; rough=.15; shine=.185;
   }
 }else if(m>=107.){
   // Project in cabin space to maintain a continuous grain across seams.
   vec3 d=p-lunchBase;
   uv=(d.xz+vec2(.47,.94)*d.y)*7.3;
   vec3 fleck=texture(schist,uv).rgb;
   vec3 micro=texture(twill,uv*2.83).rgb;
   if(m==107.){
     float radius=length(d.xz);
     float edge=smoothstep(.123,.129,radius+.006*(fleck.b-.5));
     vec2 cell=d.xz*415.;
     float seed=hash(floor(cell));
     float aa=clamp(fwidth(cell.x)+fwidth(cell.y),.03,.55)*.43;
     float spot=step(.78,seed)*(1.-smoothstep(.14-aa,.14+aa,length(fract(cell)-.5)));
     spot+=smoothstep(.59,.75,micro.b+.44*(fleck.b-.5));
     base*=mix(vec3(1.),vec3(.46,.27,.116),min(1.,spot+.92*edge));
     base*=.84+.29*fleck.b;
     dat=fleck; strength=.085; rough=.23+.16*micro.b; shine=.18;
     // Soft occlusion around the irregular outline of the loaf.
     vec2 loaf=abs(mat2(.943,.333,-.333,.943)*d.xz)/vec2(.094,.055);
     float cover=dot(pow(loaf,vec2(2.67)),vec2(1.));
     base*=mix(.45+.55*smoothstep(.78,1.35,cover),1.,loafTaken);
   }else if(m==110.){
     dat=micro;
     float satin=texture(joinery,uv*vec2(.45,2.7)).b;
     base*=.87+.16*satin+.095*micro.b;
     rough=.325+.086*satin;strength=.047;shine=.115;
   }else{
     vec3 pores=texture(schist,uv*2.24).rgb;
     float pit=1.-smoothstep(.275,.46,pores.b+.47*(fleck.b-.5));
     float flour=smoothstep(.54,.73,fleck.b+.47*(micro.b-.5));
     base*=max(.14,.44+.97*fleck.b+.34*(micro.b-.48)-pit*.63);
     base=mix(base,vec3(.93,.71,.44),flour*(m==108.?.26:.21));
     dat=mix(pores,fleck,.38);rough=.79;strength=m==111.?.41:1.43;shine=.026;
   }
 }else if(m==106.){
   rough=.226;shine=.095;strength=.045;
   dat=texture(hide,uv*3.).rgb;
   vec2 offset=p.xz-vec2(-8.32,-1.76);
   if(length(offset)>.094){
     vec2 q=vec2(abs(dot(offset,vec2(.53,.848))),p.y-.036);
     if(dot(offset,vec2(.848,-.53))>.08){
       float paw=min(length((q-vec2(.006,.013))*vec2(1.24,1.)),length((q-vec2(.017,.005))*vec2(1.28,1.)))-.006;
       paw=min(paw,length(vec2(q.x*.79,q.y+.005+q.x*q.x*30.))-.011);
       base*=mix(.023,1.,smoothstep(-.0005,.0005,paw));
     }
   }else base*=.74+.26*smoothstep(.02,.058,p.y);
 }else if(m>=100.){
   // A9. Baffle coordinates in metres keep the textile stable across the dome.
   if(m==100.){
     vec2 cloth=uv;
     uv=cloth*2.36;
     vec3 thread=texture(twill,uv).rgb;
     vec3 slub=texture(twill,cloth*vec2(.39,.56)).rgb;
     dat=vec3(thread.rg+.24*(slub.rg-.5),thread.b);
     base*=clamp(1.+2.32*(thread.b-.5)+.51*(slub.b-.5),.31,1.65);
     base*=1.-.32*smoothstep(.339,.345,length(cloth));
     rough=.79;shine=.012;strength=1.72;fuzz=.48;
   }else if(m==101.){
     rough=.268;shine=.69;strength=.035;
     dat=texture(hide,uv*9.).rgb;
   }else if(m==104.){
     uv=vec2(uv.x*.23,uv.y*.55);
     dat=texture(joinery,uv).rgb;
     base*=clamp(1.+1.22*(dat.b-.5)+.37*(texture(joinery,uv*3.7).b-.5),.47,1.5);
     rough=.46;shine=.035;strength=.36;
   }else if(m==105.){
     rough=.68;shine=.016;
   }else{
     rough=.53;shine=.028;strength=.063;
     // A rounded grip depression above the motor cover.
     if(m==102.){
       vec2 q=vec2(max(0.,abs(uv.x)-.036),uv.y-.086+.002*sq(uv.x/.061));
       float d=length(q);
       base*=1.-(.46+.29*clamp(q.y/.023,-1.,1.))*(1.-smoothstep(.019,.027,d));
       base*=1.+.13*(1.-smoothstep(0.,.003,abs(d-.027)));
     }else{
       // Three rings of pill-shaped vents. Integrate their coverage when
       // slots are smaller than one pixel to suppress distant shimmer.
       vec2 q=uv+vec2(0.,.153);
       float r=length(q/vec2(.194,.157));
       float band=(r-.679)*9.6;
       float turn=atan(q.y*1.205,q.x)*16.552114;
       float aa=clamp(length(fwidth(q))*98.,.022,.66);
       vec2 cell=vec2(abs(fract(turn)-.5),max(0.,abs(fract(band)-.5)-.27)*1.59);
       float d=length(cell);
       float mask=smoothstep(.0,.09,band)*(1.-smoothstep(2.92,3.,band));
       float slot=1.-smoothstep(.30-aa,.30+aa,d);
       base*=1.-mask*.965*mix(slot,.49,smoothstep(.25,.61,aa));
       shine*=1.-mask*slot;
     }
     if(uv.y<-.034){
       // Signed distance from the moulding to the three tapered oak inserts.
       vec2 local=mat2(-.572215,-.820104,.820104,-.572215)*(p.xz-vec2(4.06,-1.12));
       vec3 v0=vec3(abs(local.x),p.y+.0015,local.y)/${a9Scale};
       vec3 front=v0-vec3(.274,0.,-.066),back=v0-vec3(0.,0.,-.403);
       vec3 f=normalize(vec3(-.192,.36492,-.024255)),b=normalize(vec3(0.,.42703,.29042));
       float lip=min(length(cross(front,f))-.0197*dot(front,f),length(cross(back,b))-.0183*dot(back,b));
       base*=.027+.973*smoothstep(.012,.0133,lip);
       base*=.66+.34*smoothstep(.012,.019,lip);
     }
     dat=texture(hide,uv*4.).rgb;
   }
 }else if(m>=91.){
   // Packed grocery labels, kraft, waxy fruit, lacquer and floury crust.
   if(m<=92.||m>=96.)base*=pow(texture(printing,uv).rgb,vec3(2.17));
   uv=(p.xy+p.z*vec2(.64,.89))*4.;
   dat=texture(hide,uv).rgb;
   bool gloss=m==92.||m==94.||m==96.||m==97.;
   rough=(gloss?.28:.78)+.13*(dat.b-.5);
   strength=gloss?.16:.72;
   shine=gloss?.054:.021;
   base*=.85+.3*dat.b;
   if(m==96.){ // crinkled transparent film, contents precomposited
     dat=texture(schist,uv*.63).rgb;
     rough=.24+.12*dat.b;
     strength=.72;
     shine=.073;
   }
   if(m==97.){rough=.21;shine=.096;strength=.07;}
   if(m==98.){rough=.376;shine=.057;strength=.46;}
   if(m==99.){rough=.61;strength=.87;fuzz=.12;}
   if(m==95.){
     dat=texture(schist,uv*1.6).rgb;
     base*=.53+dat.b;
     strength=1.85;
   }
 }else if(m>=80.){
   // Wrapping shares the cabin's relief maps and the spare lower-right
   // corner of the print atlas. UV integer parts encode face size in mm.
   if(m==84.||m==85.){
     uv=grain*vec2(.28,.12);
     dat=texture(twill,uv).rgb;
     float velvet=step(m,84.);
     strength=.24+.54*velvet;
     base*=.79+.42*dat.b;
     rough=.31+.34*velvet;
     fuzz=.28+.85*velvet;
     shine=.137-.087*velvet;
   }else{
     bool tag=m==90.;
     vec2 size=(floor(abs(grain))+vec2(0.,1.))*.001;
     vec2 xy=fract(abs(grain))-.5;
     float scale=m==82.?.157:m==86.?.108:m==87.?.091:m==81.?.135:.165;
     vec2 tile=tag?grain:vec2(xy.x,-xy.y)/scale;
     tile+=tag?vec2(0.):vec2(.185,.133);
     vec2 cell=floor(tile+.5);
     if(!tag)tile.x+=floor(tile.y+.5)*.5;
     vec2 rep=tag?tile:fract(tile+.5);
     float mini=(tag||m==83.||m==88.||m==89.)?0.:step(.53,hash(cell));
     float zoom=1.+mini*.49;
     rep=(rep-.5)*zoom+.5;
     vec2 st=(vec2(1400.5,1341.5)+clamp(rep,0.,1.)*191.)/vec2(1600.,1544.);
     vec2 grad=vec2(191.)/vec2(1600.,1544.);
     vec2 unwrapped=tag?grain:xy/scale;
     vec3 mask=textureGrad(painting,st,dFdx(unwrapped)*grad,dFdy(unwrapped)*grad).rgb;
     // Fade the ink before the atlas gutter on smaller staggered motifs.
     vec2 border=abs(rep-.5);
     mask.rg*=1.-smoothstep(.425,.488,max(border.x,border.y));
     uv=tag?grain:xy*2.88;
     dat=texture(hide,uv).rgb;
     float fiber=texture(schist,uv*4.3).b;
     float foil=m==83.?1.:0.;
     float gold=0.;
     float ink=0.;
     vec3 dye=vec3(.94,.83,.61);
     if(m==80.||m==81.||m==86.||m==87.){
       ink=m==81.?mix(mask.g,mask.r,mini):mask.r;
       if(m==80.||m==81.){gold=ink;dye=vec3(.98,.61,.19);}
     }else if(m==82.||tag){
       ink=mask.g;
       dye=vec3(.041,.028,.021);
     }
     base=mix(base,dye,ink);
     float scratch=mask.b;
     base*=.97+.47*(fiber-.5)+.32*(dat.b-.5)+scratch*(.035+.61*foil);
     dat.rg+=vec2(.32,-.39)*scratch*foil;
     strength=.42+foil*.46;
     rough=.647-.345*max(foil,gold);
     shine=.03+.35*foil+.18*gold;
     if(grain.x<0.){
       // Tucked triangular returns and a pressed seam on each short end.
       vec2 edge=size*.5-abs(xy);
       float seam=min(abs(edge.y-edge.x),abs(xy.y)+max(0.,size.y*.5-edge.x));
       float aa=max(.0005,fwidth(seam)*.6);
       base*=1.-.55*(1.-smoothstep(.00035,.0015+aa,seam))+.27*(1.-smoothstep(.0,.0016+aa,abs(seam-.0024)));
       dat.r+=.22*(1.-smoothstep(.0,.003+aa,seam));
     }
   }
 }else if(m==76.){
   // Satin anodised aluminium with fine directional brushing.
   uv=vec2(p.y+p.z*.32,p.x)*vec2(8.,.58);
   dat=texture(joinery,uv).rgb;
   base*=.91+.13*dat.b;
   strength=.042;rough=.38;shine=.28;
 }else if(m==75.){
   uv=vec2(grain.x*4.,grain.y*.82);
   dat=texture(schist,uv).rgb;
   float oxide=smoothstep(.41,.64,dat.b+.38*(texture(schist,uv*5.).b-.5));
   base*=mix(vec3(.34,.39,.47),vec3(1.12,.74,.51),oxide);
   strength=.82;shine=.24;rough=.39+.31*oxide;
 }else if(m==74.){
   // Grain follows the turned handle, including its rounded heel.
   uv=vec2(grain.x*.36+.007*sin(grain.y*8.),grain.y*.133);
   dat=texture(joinery,uv).rgb;
   base*=vec3(1.05,1.72,2.93)*max(.45,1.+1.07*(dat.b-.5)+.61*(texture(joinery,uv*3.7).b-.5));
   rough=.47;strength=.24;shine=.056;
 }else if(m==73.){
   rough=.31;strength=0.;
 }else if(m==71.){
   rough=.49;shine=.07; base*=.68;
 }else if(m==70.){
   uv=vec2((p.y+p.z)*1.23,p.x*.31);
   uv.x+=.009*sin(11.*p.x+4.*p.z);
   dat=texture(joinery,uv).rgb;
   vec3 pores=texture(schist,uv*vec2(7.,2.)).rgb;
   base*=vec3(.305,.43,.52)*max(.1,1.+(dat.b-.5)*2.57+(pores.b-.5)*2.13);
   dat.rg=mix(dat.rg,pores.rg,.4);strength=1.47;rough=.57;
 }else if(m==67.||m==68.||m==69.){
   uv=(p.xy+p.z*vec2(.78,.34))*(m==67.?1.37:4.7);
   dat=texture(schist,uv).rgb;
   float grit=texture(schist,uv*3.9).b;
   base*=max(.18,.95+2.2*(dat.b-.5)+1.63*(grit-.5));
   strength=1.85;rough=.86;
   if(m==67.)base*=.275*(1.-.85*smoothstep(.68,1.43,p.y+.27*(grit-.5)));
   else{
     // Reuse the stone map so the cabin fits the WebGL 2 minimum of 16 fragment samplers.
     float heat=sat(.5+1.65*(texture(schist,uv*.18-vec2(.017,.074)*tm).b-.5));
     float fissure=1.-smoothstep(.013,.069,abs(dat.b+.24*grit-.62));
     float live=m==69.?.12+heat:smoothstep(.44,.83,heat+.19*sin(49.*p.y));
     if(p.z>1.){
       float charLevel=texture(schist,uv*vec2(.87,2.1)).b;
       live*=.065+.79*smoothstep(.46,.64,charLevel);
       live*=1.-.78*smoothstep(.36,.65,length(p.xz-vec2(-5.,2.68)));
       base+=vec3(.12,.107,.093)*smoothstep(.55,.73,charLevel);
     }
     float ember=(p.z>1.?fire1:fire2)*live*(.062+fissure*2.12)*(.31+grit);
     float ash=(.18+.52*sat(dot(room(n),vec3(-.36,.72,.54)))+.29*(p.z>1.?fire1:fire2))*ao;
     return base*(.52+grit)*ash+vec3(1.,.118+.067*ember,.006)*ember;
   }
 }else if(m==65.){

   rough=.35;strength=0.;
 }else if(m==66.){
   uv=vec2(uv.x*3.6,uv.y*.82);
   dat=texture(schist,uv).rgb;
   rough=.328;strength=.72;shine=.072;
   base*=.6+.54*dat.b;
 }else if(m==61.){
   // Leaf coordinates are distance from the midrib and phase across one lobe.
   float u=uv.x, rib=fract(uv.y)-.5;
   float mid=1.-smoothstep(.0018,.006+.48*fwidth(u),u);
   float branch=exp(-abs(rib)*38.)*max(0.,1.-1.48*u);
   vec2 cell=vec2(uv.x*1.78,uv.y*.21);
   vec3 fleck=texture(schist,cell).rgb;
   float filaments=sin(uv.y*43.+u*32.+fleck.b*4.)*(1.-smoothstep(.03,.12,fwidth(uv.y)));
   float lateral=abs(fract(u*21.-abs(rib)*.86+fleck.b*.16)-.5);
   float vein=(1.-smoothstep(.01,.09,lateral))*(1.-smoothstep(.003,.026,fwidth(u)));
   base*=.99+.58*(fleck.b-.5)+.09*cos(6.283*rib)+.048*filaments+.148*vein;
   base=mix(base,vec3(.275,.409,.053),min(1.,.92*mid+.46*branch));
   uv=cell;
   dat=vec3(fleck.rg,.5+.15*(fleck.b-.5));
   dat.r+=.41*mid;
   dat.g+=.33*sign(rib)*branch+.033*filaments;
   rough=.279+.092*fleck.b;strength=.34;shine=.052;
 }else if(m==62.){
   dat=texture(joinery,uv*vec2(1.6,.34)).rgb;
   base*=.98+.52*(dat.b-.5);rough=.47;strength=.27;
 }else if(m==63.){
   // Cast concrete, with large mottled patches and fine exposed aggregate.
   uv=vec2(uv.x*1.44,p.y);
   float wash=texture(schist,uv).b;
   uv*=6.86;
   dat=texture(schist,uv).rgb;
   float pits=smoothstep(.61,.76,1.-dat.b);
   base*=1.06+.44*(wash-.5)+.5*(dat.b-.5)-.22*pits;
   rough=.79;strength=.93;shine=.023;
 }else if(m==64.){
   uv=vec2(p.x+.65*p.z,p.y-.52*p.z)*8.;
   dat=texture(schist,uv).rgb;
   base*=.93+1.59*(dat.b-.5);strength=1.53;rough=.85;
 }else if(m==60.){
   // Oiled teak. The long fibres follow the individual board axes.
   vec3 figure=texture(joinery,uv*vec2(.86,.35)).rgb;
   uv.x+=.009*(figure.b-.5)+.0023*sin(uv.y*7.2+uv.x*11.);
   uv*=vec2(3.75,.87);
   vec3 pores=texture(joinery,uv).rgb;
   float fibre=clamp(1.06*(figure.b-.5)+.55*(pores.b-.5),-.44,.44);
   base*=1.+vec3(.79,1.,1.14)*fibre;
   dat=vec3(mix(figure.rg,pores.rg,.7),.5+.22*(pores.b-.5));
   strength=.56;rough=.51-.06*fibre;shine=.038;
 }else if(m==57.){
   rough=.22;shine=.068;strength=0.;
 }else if(m==58.){
   rough=p.y>.75?.21:.305;shine=.61;strength=.042;
   uv=vec2(p.x+p.z,p.y)*vec2(1.4,24.);
   dat=texture(joinery,uv).rgb;
   base*=.94+.16*(dat.b-.5);
 }else if(m==59.){
   uv=vec2(p.x,p.y+.55*p.z)*162.;
   vec2 diamond=mat2(1.,1.,1.,-1.)*uv;
   vec2 groove=sin(diamond*3.14159);
   float emboss=groove.x*groove.y;
   float fade=1.-smoothstep(.26,1.,length(fwidth(uv)));
   dat=texture(schist,uv*.064).rgb;
   dat.rg+=.13*fade*cos(diamond*3.14159)*groove.yx;
   base*=1.+.06*fade*emboss+.14*(dat.b-.5);
   rough=.82;strength=.38;fuzz=.23;
 }else if(m>=51. && m<=56.){
   if(m==51.){
     // Underglaze pine sprigs and clusters of three berries. Lathe U
     // repeats exactly at the seam. V is signed radius in millimetres.
     // Batch flips the lathe V coordinate. The loft service carries a
     // second U offset to select the narrower gilt border.
     bool gilt=uv.x>1.5;
     float r=1.-uv.y;
     float aa=clamp(fwidth(r)*.48,.24,1.5);
     if(!gilt && pigTaken<.5 && r>=0. && r<105.){
       vec2 pos=vec2(sin(uv.x*6.283185),cos(uv.x*6.283185))*r;
       vec2 d=pos/vec2(59.,81.);
       vec2 foot=vec2(abs(pos.x)-40.,min(abs(pos.y-70.),abs(pos.y+43.)));
       base*=(1.-.51*exp(-dot(foot,foot)/300.))*(1.-.48*exp(-dot(d*d,d*d)));
     }
     if(r>100.){
       float x=abs(fract(uv.x*(gilt?6.:8.)+.5)-.5)*(gilt?125.:94.);
       float y=r-119.-.002*x*x;
       float branch=max(abs(y)-.52,x-34.);
       float dx=mod(x+3.,5.4)-2.7;
       float leaf=max(length(vec2((dx-.63*abs(y)+2.3)*.83,(abs(y)-3.)*.32))-1.,abs(x-17.)-15.);
       float green=(1.-smoothstep(-aa,aa,min(leaf,branch)))*(1.-smoothstep(.85,2.7,aa));
       if(gilt){
         // Short secondary sprays fan out along the gold service.
         vec2 q=vec2(x-19.,abs(y)-4.);
         float needle=abs(fract(.31*q.x-.23*q.y)-.5);
         float spray=length(vec2(q.x*.068,(q.y-.24*q.x)*.235));
         green=max(green,(1.-smoothstep(.72,1.04,spray))*(.25+.52*(1.-smoothstep(.08,.38,needle))));
       }
       base=mix(base,vec3(.063,.148,.036),green);
       vec2 b=vec2(x-36.,y);
       float berry=min(length(b-vec2(3.,0.)),length(vec2(b.x+1.,abs(b.y)-3.1)));
       float red=gilt?berry-1.81:min(berry-1.81,abs(r-137.)-1.12);
       base=mix(base,vec3(.55,.012,.008),1.-smoothstep(-aa,aa,red));
     }
     rough=.265;strength=0.;shine=.066;
     if(gilt){
       float gold=1.-smoothstep(-aa,aa,abs(r-138.)-.83);
       base=mix(base,vec3(.76,.392,.072),gold);
       shine+=.36*gold;
     }
   }else{
     // Stable, object-local microrelief from the existing compressed
     // normal/height atlas, with a finer temper on dipped chocolate.
     dat=texture(schist,uv).rgb;
     float grit=dat.b-.5;
     bool glaze=m==53.;
     base*=1.+grit*(glaze?.13:.51);
     rough=glaze?.275:m==56.?.73:.52;
     strength=glaze?.075:m==56.?.86:.41;
     shine=glaze?.071:.036;
     fuzz=m==56.?.18:.04;
     if(m==54. && uv.x>9.){
       vec3 crumb=texture(twill,uv*3.47).rgb;
       float pores=crumb.b-.5;
       base*=clamp(.99+.72*grit+pores*.84,.45,1.42);
       dat.rg+=.63*(crumb.rg-.5);
       rough=.73+.19*pores;strength=.92;shine=.024;
     }
   }
 }else if(m>=47. && m<=50.){
   // Original printed artwork on the paper, with fine independent grain.
   if(m==48.){
     vec2 scale=vec2(1600.,1544.);
     vec2 label=uv*vec2(503.,403.)/scale;
     vec2 offset=vec2(350.5,1335.5)+step(.5,uv.y)*vec2(536.,-198.);
     vec3 ink=textureGrad(painting,label+offset/scale,dFdx(label),dFdy(label)).rgb;
     base=pow(ink,vec3(2.17));
   }
   uv=vec2(p.x+.56*p.z,p.y-.81*p.z)*9.3;
   dat=texture(schist,uv).rgb;
   if(m==47.){
     float cut=texture(joinery,uv*vec2(.38,2.2)).b-.5;
     base*=vec3(.81,.79,.81)*(1.+.32*(dat.b-.5)+.26*cut);
     rough=.436+.12*cut;shine=.047;strength=.18;
   }else{
     base*=1.+.105*(dat.b-.5);
     rough=.593;shine=.026;strength=.14;
   }
 }else if(m>=43. && m<=46.){
   // Bonsai upholstery. The cross-grain and nap follow each rolled section.
   vec2 fabric=uv;
   uv=mat2(.823,.568,-.568,.823)*fabric*2.14;
   vec3 weave=texture(twill,uv).rgb;
   vec3 fleck=texture(twill,mat2(.71,-.71,.71,.71)*fabric*.54).rgb;
   float nap=clamp(1.+2.24*(weave.b-.5)+.46*(fleck.b-.5),.38,1.7);
   base*=nap;
   dat=vec3(.5+.72*(weave.rg-.5)+.19*(fleck.rg-.5),weave.b);
   rough=.785+.13*(fleck.b-.5);
   strength=1.38;shine=.014;fuzz=.71;
   if(p.y>3.12 && m==46. && a.r>.98){
     float band=1.-smoothstep(.018,.022+fwidth(fabric.y),abs(fabric.y-.05));
     base*=mix(vec3(1.),vec3(.14,.16,.19),band);
   }
   if(m!=46.){
     float edge=abs(fract(fabric.x/.39+.5)-.5)*.39;
     if(p.y>3.12)edge=1.;
     if(m==45.)edge=min(abs(fabric.x),abs(abs(fabric.x)-.453));
     if(m==44. && abs(fabric.x)>1.09)edge=.19;
     float seam=m==43.?min(edge,abs(fabric.y)):edge;
     float along=seam==edge?fabric.y:fabric.x;
     float aa=max(.0001,fwidth(seam));
     float line=(1.-smoothstep(.00035,.00165+aa,seam))*.002/(.002+aa);
     float thread=(1.-smoothstep(.00012,.00048+aa,abs(seam-.0031)))*.00075/(.00075+aa);
     float loop=.64+.36*cos(1256.637*along)*(1.-smoothstep(.001,.004,fwidth(along)));
     base*=1.-.74*line+.69*thread*loop;
   }
 }else if(m==41.){
   // Light diffused through a fine spun membrane. Filter the wire shadows
   // as the ribs converge at the collars or shrink at a distance.
   float arc=uv.x*44., px=max(.001,fwidth(arc));
   float edge=abs(fract(arc+.5)-.5);
   float wire=(1.-smoothstep(.009,.029+.57*px,edge))*.036/(.036+.42*px);
   float bow=(.5-.5*cos(6.2831853*arc))*(1.-smoothstep(.19,.95,px));
   float pole=abs(2.*uv.y-1.);
   float facing=sat(dot(n,v));
   float fibres=texture(twill,uv*vec2(4.,1.5)).b-.5;
   float diffusion=(.54+.46*sqrt(facing))*(.87+.34*pole-.29*smoothstep(.79,1.,pole));
   diffusion*=.83+.22*bow-.48*wire+.2*fibres;
   diffusion*=1.-.23*smoothstep(.51,.95,n.y);
   return mix(vec3(.13,.14,.16),vec3(2.10,1.53,.95),roomLights.x)*diffusion+skyRatio*vec3(.1,.095,.083)*sat(dot(n,solar));
 }else if(m==42.){
   // Soft fill on the thin ivory suspension, including the ferrule end.
   return base*(vec3(.28,.243,.213)+vec3(.23,.158,.093)*roomLights.x*(uv.y+2.*bake.r)+.18*skyRatio*sat(dot(n,solar)));
 }else if(m==40.){
   float glyph=texture(painting,(vec2(6.5,1338.5)+uv*vec2(299.,199.))/vec2(1600.,1544.)).r;
   return vec3(.004,.005,.006)+vec3(1.45,1.72,2.)*glyph*roomLights.y+vec3(.035)*pow(1.-sat(dot(n,v)),3.);
 }else if(m==38.||m==39.){
   rough=m==38.?.38:.225;
   strength=0.;
 }else if(m==35.){
   // Flat-cut walnut, with continuous grain along the bent sheets and
   // vertical grain on each blade. The cut edge exposes the thin plies.
   uv+=vec2(a.b,-.46*a.b);
   vec3 figure=texture(joinery,uv*vec2(.54,.21)).rgb;
   uv.x+=.0035*(figure.b-.5)+.002*sin(uv.y*8.+uv.x*12.);
   uv*=vec2(2.95,.69);
   vec3 pores=texture(joinery,uv).rgb;
   float stain=clamp(.91*(figure.b-.5)+.46*(pores.b-.5),-.42,.45);
   float edge=smoothstep(.002,.15,min(a.r,1.-a.r));
   float bands=cos(43.9823*a.r)*(1.-smoothstep(.016,.124,fwidth(a.r)));
   base=mix(vec3(.119,.057,.032),vec3(.324,.181,.109),.5+stain)*a.g;
   base*=mix(1.,.82+.112*bands,edge);
   dat=vec3(mix(figure.rg,pores.rg,.78),.5+.23*(pores.b-.5));
   rough=.382+.049*edge-.068*stain;
   strength=.39;
   shine=.046;
 }else if(m==34.){
   // Dyed veneer under a satin clear coat. Let the broad figure wander
   // slightly across the finer longitudinal pores of each pressed blank.
   float depth=a.r;
   uv.x+=.008*sin(uv.y*5.7+uv.x*11.)+.004*sin(uv.y*9.2-uv.x*7.);
   vec3 figure=texture(joinery,uv*vec2(.36,.19)+.27).rgb;
   uv*=vec2(1.64,.29);
   vec3 pore=texture(joinery,uv).rgb;
   // Keep stain variation restrained. Most fine detail comes from the
   // changing response of the lacquer to the light at grazing angles.
   float fibre=clamp(.39*(figure.b-.5)+.19*(pore.b-.5),-.125,.125);
   float edge=smoothstep(.01,.14,min(depth,1.-depth));
   float layers=cos(depth*43.9823)*(1.-smoothstep(.018,.115,fwidth(depth)));
   base=vec3(.004,.168,.102)*(1.+fibre)*mix(1.,.82+.049*layers,edge);
   dat=vec3(mix(figure.rg,pore.rg,.82),.5+.17*(pore.b-.5));
   rough=.374+.044*edge+.085*fibre;
   strength=.28;
   shine=.054;
 }else if(m==29.){
   vec3 ax=abs(room(n));
   vec2 planar=ax.y>.77?p.xz:ax.x>.75?p.zy:p.xy;
   uv=planar*.43;
   dat=texture(schist,uv).rgb;
   vec3 fine=texture(schist,uv*4.7).rgb;
   base*=.986+.34*(dat.b-.5)+.19*(fine.b-.5);
   // Analytic grout coverage avoids broken seams as the projected
   // width falls below one pixel. Keep the vanity stone seamless.
   if(p.y<.005||p.x>9.18||p.x<5.12||p.z< -15.02||p.z> -10.38){
     vec2 pitch=ax.y>.77?vec2(.82,.78):vec2(ax.x>.75?.78:.68333,.906);
     vec2 offset=ax.y>.77?vec2(5.1,-10.36):vec2(ax.x>.75?-10.36:5.1,0.);
     vec2 dist=abs(fract((planar-offset)/pitch+.5)-.5)*pitch;
     vec2 width=max(fwidth(planar),vec2(.0003));
     vec2 line=clamp((.0026+width*.5-dist)/width,0.,1.)*min(vec2(1.),.0052/width);
     base*=1.-.46*max(line.x,line.y);
   }
   dat.rg=mix(dat.rg,fine.rg,.49);
   strength=.24;rough=.49+.17*dat.b;shine=.072;
 }else if(m==28.){
   float h=uv.y;
   vec2 grainUV=uv*vec2(2.75,.68)+step(3.955,p.x)*.41;
   dat=texture(joinery,grainUV).rgb;
   float grit=texture(schist,uv*3.8+step(3.955,p.x)*.37).b;
   float wear=smoothstep(.56,.74,grit+.28*(dat.b-.5));
   float edge=smoothstep(.91,1.,abs(uv.x)/(.064+.009*cos(h*3.14159)+.0025*h));
   base*=clamp(.85+2.4*(dat.b-.5)+.51*(grit-.5),.19,1.72);
   base*=mix(vec3(1.),vec3(1.37,1.34,1.07),smoothstep(1.81,1.816,h));
   float band=abs(h-1.604);
   float aa=clamp(fwidth(h),.0004,.008);
   float paint=1.-smoothstep(.088-aa,.088+aa,band);
   float red=1.-smoothstep(.018-aa,.018+aa,band);
   vec3 ink=mix(vec3(.025,.014,.011),vec3(.65,.028,.009),red);
   ink*=.69+.7*grit+.44*(dat.b-.5);
   ink*=1.-.47*(1.-smoothstep(.001,.003,abs(band-.052)));
   base=mix(base,ink,paint*(1.-.64*wear));
   base=mix(base,vec3(.92,.54,.215),.32*edge+.17*wear);
   float frost=smoothstep(.43,.73,grit+.23*edge+.21-4.8*h);
   base=mix(base,vec3(.89,.87,.83),frost);
   rough=.347+.35*wear+.23*frost;shine=.116;strength=2.17;uv=grainUV;
 }else if(m==37.){
   vec2 hiroUV=(vec2(1210.5,804.5)+uv*vec2(347.,521.))/vec2(1600.,1544.);
   base=pow(texture(painting,hiroUV).rgb,vec3(2.17));
   rough=.51;shine=.016;
 }else if(m==27.){
   vec2 coverUV=vec2(1195.5-734.*uv.y,804.5+519.*uv.x)/vec2(1600.,1544.);
   base=pow(texture(painting,coverUV).rgb,vec3(2.17));
   rough=.52;shine=.024;
 }else if(m==26.){
   vec2 q=(uv-.5)*vec2(1.07922,1.06733)+.5;
   vec3 ink=texture(painting,(vec2(.5,804.5)+clamp(q,0.,1.)*vec2(448.,527.))/vec2(1600.,1544.)).rgb;
   base=any(greaterThan(abs(q-.5),vec2(.5)))?vec3(.94,.89,.79):pow(ink,vec3(2.17));
   rough=.57;shine=.018;
 }else if(m>=22.){
   vec3 ink=m==25.?texture(skiPainting,uv*vec2(1.,1126./2240.)).rgb:m==22.?texture(bauhaus,uv).rgb:m==23.?texture(moma,uv).rgb:texture(fjordArt,uv).rgb;
   base*=pow(ink,vec3(2.17));
   rough=m>=24.?.76:.49;shine=.016;
 }else if(m==20.){
   vec3 ink=texture(painting,uv*vec2(1.,800./1544.)).rgb;
   base*=ink*ink;rough=.87;
 }else if(m==1.){
   uv*=vec2(.64,.419);
   dat=texture(joinery,uv).rgb;
   base*=.995+1.25*(dat.b-.5);
   rough=.456;strength=2.63;
   if(abs(p.y+.0015)<.0015 && on.y>.99){
     float seam=abs(fract((p.z-3.8075)/.184)-.5);
     base*=1.-.49*smoothstep(.448,.50,seam);
     if(p.z>.03)rough-=.084;
   }
 }else if(m==2.){
   uv=(p.xy+vec2(.84,.66)*p.z)*1.11+grain*.32;
   dat=texture(schist,uv).rgb;
   base*=.96+2.14*(dat.b-.49);
   rough=.786;strength=2.34;
 }else if(m==3.){
   rough=.276;shine=.45;
   if(abs(p.x-.05)<1.02 && p.y<1.74 && abs(p.z+6.)<.4){
     vec3 pit=texture(schist,p.xy*4.31+p.z*2.18).rgb;
     base*=.44+.68*(pit.b-.5);
     rough=.48+.26*(pit.b-.5);shine=.24;
   }
 }else if(m==4.||m==12.||m==16.){
   if(m==12. && abs(p.y-.02)<.002 && abs(p.x+6.948)<1.55 && abs(p.z+5.128)<1.65){
     vec2 q=vec2(abs(p.x+6.948)-.915,p.z+5.128);
     q.y=abs(q.y-.941*round(q.y/.941));
     vec2 foot=vec2(min(abs(q.x-.256),abs(q.x+.211)),abs(q.y-.216));
     base*=1.-.65*exp(-max(0.,length(foot)-.018)*75.)-.15*exp(-dot(q,q)*10.);
   }
   if(m==4. && a.w>4.25){
     // Soft local occlusion under the gold band, evergreen fan and berry cluster.
     vec2 q=uv*1000.;
     float width=mix(32.,21.,smoothstep(-9.,6.,q.y));
     float fan=1.-smoothstep(.24,1.,length(vec2(q.x/width,q.y/88.)));
     vec2 berries=(q+vec2(0.,18.))/16.;
     float shade=min(.84,.57*fan+.22*exp(-dot(berries,berries))+.28*exp(-.013*q.y*q.y));
     base*=1.-shade*smoothstep(.0,.85,on.y);
   }
   uv*=m==12.?1.29:2.05;
   dat=m==12.?texture(checks,uv).rgb:texture(twill,uv).rgb;
   base*=max(.135,1.+(m==12.?3.08:1.33)*(dat.b-.5));
   fuzz=.37;rough=.894;strength=1.58;
   if(m==16. && p.z< -10.2){
    vec2 q=p.xz-vec2(-1.32,-12.96);
    float edge=min(1.82-abs(q.x),1.98-abs(q.y));
    vec2 wave=abs(fract(q*vec2(2.5,1.66))-.5);
    float stripe=abs(wave.x+wave.y-.5);
    base*=1.-.29*smoothstep(.08,.01,stripe);
    if(edge<.17)base*=mix(vec3(.31,.246,.17),vec3(.86),smoothstep(.1,.27,abs(fract(edge*18.)-.5)));
   }else if(m==16.){
    vec2 d=p.xz-vec2(.38,-3.69);
    vec2 k=abs(fract(d*vec2(2.345,2.395))-.5);
    float f=abs(k.x+k.y-.5);
    float edge=min(2.46-abs(d.x),1.861-abs(d.y));
    float seam=abs(fract(edge*14.)-.5);
    base*=1.-.322*(1.-smoothstep(.026,.063,f))-.34*(1.-smoothstep(.024,.046,abs(f-.133)));
    if(edge<.227)base*=mix(vec3(.284,.2,.133),vec3(.965,.877,.729),smoothstep(.09,.23,seam));
   }
 }else if(m==21.){
   vec2 k=uv*vec2(4.,4.);
   dat=texture(twill,k).rgb;
   float edge=min(uv.y,.618-uv.y);
   float stitch=abs(fract(uv.x*24.)-.5);
   float border=smoothstep(.007,.002,abs(edge-.046))+smoothstep(.015,.01,abs(edge-.088));
   float line=abs(fract(uv.y*11.+.17*stitch)-.5);
   base*=.79+.37*dat.b-.106*(1.-smoothstep(.0,.11,line));
   base=mix(base,vec3(.634,.429,.277),border*.77);
   fuzz=.39;rough=.91;strength=2.34;
 }else if(m==11.){
   uv*=2.14;dat=texture(hide,uv).rgb;
   base*=.991+1.17*(dat.b-.5);rough=.453;strength=1.54;shine=.081;
 }else if(m==5.){
   dat=texture(powder,uv*.58).rgb;
   base*=.936+.18*(dat.b-.5);strength=.47;rough=.723;
 }else if(m==13.||m==14.||m==15.){
   vec3 ink=texture(printing,uv*vec2(1.,2048./2944.)).rgb;
   if(m==13.)base=mix(base,vec3(.86,.602,.265),ink.r);
   else base*=ink*ink;
   rough=.634;
 }else if(m==17. && a.w>17.25){
   // Neutral vitreous china. Keep stone pigment and relief off the glaze.
   base=vec3(.844,.859,.872);
   strength=0.;
 }else if(m==17.){
   bool berry=a.w>17.06;
   rough=berry?.215:.28;shine=berry?.124:.056;
   dat=texture(schist,uv*(berry?.34:4.)).rgb;
   base*=.943+.492*(dat.b-.5);strength=.077;
 }else if(m==18.){
   if(p.x< -4.7){
    // Continuous grain across the cut pieces of the worktop.
    uv=vec2(p.x,p.z+p.y)*.79;
    vec3 grainFine=texture(schist,uv*5.7).rgb;
    dat=texture(schist,uv).rgb;
    float vein=1.-smoothstep(.002,.019,abs(dat.b+.13*grainFine.b-.51));
    base*=max(.35,1.+1.03*(dat.b-.5)+1.14*(grainFine.b-.5)-.18*vein);
    dat.rg=mix(dat.rg,grainFine.rg,.52);
    strength=.44;rough=.31+.18*grainFine.b;shine=.133;
   }else{
   rough=.37;shine=.072;dat=texture(schist,uv*.507).rgb;
   base*=.95+.683*(dat.b-.5);strength=.23;
   }
 }else if(m==19.){
   float lit=p.z>1.?fire1:fire2;
   return vec3(1.,.132,.016)*lit*pow(texture(schist,uv*2.4).b,3.)*5.9+base*.13;
 }
 #endif
 if(m!=3.&&m!=13.&&m!=14.&&m!=15.)n=relief(n,w,uv,strength*(dat.rg-.5));
 rough=clamp(rough+.243*(.5-dat.b),.21,.935);
 vec3 nl=room(n),vl=room(v),refl=reflect(-vl,nl);
 float fr=pow(1.-sat(dot(n,v)),4.);
 float indoor=smoothstep(.16,-.245,p.z)*smoothstep(5.1,4.82,p.x)*smoothstep(-9.33,-8.99,p.x)*smoothstep(-10.23,-9.91,p.z)*smoothstep(6.87,6.42,p.y+.49*abs(p.x));
 if(p.x< -4.91)indoor*=smoothstep(3.56,3.13,p.y)*smoothstep(-.78,-1.178,p.z);
 float suite=smoothstep(-10.,-10.24,p.z)*smoothstep(-16.62,-16.31,p.z)*smoothstep(-3.31,-3.1,p.x)*smoothstep(5.1,4.8,p.x)*smoothstep(3.14,2.75,p.y);
 bool bath=innerLeaf||reveal||(p.x>4.93&&p.x<9.19&&p.z< -10.34&&p.z>= -15.041&&p.y<2.704);
 if(bath){
   if(m==57.){
     // The original vertex bake included a solid lid. Evaluate the open
     // fixture from the ceiling grid, with local occlusion at real joints.
     vec2 d=p.xz-vec2(6.34,-10.835);
     float radius=length(d/vec2(.124,.17));
     float cavity=(1.-smoothstep(.93,1.11,radius))*(1.-smoothstep(.24,.426,p.y));
     float seatGap=1.-smoothstep(.001,.014,abs(p.y-.402));
     float lidGap=1.-smoothstep(.001,.009,abs(p.y-.728));
     float pedestal=smoothstep(.001,.085,p.y);
     float back=1.-smoothstep(.0,.09,abs(p.z+10.39));
     ao=(.56+.44*pedestal)*(1.-.38*cavity)*(1.-.22*back);
     ao*=1.-.29*seatGap-.21*lidGap;
     float ceiling=.5+.5*nl.y;
     float bounce=.5+.5*dot(nl,normalize(vec3(.48,.56,-.71)));
     bake=vec3((.045+.103*ceiling*ceiling+.046*bounce)*ao,0.,1.);
     base=vec3(.85,.87,.89);
     rough=.177+.024*texture(schist,(p.xy+p.z)*6.).b;
     shine=.049;
   }else if(m==17. && a.w>17.25){
     float micro=texture(schist,(p.xy+p.z*vec2(.74,.42))*8.).b;
     rough=.165+.021*micro;
     shine=.046;
     // Soften vertex-baked mottling, preserving shadows beneath the rim.
     float fill=.064+.089*max(nl.y,0.)+.023*max(-nl.x,0.);
     bake.r=mix(bake.r,fill*ao,.34);
   }else if(m==17.){
     float glaze=texture(schist,(p.xy+p.z*vec2(.74,.42))*7.).b;
     rough=.211+.091*(glaze-.5);
     shine=.062;
     base*=.986+.072*(glaze-.5);
   }else if(m==3.||m==58.){
     float brush=texture(joinery,vec2(p.x+p.z,p.y)*vec2(1.8,42.)).b;
     rough=.264+.17*(brush-.5);
     shine=.39+.11*brush;
   }else if(m==4.){
     float pile=texture(twill,grain*5.6).b;
     base*=.81+.36*pile;
     fuzz=.54;
   }
 }
 indoor=bath?1.:max(indoor,suite);
 // Replace the former shelving shadow on the exposed loft panelling.
 if(m==1. && p.z< -9.947 && p.z> -9.964 && p.y>3.21 && p.x> -1.29 && p.x<1.78 && nl.z>.95){
    float fade=smoothstep(5.72,5.28,p.y)*smoothstep(1.78,1.49,p.x);
    bake.r=mix(bake.r,.063+.049*roomLights.x,fade);
    ao=mix(ao,.84-.48*exp(-max(0.,p.y-3.83)*6.)*smoothstep(.89,.55,p.x),fade);
 }
 // Scale the normal offset to the actual comparison footprint.
 bool loftFloor=(m==1.||m==4.) && p.y>3.125 && p.y<3.161 && on.y>.99 && p.z< -7.3;
 float bias=0.;
 if(loftFloor){
   float lip=.011+.021*(1.-smoothstep(3.13,3.149,p.y));
   bias=lip;
 }
 float ndl=sat(dot(n,solar)+.022);
 float occ=0.;
 if(ndl>0. && !bath && (dusk<.36 || dusk>=.56))
   occ=surfaceShadow(w+on*bias,on)*(.156+.844*sunlit(w));
 // Only the metal uprights interrupt the direct beam through the slider.
 if(occ>0. && p.z>.071 && p.y<2.82){
   vec3 ray=room(solar);
   float t=(p.z-.071)/max(.001,-ray.z);
   vec2 hit=p.xy+ray.xy*t;
   float dist=max(abs(abs(hit.x-doorPose.x)-.795)-.018,abs(hit.y-1.43)-1.3375);
   float pen=.006+.006*t;
   occ*=1.-.88*(1.-smoothstep(-pen,pen,dist))*min(1.,.026/pen);
 }
 float windowLight=exp(min(0.,p.z)*.235)+.81*smoothstep(-4.5,-9.12,p.x);
 // Diffuse room bounce crosses the open stair bay. Preserve the loft
 // and suite fill above and behind the downstairs partitions.
 float loft=smoothstep(2.96,3.32,p.y)*(1.-smoothstep(-6.8,-6.,p.z));
 float roomBounce=mix(roomLights.y,roomLights.x,smoothstep(-6.1,-3.1,p.x));
 roomBounce=mix(roomBounce,1.,max(loft,1.-smoothstep(-10.4,-9.85,p.z)));
 vec3 inside=mix(vec3(.026,.033,.049),vec3(.107,.081,.071),roomBounce)+skyRatio*vec3(.174,.224,.347)*windowLight*(.55+.405*nl.z+.184*nl.y);
 inside=mix(inside,vec3(.061,.046,.041)+skyRatio*vec3(.21,.255,.4)*exp(-.34*abs(p.z+16.5))*(.62-.38*nl.z+.19*nl.y),suite);
 if(bath){
   inside=vec3(.214,.19,.179);
   if(innerLeaf||reveal){
     float border=min(.47-abs(p.x-8.45),min(p.y,2.215-p.y));
     ao*=.59+.41*smoothstep(-.018,.108,border);
     inside*=.75+.25*sat(nl.z);
   }
   // Intersect the moving edge AND the fixed jamb. The overlapping
   // seals consume the first 10 cm of travel before daylight enters.
   float left=max(7.98,9.0175-spaDoor);
   float openWidth=max(0.,8.92-left);
   if(openWidth>0. && !leafPanel && p.z> -15.26){
     float reach=max(0.,p.z+15.22);
     float aperture=smoothstep(0.,.94,openWidth);
     float apron=1.-smoothstep(openWidth*.38,openWidth*.55+.24+.42*reach,abs(p.x-(left+8.92)*.5));
     inside+=cold*aperture*apron*exp(-.89*reach)*(.68+.32*nl.y);
     vec3 ray=room(solar);
     if(ray.z<-.002 && ndl>0.){
       vec3 slope=ray/(-ray.z);
       vec2 hit=p.xy+slope.xy*(p.z+15.313);
       vec2 jamb=p.xy+slope.xy*(p.z+15.04);
       float edge=max(abs(hit.y-1.111)-1.087,max(left-hit.x,hit.x-8.92));
       if(p.z> -15.04)edge=max(edge,max(abs(jamb.x-8.45)-.47,abs(jamb.y-1.11)-1.09));
       float pen=.006+.018*reach;
       occ=smoothstep(0.,.048,openWidth)*(1.-smoothstep(-pen,pen,edge))*sunlit(w)*surfaceShadow(w,on);
     }
   }
 }
 vec3 ambient=mix(mix(skyRatio*vec3(.085,.098,.175),cold,.52+.47*n.y),inside,indoor);
 float flick=1.+.084*sin(tm*11.)+.049*sin(tm*23.4);
 float terrace=smoothstep(.12,1.8,p.z);
 // At low room light, resolve softer variations of the individual logs.
 // Keep the original mean heat, daylight and exposure.
 if(terrace<1.)flick+=(1.-terrace)*(1.-roomLights.x)*(.041*sin(6.2*tm+.38*p.x)+.026*sin(15.7*tm+.53*p.z));
 float burn=flick*mix(fire2,fire1,terrace);
 vec3 toFire=mix(vec3(.05,1.048,-5.467),vec3(-5.,.93,2.68),terrace)-p;
 vec3 toKey=(p.x< -4.88?vec3(-6.93,2.08,clamp(p.z,-6.18,-4.19)):p.y>3.2&&p.z< -6.3?vec3(2.97,4.29,-8.52):vec3(0.,3.49,-2.18))-p;
 if(suite>.5){
   // Match the specular source to the closest ceiling row or reading spot.
   float x=p.x< -1.94?-2.66:p.x<0.?-1.22:p.x<2.555?1.2:3.91;
   float z=x< -2.?(p.z< -12.96?-14.39:-11.53):(p.z< -12.91?-14.8:-11.02);
   toKey=vec3(x,2.775,z)-p;
   if(p.x>3.25 && p.z< -14.1 && p.y<1.9)toKey=vec3(3.91,1.56,-14.57)-p;
 }
 if(suite>.5 && p.z < -15.2 && p.x < -.35)toKey=vec3(-2.337,1.001,-15.818)-p;
 if(bath){
   vec2 k=clamp(round((p.xz-vec2(7.26,-12.68))/vec2(1.32,1.53)),-1.,1.);
   toKey=vec3(7.26+k.x*1.32,2.59,-12.68+k.y*1.53)-p;
 }
 vec3 warm=vec3(1.,.548,.24),orange=vec3(1.,.399,.099);
 if(bath)warm=vec3(.86,.603,.405);
 float sculpt=dot(nl-room(on),normalize(toKey));
 vec3 lampLight=warm*bake.r*6.*max(.53,1.+sculpt)+orange*bake.g*mix(11.3,10.6,terrace)*burn*max(.5,1.+dot(nl-room(on),normalize(toFire)));
 // Preserve soft reflected light just beyond the direct lamp footprint.
 ambient+=warm*(.036*indoor*roomBounce*min(.5,bake.r));
 vec3 light=ambient*ao+lampLight*mix(.61,1.,ao)+sunTint*3.36*ndl*occ;
 if(p.y<.64 && p.z< -6.5)light*=fixtureVisibility(p);
 // Only evaluate the closest table wick within its short throw.
 if(p.y<1.35 && p.y>.36 && (abs(p.x+6.938)<.36 || abs(p.x-.723)<.36)){
   vec3 wick=p.x<0.?vec3(-6.938,.993,p.z< -5.07?-5.501:-4.639):vec3(.723,.599,-3.258);
   vec3 ray=wick-p;
   float d2=dot(ray,ray);
   if(d2<.1296){
     float fall=1.-d2/.1296;
     float wrap=.19+.81*sat(dot(nl,ray*inversesqrt(.0001+d2)));
     light+=vec3(1.,.425,.11)*(.023*fall*fall*wrap/(.006+d2))*(1.+.06*sin(tm*11.+wick.z*17.));
   }
 }
 if((m>=22.&&m<28.)||m==37.)light=mix(light,vec3(dot(light,vec3(.4,.4,.2))),.62)+vec3(.14,.15,.18);
 if(m>=43. && m<=46.){
   // Soft skylight scattered through the raised fibres at grazing angles.
   light+=skyRatio*vec3(.074,.135,.168)*ao*(.48+.52*nl.y);
   light=mix(light,vec3(dot(light,vec3(.35,.52,.13))),.31);
 }
 if(m>=47. && m<=50.){
   light=mix(light,vec3(dot(light,vec3(.36,.52,.12))),.45);
   toKey=vec3(-5.02,1.67,-9.511)-p;
 }
 #ifdef DINNER
   toKey=(mealState>1.5?vec3(-6.948,2.09,-5.128):vec3(-6.331,1.67,-9.511))-p;
   light=mix(light,vec3(dot(light,vec3(.35,.52,.13))),.68)*(.57+.43*ao);
   if(m==55.){
     // Diffuse transmission in folded cabbage and berry skins.
     light+=vec3(.38,.29,.19)*(.1+.9*roomLights.y)*(.38+.62*ao);
   }
 #else
 if(m>=51. && m<=56.){
   light=mix(light,vec3(dot(light,vec3(.36,.52,.12))),.47);
   if(p.z< -8.86 && p.z> -10. && p.x< -4.6)toKey=vec3(0.,1.67-p.y,-9.511-p.z);
   if(m==52.||m==55.||m==56.){
     // Warm diffuse wrap through the almond paste near grazing angles.
     light+=vec3(.17,.093,.048)*ao*(.35+fr)*(.68*roomBounce+.32*skyRatio);
   }
 }
 #endif
 if(m==61. || m==62.){
   // Diffuse transmission through the blade under the warm dining pendants.
   toKey=vec3(-6.928,2.089,-6.083)-p;
   float through=max(0.,-dot(normalize(toKey),nl));
   light=mix(light,vec3(dot(light,vec3(.34,.53,.13))),.52);
   light+=vec3(.26,.33,.145)*(.39+.61*ao)*(.32+roomLights.y*(.4+through));
   light+=vec3(.25,.23,.16)*roomLights.y*ao*max(0.,dot(nl,normalize(toKey)));
 }
 if(m==63.){
   light=mix(light,vec3(dot(light,vec3(.36,.52,.12))),.51);
   light+=vec3(.25,.25,.266)*ao*(.62+.36*nl.z-.27*nl.x);
 }
 if(m==1. && abs(p.y+.0015)<.0015 && p.z< -9.){
   float gap=max(0.,length(p.xz+vec2(3.065,9.35))-.15);
   light*=1.-.75*exp(-gap*31.);
 }
 if(m==1. && abs(p.y+.0015)<.0015 && abs(p.z+6.775)<.39){
   vec2 q=abs(p.xz+vec2(4.01,6.775))-vec2(.14,.114);
   float gap=max(0.,length(max(q,0.))-.056);
   light*=1.-.72*exp(-gap*48.);
 }
 // Limit the flush button contact shadow to its actual footprint.
 if(m==57. && p.y>.756){
   float rim=smoothstep(.028,.042,length(p.xz-vec2(6.34,-10.473)));
   light*=1.-.27*(1.-rim)*max(0.,nl.y);
 }
 if(p.z>1. && p.y<.018)light*=1.-.81*exp(-max(0.,length(p.xz-vec2(-5.,2.68))-.31)*12.);
 // Thin tissue transmits diffuse light through the free end of the roll.
 if(m==59. && p.z< -10.972 && p.y<.584)light+=vec3(.61,.49,.38);
 if(m==18. && abs(p.y-.9655)<.001 && abs(p.x+5.071)<.11 && abs(p.z+9.249)<.16){
   vec2 q=mat2(.971338,.237703,-.237703,.971338)*(p.xz+vec2(5.071,9.249));
   float grip=length(vec2(q.x,q.y-clamp(q.y,.0,.095)));
   float blade=length(vec2(q.x,q.y-clamp(q.y,-.101,-.054)));
   float width=.041-.40*max(0.,-.054-q.y);
   float edge=max(0.,blade-width);
   float shadow=max(.79*exp(-220.*edge),.66*exp(-115.*max(0.,grip-.006)));
   light*=1.-shadow;
 }
 // Resolve the small contact patch below the lightmap texel scale.
 if(m==18. && abs(p.y-.9655)<.001 && abs(p.x+4.951)<.15){
   vec2 q=mat2(.9759,-.21823,.21823,.9759)*(p.xz+vec2(4.951,9.263));
   float gap=length(max(abs(q)-1.1*vec2(.041,.031),0.));
   light*=1.-.76*exp(-gap*126.);
 }
 // Firebrick bounce inside the opening, independent of the room light bake.
 if(abs(p.x-.05)<1.42 && p.z> -6.62 && p.z< -5.19 && p.y<3.){
   if(p.y<1.74){
     vec3 ray=vec3(.05+.12*sin(5.2*tm),.788,-6.04)-p;
     ray.x*=.63;
     float response=.19+.81*sat(dot(nl,normalize(ray)));
     float cover=m==67.?.84:.13;
     light+=vec3(1.,.245,.048)*burn*response*cover*1.95/(.123+dot(ray,ray));
   }
   if(p.y>1.78){
     const vec3 candles[5]=vec3[5](vec3(-.966,2.06,-6.018),vec3(-.839,2.196,-6.078),
        vec3(-.685,2.119,-6.01),vec3(.802,2.156,-6.076),vec3(.994,2.041,-5.989));
     for(int i=0;i<5;i++){
       vec3 ray=candles[i]-p;
       float r2=dot(ray,ray);
       float pulse=1.+.084*sin(tm*9.+float(i)*4.)+.045*sin(tm*21.+p.x);
       float wrap=m==71.?.45:.095;
       float diffuse=wrap+.82*sat(dot(nl,normalize(ray)));
       float gleam=pow(sat(dot(refl,normalize(ray))),24.)*shine;
       light+=vec3(1.,.445,.115)*(.074*pulse/(.009+r2))*(diffuse+gleam*6.);
     }
   }
 }
 // The always-on string shares one falloff for diffuse spill and reflections.
 vec3 treeReflection=vec3(0.);
 if(abs(p.x+2.13)<1.83 && abs(p.z+5.11)<1.83 && p.y<2.96){
   vec3 offset=vec3(-2.13,clamp(p.y,.55,1.61),-5.11)-p;
   float rad=length(offset.xz);
   float fall=1.-smoothstep(.34,1.82,length(offset));
   vec3 toTree=offset*inversesqrt(max(.0001,dot(offset,offset)));
   vec3 spill=vec3(1.,.414,.084)*(.29*fall*fall);
   light+=spill*(.25+.75*sat(dot(nl,toTree)));
   float glint=sq(sq(sat(dot(refl,toTree))));
   treeReflection=spill*glint*glint*(1.-rough);
   if(p.y<.04)light*=smoothstep(.185,.279,rad)*(.51+.49*smoothstep(.24,.83,rad));
 }
 // Shared bounce for foreground props. Preserve daylight and baked lamp shadows.
 float propPower=.8*roomBounce+.12*roomLights.y+.08*roomLights.x;
 if(m>=80. && suite<.1 && loft<.1 && p.z<0.){
   float spill=burn*ao/(1.+dot(toFire,toFire));
   light+=orange*spill*(.28+.96*sat(dot(nl,normalize(toFire))));
 }
 if(m>=120.){
   light+=skyRatio*vec3(.38,.44,.43)*(.5+.5*ao)*(.58+.42*sat(-nl.z));
 }else if(m>=107.){
   // Cool light from the panoramic windows balances the warm loft lamp.
   light+=skyRatio*vec3(.16,.174,.214)*(m>=112.?.27+.73*propPower:1.)*ao*(.47+.53*max(0.,nl.y));
   if(m==110.)light+=vec3(.116,.058,.023)*ao;
 }else if(m>=100.){
   light=mix(light,vec3(dot(light,vec3(.36,.49,.15))),.37)+vec3(.135,.152,.18)*(.3+.7*propPower)*ao;
   if(m==106.)light=mix(light,vec3(.74,.68,.61)*(.23+.77*propPower)*(.89+.22*nl.y-.14*nl.x),.72);
   if(m==100.)light=mix(light,vec3(dot(light,vec3(.36,.49,.15))),.53);
   if(m==102.||m==103.)light=mix(light,vec3(.38,.39,.414)*(.92+.28*nl.y),.56);
   if(m==101.)light*=.39;
 }else if(m>=91.)light+=mix(vec3(.116,.13,.16),vec3(.39,.35,.32),roomLights.y)*ao;
 else if(m>=80.){
   // Window and ceiling bounce on the paper and nap, attenuated in folds.
   vec3 window=normalize(vec3(-.58,.52,.74));
   light+=mix(skyRatio,vec3(1.),.56)*vec3(.254,.218,.194)*(.28+.72*propPower)*ao*(.23+.77*sat(dot(nl,window)));
   light*=1.+.16*ao;
 }
 if(m==1.&&abs(p.y-.786)<.001){
   float edge=length((p.xz+vec2(6.948,5.078))/vec2(.086,.158));
   light*=1.-.8*exp(-max(0.,edge-1.)*4.);
 }
 if(m==1.&&abs(p.y+.0015)<.0015&&abs(p.z+10.40)<.54){

   float dock=length(max(abs(p.xz-vec2(.59,-10.38))-vec2(.136,.098),0.))-.032;
   light*=1.-.83*exp(-max(0.,dock)*41.);
 }
 #ifdef DINING
 // Soft bounce from the oak apron and the broad kitchen windows.
 float seat=m==11.?1.:.4;
 light+=seat*(.5+.5*ao)*(.44+.56*max(n.y,0.))*
        (vec3(.114,.136,.172)+vec3(.17,.11,.067)*roomLights.y);
 #endif
 vec3 color=base*light*(1.+fr*fuzz);
 float gloss=highlight(vl,nl,toKey,rough);
 float glow=highlight(vl,nl,toFire,rough);
 vec3 specular=treeReflection+warm*gloss*min(1.,bake.r*17.)+orange*glow*burn*min(1.,bake.g*22.)+sunTint*highlight(v,n,solar,rough)*occ*2.;
 vec3 sky=skyRatio*textureLod(envMapLocal,reflect(-v,n),rough*6.).rgb;
 vec3 hit=p+refl*(.02-p.z)/max(.001,refl.z);
 float pane=smoothstep(5.33,4.34,abs(hit.x))*smoothstep(-.52,.32,hit.y)*smoothstep(7.,6.1,hit.y+.49*abs(hit.x))*step(.0,refl.z);
 if(bath)pane=0.;
 else if(suite>.5)pane=smoothstep(.0,.46,-refl.z);
 vec3 environment=mix(sky*.67,vec3(.048,.038,.032)+sky*pane*.944+lampLight*.188,indoor);
 if(m>=120.){
   environment=environment*.16+vec3(.23,.27,.31)*smoothstep(.78,.99,-refl.z)*smoothstep(.06,.41,abs(refl.x))+vec3(.45,.34,.22)*pow(sat(refl.y),8.);
   if(m==123.)environment+=vec3(.4,.46,.55)*smoothstep(.65,.71,abs(refl.x))*(1.-smoothstep(.82,.92,abs(refl.x)));
 }else if(m>=112.){
   vec3 key=normalize(vec3(-6.928,2.09,-5.087)-p);
   float glint=pow(sat(dot(refl,key)),42.);
   environment+=vec3(.94,.74,.47)*roomLights.y*(3.6*glint+.15)+skyRatio*vec3(.42,.5,.63)*smoothstep(.5,.87,-refl.x);
 }
 if(m>=96.&&m<=98.){
   float strip=smoothstep(.34,.82,-refl.x)*(1.-smoothstep(.32,.65,abs(refl.y)));
   environment+=skyRatio*vec3(.92,1.,1.14)*strip+vec3(2.,1.5,.9)*roomLights.y*pow(sat(dot(refl,normalize(toKey))),36.);
 }
 #ifdef VINYL
   // Broad reflection of the living room windows and nearby warm lamps.
   environment+=skyRatio*vec3(.38,.42,.51)*smoothstep(.43,.96,refl.z)*(1.-smoothstep(.42,.85,abs(refl.y)));
   for(int j=0;j<15;j++){
     vec3 delta=lamps[j].xyz-p;
     float glint=pow(sat(dot(refl,normalize(delta))),10./rough);
     specular+=warm*glint*lamps[j].w*(j<9?1.:j<12?roomLights.y:roomLights.x)/(1.+dot(delta,delta));
   }
 #endif
 if(m==61.){
   float windowPane=smoothstep(.45,.87,refl.z)*(1.-smoothstep(.22,.62,abs(refl.y)));
   // The broad window is broken up by vertical mullions.
   float frame=smoothstep(.06,.16,abs(fract(refl.x*3.1)-.5));
   environment+=skyRatio*vec3(1.3,1.46,1.64)*windowPane*mix(.31,1.,frame);
   environment+=vec3(1.8,1.35,.81)*roomLights.y*pow(max(0.,dot(refl,normalize(toKey))),13.);
 }
 if(m==35.){
   // Soft grazing reflection of the bedroom glazing and ceiling lights.
   float glass=smoothstep(.1,.83,-refl.z)*(1.-smoothstep(.48,.97,abs(refl.y)));
   environment+=skyRatio*vec3(.39,.42,.47)*glass;
   vec3 spot=normalize(vec3(1.2,2.775,-14.8)-p);
   specular+=warm*.34*pow(max(0.,dot(refl,spot)),15.);
 }else if(m==34.){
   // Broad, soft reflection of the glazing across the polished curves.
   float window=smoothstep(.12,.95,refl.z)*(1.-smoothstep(.52,.98,abs(refl.y)));
   environment+=skyRatio*vec3(.28,.32,.365)*window+vec3(.095,.088,.078)*max(0.,refl.y);
   specular*=.53;
 }
 // The thin faces of the timber fins use vertex lighting. Filter the
 // grazing highlights across their width to avoid bright broken lines.
 if(bath && !leafPanel && !trimPanel && m==1. && p.z< -14.925 && p.x>6.78){
   float wash=.36+1.64*exp(-1.94*abs(2.47-p.y));
   vec3 oak=base*vec3(1.,.75,.46)*wash*(.41+.76*abs(nl.z));
   color=mix(oak,min(color,oak*1.95),.29);
 }
 if(bath && p.x>9.18){
   vec2 e=abs(p.zy-vec2(-11.96,1.696))-vec2(1.24,.59);
   color+=vec3(1.,.62,.32)*1.45*exp(-14.*length(max(e,0.)));
 }
 if(bath && (m==17. || m==57. || m==58.)){
   vec3 ray=normalize(toKey);
   float spot=pow(sat(dot(refl,ray)),130.);
   if(m==57. || (m==17. && a.w>17.25)){
     // Blend the two rows of downlights across curved surfaces.
     vec3 ceilingHit=p+refl*((2.657-p.y)/max(.001,refl.y));
     vec2 delta=ceilingHit.xz-vec2(7.26,-12.68);
     delta-=clamp(round(delta/vec2(1.32,1.53)),-1.,1.)*vec2(1.32,1.53);
     spot=exp(-dot(delta,delta)*22.)*smoothstep(.05,.28,refl.y);
   }
   float band=pow(max(0.,1.-abs(refl.x-.8)),16.);
   environment=vec3(.12,.11,.1)+lampLight*.1+vec3(1.,.82,.62)*(spot*3.+band*.55+.3*max(0.,refl.y));
   // Project the illuminated vanity onto the glossy surfaces.
   vec3 mirrorHit=p+refl*(9.087-p.x)/max(.001,refl.x);
   vec2 edge=abs(mirrorHit.yz-vec2(1.696,-11.96))-vec2(.574,1.227);
   float halo=exp(-abs(max(edge.x,edge.y))*12.);
   environment+=vec3(1.,.84,.69)*(halo*3.+.74*(1.-smoothstep(-.06,.09,max(edge.x,edge.y))));
   if(m==58.){
     color*=.12;
     environment+=vec3(.89,.86,.81)*(.65*pow(abs(refl.x),12.)+.54*pow(abs(refl.z),17.)+.17);
   }
 }
 if(bath && m==3.){
   vec3 halfRay=normalize(toKey);
   float strip=pow(max(0.,dot(refl,halfRay)),48.);
   float glint=pow(max(0.,1.-abs(refl.y-.43)),14.);
   environment+=vec3(1.,.79,.51)*(strip*1.86+.66*glint);
   color*=.65;
   environment+=vec3(.23,.17,.12)*pow(abs(refl.x),5.)+vec3(.48,.36,.25)*pow(max(0.,refl.y),10.);
   environment*=.86+.31*texture(joinery,p.xy*vec2(2.,11.)+p.z).b;
 }
 if(m==76.){
   float sideLight=smoothstep(.12,.97,-refl.x);
   float softbox=exp(-sq((refl.x+.32)*3.8));
   vec3 satin=vec3(.18,.19,.215)+vec3(.28,.33,.42)*sideLight+vec3(.18,.18,.19)*softbox;
   return base*(satin*ao+.22*light+.12*environment+.23*specular);
 }
 if(m==75.){
   vec3 delta=vec3(-5.,.76,2.68)-p;
   float face=sat(dot(nl,normalize(delta)));
   color*=.29;specular*=.42;environment*=.42;
   color+=vec3(1.,.244,.052)*burn*(.009+.145*face)*(.55+dat.b);
   environment+=vec3(1.,.44,.14)*burn*pow(sat(dot(refl,normalize(delta))),6.)*3.;
 }
 if(m==73.){
   // Brushed steel with a broad cross-grain highlight and a reflected under-cabinet strip.
   vec2 q=mat2(.971338,.237703,-.237703,.971338)*(p.xz+vec2(5.071,9.249));
   float scratch=texture(joinery,q*vec2(6.,.31)).b-.5;
   float grainLine=texture(joinery,q*vec2(16.,.92)).b-.5;
   float strip=dot(normalize(refl.yz),normalize(vec2(1.665-p.y,-9.53-p.z)));
   float window=smoothstep(.24,.96,-refl.x);
   float band=exp(-sq(3.6*(refl.x+.19+q.x*5.)));
   vec3 steel=vec3(.095,.1,.114)+vec3(.32,.328,.34)*band+vec3(.49,.56,.69)*window;
   steel+=vec3(.91,.68,.43)*roomLights.y*pow(max(0.,strip),37.);
   steel+=.14*light+.3*specular+.22*environment;
   return base*steel*(.59+.41*ao)*(1.+.29*scratch+.18*grainLine);
 }
 #ifdef DINNER
   // Narrow overhead strip and broad window reflection in the gravy and glaze.
   float band=dot(normalize(refl.yz),normalize(toKey.yz));
   environment+=roomLights.y*vec3(2.3,1.91,1.45)*smoothstep(1.-.35*rough*rough,1.,band)
               +skyRatio*vec3(.82,.94,1.14)*smoothstep(.78,.98,-refl.x);
   float broad=pow(sat(dot(refl,normalize(vec3(.18,.73,-.66)))),16.);
   float edgeGlint=pow(sat(dot(refl,normalize(vec3(-.34,.76,-.55)))),82.);
   environment+=vec3(2.8,2.45,2.2)*roomLights.y*edgeGlint;
   environment+=vec3(1.,.90,.82)*broad*roomLights.y*.52;
   float wetFlash=pow(sat(dot(refl,normalize(vec3(-.19,.75,-.65)))),122.);
   if(m==55.||m==53.||m==51.)environment+=vec3(1.7,1.56,1.41)*wetFlash*roomLights.y;
   specular*=ao;
 #endif
 // Local reflections of the strip light and the side window, in cabin space.
 if(p.x< -4.7 && p.z< -8.86 && (m==3.||m==18.)){
   float blur=m==3.?.038:.13;
   vec3 strip=vec3(0.,1.665-p.y,-9.53-p.z);
   float band=dot(normalize(refl.yz),normalize(strip.yz));
   float rim=smoothstep(.75,.995,-refl.x);
   float line=smoothstep(1.-blur,1.,band);
   if(m==3.) environment+=vec3(.83,.69,.56)*pow(abs(refl.x),16.);
   environment+=vec3(1.,.69,.41)*roomLights.y*line*line*2.35+skyRatio*vec3(.58,.72,.98)*rim;
   if(m==3.){
     float brush=texture(joinery,p.xy*vec2(1.,6.)+p.z).b;
     environment*=.83+.35*brush;
     color*=.53;
     shine=.69;
     if(p.y<.974 && abs(p.x+7.711)<.38 && abs(p.z+9.509)<.24){
       environment*=.48;
     }
   }
 }
 // Brushed brass reflects both windows and the mullion between them.
 if(m==3. && p.y>.79 && p.y<1.16 && distance(p.xz,vec2(-2.337,-15.818))<.196){
   float brushing=texture(joinery,vec2(p.y*18.,p.x+p.z)).b;
   float panes=smoothstep(.05,.65,-refl.z)+.73*smoothstep(.43,.92,-refl.x);
   float rim=pow(max(0.,dot(refl,normalize(vec3(-.67,.43,-.78)))),22.);
   environment=vec3(.085,.05,.026)+skyRatio*vec3(1.,.81,.61)*(.39*panes+2.6*rim)
               +vec3(1.,.49,.14)*.82*pow(1.-abs(refl.y),8.);
   environment*=.76+.44*brushing;
   color*=.42;
   shine=.76;
 }
 // Low-power white LED beneath the dispenser fascia.
 if(m==17. && abs(p.x+4.4995)<.125 && p.z< -9.07 && p.z> -9.224 && p.y>.94 && p.y<1.207){
   vec3 d=vec3(-4.4995,1.196,-9.114)-p;
   float pool=exp(-sq(d.x*11.)-sq(d.y*5.8));
   color+=vec3(.19,.206,.225)*roomLights.y*pool*(.31+.69*sat(dot(nl,normalize(d))))*ao;
 }
 if(m==66.){
   float folds=texture(schist,uv).b;
   environment+=vec3(.49,.44,.4)*smoothstep(.01,.8,refl.y)*folds;
   color*=smoothstep(.0,.64,p.y);
 }
 if(m==65.){
   // Brush across the shell and lid. Soft bands reflect the worktop and oak stair.
   float grainY=mix(p.y,p.z,smoothstep(.6,.98,abs(nl.y)));
   float scratch=texture(joinery,vec2(grainY*6.,(p.x+p.z)*.19)).b-.5;
   float stripe=refl.x+2.1*(p.x+4.01);
   float warmBand=exp(-sq((stripe+.62)*3.4));
   float coolBand=exp(-sq((stripe-.39)*4.3));
   float floorBounce=smoothstep(.08,.95,-refl.y);
   vec3 stainless=vec3(.105,.108,.121)+vec3(.54,.44,.33)*roomLights.y*warmBand+vec3(.58,.61,.65)*coolBand;
   stainless+=vec3(.37,.24,.13)*floorBounce+vec3(.14,.141,.151)*abs(refl.x);
   stainless+=vec3(.78,.55,.36)*roomLights.y*pow(max(0.,dot(refl,normalize(vec3(-5.5,1.68,-9.47)-p))),16.);
   stainless*=mix(skyRatio,vec3(1.),.79*roomLights.y);
   return base*(stainless*(.33+.67*ao)+.105*light+.33*specular)*(1.+.34*scratch)*catContact(w,on.y);
 }
 if(m==38.||m==39.){
   // Anisotropic satin steel. Project the window and strip lights into
   // the reflected ray, retaining a sharper lobe on the handles.
   float pull=step(38.5,m);
   float across=p.x+p.z;
   float grit=texture(joinery,vec2(5.7*p.y,.16*across)).b-.5;
   float brush=texture(joinery,vec2(1.54*p.y,.074*across)).b-.5;
   float u=refl.x+.39*(p.x+4.245);
   float band=exp(-sq(u-.16)*mix(17.,38.,pull));
   float bounce=exp(-sq(u+.61)*11.);
   float rim=pow(abs(refl.x),6.);
   float top=pow(max(refl.y,0.),5.);
   vec3 studio=vec3(.049,.048,.047)+vec3(.48,.5,.53)*band+vec3(.21,.22,.24)*bounce+
     vec3(.23,.18,.135)*(rim+top)+vec3(.193,.145,.103)*roomLights.y*exp(-sq(u-.70)*16.);
   studio*=mix(skyRatio,vec3(1.),.53*roomLights.y);
   float strip=pow(max(0.,dot(refl,normalize(vec3(-5.01,1.68,-9.47)-p))),12.);
   studio+=vec3(.78,.44,.19)*roomLights.y*strip+sky*.019+lampLight*.062;
   // Soft reflected window divisions and warm pendant on the steel.
   vec3 windowHit=p+refl*((-1.-p.z)/max(.12,refl.z));
   float pane=smoothstep(-9.5,-8.6,windowHit.x)*(1.-smoothstep(-5.3,-4.4,windowHit.x));
   float mullion=exp(-sq((windowHit.x+7.72)*2.))+exp(-sq((windowHit.x+6.41)*2.));
   studio+=skyRatio*vec3(.14,.169,.2)*pane*(1.-.62*mullion)*smoothstep(.1,.6,refl.z);
   vec3 steel=base*(studio*(.36+.64*ao)+specular*.42+light*.084);
   // The raised pulls occlude the diffuse reflections on the door skin.
   vec2 q=p.xy-vec2(-4.245,0.);
   vec2 delta=abs(q)-vec2(.042,0.);
   float gap=length(vec2(abs(delta.x),max(0.,abs(q.y-1.374)-.486)));
   gap=min(gap,length(vec2(max(0.,abs(q.x)-.391),q.y-.673)));
   float shade=1.-.69*exp(-gap*36.)*step(.97,nl.z)*(1.-pull);
   if(pull>.5){
     float stripe=q.y>.85?abs(q.x)-.042:q.y-.673;
     steel+=mix(skyRatio,vec3(1.),.63*roomLights.y)*vec3(.42,.397,.36)*exp(-sq((stripe+.01)*185.));
   }
   return steel*shade*(1.+.13*brush+.21*grit)*(1.+.18*pull)*catContact(w,on.y);
 }
 // Static contacts are already in the corrected bathroom lightmap.
 // Only the sliding door changes position after the bake.
 if(bath && m==29. && p.y<.01 && p.z< -14.75){
   float lip=length(max(vec2(abs(p.x-8.45+spaDoor)-.562,p.z+15.04),0.));
   color*=1.-.32*exp(-lip*16.)*(1.-smoothstep(.16,.29,lip));
 }
 if(m==83.||m==85.||m==84.){
   float band=pow(sat(dot(refl,normalize(vec3(-.5,1.,.82)))),9.);
   float rim=pow(sat(dot(refl,normalize(vec3(.76,.42,.68)))),16.);
   float glint=(.96*band+.74*rim)*ao*(.23+.77*propPower);
   float line=exp(-sq((refl.x+.29)*6.))*sat(refl.z)*propPower;
   float shineFold=pow(1.-sat(dot(nl,vl)),3.);
   if(m==83.){
     environment+=vec3(1.,.77,.42)*(glint+.068+.91*line+.31*shineFold);
     color*=.88;
   }else{
     color+=sqrt(base)*vec3(1.,.72,.52)*(glint+.22*fr+line*.54)*(m==84.?.34:.74);
     if(m==84.)color+=vec3(.52,.036,.02)*shineFold*ao;
   }
 }
 if(m==106.)environment+=skyRatio*vec3(1.5,1.57,1.66)*smoothstep(.65,.91,max(-refl.x,refl.z))*(1.-smoothstep(.22,.51,abs(refl.y)));
 if(m==1.&&p.y<.001&&p.x< -8.)color*=1.-.76*exp(-max(0.,length(p.xz-vec2(-8.32,-1.76))-.106)*93.);
 if(m==101.){
   float strip=pow(sat(dot(refl,normalize(vec3(-.62,.39,.71)))),12.);
   environment+=vec3(.18,.19,.22)+vec3(1.,.87,.74)*strip+warm*roomBounce*.78*pow(sat(dot(refl,normalize(toKey))),21.);
 }
 if(m==1. && p.y<.001 && p.x>3.5 && p.z>-1.7 && p.z<-.5){
   vec2 q=mat2(-.572215,-.820104,.820104,-.572215)*(p.xz-vec2(4.06,-1.12))/${a9Scale};
   float d=min(length(vec2(abs(q.x)-.274,q.y+.066)),length(q+vec2(0.,.403)));
   color*=1.-.72*exp(-d*72.)-.16*exp(-d*19.);
 }
 // Sub-texel contact at the four 44 mm radius glides. The atlas
 // already contains the larger base, arm and area-light shadows.
 if(loftFloor && p.z< -8.8){
   vec2 foot=abs(p.xz-vec2(-.65,-9.375))-vec2(1.055,.379);
   float gap=max(0.,length(foot)-.043);
   color*=1.-.58*exp(-gap*68.);
 }
 float metal=m==101.?1.:m==83.?1.:m==58.?1.:step(abs(m-3.),.01);
 color+=mix(vec3(1.),sqrt(base)*1.87,metal)*(specular*shine*.625+environment*(shine+fr*.277)*ao*(1.-.83*rough));
 if(m==22.||m==23.)color+=sky*(.012+.096*fr);
 if(p.y>3.12 && p.z< -7.19 && dot(tvGlow,tvGlow)>0.){
   vec3 delta=p-vec3(.05,4.53,-7.55);
   delta.xy-=clamp(delta.xy,vec2(-.976,-.549),vec2(.976,.549));
   float facing=max(0.,dot(nl,-normalize(delta+vec3(0.,0.,.001))));
   float spill=(.41+.94*facing)/(1.+5.*dot(delta,delta));
   color+=base*tvGlow*spill*ao*smoothstep(0.,.12,p.y-3.12+.1);
 }
 if(p.y<.045 && nl.y>.5 && m<120.){
   vec2 gap=p.xz-robotPose.xy;
   if(dot(gap,gap)<.12)color*=1.-.86*exp(-max(0.,length(gap)-.163)*39.);
 }
 return color*catContact(w,on.y);
}
#endif
`
