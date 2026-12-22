// Local-only preview and visual regression sheet. No dependencies or outside requests.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname,join } from 'node:path';
const root=dirname(dirname(fileURLToPath(import.meta.url)));
const load=n=>readFileSync(join(root,n));
const viewer=`<!doctype html><meta charset=utf-8><title>Riptide · test</title>
<style>body{margin:0;background:#123;color:white;font:16px monospace}img{width:50%;vertical-align:top}canvas{display:block;width:100vw;height:100vh}#metrics{position:fixed;top:2px;left:2px;background:#112d;padding:5px;white-space:pre-wrap}</style>
<canvas id="c"></canvas><div id="metrics">Starting</div>
<script>
window.onerror=(message,src,line)=>{metrics.textContent=message+' / '+line}
</script>
${['sea','ride','materials','rider','spray','renderer'].map(n=>'<script src="/src/'+n+'.js"></script>').join('')}
<script>
const params=new URLSearchParams(location.search);
const sky=new Image();sky.src='/src/coast.png';
sky.onload=()=>{
  const r=new Renderer(c,sky),g=new Ride(true),spray=new Spray();
  r.quality(Number(params.get('quality')||1));
  r.camera.mode=Number(params.get('cam')||0);
  const intro=params.has('intro');
  const gl=r.gl,ext=gl.getExtension('WEBGL_debug_renderer_info');
  const details=()=>[document.visibilityState,document.hasFocus()?'focused':'unfocused',ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)].join(' ');
  if(params.has('bench')){
    let msg=details();
    const sample=new Uint8Array(4);
    const frame=()=>{
      for(let i=0;i<4;i++){g.step({});spray.update(g,STEP)}
      r.draw(g,spray,1/30,intro);
    };
    for(const q of [0,1,2]){
      r.quality(q);
      frame();gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
      let begin=performance.now();
      for(let i=0;i<24;i++)frame();
      gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
      msg+='\\n'+c.width+' × '+c.height+'    '+((performance.now()-begin)/24).toFixed(2)+' ms per frame';
    }
    metrics.textContent=msg;
    return;
  }
  if(params.has('sheet')){
    c.style.display='none';c.width=960;c.height=540;r.gl.viewport(0,0,960,540);
    for(const q of params.get('sheet').split(',')){
      while(g.t<Number(q)){g.step({});spray.update(g,STEP)}
      r.draw(g,spray,0,intro);
      const img=new Image();img.src=c.toDataURL('image/jpeg',.94);document.body.append(img);
    }
    metrics.style.display='none';return;
  }
  let start=performance.now(),last=start,ticks=0,cost=0;
  function frame(now){
    let dt=Math.min(.065,(now-last)*.001);
    last=now;
    for(let n=0;n<Math.round(dt/STEP);n++){g.step({});spray.update(g,STEP)}
    const f=performance.now();
    r.draw(g,spray,dt,intro);
    cost+=performance.now()-f;ticks++;
    if(now-start>2000){
      metrics.textContent=details()+'\\n'+[c.width,c.height,(1000*ticks/(now-start)).toFixed(1)+' FPS',(cost/ticks).toFixed(2)+' ms CPU','t='+g.t.toFixed(1),'GL error '+r.gl.getError()].join('  ');
      ticks=0;cost=0;start=now;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
</script>`;
createServer((req,res)=>{
  const path=new URL(req.url,'http://localhost').pathname;
  const valid=/^\/src\/(sea|ride|materials|rider|spray|renderer)\.js$/.test(path);
  try{
    const data=path==='/test'?viewer:path==='/'?load('Riptide.html'):valid||path==='/src/coast.png'?load(path.slice(1)):null;
    res.writeHead(data?200:404,{'Content-Type':valid?'text/javascript':path.endsWith('.png')?'image/png':'text/html; charset=utf-8','Cache-Control':'no-store'});
    res.end(data||'Missing');
  }catch{res.writeHead(404);res.end()}
}).listen(48176,'127.0.0.1',()=>console.log('http://127.0.0.1:48176/'));
