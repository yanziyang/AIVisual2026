// Sample-accurate edit of four existing 48 kHz stereo recordings made with Sound.
// Input WAVs from work/audio remain untouched. No DAW or npm package required.
import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import path from 'node:path';
process.chdir(path.dirname(import.meta.dirname));
const work=process.argv[2]||'work', F=48000, frames=100*F;
const source=n=>path.join(work,'audio',fs.readdirSync(path.join(work,'audio')).find(s=>s.includes('-'+n+'s-')&&s.endsWith('.wav')));
function read(n,filter='anull'){
 const r=spawnSync('ffmpeg',['-loglevel','error','-i',source(n),'-af',filter,'-ac','2','-ar','48000','-f','f32le','-'],{maxBuffer:64000000});
 if(r.status!==0)throw Error(String(r.stderr));
 return new Float32Array(r.stdout.buffer,r.stdout.byteOffset,r.stdout.length/4)
}
const music=read(100),foley=read(40),fx=read(64),radio=read(48,'highpass=f=195,lowpass=f=5400,equalizer=f=2150:width_type=o:w=1.3:g=2.1');
const bed=new Float32Array(frames*2),voice=new Float32Array(frames*2),report=[];
const db=x=>10**(x/20),cl=x=>Math.min(Math.max(x,0),1);
function lay(src,start,end,at,level,pan=0,speed=1,fade=.03,out=.096,track=bed){
 const first=Math.round(at*F),gain=db(level),count=Math.min(frames-first,Math.floor((end-start)/speed*F));
 let lp=0,rp=0;
 for(let i=0;i<count;i++){
  const pos=start*F+i*speed,k=Math.floor(pos)*2,w=pos%1,j=(first+i)*2;
  if(k+3>=src.length)break;
  let a=cl(Math.min(i/(fade*F),(count-i-1)/(out*F))),g=gain*a*a*(3-2*a);
  const b=typeof pan==='number'?pan:pan[0]+(pan[1]-pan[0])*i/count;
  track[j]+=g*Math.sqrt(1-b)*((1-w)*src[k]+w*src[k+2]);
  track[j+1]+=g*Math.sqrt(1+b)*((1-w)*src[k+1]+w*src[k+3])
 }
}
// Synthetic radio recording changes from dispatch to airborne observer at 19.6 seconds.
const calls=[
 [0,4,1.22,3.2],[4,8.58,6.12,4.5],[8.58,14.25,10.53,4.2],[14.25,19.28,18.07,3.4],
 [19.28,23.33,28.43,6.3],[23.33,27.21,34.09,6.2],[27.21,30.41,52.96,9.6],[30.41,33.98,58.74,7.2],
 [33.98,38.26,74.24,5.6],[38.26,43.42,79.32,15.7],[43.42,47.99,87.32,17.5]];
for(let [s,e,t,g] of calls){
 lay(radio,s,e,t,g,0,1,.041,.082,voice);
 lay(radio,s,e,t+.058,g-25,.28,1,.034,.08,voice);
 lay(foley,29.24,29.414,t+.117,3,-.17,1.14,.02,.045,voice)
}
// Exterior ambience. Crossfade the rain while keeping the vehicle interior quieter.
for(let j=0;j<15;j++)lay(fx,.34,9.53,j*7.37,4.3,0,1+(j%3)*.021,j?.84:1.37,.98);
lay(fx,9.91,18.06,1.6,-17.2,-.32,.835,.08,1.32);
for(let q of [
 [0,8.39,0,-9,[.73,-.67],1,.92,1.38],
 [14,22.26,4.76,-5.5,[-.27,.19],1.22,1,.92],
 [11,17.6,9.99,-8.4,-.09,.833,.44,.73],
 [26.4,30.3,14.88,3,-.55,1,.26,.23],
 [13,21.2,18.87,-6.1,[.68,-.44],1.1,.81,.78],
 [1,9.14,24.67,-6.6,[.65,-.69],1.04,.89,.82],
 [26.3,31.2,33.74,11.7,-.21,1.1,.43,.21],
 [30.32,33.38,34.12,12.3,.54,.88,.24,.27],
 [14,21.61,37.5,-7.4,.25,1.36,.74,.94],
 [28,31.18,41.41,9,.35,1.29,.18,.26],
 [14.83,21,46.8,-8.2,-.31,1.07,.41,.831],
 [26.28,29.12,53.03,4,.42,1.14,.21,.19],
 [13.92,20.91,54.89,-4,[.73,-.85],1.372,.85,.61],
 [1.22,8.72,60.52,-11,[-.6,.39],1.26,1.44,1.26],
 [12.52,19.46,60.19,-8.7,.19,1.194,.41,.713],
 [14.21,20.77,65.71,-10.7,-.32,.721,.741,1.3],
 [27.63,29.11,74.42,8,-.34,.66,.41,.39],
 [14.6,20.71,77.24,-5.8,[.14,-.2],1.048,.73,.736],
 [27,32,82.63,4.2,.28,1,.38,.64],
 [0,9,90.68,-13.2,[-.24,.66],1.075,1.67,3.2]
])lay(foley,...q);
for(let q of [
 [25.87,31.56,5.09,-13,[.53,-.34],.95,.77,.99],
 [55.09,59.98,10.604,-8.5,.08,1,.37,.48],
 [18.75,25.45,20.17,-12.7,-.17,1.12,1,.84],
 [25.88,31.6,19.28,-16.4,[-.39,.51],1.017,.72,1.16],
 [33.36,38.355,28.78,-4.1,[.41,-.44],1,.41,.33],
 [34.15,38.33,30,-7.3,[-.1,.74],1.089,.43,.46],
 [33.62,38.34,37.23,-5.3,[-.61,.32],1.049,.31,.68],
 [25.93,30.97,37.57,-18.7,.25,1.281,.446,.45],
 [35.05,38.32,46.72,-5.5,[.42,-.49],.901,.21,.36],
 [18.61,23.96,54.73,-8.6,[.41,-.89],1.317,1.17,.7],
 [25.88,31.51,55.14,-15.5,[.83,-.61],1.125,.71,.931],
 [33.51,38.325,57.88,-6.1,[-.27,.21],1.162,.41,.32],
 [35.13,38.35,61.37,-5.3,[.32,-.41],1.046,.32,.23],
 [35.46,38.34,66.45,-4.72,[.41,-.31],.813,.23,.81],
 [25.93,31.26,77.1,-14.5,.22,.998,.91,.85],
 [55.08,61.02,86.47,-7.7,-.07,1,.9,1.48]
])lay(fx,...q);
// Each rifle crack is cut against the same round counts and spacing as the shot script.
const groups=[[44.47,4,635,.39],[45.61,6,635,.45],[47.23,5,681,-.59],[48.745,5,681,-.44],[64.71,6,690,.28],[64.87,6,690,-.52],[65.894,7,690,.23],[66.054,7,690,-.4]];
for(let [at,n,rpm,pan] of groups){
 const far=at>47&&at<50;
 for(let j=0;j<n;j++){
  let t=at+j*60/rpm, v=(j%3===1?44.01:40.5),speed=.881+.055*(j%4),g=(far?-7:-2)-(j%2)*2;
  lay(fx,v,v+.122,t-.014,g,pan,speed,.004,.052);
  lay(fx,46.0,46.19,t-.014,g-4.5,-pan*.56,.604+.022*(j%3),.004,.13);
  lay(fx,v,v+.132,t+.157,g-12,-pan,.813,.01,.071);
  if(far&&j%2===0)lay(fx,46.01,46.18,t+.093,-7,.55,1.536,.007,.062)
 }
 lay(fx,49.29,50.7,at-.028,far?-19:-14,-pan,.854,.006,.89)
}
for(let [at,pan,volume] of [[50.58,-.12,2.46],[70,.18,3.04]]){
 lay(fx,49.25,53.41,at-.05,volume,pan,1,.009,.7);
 lay(fx,49.25,53.41,at+.046,volume-4.67,-pan,.684,.025,.51);
 lay(fx,9.98,16.69,at+.108,-12.28,.15,.943,.06,2.71)
}
lay(fx,44,44.42,68.637,-3.41,-.34,.568,.006,.22);
lay(fx,46.01,46.7,68.77,-5.72,.39,.796,.005,.27);
// Broadband gain automation before the true-peak and loudness checks.
const rms=new Float32Array(10000),duck=new Float32Array(10000);
for(let i=0;i<frames;i++)rms[Math.floor(i/480)]+=voice[i*2]**2/480;
for(let j=0;j<10000;j++){
 let q=0;
 for(let k=-46;k<=19;k++)q=Math.max(q,Math.min(1,Math.sqrt(rms[j+k]||0)*25)*cl(1.19-Math.abs(k)/(k<0?46:19)));
 duck[j]=q
}
const levels=[[0,1],[16,1],[30,-.22],[37,-1.91],[42,-6.4],[50,-6.9],[56,-5.46],[66,-6.4],[68,-4.84],[70,-5],[72,1],[80,3.1],[91,2],[95,4],[100,0]];
let idx=1;
const mix=new Float32Array(frames*2);
for(let i=0;i<frames;i++){
 let t=i/F;
 if(t>levels[idx][0])idx++;
 let [a,l]=levels[idx-1],[b,m]=levels[idx],k=i/480|0,f=(i%480)/480,d=duck[k]*(1-f)+(duck[k+1]||0)*f;
 const score=db(l+(m-l)*(t-a)/(b-a)-4.81*d),sfx=db(-4.3*d-6*cl((t-71)/2)*cl((78-t)/1.26));
 for(let c of [0,1]){
  const j=i*2+c,v=voice[j],x=(music[j]*score+bed[j]*sfx+.583*Math.tanh(v/.54))*cl((100-t)/2.91);
  mix[j]=.914*Math.tanh(x*1.143)
 }
}
fs.writeFileSync(path.join(work,'mix.f32'),Buffer.from(mix.buffer));
const r=spawnSync('ffmpeg',['-y','-v','error','-f','f32le','-ar','48000','-ac','2','-i',path.join(work,'mix.f32'),'-af','highpass=f=29,alimiter=limit=0.84:attack=5:release=67:level=0:latency=1','-c:a','pcm_s24le',path.join(work,'sound.wav')],{stdio:'inherit'});
if(r.status!==0)process.exit(1);

