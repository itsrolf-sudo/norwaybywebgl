import * as T from 'three'
import { common } from './shaders.js'

// Common raven, about 65 cm bill to tail and a 1.5 m span.
// Local forward is -Z. Keep the camber in the far silhouette.
function raven(fine) {
  const xyz=[], indices=[], edge=[]
  function strip(rows) {
    let prev
    for(const row of rows) {
      const first=xyz.length/3
      row.forEach(([x,y],j)=>edge.push(row.length>3 ? y*5 : 1-2*j/(row.length-1)))
      xyz.push(...row.flat())
      if(prev!==undefined)for(let j=1;j<row.length;j++)
        indices.push(prev+j-1,first+j-1,first+j,prev+j-1,first+j,prev+j)
      prev=first
    }
  }
  const n=fine?8:5
  strip([[-.323,.004,.016],[-.257,.038,.031],[-.208,.061,.043],
    [-.11,.085,.002],[.022,.096,0],[.17,.045,.004]].map(([z,r,y])=>
    Array.from({length:n+1},(_,j)=>{
      const a=j*2*Math.PI/n
      return [r*Math.cos(a),y+r*.94*Math.sin(a),z]
    })))
  strip([[[ -.051,0,.10],[0,.024,.10],[.051,0,.10]],
    [[-.098,-.031,.266],[0,-.012,.354],[.098,-.031,.266]]])
  for(const s of [-1,1]){
    const sections=[[.044,-.132,.138,.025],[.208,-.098,.182,.078],
      [.381,-.175,.143,.091],[.538,-.15,.098,.065],[.626,-.097,.081,.032]]
    if(!fine)sections.push([.753,-.024,.04,-.014])
    strip(sections.map(([x,a,b,y])=>[[s*x,y,a],[s*x,y+.037,a+.36*(b-a)],[s*x,y-.015,b]]))
    if(fine)for(let j=0;j<6;j++){
      const z=-.095+j*.032, x=.76-.006*(j-2)**2
      strip([[[s*.56,.061,z-.025],[s*.56,.048,z+.028]],
        [[s*.66,.021,z-.019],[s*.66,.013,z+.017]],
        [[s*x,-.011,z+j*.006],[s*x,-.016,z+j*.006+.009]]])
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('edge',new T.Float32BufferAttribute(edge,1))
  g.setIndex(indices)
  return g
}

const vertexShader=`
uniform float tm;
uniform vec2 res;
attribute float edge;
varying vec3 w;
mat2 bend(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
void main(){
  float i=float(gl_InstanceID), seed=i*2.39;
  float rhythm=tm*(.91+.043*i)+seed;
  float activeBeat=smoothstep(-.64,.29,sin(rhythm)+.42*cos(tm*.63+seed));
  float beat=tm*(19.7+1.53*sin(seed))+.65*sin(rhythm)+seed;
  float bank=.18*sin(tm*.63+seed)+.085*sin(.35*tm+i);
  vec3 p=position;
  float span=abs(p.x), s=sign(p.x);
  if(span>.097){
    float wrist=activeBeat*.53*sin(beat-1.53)*smoothstep(.28,.51,span);
    float shoulder=.139+.71*activeBeat*sin(beat);
    p.y+=.065*sin(span*4.75);
    p.z+=smoothstep(.38,.78,span)*(.044+.054*cos(beat)*activeBeat);
    p.y+=.012*smoothstep(.58,.73,span)*sin(beat+position.z*13.);
    vec2 joint=vec2(s*.38,.085);
    p.xy=joint+bend(s*wrist)*(p.xy-joint);
    p.xy=vec2(s*.06,0.)+bend(s*shoulder)*(p.xy-vec2(s*.06,0.));
  }
  p.xy=bend(bank)*p.xy;
  p.xz=bend(.13*sin(rhythm*.58))*p.xz;
  p=(instanceMatrix*vec4(p,1.)).xyz;
  p+=vec3(.23*sin(.47*tm+seed),.32*sin(.76*tm+seed)+.041*activeBeat*cos(beat),
    .34*sin(.65*tm+i*.56));
  w=(modelMatrix*vec4(p,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  // Keep very thin flight feathers from falling between pixel centres.
  float coverage=mix(1.95,.48,smoothstep(80.,230.,gl_Position.w));
  gl_Position.y+=edge*coverage*gl_Position.w/res.y;
}`
const fragmentShader=common+`
varying vec3 w;
void main(){
  vec3 n=normalize(cross(dFdx(w),dFdy(w)));
  float sun=sunlit(w);
  vec3 c=skyRatio*vec3(.012,.016,.026)*(.7+.38*n.y);
  c+=sunTint*vec3(.094,.122,.144)*sun*max(0.,dot(n,solar));
  gl_FragColor=vec4(c,1.);
}`

export function valleyFlock(scene,U){
  const material=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms:U,side:T.DoubleSide})
  const near=raven(true),far=raven(false)
  // Lateral separation, height and fore/aft offset in the local flight frame.
  const offsets=[[-7.12,-2.4,-1.5],[-5.30,-1.68,-1],[-3.18,-.22,-.67],
    [-1.47,-1.48,-.48],[.35,-.52,.1],[2.25,.73,.4],[4.27,1.36,.61],[6.74,2.34,1.04]]
  const flock=new T.InstancedMesh(near,material,offsets.length)
  const matrix=new T.Matrix4()
  offsets.forEach(([x,y,z],i)=>{
    const size=.94+.06*Math.sin(i*4.32)
    flock.setMatrixAt(i,matrix.makeScale(size,size,size).setPosition(x,y,z))
  })
  flock.boundingSphere=new T.Sphere(new T.Vector3(),11)
  flock.name='Valley ravens'
  scene.add(flock)
  return (t,camera)=>{
    // A long circuit over the fjord. Independent winds vary the timing and
    // altitude of each pass without a reset or a wrap at the edge of the view.
    const angle=.061*t-.126*Math.sin(.087*t)-.068*Math.sin(.144*t)
    const s=Math.sin(angle), c=Math.cos(angle)
    flock.position.set(-23.9-78*s-49*(1-c)+4*Math.sin(.111*t),
      23.6+13*(1-c)+10*s+3*Math.sin(.157*t)+1.6*Math.sin(.39*t),
      -70-125*(1-c)-88*s+5*Math.sin(.097*t))
    flock.rotation.y=Math.atan2(78*c+49*s,88*c+125*s)
    const distance=flock.position.distanceToSquared(camera.position)
    if(distance>170**2)flock.geometry=far
    else if(distance<153**2)flock.geometry=near
  }
}
