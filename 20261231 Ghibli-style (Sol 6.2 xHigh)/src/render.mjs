import {createServer} from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createHash} from 'node:crypto';

const src=path.dirname(fileURLToPath(import.meta.url)), root=path.dirname(src);
const [mode,...args]=process.argv.slice(2);
if(!['stills','film','final','measure','eval'].includes(mode)){
  console.error('Use render.mjs stills TIMES | film [SHOT_IDS] | final | measure TIME FRAME_COUNT | eval EXPRESSION');
  process.exit(1);
}
const work=path.resolve(process.env.SUNSEED_WORK ?? path.join(root,'.work'));
const parts=path.join(work,'parts');
const w=+(process.env.SUNSEED_W??1920), h=+(process.env.SUNSEED_H??1080), fps=24;
const samples=+(process.env.SUNSEED_SAMPLES??4);
const shadowSize=+(process.env.SUNSEED_SHADOW??1536);
const shutter=+(process.env.SUNSEED_SHUTTER??2);
const crf=process.env.SUNSEED_CRF??'16';
const preset=process.env.SUNSEED_PRESET??'veryfast';
const ff=process.env.FFMPEG??'ffmpeg';
const output=path.join(root,'The Last Sunseed.mp4');
const code=fs.readdirSync(src).filter(name=>/^\d+-.*\.js$/.test(name)).sort()
  .map(name=>fs.readFileSync(path.join(src,name),'utf8')).join('\n');
const digest=createHash('sha256').update(code).update(fs.readFileSync(fileURLToPath(import.meta.url))).digest('hex').slice(0,10);
const signature=`${w}x${h}-${samples}xmsaa-${shadowSize}sh-${shutter}exp-${preset}-${crf}-${digest}`;
const framesPerPart=48;
const taskCuts=[0,5,9,14,19,25,30,36,41,45,51,54];
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const segment=(i,k)=>path.join(parts,`${signature}-shot-${String(i+1).padStart(2,'0')}-${String(k).padStart(3,'0')}.mp4`);
fs.mkdirSync(parts,{recursive:true});

function finalize(){
  if(w!==1920||h!==1080)throw Error('The final export must be 1920×1080.');
  const paths=[];
  for(let i=0;i<taskCuts.length-1;i++){
    const n=(taskCuts[i+1]-taskCuts[i])*fps;
    for(let k=0;k<n;k+=framesPerPart){
      const p=segment(i,k);
      if(!fs.existsSync(p))throw Error('Missing frame segment '+path.basename(p));
      paths.push("file '"+p.replaceAll('\\','/').replaceAll("'","'\\''")+"'");
    }
  }
  const list=path.join(work,'segments.txt'), audio=path.join(work,'mix.wav');
  fs.writeFileSync(list,paths.join('\n')+'\n');
  if(!fs.existsSync(audio))throw Error('Create mix.wav with sound.py first.');
  const temp=path.join(work,'master.mp4');
  const result=spawnSync(ff,['-hide_banner','-loglevel','warning','-y','-f','concat','-safe','0','-i',list,'-i',audio,
    '-map','0:v','-map','1:a','-c:v','copy','-c:a','aac','-b:a','256k','-ar','48000','-movflags','+faststart',
    '-metadata','title=The Last Sunseed','-metadata','comment=Original procedural 3D animated short','-t','54',temp],{stdio:'inherit'});
  if(result.status!==0)throw Error('FFmpeg could not mux the film.');
  const candidate=path.join(root,'The Last Sunseed.new.mp4');
  fs.copyFileSync(temp,candidate);
  fs.renameSync(candidate,output);
  console.log('Exported',output,(fs.statSync(output).size/1000000).toFixed(2)+' MB');
}
if(mode==='final'){finalize();process.exit(0);}

const html=`<!doctype html><meta charset="utf-8"><title>Sunseed render</title><canvas id="film" width="${w}" height="${h}"></canvas>
<script>${code}
try {
  const film=document.querySelector('#film');
  const player=Sunseed.create(film,{samples:${samples},shadowSize:${shadowSize}});
  const {g}=player.renderer, pixels=new Uint8Array(${w*h*4});
  const debug=g.getExtension('WEBGL_debug_renderer_info');
  window.ready={gpu:debug?g.getParameter(debug.UNMASKED_RENDERER_WEBGL):g.getParameter(g.RENDERER),samples:player.renderer.samples};
  window.draw=(t)=>player.draw(t);
  window.poster=async t=>{
    draw(t);
    const blob=await new Promise(resolve=>film.toBlob(resolve,'image/jpeg',.94));
    const r=await fetch('/still?time='+encodeURIComponent(t),{method:'POST',body:blob});
    if(!r.ok)throw Error(await r.text());
  };
  window.renderFrames=async (first,last,send)=>{
    for(let f=first;f<last;f++){
      const t=f/24;
      if(${shutter}===2)player.renderer.expose(player.draw,t,.22/24,.70/24);
      else draw(t+.46/24);
      g.readPixels(0,0,${w},${h},g.RGBA,g.UNSIGNED_BYTE,pixels);
      if(send){
        const r=await fetch('/frame',{method:'POST',body:pixels});
        if(!r.ok)throw Error(await r.text());
      }
    }
    return g.getError();
  };
} catch(e) {window.setupError=e.stack;console.error(e.stack);}
</script>`;

let encoding=null;
const server=createServer(async(req,res)=>{
  const url=new URL(req.url,'http://localhost');
  try{
    if(req.method==='GET'&&url.pathname==='/'){
      res.setHeader('Content-Type','text/html; charset=utf-8');res.end(html);return;
    }
    if(req.method==='POST'&&['/still','/frame'].includes(url.pathname)){
      const data=[];
      for await(const part of req) data.push(part);
      const body=Buffer.concat(data);
      if(url.pathname==='/still'){
        const t=Number(url.searchParams.get('time'));
        if(!Number.isFinite(t))throw Error('Invalid frame time.');
        fs.writeFileSync(path.join(work,`still-${t.toFixed(2)}.jpg`),body);
      }else{
        if(!encoding||body.length!==w*h*4)throw Error('Unexpected frame payload.');
        if(!encoding.stdin.write(body))await once(encoding.stdin,'drain');
      }
      res.end('ok');return;
    }
    res.statusCode=404;res.end();
  }catch(e){res.statusCode=500;res.end(e.message);}
});
server.listen(0,'127.0.0.1');
await once(server,'listening');
const url=`http://127.0.0.1:${server.address().port}/`;
const browser=process.env.BROWSER??['C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(p=>fs.existsSync(p))??'google-chrome';
const profile=path.join(work,'chrome-'+mode), portFile=path.join(profile,'DevToolsActivePort');
fs.mkdirSync(profile,{recursive:true});fs.rmSync(portFile,{force:true});
const launched=spawn(browser,['--headless=new','--remote-debugging-port=0',`--user-data-dir=${profile}`,'--no-first-run',
  '--no-default-browser-check','--disable-background-timer-throttling','--disable-renderer-backgrounding',
  '--disable-gpu-watchdog','--disable-extensions','--disable-breakpad','--disable-crash-reporter','--enable-unsafe-swiftshader','--no-proxy-server',
  '--use-angle='+(process.env.SUNSEED_ANGLE??'vulkan'),'about:blank'],{stdio:['ignore','ignore','pipe'],windowsHide:true});
let errors='', webSocket, launchError;
launched.stderr.setEncoding('utf8').on('data',s=>errors=(errors+s).slice(-7000));
launched.on('error',e=>launchError=e);
try{
  for(let i=0;i<260&&!fs.existsSync(portFile);i++){
    if(launchError||launched.exitCode!==null)throw launchError??Error(errors);
    await sleep(80);
  }
  const chromePort=fs.readFileSync(portFile,'utf8').split('\n')[0];
  const tab=(await(await fetch(`http://127.0.0.1:${chromePort}/json/list`)).json()).find(t=>t.type==='page');
  webSocket=new WebSocket(tab.webSocketDebuggerUrl);
  await new Promise((resolve,reject)=>{webSocket.onopen=resolve;webSocket.onerror=reject;});
  const pending=new Map();let next=0;
  function send(method,params={}){
    return new Promise((resolve,reject)=>{
      const id=++next;pending.set(id,{resolve,reject});webSocket.send(JSON.stringify({id,method,params}));
    });
  }
  webSocket.onmessage=event=>{
    const m=JSON.parse(event.data), command=pending.get(m.id);
    if(command){
      pending.delete(m.id);
      if(m.error)command.reject(Error(m.error.message));else command.resolve(m.result);
    }else if(m.method==='Runtime.exceptionThrown'){
      console.error('Page exception',m.params.exceptionDetails.exception?.description??m.params.exceptionDetails.text);
    }
  };
  webSocket.onclose=()=>{for(const p of pending.values())p.reject(Error('Chrome disconnected.'));};
  const evaluate=async expression=>{
    const r=await send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});
    if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Runtime.enable');
  await send('Page.enable');
  await send('Page.navigate',{url});
  let start;
  for(let i=0;i<400;i++){
    await sleep(85);
    start=await evaluate('window.setupError ?? window.ready ?? null').catch(()=>null);
    if(start)break;
  }
  if(typeof start==='string')throw Error(start);
  if(!start)throw Error('The renderer did not become ready. '+errors);
  console.log('WebGL ready',JSON.stringify(start),`${w}×${h}`);
  if(mode==='stills'){
    for(const t of args[0].split(',').map(Number)){await evaluate(`poster(${t})`);console.log('Still',t);}
  }else if(mode==='measure'){
    const first=Math.round(Number(args[0])*fps), count=Number(args[1]??24), begin=performance.now();
    const code=await evaluate(`renderFrames(${first},${first+count},false)`);
    console.log(count+' frames in '+((performance.now()-begin)/1000).toFixed(2)+' s, WebGL status '+code);
  }else if(mode==='eval'){
    console.log(JSON.stringify(await evaluate(args.join(' ')),null,2));
  }else{
    const allow=args[0]?.split(','), started=performance.now();
    for(let i=0;i<taskCuts.length-1;i++){
      const shot=String(i+1).padStart(2,'0');
      if(allow&&!allow.includes(shot))continue;
      const offset=taskCuts[i]*fps, n=(taskCuts[i+1]-taskCuts[i])*fps;
      for(let k=0;k<n;k+=framesPerPart){
        const dest=segment(i,k), temp=dest.replace(/\.mp4$/,'.partial.mp4');
        if(fs.existsSync(dest))continue;
        const begin=performance.now(), end=Math.min(k+framesPerPart,n);
        encoding=spawn(ff,['-hide_banner','-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size',`${w}x${h}`,
          '-framerate',String(fps),'-i','-','-an','-vf','vflip,scale=out_color_matrix=bt709:out_range=tv:flags=accurate_rnd+full_chroma_int,format=yuv420p',
          '-c:v','libx264','-preset',preset,'-crf',crf,'-threads','4','-g','48','-keyint_min','48','-sc_threshold','0',
          '-x264-params','aq-mode=3','-profile:v','high','-color_primaries','bt709','-color_trc','bt709','-colorspace','bt709',temp],
          {stdio:['pipe','inherit','inherit'],windowsHide:true});
        const finished=once(encoding,'close');
        const err=await evaluate(`renderFrames(${offset+k},${offset+end},true)`);
        encoding.stdin.end();
        if((await finished)[0]!==0||err!==0)throw Error('Encoding failed, WebGL status '+err);
        encoding=null;fs.renameSync(temp,dest);
        console.log(`Shot ${shot}  ${String(k+1).padStart(3)}-${String(end).padStart(3)} / ${n}  ${((performance.now()-begin)/1000).toFixed(1)} s`);
      }
    }
    console.log('Rendered in',((performance.now()-started)/60000).toFixed(1),'min');
  }
  await send('Browser.close').catch(()=>{});
}finally{
  encoding?.kill();webSocket?.close();launched.kill();server.closeAllConnections();server.close();
}
