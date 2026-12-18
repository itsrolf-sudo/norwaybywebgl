// Measure progress in gestures rather than elapsed wall time. Holds during
// conversations and obstacles, and latches permanently before any seconds.
const clamp = x => Math.min(1, Math.max(0, x))
const fade = (a,b,x) => {
  const f = clamp((x-a)/(b-a))
  return f*f*(3-2*f)
}
export let evening = 0, morning = false
export function sunrise(){
  morning=true
  evening=0
}
function approach(g) {
  if (!g.active) return 0
  return .012 + .112*clamp((20.5-g.p.z)/20.5)
    + .064*clamp(-g.p.x/6) + .024*g.settle
}
export function advanceEvening(a,b,dt) {
  if (morning || evening === 1 || !a.active) return
  const dining = a.meal && b.meal
  const target = dining
    ? .238 + .381*(a.meal.progress + b.meal.progress)
    : .5*(approach(a)+approach(b))
  if (dining && a.meal.done && b.meal.done) evening = 1
  else evening += Math.max(0,target-evening)*(1-Math.exp(-Math.min(dt,.08)*.85))
}

// Linear radiance, from the original afternoon through alpenglow, civil
// twilight and blue hour to a moonlit valley. Each row stores the sky dome,
// horizon, diffuse sky ratio and single-scattering colour.
const keys = [
  [0,   .124,.208,.432,  .788,.412,.345,   1,1,1,           1,.469,.217],
  [.21, .094,.122,.305,  .95,.318,.142,    .86,.706,.68,   1.04,.33,.10],
  [.39, .049,.053,.17,   .69,.148,.118,    .57,.385,.47,   .83,.146,.079],
  [.51, .028,.031,.105,  .323,.088,.144,   .34,.26,.396,   .33,.074,.124],
  [.65, .009,.019,.07,   .079,.076,.178,   .148,.19,.343,  .044,.025,.061],
  [.81, .003,.008,.032,  .027,.044,.097,   .083,.13,.24,   .002,.002,.007],
  [1,   .0016,.004,.016, .012,.023,.057,   .048,.086,.156, 0,0,0],
]
export function sunDirection(sun,x) {
  if(morning)return sun.set(.56,.246,-1).normalize()
  const az=Math.atan2(-.52,1)+.29*x
  const elevation=Math.atan2(.322,Math.hypot(1,.52))-.564*x
  return sun.set(Math.sin(az)*Math.cos(elevation),Math.sin(elevation),-Math.cos(az)*Math.cos(elevation))
}
export function illuminate(U,x) {
  const i = keys.findIndex((k,i) => i && k[0]>=x)
  const a=keys[i-1], b=keys[i], t=fade(a[0],b[0],x)
  function blend(v,j) {
    v.set(a[j],a[j+1],a[j+2]).multiplyScalar(1-t)
    v.x+=b[j]*t
    v.y+=b[j+1]*t
    v.z+=b[j+2]*t
  }
  blend(U.zenith.value,1)
  blend(U.horizonLight.value,4)
  blend(U.skyRatio.value,7)
  blend(U.afterglow.value,10)
  const sun=sunDirection(U.diskDir.value,x), moon=U.moonDir.value
  // Use the existing shadow camera for both lights. Move it to the moon
  // only during diffuse twilight, when neither key casts a visible shadow.
  const key=U.solar.value
  key.copy(sun)
  key.y=Math.max(.09,key.y)
  key.normalize().lerp(moon,fade(.36,.56,x)).normalize()
  const direct=1-fade(.066,.36,x), lunar=fade(.56,.99,x)
  U.sunTint.value.set(1,.425-.252*fade(0,.35,x),.187-.142*fade(0,.35,x))
    .multiplyScalar(direct)
  U.sunTint.value.x+=.021*lunar
  U.sunTint.value.y+=.034*lunar
  U.sunTint.value.z+=.066*lunar
  if(morning){
    U.zenith.value.set(.146,.247,.466)
    U.horizonLight.value.set(.95,.59,.455)
    U.skyRatio.value.set(.92,.99,1.08)
    U.sunTint.value.set(.92,.53,.31)
  }
  U.sunPower.value=direct
  U.dusk.value=x
  U.penumbra.value=fade(.015,.34,x)
}

export function resetEvening(){ morning=false; evening=0 }
