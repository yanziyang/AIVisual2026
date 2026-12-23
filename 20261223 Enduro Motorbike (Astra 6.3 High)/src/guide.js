'use strict'
const $=id=>document.getElementById(id),all=s=>Array.from(document.querySelectorAll(s)),data=JSON.parse($('data').textContent)
$('data').remove()
const {shots,files,track,yaws}=data
const compact=x=>String(x).padStart(2,'0'),sourceBlob=(s,kind)=>{
 const chunks=[]
 for(let i=0;i<s.length;i+=32768)chunks.push(Uint8Array.from(atob(s.slice(i,i+32768)),c=>c.charCodeAt(0)))
 return URL.createObjectURL(new Blob(chunks,{type:kind}))
}
const film=$('film'),ride=$('motionFilm'),cinema=$('cinema'),src=$('files')
const feed=sourceBlob(data.video,'video/mp4');data.video=null
film.src=ride.src=feed
const nav=document.querySelector('nav'),mobile=document.querySelector('.mobile')
function toggleNav(open){nav.classList.toggle('on',open);mobile.setAttribute('aria-expanded',open);mobile.setAttribute('aria-label',open?'Hide chapters':'Show chapters')}
mobile.onclick=()=>toggleNav(!nav.classList.contains('on'))
document.addEventListener('click',e=>{if(!e.target.closest('.mobile'))toggleNav(false)})
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleNav(false)})
const anchors=all('nav a')
function navState(){
 const item=all('main section').filter(s=>s.getBoundingClientRect().top<140).at(-1)
 anchors.forEach(a=>a.classList.toggle('active',item?.id===a.hash.slice(1)))
}
window.addEventListener('scroll',navState,{passive:true});navState()
for(const d of [src,cinema]){
 d.querySelector('.close').onclick=()=>d.close()
 d.onclick=e=>{if(e.target===d){const r=d.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()}}
}
function index(t){return shots.reduce((v,s,i)=>t+.0001>=s.t?i:v,0)}
let current=-1
function wording(i){
 if(current===i)return
 current=i
 let s=shots[i];$('cut').textContent=compact(i+1)+' / '+s.name+'  ·  '+s.fov+'° vertical field of view'
 $('note').textContent=s.note
}
function view(i){
 stopAudio();ride.pause();if(!cinema.open)cinema.showModal()
 i=(i+6)%6
 wording(i);film.currentTime=shots[i].t
 film.play().catch(()=>{})
}
film.ontimeupdate=()=>wording(index(film.currentTime))
cinema.onclose=()=>film.pause()
$('watch').onclick=()=>view(0)
all('.strip button').forEach((b,i)=>b.onclick=()=>view(i))
$('prev').onclick=()=>view(current-1);$('nextshot').onclick=()=>view(current+1)
$('wipe').oninput=()=>{$('compare').style.setProperty('--split',$('wipe').value+'%');$('wipe').setAttribute('aria-valuetext',$('wipe').value+' percent wireframe')}
const yaw=$('yaw'),signed=n=>(n>0?'+':n<0?'−':'')+Math.abs(n)
function turn(){
 const a=Number(yaw.value);$('goggles').src=yaws[(a+24)/2];$('angle').value=signed(a)+'°'
 yaw.setAttribute('aria-valuetext',signed(a)+' degrees')
}
yaw.oninput=turn;$('reset').onclick=()=>{yaw.value=-20;turn()}
const plot=$('plot'),g=plot.getContext('2d'),time=$('time')
function show(t){
 let n=Math.max(0,Math.min(9599,Math.floor(t*480+.001))),q=track[n],f=Math.min(600,Math.floor(t*30+.0001)+1)
 $('speed').textContent=q[0].toFixed(1);$('gear').textContent=q[5];$('lean').textContent=signed(Math.round(q[3]))
 $('rpm').textContent=Math.round(q[6]).toLocaleString('en-US')
 $('front').textContent=signed(+q[1].toFixed(1))+' mm';$('rear').textContent=signed(+q[2].toFixed(1))+' mm'
 $('shotname').textContent=shots[index(t)].name.toUpperCase()
 $('clock').value='F'+String(f).padStart(3,'0')+' / '+t.toFixed(2)+' s'
 time.value=f;time.setAttribute('aria-valuetext','Frame '+f)
 let start=Math.min(9359,Math.max(0,n-120)),x=i=>(i-start)*1100/240,y=v=>130-v*2.34
 $('from').textContent=(start/480).toFixed(2)+' s';$('to').textContent=((start+240)/480).toFixed(2)+' s'
 g.clearRect(0,0,1100,260)
 for(let j=-2;j<=2;j++){g.fillStyle=j?'#ffffff20':'#ffffff5a';g.fillRect(0,y(j*25),1100,2)}
 let cursor=x(n)
 g.fillStyle='#ffffff92';g.fillRect(cursor-1,0,2,260)
 for(let j of [2,1]){
  g.strokeStyle=g.fillStyle=j===1?'#ff642f':'#8edacf';g.lineWidth=3.5;g.lineJoin='round'
  g.beginPath();for(let i=start;i<=start+240;i++)g.lineTo(x(i),y(track[i][j]));g.stroke()
  g.beginPath();g.arc(cursor,y(track[n][j]),8,0,Math.PI*2);g.fill()
 }
}
function seek(t){ride.pause();ride.currentTime=t;show(t)}
time.oninput=()=>seek((time.value-1)/30)
ride.onloadedmetadata=()=>seek(12.9)
if(ride.readyState)seek(12.9)
show(12.9)
let raf
function animate(){show(ride.currentTime);if(!ride.paused)raf=requestAnimationFrame(animate)}
ride.onplay=()=>{stopAudio();cancelAnimationFrame(raf);animate()}
ride.onpause=()=>cancelAnimationFrame(raf)
ride.onseeked=()=>show(ride.currentTime)
ride.ontimeupdate=()=>{if(ride.paused)show(ride.currentTime)}
let player=null,anim,button=null
function wave(b,progress){
 let c=b.querySelector('canvas'),ctx=c.getContext('2d'),arr=data.waves[b.dataset.id]
 ctx.clearRect(0,0,c.width,c.height)
 arr.forEach((v,i)=>{ctx.fillStyle=i/arr.length<progress?'#ce4015':'#737f78';let h=Math.max(4,v*68);ctx.fillRect(i*6,38-h/2,3.7,h)})
}
function stopAudio(){
 cancelAnimationFrame(anim)
 if(player){player.pause();player.currentTime=0}
 if(button){button.setAttribute('aria-pressed','false');button.querySelector('use').setAttribute('href','#play');wave(button,0)}
 player=null;button=null
}
for(const b of all('.layer')){
 const audio=new Audio(sourceBlob(data.sounds[b.dataset.id],'audio/mp4'))
 wave(b,0)
 b.onclick=()=>{
  const stop=button===b;stopAudio();ride.pause()
  if(stop)return
  player=audio;button=b;b.setAttribute('aria-pressed','true');b.querySelector('use').setAttribute('href','#volume')
  function update(){wave(b,audio.currentTime/(audio.duration||6));anim=requestAnimationFrame(update)}
  audio.onended=stopAudio;audio.play().catch(stopAudio);update()
 }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden){stopAudio();film.pause();ride.pause()}})
const select=$('select'),viewer=$('codeview')
Object.keys(files).forEach(k=>select.add(new Option(k,k)))
function showFile(name,at){
 stopAudio();ride.pause()
 if(!src.open)src.showModal()
 select.value=name;$('copy').textContent='Copy file'
 let match
 viewer.replaceChildren(...files[name].split('\n').map((line,i)=>{
  let el=document.createElement('span');el.textContent=line||' ';el.dataset.n=i+1
  if(at&&!match&&line.includes(at)){match=el;el.className='match'}
  return el
 }))
 viewer.scrollTop=match?match.offsetTop-viewer.offsetTop-90:0;viewer.scrollLeft=0
}
all('[data-file]').forEach(b=>b.onclick=()=>showFile(b.dataset.file,b.dataset.at))
select.onchange=()=>showFile(select.value)
$('copy').onclick=async()=>{
 const text=files[select.value];let ok=false
 try{await navigator.clipboard.writeText(text);ok=true}catch{
 let el=document.createElement('textarea');el.value=text;src.append(el);el.select();ok=document.execCommand('copy');el.remove()
 }
 $('copy').textContent=ok?'Copied':'Select text below'
 setTimeout(()=>$('copy').textContent='Copy file',1700)
}

