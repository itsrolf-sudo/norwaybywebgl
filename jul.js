import * as T from 'three'
import {Batch,world,block} from './geo.js'
import {scene,near,U} from './main.js'
import {common} from './shaders.js'

const {sin,cos,PI}=Math, tau=2*PI
const V=(...p)=>new T.Vector3(...p)
const snow=0xf7faff,red=0xb41420,gold=0xe6aa55,wool=0x534b47
function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
// Four mipmapped cutouts share a small atlas. Draw the fibers once, never per frame.
function atlas(){
  const r=random(76),canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const c=canvas.getContext('2d')
  function stroke(x,y,X,Y,width,light,bend=0){
    c.strokeStyle='rgb('+light+','+light+','+light+')'
    c.lineWidth=width
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo((x+X)/2+bend,(y+Y)/2,X,Y);c.stroke()
  }
  c.lineCap='round'
  // Tapered sprays with a visible leader and individually curved needles.
  stroke(128,250,128,10,9,78)
  const needle=random(97)
  for(let i=0;i<116;i++){
    const y=18+needle()*228,side=i%2?1:-1
    const length=(48+needle()*67)*Math.min(1,y/82)
    const x=128+side*length,Y=Math.max(6,y-12-needle()*42)
    stroke(128,y,x,Y,3+needle()*2,91+needle()*118,side*10)
    stroke(128,y,x,Y,1.4,199+needle()*56,side*10)
  }
  // Preserve the other atlas tiles' seeded variation.
  for(let i=0;i<900;i++)r()
  stroke(384,247,384,14,8,71)
  for(let i=0;i<58;i++){
    const y=22+r()*205,x=384+(r()-.5)*(35+y*.55)
    stroke(384,y+18,x,y,6,110)
    stroke(x,y,x+3,y-8,24+r()*16,64+r()*95)
    stroke(x-2,y-4,x+1,y-9,15,183)
    stroke(x-3,y-6,x,y-11,9,234)
  }
  for(let i=0;i<260;i++){
    const x=r()*182-91
    stroke(128+x,264,128+x*(.12+r()*.47),495-r()*48-Math.abs(x)*.58,1+r()*3,82+r()*173,39*sin(i*.28))
    stroke(384+x,266,384+x*1.14,503-r()*29,1+r()*4,120+r()*135,4*sin(i))
  }
  const t=new T.CanvasTexture(canvas)
  t.anisotropy=4
  return t
}
const vertexShader=`
attribute vec4 surface;
varying vec4 a;
varying vec3 w,N,p;
varying vec2 st;
void main(){
 a=surface;st=uv;p=position;w=(modelMatrix*vec4(p,1.)).xyz;
 N=normalize(mat3(modelMatrix)*normal);
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const fragmentShader=common+`
uniform sampler2D fiber,twill;
varying vec4 a;
varying vec3 w,N,p;
varying vec2 st;
float star(vec2 q){
 vec2 d=abs(fract(q)-.5);
 vec2 u=vec2(d.x+d.y,abs(d.x-d.y))*.7071;
 float edge=min(abs(d.x-.247)*.62+d.y,abs(d.y-.247)*.62+d.x);
 edge=min(edge,min(abs(u.x-.247)*.62+u.y,abs(u.y-.247)*.62+u.x));
 return 1.-smoothstep(.104,.13,edge);
}
void main(){
 vec3 n=normalize(N),v=normalize(eye-w),base=a.rgb;
 if(dot(n,v)<0.)n=-n;
 float m=floor(a.w+.5);
 vec2 uv=(p.xy+p.z*vec2(.41,.62));
 vec3 grain=texture2D(detail,uv*.009).rgb;
 vec3 cloth=texture2D(twill,uv*.022).rgb;
 float rough=.84;
 if(m>=10.){
   vec4 f=texture2D(fiber,st);
   if(f.a<.46)discard;
   base*=f.r*1.38;
   if(m==10.)base*=1.24+.85*abs(st.x*4.-1.);
   if(m==11.)base*=.64+smoothstep(.45,.94,f.r);
   n=normalize(n+vec3(0.,.46,0.));
 }else if(m==1.){
   rough=.16+grain.g*.43;
   base*=.22+1.08*grain.r+.39*cloth.r;
   n=normalize(n+(grain-.5)*.34);
 }else if(m==2.||m==3.){
   float motif=star(st);
   base=mix(base,vec3(.91,.81,.66)*(.7+.3*base.r),motif*.96);
 }else if(m==4.){
   float strand=texture2D(detail,st*vec2(1.23,.024)).r;
   float thread=st.x*9.+.12*sin(st.y*6.);
   base*=(.27+1.46*strand)*(.94+.48*cos(6.283*thread)*(1.-smoothstep(.25,.8,fwidth(thread))));
   rough=.64;
 }else if(m==5.){
   float frost=.38*noise(p*.024)+.36*noise(p*.081)+.19*noise(p*.041)+.13*hash(floor(p.xy*1.3))+.39*n.y;
   frost+=.14*(1.-smoothstep(.0,.08,st.y));
   base=mix(base,vec3(.91,.94,.99),smoothstep(.69,.84,frost));
 }
 n=normalize(n+(cloth-.5)*.27+(grain-.5)*.16);
 base*=.63+.69*cloth.g;
 if(m<6.)base*=.85+.30*hash(floor(uv*1.9));
 float ao=.46+.54*smoothstep(0.,48.,p.y);
 if(m==6.&&p.y<30.){
   float footprint=min(length(p.xz/vec2(102.,96.)),min(length((p.xz-vec2(129.,68.))/vec2(75.,64.)),length((p.xz-vec2(-127.,111.))/vec2(66.,39.))));
   ao=.23+.77*smoothstep(.72,1.31,footprint);
 }
 vec3 lamp=normalize(vec3(.37,.89,-.31));
 vec3 spill=vec3(1.,.48,.19)*(.21*exterior+.18*roomLights.x)*(.76+.24*dot(n,lamp));
 vec3 sky=vec3(.32,.39,.59)*skyRatio*(.78+.22*n.y);
 float key=surfaceShadow(w+n*.006,n)*mix(1.,sunlit(w),sunPower);
 vec3 light=sky+spill+sunTint*key*max(0.,dot(n,solar));
 vec3 refl=reflect(-v,n);
 float fres=pow(1.-sat(dot(n,v)),4.);
 vec3 spec=textureLod(envMapLocal,refl,rough*5.).rgb*skyRatio+spill;
 vec3 color=base*light+spec*(m==1.?.37+fres*.39:.012+.055*fres);
 gl_FragColor=vec4(color*ao,1.);
}`
function build(fine){
  const solid=new Batch(),cards=new Batch(),r=random(187)
  solid.uvShift=cards.uvShift=0
  const ball=(x,y,z,w,h,d,c,m=0,tilt=0)=>solid.ball(x,y,z,w,h,d,c,m,[0,0,tilt],fine?16:8)
  function grid(b,n,h,c,m,sample){
    const start=b.p.length/3,color=new T.Color(c)
    for(let j=0;j<=h;j++)for(let i=0;i<=n;i++){
      const [pt,u,v,k=1]=sample(i/n,j/h)
      b.p.push(pt.x,pt.y,pt.z);b.u.push(u,v)
      b.a.push(color.r*k,color.g*k,color.b*k,m)
      if(i<n&&j<h){
        const a=start+j*(n+1)+i
        b.i.push(a,a+1,a+n+1,a+n+1,a+1,a+n+2)
      }
    }
  }
  function tuft(a,b,width,c,id,angle=0){
    const axis=b.clone().sub(a).normalize()
    const x=V().crossVectors(axis,V(0,0,1)).normalize().applyAxisAngle(axis,angle)
    const bend=id===2?9:0
    grid(cards,1,bend&&fine?4:1,c,10+id,(u,v)=>[a.clone().lerp(b,v)
      .addScaledVector(x,(u-.5)*width+bend*sin(v*tau)*sin(a.x*.24))
      .addScaledVector(V(0,0,1),bend*sin(PI*v)),
      (id%2+u)*.5,(id<2?.5:0)+(id<2?v:1-v)*.5,id===2?.36+.86*sin(v*2.4):.46+.78*v])
  }
  function bundle(a,b,R,end,c=gold,m=4){
    const axis=b.clone().sub(a).normalize(),side=V().crossVectors(axis,V(0,0,1)).normalize()
    grid(solid,fine?24:10,4,c,m,(u,v)=>{
      const dir=side.clone().applyAxisAngle(axis,tau*u)
      return [a.clone().lerp(b,v).addScaledVector(dir,(R+(end-R)*v)*(1+.033*sin(u*44))),u*(m===3?4:6),v,.92+.12*sin(u*69)]
    })
  }
  function drift(x,y,z,w,h,d){
    const start=solid.p.length
    solid.ball(x,y,z,w,h,d,snow,6,null,fine?10:7)
    for(let i=start;i<solid.p.length;i+=3){
      const a=solid.p[i],b=solid.p[i+2]
      solid.p[i+1]+=h*(.16*sin(a*.21+b*.11)+.11*cos(b*.28-a*.09))
    }
  }
  drift(0,0,16,242,12,128)
  for(let i=0;i<(fine?48:20);i++){
    const t=i*2.4
    drift(202*cos(t),0,22+100*sin(t),23+r()*46,5+14*r(),17+27*r())
  }
  // Raised galvanized seams and rolled lip.
  solid.cyl(0,97,0,86,181,0x777e83,1,null,116,fine?48:24)
  for(const y of [22,136,149,184]){
    const R=85+y*.166
    solid.put(new T.TorusGeometry(R,y===184?4:2,6,fine?48:24),0,y,0,1,1,1,0xbdbab2,1,[PI/2,0,0])
  }
  ball(0,188,0,113,16,111,0x212214)
  for(let i=0;i<29;i++)drift(115*cos(i),187,115*sin(i),13,2+r()*4,10)
  function sprig(a,b,w){
    tuft(a,b,w,0x294529,0)
    tuft(a,b,w,0x67813f,0,1.35)
  }
  for(let i=0;i<15;i++){
    const t=i*2.4,s=i/14,base=V(64*cos(t),180,-30+42*sin(t))
    const tip=V(185*cos(t)*s,388-137*s+r()*28,-52+69*sin(t))
    solid.rod(base,tip,3,0x56351d,0,1,4)
    const leader=tip.clone().sub(base)
    for(let k=0;k<3;k++){
      sprig(base.clone().addScaledVector(leader,k/3),base.clone().addScaledVector(leader,(k+1)/3),36-k*3)
    }
    for(let j=0;j<9;j+=fine?1:2){
      const a=base.clone().lerp(tip,.12+j*.086),q=j*2.4+t
      const reach=1.14-j*.069
      const b=a.clone().addScaledVector(leader,.118).add(V(68*cos(q),10+r()*23,52*sin(q)).multiplyScalar(reach))
      sprig(a,b,33)
      if(fine&&j<6){
        const lateral=b.clone().sub(a)
        const fork=a.clone().addScaledVector(lateral,.48)
        sprig(fork,fork.clone().addScaledVector(lateral,.38).add(V(19*sin(q),19,-19*cos(q))),21)
      }
      if(r()<.33){
        const cap=a.clone().lerp(b,.42)
        drift(cap.x,cap.y+8,cap.z,15,6,11)
      }
    }
  }
  for(let i=0;i<(fine?92:56);i++){
    const t=i*2.4,x=98*cos(t)*r(),a=V(x,182,41+52*r())
    const b=a.clone().add(V(x*.32+20*r()-10,54+83*r()-Math.abs(x)*.23,18*r()))
    const c=[0x9f1348,0xe34477,0x8e1144,0xff849e][i%4]
    tuft(a,b,29,c,1)
    if(fine)tuft(a,b,17,c,1,1.4)
  }
  for(let i=0;i<20;i++){
    const x=(i%2?1:-1)*(132+r()*78)
    sprig(V(x,11,49),V(x*1.34,28+r()*23,60+r()*52),38)
  }
  for(const s of [-1,1]){
    // Gather the two loops at the knot. UVs follow the folds.
    for(const back of [0,1])grid(solid,16,9,red,2,(u,v)=>[
      V(s*(5+48*u),161+(v-.5)*(20+21*u)+u*3,126+sin(u*PI)*(back?-9:12)+4*cos(v*7+u)),
      u+.11,v,.66+.28*sin(v*PI)+.18*u])
    grid(solid,8,18,red,2,(u,v)=>[
      V(s*(7+30*v)+(u-.5)*(18+11*v),157-v*(97+s*8)+Math.abs(u-.5)*21*v**8,123-v*12+5*sin(7*u+5*v)),
      u,v*3,.78+.22*sin(7*u+5*v)])
  }
  ball(0,161,132,10,11,9,red)
  drift(-33,183,126,18,3,6)
  // Bent felt cone, rising above the nose at the front.
  const X=132,Z=76
  ball(X,67,Z,69,78,61,wool)
  grid(solid,fine?56:24,30,red,5,(u,v)=>{
    const a=tau*u,R=73*(1-v)**.77+1+(2*sin(a*5+v*17)+2*cos(v*35+sin(a*3)*2))*(1-v)
    return [V(X+R*sin(a)+22*v**4,106+216*v+Math.max(0,cos(a))**4*42*(1-v)**7+3*sin(7*a+v*15)*(1-v),Z+R*cos(a)-9*v),u,v,.87+.13*sin(v*39+sin(a*4))]
  })
  // Turned felt edge follows the lifted brim.
  grid(solid,fine?56:24,6,red,5,(u,v)=>{
    const a=tau*u,R=74+4*cos(v*tau)+2*sin(a*5)+2*cos(sin(a*3)*2)
    return [V(X+R*sin(a),108+42*Math.max(0,cos(a))**4+3*sin(7*a)+5*sin(v*tau),Z+R*cos(a)),u,v,.8+.18*sin(v*tau)]
  })
  ball(X+22,321,Z-9,4,4,4,red,5)
  for(const s of [-1,1]){
    const a=V(X+s*44,104,Z+30),b=V(X+s*73,53,Z+44)
    bundle(a,b,19,19,wool,3)
    ball(b.x,42,b.z,17,23,19,0x332f2c)
    ball(b.x-s*8,57,b.z,20,7,20,0x867e73,0,s*.34)
  }
  ball(X,100,Z+43,41,38,18,0xdbcbb2)
  for(let i=0;i<(fine?56:23);i++){
    const x=r()*74-37,l=110-Math.abs(x)*1.65
    tuft(V(X+x*.63,139-r()*12,Z+66),V(X+x*1.26,131-l+r()*15,Z+66+r()*9),34, i%3?0xfff5e1:0xdbc6ac,2,x*.014)
  }
  ball(X,132,Z+82,15,14,14,0xe8b17b)
  // Loose straw ends follow each bundle, rotated around its axis.
  const straw=random(178)
  function fringe(a,b,radius){
    const axis=b.clone().sub(a).normalize()
    for(let i=0;i<(fine?7:3);i++){
      const angle=i*tau/(fine?7:3)
      const radial=V().crossVectors(axis,V(0,0,1)).normalize().applyAxisAngle(axis,angle)
      tuft(a.clone().addScaledVector(radial,radius*.74),
        b.clone().addScaledVector(radial,radius*1.12).addScaledVector(axis,straw()*4),
        radius*1.12,i%2?0xffcc78:0xe8a953,3,angle+PI/2)
    }
  }
  // Julebukk: flared sheaves bound at the ankles and across the saddle.
  const horseStart=[solid.p.length,cards.p.length]
  for(const s of [-1,1])for(const d of [-1,1]){
    const a=V(-105+s*43,4,92+d*21),b=V(-105+s*30,85,92+d*16)
    bundle(a,b,16,11)
    solid.rod(a.clone().lerp(b,.32),a.clone().lerp(b,.46),17,red,0,16)
    fringe(a.clone().lerp(b,.34),a,16)
  }
  const A=V(-151,84,92),B=V(-65,84,92)
  bundle(A,B,26,25)
  ball(-147,84,92,14,25,24,gold,4)
  for(const s of [-1,1]){
    bundle(V(-105+47*s,78,92),V(-105+26*s,99,92),19,21)
    solid.rod(V(-105+37*s,87,92),V(-105+31*s,94,92),24,red,24,16)
  }
  for(const t of [.22,.74]){
    const start=A.clone().lerp(B,t),end=A.clone().lerp(B,t+.12)
    solid.rod(start,end,27.8,red,0,27.8,20)
    solid.rod(start,start.clone().lerp(end,.18),28,0x841121,0,28,20)
  }
  bundle(V(-143,84,92),V(-171,123,92),7,15)
  fringe(V(-157,104,92),V(-171,123,92),15)
  solid.rod(V(-155,100,92),V(-161,108,92),12,red)
  bundle(B,V(-72,156,92),21,13)
  solid.rod(V(-67,101,92),V(-68,110,92),21,red)
  bundle(V(-77,157,92),V(-43,133,92),14,12)
  fringe(V(-66,148,92),V(-42,132,92),13)
  solid.rod(V(-49,137,92),V(-44,133,92),12,0xc18a48,4,11,16)
  ball(-66,149,107,6,5,4,red)
  for(const sign of [-1,1])bundle(V(-66,149,107),V(-66+sign*10,143,108),2,4,red,0)
  solid.rod(V(-70,152,92),V(-63,147,92),16,red)
  const horn=new T.CatmullRomCurve3([V(-71,152,92),V(-98,188,92),V(-137,179,92),V(-145,145,92),V(-119,129,92)])
  for(let j=0;j<3;j++){
    // Continuous twisted splines avoid the flat end caps of segmented rods.
    const steps=fine?48:22
    const rings=Array.from({length:steps+1},(_,i)=>{
      const t=i/steps,axis=horn.getTangent(t),phase=30*t+j*tau/3
      const point=horn.getPoint(t).add(V(0,0,6.4-4*t).applyAxisAngle(axis,phase))
      return {point,axis,phase}
    })
    grid(solid,fine?7:5,steps,[0xf5be65,0xd99340,0xffce78][j],4,(u,v)=>{
      const {point,axis,phase}=rings[Math.round(v*steps)]
      const offset=V(0,0,6.5-4*v).applyAxisAngle(axis,phase+u*tau)
      return [point.clone().add(offset),u*2,v*5,.76+.25*cos(u*tau)]
    })
  }
  drift(-109,110,92,39,8,21);drift(-106,196,92,19,4,9);drift(-63,158,92,11,4,9)
  return [solid,cards].map((b,index)=>{
    // Bring the muzzle forward and clear of the hanging bow.
    for(let i=horseStart[index];i<b.p.length;i+=3){
      b.p[i]-=24
      b.p[i+2]+=16
    }
    // Bake soft occlusion into the existing color stream, including the
    // shadows of the ribbon on zinc and the brim over the nose and beard.
    for(let j=0,i=0;j<b.p.length;j+=3,i+=4){
      const x=b.p[j],y=b.p[j+1],z=b.p[j+2],m=b.a[i+3]
      let k=1
      if(m===1){
        k*=.46+.54*Math.min(1,Math.abs(y-184)/26)
        if(z>50)k*=.4+.6*Math.min(1,Math.abs(x)/74)
      }
      if(m===12||m===0||m===3){
        const d=((x-132)/28)**2+((y-139)/24)**2+((z-148)/25)**2
        k*=.38+.62*Math.min(1,d)
      }
      if(m===4)k*=.62+.38*Math.min(1,Math.abs(y-105)/22)
      if(m===10||m===11)k*=.56+.44*Math.min(1,Math.abs(y-184)/70)
      for(let l=0;l<3;l++)b.a[i+l]*=k
    }
    const g=b.geo()
    g.deleteAttribute('normal')
    g.computeVertexNormals()
    g.computeBoundingSphere()
    return g
  })
}
export function jul(){
  const material=new T.ShaderMaterial({uniforms:{...U,fiber:{value:atlas()}},vertexShader,fragmentShader,side:T.DoubleSide})
  const levels=[build(true),build(false)]
  // Only the solid silhouette enters the cabin's cached depth pass.
  for(const [i,parent] of [near,scene].entries()){
    const lod=new T.LOD()
    lod.position.copy(world(1.65,-.001,.65))
    lod.rotation.y=-.23
    lod.scale.setScalar(.00265)
    levels.forEach((pair,j)=>lod.addLevel(new T.Mesh(pair[i],material),j*5,.12))
    parent.add(lod)
  }
  block(1.65,.69,1.09,.61,0,.91)
}
