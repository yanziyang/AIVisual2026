
// The creek and birds are filtered noise and glissandi. Notes use decaying partials.
let audioEngine=null,soundOn=false
function createAudio(){
 const ctx=new AudioContext(),vol=ctx.createGain(),echo=ctx.createDelay(),wet=ctx.createGain()
 vol.gain.value=0;vol.connect(ctx.destination);echo.delayTime.value=.32;wet.gain.value=.23;echo.connect(wet);wet.connect(echo);wet.connect(vol)
 const noise=ctx.createBuffer(1,ctx.sampleRate*4,ctx.sampleRate)
 let ch=noise.getChannelData(0)
 for(let i=0;i<ch.length;i++)ch[i]=Math.random()*2-1
 function layer(hz,q){
  let src=ctx.createBufferSource(),bp=ctx.createBiquadFilter(),g=ctx.createGain()
  bp.type='bandpass';bp.frequency.value=hz;bp.Q.value=q;g.gain.value=0
  src.buffer=noise;src.loop=true;src.connect(bp);bp.connect(g);g.connect(vol);src.start()
  return g.gain
 }
 const breeze=layer(325,.56),creek=layer(1730,.66),wash=layer(720,1.16)
 function note(hz,when,dur,amp,end=hz,attack=.012){
  let osc=ctx.createOscillator(),g=ctx.createGain()
  osc.frequency.setValueAtTime(hz,when);osc.frequency.exponentialRampToValueAtTime(end,when+dur*.75)
  g.gain.setValueAtTime(0,when);g.gain.linearRampToValueAtTime(amp,when+attack)
  g.gain.exponentialRampToValueAtTime(.00001,when+dur)
  osc.connect(g);g.connect(vol);g.connect(echo);osc.start(when);osc.stop(when+dur+.05)
 }
 let n=-1,bird=-1
 const tune=[0,7,12,null,16,14,12,null,9,7,null,4,2,null,0,null,-5,2,7,9,null,14,9,null,7,4,2,4,null,0,null,null]
 return {ctx,vol,update(t,playing){
   let now=ctx.currentTime,inside=step(49,58,t)*step(81,72,t)
   vol.gain.setTargetAtTime(playing&&soundOn?.73:0,now,.14)
   if(!playing||!soundOn)return
   breeze.setTargetAtTime(.077-.045*inside,now,.4)
   creek.setTargetAtTime(.012+.067*step(56,41,t)+.049*step(107,114,t)*step(127,119,t),now,.26)
   wash.setTargetAtTime(.096*pow(.5+.5*sin(2*t),3)*step(49,43,t),now,.14)
   let k=floor(t/.925)
   if(k!==n){
    n=k
    let h=tune[k%32]
    if(h!=null&&inside<.7){
      let freq=196*pow(2,h/12)
      for(let j=1;j<=6;j++)note(freq*j*(1+j*.00056),now+.01,3.9/pow(j,.5),.102/pow(j,1.73))
      if(k%8===0)note(freq*.5,now+.04,6,.076)
      if(k%8===4)note(freq*1.5,now+.09,3,.041,freq*1.497,.65)
    }else if(inside>.65&&k%3===0)note(556,now+.1,.65,.043,1190)
   }
   let p=floor(t/5.9)
   if(p!==bird&&inside<.1){
    bird=p
    let a=1550+530*sin(p*3.5)
    for(let j=0;j<4;j++)note(a+j*120,now+.27+j*.142,.157,.024,a*(j%2?1.42:.86),.039)
   }
 }}
}
