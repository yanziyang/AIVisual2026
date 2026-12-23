const $=id=>document.getElementById(id),D=JSON.parse($('data').textContent),video=$('filmVideo'),shots=D.shots;
const stamp=s=>String(Math.floor(s/60)).padStart(2,'0')+':'+String(Math.floor(s%60)).padStart(2,'0');
const tc=s=>stamp(s)+':'+String(Math.floor((s%1)*24+.00001)).padStart(2,'0');
const num=n=>n.toLocaleString('en-US');
let active=-1,selection=0,compare=0;
function viewFilm(){
 const stage=$('stage'),r=stage.getBoundingClientRect();
 if(r.top<0||r.bottom>window.innerHeight)stage.scrollIntoView({block:'center'})
}
function uncover(){
 $('play').hidden=true;video.controls=true
}
function jump(t,play=true,scroll=true){
 uncover();
 video.currentTime=Math.min(99.958,Math.max(0,t));
 sync(t);
 if(play)video.play().catch(()=>{video.controls=true});
 if(scroll)viewFilm()
}
function showRow(el){
 const box=$('list');
 if(box.scrollWidth>box.clientWidth+6){
   box.scrollLeft=el.offsetLeft-box.clientWidth/2+el.offsetWidth/2
 }else{
   const top=el.getBoundingClientRect().top-box.getBoundingClientRect().top;
   if(top<0||top+el.offsetHeight>box.clientHeight)box.scrollTop+=top-box.clientHeight/2+el.offsetHeight/2
 }
}
function sync(t){
 let i=0;
 while(i+1<shots.length&&shots[i+1].start<=t+.001)i++;
 $('tc').textContent=tc(t)+'   /   01:40:00';$('soundCursor').style.left=t+'%';$('soundSeek').value=t;
 if(i===active)return;
 active=i;
 const s=shots[i];
 $('chapter').textContent=s.id+'   /   '+(i<6?'Blackout':i<11?'Air cover':i<21?'Interception':'Across the river');
 $('shotTitle').textContent=s.title;$('shotNote').textContent=s.note;
 $('lens').innerHTML=s.lens+' mm &nbsp;·&nbsp; '+s.samples+' samples<br>'+s.frames+' frames &nbsp;·&nbsp; '+(s.frames/24).toFixed(2)+' s';
 $('prev').disabled=!i;$('next').disabled=i===shots.length-1;
 [...$('list').children].forEach((el,j)=>{el.classList.toggle('active',j===i);if(j===i)el.setAttribute('aria-current','true');else el.removeAttribute('aria-current')});
 showRow($('list').children[i])
}
shots.forEach((s,i)=>{
 const row=document.createElement('button');row.className='row';
 row.innerHTML='<img src="'+s.thumb+'" alt=""><span><i>SHOT '+s.id+'</i>'+s.title+'</span><span class="mono">'+stamp(s.start)+'</span>';
 row.onclick=()=>jump(s.start+.002,true,false);$('list').appendChild(row)
});
$('prev').onclick=()=>jump(shots[Math.max(active-1,0)].start,true,false);
$('next').onclick=()=>jump(shots[Math.min(active+1,25)].start,true,false);
$('play').onclick=()=>jump(0,true,false);
video.addEventListener('play',uncover);
video.addEventListener('timeupdate',()=>sync(video.currentTime));
video.addEventListener('seeked',()=>sync(video.currentTime));
video.addEventListener('ended',()=>sync(100));
sync(0);
const notes=[
 ['Surface normals','Direction becomes colour','Red, green and blue encode the orientation of each surface. The windscreen and curved panels show how the vehicle is built. In the final frame, those directions control the highlights from the lamps and the sky.','Normals'],
 ['Wet asphalt','A second camera below the road','The left image lowers the puddle threshold to suppress standing water. On the right, a mirrored view at 960 × 540 supplies the reflection. Texture slopes and expanding raindrop rings break it into streaks.','Drier road'],
 ['Shutter','A 21-millisecond exposure','The ambulance crosses the lens at 17 metres per second. During one exposure it travels roughly 35 centimetres. A single sample freezes it in place. Averaging 64 samples blurs the body, wheels and rotating reflections along their actual paths.','1 sample'],
 ['Particles','What the fireball lights','The left view keeps the flash lighting on the street and vehicle but hides the particle pass. The final view adds flame, sparks, smoke, spray and lens glows. Larger fragments tumble as individual pieces of geometry in both views.','No sprites']
];
function layer(i){
 compare=i;let s=D.pairs[i],text=notes[i];
 [...$('tabs').children].forEach((b,k)=>{b.classList.toggle('selected',k===i);b.setAttribute('aria-pressed',k===i)});
 $('before').src=s.before;$('after').src=s.after;$('before').alt=text[3]+' at '+tc(s.time);$('after').alt='Final render at '+tc(s.time);
 $('compareTitle').textContent=text[1];$('leftLabel').textContent=text[3];$('compareNote').textContent=text[2];
 $('compareShot').textContent='Shot '+s.id+' / '+tc(s.time);
 $('wipe').value=50;$('compare').style.setProperty('--x','50%')
}
notes.forEach((n,i)=>{let b=document.createElement('button');b.textContent=n[0];b.onclick=()=>layer(i);$('tabs').appendChild(b)});
$('goCompare').onclick=()=>jump(shots[+D.pairs[compare].id-1].start);
$('wipe').oninput=e=>$('compare').style.setProperty('--x',e.target.value+'%');
layer(0);
const seconds=shots.reduce((a,b)=>a+b.ms/1000,0);
const slow=shots.reduce((a,b)=>a.ms/a.frames>b.ms/b.frames?a:b),fast=shots.reduce((a,b)=>a.ms/a.frames<b.ms/b.frames?a:b);
$('samples').textContent=num(shots.reduce((a,b)=>a+b.frames*b.samples,0));
$('elapsed').textContent=(seconds>=3600?Math.floor(seconds/3600)+'h ':'')+Math.floor(seconds%3600/60)+'m '+Math.floor(seconds%60)+'s';
$('mean').textContent=(seconds/2400).toFixed(2)+' s';
function pick(i){
 selection=i;let s=shots[i];
 [...$('bars').children].forEach((b,j)=>{b.classList.toggle('picked',i===j);b.setAttribute('aria-pressed',i===j)});
 $('barInfo').textContent=s.id+'  '+s.title+'  ·  '+(s.ms/s.frames/1000).toFixed(2)+' s/frame  ·  '+s.samples+' samples  ·  '+Math.round(s.ms/1000)+' s total  ↗'
}
$('barInfo').onclick=()=>jump(shots[selection].start);
shots.forEach((s,i)=>{
 const b=document.createElement('button');if(s.samples>48)b.className='fast';
 b.innerHTML='<b style="height:'+94*(s.ms/s.frames)/(slow.ms/slow.frames)+'%"></b><span>'+s.id+'</span>';
 b.setAttribute('aria-label',s.title+', '+(s.ms/s.frames/1000).toFixed(2)+' seconds per frame');
 b.title=b.getAttribute('aria-label');b.onclick=()=>pick(i);b.onfocus=()=>pick(i);$('bars').appendChild(b)
});
pick(+slow.id-1);
$('timingNote').textContent='The slowest shot was “'+slow.title+'” at '+(slow.ms/slow.frames/1000).toFixed(2)+' seconds per frame. “'+fast.title+'” took '+(fast.ms/fast.frames/1000).toFixed(2)+'. The duration of each shot determines how many frames it needs. The mirrors, lighting, geometry and number of shutter samples all affect the cost of those frames.';
const wave=D.wave.map((v,i)=>'M'+i+' '+(60-v)+'v'+2*v).join('');
$('soundwave').insertAdjacentHTML('afterbegin','<svg viewBox="0 0 '+D.wave.length+' 120" preserveAspectRatio="none" role="img" aria-label="Peak levels of the stereo soundtrack over 100 seconds"><path stroke="#6ac7aa" stroke-width=".78" d="'+wave+'"/><path stroke="#feb987" stroke-width="2" d="M'+D.wave.length*.7+' 0v120"/></svg>');
$('soundSeek').oninput=e=>jump(+e.target.value,false,false);
$('soundSeek').onchange=e=>jump(+e.target.value);
for(let [t,n] of [[1,'Control'],[30,'Drones'],[44,'Rifle fire'],[69,'Blast'],[74,'Radio check'],[87,'Final call']]){
 let b=document.createElement('button');b.innerHTML='<b>'+stamp(t)+'</b>'+n;b.onclick=()=>jump(t);$('cues').appendChild(b)
}
$('audioMeasure').textContent=D.measure;
$('formats').textContent=D.formats;
for(let f of Object.keys(D.files))$('files').add(new Option(f,f));
$('files').onchange=()=>$('code').textContent=D.files[$('files').value];$('files').value='src/10-film.js';$('files').onchange();
$('saveSource').onclick=()=>{const a=document.createElement('a');a.download=$('files').value.split('/').pop();const url=URL.createObjectURL(new Blob([$('code').textContent],{type:'text/plain'}));a.href=url;a.click();setTimeout(()=>URL.revokeObjectURL(url),5000)};
function loadScreening(){
 const node=$('media'),s=node.textContent.trim(),pieces=[];
 for(let i=0;i<s.length;i+=524288){
  const raw=atob(s.slice(i,i+524288)),bytes=new Uint8Array(raw.length);
  for(let j=0;j<raw.length;j++)bytes[j]=raw.charCodeAt(j);
  pieces.push(bytes)
 }
 video.src=URL.createObjectURL(new Blob(pieces,{type:'video/mp4'}));node.remove()
}
