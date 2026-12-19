import { crystal } from './crystal.js'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {cabinFrame} from './geo.js'
import {near,U,scene} from './main.js'

export const bottleNames = ['Lukas', 'Utne', 'Aga', 'Lofoten', 'Jølster']
export const eveningWine = [125,750,0,0,0]
export const bottles=[]
// Millimetres from the stair lining. Local +Z faces the dining table.
export function wineRack(){
  const parts=[], shapes=[]
  function add(g,color,r,row=-1){
    const c=new T.Color(color), uv=g.attributes.uv, data=[]
    for(let i=0;i<uv.count;i++){
      data.push(c.r,c.g,c.b,r)
      if(row>=0) uv.setXY(i,uv.getY(i),(.01+.98*uv.getX(i)+row)/5)
      else uv.setXY(i,-1,0)
    }
    g.setAttribute('finish',new T.Float32BufferAttribute(data,4))
    parts.push(g.index?g.toNonIndexed():g)
  }
  const steel=0x9d8975
  function bar(x,y,z,w,h,d,c=steel,b=1){
    add(new RoundedBoxGeometry(w,h,d,1,b).translate(x,y,z),c,.33)
  }
  for(const x of [-143,119]){
    bar(x,0,5,23,610,11)
    for(const y of [-286,286]){
      add(new T.SphereGeometry(5.8,14,8).scale(1,1,.43).translate(x,y,10),steel,.22)
      for(const a of [.3,1.871])add(new T.BoxGeometry(6,1.35,.55).rotateZ(a).translate(x,y,12.45),0x37291e,.7)
    }
  }
  for(let i=0;i<bottleNames.length;i++){
    const y=220-i*110, z=55
    {
      function turn(profile,c,r,row=-1){
        const label=row>=0
        const g=new T.LatheGeometry(profile.map(([x,radius])=>new T.Vector2(radius,x)),label?18:32,label?-1.04:0,label?2.08:Math.PI*2)
        add(g.rotateZ(-Math.PI/2).translate(0,y,z),c,r,row)
      }
      const first=parts.length
      const shoulder=i===0?22:48
      turn([[-130,0],[-139,21],[-141,31],[-140,37],[-137,40],[-131,41],[shoulder,41],[shoulder+10,40],[shoulder+20,36],[84,19],[92,16],[103,15],[154,15],[154,0]],0x19180f,.115)
      turn([[-98,41.45],[12,41.45]],0xffffff,.81,i)
      const foil=[0x96232a,0x831524,0xd1a153,0x29272a,0xd9c6b8][i]
      turn([[109,15],[109,16],[141,16],[142,16.9],[148,17],[150,16],[157,16],[159,14],[159,0]],foil,.29)
      turn([[143,17.1],[144,17.1]],i===3?0x555052:0xe6c797,.25)
      shapes.push(mergeGeometries(parts.splice(first)).translate(0,-y,-z).rotateZ(Math.PI/2).scale(.001,.001,.001))
    }
    bar(-143,y-44,55,12,10,96)
    bar(-21,y-44,102,255,10,10)
    bar(-21,y-44,16,255,10,10)
    for(const x of [-112,24])bar(x,y-44,56,13,6,83)
    bar(103,y-44,57,11,10,91)
    bar(103,y-31,55,11,27,7)
    // Open neck saddle allows the bottle to lift out toward the aisle.
    add(new T.TorusGeometry(18,2,6,16,Math.PI).rotateZ(Math.PI).rotateY(Math.PI/2).translate(103,y,z),steel,.28)
    bar(113,y-44,11,25,10,10)
  }
  const g=mergeGeometries(parts)
  const mat=new T.ShaderMaterial({
    uniforms:{sky:U.skyRatio,probe:U.envMapLocal,fill:{value:-1},labels:U.wine,grain:U.schist,rooms:U.roomLights,hearth:U.fire2,clock:U.tm},
    vertexShader:`
    attribute vec4 finish;
    varying vec4 tint;
    varying vec3 N,V,P,W,WN;
    varying float height;
    varying vec2 st;
    void main(){
      height=dot(vec3(modelMatrix[0].y,modelMatrix[1].y,modelMatrix[2].y),position)/length(modelMatrix[1].xyz);
      P=position; N=normal; tint=finish; st=uv;
      vec4 w=modelMatrix*vec4(position,1.);
      W=w.xyz; WN=normalize(mat3(modelMatrix)*normal);
      V=(cameraPosition-w.xyz)*mat3(modelMatrix);
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
    fragmentShader:`
    ${crystal}
    uniform samplerCube probe;
    uniform vec3 sky;
    uniform sampler2D labels,grain;
    uniform vec2 rooms;
    uniform float hearth,clock,fill;
    varying vec4 tint;
    varying vec3 N,V,P,W,WN;
    varying float height;
    varying vec2 st;
    void main(){
      float r=tint.a;
      // Bottle-local texture coordinates are in millimetres.
      // Only the rack uses the -1 sentinel. A low wine plane can be negative.
      bool bottle=fill>-.5;
      vec3 detail=bottle?P*1000.:P;
      if(bottle && P.y>.153 && r>.2 && length(P.xz)<.013)discard;
      vec3 tex=texture2D(grain,(detail.xy+detail.z*.4)*vec2(r>.32&&r<.35?.13:.028,.028)).rgb;
      vec3 n=normalize(N+vec3(tex.rg-.5,0.)*.09*r);
      vec3 v=normalize(V),h=reflect(-v,n);
      vec3 base=tint.rgb;
      if(st.x>=0.) base*=pow(texture2D(labels,st).rgb,vec3(2.2));
      float k=rooms.y,l=rooms.x;
      float fire=hearth*(1.+.08*sin(clock*12.));
      float key=max(dot(n,normalize(vec3(-.45,.8,.65))),0.);
      vec3 light=vec3(.13,.14,.17)*sky+vec3(1.,.66,.41)*(.11*l+.045*fire+k*(.39+.68*key))+vec3(.32,.36,.41)*sky*key;
      float window=smoothstep(.82,.99,h.z)*(1.-smoothstep(.015,.09,abs(h.y-.22)));
      float glint=pow(max(0.,dot(h,normalize(vec3(-.36,.72,.59)))),100.);
      float rim=pow(1.-clamp(dot(v,n),0.,1.),4.);
      vec3 gloss=sky*vec3(.85,.92,1.)*(window*.69+.14*rim+.016*max(h.y,0.))+vec3(1.,.7,.42)*k*(glint+.032*max(h.y,0.));
      if(r>.30 && r<.35){
        float band=pow(max(0.,cos(h.x*8.+h.y*5.)),12.);
        base*=.62+.24*tex.b+.28*band;
        gloss+=vec3(1.,.82,.59)*(.2+.8*k)*band;
      }
      float ao=smoothstep(0.,48.,P.z)*.55+.45;
      if(bottle){
        ao=.98;
        if(r<.13){
          vec3 view=normalize(cameraPosition-W),normalW=normalize(WN);
          vec3 ray=reflect(-view,normalW);
          float F=glassF(dot(view,normalW));
          vec3 reflected=sky*textureCube(probe,ray).rgb+cabinReflection(W,ray,rooms,sky,clock);
          gloss=reflected*F+.31*gloss;
          float wet=1.-smoothstep(fill-.004,fill+.004,height);
          base=mix(vec3(.013,.017,.008),vec3(.023,.00045,.002),wet);
          base.r+=.04*exp(-abs(height-fill)*600.);
          vec3 through=textureCube(probe,refract(-view,normalW,1./1.52)).rgb*sky;
          base+=through*mix(vec3(.064,.083,.022),vec3(.039,.001,.003),wet);
          if(P.y>.153)base*=.12;
        }
      }
      gl_FragColor=vec4(ao*(base*light*(.94+.12*tex.b)+gloss*(1.-r)*(1.-r)),1.);
    }`
  })
  const mesh=new T.Mesh(g,mat)
  mesh.name='Dining room • Norwegian wine rack'
  mesh.applyMatrix4(cabinFrame.clone().multiply(new T.Matrix4().makeRotationY(-Math.PI/2).setPosition(-4.534,1.52,-5.32)))
  mesh.scale.setScalar(.001)
  near.add(mesh)
  mesh.updateMatrix()
  shapes.forEach((shape,i)=>{
    const material=new T.ShaderMaterial({vertexShader:mat.vertexShader,fragmentShader:mat.fragmentShader})
    material.uniforms={...mat.uniforms,fill:{value:.086}}
    const bottle=new T.Mesh(shape,material)
    bottle.name='Wine bottle '+(i+1)
    bottle.position.set(0,220-i*110,55).applyMatrix4(mesh.matrix)
    bottle.quaternion.copy(mesh.quaternion).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),-Math.PI/2))
    bottle.visible=eveningWine[i]>0
    bottles.push(bottle)
    scene.add(bottle)
  })
}
