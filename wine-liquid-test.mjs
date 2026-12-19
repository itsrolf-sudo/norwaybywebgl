import assert from 'node:assert/strict'
import * as T from 'three'
import {bowl,sipAngle,retained,surfaceHeight} from './wine-bowl.js'
import {wineMesh} from './wine-mesh.js'
import {wineLiquid} from './wine-liquid.js'

// Measure the actual closed triangle mesh, independently of the fill integral.
const glass={},batch=wineMesh([glass],null)
const {position}=batch.mesh.geometry.attributes
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
const up=new T.Vector3(),pose=new T.Matrix4()
for(const ml of [.1,1,5,15,32,62.5,98,125]){
  assert.ok(Math.abs(retained(sipAngle(ml))-ml)<.001)
  for(let j=0;j<=40;j++){
    const angle=sipAngle(ml)*j/40,s=Math.sin(angle)
    up.set(s*Math.cos(j),Math.cos(angle),s*Math.sin(j))
    batch.shape(0,pose,up,surfaceHeight(ml,up.y,s),false)
    let vol=0
    assert.ok(glass.count>0 && glass.count<=glass.indices.length)
    for(let k=0;k<glass.count;k+=3){
      a.fromBufferAttribute(position,glass.indices[k])
      b.fromBufferAttribute(position,glass.indices[k+1])
      c.fromBufferAttribute(position,glass.indices[k+2])
      vol+=a.dot(b.cross(c))
    }
    assert.ok(Math.abs(vol*1e6/6-ml)<.8,'mesh volume at '+ml+' ml, '+angle+' rad')
    for(let k=0;k<glass.count;k++){
      a.fromBufferAttribute(position,glass.indices[k]).multiplyScalar(1000)
      assert.ok(a.y>=93.999 && a.y<=219.751)
      const m=Math.max(1,bowl.findIndex(([y])=>y>=a.y-.0001))
      const [y,r]=bowl[m-1],[top,t]=bowl[m]
      assert.ok(Math.hypot(a.x,a.z)<=r+(a.y-y)*(t-r)/(top-y)+.001,'through wall')
    }
  }
}

const scene=new T.Scene(),U={},eye=new T.Vector3()
const glasses=[0,1,2].map(()=>({base:new T.Vector3()}))
const amounts=[125,62.5,125]
const fluid=wineLiquid(glasses,amounts,U,scene,new T.MeshBasicMaterial(),()=>-1)
const liquid=scene.getObjectByName('Dining wine levels')
const spill=scene.children.find(o=>o.isInstancedMesh)
const normal=()=>up.copy(U.winePlane.value[2]).transformDirection(pose)
for(const hz of [24,30,60,120]){
  fluid.reset()
  amounts[2]=125
  pose.makeRotationZ(.71)
  fluid.place(2,pose)
  fluid.update(1/hz,eye)
  assert.ok(normal().y>.99999,'gravity')
  for(let j=1;j<=hz;j++){
    pose.setPosition(.23*Math.sin(Math.PI*j/hz),0,0)
    fluid.place(2,pose)
    fluid.update(1/hz,eye)
  }
  assert.ok(Math.abs(normal().x)>.001,'acceleration')
  for(let j=0;j<hz*4;j++)fluid.update(1/hz,eye)
  assert.ok(normal().y>.99999)
  const version=liquid.geometry.attributes.position.version
  fluid.update(1/hz,eye)
  assert.equal(liquid.geometry.attributes.position.version,version,'settled buffer')
  assert.deepEqual(amounts,[125,62.5,125])
  pose.makeRotationX(1.50)
  for(let j=0;j<hz/2;j++){
    fluid.place(2,pose)
    fluid.update(1/hz,eye)
  }
  assert.ok(spill.visible && amounts[2]>retained(1.50) && amounts[2]<retained(1.50)+3)
  assert.equal(amounts[0],125)
  pose.identity()
  fluid.place(2,pose)
  for(let j=0;j<hz*2;j++)fluid.update(1/hz,eye)
  assert.ok(!spill.visible)
  for(let j=0;j<=hz;j++){
    amounts[1]=62.5*(1-j/hz)
    pose.makeRotationX(-sipAngle(amounts[1]))
    fluid.place(1,pose,1)
    fluid.update(1/hz,eye)
    assert.ok(!spill.visible,'no spill while swallowing')
  }
  assert.equal(glasses[1].caster.drawRange.count,0)
  assert.equal(glasses[2].caster.drawRange.start,glasses[0].count)
  amounts[1]=62.5
}
fluid.reset()
assert.ok(!liquid.visible && !spill.visible && U.wineWet.value.lengthSq()===0)
console.log('Wine containment, volume, slosh, settling, overflow, sip and reset passed at 24–120 Hz')
