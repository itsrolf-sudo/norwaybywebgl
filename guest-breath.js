import * as T from 'three'

// One short puff per exhalation. Release it in world space so a head turn
// doesn't drag already expelled moisture around with the face.
export function guestBreath(scene,sky) {
  const geometry=new T.BufferGeometry()
  const seed=[]
  for(let i=0;i<10;i++)seed.push(i/10,Math.sin(i*7.4),Math.cos(i*3.53))
  geometry.setAttribute('position',new T.Float32BufferAttribute(seed,3))
  const age={value:0},direction={value:new T.Vector3()}
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{age,direction,sky},
    vertexShader:`
      uniform float age;
      uniform vec3 direction;
      varying float density;
      void main(){
        float t=clamp((age-.36*position.x)/1.08,0.,1.);
        vec3 offset=direction*t*(1.-.53*t)+vec3(.125,.115,.046)*t*t;
        offset.xy+=position.yz*t*.061;
        vec4 v=modelViewMatrix*vec4(offset,1.);
        gl_Position=projectionMatrix*v;
        gl_PointSize=clamp((.039+.31*t)*projectionMatrix[1][1]*420./max(.1,-v.z),1.,135.);
        density=.066*smoothstep(0.,.13,t)*(1.-smoothstep(.21,1.,t));
      }`,
    fragmentShader:`
      uniform vec3 sky;
      varying float density;
      void main(){
        vec2 q=2.*gl_PointCoord-1.;
        float k=max(0.,1.-dot(q,q));
        gl_FragColor=vec4(mix(vec3(.38,.42,.51),vec3(.9,.83,.78),clamp(sky.r,0.,1.)),density*k*k);
      }`
  })
  const puff=new T.Points(geometry,material)
  puff.visible=false
  puff.frustumCulled=false
  scene.add(puff)
  let cycle=-1
  return (g,phase,period,visible)=>{
    const id=Math.floor(phase)
    age.value=(phase-id)*period
    puff.visible=visible && age.value<1.44
    if(!puff.visible){cycle=-1;return}
    if(cycle===id)return
    cycle=id
    g.head.localToWorld(puff.position.copy(g.lipPoint))
    direction.value.set(0,0,.57+.49*g.speed).applyQuaternion(g.body.getWorldQuaternion(new T.Quaternion()))
  }
}
