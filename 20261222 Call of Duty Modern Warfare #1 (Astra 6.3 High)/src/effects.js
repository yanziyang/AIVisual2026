// Local sound effects. Overlapping envelopes, short echoes and filtered noise.
let ac,audioGain,noiseBuf,engine,engineGain,airGain,rotorGain
function audioStart(){
 if(!window.AudioContext)return
 if(ac){ac.resume();return}
 ac=new AudioContext()
 audioGain=ac.createGain();audioGain.gain.value=config.master/100
 let comp=ac.createDynamicsCompressor();comp.threshold.value=-10
 audioGain.connect(comp);comp.connect(ac.destination)
 noiseBuf=ac.createBuffer(1,ac.sampleRate*3,ac.sampleRate)
 let a=noiseBuf.getChannelData(0)
 for(let i=0;i<a.length;i++)a[i]=rand()*2-1
 function loop(hz,type,freq){
  let o=type?ac.createOscillator():ac.createBufferSource(),f=ac.createBiquadFilter(),g=ac.createGain()
  if(type){o.type=type;o.frequency.value=freq}else{o.buffer=noiseBuf;o.loop=true}
  f.type='lowpass';f.frequency.value=hz;g.gain.value=0
  o.connect(f);f.connect(g);g.connect(audioGain);o.start()
  return [o,g]
 }
 ;[engine,engineGain]=loop(290,'sawtooth',45)
 airGain=loop(455)[1];rotorGain=loop(173)[1]
}
function sound(vol,dur,freq,end,type='',delay=0,pan=0){
 if(!ac||!config.master)return
 const time=ac.currentTime+delay,src=type?ac.createOscillator():ac.createBufferSource()
 let gain=ac.createGain(),f=ac.createBiquadFilter()
 let pitch=type?src.frequency:f.frequency
 if(!type){src.buffer=noiseBuf;f.type='lowpass';f.Q.value=1.2;src.connect(f);f.connect(gain)}
 else{src.type=type;src.connect(gain)}
 pitch.setValueAtTime(freq,time);pitch.exponentialRampToValueAtTime(end,time+dur)
 gain.gain.setValueAtTime(.0001,time);gain.gain.exponentialRampToValueAtTime(vol,time+.003)
 gain.gain.exponentialRampToValueAtTime(.0001,time+dur)
 if(pan&&ac.createStereoPanner){
  const p=ac.createStereoPanner();p.pan.value=clamp(pan,-1,1);gain.connect(p);p.connect(audioGain)
 }else gain.connect(audioGain)
 src.start(time,type?0:rand());src.stop(time+dur+.01)
}
function shot(own,pan=0){
 let g=own?1:.32,s=own?1:.53
 sound(.68*g,.226,6422*s,244,'',0,pan)
 sound(1.1*g,.377,671*s,64,'',0,pan)
 sound(.41*g,.224,162,31,'sine',0,pan)
 sound(.28*g,.73,850,148,'',.066,pan)
 sound(.148*g,.53,1582,460,'',.133,-pan)
 if(own)sound(.085,.223,3962,3432,'triangle',.104)
}
function boom(){
 sound(1.55,1.74,413,44);sound(1,1.2,97,24,'sine')
 sound(1,.51,3540,274);sound(.72,1.4,378,108,'',.28)
}
function clickFx(t=0){sound(.2,.127,5227,840,'',t);sound(.28,.15,726,446,'triangle',t+.022)}
function mixAudio(){
 if(!ac)return
 engine.frequency.setTargetAtTime(37+speed*2.3,ac.currentTime,.08)
 engineGain.gain.setTargetAtTime(part?.078+speed*.001:0,ac.currentTime,.1)
 airGain.gain.setTargetAtTime(.082+speed*.003,ac.currentTime,.22)
 rotorGain.gain.value=(part==2&&boss?.hp>0?.28:.038)*(.6+.39*sin(clock*82))
}
let fx=[],burns=[],flameLights=[],casings=[]
function radial(stop){
 return texture(128,128,g=>{
  let r=g.createRadialGradient(64,64,0,64,64,64)
  for(let [k,c] of stop)r.addColorStop(k,c);g.fillStyle=r;g.fillRect(0,0,128,128)
 })
}
function initFX(){
 glowMap=radial([[0,'#fff'],[.12,'#ffe7acbd'],[.37,'#ff963b4a'],[1,'#ff7c1100']])
 flashMap=texture(256,256,g=>{
  g.globalCompositeOperation='lighter'
  let R=seeded(391)
  for(let i=0;i<72;i++){
   g.save();g.translate(128,128);g.rotate(R()*TAU)
   let len=16+R()**2*111
   let r=g.createLinearGradient(0,0,len,0);r.addColorStop(0,'#fffad3');r.addColorStop(.35,'#ff8c2244');r.addColorStop(1,'#ff4d0000')
   g.fillStyle=r;g.beginPath();g.moveTo(0,-R()*22);g.lineTo(len,0);g.lineTo(0,R()*17);g.fill();g.restore()
  }
  g.drawImage(glowMap.image,0,0,256,256)
 })
 fireMap=texture(192,256,g=>{
  let R=seeded(71)
  for(let i=0;i<106;i++){
   let y=R(),x=(R()-.5)*(1.1-y)*91+22*sin(y*8)
   let r=45*(1-y)+7
   g.globalAlpha=.22+.23*R();g.drawImage(glowMap.image,96+x-r,155-y*119-1.52*r,2*r,r*3.46)
  }
 })
 smokeMap=texture(256,256,g=>{
  let R=seeded(365)
  for(let i=0;i<264;i++){
   let a=R()*TAU,d=R()*91,r=R()*35+6,x=128+d*cos(a),y=128+d*sin(a)
   let k=R()*60+180|0,f=g.createRadialGradient(x,y,0,x,y,r)
   f.addColorStop(0,'rgba('+[k,k,k,.48]+')');f.addColorStop(1,'rgba('+[k,k,k,0]+')')
   g.fillStyle=f;g.fillRect(x-r,y-r,r*2,r*2)
  }
 })
 shadeMat=new T.MeshBasicMaterial({map:radial([[0,'#050607fd'],[.43,'#050607ed'],[.75,'#06070791'],[1,'#06070700']]),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2})
 for(let i=0;i<2;i++){
  let l=new T.PointLight(0xff741f,0,9,1.6);world.add(l);flameLights.push(l)
 }
}
function sprite(p,map,x,y,z,w,h,color=0xffffff,opacity=1,add=true){
 let o=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending,color,opacity}))
 o.position.set(x,y,z);o.scale.set(w,h,1);p.add(o);return o
}
function burn(p,x,y,z){
 const q=group(p,x,y,z),fire=[],clouds=[]
 for(let i=0;i<9;i++){
   let o=sprite(q,fireMap,rand()*1.62-.8,.74,rand()*1.32-.66,1.6,2.5,0xff8631)
   fire.push(o)
 }
 const light=sprite(q,glowMap,0,.51,0,6,5,0xff8832,.64)
 for(let i=0;i<13;i++)clouds.push(sprite(q,smokeMap,0,0,0,2,2,0x23252a,.82,false))
 burns.push({q,fire,light,clouds})
}
function puff(map,x,y,z,size,color,life,velocity,add=true,grow=1){
 const o=sprite(world,map,x,y,z,size,size,color,1,add)
 o.material.rotation=rand()*TAU
 fx.push({o,life,max:life,velocity,grow,size})
 return o
}
function trace(a,b,enemy=false){
 let v=b.clone().sub(a),d=v.length(),u=v.normalize()
 const z=enemy?.67:.5,len=Math.min(4,d*.41)
 let p=a.clone().addScaledVector(u,Math.max(.2,d*z-len/2))
 const o=stick(world,basic(enemy?0xff7931:0xffdf91),p.toArray(),p.clone().addScaledVector(u,len).toArray(),.022)
 fx.push({o,life:.062,max:.062,velocity:u.multiplyScalar(32)})
}
function sparks(x,y,z,n){
 for(let j=0;j<n;j++){
  const o=box(world,basic(rand()<.56?0xffba4d:0xff7221),x,y,z,.024,.024,.134)
  let velocity=V((rand()-.5)*8,rand()*6,(rand()-.5)*8)
  o.lookAt(o.position.clone().add(velocity))
  fx.push({o,life:rand()*.54+.13,max:.73,velocity,gravity:16})
 }
}
function blast(x,y,z,size=1){
 boom();shake=Math.max(shake,.063*size)
 puff(flashMap,x,y,z,8*size,0xffb760,.33,V(0,1,0),true,.52)
 for(let j=0;j<11;j++){
  const v=V(rand()-.5,rand(),rand()-.5).multiplyScalar(5)
  puff(j<5?fireMap:smokeMap,x+rand()-.5,y,z,2.4*size,j<5?0xffa549:0x39393c,j<5?.66:1.78,v,j<5,2)
 }
 sparks(x,y,z,30)
}
function discardFX(f){f.o.removeFromParent();if(f.o.isSprite)f.o.material.dispose()}
function effects(dt){
 for(let i=fx.length-1;i>=0;i--){
  let f=fx[i];f.life-=dt
  if(f.life<=0){discardFX(f);fx.splice(i,1);continue}
  f.o.position.addScaledVector(f.velocity,dt)
  if(part)f.o.position.z+=speed*dt
  if(f.gravity)f.velocity.y-=f.gravity*dt
  if(f.o.isSprite){
   f.o.material.opacity=Math.min(1,1.36*f.life/f.max)
   f.o.scale.setScalar(f.size*(1+f.grow*(1-f.life/f.max)))
  }
 }
 for(let l of flameLights)l.intensity=0
 burns.forEach(({q,fire,clouds,light},j)=>{
  light.material.opacity=.68+.11*sin(clock*18)
  if(flameLights[j]){
    let l=flameLights[j];l.position.copy(q.getWorldPosition(V()));l.position.y+=1.09;l.intensity=29+sin(clock*17)*6
  }
  fire.forEach((o,i)=>{
    o.scale.y=2.44+sin(clock*14+i*2.3)*.42+sin(clock*8+i)*.59
    o.position.y=o.scale.y*.33;o.material.rotation=sin(clock*6+i)*.23
    o.material.opacity=.61+.22*sin(i*1.254+clock*17)
  })
  clouds.forEach((o,i)=>{
   const a=(clock*.144+i/13)%1
   o.position.set(a*a*4+sin(a*7+i)*.57,1+a*14,cos(i)*.63)
   o.scale.setScalar(2.71+a*7.8);o.material.opacity=(1-a*a)*.88
   o.material.rotation=a*1.81+i
  })
  if(rand()<dt*7){
   const v=q.getWorldPosition(V())
   puff(glowMap,v.x+rand()*2-1,v.y,v.z,.13,0xffb845,1.64,V(rand()*1.41,rand()*3.65,rand()-.43))
  }
 })
}
