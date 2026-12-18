const fs=require('fs'),{chromium}=require('playwright-core')
const src=fs.readFileSync('moose.js','utf8')
;(async()=>{
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage']})
try{
const p=await b.newPage()
p.on('console',msg=>console.log(msg.text().slice(-800)))
await p.addScriptTag({content:require('esbuild').buildSync({entryPoints:[require.resolve('three')],format:'iife',globalName:'T',bundle:true,write:false}).outputFiles[0].text})
console.log(await p.evaluate(src=>{
 const scene=new T.Scene(),gl=new T.WebGLRenderer({preserveDrawingBuffer:true}),camera=new T.PerspectiveCamera(50,1.6,.05,100)
 const U={solar:{value:new T.Vector3(1,1,0).normalize()},tm:{value:2.32},skyRatio:{value:new T.Vector3(.43,.48,.56)},sunTint:{value:new T.Vector3(.66,.31,.17)}}
 const smooth=T.MathUtils.smoothstep,height=()=>0
 gl.setSize(960,600);camera.position.set(0,1.55,8);camera.lookAt(0,.55,0)
 const snow=eval('('+src+')')()
 for(let i=0;i<3;i++)snow.impact(new T.Vector3(i*2-2,0,0),1.64+i*.26,new T.Vector3(-1,0,0),1.1,9)
 snow.update(2.32);gl.render(scene,camera)
 const c=gl.getContext(),pixels=new Uint8Array(960*600*4);c.readPixels(0,0,960,600,c.RGBA,c.UNSIGNED_BYTE,pixels)
 const lit=pixels.filter((x,i)=>i%4===0&&x>3).length
 if(lit<200||gl.info.render.calls!==1||c.getError())throw Error('powder render '+lit)
 const points=gl.info.render.points
 gl.setSize(640,360)
 snow.update(2.32)
 gl.render(scene,camera)
 const reduced=gl.info.render.points
 if(reduced>=points||!reduced||gl.info.render.calls!==1)throw Error('particle LOD')
 snow.update(4)
 gl.render(scene,camera)
 if(gl.info.render.calls)throw Error('expired plume')
 snow.dispose()
 gl.dispose()
 return {lit,points,reduced}
},src.slice(src.indexOf('function powder()'),src.indexOf('export async function'))))
}finally{await b.close()}
})()
