#define main terrain
#include "fjell.cpp"
#undef main
float grid(int x,int y,int z,int n){int b=n-1;return rand2((x&b)+(y&b)*131,z&b);}
f n3(f x, f y, f z,int n){x*=n;y*=n;z*=n;int i=floor(x),j=floor(y),k=floor(z);f a=x-i,b=y-j,c=z-k;a=a*a*(3-2*a);b=b*b*(3-2*b);c=c*c*(3-2*c);
auto f2=[&](int l){return mix(mix(grid(i,j,l,n),grid(i+1,j,l,n),a),mix(grid(i,j+1,l,n),grid(i+1,j+1,l,n),a),b);};
return mix(f2(k),f2(k+1),c);}
int main(){
const int D=128;
ofstream out("n3.raw",ios::binary);
for(int k=0;k<D;k++)for(int j=0;j<D;j++)for(int i=0;i<D;i++){
f x=f(i)/D,y=f(j)/D,z=f(k)/D;
f v=.5,a=.35;
for(int t=4;t<128;t*=2){v+=a*n3(x,y,z,t);a*=.54;}
out.put(255*sat(v));}
ofstream nf("n2.raw",ios::binary);
for(int j=0;j<1024;j++)for(int i=0;i<1024;i++){
f x=f(i)/1024,y=f(j)/1024;
f r=.5,g=.5,b=.5;
f v=.26;
for(int t=4;t<=1024;t*=2){r+=v*n3(x,y,.41,t);v*=.71;}
f ty=y+.005*n3(x,y,.52,8)+.002*n3(x,y,.33,21);
g+=.25*sin(ty*6.28318*22+n3(x,y,.67,9)*2)+.25*n3(x/32,ty,.13,256)*sm(1,.95,x)+.18*n3(x/16,ty,.6,1024)*sm(1,.95,x);
b+=.32*rand2(j,i)+.21*n3(x,y,.11,234);
for(f s:{r,g,b})nf.put(255*sat(s));
}}
