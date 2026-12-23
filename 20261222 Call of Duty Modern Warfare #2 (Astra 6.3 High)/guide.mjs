// Offline HTML author. Renders no frames itself. All media comes from the film and diagnostic renders.
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const work=process.argv[2]||'work',preview=process.argv.includes('--preview');
const shotText=[
 ['Blackout',20,'The camera rises above the roofline as the helicopter crosses the tower. The skyline sits on its own set, scaled for the silhouette against the cloud cover.'],
 ['Unit Twelve',24,'The camera retreats just ahead of the ambulance. Two spotlights follow its headlights, while alternating blue lamps illuminate the road and bodywork.'],
 ['The cargo',23,'An insulated case sits on a stretcher. A narrow focus plane keeps the transport label sharp as blue light from outside sweeps over the compartment.'],
 ['Night watch',28,'A slow arc reveals the rooftop team. The headset, mask and optical tubes move with the head, while the carrier and pouches follow the chest.'],
 ['Green wave',35,'The red signal goes dark 1.275 seconds into the shot. A green emitter takes its place lower on the housing, with a matching pool of light.'],
 ['Clear road',19,'The van travels 68 metres during the shot. The camera climbs away from its rear doors to reveal the chain of green signals ahead.'],
 ['Air cover',19,'Two rotors spin in opposite directions. Sampling the moving blades across the exposure produces the translucent arcs above the helicopter.'],
 ['Two contacts',24,'Four independent rotors turn on each drone. Opposing banks and slightly different descent rates separate their silhouettes against the buildings.'],
 ['To the edge',20,'The operators slow as they reach the parapet. Distance travelled controls stride phase, and inverse kinematics positions the knees and elbows.'],
 ['Closing speed',18,'The camera stays just behind the nearer drone. The drone closes on the ambulance, which remains in view under the rotor arms.'],
 ['Acquire',25,'The rifle comes up as the camera moves in. Each hand has a target on the weapon, and the arm joints adjust to reach those targets.'],
 ['First burst',21,'The muzzle flash has a visible particle and a separate point light. The point light briefly warms the helmet, receiver and mask.'],
 ['Contact',31,'The street moves behind the drone while sparks break away from its frame. Tracers approach from the roof and end at the timed impacts.'],
 ['First interception',26,'The drone gives way to a cloud of fragments and rising flame. Sparks follow curved paths under drag and gravity. The camera jolts once at ignition.'],
 ['Where’s the second?',29,'The operator turns first one way and then the other. A fading orange light on the mask connects this reaction to the explosion.'],
 ['Street pass',16,'A low camera pivots as the ambulance passes. The vehicle moves nearly 35 centimetres during each exposure, making shutter sampling particularly visible.'],
 ['Rear view',25,'A rear-facing camera looks back from the ambulance. The pursuing drone grows quickly in the frame as the distance closes.'],
 ['Searchlight',15,'The widest lens in the cut keeps the helicopter, drone and ambulance together. Volumetric scattering makes the moving beam visible in damp air.'],
 ['Crossfire',24,'The second operator fires 0.16 seconds after the first. Ejected brass and the changing light on both masks are tied to the firing times.'],
 ['The last round',25,'The van slows to four virtual metres per second for this insert. The tracer reaches the rotor assembly just before the sparks separate from it.'],
 ['Detonation',23,'A quarter of a second after the cut, the last drone explodes. The blast runs at 42 percent speed while the camera retreats alongside the van.'],
 ['Dead air',38,'The camera stays near the surface of the road. Smoke drifts across the empty lane and sparks fall through the space the ambulance occupied.'],
 ['Emergency entrance',29,'The van slows as it approaches the illuminated canopy. A warmer sky and less rain begin the transition to the final aerial.'],
 ['Stand down',32,'The operator lowers the weapon and raises their head. The camera eases back to bring the supporting figure into the edge of the shot.'],
 ['Still cold',22,'The lens shifts attention from the case to its temperature display. The type is drawn once into a texture atlas and mapped onto the monitor.'],
 ['First light',23,'The opening skyline returns in warmer light. The helicopter climbs away while the title is composited after the film grain and colour grade.']
];
const local=f=>path.join(work,f),read=f=>fs.readFileSync(f,'utf8');
const list=JSON.parse(read(local('shots.json'))),log=read(local('progress.log')).trim().split(/\r?\n/).map(l=>JSON.parse(l)).filter(s=>s.event==='done');
const asData=(type,b)=>{if(b.length<64)throw Error('Missing media '+type);return 'data:'+type+';base64,'+b.toString('base64')};
const ff=(args,extra={})=>{
 const r=spawnSync('ffmpeg',['-hide_banner','-loglevel','error',...args],{maxBuffer:32000000,...extra});
 if(r.status!==0)throw Error(r.stderr.toString());return r.stdout
};
const picture=(f,w,at=0)=>asData('image/jpeg',ff([...(at?['-ss',String(at)]:[]),'-i',f,'-frames:v','1','-vf','scale='+w+':-2:flags=lanczos','-f','image2pipe','-vcodec','mjpeg','-q:v','2','-']));
const workfiles=fs.readdirSync(work),testFrame=id=>local(workfiles.find(f=>f.startsWith(id+'-')&&f.endsWith('.jpg')));
let frame=0;
const shots=list.map(([id,frames],i)=>{
 let [title,lens,note]=shotText[i],t=log.filter(k=>k.id===id).at(-1);
 if(!t&&!preview)throw Error('timing missing '+id);
 const thumb=preview?picture(testFrame(id),160):picture(local('shot-'+id+'.mkv'),192,(id==='12'?.49:id==='21'?1.21:frames/48));
 const obj={id,title,lens,note,start:frame/24,frames,samples:t?.samples||48,ms:t?.ms||frames*1400,thumb};frame+=frames;return obj
});
const pairs=[['02',2.25],['06',.875],['16',1.5],['21',29/24]].map(([id,t])=>{
 let obj={id,time:shots[+id-1].start+t};
 for(let k of ['before','after']){
  const f=workfiles.find(f=>f.startsWith(k+'-'+id+'-')&&f.endsWith('.jpg'));
  if(!f&&!preview)throw Error('Missing '+k+'-'+id);
  obj[k]=picture(f?local(f):testFrame(id),preview?640:1600)
 }
 return obj
});
const source=['render.mjs',...fs.readdirSync('src').filter(f=>f.endsWith('.js')).sort().map(f=>'src/'+f),'mix.mjs','assemble.mjs','Green Wave.en.srt','guide.mjs','guide-ui.js'];
const files=Object.fromEntries(source.map(f=>[f,read(f)]));
const sound=preview?local('sound.wav'):'Green Wave.mp4';
const a=ff(['-i',sound,'-vn','-sn','-ac','1','-ar','12000','-f','f32le','-']),pcm=new Float32Array(a.buffer,a.byteOffset,a.length/4);
const wave=Array.from({length:1200},(_,j)=>{let peak=0;for(let i=j*1000;i<j*1000+1000;i++)peak=Math.max(peak,Math.abs(pcm[i]||0));return Math.max(1,Math.round(58*Math.sqrt(peak)))});
let measure='Stereo audio at 48 kHz.',formats='Screening copy';
if(!preview){
 const out=spawnSync('ffmpeg',['-hide_banner','-nostats','-i',sound,'-vn','-af','ebur128=peak=true:framelog=verbose','-f','null','-']);
 const stat=out.stderr.toString().split('Summary:').at(-1);fs.writeFileSync(local('audio-meter.txt'),stat);
 const loud=stat.match(/I:\s+([-.\d]+) LUFS/),peak=stat.match(/Peak:\s+([-.\d]+) dBFS/);
 if(!loud||!peak)throw Error('Meter failed');
 measure='The final 48 kHz stereo AAC track measures '+loud[1]+' LUFS integrated, with a true peak of '+peak[1]+' dBTP.';
 const mb=f=>(fs.statSync(f).size/1e6).toFixed(1);
 formats='The full-quality MP4 is '+mb(sound)+' MB. This offline guide includes a separate '+mb(local('screening.mp4'))+' MB screening copy. Both use 1920 × 1080 H.264 video at 24 frames per second with stereo AAC audio.'
}
const captions='WEBVTT\n\n'+read('Green Wave.en.srt').replace(/(\d\d:\d\d:\d\d),(\d\d\d)/g,'$1.$2');
const mp4=fs.readFileSync(local(preview?'demo.mp4':'screening.mp4')).toString('base64');
const tokens={POSTER:picture(preview?local('21-1.2.jpg'):local('shot-21.mkv'),preview?960:1920,preview?0:29/24),VTT:asData('text/vtt',Buffer.from(captions)),DATA:JSON.stringify({wave,shots,pairs,files,measure,formats}).replaceAll('<','\\u003c'),JS:read('guide-ui.js'),MP4:mp4};
const dst=preview?local('demo.html'):'Green Wave - Inside the Film.html';
const html=read('guide.template.html').replace(/@@(\w+)@@/g,(_,k)=>tokens[k]);
fs.writeFileSync(dst,html);console.log('Wrote',dst,fs.statSync(dst).size)

