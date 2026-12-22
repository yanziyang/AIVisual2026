// Layer stereo surf, high-frequency rail hiss and the bass resonance in a tube.
// The same synthesis graph can be scheduled offline for the film.
class OceanAudio {
  constructor(ctx){
    this.ctx=ctx;
    const random=rng(5012);
    this.out=ctx.createGain();this.out.gain.value=.0001;
    this.out.connect(ctx.destination);
    const noise=ctx.createBuffer(2,ctx.sampleRate*5,ctx.sampleRate);
    for(let side=0;side<2;side++){
      const buff=noise.getChannelData(side);
      for(let i=0;i<buff.length;i++)buff[i]=2*random()-1;
    }
    const layer=(type,freq,q,rate)=>{
      const n=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter();
      n.buffer=noise;n.loop=true;n.playbackRate.value=rate;
      f.type=type;f.frequency.value=freq;f.Q.value=q;
      g.gain.value=.001;n.connect(f).connect(g).connect(this.out);n.start(0);
      return {gain:g.gain,hz:f.frequency};
    };
    this.reef=layer('lowpass',325,.5,.89);
    this.rail=layer('bandpass',1800,.49,1.17);
    this.wind=layer('lowpass',1200,.36,1.48);
    this.lip=layer('bandpass',100,1.37,.64);
  }
  volume(value,at=this.ctx.currentTime){this.out.gain.setTargetAtTime(value,at,.095)}
  update(game,at=this.ctx.currentTime){
    const barrel=game.barrel?1:0,speed=game.speed/18;
    const variation=sin(game.t*1.57)*.09+.78;
    this.reef.gain.setTargetAtTime(variation+.41*barrel,at,.21);
    this.reef.hz.setTargetAtTime(275+126*speed+156*barrel,at,.12);
    this.lip.gain.setTargetAtTime(.32+1.25*barrel+.65*game.impact,at,.16);
    this.wind.gain.setTargetAtTime(.13*speed+.09*(game.air?1:0),at,.13);
    this.rail.gain.setTargetAtTime(game.air?.009:.063*speed+.112*abs(game.lean)+game.splash*.243,at,.047);
    this.rail.hz.setTargetAtTime(1520+speed*920+game.splash*1205,at,.12);
  }
}
