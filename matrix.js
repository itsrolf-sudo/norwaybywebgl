import * as T from "three";
import { block, world } from "./geo.js";

export let chassis
export const rotors=[]
// Millimetres from the rear of the dock. The bedroom batch also supplies baked AO.
export function matrixDock(batch, bedroom) {
  const a = Object.create(batch);
  a.uvShift = 0;
  a.panels = [];
  a.base = batch.base
    .clone()
    .multiply(
      new T.Matrix4().makeRotationY(Math.PI).setPosition(0.59, -0.0015, -10.25),
    )
    .scale(new T.Vector3(0.001, 0.001, 0.001));
  block(0.59, -10.38, 0.36, 0.26, 0, 0.35);
  const charcoal = 0x26282e,
    ink = 0x101014,
    alloy = 0x87878d;
  const box = (x, y, z, w, h, d, r, c = ink, m = 121) =>
    a.box(x, y, z, w, h, d, c, m, null, r);
  const disc = (y, r, h, c, m = 123, z = 300, x = 0, n = 56) =>
    a.cyl(x, y, z, r, h, c, m, null, r, n);
  const face = (x, y, z, r, d, c, m = 123) =>
    a.cyl(x, y, z, r, d, c, m, [Math.PI / 2, 0, 0], r, 20);
  // Continuous corner radii around the canister with shallow rolled edges.
  function shell(y, w, h, d, z, r, c, m) {
    const g = new T.BoxGeometry(2, 2, 2, 16, 4, 16);
    const p = g.attributes.position,
      half = new T.Vector3(w / 2, h / 2, d / 2);
    const v = new T.Vector3(),
      q = v.clone();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).multiply(half);
      for (const axis of ["x", "z"]) {
        const u = v[axis] / half[axis];
        if (Math.abs(u) > 0.49)
          v[axis] = Math.sign(u) * (half[axis] - 2 * r * (1 - Math.abs(u)));
      }
      if (Math.abs(v.y) < half.y) v.y = Math.sign(v.y) * (half.y - 3);
      q.copy(v);
      q.x = Math.sign(v.x) * Math.min(Math.abs(v.x), half.x - r);
      q.z = Math.sign(v.z) * Math.min(Math.abs(v.z), half.z - r);
      q.y = Math.sign(v.y) * Math.min(Math.abs(v.y), half.y - 3);
      v.sub(q);
      v.y *= r / 3;
      v.normalize();
      g.attributes.normal.setXYZ(i, v.x, v.y, v.z);
      p.setXYZ(i, q.x + r * v.x, q.y + 3 * v.y, q.z + r * v.z);
    }
    a.put(g, 0, y, z, 1, 1, 1, c, m);
  }
  shell(6, 354, 12, 286, 145, 43, ink, 121);
  box(0, 71, 57, 348, 134, 106, 10);
  for (const s of [-1, 1]) {
    box(166 * s, 71, 150, 23, 135, 158, 10, charcoal);
    box(147 * s, 124, 179, 29, 27, 92, 10);
  }
  shell(167, 354, 80, 234, 117, 46, charcoal, 121);
  shell(207, 352, 3, 232, 117, 45, ink, 123);
  shell(281, 354, 146, 234, 117, 46, charcoal, 121);
  shell(355, 345, 7, 226, 117, 44, ink, 123);
  shell(359, 335, 6, 217, 117, 43, 0x24262a, 123);
  box(0, 178, 230, 300, 59, 10, 5, 0x202023, 123);
  box(0, 143, 234, 52, 6, 3, 1.4);
  box(0, 143, 236, 47, 2.6, 2, 0.9, 0xc7dbff, 125);
  for (const x of [-32, 0, 32]) face(x, 170, 236, 1.25, 1, 0xebfbff, 125);

  // Split bumper, thin turned-metal trim and a recessed top plate.
  const start=batch.i.length, brushRanges=[]
  for (const [y, r, h, c, m] of [
    [11, 157, 18, ink, 121],
    [22, 174, 9, ink],
    [28, 175, 3, alloy],
    [53, 176, 48, charcoal, 121],
    [78, 175, 3, ink],
    [80, 171, 2, alloy],
    [82, 168, 3, 0x101217],
  ])
    disc(y, r, h, c, m);
  for (const [y, r, h, c] of [
    [85, 45, 4, ink],
    [88, 42, 3, 0x58708a],
    [94, 41, 10, ink],
    [101, 40, 4, alloy],
    [107, 40, 8, 0x444448],
    [111, 39, 1, 0x252528],
  ])
    disc(y, r, h, c, 123, 257, 0, 36);
  for (let i = 0; i < 8; i++) {
    const t = (i * Math.PI) / 4;
    a.box(41 * Math.sin(t), 94, 257 + 41 * Math.cos(t), 4, 11, 3, ink, 121, [
      0,
      t,
      0,
    ]);
  }
  box(0, 53, 472, 105, 43, 12, 6, ink, 123);
  box(0, 53, 478, 52, 36, 6, 3, 0x27272a);
  for (const [z, r, c] of [
    [481, 12, ink],
    [482, 9, alloy],
    [483, 8, 0x08090c],
    [484, 5, 0x243547],
  ])
    face(0, 53, z, r, 1.2, c);
  face(-2, 56, 485, 1, 1, 0x9cb9da);
  for (const s of [-1, 1]) {
    box(38 * s, 53, 478, 19, 1, 1, 0, alloy);
    a.box(s * 135, 53, 413, 32, 24, 4, ink, 123, [0, s * 0.874, 0], 2);
    disc(83.8, 13, 2, 0x38383c, 123, 409, 15 * s, 20);
    const first=batch.i.length
    for (let j = 0; j < 3; j++)
      for (let k = -1; k <= 1; k++) {
        const t = 0.32 + j * 0.43 + k * 0.039;
        a.rod(
          new T.Vector3(s * 112, 6, 395),
          new T.Vector3(
            s * (112 + 87 * Math.sin(t)),
            2,
            395 + 87 * Math.cos(t),
          ),
          1.7,
          0x252528,
          121,
          1,
          5,
        );
      }
    brushRanges.push([first,batch.i.length,s])
  }
  const print = (y, z, w, h, row, flat = false) =>
    a.put(
      new T.PlaneGeometry(w, h),
      0,
      y,
      z,
      1,
      1,
      1,
      0xffffff,
      row,
      flat ? [-Math.PI / 2, 0, 0] : null,
    );
  const end=batch.i.length
  print(290, 234.5, 80, 14, 124);

  print(183, 235.6, 80, 13, 126);
  const labels=batch.i.length
  print(84, 365, 58, 10, 124, true);
  print(85, 409, 44, 10, 127, true);
  const mesh = batch.emit(bedroom.material, bedroom);
  mesh.renderOrder = -1;
  const g = mesh.geometry,
    pos = g.attributes.position;
  const light = new T.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const circuit = new Uint8Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i),
      top = g.attributes.normal.getY(i);
    const ao = T.MathUtils.smoothstep(y, 0, 0.14);
    light.setXYZ(
      i,
      0.166 + 0.064 * ao + 0.04 * top,
      0,
      0.54 + 0.31 * ao + 0.1 * top,
    );
    circuit[i] = 0xc3;
  }
  g.setAttribute("baked", light);
  g.setAttribute("circuit", new T.BufferAttribute(circuit, 1));
  // Share all vertex attributes. Only indices and local pivots differ.
  const idx=g.index.array
  const origin=world(.59,0,-10.55)
  chassis=new T.Group()
  chassis.position.copy(origin)
  function part(indices,parent,pivot){
    const geom=new T.BufferGeometry()
    for(const [name,attr] of Object.entries(g.attributes))geom.setAttribute(name,attr)
    geom.setIndex(indices)
    const model=new T.Mesh(geom,mesh.material)
    model.position.copy(pivot).negate()
    model.renderOrder=-1
    parent.add(model)
  }
  const body=[]
  let from=start
  for(const [first,last,s] of brushRanges){
    body.push(...idx.subarray(from,first))
    const hub=world(.59-s*.112,0,-10.645)
    const axis=new T.Group()
    axis.position.subVectors(hub,origin)
    chassis.add(axis)
    rotors.push(axis)
    part(Array.from(idx.subarray(first,last)),axis,hub)
    from=last
  }
  body.push(...idx.subarray(from,end),...idx.subarray(labels))
  part(body,chassis,origin)
  g.setIndex([...idx.subarray(0,start),...idx.subarray(end,labels)])
  g.computeBoundingSphere()
}

// Use vacant space in the existing print atlas.
export function matrixPrint(ctx) {
  ctx.save();
  ctx.translate(1470, 1350);
  ctx.scale(5, 5);
  ctx.fillStyle = "#252528";
  ctx.fillRect(-3, -3, 86, 64);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 1.45;
  for (const path of [
    "M3 12V3L8 10L13 3V12 M19 12L24 3L29 12 M32 3H43 M37.5 3V12 M48 12V3H56Q60 6 56 8H48 M53 8L58 12 M64 3V12 M69 3L78 12 M78 3L69 12",
    "M4 30V23H11V30Z M6 23V21H9V23 M67 25Q72 20 77 25 M69 27Q72 24 75 27 M71 29H73 M36 26A4 4 0 1 0 40 22L43 25 M40 22L41 19",
    "M10 43A6 6 0 1 0 16 43 M13 40V47 M61 47L67 41L74 47 M63 46V52H72V46",
  ])
    ctx.stroke(new Path2D(path));
  ctx.restore();
}
