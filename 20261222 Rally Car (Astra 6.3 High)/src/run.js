const stage=$('stage'),test=location.search.includes('test')
let pixelLimit=1540000,split=.38,rainfall=1
const divider=$('divider')
const clay=new T.ShaderMaterial({
 side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:2,
 vertexShader:`varying vec3 N;void main(){N=normalMatrix*normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 N;void main(){vec3 n=normalize(N);float a=.53+.24*n.y+.23*n.z-.12*n.x;
 gl_FragColor=vec4(vec3(.94,.97,.99)*a,1.);}`
})
const line=new T.MeshBasicMaterial({color:0x22292e,wireframe:true,transparent:true,opacity:.48,depthWrite:false})
function compare(){
 renderer.setScissorTest(true);renderer.setScissor(0,0,Math.round(scenery.width*split),scenery.height)
 renderer.setClearColor(0x939ca5);renderer.clear()
 woods.visible=sky.visible=false;world.overrideMaterial=line;renderer.render(world,outside)
 world.overrideMaterial=null;sky.visible=woods.visible=true
 car.overrideMaterial=clay;renderer.render(car,cam)
 car.overrideMaterial=line;renderer.render(car,cam);car.overrideMaterial=null
 renderer.setClearColor(0);renderer.setScissorTest(false)
}
function resize(){
 const w=stage.clientWidth,h=stage.clientHeight
 let px=min(window.devicePixelRatio||1,sqrt(pixelLimit/(w*h)))
 renderer.setSize(floor(w*px),floor(h*px),false)
 cam.aspect=w/h;scenery.setSize(floor(w*px),floor(h*px));puddle.setSize(floor(w*px*.42),floor(h*px*.42))
 filmBuffer.setSize(scenery.width,scenery.height);texel.value.set(1/scenery.width,1/scenery.height)
}
function frame(t,v=0,w=false,rain=1){
 viewIndex=v;wire=w;rainU.value=rain;clockU.value=t
 renderer.info.reset()
 let q=pose(t)
 cameraRig(q,t);updateGlass(t,q);updateCabin(q,t);updateDriver(q,t)
 sky.position.copy(outside.position)
 renderer.setRenderTarget(puddle);renderer.clear();terrain.visible=false;renderer.render(world,mirrorCam);terrain.visible=true
 if(driver.visible){renderer.autoClear=true;probe.update(renderer,world);renderer.autoClear=false}
 // The dash fills the bottom of both forward views. Leave a safety margin
 // below the lowest edge of the windows for the refraction samples.
 const cut=viewIndex===1?0:Math.floor(scenery.height*.17)
 scenery.scissorTest=cut>0;scenery.scissor.set(0,cut,scenery.width,scenery.height-cut)
 renderer.setRenderTarget(scenery);renderer.clear();renderer.render(world,outside)
 renderer.setRenderTarget(filmBuffer);renderer.clear();renderer.render(plane,flatCam);renderer.render(car,cam)
 if(wire)compare()
 renderer.setRenderTarget(null);renderer.clear();renderer.render(filmScene,flatCam)
}
function info(){
 const gl=renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info')
 return {gpu:ext&&gl.getParameter(ext.UNMASKED_RENDERER_WEBGL),duration,distance,draws:renderer.info.render.calls,triangles:renderer.info.render.triangles,w:scenery.width,h:scenery.height}
}
// Playback and controls
const seek=$('seek'),controls=document.querySelector('.controls'),names=['Onboard','Visor','Driver'],rates=[1,.5,.25]
let hideTimer,msgTimer,last=0,dirty=true,seeking=false,didPlay=false,dragging=false,frameCost=0,count=0
function icon(d){return '<svg viewBox="0 0 24 24">'+d+'</svg>'}
function hint(message){
 $('msg').textContent=message;$('msg').classList.add('on');clearTimeout(msgTimer)
 msgTimer=setTimeout(()=>$('msg').classList.remove('on'),1350)
}
function wake(){
 stage.classList.remove('quiet');clearTimeout(hideTimer)
 if(playing&&!seeking&&!dragging)hideTimer=setTimeout(()=>{if(!controls.matches(':hover')&&!controls.matches(':focus-within'))stage.classList.add('quiet')},2200)
}
function display(){
 $('play').innerHTML=icon(playing?'<path d="M8 5v14m8-14v14" stroke-width="4" stroke-linecap="butt"/>':'<path d="M6 4l13 8-13 8Z" fill="currentColor"/>')
 $('play').title=playing?'Pause (Space)':'Play (Space)'
 $('audio').title=soundOn?'Mute (S)':'Enable sound (S)'
 $('audio').innerHTML=icon('<path d="M3 9h4l5-4v14l-5-4H3Z"/>'+(soundOn?'<path d="M16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14"/>':'<path d="M16 9l6 6m0-6-6 6"/>'))
 $('rate').textContent=rate+'×'
 $('camera').querySelector('span').textContent=names[viewIndex]
 $('mesh').setAttribute('aria-pressed',wire)
 $('rain').style.opacity=rainfall===0?.56:1;$('rain').style.color=rainfall>1?'#ff784f':''
 divider.hidden=!wire
 for(let el of controls.querySelectorAll('button'))el.setAttribute('aria-label',el.title)
 dirty=true;wake()
}
function timeline(){
 if(!seeking)seek.value=Math.round(1000*time/duration)
 seek.style.setProperty('--pos',seek.value*.1+'%')
 $('clock').textContent='0:'+String(floor(time)).padStart(2,'0')
}
function moveSplit(value){
 split=max(.015,min(.985,value));divider.style.left=split*100+'%';divider.setAttribute('aria-valuenow',Math.round(split*100));dirty=true
}
function scrub(v){time=max(0,min(duration-.001,v));dirty=true;timeline()}
function act(id){
 switch(id){
  case 'play':playing=!playing;last=0;break
  case 'restart':scrub(0);break
  case 'audio':
   try{sound??=makeSound();sound.ctx.resume();soundOn=!soundOn}
   catch(e){hint('Audio unavailable');console.warn(e)}
   break
  case 'rate':rate=rates[(rates.indexOf(rate)+1)%rates.length];hint(rate+'× speed');break
  case 'camera':viewIndex=(viewIndex+1)%3;hint(names[viewIndex]);break
  case 'mesh':wire=!wire;if(wire)hint('Drag to compare mesh and render');break
  case 'rain':rainfall=rainfall===1?2:rainfall===2?0:1;hint(['Rain off','Rain','Heavy rain'][rainfall]);break
  case 'full':
   if(document.fullscreenElement)document.exitFullscreen()
   else stage.requestFullscreen?.().catch(()=>hint('Full screen unavailable'))
   break
 }
 display();sound?.update(pose(time),time)
}
for(const b of controls.querySelectorAll('button'))b.onclick=e=>{act(b.id);if(e.detail)b.blur()}
seek.onpointerdown=e=>{didPlay=playing;seeking=true;playing=false;seek.setPointerCapture(e.pointerId);wake()}
seek.oninput=()=>scrub(seek.value*duration/1000)
seek.onlostpointercapture=()=>{seeking=false;playing=didPlay;seek.blur();last=0;display()}
divider.onpointerdown=e=>{e.preventDefault();dragging=true;divider.setPointerCapture(e.pointerId);wake()}
divider.onpointermove=e=>{if(dragging)moveSplit((e.clientX-stage.getBoundingClientRect().left)/stage.clientWidth)}
divider.onlostpointercapture=()=>{dragging=false;wake()}
divider.onkeydown=e=>{if(e.key.startsWith('Arrow')){e.stopPropagation();e.preventDefault();moveSplit(split+(e.key==='ArrowLeft'||e.key==='ArrowDown'?-.03:.03))}}
stage.addEventListener('pointermove',wake)
stage.addEventListener('pointerdown',wake)
controls.addEventListener('pointerleave',wake)
$('view').onclick=e=>{if(e.pointerType!=='touch')act('play')}
window.addEventListener('keydown',e=>{
 if(e.ctrlKey||e.metaKey||e.altKey)return
 if(e.target===seek&&e.key.startsWith('Arrow'))return
 if(e.target.tagName==='BUTTON'&&e.code==='Space')return
 let id={Space:'play',KeyS:'audio',KeyM:'audio',KeyC:'camera',KeyW:'mesh',KeyF:'full',KeyT:'rate',KeyR:'rain',Digit0:'restart'}[e.code]
 if(id){e.preventDefault();if(!e.repeat)act(id)}
 if(e.code==='ArrowLeft'||e.code==='ArrowRight'){
  e.preventDefault();scrub(time+(e.code==='ArrowLeft'?-1:1)*(playing?2:1/30));wake()
 }
})
document.addEventListener('visibilitychange',()=>{last=0;sound?.update(pose(time),time,document.hidden)})
window.addEventListener('resize',()=>{resize();dirty=true})
document.addEventListener('fullscreenchange',()=>{resize();dirty=true})
function tick(now){
 const dt=last?(now-last)*.001:0;last=now
 if(!document.hidden&&(playing||dirty)){
  if(playing)time=wrap(time+min(dt,.09)*rate,duration)
  frame(time,viewIndex,wire,rainfall);timeline()
  sound?.update(pose(time),time)
  dirty=false
  // Back off after sustained GPU pressure. Avoid oscillating quality levels.
  if(playing&&dt>0&&dt<.4&&!wire){
   frameCost+=dt;count++
   if(frameCost>2.6){
    if(count/frameCost<29&&pixelLimit>620000){
     pixelLimit=max(620000,pixelLimit*.74);resize()
    }
    frameCost=count=0
   }
  }
 }
 requestAnimationFrame(tick)
}
resize();frame(0);display();timeline()
if(test){
 $('loading').style.display='none';stage.classList.add('quiet')
 window.rally={frame:(t,v,w,r)=>{divider.hidden=!w;frame(t,v,w,r)},info}
}else{
 $('loading').classList.add('off')
 requestAnimationFrame(()=>{wake();requestAnimationFrame(tick)})
}
