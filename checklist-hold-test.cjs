const assert=require('node:assert/strict')
const src=require('node:fs').readFileSync('checklist.js','utf8')
const handlers={},window={addEventListener:(k,f)=>handlers[k]=f}
let time=0,deadline,fire,count=0
const cancel=new Function('window','document','setTimeout','clearTimeout','prepareTasks',`
let done=1,nextTask
const tasks=['cat','food','wine'],allTasks=7,prepared=()=>done===7,mark=()=>{},render=()=>{}
${src.slice(src.indexOf('  let chord='),src.indexOf('  let noticeTimer')).replace(/import\(.*$/m,'')}
return cancelHold`)(window,window,(fn,ms)=>{fire=fn;deadline=time+ms},()=>{fire=null},missing=>{
  assert.deepEqual(missing,['food','wine']);count++
})
const tick=ms=>{time+=ms;if(fire&&time>=deadline){const f=fire;fire=null;f()}}
const down=(code,repeat=false)=>handlers.keydown({code,repeat})
for(const reset of [handlers.blur,handlers.visibilitychange,cancel]){
 down('KeyJ');down('KeyK');tick(2999);reset();tick(1);assert.equal(count,0)
}
down('KeyK');tick(4000);down('KeyJ');tick(2999);handlers.keyup({code:'KeyK'});tick(10)
down('KeyK');tick(2999);down('KeyJ',true);assert.equal(count,0);tick(1);assert.equal(count,1)
tick(6000);assert.equal(count,1)
console.log('Hold timing, cancellation, partial progress and one-shot completion passed')
