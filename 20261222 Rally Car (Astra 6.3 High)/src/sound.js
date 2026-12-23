// Procedural cockpit mix. No network samples and no autoplay audio.
let sound=null,soundOn=false
function makeSound(){
 const ctx=new AudioContext(),sr=ctx.sampleRate,rnd=rng(19804)
 const compressor=ctx.createDynamicsCompressor(),master=ctx.createGain()
 compressor.threshold.value=-14;compressor.knee.value=14;compressor.ratio.value=3.7
 compressor.attack.value=.008;compressor.release.value=.19
 master.gain.value=0;master.connect(compressor);compressor.connect(ctx.destination)
 // Short, filtered early reflections in a bare competition cabin.
 for(let [seconds,gain,pan] of [[.0047,.23,-.6],[.0082,.17,.72],[.019,.11,-.22],[.031,.065,.33]]){
  const delay=ctx.createDelay(),attenuation=ctx.createGain(),side=ctx.createStereoPanner()
  side.pan.value=pan;delay.delayTime.value=seconds;attenuation.gain.value=gain
  master.connect(delay).connect(filter('lowpass',2800)).connect(attenuation).connect(side).connect(compressor)
 }
 function filter(mode,freq,Q=.707){
  let f=ctx.createBiquadFilter();f.type=mode;f.frequency.value=freq;f.Q.value=Q;return f
 }
 function source(buf,nodes,pan=0){
  const src=ctx.createBufferSource(),g=ctx.createGain(),stereo=ctx.createStereoPanner()
  stereo.pan.value=pan;g.gain.value=0;src.buffer=buf;src.loop=true
  let last=src
  for(let f of nodes){last.connect(f);last=f}
  last.connect(g);g.connect(stereo);stereo.connect(master);src.start()
  return {gain:g.gain,rate:src.playbackRate}
 }
 function buffer(seconds,fn){
  let b=ctx.createBuffer(1,Math.round(seconds*sr),sr),a=b.getChannelData(0)
  for(let i=0;i<a.length;i++)a[i]=fn(i/sr,i)
  return b
 }
 // A two-second loop at 5,400 rpm, 90 four-stroke cycles. Each exhaust
 // impulse has slightly different pressure, timing and manifold resonance.
 let jitter=Array.from({length:360},()=>[.74+.5*rnd(),.00034*rnd()])
 const exhaust=buffer(2,t=>{
  let f=t*180,i=floor(f),u=t-i/180+jitter[i][1],e=0
  for(let j=0;j<4;j++){
   let p=u+j/180,s=wrap(i-j,360)
   e+=jitter[s][0]*[1,.74,.96,.58][s%4]*exp(-p*342)*(sin(TAU*221*p)+.8*sin(TAU*410*p)+.59*sin(TAU*760*p)+.45*sin(TAU*1100*p)+.36*sin(TAU*1660*p)+.8*(rnd()-.5))
  }
  return .78*Math.tanh(e*2.1)+.18*sin(TAU*t*90+.4)+.14*sin(TAU*t*45)
 })
 const whine=buffer(2,t=>.51*sin(TAU*t*810+sin(TAU*90*t)*.49)+.22*sin(TAU*t*1620)+.24*sin(TAU*t*1215))
 const noise=buffer(4,()=>rnd()*2-1),wet=buffer(5,()=>rnd()*2-1)
 const rainHits=buffer(4,()=>0),samples=rainHits.getChannelData(0)
 for(let i=0;i<1370;i++){
  let start=floor(rnd()*samples.length),pitch=1790+rnd()*4470,vol=.012+.47*rnd()**4
  for(let j=0;j<sr*.013;j++){
   const s=j/sr
   samples[(start+j)%samples.length]+=vol*exp(-s*630)*(.16*sin(pitch*TAU*s)+1.69*(rnd()-.5))
  }
 }
 const exhaustTone=filter('lowpass',1200),motor=source(exhaust,[filter('highpass',48),exhaustTone],-.21)
 const trans=source(whine,[filter('lowpass',1700)],-.09)
 const block=source(exhaust,[filter('bandpass',172,1.4)],.06)
 const rasp=source(exhaust,[filter('highpass',702),filter('lowpass',4500)],-.37)
 const chassis=source(noise,[filter('lowpass',138),filter('highpass',30)],-.09)
 const intake=source(noise,[filter('bandpass',498,1.1)],-.32)
 const spray=source(wet,[filter('bandpass',2390,.56)],.32)
 const patter=source(rainHits,[filter('lowpass',4400)],.1)
 const wipe=source(wet,[filter('bandpass',622,1.8)],0)
 const click=source(noise,[filter('bandpass',155,1.3)],-.03)
 const wind=source(noise,[filter('bandpass',773,1.1)],.44)
 function slide(param,value,tau=.033){param.setTargetAtTime(value,ctx.currentTime,tau)}
 function update(q,t,forceMute=false){
  let enabled=soundOn&&playing&&!document.hidden&&!forceMute
  slide(master.gain,enabled?.68:0,.033)
  if(!enabled)return
  let load=sat(.52+.092*q.acc),revs=q.rpm/5400,cut=smooth(.01,.135,q.shift)
  let rpm=revs*rate*(1+.0027*sin(54*t)+q.shock*.013)
  let wetness=rainU.value
  slide(motor.rate,rpm,.017)
  slide(motor.gain,(.12+.29*load)*(.31+.69*cut))
  slide(exhaustTone.frequency,1030+load*2050)
  slide(trans.rate,rpm);slide(trans.gain,.015+.037*load)
  slide(block.rate,rpm*.503);slide(block.gain,.147+.131*load)
  slide(rasp.rate,rpm*1.005);slide(rasp.gain,.07+.084*load)
  slide(chassis.gain,1.78*q.sp/27+min(.98,abs(q.shock)*4.3))
  slide(intake.gain,.21+.36*load)
  slide(spray.gain,.158*q.sp/23*(.72+.39*wetness))
  slide(patter.gain,.41*wetness)
  slide(wind.gain,.246*q.sp/26)
  const phase=glassU.period.value*TAU
  slide(wipe.gain,wetness?(.132*abs(sin(phase))+.67*pow(abs(cos(phase)),49)):0)
  slide(click.gain,3.4*exp(-q.shift*26),.009)
 }
 return {ctx,update}
}
