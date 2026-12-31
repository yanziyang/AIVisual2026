import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const here=path.dirname(fileURLToPath(import.meta.url)), root=path.dirname(here);
const film=path.join(root,'The Last Sunseed.mp4');
const work=path.resolve(process.env.SUNSEED_WORK??path.join(root,'.work'));
const ffmpeg=process.env.FFMPEG??'ffmpeg';
fs.mkdirSync(work,{recursive:true});
if(!fs.existsSync(film))throw Error('Render The Last Sunseed.mp4 before building the guide.');

const engine=fs.readdirSync(here).filter(name=>/^\d+-.*\.js$/.test(name)).sort()
  .map(name=>fs.readFileSync(path.join(here,name),'utf8')).join('\n');
const scope={window:{}};
vm.runInNewContext(engine,scope);
const shots=scope.window.Sunseed.shots;
const escapeHTML=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const timecode=t=>`0:${String(t).padStart(2,'0')}`;
function ff(args){
  const r=spawnSync(ffmpeg,['-hide_banner','-loglevel','error','-y',...args],{stdio:'inherit'});
  if(r.status!==0)throw Error('FFmpeg failed while building the guide.');
}
function dataURI(file,type){return 'data:'+type+';base64,'+fs.readFileSync(file).toString('base64');}
function still(t,width,name){
  const file=path.join(work,name+'.jpg');
  ff(['-ss',String(t),'-i',film,'-frames:v','1','-vf',`scale=${width}:-2:flags=lanczos`,'-q:v','2',file]);
  return dataURI(file,'image/jpeg');
}
const instants=[1.92,7.75,11.75,17.92,21.92,27.33,35.60,37.55,43.46,48.70,52.38];
const frames=instants.map((t,i)=>still(t,768,'web-shot-'+shots[i].id));
const cover=still(37.54,1280,'web-cover');
const reel=path.join(work,'web-excerpt.mp4');
ff(['-ss','32','-i',film,'-t','8.8','-vf','scale=960:540:flags=lanczos','-c:v','libx264','-crf','20','-preset','fast',
  '-pix_fmt','yuv420p','-c:a','aac','-b:a','112k','-movflags','+faststart',reel]);
const token={
  COVER:cover,
  POSTER:frames[7],
  BLOOM:frames[9],
  REEL:dataURI(reel,'video/mp4'),
  OPTIONS:shots.map(s=>`<option value="${s.id}"${s.id==='08'?' selected':''}>${timecode(s.start)} · ${escapeHTML(s.name)}</option>`).join(''),
  SHOTLIST:shots.map((s,i)=>`<button class="shot" data-id="${s.id}" type="button" aria-pressed="false"><img src="${frames[i]}" alt="" width="768" height="432" loading="lazy"><span class="shot-time">${timecode(s.start)}–${timecode(s.end)}</span><strong>${escapeHTML(s.name)}</strong></button>`).join('\n'),
  ENGINE:engine.replace(/<\/script/gi,'<\\/script'),
  VIEWER:fs.readFileSync(path.join(here,'guide-viewer.js'),'utf8').replace(/<\/script/gi,'<\\/script'),
};
const out=path.join(root,'How the film was made.html');
const html=fs.readFileSync(path.join(here,'guide.html'),'utf8').replace(/@@([A-Z]+)@@/g,(_match,key)=>{
  if(!(key in token))throw Error('Unknown page token '+key);
  return token[key];
});
fs.writeFileSync(out,html);
console.log('Built '+path.basename(out)+' ('+(fs.statSync(out).size/1e6).toFixed(2)+' MB)');
