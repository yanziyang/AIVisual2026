// Render the original score only on first unmute. One buffer keeps all cues seekable.
let output=null,soundtrack=null,audioSource=null,audioOrigin=0,soundOn=false,preparing=false;
function synthesize(stageTimes){
 const hz=32000,length=hz*45,channels=[new Float32Array(length),new Float32Array(length)];
 const send=channels.map(()=>new Float32Array(length));
 const {max,min,pow,sin,PI,sqrt,floor,exp}=Math,sides=[-1,1];
 let seed=835;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const range=(l,h)=>l+(h-l)*rand();
 function tone(t,f,len,peak,attack=.015,type='sine',bend=1,pan=0,wet=false){
  let first=floor(t*hz),end=min(length,first+floor(len*hz)),a=first+floor(attack*hz);
  const decay=exp(-8/(hz*(len-attack))),rise=peak/(a-first);
  let amp=0,phase=0,step=f/hz,bendRate=pow(bend,1/(hz*len*.59)),finish=first+len*hz*.59;
  const l=sqrt((1-pan)*.5),r=sqrt((1+pan)*.5),tri=type==='triangle';
  for(let i=first;i<end;i++){
   amp=i<a?amp+rise:amp*decay;
   let v=amp*(tri?1-4*Math.abs(phase-.5):sin(2*PI*phase));
   channels[0][i]+=l*v;channels[1][i]+=r*v;
   if(wet){send[0][i]+=l*v;send[1][i]+=r*v}
   phase+=step;if(phase>=1)phase-=1;
   if(i<finish)step*=bendRate;
  }
 }
 function air(t,h1,h2,len,peak,attack,Q=.77,pan=0){
  const first=floor(t*hz),end=min(length,first+floor(len*hz)),a=first+floor(attack*hz);
  const decay=exp(-7/(hz*(len-attack))),rise=peak/(a-first);
  let amp=0,f=2*sin(PI*h1/hz)*.5,rate=pow(h2/h1,1/(hz*len)),band=0,low=0;
  const l=sqrt((1-pan)*.5),r=sqrt((1+pan)*.5),damp=1/Q;
  for(let i=first;i<end;i++){
   amp=i<a?amp+rise:amp*decay;
   let sample=rand()*2-1;
   for(let k=0;k<2;k++){low+=f*band;band+=f*(sample-low-damp*band)}
   f*=rate;
   let v=band*amp*damp;
   channels[0][i]+=l*v;channels[1][i]+=r*v
  }
 }
 const freq=n=>440*2**((n-69)/12);
 const phrases=[[38,45,52,53,60],[34,41,50,53,60],[29,41,48,52,57],[36,43,50,52,55],[38,45,53,57,60],[34,41,48,50,57],[31,43,50,53,58],[33,40,47,52,57]];
 for(let k=0;k<15;k++){
  let start=k*3,ch=phrases[k===14?0:k%8];
  ch.forEach((note,j)=>{
   let f=freq(note);
   for(let a of sides)tone(start,f*(1+.0023*a),5.74,j===0?.151:.055,.81,'triangle',1,a*.53);
   tone(start+.08,f*2,4.35,.031,1.02,'sine',1,0,true)
  });
  for(let j=0;j<8&&k<14;j++){
   let t=start+j*.375,idx=[1,3,2,4,1,2,3,2][j];
   tone(t,freq(ch[idx]+12),1.76,j%4===0?.121:.064,.014,'sine',1,j%2?.4:-.4,true);
   tone(t,freq(ch[idx]+24),.497,.025,.003,'sine')
  }
  if(k<14)for(let j of [0,.75,1.5,2.625])tone(start+j,105,.61,j===0?.44:.22,.007,'sine',.358)
 }
 for(let t of [1.82,4.42,7.63,10.49,13.64,18.42,21.22,24.38,26.53,28.9,34.73,39.23,42.02]){
  air(t-.641,353,3478,1.65,.125,.632);air(t,202,58,1.65,.57,.024);
  tone(t,102,1.68,.41,.015,'sine',.281)
 }
 for(let a of stageTimes)for(let i=0;i<a.length;i+=max(5,Math.ceil(a.length/24))){
  let t=a[i];air(t,4700,1031,.129,.118,.004,1.3,range(-.8,.8));tone(t,range(460,885),.113,.055,.002,'sine',.45)
 }
 air(33,63,136,11.92,1.26,8.94,.78);air(35,210,480,9.97,.56,6.93,.55);air(39.2,1383,218,5.76,.54,2.78,.61);
 tone(34,147,9.56,.059,7.78,'sine',2.28);tone(41.76,343,3.21,.086,.125,'sine',.47);
 for(let c=0;c<2;c++){
  let delay=hz*.375,a=channels[c],e=send[c];
  for(let i=0;i<length;i++){
   let v=i>=delay?e[i-delay]*.295:0;e[i]+=v;
   a[i]=.82*Math.tanh((a[i]+v)*.91)*min(1,(length-i)/(hz*1.08))
  }
 }
 return channels;
}
async function compose(){
 let channels;
 try{
  const src=synthesize.toString()+';onmessage=e=>{const a=synthesize(e.data);postMessage(a,a.map(x=>x.buffer))}';
  let path=URL.createObjectURL(new Blob([src],{type:'text/javascript'})),worker=new Worker(path);
  try{channels=await new Promise((resolve,reject)=>{worker.onmessage=e=>resolve(e.data);worker.onerror=reject;worker.postMessage(stageTimes)})}
  finally{worker.terminate();URL.revokeObjectURL(path)}
 }catch{channels=synthesize(stageTimes)}
 const buffer=output.createBuffer(2,channels[0].length,32000);
 channels.forEach((c,i)=>buffer.copyToChannel(c,i));return buffer
}
function syncAudio(){
 if(audioSource){audioSource.stop();audioSource.disconnect();audioSource=null}
 if(!soundOn||!soundtrack||!playing||now>=45||document.hidden)return;
 audioSource=output.createBufferSource();audioSource.buffer=soundtrack;audioSource.connect(output.destination);
 audioOrigin=output.currentTime-now;audioSource.start(0,now)
}
async function toggleSound(){
 soundOn=!soundOn;
 if(!output)output=new AudioContext();
 if(output.state==='suspended')output.resume();
 controls();
 if(soundOn&&!soundtrack&&!preparing){preparing=true;soundtrack=await compose();preparing=false}
 syncAudio();controls()
}
