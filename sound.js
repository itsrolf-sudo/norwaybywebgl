import {showLine,clearLine} from './subtitles.js'
import { wineAudio } from './wine-audio.js'
import { intensity } from './wine-vision.js'
let updateHearing
import { speech, delivery } from './speech.js'
import { fires } from './effects.js'
import { V, U, camera } from './main.js'
let music, soundtrack, musicBus,
  ctx,
  master,
  wind,
  crackle = [],
  white,
  brown,
  enabled = false,
  initiated = false,
  nextCall = 0
function init() {
  ctx = new AudioContext()
  master = ctx.createGain()
  updateHearing = wineAudio(ctx, master)
  musicBus = ctx.createGain()
  musicBus.connect(master)
  if (DEBUG) window.guestMusicBus = musicBus
  soundtrack = new Audio(resources['morning-mist.mp3'])
  soundtrack.loop = true
  music = ctx.createGain()
  music.gain.value = 0
  soundtrack.addEventListener('playing', () => {
    music.gain.setTargetAtTime(speakerOn ? 0 : 0.18, ctx.currentTime, 0.7)
  })
  ctx.createMediaElementSource(soundtrack).connect(music).connect(musicBus)
  white = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  brown = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
  let s = white.getChannelData(0),
    b = brown.getChannelData(0),
    v = 0
  for (let i = 0; i < s.length; i++) {
    s[i] = Math.random() * 2 - 1
    v = (v + 0.019 * s[i]) * 0.984
    b[i] = v * 4.9
  }
  let layer = (src, hz, vol, rate, out, type = 'lowpass') => {
    let tone = ctx.createBufferSource(),
      filter = ctx.createBiquadFilter(),
      gain = ctx.createGain()
    tone.buffer = src
    tone.loop = true
    tone.playbackRate.value = rate
    filter.type = type
    filter.frequency.value = hz
    tone.connect(filter)
    filter.connect(gain)
    gain.gain.value = vol
    gain.connect(out)
    tone.start()
    return filter
  }
  wind = ctx.createGain()
  wind.connect(master)
  layer(brown, 384, 0.21, 0.694, wind)
  layer(white, 735, 0.036, 0.839, wind, 'bandpass')
  let whistle = layer(white, 224, 0.086, 0.327, wind, 'bandpass')
  whistle.Q.value = 24
  let lfo = ctx.createOscillator(),
    amount = ctx.createGain()
  lfo.frequency.value = 0.068
  amount.gain.value = 23
  lfo.connect(amount)
  amount.connect(whistle.frequency)
  lfo.start()
  for (let p of fires) {
    let pan = ctx.createPanner(),
      gain = ctx.createGain()
    pan.panningModel = 'equalpower'
    pan.distanceModel = 'inverse'
    pan.refDistance = 1.38
    pan.rolloffFactor = 1.42
    pan.setPosition(...p.toArray())
    gain.connect(pan)
    pan.connect(master)
    layer(brown, 842, 0.284, 0.94 + Math.random() * 0.2, gain)
    layer(white, 1318, 0.043, 1.51, gain, 'bandpass')
    crackle.push(gain)
  }
  setInterval(() => {
    if (!enabled || document.hidden || ctx.state !== 'running') return
    for (let out of crackle)
      if (Math.random() < 0.29)
        burst(
          white,
          out,
          0.01 + Math.random() * 0.061,
          0.05 + Math.random() * 0.14,
          720 + Math.random() * 4100,
          Math.random() * 0.045,
          'bandpass',
        )
    if (ctx.currentTime > nextCall) {
      nextCall = ctx.currentTime + 22 + Math.random() * 23
      for (let j = 0; j < 3; j++) {
        let ch = ctx.createOscillator(),
          g = ctx.createGain(),
          t = ctx.currentTime + 0.25 * j,
          q = 1640 + Math.random() * 410
        ch.type = 'sine'
        ch.frequency.setValueAtTime(q, t)
        ch.frequency.exponentialRampToValueAtTime(q * 0.72, t + 0.139)
        ch.connect(g)
        g.connect(wind)
        g.gain.setValueAtTime(0, t)
        g.gain.linearRampToValueAtTime(0.004, t + 0.037)
        g.gain.exponentialRampToValueAtTime(0.00001, t + 0.21)
        ch.start(t)
        ch.stop(t + 0.22)
      }
    }
  }, 61)
}
function burst(src, out, d, vol, f, delay = 0, type = 'lowpass') {
  let s = ctx.createBufferSource(),
    g = ctx.createGain(),
    l = ctx.createBiquadFilter(),
    now = ctx.currentTime + delay
  s.buffer = src
  s.playbackRate.value = 0.75 + Math.random() * 0.58
  s.connect(l)
  l.connect(g)
  g.connect(out)
  l.type = type
  l.frequency.value = f
  g.gain.setValueAtTime(0.0001, now)
  g.gain.linearRampToValueAtTime(vol, now + Math.min(d * 0.25, 0.012))
  g.gain.exponentialRampToValueAtTime(0.0001, now + d)
  s.start(now, Math.random() * 2)
  s.stop(now + d + 0.01)
}
export function walkSound(onDeck, position, force=0) {
  if (!enabled || !ctx) return
  let out = master
  if(position){
    const pan = ctx.createPanner()
    pan.refDistance=.68
    pan.setPosition(position.x,position.y,position.z)
    out=ctx.createGain()
    out.gain.value=.46
    out.connect(pan).connect(master)
    setTimeout(()=>pan.disconnect(),950)
  }
  if (onDeck) {
    burst(brown, out, .246+.038*force, .534+.28*force, 151-24*force)
    burst(white, out, 0.138, 0.107, 542, 0.026)
  } else {
    burst(brown, out, 0.35, 0.441, 526)
    burst(white, out, 0.321, 0.127, 1293, 0.054, 'bandpass')
    for (let i = 0; i < 37; i++)
      burst(
        white,
        out,
        0.018 + Math.random() * 0.038,
        0.056 + Math.random() * 0.045,
        1288 + Math.random() * 3900,
        Math.random() ** 1.4 * 0.221,
        'bandpass',
      )
  }
}
export async function audio(toggle = false) {
  if (initiated && !toggle) return
  initiated = true
  enabled = !enabled
  if (!ctx) init()
  // Safari requires the element's first play to originate in a gesture.
  // Unlock the same A9 element silently on entry for later NPC playback.
  if (!player) {
    player = new Audio(resources['music-for-speaker.mp3'])
    player.muted = true
    player.play().then(() => {
      if (!speakerOn) { player.pause(); player.currentTime = 0 }
    }).catch(() => {})
  }
  if (enabled && soundtrack.paused) soundtrack.play().catch(console.warn)
  if (ctx.state === 'suspended') await ctx.resume()
  master.gain.setTargetAtTime(enabled ? 0.75 : 0, ctx.currentTime, 0.093)
  document.body.classList.toggle('audio', enabled)
  document.getElementById('sound').ariaLabel = enabled ? 'Mute sound' : 'Enable sound'
}
const dir = V()
export function listen(indoor, t) {
  if (ctx) {
    const now = performance.now() * .001
    updateHearing(intensity(now), now)
  }
  if (!enabled || !ctx) return
  let l = ctx.listener
  camera.getWorldDirection(dir)
  l.setPosition(...camera.position.toArray())
  l.setOrientation(...dir.toArray(), 0, 1, 0)
  wind.gain.setTargetAtTime(
    (indoor ? 0.134 : 0.87) * (0.81 + 0.16 * Math.sin(t * 0.38) + 0.084 * Math.sin(t * 0.59)),
    ctx.currentTime,
    0.284,
  )
  crackle.forEach((f, i) =>
    f.gain.setTargetAtTime(U['fire' + (i + 1)].value * (indoor !== !!i ? 0.32 : 0.93), ctx.currentTime, 0.11),
  )
}
document.addEventListener('visibilitychange', () => {
  if (ctx) document.hidden ? ctx.suspend() : ctx.resume()
})

export function connectTV(video, position) {
  if (!ctx) init()
  const pan = ctx.createPanner()
  pan.panningModel = 'HRTF'
  pan.distanceModel = 'inverse'
  pan.refDistance = 1.35
  pan.rolloffFactor = 1.65
  pan.setPosition(...position.toArray())
  ctx.createMediaElementSource(video).connect(pan).connect(musicBus)
}

let pedalPan
export function binSound(position, event) {
  if (!enabled || !ctx) return
  if (!pedalPan) {
    pedalPan = ctx.createPanner()
    pedalPan.setPosition(...position.toArray())
    pedalPan.refDistance = 1.4
    pedalPan.connect(master)
  }
  if (event === 'glass') {
    burst(brown, pedalPan, .085, .17, 380)
    for (const delay of [0, .092]) {
      const start = ctx.currentTime + delay
      for (const hz of [936, 2180, 3510]) {
        const tone = ctx.createOscillator(), gain = ctx.createGain()
        tone.frequency.value = hz * (delay ? 1.034 : 1)
        gain.gain.setValueAtTime(.0001, start)
        gain.gain.exponentialRampToValueAtTime((delay ? .026 : .057) * 936 / hz, start + .003)
        gain.gain.exponentialRampToValueAtTime(.0001, start + .29)
        tone.connect(gain).connect(pedalPan)
        tone.start(start)
        tone.stop(start + .3)
      }
    }
  } else if (event === 'land') {
    burst(brown, pedalPan, .14, .27, 258)
    burst(white, pedalPan, .056, .043, 1020, .012, 'bandpass')
  } else {
    const opening = event === 'open'
    burst(white, pedalPan, .062, opening ? .089 : .04, 1860, 0, 'bandpass')
    burst(brown, pedalPan, opening ? .29 : .49, .134, opening ? 580 : 370, .019)
    burst(white, pedalPan, opening ? .22 : .46, .028, 740, .043, 'bandpass')
  }
}

// Cache one small mono bed of rising bubble resonances. Each bubble
// decays within 80 ms. Leave the ends quiet so the loop has no seam.
let spaBubbles
function bubbleBed(){
  if(spaBubbles)return spaBubbles
  const rate=16000
  spaBubbles=ctx.createBuffer(1,4*rate,rate)
  const samples=spaBubbles.getChannelData(0)
  for(let i=0;i<340;i++){
    const start=Math.floor(Math.random()*rate*3.918)
    const frequency=185+Math.random()**2*1260
    const strength=(.015+.06*Math.random())*Math.min(1,430/frequency)
    for(let j=0;j<1280;j++){
      const t=j/rate
      const attack=Math.min(1,j/44)
      samples[start+j]+=strength*attack*Math.exp(-72*t)*Math.sin(6.283*frequency*t*(1+3.4*t))
    }
  }
  return spaBubbles
}
// Allocate sources only within earshot. The jets share the same positional
// bus as the taps, with deeper turbulent bands and a separate bubble layer.
export function runningWater(position, id, spa=false) {
  if (!ctx || !enabled) return
  const pan = ctx.createPanner(), level = ctx.createGain()
  pan.setPosition(...position.toArray())
  pan.refDistance = .82
  pan.rolloffFactor = 1.65
  level.connect(pan).connect(master)
  level.gain.value = 0
  const sources = []
  if(spa){
    const bubbles=ctx.createBufferSource()
    bubbles.buffer=bubbleBed()
    bubbles.loop=true
    bubbles.connect(level)
    bubbles.start()
    sources.push(bubbles)
  }
  const bands=spa?[[white,1740,.046],[brown,270,.25]]:[[white,3300,.058],[brown,760,.21]]
  for (const [buffer,hz,volume] of bands) {
    const source = ctx.createBufferSource(), band = ctx.createBiquadFilter()
    const gain = ctx.createGain(), flutter = ctx.createBufferSource(), depth = ctx.createGain()
    source.buffer = buffer
    source.loop = flutter.loop = true
    source.playbackRate.value = 1 + .037*id
    flutter.buffer = brown
    flutter.playbackRate.value = .08
    depth.gain.value = hz*.6
    flutter.connect(depth).connect(band.frequency)
    band.type = 'bandpass'
    band.frequency.value = hz
    band.Q.value = hz > 1000 ? .68 : 2.4
    gain.gain.value = volume
    source.connect(band).connect(gain).connect(level)
    source.start(0,id*.78)
    flutter.start(0,id*.48)
    sources.push(source,flutter)
  }
  return flow => {
    level.gain.setTargetAtTime(flow,ctx.currentTime,spa && flow ? .15 : .025)
    if (!flow) {
      sources[0].onended = () => pan.disconnect()
      for(const node of sources) node.stop(ctx.currentTime+.1)
    }
  }
}


let player, speakerConnected=false
export let speakerOn = false
export let speakerStops = 0
export function speakerTime() { return player?.currentTime || 0 }
export function toggleSpeaker(position) {
  if (!ctx) init()
  if (!speakerConnected) {
    player ??= new Audio(resources['music-for-speaker.mp3'])
    speakerConnected = true
    player.muted = false
    player.loop = true
    const pan = ctx.createPanner()
    pan.refDistance = 1.4
    pan.rolloffFactor = 0.75
    pan.setPosition(...position.toArray())
    const volume = ctx.createGain()
    volume.gain.value = 0.62
    ctx.createMediaElementSource(player).connect(volume).connect(pan).connect(musicBus)
  }
  if (speakerOn) {
    player.pause()
    player.currentTime = 0
    speakerStops++
    speakerOn = false
    music.gain.setTargetAtTime(0.18, ctx.currentTime, 0.35)
    return
  }
  if (ctx.state === 'suspended') ctx.resume()
  speakerOn = true
  music.gain.setTargetAtTime(0, ctx.currentTime, 0.12)
  player.play().catch(error => {
    if (error.name === 'AbortError') return
    speakerStops++
    speakerOn = false
    music.gain.setTargetAtTime(0.18, ctx.currentTime, 0.35)
    console.warn(error)
  })
}

export function pantrySound(position,event){
  if(!enabled||!ctx)return
  const pan=ctx.createPanner()
  pan.setPosition(...position.toArray())
  pan.refDistance=1.65
  pan.connect(master)
  if(event==='paper'){
    for(let i=0;i<9;i++)
      burst(white,pan,.035+Math.random()*.08,.05+Math.random()*.045,1100+Math.random()*3700,i*.038,'bandpass')
    burst(brown,pan,.19,.13,550)
  }else if(event==='seal'){
    burst(brown,pan,.21,.31,202)
    burst(white,pan,.09,.06,810,.018,'bandpass')
  }else{
    burst(white,pan,.11,.063,1280,0,'bandpass')
    burst(brown,pan,.61,.14,460,.025)
  }
  setTimeout(()=>pan.disconnect(),1100)
}

// Brief, glass-muted two-note contact calls. Reuse the cabin's spatial mix.
export function windowCall(p,tit){
  if(!enabled||!ctx)return
  const pan=ctx.createPanner()
  pan.setPosition(p.x,p.y,p.z)
  pan.refDistance=3
  pan.connect(master)
  const start=ctx.currentTime
  for(let j=0;j<(tit?2:1);j++){
    const osc=ctx.createOscillator(),env=ctx.createGain()
    const t=start+j*.118, f=tit?3950-j*740:2180, d=tit?.087:.19
    osc.frequency.setValueAtTime(f*.88,t)
    osc.frequency.exponentialRampToValueAtTime(f,t+d*.24)
    osc.frequency.exponentialRampToValueAtTime(f*(tit?.74:.79),t+d)
    env.gain.setValueAtTime(0,t)
    env.gain.linearRampToValueAtTime(tit?.032:.043,t+.019)
    env.gain.exponentialRampToValueAtTime(.0001,t+d)
    osc.connect(env).connect(pan)
    osc.start(t);osc.stop(t+d)
  }
  setTimeout(()=>pan.disconnect(),420)
}

export function switchClick(position, on) {
  if (!enabled || !ctx) return
  const pan = ctx.createPanner()
  pan.setPosition(...position.toArray())
  pan.refDistance = 1.25
  pan.connect(master)
  // Detent snapping over centre, followed by the rocker hitting the stop.
  burst(white, pan, .021, .17, on ? 3800 : 3250, 0, 'bandpass')
  burst(brown, pan, .046, .31, on ? 940 : 800, .013)
  burst(white, pan, .028, .074, 1680, .015, 'bandpass')
  setTimeout(() => pan.disconnect(), 350)
}

let stove
export function stoveSound(position, heat, nearby) {
  if (!ctx) return
  if (!enabled || !nearby || !heat) {
    if (stove) {
      const {pan,source,gain}=stove
      gain.gain.setTargetAtTime(0,ctx.currentTime,.08)
      source.stop(ctx.currentTime+.5)
      source.onended=()=>pan.disconnect()
      stove=null
    }
    return
  }
  if (!stove) {
    const pan=ctx.createPanner(), gain=ctx.createGain(), source=ctx.createBufferSource()
    const band=ctx.createBiquadFilter()
    band.type='bandpass'
    band.frequency.value=1760
    source.buffer=white
    source.loop=true
    gain.gain.value=0
    pan.setPosition(...position.toArray())
    pan.refDistance=.84
    pan.rolloffFactor=1.8
    source.connect(band).connect(gain).connect(pan).connect(master)
    source.start()
    stove={source,gain,pan,next:ctx.currentTime+1}
  }
  stove.gain.gain.setTargetAtTime(.034*heat,ctx.currentTime,.22)
  if (ctx.currentTime>stove.next) {
    burst(white,stove.pan,.045,.079*heat,1900+Math.random()*2400,0,'bandpass')
    burst(brown,stove.pan,.078,.105*heat,800,.015)
    stove.next=ctx.currentTime+1.4+Math.random()*5
  }
}

// Reuse the wind noise buffer and listener. Only create sources during a cycle.
let motor
export function vacuumSound(pos,event,speed){
 const stop=event==='stop'||event==='charging'
 if(!ctx)return
 const t=ctx.currentTime
 if(!motor&&enabled){
   const pan=ctx.createPanner()
   pan.refDistance=1.3
   pan.rolloffFactor=1.65
   pan.connect(master)
   const sources=[]
   function layer(freq,level,noise){
     const src=noise?ctx.createBufferSource():ctx.createOscillator()
     const gain=ctx.createGain()
     if(noise){
       src.buffer=white;src.loop=true
       const filter=ctx.createBiquadFilter()
       filter.type='bandpass';filter.frequency.value=freq
       src.connect(filter).connect(gain)
     }else{
       src.frequency.value=freq
       src.connect(gain)
     }
     gain.gain.value=level
     gain.connect(pan)
     src.start()
     sources.push({src,gain})
     return {src,gain}
   }
   motor={pan,sources,fan:layer(1240,0,true),tone:layer(286,0,false),wheel:layer(158,0,true)}
 }
 if(!motor)return
 const {pan,sources,fan,tone,wheel}=motor
 pan.setPosition(pos.x,pos.y+.075,pos.z)
 if(stop||event==='start'){
   const notes=event==='charging'?[660,880,1320]:stop?[784,523]:[523,784]
   notes.forEach((freq,i)=>{
     const osc=ctx.createOscillator(),env=ctx.createGain(),at=t+i*.103
     osc.frequency.value=freq
     env.gain.setValueAtTime(.0001,at)
     env.gain.exponentialRampToValueAtTime(.064,at+.008)
     env.gain.exponentialRampToValueAtTime(.0001,at+.144)
     osc.connect(env).connect(pan)
     osc.start(at);osc.stop(at+.15)
   })
 }
 if(stop){
   for(const {src,gain} of sources){
     gain.gain.setTargetAtTime(0,t,.003)
     src.stop(t+.018)
   }
   setTimeout(()=>pan.disconnect(),650)
   motor=null
   return
 }
 const power=event==='clean'?1:0
 fan.gain.gain.setTargetAtTime(.16*power,t,.17)
 tone.gain.gain.setTargetAtTime(.017*power,t,.15)
 tone.src.frequency.setTargetAtTime(182+power*119+speed*24,t,.2)
 wheel.gain.gain.setTargetAtTime(.41*speed,t,.06)
 wheel.src.playbackRate.setTargetAtTime(.56+speed,t,.08)
}

// Short overlapping splashes and rising air bubbles follow the actual flow.
export function wineSplash(position,level){
  if(!enabled||!ctx)return
  const pan=ctx.createPanner()
  pan.refDistance=.94
  pan.setPosition(position.x,position.y,position.z)
  pan.connect(master)
  burst(white,pan,.22,.073,1150+level*800,0,'bandpass')
  burst(brown,pan,.16,.13,410+level*220,0,'bandpass')
  for(let i=0;i<3;i++){
    const voice=ctx.createOscillator(),env=ctx.createGain()
    const f=(i===0?214:520+Math.random()*740)*(1+.35*level)
    const t=ctx.currentTime+i*.022
    voice.frequency.setValueAtTime(f,t)
    voice.frequency.exponentialRampToValueAtTime(f*1.55,t+.045)
    env.gain.setValueAtTime(.0001,t)
    env.gain.linearRampToValueAtTime(.014,t+.004)
    env.gain.exponentialRampToValueAtTime(.0001,t+.052)
    voice.connect(env).connect(pan)
    voice.start(t);voice.stop(t+.055)
  }
  setTimeout(()=>pan.disconnect(),380)
}

export function checklistSound(final) {
  if (!ctx || !enabled) return
  // Stagger short, filtered bursts to give the nib a little changing pressure.
  for(let i=0;i<12;i++)burst(white,master,.068,.033+.019*Math.sin(.87*i)**2,
    2700+850*Math.sin(i*1.4),i*.035,'bandpass')
  const bell=(hz,delay,volume)=>{
    const start=ctx.currentTime+delay
    for(const ratio of [1,2.01,3.96]){
      const tone=ctx.createOscillator(), envelope=ctx.createGain()
      tone.frequency.value=hz*ratio
      envelope.gain.setValueAtTime(.00001,start)
      envelope.gain.exponentialRampToValueAtTime(volume/(ratio*ratio),start+.009)
      envelope.gain.exponentialRampToValueAtTime(.00001,start+1.12/ratio)
      tone.connect(envelope).connect(master)
      tone.start(start);tone.stop(start+1.14)
    }
  }
  bell(659.25,.21,.069)
  bell(880,.36,.082)
  bell(1318.51,.53,.062)
  if(final){
    for(const [i,hz] of [987.77,987.77,987.77,1174.66,1479.98,1975.53].entries())
      bell(hz,.91+[0,.16,.32,.64,.8,.98][i],.06)
  }
}

// Decode on checklist progress, outside the initial loading path.
let audioDay=0
let voices,
  speaking,
  queue = Promise.resolve()
export function preloadVoices() {
  if (!ctx || voices) return
  voices = speech.map(async (_, i) => {
    try {
      const response = await fetch(resources['guest-' + i + '.mp3'])
      if (!response.ok) throw Error('Missing guest voice ' + i)
      const audio = await ctx.decodeAudioData(await response.arrayBuffer())
      const envelope = Uint8Array.from(atob(speech[i]), c => c.charCodeAt(0))
      const performanceKeys = delivery[i] ? Uint8Array.from(atob(delivery[i]), c => c.charCodeAt(0)) : null
      return { audio, envelope, performanceKeys }
    } catch (e) {
      console.warn(e)
      return null
    }
  })
}

const mouthPosition = V()
export function voicePose(g) {
  if (speaking?.guest !== g) return 0
  const { pan, start, envelope } = speaking
  if (g.lipPoint) g.head.localToWorld(mouthPosition.copy(g.lipPoint))
  else (g.mouth || g.head).getWorldPosition(mouthPosition)
  const { x, y, z } = mouthPosition
  const height = g.mouth || g.lipPoint ? y : y + 0.04
  const air = speaking.departureAir
  if (air) {
    // Keep the source attached to the moving head, even outside the frustum.
    const now = ctx.currentTime
    if (speaking.positioned && pan.positionX) {
      pan.positionX.setTargetAtTime(x, now, .025)
      pan.positionY.setTargetAtTime(height, now, .025)
      pan.positionZ.setTargetAtTime(z, now, .025)
    } else {
      pan.setPosition(x, height, z)
      speaking.positioned = true
    }
    const outside = Math.max(0, Math.min(1, .5 + g.p.z / 2))
    const range = Math.max(0, mouthPosition.distanceTo(camera.position) - 2)
    const separation = Math.abs(outside - U.exterior.value)
    air.frequency.setTargetAtTime(18000 / (1 + range * (.055 + .14 * separation)), now, .09)
  } else pan.setPosition(x, height, z)
  if (speaking.callGain) {
    // Crossfade on the stairs. Keep the panner's distance law on both floors.
    const level = Math.max(0, Math.min(1, (y-camera.position.y-.35)/1.95))
    const downstairs = level*level*(3-2*level)
    const now = ctx.currentTime
    speaking.callGain.gain.setTargetAtTime(1+.62*downstairs,now,.055)
    speaking.wet.gain.setTargetAtTime(.105+.095*downstairs,now,.075)
  } else if(air || g.talking>=28){
    const room=Math.max(0,Math.min(1,.5-g.p.z*.65))
    speaking.wet.gain.setTargetAtTime(.016+.089*room,ctx.currentTime,.09)
  }
  const art = g.voice.art
  const seconds = ctx.currentTime - start
  if (art) {
    art.setScalar(0)
    g.voice.seconds = Math.max(0,seconds)
  }
  const f = seconds * 50
  if (f < 0 || f >= envelope.length / 4 - 1) {
    if(art){
      g.voice.press.value=g.voice.z=g.voice.w=0
      g.voice.mandible=-1
    }
    return 0
  }
  const k = Math.floor(f), offset = 4 * k, t = f - k
  if (art && speaking.performanceKeys){
    return sampleSpeech(g.voice,envelope,speaking.performanceKeys,offset,t)
  }
  g.voice.press.value = sample(envelope, offset + 3, t)
  g.voice.z = sample(envelope, offset + 1, t)
  g.voice.w = sample(envelope, offset + 2, t)
  return sample(envelope, offset, t)
}

function sample(data, k, t) {
  // Slope-limited Hermite interpolation between 20 ms phonetic keys.
  // Zero tangents at extrema keep a closed lip sealed and prevent overshoot.
  const a=data[k], b=data[k+4], d=b-a
  if (!d) return a/255
  const before=k>=4 ? a-data[k-4] : 0
  const after=k+8<data.length ? data[k+8]-b : 0
  const enter=before*d>0 ? 2*before*d/(before+d) : 0
  const leave=after*d>0 ? 2*after*d/(after+d) : 0
  return (a+t*(enter+t*(3*d-2*enter-leave+t*(enter+leave-2*d))))/255
}

// Decode adjacent pairs directly into the speaker's persistent uniform.
// The same audio cursor drives articulation and accents, including dropped frames.
function sampleDelivery(out, data, k, t) {
  const a=data[k], b=data[k+2], c=data[k+1], d=data[k+3]
  const u=1-t
  out.set(((a>>4)*u+(b>>4)*t)/15, ((a&15)*u+(b&15)*t)/15,
          ((c>>4)*u+(d>>4)*t-7)/7, ((c&15)*u+(d&15)*t)/15)
}

// The jaw has more inertia than the lips. A short asymmetric kernel in
// audio time anticipates a vowel and lets the chin finish the preceding
// one during a brief consonant seal. Sampling by time also handles seeks.
function sampleJaw(data,offset,t){
  const end=data.length-8
  const key=Math.max(0,offset-4),next=Math.min(end,offset+4)
  const current=sample(data,offset,t)
  return .39*current+.28*sample(data,key,t)+.15*sample(data,next,t)
    +.13*sample(data,Math.max(0,key-4),t)+.05*sample(data,Math.min(end,next+4),t)
}

// Fast lip seal, anticipatory rounding and slower jaw travel all sample
// the same recording cursor. A missed frame cannot postpone a consonant.
function sampleSpeech(voice,track,delivery,offset,t){
  const art=voice.art
  sampleDelivery(art,delivery,offset/2,t)
  voice.mandible=sampleJaw(track,offset,t)
  const jaw=sample(track,offset,t)
  const seal=sample(track,offset+3,t)
  const round=sample(track,offset+1,t),wide=sample(track,offset+2,t)
  const next=Math.min(track.length-8,offset+4),prior=Math.max(0,offset-4)
  const anticipatory=sample(track,next+1,t),trail=sample(track,prior+2,t)
  const active=Math.min(1,7*(jaw+round+wide+seal))
  // Keep F/V contact on the lower lip. A bilabial closure has priority
  // over the preceding vowel, including the 20 ms on either side.
  const contact=seal>.48 ? Math.max(seal,.92*sample(track,prior+3,t),.94*sample(track,next+3,t)) : seal
  voice.press.value=seal+(contact-seal)*Math.max(0,Math.min(1,(seal-.48)*5))
  const free=active*(1-seal)*(1-.72*art.y)
  // Anticipate the next rounded vowel across a short tongue consonant.
  // Leave rests, dental contact and closed lips to the recording.
  const ahead=sample(track,Math.min(track.length-8,next+4)+1,t)
  const prep=Math.max(anticipatory,.68*ahead)
  voice.z=round+(.31+.13*art.x)*free*Math.max(0,prep-round)
  voice.w=wide+.23*free*Math.max(0,trail-wide)*(1-voice.z)
  return jaw
}

async function line(guest, index, delay) {
  const day=audioDay
  const clip = await voices[index]
  if (!clip || day!==audioDay) return
  const source = ctx.createBufferSource(),
    pan = ctx.createPanner()
  source.buffer = clip.audio
  const departureAir = (index === 22 || index === 38) ? ctx.createBiquadFilter() : null
  pan.refDistance = index===38 ? 4 : departureAir ? 1.85 : 2.5
  pan.rolloffFactor = index===38 ? .56 : departureAir ? .9 : .52
  pan.panningModel = 'HRTF'
  const callGain = index === 34 ? ctx.createGain() : null
  if (departureAir) {
    departureAir.type = 'lowpass'
    departureAir.frequency.value = 18000
    departureAir.Q.value = -3
    source.connect(departureAir).connect(pan)
  } else if (callGain) source.connect(callGain).connect(pan)
  else source.connect(pan)
  pan.connect(master)
  // Short diffuse room reflections, shared by the dry and reflected spatial signal.
  const room = ctx.createConvolver(),
    wet = ctx.createGain()
  const impulse = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.36), ctx.sampleRate)
  const data = impulse.getChannelData(0)
  for (let j = Math.floor(0.018 * ctx.sampleRate); j < data.length; j++)
    data[j] = (2 * Math.random() - 1) * Math.exp((-6 * j) / data.length)
  room.buffer = impulse
  wet.gain.value = (departureAir || index>=28) && guest.p.z>0 ? .016 : index === 16 || index === 17 ? .025 : .105
  pan.connect(room).connect(wet).connect(master)
  const start = ctx.currentTime + delay
  guest.talking = index
  speaking = { guest, source, pan, start, wet, callGain, departureAir, envelope: clip.envelope, performanceKeys: clip.performanceKeys }
  voicePose(guest)
  if (DEBUG) console.log('guest-line', index, start, clip.audio.duration, guest.p.z, guest.settle)
  try {
    await new Promise((resolve) => {
      source.onended = resolve
      source.start(start)
      showLine(ctx,source,index,start)
    })
  } finally {
    clearLine(source)
    callGain?.disconnect()
    departureAir?.disconnect()
    guest.talking = null
    if(speaking?.source===source)speaking = null
    source.disconnect()
    setTimeout(() => {
      pan.disconnect()
      room.disconnect()
      wet.disconnect()
    }, 400)
  }
}

let responsePending = false
export function exchange(guests, first, valid, notBefore) {
  preloadVoices()
  if (!voices) return
  const day=audioDay
  const response = first === 4
  if (response && responsePending) return
  if (response) responsePending = true
  queue = queue
    .then(async () => {
      await voices[first]
      if (day!==audioDay || (valid && !valid())) return
      musicBus.gain.setTargetAtTime(0.55, ctx.currentTime, 0.1)
      try {
        await line(guests[0], first, first >= 12 ? 0 : notBefore ? Math.max(.08, notBefore - performance.now() / 1000) : first === 8 ? .42 : first === 6 ? .48 : first >= 5 ? .16 : first === 2 ? 0.22 : 0.025)
        if (day===audioDay && guests.length > 1 && (!valid || valid())) await line(guests[1], first + 1, first === 30 || first === 32 || first === 36 ? 0 : first === 8 ? 0.52 : first === 0 ? 0.38 : 0.26)
      } finally {
        if(day!==audioDay)return
        if (response) responsePending = false
        musicBus.gain.setTargetAtTime(1, ctx.currentTime, 0.38)
      }
    })
    .catch(console.warn)
  return queue
}

// Short, spatial table sounds through the existing mute and distance controls.
export function tableSound(position, event) {
  if (!enabled || !ctx || ctx.state !== 'running') return
  const pan = ctx.createPanner()
  pan.refDistance = .65
  pan.setPosition(position.x, position.y, position.z)
  pan.connect(master)
  const pitch = .94 + .12 * Math.random()
  if(['crunch','snap','bread','scrub','splash','wood','ceramic'].includes(event)){
    if(event==='wood')burst(brown,pan,.13,.17,228*pitch)
    else if(event==='ceramic'){
      burst(brown,pan,.056,.093,510)
      for(const hz of [936,1580,2624]){
        const osc=ctx.createOscillator(),gain=ctx.createGain()
        osc.frequency.value=hz*pitch
        gain.gain.setValueAtTime(.013,ctx.currentTime)
        gain.gain.exponentialRampToValueAtTime(.00001,ctx.currentTime+.21)
        osc.connect(gain).connect(pan);osc.start();osc.stop(ctx.currentTime+.23)
      }
    }else if(event==='scrub'||event==='splash'){
      burst(white,pan,.22,.038,(event==='scrub'?1240:2850)*pitch,0,'bandpass')
      burst(brown,pan,.18,.096,671*pitch,.048,'bandpass')
    }else{
      const crunch=event==='crunch',soft=event==='bread'
      for(let i=0;i<(crunch?8:3);i++)
        burst(white,pan,soft?.09:.031,(soft?.011:.049)/(1+i*.33),
          (soft?900:crunch?3300:1920)*pitch*(.7+.6*Math.random()),.024*i,'bandpass')
      burst(brown,pan,.116,.08,soft?350:720,.018,'bandpass')
    }
  }else if (event === 'chew' || event === 'sip') {
    const sip = event === 'sip'
    burst(brown,pan,sip?.36:.105,.052,540*pitch,0,'bandpass')
    burst(white,pan,.082,.012,(sip?730:1630)*pitch,.064,'bandpass')
  } else {
    const glass = event === 'glass'
    burst(brown,pan,.055,.09,460)
    for (const f of glass ? [1280, 2650] : [2450, 3790]) {
      const osc=ctx.createOscillator(), gain=ctx.createGain(), t=ctx.currentTime
      osc.frequency.value=f*pitch
      gain.gain.setValueAtTime(.009,t)
      gain.gain.exponentialRampToValueAtTime(.00001,t+(glass?.24:.12))
      osc.connect(gain).connect(pan)
      osc.start(t)
      osc.stop(t+.25)
    }
  }
  setTimeout(()=>pan.disconnect(),600)
}

export function sleepVolume(quiet) {
  if (ctx && enabled) master.gain.setTargetAtTime(quiet ? .39 : .75,ctx.currentTime,quiet ? 1.3 : .48)
}

export function stopGuestVoices(){
  audioDay++
  queue=Promise.resolve()
  responsePending=false
  clearLine(speaking?.source)
  speaking?.source.stop()
  speaking=null
  if(ctx)musicBus.gain.setTargetAtTime(1,ctx.currentTime,.15)
}
export function resetSound(){
  resetMeows()
  stopGuestVoices()
  nextCall=0
  if(!ctx)return
  if(motor){
    for(const {src} of motor.sources)src.stop()
    motor.pan.disconnect()
    motor=null
  }
  speakerOn=false
  player?.pause()
  if(player)player.currentTime=0
  soundtrack.currentTime=0
  music.gain.setTargetAtTime(.18,ctx.currentTime,.15)
  updateHearing(0,performance.now()*.001)
}

// Twelve calls trimmed to 1.2 s slots. Decode once, off the startup path.
let calls, envelope, loadingCalls, call, hungry=false, fed=false, nextMeow=0, lastMeow=-1
export function hungryEntry(){
  if(fed || hungry)return
  hungry=true
  loadCalls()
}
let retryMeow=0
function loadCalls(){
  if(!calls && !loadingCalls && ctx && ctx.currentTime>=retryMeow){
    loadingCalls=fetch(resources['hungry-cat.mp3']).then(r=>r.arrayBuffer())
      .then(data=>ctx.decodeAudioData(data)).then(buffer=>{
        const samples=buffer.getChannelData(0)
        const levels=new Float32Array(720)
        for(let i=0;i<levels.length;i++){
          const start=Math.floor(i*buffer.sampleRate/50)
          const end=Math.min(samples.length,Math.floor((i+1)*buffer.sampleRate/50))
          let power=0
          for(let j=start;j<end;j++)power+=samples[j]*samples[j]
          levels[i]=Math.min(1,9*Math.sqrt(power/Math.max(1,end-start)))
        }
        envelope=levels
        calls=buffer
      }).catch(()=>{loadingCalls=null;retryMeow=ctx.currentTime+10})
  }
}
function quietCat(){
  if(!call)return
  const t=ctx.currentTime
  call.gain.gain.setTargetAtTime(0,t,.022)
  call.source.stop(t+.11)
  call=null
  nextMeow=t+2
}
export function finishFeeding(){
  fed=true
  hungry=false
  quietCat()
}
function resetMeows(){
  quietCat()
  fed=hungry=false
  retryMeow=nextMeow=0
  lastMeow=-1
}
export function catCall(head,blocked){
  if(!hungry || !ctx)return 0
  if(!calls){
    if(!loadingCalls)loadCalls()
    return 0
  }
  if(blocked || !enabled || speaking || ctx.state!=='running'){
    quietCat()
    return 0
  }
  const time=ctx.currentTime
  if(!call && time>=nextMeow){
    const index=(lastMeow+1+Math.floor(Math.random()*11))%12
    lastMeow=index
    const source=ctx.createBufferSource(),pan=ctx.createPanner(),gain=ctx.createGain()
    source.buffer=calls
    pan.refDistance=1.55
    gain.gain.value=.49
    source.connect(pan).connect(gain).connect(master)
    call={source,pan,gain,index,time}
    source.onended=()=>{
      if(call?.source===source)call=null
      source.disconnect();pan.disconnect();gain.disconnect()
    }
    source.start(time,index*1.2,1.2)
    nextMeow=time+6+Math.random()*6
  }
  if(!call)return 0
  head.getWorldPosition(mouthPosition)
  call.pan.setPosition(mouthPosition.x,mouthPosition.y,mouthPosition.z)
  const frame=Math.floor((time-call.time)*50)
  return frame<60 ? envelope[call.index*60+frame] : 0
}

// A single distant emitter. Preserve loop phase across doorway crossings.
// Camera culling controls drawing only, never the acoustic envelope.
let mountainClip, loadingMountain, mountainLoop, mountainEpoch
export function mountainBreath(position, strength) {
  if (!ctx) return
  const now = ctx.currentTime
  if (!position) {
    mountainEpoch = undefined
    // Permanent departure supersedes even a pending indoor fade.
    if (mountainLoop) {
      mountainLoop.gain.setTargetAtTime(0, now, .002)
      mountainLoop.source.stop(now + .01)
      mountainLoop = null
    }
    return
  }
  if (!enabled || !strength) {
    if (mountainLoop) {
      const {source, gain} = mountainLoop
      if (mountainLoop.stopAt === undefined) {
        gain.setTargetAtTime(0, now, .055)
        mountainLoop.stopAt = now + .4
        mountainLoop.last = -1
      }
      // A quick step outside reverses the fade on the same source.
      if (now < mountainLoop.stopAt) return
      source.stop(Math.max(now, mountainLoop.stopAt))
      mountainLoop = null
    }
    return
  }
  if (!mountainClip) {
    loadingMountain ??= fetch(resources['troll-breath.mp3'])
      .then(r => r.arrayBuffer()).then(bytes => ctx.decodeAudioData(bytes))
      .then(buffer => { mountainClip = buffer })
      .catch(e => console.warn('Mountain audio unavailable', e))
    return
  }
  if (!mountainLoop) {
    const source = ctx.createBufferSource(), filter = ctx.createBiquadFilter()
    const pan = ctx.createPanner(), level = ctx.createGain()
    source.buffer = mountainClip
    source.loop = true
    filter.type = 'lowpass'
    filter.frequency.value = 1800
    filter.Q.value = -.8
    pan.setPosition(position.x, position.y, position.z)
    pan.refDistance = 32
    pan.rolloffFactor = 1
    level.gain.value = 0
    source.connect(filter).connect(pan).connect(level).connect(master)
    source.onended = () => {
      source.disconnect()
      filter.disconnect()
      pan.disconnect()
      level.disconnect()
    }
    mountainEpoch ??= now
    source.start(now, (now - mountainEpoch) % mountainClip.duration)
    mountainLoop = {source, gain: level.gain, last: -1}
  }
  mountainLoop.stopAt = undefined
  if (Math.abs(strength - mountainLoop.last) > .005) {
    mountainLoop.gain.setTargetAtTime(.75 * strength, now, .45)
    mountainLoop.last = strength
  }
}

// Short air resonance and glass overtones at each wrist reversal.
export function bottleShake(position,force,wet){
  if(!enabled || !ctx)return
  const pan=ctx.createPanner(), now=ctx.currentTime
  pan.refDistance=1
  pan.setPosition(position.x,position.y,position.z)
  pan.connect(master)
  burst(brown,pan,.095,.12*force,315,0,'bandpass')
  if(wet)burst(white,pan,.058,.026*force,1380,.037,'bandpass')
  for(const hz of [176,802,1276]){
    const tone=ctx.createOscillator(), env=ctx.createGain()
    tone.frequency.value=hz*(.98+.025*force)
    env.gain.setValueAtTime(0,now)
    env.gain.linearRampToValueAtTime(force*(hz===176?.032:.006),now+.008)
    env.gain.exponentialRampToValueAtTime(.0001,now+.15)
    tone.connect(env).connect(pan)
    if(hz===1276)tone.onended=()=>pan.disconnect()
    tone.start(now)
    tone.stop(now+.17)
  }
}

// Short positional transients share the outdoor snow and wind noise buffers.
export function mooseSound(p, breath=false, force=1) {
  if(!enabled || !ctx)return
  const pan=ctx.createPanner()
  pan.refDistance=breath?2.8:5.2
  pan.setPosition(p.x,p.y,p.z)
  pan.connect(master)
  if(breath){
    burst(brown,pan,.41,.26,395,0,'bandpass')
    burst(white,pan,.35,.072,813,.043,'bandpass')
    burst(brown,pan,.24,.17,248,.097)
  }else{
    const t=ctx.currentTime, pitch=(.94+.12*Math.random())/Math.sqrt(force)
    const thump=ctx.createOscillator(), weight=ctx.createGain()
    thump.frequency.setValueAtTime(111*pitch,t)
    thump.frequency.exponentialRampToValueAtTime(42*pitch,t+.135)
    weight.gain.setValueAtTime(0,t)
    weight.gain.linearRampToValueAtTime(.54*force,t+.009)
    weight.gain.exponentialRampToValueAtTime(.0001,t+.24)
    thump.connect(weight).connect(pan)
    thump.start(t);thump.stop(t+.25)
    burst(brown,pan,.27,1.13*force,172*pitch)
    burst(brown,pan,.17,.66*force,570*pitch,.012)
    burst(white,pan,.24,.23*force,1530*pitch,.024,'bandpass')
    for(let i=0;i<5;i++)burst(white,pan,.058,.12*force,1100+Math.random()*2600,Math.random()*.105,'bandpass')
  }
  setTimeout(()=>pan.disconnect(),720)
}

// Decode alongside the rig, before the user gesture creates the live context.
export async function loadWildlifeCall(file){
  try{
    const response=await fetch(resources[file])
    if(!response.ok)throw Error('Missing '+file)
    const bytes=await response.arrayBuffer()
    return await new OfflineAudioContext(1,1,32000).decodeAudioData(bytes)
  }catch(e){console.warn(file+' unavailable',e)}
}

export function playWildlifeCall(buffer,p,range=5,level=.48){
  if(!buffer || !ctx)return
  const source=ctx.createBufferSource(), pan=ctx.createPanner(), gain=ctx.createGain()
  source.buffer=buffer
  pan.refDistance=range
  pan.panningModel='HRTF'
  pan.setPosition(p.x,p.y,p.z)
  gain.gain.value=level
  source.connect(gain).connect(pan).connect(master)
  const call={
    active:true,
    move(pos){
      pan.positionX.setTargetAtTime(pos.x,ctx.currentTime,.018)
      pan.positionY.setTargetAtTime(pos.y,ctx.currentTime,.018)
      pan.positionZ.setTargetAtTime(pos.z,ctx.currentTime,.018)
    }
  }
  source.onended=()=>{
    call.active=false
    source.disconnect();gain.disconnect();pan.disconnect()
  }
  source.start()
  return call
}
