const main=$('main'),ink=$('#ink').getContext('2d'),nav=$('nav'),seek=$('input'),tip=$('#tip'),view=$('#view');
const parts=$('#build'),rows=stageNames.map(n=>{
 let r=document.createElement('div');r.className='row';r.innerHTML='<b>'+n+'</b><span>—</span>';$('#rows').append(r);return r
});
const timeline=[[0,'B-2 Spirit'],[1.82,'Plan view'],[3.88,'Landing gear'],[5.1,'Airframe'],[7.63,'Cockpit'],[10.49,'Weapons bays'],[13.64,'Engines'],[18.42,'Fuel systems'],[21.22,'Skin panels'],[25.24,'Flight deck glass'],[26.25,'Final coating'],[28.72,'Exploded view'],[34.86,'Takeoff roll'],[41.99,'Climb']];
for(let [t] of timeline.slice(1)){
 let k=document.createElement('div');k.className='tick';k.style.left=(t/45*100)+'%';$('#rail').append(k)
}
const test=new URLSearchParams(location.search).has('test');
let playing=!test,now=0,last=0,dirty=true,lastInput=performance.now(),overNav=false,drag=null,scrubbing=false,resume=false,pixelScale=1;
const mmss=t=>'0:'+String(floor(t)).padStart(2,'0');
const fmt=n=>n.toLocaleString('en-US');
const layers=[
 ['Upper skin','Wing panels and cockpit glass','#91b8de',[15.36,28.29,-2.8]],
 ['Systems','Engines, tanks, cockpit and bays','#f0ac52',[12.1,21.94,-.46]],
 ['Airframe','Spars, ribs and bulkheads','#c1c975',[14.11,15.58,-1.7]],
 ['Lower skin','Belly panels and gear doors','#9eacbf',[15.4,8.73,-2.64]],
 ['Landing gear','Ten wheels on three struts','#a4c8cd',[5.24,1.35,-1.52]]
];
const callouts=[
 [4.59,5.78,'Nose gear',[0,1.38,6.42],163,48],
 [4.88,6.45,'Main landing gear',[-5.24,1.12,-1.57],-133,98],
 [5.89,7.47,'Wing spars',[9.24,3.24,2.76],108,-91],
 [6.34,7.61,'Center keel',[.1,3.67,-.36],-145,-93],
 [8.36,9.46,'Instrument panel',[.81,3.99,6.77],136,-98],
 [8.96,10.3,'Ejection seats',[-.81,4.58,5.59],-132,-86],
 [9.61,10.43,'Avionics racks',[-.46,3.72,4.18],-159,72],
 [10.83,13.55,'Weapons bay',[-1.35,2.95,-3.33],-117,96],
 [12.03,13.55,'Rotary launcher',[1.36,3.53,-.55],91,-100],
 [14.42,15.94,'F118 turbofan',[-3.98,3.93,-.33],-145,-104],
 [15.31,16.09,'Intake duct',[-3.99,4.2,3.66],111,89],
 [16.47,18.4,'Turbine casing',[3.98,3.88,-.533],-130,101],
 [17.19,18.4,'Curved inlet',[5.64,4.29,3.67],123,-82],
 [19,21.19,'Wing tanks',[9.79,3.39,.821],-113,-96],
 [19.92,21.19,'Hydraulic lines',[7.44,3.36,3.92],102,117],
 [22.25,23.81,'Lower skin',[-8,2.77,.34],-97,108],
 [23.96,25.21,'Engine cover',[-4.88,4.97,2.26],-118,-96],
 [24.74,25.96,'Leading edge',[10,3.14,3.15],93,92],
 [25.96,26.93,'Cockpit glass',[0,4.31,7.1],-133,75],
 [26.99,28.26,'Final coating',[-10,3.59,0],-112,-96]
];
function strokePath(points,width=1.45,col='#fff',amount=1){
 if(amount<=0)return;
 ink.strokeStyle=col;ink.lineWidth=width;ink.beginPath();ink.moveTo(points[0][0],points[0][1]);
 let rest=amount*(points.length-1);
 for(let i=1;i<points.length&&rest>0;i++,rest--){
  let a=points[i-1],b=points[i],u=min(1,rest);ink.lineTo(mix(a[0],b[0],u),mix(a[1],b[1],u))
 }
 ink.stroke()
}
function point2(p){let [x,y]=project(p);return [x*1280/viewW,y*720/viewH]}
function rounded(x,y,w,h,r,c){ink.fillStyle=c;ink.beginPath();ink.roundRect(x,y,w,h,r);ink.fill()}
function dot(x,y,c='#fff'){
 ink.fillStyle=c;ink.beginPath();ink.arc(x,y,3.6,0,TAU);ink.fill();
 ink.lineWidth=1;ink.strokeStyle=c;ink.beginPath();ink.arc(x,y,7,0,TAU);ink.stroke()
}
function shade(n){ink.shadowColor='rgba(6,12,20,.49)';ink.shadowBlur=n;ink.shadowOffsetY=n*.32}
function label(x,y,str,size,c,weight=600,align='left'){
 ink.font=weight+' '+size+'px "Segoe UI",Arial';ink.fillStyle=c;ink.textBaseline='middle';ink.textAlign=align;ink.fillText(str,x,y)
}
function diagram(t){
 ink.save();ink.globalAlpha=ramp(1.82,1.97,t)*(1-ramp(4.06,4.45,t));
 const xy=([x,d])=>point2([x,.09,10-d]),path=(pts,w=2,f=1,col='#fff9e6')=>strokePath(pts.map(xy),w,col,f);
 shade(7);ink.lineJoin='round';ink.lineCap='round';
 for(let s of sides){
  let u=ramp(1.82,2.47,t);
  path([[0,0],[s*span,front(span)],...edge.slice().reverse().map(([x,d])=>[s*x,d])],3,u);
  path([[0,1.04],...edge.map(([x])=>[s*x,front(x)+1.04]).slice(1,-1),...[...edge].slice(0,-1).reverse().map(([x,d])=>[s*x,d-1.26])],1.5,ramp(2.01,2.87,t));
  for(let k=0;k<8;k++){
   let x=6.89+k*1.951;path([[x*s,front(x)+.98],[x*s,back(x)-1.16]],1.38,ramp(2.05+.059*k,2.55+.055*k,t))
  }
  path([[s*3.34,4.78],[s*4.76,4.36],[s*6.29,5.24],[s*6.29,15.41],[s*4.78,14.59],[s*3.34,15.21],[s*3.34,4.78]],1.64,ramp(2.21,2.94,t));
  path([[0,1.77],[1.42*s,2.44],[1.866*s,4.59],[1.657*s,7.86],[1.3*s,13.56]],1.53,ramp(2.12,2.88,t))
 }
 ink.globalAlpha*=ramp(2.34,2.88,t);
 function measure(a,b,offset,caption){
  let p=xy(a),q=xy(b),dx=q[0]-p[0],dy=q[1]-p[1],len=Math.hypot(dx,dy);
  ink.save();ink.translate(...p);ink.rotate(atan2(dy,dx));
  for(let x of [0,len]){
   strokePath([[x,0],[x,offset+Math.sign(offset)*11]],1.17);
   let v=x===0?1:-1;strokePath([[x+v*12,offset-4],[x,offset],[x+v*12,offset+4]],2)
  }
  strokePath([[0,offset],[len,offset]],1.8);
  label(len/2,offset+Math.sign(offset)*22,caption,22,'white',700,'center');ink.restore()
 }
 measure([-span,20.9],[span,20.9],-32,'172 ft');
 measure([-span,0],[-span,20.9],-37,'69 ft');ink.restore()
}
function annotations(t,spread){
 ink.clearRect(0,0,1280,720);
 if(inspect)return;
 if(t>=1.82&&t<4.49)diagram(t);
 for(let [start,end,str,anchor,dx,dy] of callouts){
  if(t<start||t>end)continue;
  const [x,y]=point2(anchor);if(x<4||x>1276||y<3||y>680)continue;
  ink.save();let u=ramp(start,start+.172,t)*(1-ramp(end-.14,end,t));ink.globalAlpha=u;
  ink.font='600 15px "Segoe UI",Arial';
  let w=ink.measureText(str).width+28,cy=max(131,min(596,y+dy)),cx=min(1230-w/2,max(w/2+26,x+dx));
  if(cy<347)cx=min(949-w*.5,cx);
  if(Math.hypot(x-cx,y-cy)<56)cy-=103;
  shade(5);strokePath([[x,y],[cx,cy]],1.56,'#fff',min(1,u*1.5));dot(x,y);shade(11);
  rounded(cx-w/2,cy-15.5,w,31,6,'#fffef9');shade(0);label(cx,cy-.4,str,15,'#19212a',650,'center');ink.restore()
 }
 if(spread>.657){
  ink.save();ink.globalAlpha=ramp(.66,1,spread);
  layers.forEach(([title,detail,color,p],i)=>{
   const [x,y]=point2(p),cy=118+i*119;
   shade(4);strokePath([[x,y],[881,cy],[929,cy]],1.57);dot(x,y);shade(12);
   rounded(928,cy-36,319,72,9,'rgba(14,23,33,.93)');shade(0);
   label(961,cy,('0'+(5-i)),21,color,700,'center');
   strokePath([[990,cy-17],[990,cy+17]],1,'#ffffff44');
   label(1009,cy-11,title,18,'white',650);label(1009,cy+12,detail,14,'#d4dfeb',400)
  });ink.restore()
 }
}
function overlays(t,spread){
 let showBuild=ramp(3.32,3.81,t)*(1-ramp(28.11,28.65,t));
 parts.style.opacity=inspect?0:showBuild;
 if(showBuild){
  let count=0;
  for(let i=0;i<8;i++){
   let a=stageTimes[i],n=upper(a,t);count+=n;
   let state=n===a.length?'done':t>a[0]-.38?'active':'';
   rows[i].className='row '+state;let txt=n?fmt(n):'—';
   if(rows[i].lastChild.textContent!==txt)rows[i].lastChild.textContent=txt
  }
  $('#percent').textContent=floor(100*count/pieceCount)+'%';$('#bar i').style.transform='scaleX('+count/pieceCount+')';$('#total strong').textContent=fmt(count)
 }
 $('#sub').textContent=inspect?'Free orbit':t<1.82?'Airframe assembly':t<4.49?'Plan view':t<28.72?'Airframe assembly':t<34.86?'Exploded view':t<41.27?'Takeoff roll':'Climb';
 $('#facts').style.opacity=inspect?0:ramp(42.74,43.38,t);$('#return').hidden=!inspect;
 $('#fill').style.width=t/45*100+'%';$('#timer b').textContent=mmss(t);seek.value=t;
 annotations(t,spread)
}
function show(t){overlays(t,film(t))}
function resize(){
 let rect=main.getBoundingClientRect();viewW=rect.width;viewH=rect.height;
 let d=min(devicePixelRatio,1600/viewW)*pixelScale;
 renderer.setPixelRatio(d);renderer.setSize(viewW,viewH,false);
 let w=Math.round(viewW*min(2,devicePixelRatio));ink.canvas.width=w;ink.canvas.height=Math.round(w*9/16);
 ink.setTransform(w/1280,0,0,w/1280,0,0);dirty=true
}
function controls(){
 const svg=p=>'<svg viewBox="0 0 24 24">'+p+'</svg>';
 $('#play').innerHTML=svg(playing?'<path d="M5 4h5v16H5zM14 4h5v16h-5z"/>':'<path d="M6 3L21 12 6 21Z"/>');
 $('#sound').innerHTML=svg('<path d="M3 9h4l5-4v14l-5-4H3Z"/>'+(soundOn?'<path d="M15 9q3 3 0 6M18 6q6 6 0 12"/>':'<path d="m16 10 5 5m0-5-5 5"/>'));
 function name(s,n,k){let el=$(s);el.setAttribute('aria-label',n);el.title=n+' ('+k+')'}
 name('#play',playing?'Pause':now>=45?'Replay':'Play','Space');name('#sound',soundOn?'Mute':'Enable sound','M')
}
function wake(){lastInput=performance.now();main.classList.remove('quiet')}
function setPlay(v){
 if(v&&now>=45)now=0;
 if(v)inspect=null;
 playing=v;dirty=true;last=0;syncAudio();controls();wake()
}
function go(t){now=min(45,max(0,t));inspect=null;last=0;dirty=true;syncAudio();wake()}
function restart(){now=0;setPlay(true)}
function full(){if(document.fullscreenElement)document.exitFullscreen();else document.documentElement.requestFullscreen?.()}
$('#play').onclick=()=>setPlay(!playing);$('#restart').onclick=restart;$('#sound').onclick=toggleSound;$('#fullscreen').onclick=full;
$('#return').onclick=()=>go(now);
seek.oninput=()=>go(+seek.value);
seek.onpointerdown=()=>{resume=playing;scrubbing=true;setPlay(false)};
function finish(){if(scrubbing){scrubbing=false;if(resume&&now<45)setPlay(true)}drag=null}
window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish);
seek.onpointermove=e=>{
 let r=seek.getBoundingClientRect(),u=clamp((e.clientX-r.left)/r.width);
 tip.hidden=false;tip.style.left=100*u+'%';tip.textContent=mmss(u*45)+'  ·  '+timeline.filter(x=>x[0]<=u*45).at(-1)[1]
};
seek.onpointerleave=()=>tip.hidden=true;nav.onpointerenter=()=>overNav=true;nav.onpointerleave=()=>overNav=false;
function orbitMode(){
 if(inspect)return;
 let v=eye.clone().sub(focus);inspect={a:atan2(v.x,v.z)/rad,b:Math.asin(v.y/v.length()),r:v.length(),look:focus.toArray()};
 setPlay(false)
}
view.onpointerdown=e=>{view.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY,moved:false}};
view.onpointermove=e=>{
 if(!drag)return;let dx=e.clientX-drag.x,dy=e.clientY-drag.y;
 if(!drag.moved&&Math.hypot(dx,dy)<4)return;
 orbitMode();drag.moved=true;inspect.a-=dx*.32;inspect.b=max(Math.asin(min(.999,(.29-inspect.look[1])/inspect.r)),min(1.561,inspect.b+dy*.005));
 drag.x=e.clientX;drag.y=e.clientY;dirty=true
};
view.onpointerup=()=>{if(drag&&!drag.moved)setPlay(!playing)};
view.onwheel=e=>{e.preventDefault();orbitMode();inspect.r=min(180,max(3,inspect.r*exp(e.deltaY*.001)));inspect.b=max(inspect.b,Math.asin(max(-.99,(.29-inspect.look[1])/inspect.r)));dirty=true};
window.addEventListener('keydown',e=>{
 let k=e.key.toLowerCase();if(e.altKey||e.ctrlKey||e.metaKey)return;
 if(k===' '||k==='k')setPlay(!playing);else if(k==='f')full();else if(k==='m')toggleSound();else if(k==='r')restart();
 else if(k==='arrowleft'||k==='arrowright')go(now+(k==='arrowright'?1:-1)*(e.shiftKey?5:1));
 else if(k==='home')go(0);else if(k==='end'){setPlay(false);go(45)}
 else if(k==='escape'&&inspect)go(now);else return;e.preventDefault();wake()
});
window.addEventListener('pointermove',wake);window.addEventListener('pointerdown',wake);
window.addEventListener('resize',resize);
document.addEventListener('visibilitychange',()=>{last=0;syncAudio()});
let frames=0,elapsed=0;
function loop(ms){
 requestAnimationFrame(loop);if(document.hidden)return;
 if(playing&&last&&!document.hidden){
  let dt=(ms-last)/1000;
  now=audioSource?max(now,output.currentTime-audioOrigin):now+min(.5,dt);
  if(now>=45){now=45;setPlay(false)}
  if(dt>0&&dt<.45){frames++;elapsed+=dt}
  if(elapsed>1.5){
   if(frames/elapsed<32&&pixelScale>.69){pixelScale*=.844;resize()}
   frames=elapsed=0
  }
 }
 last=ms;
 if(playing||dirty){show(now);dirty=false}
 if(playing&&!overNav&&performance.now()-lastInput>2530&&viewW>innerHeight)main.classList.add('quiet')
}
resize();controls();film(30.8);show(0);dirty=false;$('#loading').hidden=true;wake();requestAnimationFrame(loop);

