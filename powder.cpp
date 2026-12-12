// Periodic slope field of sculpted snow. Fine grains occupy the blue channel.
#define main landscape
#include "fjell.cpp"
#undef main
const int S=768;
float snowdrift[S][S];
float value(float x,float y,int a,int b){
 x*=a;y*=b;
 int i=floor(x),j=floor(y);
 f u=sm(0,1,x-i),v=sm(0,1,y-j);
 auto sample=[&](int x,int y){return rand2((x+a)%a,(y+b)%b);};
 return mix(mix(sample(i,j),sample(i+1,j),u),mix(sample(i,j+1),sample(i+1,j+1),u),v);
}
int main(){
 for(int j=0;j<S;j++)for(int i=0;i<S;i++){
  f x=i/f(S),y=j/f(S);
  f warp=.035*value(x,y,4,3)+.019*value(x,y,8,7)+.005*value(x,y,29,24);
  f depth=0;
  for(int t=4;t<=256;t*=2){
   f h=value(x,y+warp,t,t*2);
   depth+=(h-.34*abs(h))/pow(t,.97);
  }
  snowdrift[i][j]=depth;
 }
 ofstream out("powder.raw",ios::binary);
 for(int j=0;j<S;j++)for(int i=0;i<S;i++){
  f dx=snowdrift[(i+1)%S][j]-snowdrift[(i+S-1)%S][j];
  f dz=snowdrift[i][(j+1)%S]-snowdrift[i][(j+S-1)%S];
  out.put(255*sat(.5-21*dx));out.put(255*sat(.5-12*dz));
  out.put(255*sat(.48+rand2(i+422,j)*.36+value(i/f(S),j/f(S),330,320)*.204));
 }
}
