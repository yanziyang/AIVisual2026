const $=id=>document.getElementById(id);
const movie=$('film'),timegraph=$('timegraph'),planView=$('map');
let idx=-1;
const jumps=[...document.querySelectorAll('.jump')];
function canvas2(el){
 const width=el.clientWidth,height=el.clientHeight,k=Math.min(2,devicePixelRatio);
 if(el.width!==Math.round(width*k)||el.height!==Math.round(height*k)){
   el.width=Math.round(width*k);el.height=Math.round(height*k);
 }
 const g=el.getContext('2d');
 g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,width,height);return [g,width,height];
}
function drawMap(data){
 const [g,w,h]=canvas2(planView);
 if(!w||!h)return;
 const [y,x,z,bank,fov,rate,cx,cy,ax,ay,tl,tr,heading]=data;
 const W=w/9.48,H=Math.min(h/11.2,W),X=x=>w/2+x*W,Y=a=>h/2-a*H;
 g.fillStyle='#0a1016';g.fillRect(0,0,w,h);g.lineWidth=1;
 for(const j of [-1,1]){
    g.fillStyle='#1b242b';g.fillRect(X(j*2.56-1.65),0,3.3*W,h);
    g.fillStyle='#32404a';
    for(const x of [-1,1])g.fillRect(X(j*2.56+x*1.16),0,1,h);
    for(let i=-Math.ceil(h/H);i<h/H;i++)g.fillRect(X(j*2.56-1.31),Y(i-y%1),2.62*W,1);
    g.fillStyle='#7a6742';g.fillRect(X(.65*j),0,1,h);
    const nose=j>0?tr:tl,len=j>0?360:100;
    const a=Y(nose),b=Y(nose+j*len);
    g.save();
    g.translate(X(j*2.56),a);g.scale(1,-j);
    g.fillStyle=j===1?'#b7c6cf':'#526674';g.beginPath();g.roundRect(-1.7*W,0,3.4*W,len*H,Math.min(W*1.62,H*1.7));g.fill();
    g.fillStyle='#263a4b';g.beginPath();g.roundRect(-1.35*W,.79*H,2.7*W,1.36*H,Math.min(H*.63,W*.8));g.fill();
    g.fillStyle=j>0?'#f75b48':'#edb958';g.fillRect(-1.69*W,1.61*H,.148*W,(len-3.2)*H);
    g.fillRect(1.54*W,1.61*H,.148*W,(len-3.2)*H);
    g.fillStyle='#11161b';
    for(let car=20;car<len;car+=20)g.fillRect(-1.69*W,car*H-1,3.38*W,2);
    g.restore();
 }
 const angle=Math.atan2(ay-cy,ax-cx),spread=Math.atan(16/9*Math.tan(fov*Math.PI/360));
 g.fillStyle='rgba(116,218,234,.14)';g.strokeStyle='#579aa5';g.lineWidth=1;
 g.beginPath();g.moveTo(X(cx),Y(cy));
 for(const a of [angle-spread,angle+spread])g.lineTo(X(cx+Math.cos(a)*3.75),Y(cy+Math.sin(a)*3.75));
 g.closePath();g.fill();g.stroke();
 g.save();g.translate(X(cx),Y(cy));g.rotate(Math.PI/4);g.fillStyle='#7ddbeb';g.fillRect(-3.75,-3.75,7.5,7.5);g.restore();
 g.save();g.translate(X(x),Y(0));g.rotate(-heading*Math.PI/180);
 g.fillStyle='#ff8143';g.fillRect(-W*.44,-1,W*.88,2);
 for(const i of [-1,0,1]){
    g.beginPath();g.arc(i*.512*W*Math.cos(bank*Math.PI/180),0,Math.max(2.7,W*(i===0?.248:.15)),0,Math.PI*2);g.fill();
 }
 g.restore();
}
function plot(index){
 const [g,w,h]=canvas2(timegraph);
 const x=i=>i*w/576,y=v=>h-4-v*(h-12)/32;
 g.strokeStyle='#28343d';g.lineWidth=1;
 for(let i=0;i<=24;i++){g.beginPath();g.moveTo(x(i*24),0);g.lineTo(x(i*24),h);g.stroke()}
 g.beginPath();for(let i=0;i<576;i++)g.lineTo(x(i),y(samples[i][5]));
 g.lineWidth=2;g.strokeStyle='#ff8143';g.stroke();g.lineTo(w,h);g.lineTo(0,h);g.closePath();
 const fill=g.createLinearGradient(0,0,0,h);fill.addColorStop(0,'rgba(255,129,67,.32)');fill.addColorStop(1,'rgba(255,129,67,.02)');g.fillStyle=fill;g.fill();
 g.fillStyle='#7ddbeb';g.fillRect(x(index)-1,0,2,h);g.beginPath();g.arc(x(index),y(samples[index][5]),4,0,Math.PI*2);g.fill();
}
function read(i,force=false){
 i=Math.min(575,Math.max(0,i));if(i===idx&&!force)return;idx=i;
 const data=samples[idx], [y,x,z,bank,fov,rate]=data;
 $('tc').textContent=(i/24).toFixed(2).padStart(5,'0');$('fc').textContent=String(i+1).padStart(3,'0')+' / 576';
 $('travel').textContent=y.toFixed(1)+' m';$('height').textContent=z.toFixed(2)+' m';$('bank').textContent=Math.round(bank)+'°';
 $('fov').textContent=fov.toFixed(1)+'°';$('speed').textContent=rate.toFixed(1)+' m/s';
 jumps.forEach((el,j)=>el.setAttribute('aria-pressed',String(idx>=+el.dataset.frame&&(j===jumps.length-1||idx<+jumps[j+1].dataset.frame))));
 drawMap(data);plot(i);
}
function seek(frame){
 movie.pause();
 const i=Math.max(0,Math.min(575,frame));
 movie.currentTime=(i+.1)/24;read(i);
}
$('prev').onclick=()=>seek(idx-1);$('next').onclick=()=>seek(idx+1);
jumps.forEach(b=>b.onclick=()=>{seek(+b.dataset.frame);if(movie.getBoundingClientRect().top<0)movie.scrollIntoView({block:'center'})});
document.querySelectorAll('.rate').forEach(b=>b.onclick=()=>{
 movie.playbackRate=+b.dataset.rate;
 document.querySelectorAll('.rate').forEach(k=>k.classList.toggle('active',k===b));
});
timegraph.onpointerdown=e=>{timegraph.setPointerCapture(e.pointerId);seek(Math.floor(576*e.offsetX/timegraph.clientWidth))};
timegraph.onpointermove=e=>{if(timegraph.hasPointerCapture(e.pointerId))seek(Math.floor(576*e.offsetX/timegraph.clientWidth))};
function sync(){read(Math.floor(movie.currentTime*24+.001))}
movie.addEventListener('seeked',sync);movie.addEventListener('ended',sync);
movie.addEventListener('play',function tick(){if(!movie.paused){sync();requestAnimationFrame(tick)}});
new ResizeObserver(()=>read(Math.max(0,idx),true)).observe(planView);
read(0);
