import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { camera, gl, scene, V, U } from './main.js'
import { world, clamp, rounds } from './geo.js'
import { ground } from './land.js'
import { cabinSkin } from './companion.js'

// Interpolate the same triangles as land.groundMesh, including the nonuniform grid.
function interval(x) {
  const span = (i) => i * (0.105 + 0.000057 * i * i)
  let i = -133
  while (i < 132 && span(i + 1) < x) i++
  const a = span(i),
    b = span(i + 1)
  return [a, b, (x - a) / (b - a)]
}
function snow(x, z) {
  const [a, b, u] = interval(x),
    [c, d, v] = interval(z + 10)
  return (
    ground(b, c - 10) * Math.min(u, 1 - v) +
    ground(a, d - 10) * Math.min(v, 1 - u) +
    (u + v < 1 ? ground(a, c - 10) * (1 - u - v) : ground(b, d - 10) * (u + v - 1))
  )
}
const feet = [
  [0.089, 0.277],
  [0.139, -0.628],
  [-0.084, 0.339],
  [-0.145, -0.429],
]
function grounding(model) {
  const base = model.position
  const plane = new T.PlaneGeometry(1.48, 2.56, 32, 52).rotateX(-Math.PI / 2)
  const pos = plane.attributes.position,
    colors = []
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i)
    const q = model.localToWorld(V(x, 0, z))
    pos.setXYZ(i, q.x, snow(q.x, q.z) + 0.01, q.z)
    let alpha = 0.32 * Math.exp(-x * x * 10 - z * z * 2.7)
    for (const [fx, fz] of feet) {
      const r = ((x - fx) / 0.058) ** 2 + ((z - fz) / 0.091) ** 2
      alpha += 0.48 * Math.exp(-r) + 0.12 * Math.exp(-r * 0.22)
    }
    colors.push(0.06, 0.046, 0.065, alpha)
  }
  plane.setAttribute('color', new T.Float32BufferAttribute(colors, 4))
  const shadow = new T.Mesh(
    plane,
    new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }),
  )
  scene.add(shadow)
  const heights = feet.map(([x, z]) => {
    const p = model.localToWorld(V(x, 0, z))
    return snow(p.x, p.z)
  })
  base.y = heights.reduce((a, b) => a + b) / 4 - 0.032
  return { shadow, offsets: new T.Vector4(...heights.map((y) => (y - base.y - 0.032) / model.scale.x)) }
}
function vapor() {
  const g = new T.BufferGeometry()
  g.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      Array.from({ length: 36 }, (_, i) => (i % 3 === 0 ? i / 36 : Math.random() - 0.5)),
      3,
    ),
  )
  const phase = { value: 0 }
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { phase },
    vertexShader: `uniform float phase;varying float opacity;
 void main(){
 float a=(phase-position.x*.22)/.39;
 float t=clamp(a,0.,1.);
 vec3 p=vec3(.46*t*t,-.12*sin(t*3.14)+.18*t,.16*t);
 p.yz+=position.yz*t*.29;
 vec4 v=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*v;
 gl_PointSize=clamp((.08+.48*t)*projectionMatrix[1][1]*430./max(.1,-v.z),1.,160.);
 opacity=.085*smoothstep(0.,.14,t)*(1.-smoothstep(.18,1.,t));
 }`,
    fragmentShader: `varying float opacity;void main(){vec2 q=gl_PointCoord*2.-1.;float k=max(0.,1.-dot(q,q));gl_FragColor=vec4(.84,.79,.82,opacity*k*k);}`,
  })
  const points = new T.Points(g, material)
  points.frustumCulled = false
  scene.add(points)
  return { points, phase }
}
export async function mountDeer() {
  const manager = new T.LoadingManager().setURLModifier((url) => resources[url] || url)
  const basis = new KTX2Loader(manager).setWorkerLimit(1).detectSupport(gl)
  const loader = new GLTFLoader(manager).setMeshoptDecoder(MeshoptDecoder).setKTX2Loader(basis)
  const [{ scene: model }, data] = await Promise.all([
    loader.loadAsync('deer.glb'),
    fetch(resources['deer.lod']).then((r) => r.arrayBuffer()),
  ]).finally(() => basis.dispose())
  const mesh = model.getObjectByProperty('isSkinnedMesh', true)
  const high = mesh.geometry,
    low = new T.BufferGeometry()
  for (const [name, attr] of Object.entries(high.attributes)) low.setAttribute(name, attr)
  low.setIndex(new T.BufferAttribute(new Uint16Array(data), 1))
  mesh.frustumCulled = false
  model.position.copy(world(0.32, 0, -24.6))
  model.rotation.y = -0.39 - 0.86
  model.scale.setScalar(0.96 * 1.15)
  scene.add(model)
  const collider={x:model.position.x,z:model.position.z,r:.45*1.15}
  rounds.push(collider)
  let hidden=false
  const { shadow, offsets } = grounding(model)
  const { points, phase } = vapor()
  const face = new T.Vector3()
  const mat = mesh.material
  mat.metalness = 0
  mat.normalScale.multiplyScalar(0.5)
  // Winter skylight and snow bounce replace the cabin's unshadowed key.
  cabinSkin(
    mat,
    `vec3 nw=inverseTransformDirection(normal,viewMatrix);
       vec3 sky=mix(vec3(.22,.20,.25),vec3(.19,.24,.38),nw.y*.5+.5);
       float ndl=max(0.,dot(nw,solar));
       float rim=pow(1.-abs(dot(normal,normalize(vViewPosition))),3.);
       outgoingLight=diffuseColor.rgb*(sky*skyRatio+3.36*sunTint*sun*(ndl+.15*rim))
         +skyRatio*reflectedLight.indirectSpecular;`,
  )
  const shade = mat.onBeforeCompile
  mat.onBeforeCompile = (s) => {
    shade(s)
    deform(s)
  }
  function deform(s) {
    s.uniforms.expression = { value: face }
    s.uniforms.heights = { value: offsets }
    s.vertexShader =
      'uniform vec3 expression;uniform vec4 heights;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
    #include <begin_vertex>
    // Rest-space masks on the quantized skinned mesh, before bone transforms.
    float unit=.000115960967;
    vec3 p=position*unit+vec3(-.30605,.000036,-.761938);
    float h=p.x>0.?(p.z>0.?heights.x:heights.y):(p.z>0.?heights.z:heights.w);
    transformed.y+=h*(1.-smoothstep(.06,.64,p.y))/unit;
    float lid=1.-smoothstep(.65,1.2,length((vec3(abs(p.x),p.yz)-vec3(.083,1.415,p.x>0.?.56:.586))/vec3(.032,.026,.043)));
    transformed.y-=lid*expression.x*(p.y-1.415)/unit;
    float ear=smoothstep(.10,.23,abs(p.x))*smoothstep(1.38,1.46,p.y)*(1.-smoothstep(1.49,1.55,p.y))*smoothstep(.31,.40,p.z);
    transformed.yz+=vec2(.032,-.055)*ear*(p.x>0.?expression.y:expression.z)/unit;
   `,
      )
  }
  const bones = ['Neck', 'Neck1', 'Head', 'Spine3', 'Jaw'].map((n) => model.getObjectByName(n))
  const original = bones.map((b) => b.quaternion.clone())
  const [neck, upper, head, chest, jaw] = bones
  const nose = head.worldToLocal(model.localToWorld(V(0, 1.29, 0.755)))
  const center = model.position.clone()
  center.y += 0.94 * 1.15
  const sphere = new T.Sphere(center, 1.4 * 1.15),
    frustum = new T.Frustum(),
    clip = new T.Matrix4()
  const tile=wildlifeShadow(model,mesh,low,center,1.6,deform)
  let castTime=-Infinity
  let last = -10,
    blink = 3,
    twitch = 4,
    side = 1,
    look = 6
  return (t, trollSpawned=false) => {
    if (hidden !== trollSpawned) {
      hidden=trollSpawned
      if (hidden) {
        model.visible=shadow.visible=points.visible=false
        const index=rounds.indexOf(collider)
        if(index>=0)rounds.splice(index,1)
        // Reject the cached depth tile even when the deer was off camera.
        U.stagMatrix.value.makeScale(0,0,0).setPosition(10,0,0)
      } else {
        rounds.push(collider)
        last=Infinity
      }
    }
    if(hidden)return
    if (t < last) { last=castTime=-Infinity; blink=3; twitch=4; side=1; look=6 }
    const d = camera.position.distanceTo(center)
    camera.updateMatrixWorld()
    const visible =
      d < 38 &&
      frustum
        .setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
        .intersectsSphere(sphere)
    model.visible = shadow.visible = visible
    if (!visible) {
      points.visible = false
      return
    }
    if (t - last < (d > 13 ? 0.1 : 0.032)) return
    last = t
    mesh.geometry = d > 12 ? low : high
    if (t > blink + 0.22) blink = t + 2 + Math.random() * 6
    if (t > twitch + 0.5) {
      twitch = t + 2 + Math.random() * 5
      side = Math.random() < 0.5 ? 1 : -1
    }
    if (t > look + 6) look = t + 6 + Math.random() * 10
    const flick =
      Math.sin(clamp((t - twitch) / 0.46) * Math.PI * 2) * Math.sin(clamp((t - twitch) / 0.46) * Math.PI)
    face.set(Math.sin(clamp((t - blink) / 0.2) * Math.PI) ** 2, side > 0 ? flick : 0, side < 0 ? flick : 0)
    const wave = t * 0.302 + 0.038 * Math.sin(t * 0.94),
      breath = Math.sin(wave * Math.PI * 2)
    const gaze = T.MathUtils.smoothstep(t - look, 0, 1.6) * (1 - T.MathUtils.smoothstep(t - look, 3.8, 6))
    const yaw = 0.1 + 0.74 * gaze + 0.112 * Math.sin(t * 0.61) + 0.056 * Math.sin(t * 0.37)
    bones.forEach((b, i) => b.quaternion.copy(original[i]))
    function rotate(b, axis, angle) {
      const v = axis.applyQuaternion(b.parent.getWorldQuaternion(new T.Quaternion()).invert())
      b.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(v, angle))
    }
    rotate(neck, V(0, 1, 0), yaw * 0.34)
    rotate(upper, V(0, 1, 0), yaw * 0.32)
    rotate(head, V(0, 1, 0), yaw * 0.34)
    rotate(
      head,
      V(1, 0, 0)
        .applyQuaternion(model.quaternion)
        .applyAxisAngle(V(0, 1, 0), yaw),
      0.085 * Math.sin(t * 0.83) - 0.23 * gaze,
    )
    chest.scale.x = 1 + 0.012 * breath
    jaw.rotateX(0.012 * breath)
    phase.value = (wave + 0.75) % 1
    points.visible = d < 14 && phase.value < 0.61
    if (!U.mooseShade.value && t - castTime > (d < 14 ? 0.085 : 0.22)) {tile.cast();castTime=t}
    if (points.visible) head.localToWorld(points.position.copy(nose))
  }
}

export function wildlifeShadow(model,mesh,low,center,radius,deform,resolution=256){
  // Reuse the lower-detail skinned mesh for a tightly cropped sun depth map.
  const depth = new T.DepthTexture(resolution,resolution,T.UnsignedShortType)
  depth.compareFunction = T.LessEqualCompare
  depth.minFilter = depth.magFilter = T.LinearFilter
  const tile = new T.WebGLRenderTarget(resolution,resolution,{format:T.RedFormat,depthTexture:depth})
  const sunCam = new T.OrthographicCamera(-radius,radius,radius,-radius, 0.1, 28)
  sunCam.position.copy(center).addScaledVector(U.solar.value, 5)
  sunCam.lookAt(center)
  sunCam.updateMatrixWorld()
  const caster = new T.MeshDepthMaterial({ side: T.DoubleSide, colorWrite:false })
  if(deform)caster.onBeforeCompile = deform
  const castScene = new T.Scene()
  castScene.overrideMaterial = caster
  let previous=U.stagDepth.value
  function cast() {
    const prev = gl.getRenderTarget(),
      geometry = mesh.geometry
    sunCam.position.copy(center).addScaledVector(U.solar.value, 5)
    sunCam.lookAt(center)
    sunCam.updateMatrixWorld()
    castScene.add(model)
    mesh.geometry = low
    try {
      gl.setRenderTarget(tile)
      gl.render(castScene, sunCam)
      if(U.stagDepth.value!==depth)previous=U.stagDepth.value
      U.stagDepth.value = depth
      U.stagMatrix.value.multiplyMatrices(sunCam.projectionMatrix, sunCam.matrixWorldInverse)
    } finally {
      gl.setRenderTarget(prev)
      mesh.geometry = geometry
      scene.add(model)
    }
  }
  function clear(){
    if(U.stagDepth.value===depth){
      U.stagMatrix.value.makeScale(0,0,0).setPosition(10,0,0)
      U.stagDepth.value=previous
    }
  }
  return {cast,clear,dispose(){clear();tile.dispose();caster.dispose()}}
}
