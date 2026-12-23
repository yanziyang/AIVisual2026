'use strict'
const $=id=>document.getElementById(id), canvas=$('game'),hud=$('hud'),ctx=hud.getContext('2d')
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),mix=(a,b,k)=>a+(b-a)*k,exp=(n,dt)=>1-Math.exp(-n*dt)
const pi=Math.PI,TAU=pi*2,sin=Math.sin,cos=Math.cos,rand=Math.random
function seeded(s){return ()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)}
let mode='menu',level=1,part=0,elapsed=0,totalKills=0,deaths=0
const config={master:72,sens:84,fov:68,quality:1,shake:true,invert:false,level:1}
try{Object.assign(config,JSON.parse(localStorage.getItem('ravenBT1')))}catch{}
function save(){try{localStorage.setItem('ravenBT1',JSON.stringify(config))}catch{}}
function title(){
 const c=$('logo'),g=c.getContext('2d'),R=seeded(303)
 const shapes={
 B:[60,'M0 0H49L59 10V41L52 48L60 56V89L49 100H0ZM21 17V40H36L38 38V19L36 17ZM21 58V83H36L39 80V61L36 58Z'],
 L:[49,'M0 0H22V82H49V100H0Z'],
 A:[65,'M0 100L16 0H49L65 100H43L41 82H24L22 100ZM26 65H39L32.5 16Z'],
 C:[59,'M11 0H48L59 11V36H37V20L34 17H25L22 20V80L25 83H34L37 80V63H59V89L48 100H11L0 89V11Z'],
 K:[63,'M0 0H21V41L40 0H63L40 46L63 100H39L25 65L21 72V100H0Z'],
 T:[55,'M0 0H55V18H38V100H17V18H0Z'],
 R:[62,'M0 0H49L60 11V51L49 62L62 100H39L28 65H22V100H0ZM22 17V47H35L38 44V20L35 17Z'],
 N:[62,'M0 0H22L42 55L41 0H62V100H41L20 44L21 100H0Z'],
 S:[58,'M11 0H47L58 11V31H37V20L34 17H24L21 20V33L58 55V89L47 100H11L0 89V67H21V80L24 83H34L37 80V66L0 44V11Z'],
 I:[22,'M0 0H22V100H0Z']}
 g.scale(c.width/405,c.height/207)
 for(let [line,word] of ['BLACK','TRANSIT'].entries()){
   let x=0
   for(const l of word){
    const [w,d]=shapes[l]
    g.save();g.translate(x,line*107);g.fillStyle='#f2f0e8';g.fill(new Path2D(d),'evenodd');g.restore();x+=w+(line?4.3:5.6)
   }
   if(!line){
    g.fillStyle='#fc7029'
    for(let j=0;j<3;j++){let u=x+3+j*21;g.fill(new Path2D('M'+u+' 100l22 -100h14l-22 100Z'))}
   }
 }
 g.resetTransform()
 let img=g.getImageData(0,0,c.width,c.height),a=img.data
 for(let i=0;i<a.length;i+=4){let w=R()*29-7;a[i]-=w;a[i+1]-=w;a[i+2]-=w}
 g.putImageData(img,0,0);g.globalCompositeOperation='destination-out'
 for(let i=0;i<32000;i++){
   let x=R()*c.width,y=R()*c.height,s=R()**7*2.2+.48
   g.fillStyle='rgba(0,0,0,'+R()*.76+')'
   g.fillRect(x,y,s*(R()+.5),s)
   if(R()<.033)for(let j=0;j<24;j++)g.fillRect(x+R()*19,y+R()*10,R()*3,R()*3)
 }
}
title()
const ash=Array.from({length:83},()=>[rand(),rand(),rand(),rand()*7])
function menuFx(t){
 requestAnimationFrame(menuFx)
 if(mode!='menu')return
 let c=$('embers'),g=c.getContext('2d')
 if(c.width!=innerWidth||c.height!=innerHeight){c.width=innerWidth;c.height=innerHeight}
 g.clearRect(0,0,c.width,c.height)
 g.globalCompositeOperation='lighter'
 for(let [x,y,v,r] of ash){
  const yy=(y+t*.00004*(v+.18))%1
  g.globalAlpha=(.5+.45*sin(t*.003+r))*sin(yy*pi)*.85
  g.fillStyle='#ff7828';g.shadowColor='#ff5010';g.shadowBlur=4
  g.fillRect((x+yy*.13+.02*sin(t*.001+r))%1*c.width,(1-yy*.86)*c.height,1+v,1+2*v)
 }
}
menuFx(0)
function setLevel(n){
 level=config.level=(n+3)%3
 $('difficulty').textContent=['RECRUIT','REGULAR','VETERAN'][level]
 ;[...$('grades').children].forEach((e,i)=>e.style.opacity=i<=level?1:.27)
 save()
}
setLevel(config.level)
$('prev').onclick=()=>setLevel(level-1)
$('advance').onclick=()=>setLevel(level+1)
function panel(keys){
 $('shade').hidden=false;$('preferences').hidden=keys;$('keyboard').hidden=!keys
 $('panelTitle').textContent=keys?'CONTROLS':'SETTINGS'
 $('dismiss').focus({preventScroll:true})
}
$('bindings').onclick=$('controls').onclick=()=>panel(true)
$('settings').onclick=$('options').onclick=()=>panel(false)
$('shade').onclick=e=>{if(e.target===$('shade'))$('dismiss').click()}
$('dismiss').onclick=()=>{$('shade').hidden=true;document.activeElement.blur()}
$('keyboard').innerHTML=[['Move · Drive / Brake / Steer','W A S D'],['Look · Fire · Aim','Mouse / LMB / RMB'],['Sprint · Crouch · Jump','Shift / C / Space'],['Reload · Switch weapon','R / 1  2'],['Throw grenade · Interact','G / E'],['Toggle truck camera','V'],['Pause · Release mouse','P / Esc'],['Mute · Fullscreen','M / F']].map(([a,b])=>'<div class="row">'+a+'<div>'+b.split(' / ').map(k=>'<kbd>'+k+'</kbd>').join(' ')+'</div></div>').join('')+'<p>Hold the right mouse button to aim. If mouse capture is unavailable, drag to look and use Space to fire. Arrow keys also turn the camera.</p>'
let unmute=72
function soundIcon(){
 const muted=config.master==0
 $('volume').querySelector('use').setAttribute('href',muted?'#mute':'#sound')
 $('volume').title=(muted?'Unmute':'Mute')+' sound (M)'
 $('volume').setAttribute('aria-label',$('volume').title)
 if(typeof audioGain!='undefined'&&audioGain)audioGain.gain.value=config.master/100
}
for(let id of ['master','sens','fov','quality','shake','invert']){
 const e=$(id),check=e.type=='checkbox'
 function refresh(){if(e.type=='range')e.previousElementSibling.textContent=config[id]+(id=='fov'?'°':'%')}
 if(check)e.checked=config[id];else e.value=config[id]
 refresh()
 e.oninput=()=>{
   config[id]=check?e.checked:+e.value;refresh();save()
   if(id=='master')soundIcon()
   if((id=='quality'||id=='fov')&&mode!='menu')resize()
 }
}
$('volume').onclick=()=>{
 if(config.master)unmute=config.master
 $('master').value=config.master?0:unmute;$('master').oninput()
}
$('fullscreen').onclick=async()=>{try{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();else await document.exitFullscreen()}catch{}}
const chapters=['BOULEVARD','UNDERPASS','PURSUIT'],tasks=['Clear the boulevard and board the armored truck.','Drive through the underpass. Avoid cars and smash through the striped barricades.','Protect the truck. Destroy the pursuing vehicles and bring down the gunship.']
function overlay(what){
 mode=what
 $('screen').hidden=what=='play';$('screen').classList.toggle('inmission',what!='menu')
 $('main').hidden=$('footer').hidden=$('cover').hidden=what!='menu';$('summary').hidden=what=='menu'
 $('shade').hidden=true
 if(what=='play')return
 release()
 if(what=='menu')return
 const won=what=='won',pause=what=='pause'
 $('chapter').textContent=won?'OPERATION BLACK TRANSIT':'0'+(part+1)+'  /  '+chapters[part]
 $('status').textContent=won?'MISSION COMPLETE':pause?'PAUSED':part==0?'OPERATOR DOWN':'VEHICLE LOST'
 $('brief').textContent=won?'Convoy secure.  '+Math.floor(elapsed/60)+'m '+Math.floor(elapsed%60)+'s   •   '+totalKills+' targets down   •   '+deaths+' retries':tasks[part]
 $('resume').firstElementChild.textContent=won?'Play again':pause?'Resume':'Retry checkpoint'
 $('retry').hidden=!pause
}
$('home').onclick=()=>overlay('menu')
$('start').onclick=()=>launch(0,true)
$('resume').onclick=()=>mode=='won'?launch(0,true):mode=='pause'?resume():launch(part)
$('retry').onclick=()=>launch(part)
let keys={},fire=false,aim=false,locked=false,drag=false
function release(){
 keys={};fire=aim=drag=false
 if(document.pointerLockElement)document.exitPointerLock()
 if(typeof ac!='undefined'&&ac)ac.suspend()
}
function capture(){
 try{canvas.requestPointerLock()?.catch(()=>{})}catch{}
}
document.addEventListener('pointerlockchange',()=>{
 locked=document.pointerLockElement===canvas
 if(!locked&&mode=='play')overlay('pause')
 if(locked&&mode!='play'&&mode!='loading')document.exitPointerLock()
})
window.addEventListener('blur',()=>{if(mode=='play')overlay('pause')})
window.addEventListener('contextmenu',e=>e.preventDefault())
window.addEventListener('keydown',e=>{
 const k=e.code
 if(k=='Escape'&&!$('shade').hidden){$('dismiss').click();return}
 if(!$('shade').hidden||e.repeat)return
 if(k=='KeyF')$('fullscreen').click()
 if(k=='KeyM')$('volume').click()
 if(k=='Enter'&&document.activeElement.tagName!='BUTTON'){
   if(mode=='menu')$('start').click()
   else if(mode=='pause'||mode=='lost'||mode=='won')$('resume').click()
 }
 if(mode=='pause'&&k=='KeyP'){resume();return}
 if(mode!='play')return
 e.preventDefault();keys[k]=true
 if(k=='Escape'||k=='KeyP'){overlay('pause');return}
 action(k)
})
window.addEventListener('keyup',e=>keys[e.code]=false)
canvas.onmousedown=e=>{
 if(mode!='play')return
 if(!locked){capture();drag=true}
 if(e.button==0&&locked){fire=true;trigger()}
 if(e.button==2)aim=true
}
window.addEventListener('mouseup',e=>{if(e.button==0)fire=false;if(e.button==2)aim=false;drag=false})
window.addEventListener('mousemove',e=>{if(mode=='play'&&(locked||drag))look(e.movementX,e.movementY)})
canvas.onwheel=e=>{if(mode=='play'&&part==0)action('switch')}
window.addEventListener('resize',()=>{if(typeof renderer!='undefined'&&renderer)resize()})
window.addEventListener('load',()=>{soundIcon()})
