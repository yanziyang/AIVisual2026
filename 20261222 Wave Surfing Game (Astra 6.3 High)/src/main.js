const $=id=>document.getElementById(id);
const body=document.body;
const keys=new Set();
const fmt=n=>Math.floor(n).toLocaleString('en-US');
function readSetting(key,fallback){
  try{return localStorage.getItem('riptide.'+key)??fallback}catch{return fallback}
}
function saveSetting(key,value){
  try{localStorage.setItem('riptide.'+key,value)}catch{}
}
let state='loading',panel='',parentPanel='',game,spray,renderer,audio,muted=readSetting('mute','0')==='1';
let heat=readSetting('mode','free')==='heat',quality=readSetting('quality','auto');
let best=0,ended=false,manualHUD=false,lastPoint=0,last=0,acc=0,frame=0,watchdog,toast;
let samples=0,windowStart=0,lastChange=0,queuedJump=0,running=false;
let meterStart=0,meterFrames=0;
function measure(now){
  if($('stats').hidden)return;
  meterFrames++;
  if(now-meterStart>=1250){
    $('stats').textContent=(1000*meterFrames/(now-meterStart)).toFixed(1)+' FPS  ·  '+renderer.canvas.width+' × '+renderer.canvas.height;
    meterStart=now;meterFrames=0;
  }
}
function icon(btn,name,label){
  $(btn).querySelector('use').setAttribute('href','#'+name);
  $(btn).setAttribute('aria-label',label);
}
function sound(){
  if(!muted&&!audio&&window.AudioContext){
    try{audio=new OceanAudio(new AudioContext())}catch{}
  }
  if(audio&&audio.ctx.state==='suspended')audio.ctx.resume().catch(()=>{});
  if(audio)audio.volume(muted||document.hidden?0:panel?.09:state==='home'?.16:.52);
  icon('sound',muted?'muted':'vol',muted?'Enable sound':'Mute ocean');
}
function changeSound(){
  muted=!muted;saveSetting('mute',+muted);sound();
}
function flash(text){
  $('toast').textContent=text;$('toast').style.opacity=1;
  clearTimeout(toast);toast=setTimeout(()=>$('toast').style.opacity=0,1600);
}
function clearKeys(){keys.clear();queuedJump=0}
function saveBest(){
  if(state==='play'&&game.score>best){
    best=Math.floor(game.score);saveSetting(heat?'heatHigh':'freeHigh',best);
  }
}
function newRide(next,initial=false){
  saveBest();clearKeys();
  state=next;ended=false;body.dataset.state=state;
  body.classList.remove('clean','quiet');manualHUD=false;
  $('shade').hidden=true;panel='';parentPanel='';
  best=Number(readSetting(heat?'heatHigh':'freeHigh','0'))||0;
  game=new Ride(state!=='play');spray=new Spray();
  if(state==='home'){
    // Hold an opening composition, keeping the water and spray in motion.
    for(let i=0;i<58;i++){game.step({});spray.update(game,STEP)}
    game.fluidTime=game.t;
  }
  lastPoint=performance.now();acc=0;
  $('timer').hidden=!heat;
  if(!initial)sound();
  renderer.draw(game,spray,0,state==='home');
  updateHUD();startLoop();
}
function takeover(){
  if(state!=='film')return;
  if(heat){newRide('play');return}
  game.demo=false;game.score=0;game.combo=1;game.chainTime=0;game.popup=null;game.distance=0;
  game.airs=0;game.longest=0;game.peakSpeed=game.speed;game.tubeTime=0;game.barrel=0;
  game.started=game.t;
  state='play';body.dataset.state=state;body.classList.remove('clean','quiet');manualHUD=false;
  updateHUD();
}
function showPanel(type,sub=false){
  if(!sub)parentPanel='';else parentPanel=panel;
  panel=type;clearKeys();stopLoop();
  body.classList.remove('quiet','clean');
  $('shade').hidden=false;
  const recap=type==='recap';
  for(const id of ['recap','instructions','preferences'])$(id).hidden=id!==type;
  $('heading').textContent=recap?(ended?'Heat complete':'Paused'):type==='preferences'?'Settings':'How to ride';
  $('dismiss').hidden=ended&&recap;
  if(recap){
    saveBest();
    $('totals').replaceChildren();
    const stats=state==='film'?[['Auto ride','On'],['Distance',fmt(game.distance)+' m']]:
      [['Score',fmt(game.score)],['Best',fmt(best)],['Distance',fmt(game.distance)+' m'],
       ['Longest barrel',game.longest.toFixed(1)+' s'],['Top speed',Math.round(game.peakSpeed*3.6)+' km/h'],['Airs',game.airs]];
    for(const [name,value] of stats){
      const div=document.createElement('div'),b=document.createElement('b');
      b.textContent=value;div.append(name,b);$('totals').append(div);
    }
    $('resume').hidden=ended;
    $('restart').textContent=ended?'Ride again':state==='film'?'Restart auto ride':'New ride';
  }
  if(type==='preferences'){
    $('mode').value=heat?'heat':'free';$('mode').disabled=state!=='home';
    $('quality').value=quality;$('angle').value=String(renderer.camera.mode);
    $('monitor').checked=!$('stats').hidden;modeNote();
  }
  const first=recap?(ended?'restart':'resume'):type==='preferences'?'quality':'gotit';
  $(first).focus({preventScroll:true});if(audio)sound();
}
function closePanel(){
  if(!panel)return;
  if(parentPanel){showPanel(parentPanel);return}
  if(ended&&panel==='recap'){newRide('home');return}
  panel='';$('shade').hidden=true;lastPoint=performance.now();
  body.classList.toggle('clean',manualHUD);
  if(audio)sound();startLoop();
}
function modeNote(){
  $('modeNote').textContent=state!=='home'?'Choose the session type from the main menu.':
    $('mode').value==='heat'?'Build the highest score you can in 90 seconds.':'An endless ride with no time limit.';
}
function apply(){
  quality=$('quality').value;heat=$('mode').value==='heat';
  saveSetting('mode',$('mode').value);saveSetting('quality',quality);
  saveSetting('cam',$('angle').value);renderer.camera.mode=Number($('angle').value);
  $('stats').hidden=!$('monitor').checked;
  renderer.quality(quality==='auto'?1:Number(quality));
  renderer.draw(game,spray,0,state==='home');closePanel();
}
function camera(){
  if(state==='home')return;
  renderer.camera.mode=(renderer.camera.mode+1)%3;saveSetting('cam',renderer.camera.mode);
  if(!manualHUD)flash(['Chase camera','Wide camera','Close camera'][renderer.camera.mode]);
}
function fullscreen(){
  const request=document.fullscreenElement?document.exitFullscreen():document.documentElement.requestFullscreen?.();
  request?.catch(()=>flash('Full screen is unavailable in this window.'));
}
document.addEventListener('fullscreenchange',()=>{
  icon('full',document.fullscreenElement?'contract':'expand',document.fullscreenElement?'Exit full screen':'Full screen');
});
function caption(id,value){
  const el=$(id);
  if(el.textContent!==String(value))el.textContent=value;
}
function updateHUD(){
  if(state==='film'){
    body.classList.toggle('quiet',performance.now()-lastPoint>3150);
    return;
  }
  if(state!=='play')return;
  const g=game;
  caption('points',fmt(g.score));
  caption('record',fmt(max(best,g.score)));
  caption('chain',g.combo>1?'×'+g.combo:'');
  caption('velocity',Math.round(g.speed*3.6));
  $('fill').style.width=clamp(g.speed/22)*100+'%';
  caption('metres',fmt(g.distance)+' m');
  const time=g.t-(g.started||0);
  $('prompt').style.opacity=time<6.4?1:0;
  const left=max(0,Math.ceil(90-time));
  caption('timer',Math.floor(left/60)+':'+String(left%60).padStart(2,'0'));
  let label='',bonus='';
  if(g.barrel>.3){label='Barrel';bonus=g.barrel.toFixed(1)+' s'}
  else if(g.air){label='Air';bonus=g.altitude.toFixed(1)+' m'}
  else if(g.popup){label=g.popup.label;bonus='+'+fmt(g.popup.value)}
  $('event').style.opacity=label?1:0;caption('trick',label);caption('bonus',bonus);
}
function controls(){
  const held=(...names)=>names.some(k=>keys.has(k));
  return {steer:Number(held('KeyD','ArrowRight'))-Number(held('KeyA','ArrowLeft')),
    pump:held('KeyW','ArrowUp'),brake:held('KeyS','ArrowDown'),jump:queuedJump>0};
}
function adapt(now){
  if(quality!=='auto'||state==='home')return;
  samples++;
  const span=now-windowStart;
  if(span<2500)return;
  const fps=samples*1000/span;
  let level=renderer.level;
  if(fps<27&&level>0)level--;
  else if(fps>(level===0?36:54)&&level<2&&now-lastChange>8000)level++;
  if(renderer.level!==level){renderer.quality(level);lastChange=now}
  samples=0;windowStart=now;
}
function tick(){
  if(!running)return;
  cancelAnimationFrame(frame);clearTimeout(watchdog);
  const now=performance.now(),dt=clamp((now-last)*.001,0,.10);
  // Schedule before rendering so the timer budget includes all drawing work.
  // Vsync normally wins. The timer keeps visible, throttled windows playable.
  frame=requestAnimationFrame(tick);
  watchdog=setTimeout(tick,state==='home'?40:21);
  if(dt>=(state==='home'?.03:.006)){
    last=now;
    if(state==='home'){
      game.fluidTime+=dt*.54;
      // Recycle spray along a fixed camera-relative path.
      spray.update(game,dt*.53);
      for(const p of spray.pool)p.z+=dt*6.3;
    }else{
      acc+=dt;
      while(acc>=STEP){
        game.step(controls());spray.update(game,STEP);acc-=STEP;
        if(game.air)queuedJump=0;
        else if(queuedJump>0){
          queuedJump=max(0,queuedJump-STEP);
          if(!queuedJump&&game.q<=11.7&&!manualHUD)flash('Carve right for open water');
        }
        if(heat&&state==='play'&&game.t>=90-1e-6){ended=true;break}
      }
      adapt(now);updateHUD();
    }
    renderer.draw(game,spray,dt,state==='home');
    measure(now);
    if(audio)audio.update(game);
    if(ended){showPanel('recap');return}
  }
}
function stopLoop(){
  running=false;cancelAnimationFrame(frame);clearTimeout(watchdog);
}
function startLoop(){
  stopLoop();if(document.hidden||panel)return;
  running=true;meterStart=windowStart=last=performance.now();meterFrames=samples=0;frame=requestAnimationFrame(tick);
  watchdog=setTimeout(tick,45);
}
function wake(){
  lastPoint=performance.now();body.classList.remove('quiet');
}
const bind={
  drop:()=>newRide('play'),watch:()=>newRide('film'),takeover,guide:()=>showPanel('instructions'),
  settings:()=>showPanel('preferences'),apply,camera,full:fullscreen,hold:()=>showPanel('recap'),
  sound:changeSound,dismiss:closePanel,gotit:closePanel,resume:closePanel,
  restart:()=>newRide(state),help:()=>showPanel('instructions',true),return:()=>newRide('home')
};
for(const [id,handler] of Object.entries(bind)){
  $(id).addEventListener('click',()=>{$(id).blur();handler()});
}
$('mode').onchange=modeNote;
$('shade').addEventListener('click',e=>{if(e.target===$('shade')&&!ended)closePanel()});
document.addEventListener('keydown',e=>{
  if(state==='loading'||e.altKey||e.ctrlKey||e.metaKey)return;
  const k=e.code;
  if(panel){
    if(k==='Escape'){e.preventDefault();closePanel()}
    if(k==='Tab'){
      const list=Array.from($('shade').querySelectorAll('button,select')).filter(b=>b.offsetHeight&&!b.disabled);
      const i=list.indexOf(document.activeElement);
      if(!e.shiftKey&&i===list.length-1){e.preventDefault();list[0].focus()}
      if(e.shiftKey&&i<=0){e.preventDefault();list.at(-1).focus()}
    }
    return;
  }
  if((k==='Space'||k==='Enter')&&document.activeElement?.tagName==='BUTTON')return;
  if(['Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Enter'].includes(k))e.preventDefault();
  if(e.repeat)return;
  if(k==='KeyM'){changeSound();return}
  if(k==='KeyF'){fullscreen();return}
  if(k==='KeyI'){
    $('stats').hidden=!$('stats').hidden;meterStart=performance.now();meterFrames=0;
    return;
  }
  if(state==='home'){
    if(k==='Space'||k==='Enter')newRide('play');
    return;
  }
  if(k==='Escape'||k==='KeyP'){showPanel('recap');return}
  if(k==='KeyR'){newRide(state);return}
  if(k==='KeyC'){camera();return}
  if(k==='KeyH'){manualHUD=!manualHUD;body.classList.toggle('clean',manualHUD);wake();return}
  if(state==='film'&&['Space','Enter','KeyA','KeyD','KeyW','KeyS','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(k))takeover();
  keys.add(k);if(k==='Space')queuedJump=.32;
});
document.addEventListener('keyup',e=>keys.delete(e.code));
window.addEventListener('blur',clearKeys);
document.addEventListener('visibilitychange',()=>{
  if(state==='loading')return;
  if(document.hidden){
    clearKeys();stopLoop();saveBest();
    if(!panel&&state==='play')showPanel('recap');
    if(audio)audio.volume(0);
  }else{if(audio)sound();startLoop()}
});
window.addEventListener('pagehide',saveBest);
window.addEventListener('resize',()=>{
  if(renderer&&game){renderer.resize();renderer.draw(game,spray,0,state==='home')}
});
window.addEventListener('pointermove',wake);window.addEventListener('pointerdown',wake);
for(const btn of document.querySelectorAll('[data-key]')){
  btn.addEventListener('pointerdown',e=>{
    e.preventDefault();btn.setPointerCapture(e.pointerId);keys.add(btn.dataset.key);
    if(btn.dataset.key==='Space')queuedJump=.32;
  });
  btn.addEventListener('lostpointercapture',()=>keys.delete(btn.dataset.key));
}
$('ocean').addEventListener('webglcontextlost',e=>{
  e.preventDefault();stopLoop();flash('Graphics interrupted. Restoring the wave…');
});
$('ocean').addEventListener('webglcontextrestored',()=>location.reload());
async function boot(){
  try{
    await $('sky').decode();
    renderer=new Renderer($('ocean'),$('sky'));
    if(quality!=='auto')renderer.quality(Number(quality));
    renderer.camera.mode=Number(readSetting('cam','0'));
    if(muted)icon('sound','muted','Enable sound');
    newRide('home',true);
  }catch(e){$('loading').textContent=e.message;console.error(e)}
}
boot();
