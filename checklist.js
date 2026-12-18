// One bit per line. Game events can arrive before the menu is mounted.
// Start decoding alongside cabin assets, before the player enters.
const art = document.getElementById('checklistArt')
const decoded = art.decode().then(()=>true,()=>false)
const tasks = ['cat','groceries','food','wine']
const labels = ['Feed the cat','Get the groceries in the refrigerator','Serve the food','Serve the wine']
export let resetChecklist
let done=0, render
export let nextTask = tasks[0]
const allTasks=(1<<tasks.length)-1
export const prepared = () => done === allTasks
export function complete(task) {
  const index=tasks.indexOf(task)
  if(index<0 || done & (1<<index))return
  done |= 1<<index
  nextTask=tasks.find((_,i)=>!(done & (1<<i)))
  render?.(index)
  const final=prepared()
  import('./family.js').then(({familyProgress})=>familyProgress(final && prepared()))
}

const strokes=[
 ['M102 113 C153 114 215 108 273 109 S335 109 350 112'],
 ['M101 238 Q182 231 245 234 T451 232','M109 281 Q172 276 214 278 T284 275'],
 ['M102 341 C154 339 201 336 254 338 Q287 339 337 334'],
 ['M104 405 Q166 400 229 401 T336 398'],
]
// Reuse the original handwritten numerals beside the remaining rows.
const bounds=[39,205,314,370]
const heights=[102,109,56,60]
const numerals=[0,148,211,315]
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
export function installChecklist(sound, releaseControls, showAtStart, resumeLook, prepareTasks){
  const mini=document.querySelector('#checklist')
  const dialog=document.querySelector('#tasks')
  const sheet=dialog.querySelector('.sheet')
  const notice=document.querySelector('#readyNote')
  const paper=document.createElementNS('http://www.w3.org/2000/svg','svg')
  paper.setAttribute('viewBox','34 39 475 408')
  paper.setAttribute('class','paper')
  paper.setAttribute('aria-hidden','true')
  // Sample separate strips of the original paper at native resolution.
  // The first line is traced over blank paper to separate the supplied ink.
  paper.innerHTML=`<defs><image id="noteSource" width="540" height="675"/>
  <clipPath id="paperEdge"><path d="M35 40L228 39 423 40 508 43 506 139 507 320 505 443 40 446 35 443 35 330 34 143Z"/></clipPath></defs>
  <g clip-path="url(#paperEdge)">
  <svg x="0" y="366" width="540" height="81" viewBox="0 556 540 81"><use href="#noteSource"/></svg>
  ${tasks.map((task,i)=>`<g data-task="${task}" transform="translate(0 ${i?-64:0})">
   <svg x="0" y="${bounds[i]}" width="540" height="${heights[i]+3}" viewBox="0 ${bounds[i]} 540 ${heights[i]+3}"><use href="#noteSource"/></svg>
   ${i?`<svg x="50" y="${bounds[i]+3}" width="50" height="52" viewBox="50 ${numerals[i]} 50 52"><use href="#noteSource"/></svg>`:''}
   ${i===0?`<svg x="98" y="88" width="258" height="42" viewBox="98 559 258 42"><use href="#noteSource"/></svg>
    <path class="script" d="M120 96L114 124M113 98Q126 94 135 94M111 110L128 107
    M131 117Q144 112 140 108Q135 105 131 115Q128 127 143 119L149 115Q160 111 157 108Q152 105 148 115Q145 127 161 117
    M177 112C169 104 159 122 166 122Q172 122 181 104L185 95Q173 117 178 121Q180 123 184 119
    M221 94Q202 128 216 121L220 118M206 109L227 106M238 93L226 121Q240 101 240 111L239 121L243 119
    M247 116Q260 111 257 108Q252 105 247 114Q244 126 260 117
    M285 108Q281 102 275 111Q269 125 286 117M302 109Q298 104 291 112Q284 124 296 117L303 107Q295 123 306 117
    M322 94Q302 132 320 116M307 106L328 104"/>`:''}
   ${strokes[i].map(d=>`<path class="strike" pathLength="1" d="${d}"/>`).join('')}
   </g>`).join('')}</g>`
  mini.append(paper)
  const source=paper.querySelector('#noteSource')
  source.addEventListener('load',()=>{
    if(prepared())return
    mini.hidden=false
    if(showAtStart)open()
  },{once:true})
  decoded.then(ok=>{if(ok)source.setAttribute('href',art.src)})
  const lines=[...paper.querySelectorAll('[data-task]')]
  const status=dialog.querySelector('ol')
  labels.forEach(()=>status.append(document.createElement('li')))
  function mark(i) {
    const checked=!!(done & (1<<i))
    lines[i].classList.toggle('done',checked)
    status.children[i].textContent=labels[i]+(checked?', completed':', pending')
    mini.setAttribute('aria-label','Christmas dinner checklist, '+lines.filter((_,n)=>done&(1<<n)).length+' of '+tasks.length+' complete')
  }
  tasks.forEach((_,i)=>mark(i))
  const badge=document.createElement('span')
  badge.className='taskProgress'
  badge.setAttribute('role','status')
  mini.after(badge)
  let pulse, flash
  let closing=false
  function animate(open){
    const a=mini.getBoundingClientRect(),b=sheet.getBoundingClientRect()
    const from='translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px) scale('+a.width/b.width+') rotate(-4deg)'
    return sheet.animate([{transform:from},{transform:'none'}],{
      duration:reduced()?0:open?330:235,easing:'cubic-bezier(.18,.78,.26,1)',direction:open?'normal':'reverse'
    })
  }
  function open(){
    if(prepared() || dialog.open || mini.hidden)return
    pulse?.cancel()
    flash?.cancel()
    releaseControls()
    if(document.pointerLockElement)document.exitPointerLock()
    mini.style.opacity='0'
    sheet.prepend(paper)
    dialog.showModal()
    animate(true)
  }
  function close(){
    if(closing||!dialog.open)return
    closing=true
    // Request capture during the dismissing gesture, before its activation expires.
    resumeLook()
    dialog.classList.add('closing')
    const motion=animate(false)
    motion.onfinish=()=>{
      mini.append(paper)
      mini.style.opacity=''
      dialog.close()
      if(prepared())mini.hidden=true
      dialog.classList.remove('closing')
      closing=false
    }
  }
  function toggle(){
    if(closing||mini.hidden||prepared())return
    mini.classList.add('used')
    if(dialog.open)close()
    else open()
  }
  mini.onclick=toggle
  dialog.onclick=e=>{if(e.target===dialog||e.target.closest('button'))close()}
  dialog.oncancel=e=>{e.preventDefault();close()}
  window.addEventListener('keydown',e=>{
    if(['q','c'].includes(e.key.toLowerCase())&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
      if(!e.repeat)toggle()
      e.preventDefault()
    }
  })
  let chord=0, hold
  const bit=e=>e.code==='KeyJ'?1:e.code==='KeyK'?2:0
  function cancelHold(){
    clearTimeout(hold)
    chord=0
  }
  window.addEventListener('keydown',e=>{
    const key=bit(e)
    if(!key || e.repeat || e.ctrlKey || e.metaKey || e.altKey || prepared() ||
       document.hidden || (chord & key))return
    chord|=key
    if(chord!==3)return
    hold=setTimeout(()=>{
      if(chord!==3 || prepared() || document.hidden)return
      const missing=tasks.filter((task,i)=>!(done & (1<<i)))
      // Commit once so the shortcut produces one chime and one arrival.
      done=allTasks
      nextTask=undefined
      prepareTasks(missing)
      tasks.forEach((_,i)=>mark(i))
      render(tasks.length-1)
      import('./family.js').then(({familyProgress})=>familyProgress(prepared()))
    },3000)
  })
  window.addEventListener('keyup',e=>{
    if(bit(e)){
      chord&=~bit(e)
      clearTimeout(hold)
    }
  },true)
  window.addEventListener('blur',cancelHold)
  document.addEventListener('visibilitychange',cancelHold)
  let noticeTimer, closeTimer
  resetChecklist=()=>{
    cancelHold()
    done=0
    nextTask=tasks[0]
    clearTimeout(closeTimer)
    clearTimeout(noticeTimer)
    pulse?.cancel()
    flash?.cancel()
    for(const node of [paper,sheet,notice]) for(const anim of node.getAnimations({subtree:true}))anim.cancel()
    if(dialog.open)dialog.close()
    closing=false
    dialog.classList.remove('closing')
    mini.append(paper)
    mini.style.opacity=''
    mini.classList.remove('used')
    mini.hidden=badge.hidden=false
    notice.hidden=true
    badge.textContent=''
    tasks.forEach((_,i)=>mark(i))
  }
  render=i=>{
    mark(i)
    pulse?.cancel()
    flash?.cancel()
    if(!dialog.open){
      const count=lines.filter(line=>line.classList.contains('done')).length
      badge.textContent='✓  '+count+' / '+tasks.length
      const still=reduced()
      flash=badge.animate([
        {opacity:0,transform:still?'none':'translateX(-10px) scale(.85)'},
        {opacity:1,transform:'none',offset:.12},
        {opacity:1,transform:'none',offset:.81},
        {opacity:0,transform:'none'}
      ],{duration:1900,delay:still?0:210,easing:'ease-out'})
    }
    if(!reduced()){
      lines[i].querySelectorAll('.strike').forEach((path,j)=>{
        path.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:i===1?295:475,delay:310*j,fill:'backwards',easing:'ease-in-out'})
      })
      if(!dialog.open)pulse=mini.animate([
        {transform:'rotate(-4deg)'},
        {transform:'translate(27%,23%) rotate(3deg) scale(1.52)',offset:.21},
        {transform:'translate(21%,19%) rotate(-3deg) scale(1.4)',offset:.38},
        {transform:'translate(21%,19%) rotate(-2deg) scale(1.4)',offset:.72},
        {transform:'rotate(-4deg)'}
      ],{duration:1420,easing:'ease-in-out'})
    }
    sound(prepared())
    if(prepared()){
      if(dialog.open)closeTimer=setTimeout(close,620)
      else flash.onfinish=()=>{mini.hidden=true;badge.hidden=true}
      noticeTimer=setTimeout(()=>{
        notice.hidden=false
        notice.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.82},{opacity:0}],3200).onfinish=()=>{notice.hidden=true}
      },dialog.open?900:620)
    }
  }
  if(DEBUG)window.checkTask=complete
}
