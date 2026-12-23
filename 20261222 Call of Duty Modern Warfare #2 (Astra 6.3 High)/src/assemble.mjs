// Build full quality H.264 master, a smaller copy for the guide, and verify the exact cut.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
process.chdir(path.dirname(import.meta.dirname));
const work=path.resolve(process.argv[2]||'work'), action=process.argv[3]||'all';
const shots=JSON.parse(fs.readFileSync(path.join(work,'shots.json'))),output='Green Wave.mp4',web=path.join(work,'screening.mp4');
const check=(exe,args,opts={})=>{const z=spawnSync(exe,args,{stdio:'inherit',...opts});if(z.status!==0)throw z.error||Error(exe+' failed, status '+z.status);return z.stdout};
const exec=args=>check('ffmpeg',['-hide_banner','-v','error','-y',...args]);
const probe=f=>JSON.parse(check('ffprobe',['-v','error','-show_format','-show_streams','-of','json',f],{stdio:'pipe'}).toString());
const cut=[],times=[],lines=[';FFMETADATA1','title=Green Wave','comment=An original animated short'];
let n=0;
for(let [k,f] of shots){
 const file=path.join(work,'shot-'+k+'.mkv');if(!fs.existsSync(file))throw Error('Missing shot '+k);
 cut.push("file '"+file.replaceAll('\\','/').replaceAll("'","'\\''")+"'","duration "+(f/24).toFixed(8));times.push(n/24);n+=f
}
if(n!==2400)throw Error("Expected 2400 frames");
for(const [a,b,title] of [[0,26,'Blackout'],[26,44,'Air cover'],[44,74,'Interception'],[74,100,'Across the river']])lines.push('[CHAPTER]','TIMEBASE=1/1000','START='+a*1000,'END='+b*1000,'title='+title);
const l=path.join(work,'cut.txt'),chap=path.join(work,'chapters.txt');
fs.writeFileSync(l,cut.join('\n')+'\n');fs.writeFileSync(chap,lines.join('\n')+'\n');
const input=['-f','concat','-safe','0','-i',l,'-i',path.join(work,'sound.wav'),'-i','src/Green Wave.en.srt','-f','ffmetadata','-i',chap];
const common=['-map','0:v:0','-map','1:a:0','-map_metadata','3','-map_chapters','3','-vf','settb=1/24,setpts=N','-r','24','-pix_fmt','yuv420p','-c:v','libx264','-profile:v','high','-level:v','4.1','-g','48','-force_key_frames',times.join(','),'-x264-params','aq-mode=3:aq-strength=0.92:deblock=-1,-1','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709','-color_range','tv','-movflags','+faststart','-c:a','aac','-ar','48000','-ac','2','-metadata:s:a:0','language=eng','-t','100'];
if(['all','master'].includes(action)){
 const tmp=path.join(work,'finished.mp4');
 exec([...input,...common,'-map','2:s','-c:s','mov_text','-metadata:s:s:0','language=eng','-metadata:s:s:0','handler_name=English CC','-disposition:s:0','0','-preset','slow','-crf','15','-maxrate','42M','-bufsize','50M','-b:a','320k',tmp]);
 fs.renameSync(tmp,output);console.log('Master ready',fs.statSync(output).size,new Date())
}
if(['all','web'].includes(action)){
 exec([...input,...common,'-preset','medium','-crf','20','-maxrate','5250k','-bufsize','7300k','-b:a','192k',web]);console.log('Screening copy ready',fs.statSync(web).size,new Date())
}
for(const f of (action==='master'?[output]:action==='web'?[web]:[output,web])){
 const data=probe(f),v=data.streams.find(q=>q.codec_type==='video'),a=data.streams.find(q=>q.codec_type==='audio');
 if(v.nb_frames!='2400'||v.width!==1920||v.height!==1080||v.avg_frame_rate!=='24/1'||a.channels!==2||+a.sample_rate!==48000||Math.abs(+a.duration-100)>.03||Math.abs(+data.format.duration-100)>.03)throw Error('Stream verification failed '+f);
 if(f===output&&!data.streams.some(q=>q.codec_name==='mov_text'))throw Error('Captions missing');
 exec(['-xerror','-i',f,'-map','0:v','-map','0:a','-f','null','-']);
 fs.writeFileSync(path.join(work,(f===output?'master':'web')+'.json'),JSON.stringify(data,null,2));
 console.log('Verified',f,v.nb_frames,v.codec_name,v.width,v.height,v.avg_frame_rate,a.codec_name,a.duration)
}
