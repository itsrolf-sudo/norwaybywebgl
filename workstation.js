import * as T from 'three'
import { U, near, scene } from './main.js'
import { desk, coffee, chair, swivel, sling, display, macScale, keys } from './office.js'
import { world, cabinFrame } from './geo.js'

// Capture the room once from the glass, then project into that view as
// the player moves. No second scene render during play.
export function workstation(renderer, target, wallpaper) {
  const pos = ([x, y, z]) => world(desk[0] + x, y, desk[2] + z)
  const probe = new T.PerspectiveCamera(116, 2, 0.035, 9)
  probe.position.copy(pos(display))
  probe.quaternion.setFromRotationMatrix(cabinFrame)
  probe.rotateX(-0.093)
  probe.translateZ(0.01385 * macScale)
  probe.rotateY(Math.PI)
  const prev = renderer.getRenderTarget(),
    eye = U.eye.value
  U.eye.value = probe.position
  renderer.setRenderTarget(target)
  renderer.render(near, probe)
  renderer.setRenderTarget(prev)
  U.eye.value = eye

  const vertexShader = `
    varying vec2 st;
    varying vec3 look;
    void main(){
      st=uv;
      vec4 wp=modelMatrix*vec4(position,1.);
      look=(cameraPosition-wp.xyz)*mat3(modelMatrix);
      gl_Position=projectionMatrix*viewMatrix*wp;
    }`
  const glass = new T.ShaderMaterial({
    uniforms: { wallpaper: { value: wallpaper }, reflection: { value: target.texture } },
    vertexShader,
    fragmentShader: `
      varying vec2 st;
      varying vec3 look;
      uniform sampler2D wallpaper,reflection;
      void main(){
        vec3 dir=normalize(look);
        vec2 ray=(st-.5)*vec2(.384,.216)-dir.xy/max(.01,dir.z);
        vec2 p=.5+vec2(.156,.312)*ray;
        vec2 edge=min(p,1.-p);
        float fade=smoothstep(0.,.09,min(edge.x,edge.y));
        vec3 reflected=textureLod(reflection,p,1.).rgb;
        vec3 rgb=texture(wallpaper,vec2(st.x,1.-st.y)).rgb;
        float border=min(min(st.x,1.-st.x)*1.778,min(st.y,1.-st.y));
        rgb*=.91+.09*smoothstep(0.,.009,border);
        float f=pow(1.-max(0.,dir.z),4.);
        gl_FragColor=vec4(pow(rgb,vec3(2.3))*1.12*(1.-f*.6)+fade*(.084+.41*f)*reflected/(1.+reflected*.55),1.);
      }`,
  })
  const screen = new T.Mesh(new T.PlaneGeometry(0.612, 0.34425), glass)
  screen.scale.setScalar(macScale)
  screen.position.copy(probe.position)
  screen.quaternion.copy(probe.quaternion)
  screen.rotateY(Math.PI)
  scene.add(screen)

  // Filter the warp and weft to their mean opacity below pixel scale.
  const weave = new T.ShaderMaterial({
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
    forceSinglePass: true,
    vertexShader,
    fragmentShader: `
      varying vec2 st;
      varying vec3 look;
      void main(){
        vec2 p=st*vec2(124.,88.);
        vec2 waves=cos(6.283185*p)*(1.-smoothstep(vec2(.24),vec2(.82),fwidth(p)));
        float edge=pow(1.-abs(normalize(look).z),3.);
        float band=.5+.5*cos(st.y*50.);
        float opacity=clamp(.55+.41*waves.x+.22*waves.y+.18*edge+.055*band,.08,.98);
        vec3 tint=mix(vec3(.014,.013,.016),vec3(.093,.061,.047),st.y*st.y);
        gl_FragColor=vec4(tint*(1.+.48*waves.x+.24*waves.y)+.045*edge,opacity);
      }`,
  })
  for (const back of [false, true]) {
    const geo = new T.PlaneGeometry(1, 1, 24, 24),
      p = geo.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = sling(back, 2 * p.getX(i), 2 * p.getY(i))
      p.setXYZ(i, v.x, v.y, v.z)
    }
    const panel = new T.Mesh(geo, weave)
    panel.position.copy(world(...chair))
    panel.quaternion.setFromRotationMatrix(cabinFrame)
    panel.rotateY(swivel)
    scene.add(panel)
  }
  // Cull fine details that fall below a pixel outside the suite.
  function detail(mesh, range) {
    const lod = new T.LOD()
    lod.position.copy(mesh.position)
    mesh.position.set(0, 0, 0)
    lod.addLevel(mesh, 0)
    lod.addLevel(new T.Group(), range)
    scene.add(lod)
  }
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 384
  const ctx = sheet.getContext('2d')
  ctx.font = 'bold 17px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = 'white'
  for (const [x, z, , text] of keys()) ctx.fillText(text, 512 + x * 3200, 192 + z * 3200)
  const legends = new T.CanvasTexture(sheet)
  legends.anisotropy = 4
  const ink = new T.Mesh(
    new T.PlaneGeometry(0.32, 0.12),
    new T.MeshBasicMaterial({
      map: legends,
      transparent: true,
      color: 0x211e1b,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    }),
  )
  ink.position.copy(pos([-0.123, 0.77805, 0.158]))
  ink.quaternion.setFromRotationMatrix(cabinFrame)
  ink.rotateX(-Math.PI / 2)
  detail(ink, 2.5)

  const vapor = new T.ShaderMaterial({
    uniforms: { tm: U.tm },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      varying vec2 st;
      void main(){
        st=uv;
        vec4 view=modelViewMatrix*vec4(0.,0.,0.,1.);
        view.xy+=position.xy;
        gl_Position=projectionMatrix*view;
      }`,
    fragmentShader: `
      varying vec2 st;
      uniform float tm;
      void main(){
        float v=st.y,t=v*9.-tm*2.3;
        float x=st.x-.5-.12*v*sin(t)-.07*sin(4.*v+tm);
        float d=x+.06*sin(t*1.65);
        float fog=exp(-x*x*62.)+.77*exp(-d*d*294.);
        gl_FragColor=vec4(1.,.87,.75,.124*fog*(1.-v)*smoothstep(.0,.085,v)*(.68+.32*cos(t)));
      }`,
  })
  const steam = new T.Mesh(new T.PlaneGeometry(0.172, 0.236), vapor)
  steam.position.copy(pos(coffee))
  steam.position.y += 0.24
  detail(steam, 4.2)
}
