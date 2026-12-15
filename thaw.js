import * as T from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { scene, mat } from './main.js'
import { cabinFrame, fbm, noise, sm } from './geo.js'
import { common } from './shaders.js'

// Signed distance to the thaw line in metres. The broad shape is sampled
// once. Grain, broken ice and the water film resolve at fragment scale.
function field(x,z,step) {
  const ridge = fbm(x*1.73,z*2.64,4)
  const grain = fbm(z*9,x*7,3)
  let d
  if(step>=0){
    const edge = Math.abs(x-3.8)
    const back = z-(4.131+step*.379)
    d = Math.max(edge-1.4+.65*ridge+.19*grain+.12*Math.sin(step*2.3+x*1.2)-.49*back,
      -.093+.36*ridge+.105*grain-.27*back,
      -.183-back+.083*ridge)
  } else {
    const border=Math.min(x+9.34,6.17-x,3.91-z+.39*sm(1.8,2.4,x)*sm(5.74,5.36,x))
    const wind=fbm(.87*x+8,1.53*z,4)
    const traffic=.1*sm(1.35,.15,Math.abs(x-3.7))
    const seam=Math.abs((z-3.8075)/.184-Math.round((z-3.8075)/.184))
    d=Math.max(.204-border+.53*wind+.19*ridge,
      .43*ridge+.255*wind-.108-.068*Math.max(0,2.95-z)-traffic,
      .096+.32*wind+.13*ridge-z)
    d+=.089*grain+.029*sm(.28,.5,seam)
    d-=.38*sm(1.63,.79,Math.hypot(x+5,z-2.68))
  }
  return d
}

function surface(x0,x1,z0,z1,y,step) {
  const nx=Math.ceil((x1-x0)/.051), nz=Math.ceil((z1-z0)/.039)
  const positions=[], depths=[], indices=[], ids=new Map()
  const grid=new Float32Array((nx+1)*(nz+1))
  const dx=(x1-x0)/nx,dz=(z1-z0)/nz
  for(let j=0;j<=nz;j++) for(let i=0;i<=nx;i++)
    grid[j*(nx+1)+i]=field(x0+i*dx,z0+j*dz,step)
  function vertex(k){
    if(ids.has(k))return ids.get(k)
    const x=x0+dx*(k%(nx+1)),z=z0+dz*Math.floor(k/(nx+1))
    const edge=Math.min(x-x0,x1-x,z-z0,z1-z)
    const d=Math.min(grid[k],edge*2.2-.029+.106*fbm(x*4,z*6,3))
    const depth=(.036*sm(-.014,.063,d)+.073*sm(.025,.31,d))*(.67+.64*noise(13*x,14*z))
    ids.set(k,depths.length)
    positions.push(x,y+.0014+depth,z)
    depths.push(d)
    return depths.length-1
  }
  for(let j=0;j<nz;j++) for(let i=0;i<nx;i++){
    const a=j*(nx+1)+i,b=a+nx+1
    if(Math.max(grid[a],grid[a+1],grid[b],grid[b+1])<-.114)continue
    indices.push(vertex(a),vertex(b),vertex(a+1),vertex(a+1),vertex(b),vertex(b+1))
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  g.setAttribute('thaw',new T.Float32BufferAttribute(depths,1))
  g.setIndex(indices)
  g.computeVertexNormals()
  g.applyMatrix4(cabinFrame)
  return g
}

export function terraceSnow(){
  const material=mat(`
    attribute float thaw;
    varying vec3 w,N;
    varying float level;
    void main(){
      level=thaw; w=position; N=normal;
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
    }`,common+`
    uniform sampler2D powder,schist;
    uniform float fire1;
    varying vec3 w,N;
    varying float level;
    void main(){
      vec3 delta=w-vec3(6.32,0.,-19.6);
      vec2 p=mat2(.924909,-.380188,.380188,.924909)*delta.xz;
      vec3 g=texture(powder,p*.96).rgb;
      vec3 fine=texture(powder,p*4.78).rgb;
      vec3 ice=texture(schist,p*2.67).rgb;
      float seam=abs(fract((p.y-3.8075)/.184)-.5);
      float channel=1.-smoothstep(.0,.061,seam);
      float d=level+.032*(g.b-.48)+.015*(fine.b-.48)+.032*(ice.b-.5);
      if(p.y<3.91)d+=channel*.012;
      float wet=smoothstep(-.082,-.046,d+.029*(ice.b-.5));
      if(wet<.01)discard;
      float crust=smoothstep(-.009,.014,d);
      float snow=smoothstep(.0,.062,d);
      vec3 v=normalize(eye-w);
      vec2 bump=(g.rg-.5)*.42+(fine.rg-.5)*.37+(ice.rg-.5)*.24;
      vec3 n=normalize(mix(vec3(0,1,0),N,crust)+vec3(bump.x,0.,bump.y)*mix(.09,1.,crust));
      float occ=lightAt(w+vec3(0.,.025,0.))*(.17+.83*sunlit(w));
      float facing=sat(dot(n,solar));
      float back=pow(sat(dot(-v,solar)),4.);
      vec3 light=cold*(.66+.56*n.y)+sunTint*occ*(3.15*facing+.29*back+.09);
      vec2 fire=p-vec2(-5.,2.68);
      float warmth=fire1*(1.+.08*sin(11.*tm)+.045*sin(23.*tm))/(.74+dot(fire,fire));
      if(p.y>3.97){
        vec2 side=vec2(abs(p.x-3.8)-1.42,p.y-4.409);
        side.y-=.758*clamp(round(side.y/.758),0.,2.);
        warmth+=.043/(.046+dot(side,side));
      }
      light+=vec3(1.,.43,.142)*warmth;
      float rough=mix(.105,.59,snow)+.109*(g.b-.5);
      vec3 r=reflect(-v,n);
      vec3 sky=skyRatio*textureLod(envMapLocal,r,rough*6.).rgb;
      float fres=.034+.86*pow(1.-sat(dot(v,n)),4.);
      float spec=pow(sat(dot(r,solar)),mix(330.,24.,rough))*occ;
      float crystals=smoothstep(.61,.84,fine.b)*smoothstep(.42,.70,g.b);
      vec3 frost=light*mix(vec3(.46,.56,.69),vec3(.95,.97,1.),snow);
      frost*=.78+.36*g.b+.39*(fine.b-.5)+.17*(ice.b-.5);
      frost+=sunTint*(spec*.48+crystals*(.23+occ*2.2)*(.35+facing));
      float rim=1.-smoothstep(.0,.023,abs(d+.009));
      vec3 reflected=sky*(.12+fres)+sunTint*spec*2.1+vec3(.13,.068,.03)*warmth;
      vec3 film=vec3(.012,.009,.007)+reflected*(.74-.53*rim);
      vec3 slush=frost+reflected*(1.-snow)*.72;
      float alpha=wet*mix(.55+.35*rim,1.,crust);
      gl_FragColor=vec4(mix(film,slush,crust),alpha);
    }`,{transparent:true,depthWrite:false})
  function place(g){
    const mesh=new T.Mesh(g,material)
    mesh.renderOrder=-2
    scene.add(mesh)
  }
  place(surface(-9.35,6.17,.072,3.894,-.0015,-1))
  const stairs=[]
  for(let i=0;i<5;i++){
    const z=4.131+i*.379
    stairs.push(surface(2.14,5.46,z-.16,z+.201,.001-.156*(i+1),i))
  }
  place(mergeGeometries(stairs))
}
