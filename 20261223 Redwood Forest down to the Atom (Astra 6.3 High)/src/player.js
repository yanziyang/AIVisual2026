const duration=72
const chapters=[
 [0,'Redwood forest','Sequoia sempervirens'],
 [1.02,'Outer bark','Protective layers'],
 [2.68,'Bark fibers','Frayed strands'],
 [4.35,'Bark cells','Cross section'],
 [5.68,'Cell wall','Layered fibers'],
 [7.97,'Microfibrils','Cellulose bundles'],
 [9.35,'Cellulose chain','Linked glucose rings'],
 [9.91,'Atoms','Carbon · Oxygen · Hydrogen'],
 [10.41,'Carbon atom','Electron cloud']
]
// Cubic Hermite interpolation in log space, with matched velocities.
const keys=[[0,0,.003],[5,.33,.124],[11,1.28,.181],[27,4.25,.16],[34,5.25,.141],[53,8.76,.17],[59,9.62,.108],[64,10.07,.084],[72,10.73,0]]
function distance(t){
 for(let i=1;i<keys.length;i++){
  const [t1,y1,v1]=keys[i], [t0,y0,v0]=keys[i-1]
  if(t>t1)continue
  let l=t1-t0,u=(t-t0)/l
  return y0+(y1-y0)*u*u*(3-2*u)+u*(1-u)*l*((1-u)*v0-u*v1)
 }
 return keys.at(-1)[1]
}
function seconds(d){
 let a=0,b=72
 for(let i=0;i<24;i++){let mid=(a+b)*.5;if(distance(mid)<d)a=mid;else b=mid}
 return (a+b)*.5
}
function scaleText(m){
 const [u,n]=[[1,'m'],[.01,'cm'],[.001,'mm'],[1e-6,'µm'],[1e-9,'nm'],[1e-12,'pm']].find(([u])=>m>=u*.9995)||[1e-12,'pm']
 return Number((m/u).toPrecision(3))+' '+n
}
const stamp=t=>floor(t/60)+':'+String(floor(t%60)).padStart(2,'0')
let time=0,playing=true,speed=1,previous=0,started=false,timer,scrubbing=false,index=-1,dirty=true
function describe(d){
 const i=chapters.findLastIndex(row=>row[0]<=d)
 if(i!==index){
  $('title').textContent=chapters[i][1];$('note').textContent=chapters[i][2];$('number').textContent=String(i+1).padStart(2,'0')
  if(index!==-1&&playing&&!scrubbing)$('chapter').animate([{opacity:0,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:560})
  index=i
 }
 const bar=min(.26*H,.228*W)
 $('ruler').style.width=bar+'px'
 $('scale').textContent=scaleText(16*10**(-d)*bar/H)
 $('seek').value=time
 $('time').textContent=stamp(time)+' / 1:12'
 $('fill').style.width=100*time/duration+'%'
 $('icon').setAttribute('d',time===duration?'M5 4v5h5L8 7a7 7 0 1 1-2 7H3a10 10 0 1 0 3-9z':playing?'M5 3h5v18H5zM14 3h5v18h-5z':'M5 2v20l16-10z')
}
function show(){
 clearTimeout(timer);document.body.classList.remove('quiet')
 if(playing&&!scrubbing)timer=setTimeout(()=>document.body.classList.add('quiet'),2700)
}
function jump(t){time=max(0,min(duration,t));if(time===duration)playing=false;dirty=true;show()}
function toggle(){playing=!playing;if(playing&&time===duration)time=0;dirty=true;show()}
function fullscreenMode(){
 if(document.fullscreenElement)document.exitFullscreen()
 else document.documentElement.requestFullscreen?.().catch(()=>{})
}
$('ruler').innerHTML='<i></i>'.repeat(11)
$('markers').innerHTML=chapters.slice(1).map(c=>'<b style="left:'+seconds(c[0])/duration*100+'%"></b>').join('')
$('play').onclick=$('view').onclick=toggle
$('full').onclick=fullscreenMode
$('rate').onclick=()=>{
 const speeds=[.5,1,1.5,2]
 speed=speeds[(speeds.indexOf(speed)+1)%4]
 $('rate').textContent=speed+'×';show()
}
$('seek').oninput=e=>jump(+e.target.value)
$('seek').onpointerdown=()=>{scrubbing=true;show()}
window.onpointerup=window.onpointercancel=()=>{if(scrubbing){scrubbing=false;show()}}
$('rail').onpointermove=e=>{
 let rect=$('rail').getBoundingClientRect(),x=e.clientX-rect.left,t=clamp(x/rect.width)*duration
 $('hint').textContent=stamp(t)+' · '+chapters.findLast(c=>c[0]<=distance(t))[1]
 $('hint').style.left=min(rect.width-52,max(52,x))+'px'
}
window.onpointermove=show
window.onkeydown=e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return
 if(e.code==='Space')toggle()
 else if(e.code==='Home')jump(0)
 else if(e.code==='End')jump(duration)
 else if(e.code==='ArrowRight')jump(time+3)
 else if(e.code==='ArrowLeft')jump(time-3)
 else if(e.code==='KeyF')fullscreenMode()
 else {show();return}
 e.preventDefault()
}
window.onresize=()=>{resize();dirty=true}
document.onvisibilitychange=()=>{previous=0}
function tick(now){
 if(playing&&!scrubbing&&!document.hidden){
  if(previous)time+=speed*min(.16,(now-previous)/1000)
  if(time>=duration)jump(duration)
  dirty=true
 }
 previous=now
 if(dirty){
  const d=distance(time)
  draw(d,time);describe(d);dirty=false
 }
 requestAnimationFrame(tick)
}
async function start(){
 await textures();resize()
 draw(0,0);describe(0)
 $('loading').style.opacity='0'
 started=true;show()
 // Construct the next level before it reaches the image.
 let n=1
 function warm(){
  let layer=stages[n++]
  if(!layer.ready)prepare(layer)
  if(n<stages.length)setTimeout(warm,2300)
 }
 setTimeout(warm,1800)
 requestAnimationFrame(tick)
}
start().catch(e=>{$('loading').textContent='This film needs WebGL 2. Try a browser with hardware acceleration.';console.error(e)})
