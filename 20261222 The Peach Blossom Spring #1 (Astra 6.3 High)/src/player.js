const chapters=[[0,'缘溪行'],[15,'桃花林'],[42,'林尽水源'],[55,'山有小口'],[75,'豁然开朗'],[98,'阡陌交通'],[126,'怡然自乐'],[140,'设酒款待'],[158,'再寻无路']]
const lines=[
 [7.5,13.6,'晋太元中，武陵人捕鱼为业。'],
 [14.1,19.4,'缘溪行，忘路之远近。'],
 [20,25,'忽逢桃花林，夹岸数百步。'],
 [26,31,'中无杂树，芳草鲜美，落英缤纷。'],
 [32,35.8,'渔人甚异之。'],
 [36.1,41,'复前行，欲穷其林。'],
 [41.5,46,'林尽水源，便得一山。'],
 [46.5,51.4,'山有小口，仿佛若有光。'],
 [52,56.8,'便舍船，从口入。'],
 [58,64.4,'初极狭，才通人。'],
 [68,73.1,'复行数十步，'],
 [76.6,82,'豁然开朗。'],
 [83,89,'土地平旷，屋舍俨然。'],
 [90,97.6,'有良田、美池、桑竹之属。'],
 [98,104,'阡陌交通，鸡犬相闻。'],
 [105,114.1,'其中往来种作，男女衣着，悉如外人。'],
 [119,126,'黄发垂髫，并怡然自乐。'],
 [127.5,133.4,'见渔人，乃大惊，问所从来。'],
 [134,137,'具答之。'],
 [138,144.3,'便要还家，设酒杀鸡作食。'],
 [145,150.6,'问今是何世，乃不知有汉，无论魏晋。'],
 [151,157.4,'此中人语云：“不足为外人道也。”'],
 [158,164.8,'既出，得其船，便扶向路，处处志之。']
]
const body=document.body,seek=$('seek'),menu=$('menu')
const icon=path=>'<svg viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
let time=0,playing=true,subtitles=true,speed=1,last=0,dirty=true,drag=null,hideTimer,editing=false
const clock=t=>String(floor(t/60)).padStart(2,'0')+':'+String(floor(t)%60).padStart(2,'0')
function reveal(){
 body.classList.remove('still')
 clearTimeout(hideTimer)
 if(playing&&!editing&&menu.hidden)hideTimer=setTimeout(()=>{if(playing&&!drag)body.classList.add('still')},3300)
}
function popup(val){
 menu.hidden=!val;$('chapter').setAttribute('aria-expanded',String(val));reveal()
}
chapters.forEach(([t,name],i)=>{
 let b=document.createElement('button')
 b.innerHTML='<span>'+name+'</span><small>'+clock(t)+'</small>'
 b.onclick=()=>{popup(false);jump(t);play(true)}
 menu.appendChild(b)
 if(i){let m=document.createElement('i');m.style.left=100*t/duration+'%';$('track').appendChild(m)}
})
function sync(){
 let curr=chapters.filter(c=>c[0]<=time).length-1
 if($('chapterName').textContent!==chapters[curr][1]){
 $('chapterName').textContent=chapters[curr][1]
 Array.from(menu.children).forEach((el,i)=>el.setAttribute('aria-current',String(i===curr)))
 }
 if(!editing)seek.value=time
 $('fill').style.width=100*time/duration+'%'
 if(!$('clock').textContent.startsWith(clock(time)))$('clock').innerHTML=clock(time)+'<span>　/　'+clock(duration)+'</span>'
 let a=lines.find(l=>l[0]<=time&&time<=l[1])
 if($('caption').textContent!==(a?a[2]:''))$('caption').textContent=a?a[2]:''
 $('caption').style.opacity=a&&subtitles?min(step(a[0],a[0]+.65,time),step(a[1],a[1]-.65,time)):0
 $('opening').style.opacity=$('veil').style.opacity=step(9.1,5.34,time)
 $('end').style.opacity=step(165.1,169.6,time)
 body.classList.toggle('ended',time>=duration)
 $('again').tabIndex=time>=duration?0:-1
 $('again').style.visibility=time>=duration?'visible':'hidden'
}
function buttons(){
 $('play').innerHTML=playing?icon('M8 5v14M16 5v14').replace('<path','<path style="stroke-width:3"'):icon('M6 4L19 12L6 20Z').replace('<path','<path fill="currentColor"')
 $('audio').innerHTML=icon('M3 9h4l5-4v14l-5-4H3z '+(soundOn?'M15.5 8.5q3.5 3.5 0 7M18 5q7 7 0 14':'M16 9l5 6m-5 0 5-6'))
 for(let [id,title,key] of [['play',playing?'暂停':time>=duration?'重播':'播放','空格'],['audio',soundOn?'关闭声音':'开启声音','M']]){
   $(id).title=title+' · '+key;$(id).setAttribute('aria-label',title)
 }
 $('sub').setAttribute('aria-pressed',String(subtitles))
 $('rate').textContent=speed+'×'
}
function jump(t){time=min(duration,max(0,t));yaw=pitch=0;dirty=true;last=0;sync();reveal()}
function play(on){
 if(on&&time>=duration)jump(0)
 playing=on;last=0;buttons();reveal();audioEngine?.update(time,on)
}
$('play').onclick=()=>play(!playing)
$('again').onclick=()=>{jump(0);play(true)}
$('chapter').onclick=()=>popup(menu.hidden)
$('sub').onclick=()=>{subtitles=!subtitles;buttons();sync()}
$('rate').onclick=()=>{let rates=[.5,.75,1,1.25,1.5,2];speed=rates[(rates.indexOf(speed)+1)%rates.length];buttons()}
$('full').onclick=async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{}}
if(!document.fullscreenEnabled)$('full').hidden=true
$('audio').onclick=async()=>{
 if(!audioEngine)audioEngine=createAudio()
 soundOn=!soundOn;buttons()
 if(soundOn)await audioEngine.ctx.resume()
 audioEngine.update(time,playing)
}
seek.oninput=()=>jump(+seek.value)
seek.onpointerdown=()=>{editing=true;reveal()}
seek.onlostpointercapture=seek.onchange=()=>{editing=false;last=0;reveal()}
canvas.onpointerdown=e=>{
 if(!menu.hidden){popup(false);return}
 drag={x:e.clientX,y:e.clientY,yaw,pitch,moved:false,hidden:body.classList.contains('still')}
 canvas.setPointerCapture(e.pointerId);reveal()
}
canvas.onpointermove=e=>{
 if(!drag)return
 const dx=e.clientX-drag.x,dy=e.clientY-drag.y
 if(Math.hypot(dx,dy)>5)drag.moved=true
 yaw=max(-1.28,min(1.28,drag.yaw-dx*2.75/innerWidth))
 pitch=max(-.7,min(.82,drag.pitch-dy*1.64/innerHeight))
 dirty=true
}
canvas.onpointerup=e=>{
 if(drag&&!drag.moved&&(!drag.hidden||e.pointerType==='mouse'))play(!playing)
 drag=null;reveal()
}
canvas.onpointercancel=()=>{drag=null;reveal()}
addEventListener('pointermove',reveal)
addEventListener('pointerdown',e=>{if(e.target!==canvas&&!menu.contains(e.target)&&!$('chapter').contains(e.target))popup(false);reveal()})
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return
 reveal()
 if(e.code==='Space'){e.preventDefault();play(!playing)}
 else if(e.code==='ArrowRight'||e.code==='ArrowLeft'){e.preventDefault();jump(time+(e.code==='ArrowRight'?5:-5))}
 else if(e.code==='KeyF')$('full').click()
 else if(e.code==='KeyM')$('audio').click()
 else if(e.code==='KeyC')$('sub').click()
 else if(e.code==='Escape')popup(false)
})
addEventListener('resize',()=>{resize();dirty=true})
document.addEventListener('visibilitychange',()=>{
 last=0
 if(audioEngine)audioEngine.update(time,!document.hidden&&playing)
})
let samples=0,cost=0
function tick(ms){
 requestAnimationFrame(tick)
 let dt=last?min(1.25,(ms-last)*.001):0;last=ms
 if(document.hidden)return
 if(playing&&!editing){
  time=min(duration,time+dt*speed)
  if(time>=duration)play(false)
  if(!drag){yaw*=exp(-dt*2.2);pitch*=exp(-dt*2.2)}
  dirty=true
  if(dt>.001&&time>1){
   cost+=min(.12,dt);samples++
   if(samples>(software?6:38)){
    if(cost/samples>.039&&scale>(software?.6:.57)){scale*=software?.77:.83;resize()}
    samples=cost=0
   }
  }
 }
 if(dirty){
   sync();frame(time);dirty=false
   audioEngine?.update(time,playing&&!editing)
 }
}
resize();buttons();sync()
requestAnimationFrame(()=>{
 frame(0)
 requestAnimationFrame(()=>{
  $('load').style.opacity=0;reveal();requestAnimationFrame(tick)
 })
})
