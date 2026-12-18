import { places, playerSeat, guestSeats, playerSeats } from './seating.js'
import { complete } from './checklist.js'
import * as T from 'three'

// The atlas is linear RGBA8 with one zlib-compressed KTX2 level. Use the
// browser's existing inflater and generate mips once on the GPU.
export async function dinnerAtlas(url) {
  const bytes = await (await fetch(url)).arrayBuffer()
  const view = new DataView(bytes)
  const word = (i) => view.getUint32(i, true)
  if (word(12) !== 37 || word(44) !== 3)
    throw Error('Invalid dinner atlas format')
  const start = word(80),
    length = word(88)
  const data = new Blob([bytes.slice(start, start + length)])
    .stream()
    .pipeThrough(new DecompressionStream('deflate'))
  const pixels = new Uint8Array(await new Response(data).arrayBuffer())
  if (pixels.length !== word(20) * word(24) * 4)
    throw Error('Invalid dinner atlas dimensions')
  const map = new T.DataTexture(pixels, word(20), word(24))
  map.generateMipmaps = map.needsUpdate = true
  map.minFilter = T.LinearMipmapLinearFilter
  map.magFilter = T.LinearFilter
  return map
}

export function counterDinner(bytes, { cabinFrame, surface }, scene, state) {
  const buffer = bytes.buffer
  let offset = bytes.byteOffset
  function take(Type, size) {
    const values = new Type(buffer, offset, size)
    offset += values.byteLength
    return values
  }
  const [n, count] = take(Uint32Array, 2)
  const g = new T.BufferGeometry()
  const xyz = Float32Array.from(take(Int16Array, 3 * n), (x) => x / 128000)
  g.setAttribute('position', new T.BufferAttribute(xyz, 3))
  g.setAttribute('uv', new T.BufferAttribute(take(Uint16Array, 2 * n), 2, true))
  g.setAttribute(
    'normal',
    new T.BufferAttribute(take(Int8Array, 3 * n), 3, true),
  )
  const data = take(Uint8Array, 6 * n)
  const finish = new Float32Array(n * 4),
    light = new Uint8Array(n * 3)
  const color = new T.Color()
  for (let i = 0; i < n; i++) {
    const j = i * 6
    color
      .setRGB(
        data[j] / 255,
        data[j + 1] / 255,
        data[j + 2] / 255,
        T.SRGBColorSpace,
      )
      .toArray(finish, 4 * i)
    finish[4 * i + 3] = data[j + 3]
    light[3 * i] = data[j + 5]
    light[3 * i + 1] = 5
    light[3 * i + 2] = data[j + 4]
  }
  // Contiguous sections emitted by bake-dinner.py. Keep casing, herbs and
  // seeds with their food. Centres are in plate millimetres, times in bites.
  const course = new Int8Array(n*4)
  const sections = [
    [1512,0,0,0,8], [3112,-76,24,0,1], [3442,-39,69,4,5],
    [3772,85,35,6,7], [4058,58,49,3,4], [4344,31,44,1,2],
    [4630,-55,-68,5,6], [5370,-87,-27,4,5], [6110,-38,-22,2,3],
    [6850,14,-63,2,6], [10142,74,-24,3,8], [13722,14,93,0,8],
  ]
  sections.forEach(([first,x,z,start,end],j)=>{
    const limit=sections[j+1]?.[0] ?? n
    for(let v=first;v<limit;v++){
      course[v*4]=x
      course[v*4+1]=z
      course[v*4+2]=start
      course[v*4+3]=end
    }
  })
  g.setAttribute('course',new T.BufferAttribute(course,4))
  g.setAttribute('surface', new T.BufferAttribute(finish, 4))
  g.setAttribute('baked', new T.BufferAttribute(light, 3, true))
  offset += offset % 2
  g.setIndex(new T.BufferAttribute(take(Uint16Array, count), 1))
  plate = new T.InstancedMesh(
    g,
    surface({ LODGE: 1, DINNER: 1 }, { side: T.DoubleSide }),
    places.length,
  )
  // Each bite has a separate pair of lamp visibility and ambient occlusion
  // values for the porcelain and gravy. Keep all three servings instanced.
  const states = new T.DataTexture(take(Uint8Array, 3112 * 8 * 2), 1556, 16, T.RGFormat)
  states.needsUpdate = true
  plate.material.uniforms.biteLighting = { value: states }
  plate.userData.liveShadow = true
  plate.material.uniforms.portions = {value: portions}
  plate.material.uniforms.playerFood = playerFood
  if(DEBUG)window.playerFood=playerFood
  if(DEBUG)window.serveTest=()=>{action=serve;useMeal();return portions}
  plate.name = 'Juletallerken'
  plate.count = 1
  meal = state
  origin
    .copy(cabinFrame)
    .multiply(matrix.makeTranslation(-6.331, 0.9655, -9.363))
  counter.setFromMatrixPosition(origin)
  for (const {side,row:j} of places) {
      const place = cabinFrame
        .clone()
        .multiply(
          matrix
            .makeRotationY((side * Math.PI) / 2)
            .setPosition(-6.948 + side * 0.299, 0.792, -5.128 + j * 0.941),
        )
      seats.push(place)
    }
  plate.setMatrixAt(0, origin)
  scene.add(plate)
}

// Separate only the active crockery indices, preserving the baked vertex addresses.
let settings,
  plate,
  meal,
  action = '',
  lift = 0
export const diners = []
export const portions = new T.Vector2(1,1)
const seats = [],
  origin = new T.Matrix4(),
  matrix = new T.Matrix4()
const selectedPlate = new T.Vector3()
export function mealFocus(mark){
  mark(action===take ? counter : selectedPlate,.166,.047,.166,.045)
}
const counter = new T.Vector3(),
  point = new T.Vector3(),
  dir = new T.Vector3()
const tilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), 0.49)
const held = new T.Quaternion(),
  rotation = new T.Quaternion(),
  size = new T.Vector3()
let crockery
export function mountSettings(mesh, indices, scene,mountProps) {
  const geometry = new T.BufferGeometry()
  for (const [name, attr] of Object.entries(mesh.geometry.attributes))
    geometry.setAttribute(name, attr)
  geometry.setIndex(indices)
  const box = new T.Box3()
  for (const i of indices)
    box.expandByPoint(
      point.fromBufferAttribute(geometry.attributes.position, i),
    )
  geometry.boundingSphere = box.getBoundingSphere(new T.Sphere())
  // This batch contains only the three place settings replaced on serving.
  const material = new T.ShaderMaterial({
    vertexShader: mesh.material.vertexShader, fragmentShader: mesh.material.fragmentShader,
    uniforms: mesh.material.uniforms, side: mesh.material.side,
    defines: {...mesh.material.defines, SERVABLE: 1}
  })
  settings = new T.Mesh(geometry, material)
  settings.name = 'Original table settings'
  crockery=indices
  mountProps(indices,settings)
  settings=indices.mounted
}
export const holdingMeal = () => meal.value === 1
const playerFood = {value:1}
export let plateScore = -1, consuming = false
let elapsed, applyPortion, sound
export function taste(kind, apply) {
  if (consuming) return
  consuming = true
  elapsed = 0
  sound = kind
  applyPortion = apply
}
let refillSeat = -1, slot = -1
const eat = 'Pick up a bite'
const refill = 'Refill plate'
const take = 'Pick up dinner plate',
  serve = 'Serve all three plates'
export function serveDinnerNow(){
  if(meal.value===2)return
  action=serve
  useMeal()
}
export function useMeal(tableSound) {
  if (!action || (consuming && action!==serve)) return
  if (action === eat || (action === refill && slot >= 0)) {
    const id = slot, from = playerFood.value
    if (action === refill) {
      playerFood.value=1
      playerDish.h=.08
      kitchen?.refill(playerDish)
    }
    else {
      tableSound(point.setFromMatrixPosition(seats[playerSeats[id]]), 'cut')
      if(kitchen?.dinnerBite(plate,seats[playerSeats[id]],from)){
        playerFood.value=Math.max(0,from-1/8)
        if(!playerFood.value){
          playerDish.h=.03
          kitchen.soil(playerDish)
        }
      }else taste('chew', t => playerFood.value = from - t / 8)
    }
    action = ''
    return
  }
  if (action === refill) {
    const diner = diners[refillSeat]
    if (diner && diner.food === 8 && !diner.newFood && !diner.secondPlate) {
      diner.newFood = true
      portions.setComponent(refillSeat,1)
    }
    action = ''
    return
  }
  if (action === serve) {
    seats.forEach((pose,i)=>plate.setMatrixAt(i,pose))
    plate.count = seats.length
    crockery.served=true
    settings.visible = false
    meal.value = 2
    contacts()
    complete('food')
  } else if (action === take) {
    meal.value = 1
    contacts()
    lift = 0
  } else return
  plate.instanceMatrix.needsUpdate = true
  plate.boundingSphere = null
  action = ''
}
let playerDish, counterItem, kitchen
let contacts,projectMeal
export function mountMeals(register,local,refresh,project,actions){
  kitchen=actions
  projectMeal=project
  counterItem=register('dinner plate',local(counter.x,counter.y,counter.z),.155,.155,.087,()=>{},{
    supported:true,contact:true,active:()=>meal.value===0
  })
  seats.forEach((pose,i)=>{
    const p=new T.Vector3().setFromMatrixPosition(pose)
    const item=register('dinner plate',local(p.x,p.y,p.z),.155,.155,.08,pos=>{
      pose.setPosition(pos)
      if(meal.value===2){
        plate.setMatrixAt(i,pose)
        plate.instanceMatrix.needsUpdate=true
        plate.boundingSphere=null
      }
    },{seat:i,contact:true,active:()=>meal.value===2,supported:!playerSeat(i)})
    if(playerSeat(i)){
      playerDish=item
      item.mealEmpty=()=>playerFood.value<=0
    }
  })
  contacts=refresh
}
export function updateMeal(camera, dt, available, tableSound) {
  action = ''
  plateScore = -1
  if (consuming) {
    if (elapsed < .18 && elapsed + dt >= .18) tableSound(camera.position, sound)
    elapsed += dt
    applyPortion(T.MathUtils.smoothstep(elapsed, .08, .55))
    if (elapsed >= .76) {
      consuming = false
      applyPortion = null
    }
    return
  }
  if (meal.value === 2) {
    if (!available) return
    camera.getWorldDirection(dir)
    let best = .979
    for (let i=0;i<seats.length;i++) {
      point.setFromMatrixPosition(seats[i]).sub(camera.position)
      if (point.lengthSq()>4.3) continue
      const score = point.normalize().dot(dir)
      if (score <= best) continue
      best = score
      selectedPlate.setFromMatrixPosition(seats[i])
      plateScore = score
      slot = -1
      if (playerSeat(i)) {
        slot = playerSeats.indexOf(i)
        action = playerFood.value > 0 ? eat : playerDish?.dirty || playerDish?.storageHidden || playerDish?.supportY!=null ? '' : refill
      } else {
        refillSeat = guestSeats.indexOf(i)
        const diner = diners[refillSeat]
        action = diner?.food === 8 && !diner.departed && !diner.newFood && !diner.secondPlate ? refill : ''
      }
    }
    return action
  }
  if (holdingMeal()) {
    // Keep a constant screen footprint in portrait and landscape.
    lift = Math.min(1, lift + dt * 2.9)
    const t = lift * lift * (3 - 2 * lift)
    const half = Math.tan((camera.fov * Math.PI) / 360) * 0.21
    point
      .set(0, -0.65 * half, -0.21)
      .applyQuaternion(camera.quaternion)
      .add(camera.position)
    point.lerp(counter, 1 - t)
    point.y += 0.12 * Math.sin(t * Math.PI)
    rotation
      .setFromRotationMatrix(origin)
      .slerp(held.copy(camera.quaternion).multiply(tilt), t)
    size.setScalar(
      1 + t * ((half * Math.min(0.41, camera.aspect * 0.72)) / 0.14 - 1),
    )
    projectMeal(counterItem,point,rotation,.132*size.x)
    plate.setMatrixAt(0, matrix.compose(point, rotation, size))
    plate.instanceMatrix.needsUpdate = true
    plate.boundingSphere = null
    if (lift < 1) return
  }
  if (!available) return
  camera.getWorldDirection(dir)
  point.subVectors(counter, camera.position)
  if (!holdingMeal() && point.lengthSq() < 5.2 && point.normalize().dot(dir) > 0.991)
    action = take
  else if (holdingMeal() && dir.y < 0) {
    // Generous aim assist for the shared serving action. Keep the closest
    // active setting highlighted where adjacent catch areas overlap.
    let best = .48 ** 2
    for (const pose of seats) {
      point.setFromMatrixPosition(pose).sub(camera.position)
      const reach = point.y / dir.y
      if (reach <= 0 || reach > 3.3) continue
      const miss = point.addScaledVector(dir, -reach).lengthSq()
      if (miss < best) {
        best = miss
        selectedPlate.setFromMatrixPosition(pose)
        action = serve
      }
    }
  }
  return action
}

export function resetDinner(){
  diners.length=0
  portions.set(1,1)
  playerFood.value=1
  if(playerDish)playerDish.h=.08
  consuming=false
  applyPortion=null
  elapsed=lift=meal.value=0
  slot=refillSeat=plateScore=-1
  action=''
  crockery.served=false
  settings.visible=true
  contacts()
  plate.count=1
  plate.setMatrixAt(0,origin)
  plate.instanceMatrix.needsUpdate=true
  plate.boundingSphere=null
}
