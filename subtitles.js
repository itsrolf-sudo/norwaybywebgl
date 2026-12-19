// Indexed by guest-N.mp3. Seconds are relative to the Web Audio start time.
// A cue ends at the next cue or the end of the recording, unless shortened.
export const english = [
  [[0,'Well, look at this!',1.65],[1.83,'You’ve made it so cozy in here!']],
  [[0,'Oh, look at this!'],[1.39,'It really feels like Christmas in here!']],
  [[0,'Now I’m hungry!',1.57],[1.75,'That looks delicious!']],
  [[0,'Yeah, skiing burns a lot of calories.']],
  [[0,'Got any more brown cheese?']],
  [[0,'That was delicious!'],[1.88,'I think I’m ready for seconds.']],
  [[0,'Yeah, me too!'],[1.86,'And another glass of wine would be nice.']],
  [[0,'Can you turn the TV back on?']],
  [[0,'This is delicious, don’t you think?']],
  [[0,'Oh, yeah. It sure is.',2.35],[2.61,'Mmm… maybe a little more wine?']],
  [[0,'Oh, you bet!',1.55],[1.87,'If there’s one thing I love on Christmas Eve,'],[4.45,'it’s red cabbage!']],
  [[0,'Oh, I see.',1.13],[1.21,'You don’t sort your recycling, do you?']],
  [[0,'Could I have another helping, please?']],
  [[0,'That was absolutely magical!'],[1.94,'Could I have seconds, please?']],
  [[0,'Time to cozy up by the fire!'],[2.48,'Let’s go warm up in the living room.']],
  [[0,'Actually, it’s a bit too warm in here.'],[2.52,'I’m going outside for a bit. Come on!']],
  [[.1,'Is that really a troll I’m seeing?']],
  [[0,'Yeah… maybe we should go back inside'],[2.36,'and have a little more wine.',4.72]],
  [[0,'Ho, ho, ho!'],[1.45,'Any good little boys and girls here?',3.25],[3.59,'Let’s liven up Christmas Eve, everyone!'],[6.2,'Woo-hoo!']],
  [[0,'Yeah!'],[.89,'Check out all my new dance moves!'],[3.42,'I’ve been practicing all summer!']],
  [[.27,'What on earth…?']],
  [[0,'Oh, look!'],[1.22,'It’s Santa himself, breakdancing!'],[4.18,'Tobias, come down and see!']],
  [[0,'Well, I guess the party’s over.',2.45],[2.8,'Bedtime, everyone.'],[4.46,'Boooring.']],
  [[.2,'Mom…'],[1.24,'What’s wrong with Santa?']],
  [[0,'Oh, Tobias!'],[1.41,'He’s such a good dancer! Just look!']],
  [[.1,'Could I have a little more wine?',2.33],[2.56,'It always makes the evening a little better.']],
  [[0,'Could I have a bit more wine, please?'],[2.42,'I think I need it.']],
  [[0,'WHAT?!'],[.84,'We’re out of booze already?!',3.03],[3.17,'You’ve got to be kidding me!']],
  [[0,'No! I’m not putting up with this!',2.05],[2.13,'Merry Christmas to you too!']],
  [[0,'Mathias, can you calm down a bit?']],
  [[0,'No! He drank all the wine!']],
  [[0,'No, Mathias!'],[1.05,'You had way more than anyone else!']],
  [[0,'Well, at least we’ve got a little wine left!']],
  [[0,'You and your drinking, Tobias!'],[2.53,'No, I mean Mathias!'],[4.18,'Honestly!']],
  [[0,'Got any more gingerbread cookies?']],
  [[0,'Enough is enough!'],[1.32,'If you haven’t got any presents, Santa,'],[3.62,'I think you should just get out!']],
  [[0,'Merry Christmas!'],[1.38,'I’m sorry about his behavior.'],
   [3.15,'He’s like a little kid after just two glasses of wine!',5.96],
   [6.12,'Tobias! No, I mean Mathias!'],[8.67,'You and I are going to have a talk about this tomorrow morning.']],
  [[0,'Merry Christmas!'],[1.26,'And thanks for the gingerbread cookies!']],
  [[0,'You know the liquor store won’t reopen'],[1.96,'until a week from Monday!']],
]

let current, frame, output, toggle
const key='christmas.englishSubtitles'

export function setupSubtitles(){
  output=document.getElementById('subtitles')
  toggle=document.getElementById('english')
  try{toggle.checked=localStorage.getItem(key)!=='off'}catch{}
  toggle.onchange=()=>{
    try{localStorage.setItem(key,toggle.checked?'on':'off')}catch{}
    cancelAnimationFrame(frame)
    render()
  }
}

function render(){
  if(!current || !toggle.checked){
    output.textContent=''
    return
  }
  const {clock,start,cues,duration}=current
  const t=clock.currentTime-start
  if(t>=duration){output.textContent='';return}
  let i=cues.length-1
  while(i>=0 && cues[i][0]>t)i--
  const cue=cues[i], end=cue?.[2] ?? cues[i+1]?.[0] ?? duration
  const text=cue && t<end ? cue[1] : ''
  if(output.textContent!==text)output.textContent=text
  if(text){
    const opacity=Math.min(1,(t-cue[0])/.09,(end-t)/.12)
    if(opacity!==current.opacity){
      output.style.opacity=opacity
      current.opacity=opacity
    }
  }
  frame=requestAnimationFrame(render)
}

export function showLine(clock,source,index,start){
  if(!output)return
  cancelAnimationFrame(frame)
  current={clock,source,start,cues:english[index],duration:source.buffer.duration}
  render()
}

export function clearLine(source){
  if(!current || current.source!==source)return
  cancelAnimationFrame(frame)
  current=null
  output.textContent=''
}
