import * as T from 'three'
import { U, scene } from './main.js'
import { common } from './shaders.js'

// The sheet and droplets share a single travel time and impact centre.
// No scene colour copy, depth readback or per-particle JS updates.
const waves = `
uniform vec4 spa; // pump, entrained air, foam, steam
uniform vec4 impact; // offset x,z, age, energy
uniform vec3 centre;
float ringWave(vec2 p) {
  float d=length(p-impact.xy)-.87*impact.z;
  return impact.w*exp(-8.*d*d-1.52*impact.z)*sin(29.*d);
}
`
const sheet = `
uniform float tm;
varying vec3 w;
${waves}
void main(){
  w=position+centre;
#ifdef ROUGH
  vec2 p=position.xz;
  float h=sin(15.*p.x+8.*p.y+tm*4.3)+.7*sin(17.*p.y-12.*p.x-tm*5.4)
    +.48*sin(31.*p.x+21.*p.y-tm*7.3);
  w.y+=(.016*h*spa.y+.052*ringWave(p))*(1.-smoothstep(.86,.96,length(p)));
#endif
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const surface = common + waves + `
uniform sampler2D joinery,powder;
varying vec3 w;
void main(){
  vec2 p=w.xz-centre.xz;
  vec3 v=normalize(eye-w), n=vec3(0.,1.,0.);
  float froth=0.,air=0.;
  float radiusXZ=length(p);
  float meniscus=smoothstep(.943,.964,radiusXZ);
#ifdef ROUGH
  vec2 drift=vec2(.067,-.093)*tm;
  vec3 flow=texture(powder,p*.244+drift*.38).rgb-.5;
  vec3 chop=texture(powder,mat2(.8,.6,-.6,.8)*p*.88-drift+flow.xy*.11).rgb-.5;
  vec2 delta=p-impact.xy;
  float d=length(delta),wave=d-impact.z*.87;
  float wake=impact.w*exp(-8.*wave*wave-1.52*impact.z);
  vec2 slope=(flow.rg*.93+chop.gb*.65)*spa.y
    +delta/max(.001,d)*(.47*cos(29.*wave)*wake);
  n=normalize(vec3(slope.x,1.,slope.y));
  // Aeration rises in six plumes, sheared into islands of fine foam.
  vec2 u=p+.13*flow.gb+.025*vec2(sin(tm*.92+p.y*6.),cos(tm*1.32-p.x*4.));
  float a=atan(u.y,u.x+.00001);
  float vents=exp(-31.*sq(length(u)-.59))*(.57+.43*cos(6.*a))*(.87+.13*sin(2.7*tm+3.*a));
  float cells=texture(powder,p*2.4+chop.xy*.029+drift).b;
  float crest=flow.b+.58*chop.r+.51*(cells-.5);
  froth=spa.z*smoothstep(.04,.39,crest+.49*vents+.26*smoothstep(.83,.955,length(p)));
  // Fracture the foam into irregular rafts and bright thin films.
  float flecks=texture(powder,p*5.8+flow.xy*.17+chop.gb*.064+drift*.27).b;
  float film=1.-smoothstep(.012,.096,abs(flecks-.56));
  froth*=.57+.34*film+.18*cells;
  froth+=.13*spa.z*film*smoothstep(.15,.54,vents);
  air=spa.y*(.16+.63*vents+.14*cells);
#endif
  // Snell ray against the cedar barrel, seat ring and recessed footwell.
  // Express travel in metres of vertical depth below the waterline.
  n=normalize(n-vec3(p.x,0.,p.y)*(.31*meniscus));
  vec3 ray=refract(-v,n,.7502);
  vec2 slopeUV=ray.xz/max(.38,-ray.y);
  float b=dot(p,slopeUV),k=max(.00001,dot(slopeUV,slopeUV));
  float wall=(sqrt(max(0.,b*b+k*(.963*.963-dot(p,p))))-b)/k;
  float depth=.412+w.y-centre.y;
  vec2 hit=p+depth*slopeUV;
  bool seat=length(hit)>.611;
  if(!seat){
    float inner=(sqrt(max(0.,b*b+k*(.611*.611-dot(p,p))))-b)/k;
    depth=min(inner,.768+w.y-centre.y);
  }
  bool side=wall<depth;
  depth=max(0.,min(depth,wall));
  hit=p+depth*slopeUV;
  float theta=atan(hit.y,hit.x+.00001)*.15915494;
  vec2 uv=side?vec2((theta-.3120704)*48.,depth):seat?vec2((length(hit)-.611)*12.,theta*4.):vec2(hit.x*9.,hit.y);
  float joint=smoothstep(.004,.038,abs(fract(uv.x+.5)-.5));
  vec3 grain=texture(joinery,uv*vec2(.14,.69)).rgb;
  vec3 timber=vec3(.42,.19,.073)*(.28+1.4*grain.b)*(.31+.69*joint);
  if(side){
    // Six recessed stainless outlets on the submerged wall.
    vec2 port=vec2(fract(theta*6.+.5)-.5,depth-.225);
    float radius=length(port);
    vec3 steel=vec3(.41,.44,.45)*(.8+.55*port.y/.05);
    steel*=.09+.91*smoothstep(.024,.031,radius);
    timber=mix(steel,timber,smoothstep(.043,.049,radius));
  }
  timber*=.61+.39*smoothstep(.0,.048,abs(length(hit)-.611)+abs(depth-.412));
  vec3 trans=exp(-vec3(1.82,.96,.59)*depth*length(vec3(slopeUV,1.)));
  vec3 light=sunTint*surfaceShadow(w,vec3(0,1,0))*(.194+.806*sunlit(w));
  vec3 diffuse=cold+light*(.12+2.72*sat(dot(solar,n)));
  float bank=smoothstep(.70,.964,radiusXZ);
  diffuse*=1.-.32*bank;
  vec3 water=mix(vec3(.031,.14,.151),timber,trans)*(.93-.42*depth);
  water=mix(water,vec3(.16,.37,.41),air)*diffuse;
  vec3 r=reflect(-v,n);
  float fresnel=.021+.979*pow(1.-sat(dot(n,v)),5.);
  vec3 env=skyRatio*textureLod(envMapLocal,r,.63+air*1.35).rgb;
  // Reflect the inner staves at grazing angles instead of the distant sky.
  vec2 rimHit=p+r.xz*max(0.,.132+centre.y-w.y)/max(.001,r.y);
  float barrel=smoothstep(.923,.976,length(rimHit));
  env=mix(env,vec3(.235,.098,.041)*diffuse*(.62+.73*grain.b),barrel);
  float glint=pow(sat(dot(r,solar)),380.-170.*air);
  vec3 color=mix(water,env,fresnel)+light*glint*2.8;
  color+=meniscus*.082*diffuse;
  gl_FragColor=vec4(mix(color,vec3(.78,.91,.95)*diffuse,sat(froth)),1.);
}`

const vapourVS=waves+`
uniform float tm;
varying vec2 st;
varying float fade;
varying vec3 w;
void main(){
  float id=float(gl_InstanceID)+1.;
  float phase=fract(tm*(.225+.072*fract(id*.671))+id*.618);
  float theta=id*2.4+.36*sin(tm*.58+id);
  float radius=.81*sqrt(fract(id*.38196));
  vec3 offset=vec3(cos(theta)*radius,.018+phase*(1.05+.21*sin(id)),sin(theta)*radius);
  offset.xz+=phase*vec2(-.39+.13*sin(tm*.86+id),.11*cos(id+phase*5.));
  offset.xz+=phase*phase*vec2(.11*sin(theta*3.+phase*7.),.14*sin(tm*.71));
  vec3 right=vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x);
  st=uv-.5;
  w=centre+offset+(right*st.x+vec3(0.,st.y,0.))*(.42+.85*phase);
  fade=spa.w*smoothstep(0.,.15,phase)*(1.-smoothstep(.23,1.,phase));
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const vapourFS=common+waves+`
varying vec2 st;
varying float fade;
varying vec3 w;
void main(){
  float edge=1.-smoothstep(.012,.25,dot(st,st));
  float h=w.y-centre.y;
  float clipFade=smoothstep(.01,.17,h)*smoothstep(.06,.45,length(eye-w));
  clipFade*=smoothstep(-.02,.13,max(h-.134,.95-length(w.xz-centre.xz)));
  vec3 q=(w-centre)*.28+vec3(.047,-.106,-.015)*tm;
  float billow=noise(q);
  float vapor=smoothstep(.27,.74,.65*billow+.35*noise(q*2.37+billow*.21));
  float forward=pow(sat(dot(normalize(w-eye),solar)),4.);
  vec3 lit=cold*1.32+sunTint*(.34+.8*sunlit(w))*lightAt(w);
  gl_FragColor=vec4(lit*(.93+.36*forward),.243*fade*edge*vapor*clipFade);
}`

// One quad stream for the popping beads at the vents and ballistic splashes.
const sprayVS=waves+`
uniform float tm;
varying vec2 st;
varying float fade;
void main(){
  float id=float(gl_InstanceID);
  float a=2.39996*id;
  vec2 dir=vec2(cos(a),sin(a));
  float r=fract(id*.75239);
  vec3 point=centre;
  float size=.005+.011*r;
  if(mod(id,4.)<.5) {
    float t=max(0.,impact.z-.096*r);
    point.xz+=impact.xy+dir*t*(.51+.72*fract(id*.427));
    point.y+=.034+t*(1.14+1.25*r-4.905*t);
    fade=impact.w*smoothstep(0.,.024,point.y-centre.y);
  }else{
    float t=fract(tm*(.78+.86*r)+id*.48);
    float theta=1.04719755*mod(id,6.)+.047*sin(id*5.+tm);
    point.xz+=.59*vec2(cos(theta),sin(theta))+dir*(.06+.22*t);
    point.y+=.015+.047*sin(3.14159*t)*r+.014*sin(tm*5.+a);
    fade=spa.y*sin(3.14159*t)*smoothstep(.0,.27,spa.x+max(0.,spa.y-.73));
    size*=.64+.86*t;
  }
  st=uv*2.-1.;
  vec4 q=viewMatrix*vec4(point,1.);
  q.xy+=st*size*min(1.,fade*3.);
  gl_Position=projectionMatrix*q;
}`
const sprayFS=`
uniform vec3 skyRatio,sunTint;
varying float fade;
varying vec2 st;
void main(){
  float d=dot(st,st);
  float bead=.047+.42*smoothstep(.31,.83,d)+.8*(1.-smoothstep(.02,.17,dot(st-.34,st-.34)));
  gl_FragColor=vec4(skyRatio*vec3(.45,.6,.88)+sunTint*(.32+.53*clamp(st.y+.45,0.,1.)),fade*bead*(1.-smoothstep(.8,1.,d)));
}`
export function spaWater(origin, mobile) {
  const spa=new T.Vector4(1,1,1,1),impact=new T.Vector4(0,0,5,0)
  const uniforms={...U,spa:{value:spa},impact:{value:impact},centre:{value:origin}}
  const bounds=new T.Sphere(origin.clone(),1.99),clip=new T.Matrix4(),frustum=new T.Frustum()
  function mesh(geometry,vertexShader,fragmentShader,options={}){
    geometry.boundingSphere=bounds
    const m=new T.Mesh(geometry,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader,...options}))
    scene.add(m)
    return m
  }
  function cards(vertex,fragment){
    const g=new T.InstancedBufferGeometry()
    const plane=new T.PlaneGeometry()
    g.setIndex(plane.index)
    for(const [key,attr] of Object.entries(plane.attributes))g.setAttribute(key,attr)
    return mesh(g,vertex,fragment,{transparent:true,depthWrite:false})
  }
  const calm=mesh(new T.CircleGeometry(.973,72).rotateX(-Math.PI/2),sheet,surface)
  const grid=new T.RingGeometry(0,.973,mobile?48:80,mobile?16:27).rotateX(-Math.PI/2)
  const churn=mesh(grid,sheet,surface,{defines:{ROUGH:1}})
  const mist=cards(vapourVS,vapourFS), beads=cards(sprayVS,sprayFS)
  mist.renderOrder=6
  const streams=[calm,churn,mist,beads]
  for(const m of streams)m.visible=false
  let visible=false
  return {spa,impact,update(camera,distance,hidden){
    if(hidden || distance>25 || !frustum.setFromProjectionMatrix(clip.multiplyMatrices(
      camera.projectionMatrix,camera.matrixWorldInverse)).intersectsSphere(bounds)){
      if(visible)for(const m of streams)m.visible=false
      visible=false
      return false
    }
    visible=true
    const close=distance<6
    churn.visible=distance<15 && (spa.y+spa.z+impact.w>0)
    calm.visible=!churn.visible
    mist.visible=spa.w>0 && distance<19
    beads.visible=distance<9 && (spa.x>0 || spa.y>.73 || impact.w>0)
    if(mist.visible)mist.geometry.instanceCount=close?(mobile?12:21):7
    if(beads.visible)beads.geometry.instanceCount=close?(mobile?72:144):36
    return true
  }}
}
