// One bit per line. Game events can arrive before the menu is mounted.
// Start decoding alongside cabin assets, before the player enters.
const art = document.getElementById('checklistArt')
const decoded = art.decode().then(()=>true,()=>false)
const tasks = ['cat','vacuum','groceries','food','wine','lights','music']
const labels = ['Feed the cat','Start the vacuum cleaner','Get the groceries in the refrigerator','Serve the food','Serve the wine','Dim the living room lights','Start the music']
const storageKey='norway.christmas.checklist.v2'
let done=0, render
try {
  // v1 always marked the cat fed. Carry over only the six earned flags.
  const saved = localStorage.getItem(storageKey)
  done = saved === null ? Number(localStorage.getItem('norway.christmas.checklist.v1')) & 126 : Number(saved) & 127
} catch {}
export function complete(task, silent=false) {
  const index=tasks.indexOf(task)
  if(index<0 || done & (1<<index))return
  done |= 1<<index
  try{localStorage.setItem(storageKey,String(done))}catch{}
  render?.(index,silent)
}

const strokes=[
 ['M102 113 C153 114 215 108 273 109 S335 109 350 112'],
 ['M102 176 C152 175 233 170 291 171 S419 172 479 168'],
 ['M101 238 Q182 231 245 234 T451 232','M109 281 Q172 276 214 278 T284 275'],
 ['M102 341 C154 339 201 336 254 338 Q287 339 337 334'],
 ['M104 405 Q166 400 229 401 T336 398'],
 ['M101 465 C217 462 247 461 306 462 S431 456 485 458'],
 ['M102 531 C136 530 212 525 276 526 Q319 527 368 522']
]
const bounds=[39,141,205,314,370,430,497,637]
const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches
export function installChecklist(sound, releaseControls, showAtStart){
  const mini=document.querySelector('#checklist')
  const dialog=document.querySelector('#tasks')
  const sheet=dialog.querySelector('.sheet')
  const notice=document.querySelector('#readyNote')
  const paper=document.createElementNS('http://www.w3.org/2000/svg','svg')
  paper.setAttribute('viewBox','34 39 475 598')
  paper.setAttribute('class','paper')
  paper.setAttribute('aria-hidden','true')
  // Sample separate strips of the original paper at native resolution.
  // The first line is traced over blank paper to separate the supplied ink.
  paper.innerHTML=`<defs><image id="noteSource" width="540" height="675"/>
  <clipPath id="paperEdge"><path d="M35 40L228 39 423 40 508 43 506 139 507 320 505 633 40 636 35 633 35 330 34 143Z"/></clipPath></defs>
  <g clip-path="url(#paperEdge)">
  ${tasks.map((task,i)=>`<g data-task="${task}">
   <svg x="0" y="${bounds[i]}" width="540" height="${bounds[i+1]-bounds[i]+3}" viewBox="0 ${bounds[i]} 540 ${bounds[i+1]-bounds[i]+3}"><use href="#noteSource"/></svg>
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
    mini.setAttribute('aria-label','Christmas dinner checklist, '+lines.filter((_,n)=>done&(1<<n)).length+' of 7 complete')
  }
  tasks.forEach((_,i)=>mark(i))
  let closing=false
  function animate(open){
    const a=mini.getBoundingClientRect(),b=sheet.getBoundingClientRect()
    const from='translate('+(a.left-b.left)+'px,'+(a.top-b.top)+'px) scale('+a.width/b.width+') rotate(-4deg)'
    return sheet.animate([{transform:from},{transform:'none'}],{
      duration:reduced()?0:open?330:235,easing:'cubic-bezier(.18,.78,.26,1)',direction:open?'normal':'reverse'
    })
  }
  function open(){
    if(dialog.open || mini.hidden)return
    releaseControls()
    if(document.pointerLockElement)document.exitPointerLock()
    mini.style.opacity='0'
    sheet.prepend(paper,notice)
    dialog.showModal()
    animate(true)
  }
  function close(){
    if(closing||!dialog.open)return
    closing=true
    dialog.classList.add('closing')
    const motion=animate(false)
    motion.onfinish=()=>{
      mini.append(paper)
      mini.style.opacity=''
      dialog.close()
      dialog.after(notice)
      dialog.classList.remove('closing')
      closing=false
    }
  }
  mini.onclick=open
  dialog.onclick=e=>{if(e.target===dialog||e.target.closest('button'))close()}
  dialog.oncancel=e=>{e.preventDefault();close()}
  window.addEventListener('keydown',e=>{
    if(['q','c'].includes(e.key.toLowerCase())&&!e.metaKey&&!e.ctrlKey&&!e.altKey){
      if(!e.repeat)(dialog.open?close:open)()
      e.preventDefault()
    }
  })
  render=(i,silent)=>{
    mark(i)
    if(silent)return
    if(!reduced()){
      lines[i].querySelectorAll('.strike').forEach((path,j)=>{
        path.animate([{strokeDashoffset:1},{strokeDashoffset:0}],{duration:i===2?295:475,delay:310*j,fill:'backwards',easing:'ease-in-out'})
      })
      if(!dialog.open)mini.animate([{transform:'rotate(-4deg)'},{transform:'translate(6%,6%) rotate(2deg) scale(1.15)'},{transform:'rotate(-4deg)'}],{duration:760,easing:'ease-out'})
    }
    sound(done===127)
    if(done===127){
      setTimeout(()=>{
        notice.textContent='Ready for Christmas!'
        notice.hidden=false
        notice.animate([{opacity:0},{opacity:1,offset:.12},{opacity:1,offset:.82},{opacity:0}],3200).onfinish=()=>{notice.hidden=true}
      },620)
    }
  }
  if(DEBUG)window.checkTask=complete
}
