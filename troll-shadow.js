export const trollShadow = `
uniform highp sampler2DShadow trollDepth;
uniform mat4 trollMatrix;
uniform float trollScale;
float trollVisibility(vec3 w){
 vec3 q=(trollMatrix*vec4(w,1.)).xyz*.5+.5;
 if(any(greaterThan(abs(q-.5),vec3(.485))))return 1.;
 q.xy*=trollScale;
 q.z-=.00068;
 vec2 stepUV=vec2(1.08,.48)/float(textureSize(trollDepth,0).x);
 float light=0.;
 for(int i=0;i<4;i++){
   light+=texture(trollDepth,q+vec3(stepUV,0.));
   stepUV=vec2(-stepUV.y,stepUV.x);
 }
 return .25*light;
}`
