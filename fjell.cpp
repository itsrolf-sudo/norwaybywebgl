#include <bits/stdc++.h>
using namespace std;
using f=float;
float sat(f v){return min(1.f,max(0.f,v));}
f sm(f a,f b,f x){f t=sat((x-a)/(b-a));return t*t*(3-2*t);}
f sq(f x){return x*x;}
f len(f x,f y){return sqrt(x*x+y*y);}
unsigned hash32(unsigned n){n^=n>>16;n*=0x7feb352d;n^=n>>15;n*=0x846ca68b;return n^(n>>16);}
f rand2(int x,int y){return hash32(x+24113u*y)*4.65661287e-10f-1;}
f mix(f a,f b,f t){return a+(b-a)*t;}
f noise(f x, f y){
int i=floor(x),j=floor(y);f a=x-i,b=y-j;a=a*a*(3-2*a);b=b*b*(3-2*b);
return mix(mix(rand2(i,j),rand2(i+1,j),a),mix(rand2(i,j+1),rand2(i+1,j+1),a),b);}
f fbm(f x, f z,int n=6){f a=.55,s=0; for(int i=0;i<n;i++){s+=a*noise(x,z);a*=.51;f u=x;x=1.68*x-1.22*z+82;z=1.22*u+1.68*z-56;}return s;}
f ridge(f x,f z){
f a=.5,s=0,k=1;for(int i=0;i<8;i++){
f v=1-abs(noise(x,z));v*=v;s+=a*(v-.48)*k;k=.38+.62*v;
a*=.49;f u=x;x=1.83*x-1.16*z+37;z=1.16*u+1.83*z-28;}return s;}
const int N=4096;const f span=16800, step=span/N;
static float h[N*N],shadow[N*N];static unsigned char color[N*N*3],lighting[N*N*3];
f height(f X,f Z){
f q=fbm(X*.0022,Z*.0022),r=fbm(X*.0021+72,Z*.0021);
f x=X+q*162,z=Z+r*152;
f H=-2000;
auto peak=[&](f xx,f zz,f y,f k,f b,f m){f dx=x-xx,dz=z-zz;f d=len(dx,dz);H=max(H,y-k*(.57f*d+.43f*(abs(dx+dz*m)*b+abs(dz)/b)));};
peak(246,-3570,1610,1.18,1.37,-.46);
peak(1180,-3460,1490,.81,1.12,.5);
peak(760,-3800,1370,.84,1.03,.5);
peak(410,-3050,1150,1.15,1.15,-.55);
peak(150,-2840,810,1.04,1.23,-.43);
peak(-190,-3080,515,1.14,1.23,-.13);
peak(-1420,-2360,470,.77,.95,.42);
peak(-1840,-2260,520,.84,1,.48);
peak(-2230,-3000,880,.83,1.32,.63);
peak(-1140,-5550,1250,.94,1.3,-.25);
peak(-400,-6050,1380,.84,1.28,-.5);
peak(-1770,-5360,945,.86,1.35,.26);
peak(-2720,-5750,1160,.78,.88,.45);
peak(-5650,-2300,1600,.95,.84,-.5);
peak(-3400,-850,790,.67,1.28,.35);
peak(-3700,1100,1180,.78,.76,-.71);
peak(-4400,3150,1740,.79,1.26,.67);
peak(2600,-2100,1220,.9,1.4,.6);
peak(3400,-1220,1290,.81,1,.65);
peak(2050,580,870,.85,1.2,-.36);
peak(3100,3100,1530,.77,.97,-.46);
peak(600,3400,1070,.88,1.35,-.63);
peak(-1900,4300,1430,.78,1.3,.71);
f d=len(x,z);
f large=fbm(x*.00095,z*.00095,5);
H=max(H,-580+sm(2300,5900,d)*1240+large*790);
f river=-855+146*sin((z+1900)*.0031f)+90*sin((z-500)*.0051f)+sm(-1000,2000,z)*z*.22;
f width= 359+74*sin(z*.0016f)+95*sin(z*.0034f);
width*=sm(-4890,-2980,z);
f dist=abs(x-river)-width;
f peninsula=350-.59*len(x*1.06f,z);
H=max(H,-365+sm(-230,1090,dist)*390+q*102);
H=min(H,-320+dist*1.43f+sm(-3950,-5090,z)*1600+sm(1800,3600,z)*1100);
H=max(H,peninsula-312);
H=max(H,-256-.147f*len(x+270,z+1580));
H=max(H,-278-.09f*len(x+620,z+1620));
H=max(H,-260-.152f*len(x+1530,z+2870));
f original=H;
// Glacial horns, steep west faces and long east-facing shoulders.
f wx=X+q*94,wz=Z+r*116;
auto horn=[&](f px,f pz,f high,f left,f right,f front,f skew){
 f u=wx-px+skew*(wz-pz),v=wz-pz;
 f dd=max(-u*left,u*right),zz=max(v*front,-v*1.43f);
 f side=high-.69*(dd+zz)-.31*max(dd,zz);
 H=max(H,side);
};
horn(278,-3280,1352,1.97,.421,1.47,.533);
horn(421,-3060,1122,1.8,1.28,1.85,.87);
horn(8,-2830,735,1.59,1.45,2.46,.53);
horn(-185,-2460,424,2.92,1.28,1.91,.26);
horn(1136,-3320,1436,.68,.32,.712,.16);
horn(885,-3090,1241,1.61,1.3,2.39,.671);
horn(1553,-3610,1315,1.4,.65,1.3,.18);
horn(-1060,-5210,1238,1.49,.49,1.29,.72);
horn(-1660,-4960,851,.93,.64,1.35,.23);
horn(-326,-5410,1130,1.17,.54,1.1,.61);
horn(-1415,-2500,410,.41,1.51,1.66,-.44);
// Preserve the meanders and banks at low elevation.
H=mix(original,H,sm(1950,2780,-Z));
H=min(H, -320+dist*2.2f+sm(-3300,-4660,z)*1850+sm(-1780,-950,Z)*1200);
H=max(H,original);
f mask=.1+.9*sm(-340,590,H);
f strata=noise((X+Z*.48)*.051,(Z+H*.18)*.019);
f band=fbm(X*.0017,Z*.0017);
f fracture=X+Z*(.36f+band*.09f)+q*39;
f ribs=ridge(fracture*.009,wz*.0028)*92;
f detail=ridge(wx*.0027,wz*.0027)*145+q*52+ribs+fbm(fracture*.027,Z*.008,5)*24+strata*3.9+ridge(fracture*.073,Z*.031)*9;
detail*=1-.65*sm(974,1350,H);
f D=len(X,Z);
 f valley=-82.f-.23f*D+sm(1280,2760,D)*1750+q*49;
 f cap=mix(valley,-82.f-.23f*D+sm(1280,3050,D)*3150+q*49,sm(2480,3170,D));
 H=min(H+mask*detail,cap);
// Leave an opening above the western saddle for shafts to reach the valley.
f u=X/max(1.f,-Z);
H-=sm(3980,5170,-Z)*sm(-.756,-.546,u)*sm(-.245,-.454,u)*sm(60,850,H)*514;
H-=sm(2290,2650,-Z)*sm(-.93,-.73,u)*sm(-.42,-.61,u)*sm(190,800,H)*171;
return H;
}
// Allocate most of the texels to the north face of the range.
f coord(int i,f first,f lo,f hi,f last){
 f t=i/f(N);
 if(t<.15625)return mix(first,lo,t/.15625);
 if(t<.84375)return mix(lo,hi,(t-.15625)/.6875);
 return mix(hi,last,(t-.84375)/.15625);
}
static f X[N],Z[N],coarse[513*513];
int main(){
for(int i=0;i<N;i++){X[i]=coord(i,-8400,-2520,2520,8400);Z[i]=coord(i,-9800,-5930,-1640,7000);}
for(int j=0;j<=512;j++)for(int i=0;i<=512;i++)coarse[j*513+i]=height((i-256)*step*8,(j-256)*step*8-1400);
#pragma omp parallel for schedule(dynamic)
for(int j=0;j<N;j++)for(int i=0;i<N;i++)h[j*N+i]=height(X[i],Z[j]);
for(int j=0;j<N;j++)for(int i=0;i<N;i++){
 int k=j*N+i;
 if(i==0||j==0){shadow[k]=h[k];continue;}
 f dz=Z[j]-Z[j-1],di=.52f*dz/(X[i]-X[i-1]);
 int a=min(i-1,int(di));
 shadow[k]=max(h[k],mix(shadow[k-N-a],shadow[k-N-a-1],sat(di-a))-.322f*dz);
}
#pragma omp parallel for
for(int j=0;j<N;j++)for(int i=0;i<N;i++){
 int k=j*N+i;
 f H=h[k];
 auto delta=[&](int dx,int dz){return h[clamp(j+dz,0,N-1)*N+clamp(i+dx,0,N-1)]-H;};
 f dx=X[max(1,i)]-X[max(0,i-1)],dz=Z[max(1,j)]-Z[max(0,j-1)];
 f x=(delta(-1,0)-delta(1,0))/(2*dx),z=(delta(0,-1)-delta(0,1))/(2*dz),ny=1/sqrt(x*x+z*z+1);
 f ao=0,curv=0;
 for(int w=2;w<=128;w*=4){
  f s=(delta(w,0)+delta(-w,0)+delta(0,w)+delta(0,-w))/(w*dz);
  curv+=clamp(s,-1.f,1.f);ao+=max(0.f,s);
 }
 f n=noise(i*.071,j*.071);
 f north=sm(430,1250,H);
 f broad=1.f/sqrt(1+sq((delta(-6,0)-delta(6,0))/(12*dx))+sq((delta(0,-6)-delta(0,6))/(12*dz)));
 f snow=sm(.553,.631,ny*.48f+broad*.52f+.038f*curv+.085f*n+.06f*rand2(i,j)+.19f*north+.115f*sm(1030,1340,H));
 f woods=sm(170,-190,H)*sm(.52,.88,ny)*sm(-305,-265,H)*sm(-.51,.11,noise(i*.036,j*.036)+.54*noise(i*.119,j*.119)+.26*rand2(j,i));
 f rock=.083+.031*n+.05*rand2(i,j)+.028*noise(i*.34,j*.39);
 f base=mix(rock,1,snow)*(1-woods*.81);
 f amb=base*(.37+.63*ny)*(.55+.45*exp(-ao*.34f));
 f nl=(.322f-.52f*x-z)*ny*.857f;
 f visible=sm(6,0,shadow[k]-H);
 f edge=sm(255,0,shadow[k]-H);
 f west=sat((1.16f*x+.58f-.475f*z)*ny);
 f wall=sat((delta(36,19)-delta(-36,-19))/(56*dx));
 f rim=sq(west)*edge*sm(100,670,H)*(.47+.89*wall);
 f sun=(visible*sat(nl+.054f)+rim*1.28f)*mix(base,.61f,.24f);
 // Encode diffuse sky and direct responses independently in perceptual space.
 color[k*3]=255*sqrt(sat(amb));color[k*3+1]=255*sqrt(sat(sun));
 color[k*3+2]=255*sat(.62*snow+.38*ny);
}
auto writefile=[](const char* name,void* d,size_t size){FILE*fp=fopen(name,"wb");fwrite(d,1,size,fp);fclose(fp);};
writefile("fjell.rgb",color,sizeof color);writefile("ridge.bin",coarse,sizeof coarse);
return 0;
}
