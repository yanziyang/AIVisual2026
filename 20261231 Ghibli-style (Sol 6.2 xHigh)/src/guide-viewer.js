// The guide uses the film renderer directly and loads only after interaction.
{
  const byId=id=>document.getElementById(id);
  const stage=byId('stage'), canvas=byId('viewport'), poster=byId('poster');
  const enable=byId('enable'), timeSlider=byId('time'), cut=byId('cut'), play=byId('play');
  const orbit=byId('orbit'), shadows=byId('shadow'), hint=byId('hint'), status=byId('stage-msg');
  const shots=window.Sunseed.shots, cards=Array.from(document.querySelectorAll('.shot'));
  let time=37.55, player=null, playing=false, last=0, requested=false;
  let yaw=0,pitch=0,zoom=1,pointer=null;

  function display(){
    const current=shots.find(s=>time<s.end)??shots.at(-1);
    const whole=(time%60).toFixed(2).padStart(5,'0');
    timeSlider.value=time;
    byId('position').value=String(Math.floor(time/60)).padStart(2,'0')+':'+whole;
    byId('shot-note').textContent=current.note;
    cut.value=current.id;
    for(const card of cards)card.setAttribute('aria-pressed',String(card.dataset.id===current.id));
  }
  function camera(){
    if(!orbit.checked)return {};
    const {camera:eye,look,fov}=window.Sunseed.camera(time);
    const d=sub(eye,look), radius=Math.hypot(...d)*zoom;
    const a=Math.atan2(d[0],d[2])+yaw, b=clamp(Math.asin(d[1]/(Math.hypot(...d)||1))+pitch,-1.24,1.24);
    const rotated=add(look,[radius*sine(a)*cosine(b),radius*sine(b),radius*cosine(a)*cosine(b)]);
    return {camera:rotated,look,fov,roll:0,focus:[1,0]};
  }
  function draw(){
    if(!player)return;
    player.draw(time,{...camera(),shadows:shadows.checked,title:!orbit.checked});
  }
  function loop(stamp){
    requested=false;
    if(playing){
      time=clamp(time+Math.min(.11,(stamp-(last||stamp))/1000),0,53.99);
      last=stamp;
      if(time>=53.99)pause();
    }
    display();draw();
    if(playing)schedule();
  }
  function schedule(){
    if(!requested){
      requested=true;
      requestAnimationFrame(loop);
    }
  }
  function pause(){
    playing=false;last=0;play.textContent='Play';
    play.setAttribute('aria-pressed','false');
  }
  function resetCamera(){yaw=0;pitch=0;zoom=1;}
  function go(value){
    time=clamp(value,0,53.99);
    resetCamera();
    schedule();
  }
  function boot(){
    if(player)return true;
    try{
      player=window.Sunseed.create(canvas,{samples:4,shadowSize:1024});
      canvas.hidden=false;poster.hidden=true;
      byId('placeholder').hidden=true;
      for(const control of [timeSlider,cut,play,orbit,shadows])control.disabled=false;
      status.textContent='';
      display();schedule();
      return true;
    }catch(error){
      status.textContent='The interactive scene requires WebGL 2. The excerpt and rendered frames are available below.';
      enable.disabled=true;
      return false;
    }
  }
  function selectCut(id){
    const shot=shots.find(s=>s.id===id);
    if(!shot)return;
    pause();go(shot.start+.31);
  }

  enable.addEventListener('click',()=>{
    if(boot())play.focus({preventScroll:true});
  });
  timeSlider.addEventListener('input',()=>{pause();go(Number(timeSlider.value));});
  cut.addEventListener('change',()=>selectCut(cut.value));
  play.addEventListener('click',()=>{
    if(playing){pause();return;}
    if(time>=53.99)go(0);
    playing=true;play.textContent='Pause';play.setAttribute('aria-pressed','true');last=0;schedule();
  });
  orbit.addEventListener('change',()=>{
    resetCamera();
    canvas.classList.toggle('orbit',orbit.checked);
    hint.textContent=orbit.checked?'Drag or use arrow keys to orbit. Scroll to zoom.':'';
    if(orbit.checked){pause();canvas.focus({preventScroll:true});}
    schedule();
  });
  shadows.addEventListener('change',schedule);
  cards.forEach(card=>card.addEventListener('click',()=>{
    if(!boot()){
      poster.src=card.querySelector('img').src;
      poster.alt=card.querySelector('strong').textContent;
    }
    selectCut(card.dataset.id);
    byId('inspect').scrollIntoView({behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    if(player)cut.focus({preventScroll:true});
  }));
  canvas.addEventListener('pointerdown',event=>{
    if(!orbit.checked)return;
    pointer=[event.pointerId,event.clientX,event.clientY];
    canvas.setPointerCapture(event.pointerId);
  });
  canvas.addEventListener('pointermove',event=>{
    if(!pointer||pointer[0]!==event.pointerId)return;
    yaw-=(event.clientX-pointer[1])*.008;
    pitch=clamp(pitch+(event.clientY-pointer[2])*.007,-1.1,1.1);
    pointer=[event.pointerId,event.clientX,event.clientY];schedule();
  });
  for(const action of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(action,()=>pointer=null);
  canvas.addEventListener('wheel',event=>{
    if(!orbit.checked)return;
    event.preventDefault();
    zoom=clamp(zoom*Math.exp(event.deltaY*.00115),.38,2.75);schedule();
  },{passive:false});
  canvas.addEventListener('keydown',event=>{
    if(!orbit.checked)return;
    const keys={ArrowLeft:[-.10,0],ArrowRight:[.10,0],ArrowUp:[0,.10],ArrowDown:[0,-.10]};
    const delta=keys[event.key];
    if(!delta)return;
    event.preventDefault();yaw+=delta[0];pitch=clamp(pitch+delta[1],-1.1,1.1);schedule();
  });
  stage.addEventListener('webglcontextlost',event=>{
    event.preventDefault();pause();
    status.textContent='The graphics context was interrupted. Reload this page to restart the 3D viewer.';
  },true);
  display();
}
