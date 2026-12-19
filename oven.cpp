// Offline visibility baker. Embree 4 C ABI subset for triangles and occlusion.
#include <bits/stdc++.h>
using namespace std;
struct V{
 float x,y,z;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(float t)const{return{x*t,y*t,z*t};}
 float dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 V cross(V b)const{return {y*b.z-z*b.y,z*b.x-x*b.z,x*b.y-y*b.x};}
 V norm()const{return *this*(1/sqrtf(dot(*this)+1e-15f));}
};
struct alignas(16) Ray{V p;float near;V d;float time,far;unsigned mask,id,flags;};
extern "C"{
void* rtcNewDevice(const char*);
void* rtcNewScene(void*);
void* rtcNewGeometry(void*,unsigned);
void* rtcSetNewGeometryBuffer(void*,unsigned,unsigned,unsigned,size_t,size_t);
void rtcCommitGeometry(void*);
unsigned rtcAttachGeometry(void*,void*);
void rtcCommitScene(void*);
void rtcOccluded1(void*,Ray*,void*);
}
void* scene;
bool lit(V p,V dir,float range){
 Ray r={p,.0004f,dir,0,range,~0u,0,0};
 rtcOccluded1(scene,&r,nullptr);
 return r.far>0;
}
struct Panel{float x,y,w,h;V p,u,v,n;};
enum Circuit { Independent, Living, Kitchen };
struct Lamp{V p;float k;Circuit circuit=Independent;};
// Classify at the source, before converting to world space. The loft and
// exterior, like the bedroom suite, are separate from the downstairs circuits.
Circuit circuitFor(V p){
 if(p.z>=0 || p.z<=-10 || p.x>5 || (p.y>3.12f && p.z< -6.4f))return Independent;
 return p.x< -4.8f ? Kitchen : Living;
}
vector<Lamp> lamps;
int spots, bedside, bedroom;
V world(V p){return {6.32f+.924909f*p.x-.380188f*p.z,p.y,-19.6f+.380188f*p.x+.924909f*p.z};}
struct Pixel{unsigned char warm,fire,sky,shares;};
unsigned char enc(float a){return min(255.f,sqrtf(max(0.f,a))*255+.5f);}
int quality;
// Progressive low-discrepancy samples in emitter and receiver space.
// Vary the scramble per receiver so a chart never repeats a shadow stencil.
V hemi[64],disk[128],offsets[128];
unsigned hash32(unsigned v){
 v^=v>>16;v*=0x7feb352du;v^=v>>15;v*=0x846ca68bu;return v^(v>>16);
}
float radical(int i,int base){
 float v=0,w=1.f/base;
 while(i){v+=w*(i%base);i/=base;w/=base;}
 return v;
}
Pixel bake(V p,V n,int id,bool vertex,V du={},V dv={}){
 p=p+n*.004f;
 V t=V{.23f,.84f,.461f}.cross(n).norm(),b=n.cross(t);
 int k=quality?64:16;
 float ao=0;
 unsigned seed=hash32(vertex?unsigned(int(p.x*3821+p.y*9503+p.z*832)):unsigned(id));
 float angle=seed*(6.2831853f/4294967296.f);
 V tangent=t*cosf(angle)+b*sinf(angle),bitan=n.cross(tangent);
 for(int i=0;i<k;i++){
  V r=hemi[i*64/k];
  V dir=tangent*r.x+bitan*r.z+n*r.y;
  auto off=offsets[i^(seed&63)];
  ao+=lit(p+du*off.x+dv*off.y,dir,.048f+.79f*radical(i+1,3));
 }
 ao/=k;
 float warm=0,fire=0,living=0,kitchen=0;
 for(int j=0;j<(int)lamps.size();j++){
  auto l=lamps[j];V delta=l.p-p;
  float d2=delta.dot(delta);
  if(d2>38.f||delta.dot(n)<-.07f)continue;
  float inv=1/sqrtf(.001f+d2),nl=max(.0f,delta.dot(n)*inv);
  bool flame=j<2;
  float cone=fabs(delta.y*inv);
  float att=(j>=2&&j<11)?.17f+2.05f*cone*cone*cone:1;
  if(j>=spots&&j<spots+9)att=.16f+2.4f*powf(max(0.f,delta.y*inv),5);
  bool reading=j>=bedside && j<bedside+2;
  bool downlight=reading || (j>=bedroom && j<bedroom+6);
  if(downlight)att=.045f+2.35f*powf(max(0.f,delta.y*inv),reading?12.f:7.f);
  float w=att*l.k*(.041f+.959f*nl)/((flame?.23f:.073f)+d2);
  if(w<.007f)continue;
  int count=!quality?8:w>.11f?128:w>.035f?64:w>.014f?32:16;
  if(vertex)count=min(count,64);
  float r=j>=spots?.048f:flame?.218f:j<11?.052f:j<17?.114f:.16f;
  if(downlight) r=.036f;
  if(j>=14 && j<=16) r=.32f; // living room trio
  unsigned scramble=hash32(seed+j);
  float seen=0;
  for(int i=0;i<count;i++){
   // Integrate the physical footprint of the texel, without extending
   // the kernel onto an adjacent board or across a depth discontinuity.
   auto uv=offsets[i^(scramble&(count-1))];
   V offset=du*uv.x+dv*uv.y;
   V q=disk[i^((scramble>>12)&(count-1))];
   V d=delta+q*r-offset;
   // Wall sconces emit through two slots, not through the solid back.
   if(j>=8 && j<=10){
     float side=q.y>0?1.f:-1.f;
     V slot=V{.924909f,0,.380188f}*(.071f*q.x)
          +V{-.380188f,0,.924909f}*(.064f*q.z-.241f)
          +V{0,side*.185f,0};
     if(i%4!=0)d=delta+slot-offset;
   }
   seen+=lit(p+offset,d,.9995f);
  }
  w*=seen/count;
  if(flame)fire+=w;else warm+=w;
  if(l.circuit==Living)living+=w;
  if(l.circuit==Kitchen)kitchen+=w;
 }
 // Two 4-bit visibility fractions. Preserve all three original channels.
 int a=warm?lroundf(15*living/warm):0;
 int kitchenShare=warm?min(15-a,int(lroundf(15*kitchen/warm))):0;
 return{enc(warm/6),enc(fire/9),enc(ao),static_cast<unsigned char>(16*a+kitchenShare)};
}
int main(int argc,char**argv){
 quality=argc>1 && string(argv[1])=="full";
 for(int i=0;i<64;i++){
  float u=(i+.5f)/64,a=i*2.3999632f;
  hemi[i]={cosf(a)*sqrtf(u),sqrtf(1-u),sinf(a)*sqrtf(u)};
 }
 for(int i=0;i<128;i++){
  float a=6.2831853f*radical(i+1,3),y=2*radical(i+1,2)-1,r=sqrtf(1-y*y);
  disk[i]={cosf(a)*r,y,sinf(a)*r};
  offsets[i]={radical(i+1,5)-.5f,radical(i+1,7)-.5f,0};
 }
 ifstream f("room.bin",ios::binary);
 auto read=[&](void*p,int size){f.read((char*)p,size);};
 int nv,nt,np,nl;read(&nv,4);read(&nt,4);read(&np,4);read(&nl,4);
 auto dev=rtcNewDevice("threads=2");scene=rtcNewScene(dev);auto g=rtcNewGeometry(dev,0);
 auto P=(V*)rtcSetNewGeometryBuffer(g,1,0,0x9003,12,nv);
 auto I=rtcSetNewGeometryBuffer(g,0,0,0x5003,12,nt);
 vector<V>N(nv),uv(nv);vector<Panel>panel(np);
 read(P,12*nv);read(N.data(),12*nv);read(I,nt*12);read(uv.data(),nv*12);read(panel.data(),np*sizeof(Panel));
 lamps={{world({-5,.81,2.68}),3.85},{world({.05,1.048,-5.467}),6.45}};
 for(int i=0;i<nl;i++){Lamp l;read(&l.p,12);read(&l.k,4);l.circuit=circuitFor(l.p);l.p=world(l.p);lamps.push_back(l);}
 auto light=[](V p,float watts){lamps.push_back({world(p),watts,circuitFor(p)});};
 light({2.97,4.27,-8.5},2.4);light({-1.74,4.69,-3.38},2.8);light({1.85,4.74,-4.6},3.2);
 light({-3.97,3.75,-4.26},2.2);light({-1.89,4.98,-8.31},1.84);
 for(float x=-8.6;x< -4.8;x+=.58)light({x,1.636,-9.53},.39);
 for(float x:{-2.1f,2.17f})for(int i=0;i<6;i++)light({x,.476f+i*.443f,-6.14f},.109f);
 for(float x:{-3.98f,-1.97f,0.0f,2.f,3.96f})light({x,2.69f,-.48f},.54f);
 for(float z=-1.8;z> -9.84;z-=2.23)light({5.43f,2.02f,z},1.75f);
 light({4.33f,2.513f,-3.631f},1.61f);
 light({-5.33f,.36f,3.477f},.34f);light({1.9f,.39f,3.51f},.36f);light({5.72f,.37f,3.437f},.28f);
 light({.724f,.67f,-3.26f},.181f);for(float x:{-.813f,.913f})light({x,2.241f,-6.0f},.415f);
 for(float x:{-3.78f,-1.77f,1.77f,3.78f})light({x,6.47f-.49f*abs(x),.51f},2.51f);
 bedside=lamps.size();
 for(float z:{-11.53f,-14.39f})light({-2.66f,2.775f,z},.52f);
 for(float z=-14.8;z< -10.9;z+=.44)light({-2.99f,1.33f,z},.036f);
 bedroom=lamps.size();
 for(float x:{-1.22f,1.2f,3.91f})for(float z:{-11.02f,-14.8f})light({x,2.775f,z},.34f);
 light({-2.54f,2.48f,-12.96f},.38f);light({3.91f,1.56f,-14.57f},1.43f);
 light({3.92f,2.48f,-9.19f},1.46f);
 for(float z:{-8.41f,-7.13f})light({4.52f,2.30f,z},.696f);
 for(float x:{-.924f,-.369f,.186f})light({x,2.294f,-10.55f},.45f);
 light({-2.337f,1.001f,-15.818f},.87f);
 spots=lamps.size();
 for(float x:{5.94f,7.26f,8.59f})for(float z:{-11.18f,-12.68f,-14.23f})light({x,2.57f,z},1.04f);
 for(float z=-13.04f;z<-10.8f;z+=.37f){light({9.01f,1.056f,z},.13f);light({9.01f,2.34f,z},.18f);light({8.7f,.174f,z},.081f);}
 for(float x=6.99f;x<9.13f;x+=.36f)light({x,.69f,-14.745f},.117f);
 for(float x=6.99f;x<9.13f;x+=.32f)light({x,2.46f,-14.719f},.37f);
 rtcCommitGeometry(g);rtcAttachGeometry(scene,g);rtcCommitScene(scene);
 vector<Pixel> verts(nv),map(2048*2848);
 #pragma omp parallel for schedule(dynamic,128)
 for(int i=0;i<nv;i++)if(uv[i].z>=0)verts[i]=bake(P[i],N[i],i,true);
 ofstream o("points.bin",ios::binary);
 for(int i=0;i<nv;i++)if(uv[i].z>=0)o.write((char*)&verts[i],3);
 #pragma omp parallel for schedule(dynamic,1)
 for(int k=0;k<np;k++){
  auto [x,y,w,h,p,u,v,n]=panel[k];
  V du=u*(1.f/(w-1)),dv=v*(1.f/(h-1));
  for(int j=0;j<h;j++)for(int i=0;i<w;i++){
    int id=(y+j)*2048+x+i;
    // The UVs run from the centres of the first and last texels.
    // Clip the quadrature footprint to the physical panel.
    V pt=p+du*(i+(i==0?.25f:i==w-1?-.25f:0))+dv*(j+(j==0?.25f:j==h-1?-.25f:0));
    map[id]=bake(pt,n,id,false,du*((!i||i==w-1)?.5f:1.f),dv*((!j||j==h-1)?.5f:1.f));
  }
  for(int j=-1;j<=h;j++)for(int i=-1;i<=w;i++)if(i<0||i==w||j<0||j==h)
   map[(y+j)*2048+x+i]=map[(y+clamp(j,0,int(h)-1))*2048+x+clamp(i,0,int(w)-1)];
 }
 ofstream masks("circuits.bin",ios::binary);
 vector<unsigned char> rgb(map.size()*3);
 for(size_t i=0;i<map.size();++i){
   memcpy(&rgb[3*i],&map[i],3);
   masks.put(map[i].shares);
 }
 for(auto v:verts)masks.put(v.shares);
 ofstream("radiance.bin",ios::binary).write((char*)rgb.data(),rgb.size());
}
