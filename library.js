import {record,mountProps} from './props.js'
import { crystal } from './crystal.js'
import * as T from 'three'
import { Batch, cabinFrame } from './geo.js'
import { U, V, near, scene } from './main.js'
import { common } from './shaders.js'

const vertexShader = `
attribute vec4 surface;
varying vec4 a;
varying vec3 p,w,n;
varying vec2 st;
void main(){
 a=surface; p=position; st=uv; n=normal;
 w=(modelMatrix*vec4(p,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
}`
const fragmentShader =
  common +
  `
uniform sampler2D joinery,schist,printMask;
${crystal}
uniform float fire2;
uniform mat4 modelMatrix;
varying vec4 a;
varying vec3 p,w,n;
varying vec2 st;
void main(){
 vec3 N=normalize(n),base=a.rgb;
 int m=int(a.w+.5);
 float row=clamp(floor((p.y-.115)/.443333),0.,5.);
 float y=p.y-.1245-row*.443333;
 float ceiling=row==5.?.360:.3903;
 float side=min(p.x,1.687-p.x);
 float led=roomLights.x;
 float ao=.48+.52*smoothstep(.0,.1,min(side,p.z+.01));
 float rough=.55;
 vec2 uv=abs(N.y)>.65?p.xz:vec2(abs(N.x)>.65?p.z:p.x,p.y);
 if(m==1||m==2){
   vec2 g=(m==1?uv.yx:uv)*vec2(3.9,.62)+floor(p.y*2.26)*.43;
   vec3 grain=texture(joinery,g).rgb;
   base*=clamp(1.+1.62*(grain.b-.5)+.58*(texture(joinery,g*3.8).b-.5),.3,1.75);
   N=normalize(N+.17*vec3(grain.rg-.5,grain.r-grain.g));
   rough=.38+.23*grain.b;
   if(N.y>.7 && abs(y)<.006){
     vec2 pos=vec2(clamp(p.x/1.687,.001,.999),(row+clamp(p.z/.3,.01,.99))/6.);
     ao*=1.-.83*texture(printMask,vec2(pos.x,1.-pos.y*.1875)).r;
   }
 }else if(m==3){
   float ink=texture(printMask,st).r;
   base=mix(base,base.r<.26?vec3(.94,.87,.74):vec3(.006,.004,.003),smoothstep(.06,.61,ink));
 }else if(m==4){
   base*=.88+.12*sin((abs(N.y)>.5?p.x:p.y)*2560.+texture(schist,uv*5.).r*6.);
 }else if(m==5){
   vec3 grit=texture(schist,uv*6.).rgb;
   base*=.5+.93*grit.b;
   N=normalize(N+vec3(grit.rg-.5,0.)*.42);
   rough=.8;
 }else if(m==6){
   gl_FragColor=vec4(vec3(4.1,1.57,.36)*led+.021,1.);return;
 }
 if(m==0||m==3){
   base*=.92+.16*texture(schist,uv*8.).b;
   if(m==3)ao*=.72+.28*smoothstep(0.,.054,min(fract((2048.*(1.-st.y)-392.)/59.),1.-fract((2048.*(1.-st.y)-392.)/59.)));
 }
 if(m!=1&&m!=2)ao*=.62+.38*smoothstep(.0,.036,y);
 vec3 v=normalize(eye-w),wn=mat3(modelMatrix)*N,R=reflect(-v,wn);
 float sun=lightAt(w+wn*.021)*sunlit(w)*sat(dot(wn,solar));
 float fire=fire2*(.91+.09*sin(tm*6.1)+.04*sin(tm*13.))/(1.+p.x*p.x);
 float strip=exp(-6.4*length(vec2(p.z-.25,ceiling-y)));
 #ifdef MOVED_PROP
 vec2 roomXZ=mat2(.924909,-.380188,.380188,.924909)*(w.xz-vec2(6.32,-19.6));
   float powerHere=roomXZ.y< -10.||w.y>3.?1.:roomXZ.x< -4.6?roomLights.y:roomLights.x;
 strip=0.;led=powerHere;ao=1.;
 #endif
 vec3 L=skyRatio*vec3(.14,.16,.21)*(.62+.5*N.z)+vec3(1.,.54,.22)*led*(.21+.23*N.z+strip*(1.96+1.24*N.y));
 L+=vec3(.53,.155,.035)*fire*(1.-.67*N.x);
 vec3 c=base*(L*ao+sunTint*3.36*sun);
 float fres=pow(1.-sat(dot(v,wn)),4.);
 vec3 mirror=skyRatio*textureCube(envMapLocal,R).rgb;
 vec3 localR=R*mat3(modelMatrix);
 float line=pow(max(0.,localR.y),38.)+pow(max(0.,localR.x),80.);
 vec3 reflection=mirror*(.2+.8*smoothstep(-.2,.3,localR.z))
   +vec3(1.,.64,.32)*(line*led*2.+fire*.85*pow(max(0.,-localR.x),15.));
 // Reflect the dark rails, bright windows and linear LED in polished surfaces.
 float band=abs(localR.y-.45);
 float windowBand=smoothstep(.74,.8,abs(localR.x))*(1.-smoothstep(.93,.98,abs(localR.x)));
 vec3 studio=mirror*(.045+.82*windowBand)+vec3(1.,.73,.43)*led*
   (2.8*exp(-band*60.)+.8*smoothstep(.67,.91,localR.y)+.52*exp(-abs(localR.y+.46)*14.));
 if(m==7)c=base*(studio+.21*reflection+.034*L)*ao;
 else if(m==8){
   vec3 face=faceforward(normalize(wn),-v,wn);
   float F=glassF(dot(face,v));
   vec3 through=skyRatio*textureLod(envMapLocal,refract(-v,face,1./1.52),1.).rgb;
   vec3 glint=studio+.19*reflection+.11*L+.14*through+.28*cabinReflection(w,R,roomLights,skyRatio,tm);
   gl_FragColor=vec4(glint,min(1.,.052+.74*F+.24*line*led+.09*windowBand));return;
 }else c+=reflection*(.013+.12*fres)*(1.-rough)*ao;
 gl_FragColor=vec4(c,1.);
}`

export function designLibrary() {
  const b = new Batch(),
    glass = new Batch()
  b.uvShift = glass.uvShift = 0
  const box = b.box.bind(b),
    ball = b.ball.bind(b),
    rod = b.rod.bind(b)
  const pi = Math.PI,
    black = 0x232123,
    ivory = 0xeee3cf,
    stone = 0xe2c7a7,
    steel = 0xe6e4de,
    wood = 0x774830
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 2048
  const ctx = sheet.getContext('2d')
  ctx.fillStyle = 'black'
  ctx.fillRect(0, 0, 1024, 2048)
  let slot = 0,
    seed = 311
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const shelf = (i) => 0.1245 + (i * 2.66) / 6
  // Soft footprint masks occupy the top of the same atlas as the lettering.
  function contact(i, x, width, depth = 0.2, z = 0.155) {
    ctx.save()
    ctx.translate((x * 1024) / 1.687, i * 64 + (z * 64) / 0.3)
    ctx.scale(607, 213)
    ctx.fillStyle = 'white'
    for (let j = 0; j < 10; j++) {
      ctx.globalAlpha = 0.19
      let w = width + 0.007 * j,
        d = depth + 0.006 * j
      ctx.beginPath()
      ctx.roundRect(-w / 2, -d / 2, w, d, 0.006 + j * 0.002)
      ctx.fill()
    }
    ctx.restore()
  }
  function label(title, x, y, z, w, h, colour, vertical = false) {
    const l = (slot % 2) * 512,
      t = 392 + Math.floor(slot / 2) * 59
    if (t + 59 > sheet.height) throw Error('Library atlas overflow')
    ctx.fillStyle = 'white'
    ctx.textBaseline = 'middle'
    ctx.font = (slot % 3 ? 'bold ' : '') + (title.length > 14 ? 32 : 39) + 'px Arial'
    const clock = title === 'BRAUN' || /^\d/.test(title)
    if (clock) ctx.font = 'bold 52px Arial'
    const span = clock ? Math.ceil(ctx.measureText(title).width) + 8 : 504
    ctx.fillText(title, (clock ? 8 : 28) + l, t + 30, 445)
    if (title !== 'BRAUN' && !/^\d/.test(title)) {
      ctx.font = 'bold 10px Arial'
      ctx.fillText(String(slot + 1).padStart(2, '0'), l + 479, t + 30)
    }
    const g = new T.PlaneGeometry(w, h)
    const start = b.u.length
    b.put(g, x, y, z, 1, 1, 1, colour, 3, vertical ? [0, 0, -pi / 2] : null)
    for (let j = 0; j < 4; j++) {
      b.u[start + 2 * j] = (l + 4 + g.attributes.uv.getX(j) * span) / 1024
      b.u[start + 2 * j + 1] = 1 - (t + 59 - g.attributes.uv.getY(j) * 56) / 2048
    }
    slot++
  }
  box(0.8435, 1.39, -0.05, 1.687, 2.78, 0.1, 0x492d20, 2)
  for (const x of [-0.0325, 1.7195]) box(x, 1.39, 0.094, 0.065, 2.78, 0.412, wood, 2, null, 0.004)
  for (let i = 0; i <= 6; i++) {
    const top = i === 6,
      y = top ? 2.743 : shelf(i) - 0.0265
    box(
      0.8435,
      y,
      top ? 0.154 : 0.14925,
      1.687,
      top ? 0.072 : 0.053,
      top ? 0.308 : 0.2985,
      wood,
      1,
      null,
      0.003,
    )
    box(
      0.8435,
      top ? 2.706 : y - 0.025,
      top ? 0.253 : 0.25,
      1.687,
      top ? 0.015 : 0.012,
      top ? 0.017 : 0.026,
      ivory,
      6,
    )
    if (!top) box(0.8435, y, 0.3025, 1.687, 0.013, 0.008, 0x865531, 7, null, 0.001)
  }
  const palette = [black, ivory, 0xc4ad98, 0x57463c, 0xf4eadc, 0x998574, 0xeee3d8, 0x432e34, 0xcaa788]
  function books(i, x, width, titles, flat = false) {
    let y = shelf(i)
    const list = titles.split('|')
    const widths = list.map(() => 0.72 + rand() * 0.53),
      total = widths.reduce((a, b) => a + b)
    contact(i, flat ? x : x + width / 2, width)
    for (const [j, title] of list.entries()) {
      const w = flat ? width - j * 0.016 : (width * widths[j]) / total - 0.002
      const h = flat ? 0.041 + rand() * 0.014 : 0.265 + rand() * 0.076
      const cx = flat ? x + (rand() - 0.5) * 0.018 : x + w / 2,
        cy = y + h / 2
      const front = 0.259 - rand() * 0.023,
        d = 0.184 + 0.018 * rand(),
        z = front - d / 2
      const c = palette[(slot * 5 + i) % palette.length]
      const start=b.i.length
      box(cx, cy, z, w - 0.006, h - 0.006, d - 0.009, 0xd3bf9b, 4)
      for (const s of [-1, 1])
        box(
          cx + (flat ? 0 : (s * (w - 0.003)) / 2),
          cy + (flat ? (s * (h - 0.003)) / 2 : 0),
          z,
          flat ? w : 0.003,
          flat ? 0.003 : h,
          d,
          c,
          0,
        )
      box(cx, cy, front - 0.004, w, h, 0.009, c, 0, null, 0.002)
      if (title)
        label(
          title,
          cx,
          cy,
          front + 0.00065,
          flat ? w - 0.005 : h - 0.005,
          flat ? h * 0.8 : w * 0.77,
          c,
          !flat,
        )
      record(b,start)
      if (flat) y += h + 0.0004
      else x += w + 0.002
    }
    return y
  }
  books(5, 0.025, 0.235, 'Alvar Aalto|Donald Judd|Agnes Martin')
  books(5, 0.564, 0.58, 'MoMA|SOTTSASS|EAMES|HAY|Noguchi|Aalto|Form|Vitra.')
  books(4, 0.025, 0.38, 'Design|Modern Art|Contemporary Art|Architecture|Photography')
  books(4, 1.088, 0.395, 'The Collection|MoMA Highlights', true)
  books(3, 0.406, 0.349, 'Isamu Noguchi|Charlotte Perriand|Jean Prouvé|Le Corbusier|bauhaus')
  books(3, 0.914, 0.373, 'Paul Rand|Saul Bass|Dieter Rams|Apple Design|Aesop.')
  const bowlY = books(2, 0.359, 0.415, 'MoMA|Art & Design in the 20th Century|The Eames Lounge Chair', true)
  books(
    1,
    0.026,
    0.524,
    'Steve McCurry|Magnum Photos|Koolhaas|Tadao Ando|Herzog & de Meuron|SANAA|Kengo Kuma|Oslo',
  )
  books(1, 1.228, 0.433, 'Olafur Eliasson|Irving Penn|LIGHT|Color|Materials|Vitra')
  books(0, 0.704, 0.446, 'Objects|Interiors|Minimalism|AALTO', true)
  books(0, 1.376, 0.277, 'Kinfolk|INDEX|Vogue|Nordic')
  const lathe = (batch, x, y, z, profile, c, m) =>
    batch.put(
      new T.LatheGeometry(
        profile.map((q) => new T.Vector2(...q)),
        28,
      ),
      x,
      y,
      z,
      1,
      1,
      1,
      c,
      m,
    )
  const ring = (batch, x, y, z, r, t, c, m, rot) =>
    batch.put(new T.TorusGeometry(r, t, 8, 32), x, y, z, 1, 1, 1, c, m, rot)
  const wire = (points, r, c, m) =>
    b.put(new T.TubeGeometry(new T.CatmullRomCurve3(points), 12, r, 5), 0, 0, 0, 1, 1, 1, c, m)
  let y = shelf(5)
  // Chrome balloon twists
  contact(5, 0.399, 0.133, 0.065)
  for (const s of [-1, 1]) {
    for (const end of [-1, 1])
      ball(
        0.393 + end * 0.052,
        y + 0.036,
        0.16 + s * 0.021,
        0.019,
        0.04,
        0.019,
        steel,
        7,
        [s * 0.18, 0, end * 0.48],
        14,
      )
    ball(0.448 + s * 0.01, y + 0.142, 0.16 + s * 0.011, 0.016, 0.036, 0.016, steel, 7, [0, 0, 0.29], 14)
  }
  ball(0.393, y + 0.068, 0.16, 0.052, 0.02, 0.021, steel, 7, null, 16)
  ball(0.44, y + 0.092, 0.16, 0.018, 0.036, 0.017, steel, 7, [0, 0, -0.52], 16)
  ball(0.474, y + 0.115, 0.16, 0.032, 0.017, 0.018, steel, 7, null, 16)
  ball(0.508, y + 0.115, 0.16, 0.006, 0.006, 0.006, steel, 7)
  ball(0.336, y + 0.09, 0.16, 0.014, 0.03, 0.014, steel, 7, [0, 0, 0.52], 14)
  rod(V(0.325, y + 0.11, 0.16), V(0.316, y + 0.132, 0.16), 0.004, steel, 7)
  // Carved house bird
  contact(5, 1.435, 0.15, 0.078)
  for (const s of [-1, 1])
    rod(V(1.392, y, 0.16 + s * 0.034), V(1.426, y + 0.108, 0.16 + s * 0.02), 0.003, black, 7)
  ball(1.439, y + 0.142, 0.16, 0.111, 0.061, 0.058, 0x824924, 1, [0, 0, -0.51], 20)
  ball(1.375, y + 0.211, 0.16, 0.039, 0.076, 0.038, 0x824924, 1, [0, 0, 0.41], 18)
  ball(1.349, y + 0.265, 0.16, 0.041, 0.034, 0.036, 0x824924, 1, null, 16)
  rod(V(1.327, y + 0.27, 0.16), V(1.256, y + 0.283, 0.16), 0.017, wood, 1, 0.001, 14)
  rod(V(1.492, y + 0.118, 0.16), V(1.623, y + 0.006, 0.16), 0.04, wood, 1, 0.002, 14)
  ball(1.339, y + 0.274, 0.195, 0.005, 0.005, 0.004, black, 7)
  y = shelf(4)
  const shape = new T.Shape()
  shape.moveTo(-0.087, 0)
  shape.lineTo(0.087, 0)
  shape.lineTo(0.087, 0.192)
  shape.bezierCurveTo(0.087, 0.241, -0.046, 0.223, -0.044, 0.18)
  shape.lineTo(-0.087, 0.154)
  shape.closePath()
  const hole = new T.Path()
  hole.absarc(0.009, 0.099, 0.036, 0, 2 * pi)
  shape.holes.push(hole)
  b.put(
    new T.ExtrudeGeometry(shape, {
      depth: 0.087,
      bevelThickness: 0.004,
      bevelSize: 0.004,
      bevelSegments: 2,
      curveSegments: 10,
    }),
    0.57,
    y + 0.004,
    0.11,
    1,
    1,
    1,
    stone,
    5,
  )
  contact(4, 0.57, 0.17, 0.088)
  contact(4, 1.485, 0.208, 0.115)
  box(1.485, y + 0.029, 0.15, 0.21, 0.058, 0.122, stone, 5, null, 0.004)
  ring(b, 1.46, y + 0.113, 0.145, 0.071, 0.024, stone, 5, [1.13, 0.12, 0.3])
  ring(b, 1.52, y + 0.168, 0.156, 0.072, 0.024, stone, 5, [0.2, 0.59, 0.4])
  contact(4, 0.776, 0.091, 0.091)
  lathe(
    glass,
    0.776,
    y,
    0.16,
    [
      [0, 0],
      [0.045, 0],
      [0.058, 0.014],
      [0.062, 0.05],
      [0.056, 0.071],
      [0.005, 0.137],
      [0.005, 0.145],
      [0.056, 0.215],
      [0.061, 0.248],
      [0.056, 0.27],
      [0.044, 0.279],
      [0, 0.279],
    ],
    ivory,
    8,
  )
  for (const h of [0.004, 0.275]) ring(b, 0.776, y + h, 0.16, 0.044, 0.002, steel, 7, [pi / 2, 0, 0])
  b.cyl(0.776, y + 0.017, 0.16, 0.043, 0.028, stone, 0, null, 0.056, 20)
  b.cyl(0.776, y + 0.043, 0.16, 0.056, 0.024, stone, 0, null, 0.001, 20)
  b.cyl(0.776, y + 0.163, 0.16, 0.002, 0.04, stone, 0, null, 0.028, 20)
  rod(V(0.776, y + 0.04, 0.16), V(0.776, y + 0.15, 0.16), 0.0008, stone, 0)
  for (const [i, x] of [
    [3, 1.502],
    [0, 1.173],
  ]) {
    contact(i, x, 0.2)
    glass.box(x, shelf(i) + 0.103, 0.158, 0.206, 0.206, 0.206, ivory, 8, null, 0.003)
    glass.ball(x, shelf(i) + 0.103, 0.158, 0.073, 0.073, 0.073, ivory, 8, null, 22)
    for (const s of [-1, 1])
      for (const t of [-1, 1]) {
        const a = V(x + 0.102 * s, shelf(i) + 0.103 + 0.102 * t, 0.26)
        rod(a, V(a.x, a.y, 0.056), 0.0011, steel, 7)
        if (s === 1) rod(a, V(x - 0.102, a.y, 0.26), 0.0011, steel, 7)
        if (t === 1) rod(a, V(a.x, shelf(i) + 0.001, 0.26), 0.0011, steel, 7)
      }
  }
  y = shelf(3)
  box(0.834, y + 0.129, 0.159, 0.151, 0.258, 0.178, ivory, 0)
  for (const [x, h, c] of [
    [0.757, 0.171, black],
    [0.911, 0.061, 0xbf3610],
  ]) {
    const g = new T.CircleGeometry(0.074, 24, x < 0.8 ? -pi / 2 : pi / 2, pi)
    b.put(g, x, y + h + 0.014, 0.249, 1, 1, 1, c, 0)
  }
  contact(3, 0.834, 0.15)
  // Pilea vines cascade beyond the front lip
  contact(3, 0.2, 0.17, 0.16)
  b.cyl(0.2, y + 0.083, 0.161, 0.076, 0.166, stone, 5, null, 0.102, 24)
  b.cyl(0.2, y + 0.167, 0.161, 0.095, 0.004, 0x312018, 0, null, 0.095, 20)
  for (let j = 0; j < 10; j++) {
    const path = []
    let count = j < 3 ? 17 : 9
    for (let k = 0; k <= count; k++) {
      let t = k / count
      const q = V(
        0.2 + (0.146 * Math.cos(j * 2.4) - 0.04) * Math.sin(2.4 * t) + 0.019 * Math.sin(12 * t + j),
        y + 0.174 + 0.105 * Math.sin(3.5 * t) - (j < 3 ? (0.38 + 0.095 * j) * t * t : 0),
        0.16 + (j < 3 ? 0.195 * Math.min(1, t * 3) : 0.105 * Math.sin(j * 2.4) * t),
      )
      path.push(q)
      if (k)
        ball(
          q.x + (k % 2 ? 0.015 : -0.015),
          q.y,
          q.z,
          0.025,
          0.007,
          0.019,
          [0x709025, 0x496317, 0x879935, 0x354f14][k % 4],
          0,
          [rand() * 1.7, rand(), rand() * 2 - 1],
          7,
        )
    }
    wire(path, 0.0016, 0x4c591e, 0)
  }
  y = shelf(2)
  const bowlStart=b.i.length
  lathe(
    b,
    0.36,
    bowlY,
    0.157,
    [
      [0, 0],
      [0.042, 0],
      [0.065, 0.012],
      [0.086, 0.038],
      [0.098, 0.073],
      [0.095, 0.074],
      [0.081, 0.04],
      [0.06, 0.018],
      [0, 0.009],
    ],
    steel,
    7,
  )
  record(b,bowlStart,"bowl",{supported:true})
  contact(2, 0.868, 0.081, 0.081)
  b.cyl(0.868, y + 0.136, 0.16, 0.051, 0.272, black, 0, null, 0.004, 4)
  const pt = (x, h) => V(x, y + h, 0.16)
  wire([pt(0.75, 0.204), pt(0.82, 0.253), pt(0.915, 0.276), pt(1.05, 0.265)], 0.0017, steel, 7)
  for (const [x, h, u, v, c, r] of [
    [0.75, 0.204, 0.709, 0.151, 0xb32313, 0.061],
    [1.05, 0.265, 1.058, 0.31, 0xc92f1d, 0.026],
    [0.921, 0.188, 0.916, 0.16, 0x22479b, 0.032],
    [1.103, 0.168, 1.074, 0.107, 0xf5af0d, 0.03],
    [1.103, 0.168, 1.139, 0.213, ivory, 0.022],
  ]) {
    rod(pt(x, h), pt(u, v), 0.0016, steel, 7)
    const leaf = new T.Shape()
    leaf.moveTo(0, r)
    leaf.bezierCurveTo(-r * 0.86, 0, -r, -r, 0, -r)
    leaf.bezierCurveTo(r, -r, r * 0.66, 0, 0, r)
    b.put(
      new T.ExtrudeGeometry(leaf, { depth: 0.004, bevelEnabled: false, curveSegments: 7 }),
      u,
      y + v,
      0.16,
      1,
      1,
      1,
      c,
      0,
      [0, 0.08, Math.atan2(u - x, h - v)],
    )
  }
  rod(pt(1.05, 0.265), pt(1.05, 0.191), 0.0015, steel, 7)
  wire([pt(0.921, 0.188), pt(0.986, 0.207), pt(1.05, 0.191), pt(1.103, 0.168)], 0.0015, steel, 7)
  contact(2, 1.45, 0.31, 0.14)
  box(1.45, y + 0.102, 0.168, 0.326, 0.204, 0.14, ivory, 0, null, 0.021)
  box(1.45, y + 0.102, 0.236, 0.309, 0.19, 0.014, black, 0, null, 0.006)
  for (const s of [-1, 1]) {
    const x = 1.45 + s * 0.064
    box(x, y + 0.127, 0.245, 0.122, 0.098, 0.009, 0x373532, 0, null, 0.004)
    label(s < 0 ? '10' : '24', x, y + 0.127, 0.251, 0.096, 0.076, black)
    box(x, y + 0.127, 0.252, 0.12, 0.002, 0.001, black, 0)
  }
  label('BRAUN', 1.45, y + 0.034, 0.245, 0.066, 0.018, black)
  y = shelf(1)
  contact(1, 0.756, 0.16, 0.15)
  lathe(
    glass,
    0.756,
    y,
    0.155,
    [
      [0, 0],
      [0.078, 0],
      [0.083, 0.012],
      [0.083, 0.186],
      [0.079, 0.186],
      [0.079, 0.015],
      [0, 0.015],
    ],
    ivory,
    8,
  )
  for (const h of [0.007, 0.186]) ring(b, 0.756, y + h, 0.155, 0.081, 0.002, steel, 7, [pi / 2, 0, 0])
  for (let j = 0; j < 11; j++) {
    const q = V(0.756 + (rand() - 0.5) * 0.28, y + 0.232 + rand() * 0.128, 0.105 + rand() * 0.118)
    rod(V(0.756 + (rand() - 0.5) * 0.069, y + 0.014, 0.151), q, 0.0014, 0x797033, 0)
    ball(q.x, q.y, q.z, 0.005, 0.005, 0.005, 0xffb016, 0)
    for (let k = 0; k < 5; k++)
      ball(
        q.x + 0.009 * Math.sin(1.257 * k),
        q.y + 0.009 * Math.cos(1.257 * k),
        q.z,
        0.005,
        0.005,
        0.003,
        ivory,
        0,
        null,
        5,
      )
  }
  contact(1, 1.067, 0.188, 0.12)
  for (const [x, h, w, d] of [
    [1.009, 0.085, 0.07, 0.17],
    [1.087, 0.208, 0.156, 0.076],
    [1.13, 0.14, 0.07, 0.06],
    [1.11, 0.038, 0.13, 0.076],
  ])
    box(x, y + h, 0.16, w, d, 0.115, stone, 5, null, 0.003)
  // Keep only coverage on the GPU. The canvas is no longer needed after packing.
  const rgba = ctx.getImageData(0, 0, sheet.width, sheet.height).data
  const coverage = new Uint8Array(rgba.length / 4)
  for (let i = 0; i < coverage.length; ++i) coverage[i] = rgba[i * 4]
  const printMask = new T.DataTexture(coverage, sheet.width, sheet.height, T.RedFormat)
  printMask.flipY = true
  printMask.generateMipmaps = true
  printMask.minFilter = T.LinearMipmapLinearFilter
  printMask.magFilter = T.LinearFilter
  printMask.needsUpdate = true
  sheet.width = 0
  printMask.name = 'Design library lettering and shelf contacts'
  printMask.anisotropy = 4
  const uniforms = { ...U, printMask: { value: printMask } }
  for (const batch of [b, glass]) {
    const transparent = batch === glass
    const mesh = batch.emit(
      new T.ShaderMaterial({ uniforms, vertexShader, fragmentShader, transparent, depthWrite: !transparent }),
      transparent ? scene : near,
    )
    mesh.applyMatrix4(cabinFrame.clone().multiply(new T.Matrix4().makeTranslation(1.3265, 0, -6.517)))
    if(!transparent)mountProps(batch,mesh)
    mesh.name = transparent ? 'Library glass' : 'Walnut library'
  }
}
