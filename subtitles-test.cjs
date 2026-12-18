const fs=require('node:fs'),assert=require('node:assert/strict')
const {chromium}=require('playwright-core')
const script=require('esbuild').buildSync({entryPoints:['subtitles.js'],format:'iife',globalName:'subs',write:false}).outputFiles[0].text
async function test(){
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']})
 try{
 const p=await b.newPage()
 const html=fs.readFileSync('layout.html','utf8')
 await p.route('https://game.test/**',r=>r.fulfill({contentType:'text/html',body:html}))
 await p.goto('https://game.test/')
 await p.addScriptTag({content:script})
 const files=fs.readdirSync('.').filter(f=>/^guest-\d+\.mp3$/.test(f))
 const count=await p.evaluate(async files=>{
   document.querySelector('#loading').remove()
   game.inert=false
   subs.setupSubtitles()
   if(!english.checked)throw Error('default')
   const ctx=new AudioContext()
   for(const [id,data] of files){
     const buf=await ctx.decodeAudioData(Uint8Array.from(atob(data),x=>x.charCodeAt()).buffer)
     let prev=0
     for(const [start,text,end] of subs.english[id]){
       if(start<prev || !text || start>=buf.duration || end>buf.duration)throw Error('Invalid cue '+id)
       prev=end||start
     }
   }
   await ctx.close()
   const clock={currentTime:0},a={buffer:{duration:7.47}},b={buffer:{duration:3.71}}
   subs.showLine(clock,a,18,1)
   if(subtitles.textContent)throw Error('scheduled too soon')
   clock.currentTime=1.32
   await new Promise(requestAnimationFrame)
   if(!subtitles.textContent.includes('Ho,'))throw Error('start')
   clock.currentTime=4.47
   await new Promise(requestAnimationFrame)
   if(subtitles.textContent)throw Error('pause')
   subs.showLine(clock,b,23,3)
   subs.clearLine(a)
   if(!subtitles.textContent.includes('Santa'))throw Error('replacement')
   english.click()
   if(subtitles.textContent)throw Error('toggle')
   english.click()
   if(!subtitles.textContent)throw Error('resume')
   subs.clearLine(b)
   if(subtitles.textContent)throw Error('interrupt')
   return subs.english.length
 },files.map(f=>[+f.match(/\d+/)[0],fs.readFileSync(f,'base64')]))
 assert.equal(count,files.length)
 for(const [width,height] of [[1280,720],[320,640],[640,320]]){
   await p.setViewportSize({width,height})
   await p.evaluate(()=>{
    document.body.classList.add('walking')
    action.hidden=sip.hidden=false
    for(const [,text] of subs.english.flat()){
      subtitles.textContent=text
      const r=subtitles.getBoundingClientRect()
      if(r.left<0||r.top<0||r.bottom>sip.getBoundingClientRect().top||r.right>innerWidth)throw Error(text)
    }
   })
 }
 console.log(count,'MP3s, timing, interruption, toggling and responsive layouts passed')
 }finally{await b.close()}
}
test().catch(e=>{console.error(e);process.exitCode=1})
