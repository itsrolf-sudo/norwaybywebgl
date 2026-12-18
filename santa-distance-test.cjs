const {chromium}=require('playwright-core')
const assert=require('node:assert/strict')
const js=require('fs').readFileSync('sound.js','utf8').split('const mouthPosition = V()')[1].split('let responsePending')[0].replace('export function','function')
;(async()=>{
 const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const page=await browser.newPage()
 const result=await page.evaluate(async js=>{
   const ctx=new OfflineAudioContext(2,96000,48000),master=ctx.destination
   const audio=ctx.createBuffer(1,96000,48000)
   audio.getChannelData(0).forEach((_,i,a)=>a[i]=.2*Math.sin(i*Math.PI/60))
   const voices=[];voices[22]={audio,envelope:new Uint8Array(400)}
   const mouthPosition={distanceTo(){return Math.hypot(this.x,this.z)}}
   const camera={position:{}},U={exterior:{value:0}}
   let audioDay=0,speaking,range=1
   const DEBUG=false,showLine=()=>{},clearLine=()=>{}
   const g={p:{z:-2},voice:{press:{}},head:{getWorldPosition(v){Object.assign(v,{x:0,y:-.04,z:-range})}}}
   const api=eval(js+';({line,voicePose})')
   const finished=api.line(g,22,0)
   await Promise.resolve()
   const pause=ctx.suspend(.6)
   const rendered=ctx.startRendering()
   await pause
   range=9;g.p.z=6;api.voicePose(g)
   await ctx.resume()
   const out=await rendered
   await finished
   const rms=t=>Math.sqrt(out.getChannelData(0).slice(t*48000,t*48000+12000).reduce((s,v)=>s+v*v,0)/12000)
   return [rms(.3),rms(1.5)]
 },js)
 console.log('Near and distant RMS',result)
 assert(result[1]>0 && result[1]<.4*result[0])
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1})
