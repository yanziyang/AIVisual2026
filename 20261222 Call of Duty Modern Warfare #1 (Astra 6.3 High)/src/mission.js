let player,clock=0,distance=0,speed=0,steer=0,carX=0,truck,boss,traffic=[],enemies=[],covers=[],grenades=[],pursuers=[],last=0,activeGun=0,ammo=[],reload=0,swap=0,cool=0,ads=0,shootKick=0,hitTime=0,fatalHit=false,hitLabel='',shake=0,damage=0,hitAngle=0,health=100,lastHurt=-99,checkpointKills=0,toss=0,run=0,foot=0,prompt='',radio='',radioEnd=0,note='',noteTime=0,transition=0,objective='',thrown=0,drone,restock=false,stageKills=0,frameId,decor=[],nextEnemy=0
const gunspec=[
 {name:'VX-4   CARBINE',cap:30,power:41,delay:.096,time:1.65},
 {name:'P9   SIDEARM',cap:15,power:52,delay:.184,time:1.16},
 {name:'M82   HEAVY',cap:80,power:32,delay:.075,time:2.14}]
function say(str,n=4){radio=str;radioEnd=clock+n}
function popup(str,n=2){note=str;noteTime=clock+n}
function attach(p,o,x,y,z,a=0){p.add(o);o.position.set(x,y,z);o.rotation.y=a;return o}
function clearStage(){
 if(city){
  const shared=new Set([cube,plane,tube,sphere,...shapes.values()])
  for(let car of Object.values(carCache))car.traverse(o=>{if(o.geometry)shared.add(o.geometry)})
  city.traverse(o=>{if(o.isSprite)o.material.dispose();else if(o.geometry&&!shared.has(o.geometry))o.geometry.dispose()})
  world.remove(city)
 }
 city=group(world)
 for(let f of fx)discardFX(f)
 fx=[];burns=[];enemies=[];covers=[];grenades=[];traffic=[];pursuers=[];decor=[];drone=boss=null
}
function launch(i,fresh=false){
 if(mode=='loading')return
 
 mode='loading';$('loading').hidden=false;capture();audioStart()
 if(fresh){totalKills=deaths=elapsed=checkpointKills=0}
 else if(i==part){totalKills=checkpointKills;deaths++}
 else checkpointKills=totalKills
 part=i
 document.activeElement.blur()
 requestAnimationFrame(()=>requestAnimationFrame(()=>{
  try{
   if(!ready){init();initChunks()}
   clearStage()
   clock=distance=speed=steer=carX=reload=swap=cool=ads=shootKick=hitTime=shake=damage=toss=run=foot=transition=noteTime=radioEnd=stageKills=nextEnemy=0
   lastHurt=-100;health=100;thrown=3;prompt='';restock=false
   player={x:0,y:1.66,z:3,yaw:0,pitch:0,up:0,vy:0,ground:0,height:1.66,vx:0,vz:0,bob:0}
   activeGun=part==2?2:0;ammo=[[30,150],[15,90],[80,Infinity]]
   keys={};fire=aim=false
   driver=false;cockpit.c.visible=false;rockets=[];if(i==0)avenue()
   if(i==1)driveStart()
   if(i==2)pursuitStart()
   $('loading').hidden=true;overlay('play')
   cancelAnimationFrame(frameId);last=performance.now()
   simulate(.001);render();drawHUD()
   last=performance.now();frameId=requestAnimationFrame(loop)
  }catch(e){
   console.error(e.stack);release();$('loading').textContent='Unable to load mission. Enable WebGL 2 and reload the page. '+e.message
  }
 }))
}
function resume(){
 audioStart();capture();overlay('play');last=performance.now();cancelAnimationFrame(frameId);frameId=requestAnimationFrame(loop)
}
function loop(t){
 if(mode!='play')return
 const dt=clamp((t-last)*.001,.001,.075);last=t
 simulate(dt)
 if(mode!='play')return
 render();drawHUD();frameId=requestAnimationFrame(loop)
}
function look(x,y){
 if(part==1||transition>0)return
 let a=.000024*config.sens*(1-ads*.49)
 player.yaw+=x*a;player.pitch=clamp(player.pitch-y*a*(config.invert?-1:1),-1.33,1.33)
 if(part==2){player.yaw=clamp(player.yaw,-1.32,1.32);player.pitch=clamp(player.pitch,-.48,1.02)}
}
function action(k){
 if(transition)return
 if(part==1&&k=='KeyV'){driver=!driver;clickFx();popup(driver?'DRIVER VIEW':'CHASE VIEW',1.1)}
 if(k=='KeyR')loadMag()
 if(k=='KeyE'&&part==0){
  if(stageKills==enemies.length&&nearTruck()){changeStage();return}
  if(!restock&&nearAmmo()){
   ammo[0][1]=180;ammo[1][1]=90;thrown=3;health=100;restock=true;popup('RESUPPLIED');clickFx()
  }
 }
 if(part!=0)return
 if(k=='Space'&&player.up==player.ground&&locked)player.vy=5.2
 if(['Digit1','Digit2','switch'].includes(k)){
  let n=k=='switch'?1-activeGun:+k[5]-1
  if(n!=activeGun&&swap<=0){activeGun=n;swap=.36;reload=ads=shootKick=0;clickFx()}
 }
 if(k=='KeyG'&&thrown&&toss<=0&&reload<=0){
  let v=direction();v.y+=.296;v.multiplyScalar(18)
  const o=group(city,player.x,player.y,player.z)
  cyl(o,0x36422a,0,0,0,.063,.15);cyl(o,0x948264,0,.1,0,.035,.062)
  grenades.push({o,v,time:1.72});thrown--;toss=.56;clickFx()
 }
}
function changeStage(){if(!transition){transition=1.53;popup(part==0?'BOARDING TRUCK':part==1?'SWITCHING TO TURRET':'AREA CLEAR');clickFx()}}
function loadMag(){
 const a=ammo[activeGun],g=gunspec[activeGun]
 if(a[0]>=g.cap||!a[1]||reload>0||part==1||swap>0)return
 reload=g.time;clickFx();clickFx(g.time*.64);clickFx(g.time*.9)
}
function cover(x,z,a,w,d,h){
 covers.push({x,z,c:cos(a),s:sin(a),w:w/2,d:d/2,h})
}
function parked(x,z,a,col,kind='sedan'){
 const o=attach(city,vehicle(kind,col),x,0,z,a)
 cover(x,z,a,1.92,4.51,kind=='suv'?1.76:1.39);return o
}
function barricade(p,x,z,a=0,w=3.26){
 const q=group(p,x,0,z,a)
 box(q,0x838380,0,.21,0,w,.42,.74);box(q,0x777773,0,.612,0,w,.617,.39)
 for(let s of [-1,1]){
   box(q,0x868481,0,.411,s*.23,w,.342,.213,s*-.52)
   flat(q,barrierStripe,0,.761,s*.201,w-.088,.233,s==1?0:pi)
   box(q,metal,s*w*.35,.121,.355,.23,.18,.033)
 }
 return bake(q)
}
function hostile(x,z,path,zone,y=0){
 let e=soldier();attach(city,e.p,x,y,z)
 Object.assign(e,{x,y,z,start:x,path,zone,hp:100,fire:rand()*1.92+2.44,burst:0,active:false,t:rand()*6,fall:0,hit:0,seen:false,warn:0})
 if(y){e.glint=sprite(e.p,glowMap,.075,1.5,.94,1.81,1.81,0xff6e33);e.glint.visible=false;e.fire=3.1}
 enemies.push(e)
}
function avenue(){
 let cars=[[-4.45,-1,-.22,0x31404e], [4.57,-4,.3,0x48403b,'wreck'],
 [-5.54,-13,.2,0x7e817e], [2.48,-20,-.54,0x242930],[-3.69,-26,.57,0x282b2e,'wreck'],
 [5.88,-32,-.21,0x593032],[-5.55,-39,-.11,0x545d65,'suv'],
 [3.72,-46,.31,0x464c4f],[-2.1,-52,-.5,0x222629,'wreck'],
 [5.88,-58,.19,0xa5a6a3],[-5.9,-62,.22,0x372c27],
 [5.3,-76,-.43,0x24282b],[-5.75,-81,-.08,0x656158],[2.81,-98,.62,0x384550]]
 for(let c of cars){parked(...c);if(c[4]=='wreck')burn(city,c[0],.79,c[1]-.98)}
 for(let [x,z,a] of [[-2.38,-8,.09],[4.99,-15,-.14],[-.83,-32,-.11],[4.88,-41,.23],[-5.12,-49,-.22],[1.28,-60,0],[-4.99,-70,0],[4.96,-70,0]]){
  barricade(city,x,z,a);cover(x,z,a,3.26,.72,.92);shadow(city,x,z,4.8,1.9).rotation.z=a
 }
 const crate=group(city,6.38,0,-24)
 for(let y of [.24,.74]){
  box(crate,0x444d36,0,y,0,1.34,.473,.822)
  for(let s of [-1,1])box(crate,metal,s*.46,y,0,.086,.5,.861)
  flat(crate,sign('SUPPLY','#313729','#e1d6ae'),0,y,.422,.627,.155)
 }
 bake(crate);cover(6.38,-24,0,1.34,.822,1.0)
 truck=attach(city,vehicle('truck',0x454948),0,0,-69)
 cover(0,-69,0,2.66,6.31,2.72)
 hostile(-1.24,-13.84,1.12,0);hostile(4.677,-16.53,.93,0)
 hostile(-5.62,-22,1.53,0)
 hostile(.23,-35,1.86,1);hostile(5.11,-42.41,1.16,1);hostile(-4.79,-44,1.86,1)
 hostile(2.22,-55,1.83,2);hostile(-4.45,-58.29,1.88,2);hostile(.78,-62.1,1.94,2)
 const balcony=group(city,10.31,4.22,-43.9,pi)
 box(balcony,0x706c5f,0,0,0,2.73,.23,4.4)
 for(let i=0;i<12;i++)box(balcony,metal,1.276,.521,-2.04+i*.37,.044,.983,.039)
 box(balcony,metal,1.276,.992,0,.066,.069,4.26)
 for(let s of [-1,1])box(balcony,metal,.112,.992,2.087*s,2.356,.072,.062)
 bake(balcony);hostile(9.58,-43.9,0,1,4.34)
 for(let s of [-1,1]){
  for(let j=-1;j<=0;j++)for(let z of [-23,-7,9]){
   cover(s*8.71,z+8+j*48,0,.362,.362,3.74);if(s!=1||z+j*48!=-39)cover(s*8.31,z+j*48,0,.18,.18,4.6)
  }
 }
 drone=helicopter();city.add(drone.p)
 say('Six, the convoy is pinned down. Clear a path to the truck.',5)
 objective='Clear the boulevard'
}
function nearTruck(){return Math.hypot(player.x,player.z+67)<4.4}
function nearAmmo(){return Math.hypot(player.x-6.38,player.z+24)<2.68}
function direction(){
 const {yaw,pitch}=player
 return V(sin(yaw)*cos(pitch),sin(pitch),-cos(yaw)*cos(pitch))
}
function surfaceHeight(x,z,r=.33){
 let max=0
 for(let b of covers){
   let a=x-b.x,d=z-b.z
   if(Math.abs(a*b.c-d*b.s)<b.w+r&&Math.abs(a*b.s+d*b.c)<b.d+r)max=Math.max(max,b.h)
 }
 return max
}
function blocked(x,z,r=.33,y=0){
 for(let b of covers){
  let a=x-b.x,d=z-b.z
  if(y<b.h&&Math.abs(a*b.c-d*b.s)<b.w+r&&Math.abs(a*b.s+d*b.c)<b.d+r)return true
 }
 return false
}
function rayCover(v,d,limit=160){
 let best=limit
 for(let b of covers){
  let x=v.x-b.x,z=v.z-b.z
  const dx=(d.x*b.c-d.z*b.s)||1e-9,dz=(d.x*b.s+d.z*b.c)||1e-9,dy=d.y||1e-9
  let a=-(x*b.c-z*b.s)/dx,u=Math.abs(b.w/dx),c=-(x*b.s+z*b.c)/dz,w=Math.abs(b.d/dz),h=(b.h*.5-v.y)/dy,l=Math.abs(b.h*.5/dy)
  const min=Math.max(a-u,c-w,h-l),max=Math.min(a+u,c+w,h+l)
  if(min>0&&max>=min)best=Math.min(best,min)
 }
 return best
}
function wound(n,from){
 if(transition>0||mode!='play')return
 health=Math.max(0,health-n*[.54,1,1.62][level]);lastHurt=clock
 damage=.95;shake=Math.max(shake,.026)
 hitAngle=from?Math.atan2(from.x-player.x,player.z-from.z)-player.yaw:0
 sound(.46,.29,410,62)
 if(health<=0)overlay('lost')
}
function hurt(e,n,head=false){
 if(e.hp<=0)return
 e.hp-=n;e.hit=.173;e.active=true;hitTime=.22;fatalHit=e.hp<=0
 if(fatalHit){
   stageKills++;totalKills++
   hitLabel=head?'HEADSHOT':''
   sound(.26,.172,1302,363,'triangle')
   if(stageKills==enemies.length){say('Street clear. Get to the truck and take the wheel.');popup('SECTOR CLEAR');objective='Board the armored truck'}
 }else{hitLabel='';sound(.14,.11,705,884,'triangle')}
}
function trigger(){
 if(mode!='play'||part==1||reload>0||cool>0||swap>0||toss>.19||transition>0)return
 let g=gunspec[activeGun],a=ammo[activeGun]
 if(!a[0]){if(a[1])loadMag();else if(activeGun==0)action('Digit2');else {a[1]=15;loadMag()}return}
 a[0]--;cool=g.delay;run=0
 shot(true);shootKick=1;shake=Math.max(shake,ads?.0026:.005)
 let from=camera.position.clone(),d=direction()
 let bloom=(activeGun==2?.014:.008)*(1-ads*.85)
 d.add(V((rand()-.5)*bloom,(rand()-.5)*bloom,0)).normalize()
 let closest=part==0?rayCover(from,d):130,target=null,head=false
 if(d.y<0)closest=Math.min(closest,-from.y/d.y)
 if(part==0&&Math.abs(d.x)>.00001)closest=Math.min(closest,(Math.sign(d.x)*11.21-from.x)/d.x)
 function hitBox(e,x,y,z,rx,ry,rz,h=false){
  const dir=V(d.x/rx,d.y/ry,d.z/rz),rel=V((x-from.x)/rx,(y-from.y)/ry,(z-from.z)/rz),t=rel.dot(dir)/dir.lengthSq()
  if(t<=0||t>closest+Math.max(rx,rz))return
  const r=rel.addScaledVector(dir,-t).lengthSq()
  const k=t-Math.sqrt(Math.max(0,(1-r)/dir.lengthSq()))
  if(r<=1&&k<closest){closest=k;target=e;head=h}
 }
 if(part==0)for(let e of enemies){
  if(e.hp<=0)continue
  hitBox(e,e.x,e.y+1.061,e.z,.408,.583,.362)
  hitBox(e,e.x,e.y+1.604,e.z,.236,.239,.227,true)
  hitBox(e,e.x,e.y+.472,e.z,.344,.5,.27)
 }
 if(part==2)for(let e of [...rockets,...pursuers]){
  if(e.hp<=0)continue
  let {x,y,z}=e.p.position
  if(e.rocket)hitBox(e,x,y,z,.819,.819,1.2)
  else if(e.air)hitBox(e,x,y,z,2.34,1.79,3.2)
  else hitBox(e,x,1.047,z,1.33,1.14,2.47)
 }
 if(target?.rocket){
   target.hp=0;hitTime=.2;fatalHit=true;hitLabel='INTERCEPT'
   blast(...target.p.position.toArray(),.55)
 }else if(target)hurt(target,head?120:g.power,head)
 const point=from.clone().addScaledVector(d,closest),start=from.clone().addScaledVector(d,.66)
 start.y-=.141;start.x+=cos(player.yaw)*.171;start.z+=sin(player.yaw)*.171
 if(rand()<.5||part==2)trace(start,point)
 if(closest<110){
  if(!target||part==2)sparks(...point.toArray(),5)
  puff(smokeMap,...point.toArray(),.34,target?0x78736a:0x8d8b88,.49,V(0,.63,0),false,1.67)
 }
 player.pitch=Math.min(player.pitch+.0034*(1-ads*.35),1.34)
}
function infantry(dt){
 let v=camera.position
 for(const e of enemies){
  if(e.hp<=0){
   e.fall=clamp(e.fall+dt*2.36,0,1)
   e.p.rotation.x=-e.fall*1.53;e.p.position.y=e.y+e.fall*.137
   e.p.children[3].visible=false;if(e.glint)e.glint.visible=false
   continue
  }
  let o=V(e.x,e.y+1.495,e.z),dir=v.clone().sub(o),dist=dir.length();dir.normalize()
  e.seen=rayCover(o,dir,dist+.1)>=dist-.28
  if(e.zone==0||dist<(e.y?28:24)||e.z>player.z)e.active=true
  if(e.active&&e.y&&!e.alert){say('Marksman on the right balcony. Watch for the scope glint.');e.alert=true}
  if(!e.active)continue
  e.t+=dt;e.hit=Math.max(0,e.hit-dt);e.warn=Math.max(0,e.warn-dt)
  let dx=sin(e.t*1.23)*e.path+e.start-e.x,m=clamp(dx,-1.98*dt,1.98*dt)
  if(!blocked(e.x+m,e.z,.25))e.x+=m
  if(!e.y&&!e.seen&&dist>4){
   let z=e.z+Math.sign(dir.z)*dt*1.29
   if(!blocked(e.x,z,.26))e.z=z
  }
  e.p.position.set(e.x,e.y+.022+Math.abs(sin(e.t*7))*.021,e.z)
  e.p.rotation.y=Math.atan2(dir.x,dir.z)
  e.b.rotation.x=e.hit*1.45-(e.y?Math.asin(dir.y):0)
  e.legs.forEach((leg,i)=>leg.rotation.x=sin(e.t*9)*clamp(m/dt,-1,1)*.35*(i?-1:1))
  e.fire-=dt
  if(e.glint){e.glint.visible=e.seen&&e.fire<2.45;e.glint.material.opacity=.92+.3*sin(clock*21)}
  if(!e.seen||dist>34){e.fire=Math.max(.42,e.fire);continue}
  if(e.fire<=0&&e.hit<=0){
   const a=o.clone().addScaledVector(dir,.93)
   e.warn=.17
   puff(flashMap,...a.toArray(),.84,0xffc179,.102,V(),true,0)
   shot(false,dir.z*sin(player.yaw)-dir.x*cos(player.yaw))
   const hit=e.y?rand()<.86:rand()<clamp(.59-dist*.012,.17,.64)
   let b=v.clone().addScaledVector(dir,-.41)
   b.x+=hit?.036:(rand()-.5)*2.43;b.y-=hit?.22:(rand()-.47)*1.41
   trace(a,b,true)
   if(hit)wound(e.y?24:7.5,e)
   if(e.y){e.fire=3.8;continue}
   if(++e.burst<3)e.fire=.156
   else{e.fire=1.67+rand()*1.257;e.burst=0}
  }
 }
}
function street(dt){
 let p=player
 const x=Number(!!keys.KeyD)-Number(!!keys.KeyA),z=Number(!!keys.KeyW)-Number(!!keys.KeyS),crouch=keys.KeyC||keys.ControlLeft
 const sprint=(keys.ShiftLeft||keys.ShiftRight)&&z>0&&!aim&&!fire&&!crouch
 run=mix(run,+!!sprint,exp(11,dt))
 const move=(crouch?2.4:sprint?8.45:aim?2.85:4.92)/Math.max(1,Math.hypot(x,z))
 p.vx=mix(p.vx,(x*cos(p.yaw)+z*sin(p.yaw))*move,exp(15,dt))
 p.vz=mix(p.vz,(x*sin(p.yaw)-z*cos(p.yaw))*move,exp(15,dt))
 p.vy-=11.41*dt;p.up=Math.max(p.ground,p.up+p.vy*dt);if(p.up==p.ground)p.vy=0
 let nx=clamp(p.x+p.vx*dt,-10.76,10.76),nz=clamp(p.z+p.vz*dt,-73.2,7.25)
 if(!blocked(nx,p.z,.33,p.up))p.x=nx
 if(!blocked(p.x,nz,.33,p.up))p.z=nz
 p.ground=surfaceHeight(p.x,p.z)
 let velocity=Math.hypot(p.vx,p.vz)
 p.bob+=dt*velocity*1.91;foot-=dt
 if(foot<=0&&velocity>.96&&p.up==0){sound(.26,.23,362,78);sound(.067,.19,4543,580);foot=clamp(1.84/velocity,.27,.56)}
 p.height=mix(p.height,crouch?.756:1.662,exp(16,dt))
 p.y=p.height+p.up+(Math.abs(p.x)>7.71?.14:0)+sin(p.bob*2)*velocity*.0032
 camera.position.set(p.x,p.y,p.z)
 if(clock-lastHurt>4.1)health=Math.min(100,health+dt*20)
 infantry(dt)
 prompt=nearTruck()?(stageKills==enemies.length?'[ E ]   BOARD TRUCK':'CLEAR REMAINING HOSTILES'):nearAmmo()&&!restock?'[ E ]   RESUPPLY':''
 for(let i=grenades.length-1;i>=0;i--){
  const g=grenades[i],a=g.o.position
  g.time-=dt;g.v.y-=14*dt;a.addScaledVector(g.v,dt);g.o.rotation.z+=dt*6
  if(a.y<.11){a.y=.11;g.v.y=Math.abs(g.v.y)*.38;g.v.x*=.78;g.v.z*=.78}
  if(Math.abs(a.x)>10.96)g.v.x*=-.76
  if(g.time<0){
   blast(a.x,a.y,a.z);g.o.removeFromParent();grenades.splice(i,1)
   for(let e of enemies)if(Math.hypot(e.x-a.x,e.z-a.z,e.y-a.y)<6.5)hurt(e,240)
   if(Math.hypot(a.x-p.x,a.z-p.z)<4.3)wound(54)
  }
 }
 drone.p.position.set(24*sin(clock*.167)+6,14.2+sin(clock*.686)*1.51,p.z-48+5*sin(clock*.27))
 drone.p.rotation.set(-.096,.48*cos(clock*.167),.16*sin(clock*.167));drone.rotor.rotation.y=clock*21;drone.tail.rotation.x=clock*41
}

function simulate(dt){
 clock+=dt;elapsed+=dt
 if(transition>0){
  transition-=dt
  if(transition<=0){if(part==2)overlay('won');else launch(part+1);return}
 }
 if(keys.ArrowLeft||keys.ArrowRight||keys.ArrowUp||keys.ArrowDown)look((!!keys.ArrowRight-!!keys.ArrowLeft)*dt*810,(!!keys.ArrowDown-!!keys.ArrowUp)*dt*660)
 cool-=dt;swap=Math.max(0,swap-dt);toss=Math.max(0,toss-dt)
 if(reload>0){
  reload-=dt
  if(reload<=0){
   let a=ammo[activeGun],g=gunspec[activeGun],v=Math.min(a[1],g.cap-a[0]);a[0]+=v;a[1]-=v;reload=0
  }
 }
 const p=player
 damage=Math.max(0,damage-dt*1.5);shake*=Math.exp(-dt*12);hitTime-=dt;shootKick*=Math.exp(-19*dt)
 if(part==0)street(dt)
 if(part==1)drive(dt)
 if(part==2)pursuit(dt)
 if(mode!='play')return
 if(part!=1){
  ads=mix(ads,aim&&!reload&&!swap&&!toss?1:0,exp(19,dt))
  if(fire||!locked&&keys.Space)trigger()
  const kick=shootKick*(1-ads*.71),j=config.shake?shake:0
  camera.rotation.set(p.pitch+kick*.008+j*(rand()-.5),-p.yaw+j*(rand()-.5),j*(rand()-.5),'YXZ')
  camera.fov=config.fov+run*4-ads*(part==2?24:26)
  const w=guns[activeGun],g=gunspec[activeGun]
  let r=sin(reload/g.time*pi),motion=(part==0?clamp(Math.hypot(p.vx,p.vz)/5,0,1):.43)*(1-ads)
  for(let q of guns)q.root.visible=w==q
  let x=activeGun==1?.115:.183,y=activeGun==1?-.158:-.291,z=activeGun==1?-.423:-.506
  if(part==2){x=.14;y=-.351;z=-.612}
  w.root.position.set(x*(1-ads)+sin(p.bob)*motion*.012+r*.054,
   mix(y,-w.optic,ads)+sin(p.bob*2)*.009*motion+sin(clock*2.1)*.0021*(1-ads)-.228*r-.096*run-.31*swap/.36-toss*.38+kick*.012,
   z+ads*.147+kick*.044+run*.066+r*.041)
  w.root.rotation.set(kick*.037-run*.163+r*.227,.137*(1-ads)*(part==2?.97:1)+run*.573-r*.21,-.041*(1-ads)+r*.852-run*.333+motion*.012*sin(p.bob))
  w.mag.position.y=-.296*Math.max(0,sin((1-reload/g.time)*pi*1.32))
  w.burst.visible=shootKick>.41;w.burst.material.rotation=rand()*TAU
  w.burst.scale.setScalar((.42+rand()*.31)*(1-.47*ads))
  flashLight.position.copy(w.root.position);flashLight.position.y+=.163;flashLight.position.z-=.63
  flashLight.intensity=shootKick*.89
 }else for(let g of guns)g.root.visible=false
 camera.updateProjectionMatrix();updateChunks();effects(dt);mixAudio()
}
const orange='#ff823f',white='#f6f5ee',aqua='#86e3dd',enemyRed='#ff6849'
function rect(x,y,w,h,color){ctx.fillStyle=color;ctx.fillRect(x,y,w,h)}
function line(x,y,x2,y2,color,width=1){
 ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
}
function label(str,x,y,size=15,color=white,align='left',mono=false){
 ctx.font='bold '+size+'px '+(mono?'Consolas, monospace':'Bahnschrift, Arial, sans-serif');ctx.textAlign=align;ctx.textBaseline='middle';ctx.fillStyle=color;ctx.fillText(str,x,y)
}
function diamond(x,y,r,color,w=2){
 ctx.save();ctx.translate(x,y);ctx.rotate(pi/4);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.strokeRect(-r*.7,-r*.7,1.4*r,1.4*r);ctx.restore()
}
function project(x,y,z){
 const a=V(x,y,z).project(camera)
 if(a.z>1||a.z< -1||Math.abs(a.x)>1||Math.abs(a.y)>1)return null
 return [(1+a.x)*W*.5,(1-a.y)*H*.5]
}
function waypoint(x,y,z,txt,color=orange){
 let v=project(x,y,z)
 if(!v)return
 let [a,b]=v
 ctx.save();ctx.translate(a,b);ctx.scale(scale,scale)
 diamond(0,0,11,color,2.4);rect(-2,-2,4,4,color);label(txt,0,-22,14,white,'center',true)
 ctx.restore()
}
function drawHUD(){
 const s=scale,cx=W/2,cy=H/2,g=gunspec[activeGun],a=ammo[activeGun]
 ctx.clearRect(0,0,W,H)
 let vig=ctx.createRadialGradient(cx,cy,H*.23,cx,cy,Math.hypot(cx,cy))
 vig.addColorStop(0,'#00000000');vig.addColorStop(.69,'#05091215');vig.addColorStop(1,'#010307a0');rect(0,0,W,H,vig)
 if(damage||health<35){
  let r=ctx.createRadialGradient(cx,cy,H*.29,cx,cy,H*.78)
  r.addColorStop(0,'#820b0000');r.addColorStop(1,'#a00f00')
  ctx.globalAlpha=clamp(damage*.75+(health<35?.43+.09*sin(clock*6):0),0,.9);rect(0,0,W,H,r);ctx.globalAlpha=1
  if(damage){ctx.save();ctx.translate(cx,cy);ctx.rotate(hitAngle)
   ctx.strokeStyle='rgba(255,61,29,'+damage+')';ctx.lineWidth=6;ctx.beginPath();ctx.arc(0,0,94*s,-1.99,-1.15);ctx.stroke();ctx.restore()}
 }
 ctx.save();ctx.shadowColor='#000';ctx.shadowBlur=5;ctx.shadowOffsetY=1
 if(!part){
  if(!restock&&player.z< -10)waypoint(6.38,1.54,-24,'SUPPLY',aqua)
  if(stageKills==enemies.length||player.z< -34)waypoint(0,3.43,-67,Math.round(Math.hypot(player.x,player.z+67))+' M')
  for(let e of enemies){
   if(e.hp<=0||!e.active)continue
   let q=project(e.x,e.y+2.04,e.z)
   if(q&&e.seen){
    if(e.y)label('MARKSMAN',q[0],q[1]-16*s,13*s,white,'center',true)
    let [x,y]=q,k=s*(e.warn?8:5.8)
    line(x-k,y-k*.5,x,y+k*.34,enemyRed,2.1);line(x,y+k*.34,x+k,y-k*.5,enemyRed,2.1)
   }
  }
 }else if(part==2){
  for(let r of rockets){
   if(!r.hp)continue
   let q=project(...r.p.position.toArray())
   if(q){
    let [x,y]=q
    diamond(x,y,(13+sin(clock*14)*3)*s,enemyRed,2.5)
    label('INTERCEPT',x,y+32*s,13*s,enemyRed,'center',true)
   }else label('INCOMING  /  '+(r.p.position.x>0?'RIGHT':'LEFT'),cx,cy-118*s,16*s,enemyRed,'center',true)
  }
  for(let e of pursuers)if(e.hp>0){
   let v=e.p.position,q=project(v.x,v.y+(e.air?2.39:2.51),v.z)
   if(!q)continue
   let [x,y]=q,w=s*(e.air?100:51)
   rect(x-w/2,y,w,4,'#181a1e');rect(x-w/2,y,w*e.hp/e.max,4,enemyRed)
   if(e.air)label('GUNSHIP',x,y-13,12*s,white,'center',true)
  }
 }
 ctx.save();ctx.translate(cx,cy);ctx.scale(s,s)
 if(part!=1){
  if(ads>.76){
   ctx.shadowColor='#ff341b';ctx.shadowBlur=8
   ctx.fillStyle='#ff3722';ctx.beginPath();ctx.arc(0,0,2.38,0,TAU);ctx.fill()
   ctx.shadowColor='#000'
  }else if(!run||run<.8){
   let r=7+shootKick*10+run*9
   for(let i=0;i<4;i++){line(r,0,r+6,0,'#ffffffdd',1.6);ctx.rotate(pi/2)}
   rect(-1,-1,2,2,white)
  }
  if(hitTime>0){
   let color=fatalHit?enemyRed:white
   for(let i of [-1,1])for(let j of [-1,1])line(i*6,j*6,i*13,j*13,color,2.6)
   if(hitLabel)label(hitLabel,28,-6,13,orange)
  }
  if(reload>0)label('RELOADING',0,74,14,white,'center',true)
  else if(a[0]<7)label('[ R ]  RELOAD',0,74,14,orange,'center',true)
 }
 if(prompt){rect(-141,104,282,39,'#0a0d10cf');label(prompt,0,124,16,white,'center',true)}
 if(clock<noteTime)label(note,0,-H/s*.274,17,white,'center',true)
 ctx.restore()
 ctx.save();ctx.scale(s,s)
 let w=W/s,h=H/s,left=w*.038,top=h*.06
 let bg=ctx.createLinearGradient(0,0,393,0);bg.addColorStop(0,'#080d14ba');bg.addColorStop(1,'#0b0e1200')
 rect(left-12,top-14,380,67,bg)
 rect(left-13,top-13,3,62,orange)
 label('0'+(part+1)+'  //  '+chapters[part],left+6,top+3,14,orange,'left',true)
 label(objective,left+6,top+29,20)
 if(part==0)label(stageKills+' / '+enemies.length,left+242,top+29,17,white,'left',true)
 if(part==1)label(Math.ceil(660-distance)+' M',left+6,top+58,17,white,'left',true)
 if(part!=1&&w>885){
  ctx.save();ctx.translate(w*.5,top+2)
  const ang=player.yaw*180/pi
  for(let i=Math.floor(ang/5)-12;i<=Math.floor(ang/5)+12;i++){
   let x=(i*5-ang)*3.21
   ctx.globalAlpha=clamp(1.42-Math.abs(x)*.0074,0,1)
   if(i%9==0)label(['N','NE','E','SE','S','SW','W','NW'][(i/9%8+8)%8],x,0,16,white,'center',true)
   else if(i%3==0)label((i*5%360+360)%360,x,0,11,white,'center',true)
   else line(x,-2,x,3,white)
  }
  ctx.globalAlpha=1;line(-4,-16,0,-11,orange,2);line(0,-11,4,-16,orange,2)
  if(part==0)for(let e of enemies){
   if(!e.active||e.hp<=0)continue
   let diff=Math.atan2(e.x-player.x,player.z-e.z)-player.yaw
   let x=clamp(Math.atan2(sin(diff),cos(diff))*184,-181,181)
   diamond(x,19,4.5,e.active?enemyRed:'#baa494')
  }
  ctx.restore()
 }
 label(part?'HULL':'RAVEN  06',left,h-77,15,white,'left',true)
 label(Math.ceil(health),left+176,h-77,17,health<35?enemyRed:white,'right',true)
 for(let i=0;i<5;i++){
  rect(left+i*36,h-60,33,6,'#ffffff42');rect(left+i*36,h-60,33*clamp(health/20-i,0,1),6,health<35?enemyRed:aqua)
 }
 if(part==0)label('G   /   FRAG  × '+thrown,left,h-32,14,white,'left',true)
 if(part!=1){
  label(g.name,w-left,h-100,15,white,'right',true)
  label(String(a[0]).padStart(2,'0'),w-left-65,h-61,49,a[0]<7?orange:white,'right')
  label(a[1]==Infinity?'∞':a[1],w-left,h-55,23,white,'right',true)
  line(w-left-60,h-43,w-left-50,h-76,orange,2.4)
  for(let i=1;i<=g.cap;i++)rect(w-left-(g.cap-i+1)*165/g.cap,h-33,165/g.cap-.9,7,i<=a[0]?white:'#ffffff35')
 }else{
  label(Math.round(speed*3.6)+' KM/H',w-left,h-65,35,white,'right')
  rect(w-left-200,h-36,200,5,'#ffffff47');rect(w-left-200,h-36,200*speed/32,5,orange)
 }
 if(clock<radioEnd&&w>790){
  let y=part==1&&driver?h-174:h-104
  label('COMMAND',w/2,y,14,orange,'center',true)
  label(radio,w/2,y+22,16,white,'center')
 }
 const hint=part==0?'WASD   MOVE     /     RMB   AIM     /     LMB   FIRE     /     P   PAUSE':part==1?'W   DRIVE    /    A D   STEER    /    S   BRAKE    /    V   VIEW':'LMB   FIRE     /     RMB   AIM     /     R   RELOAD'
 if((clock<8||part==1||!locked)&&w>870)label(!locked&&part!=1?'DRAG TO LOOK    /    SPACE TO FIRE    /    P TO PAUSE':hint,w/2,h-32,13,white,'center',true)
 ctx.restore();ctx.restore()
 if(transition)rect(0,0,W,H,'rgba(3,6,8,'+clamp((1.49-transition)*.92,0,1)+')')
}

// The truck moves in a local frame. Road sections cycle beyond the fog.
function driveStart(){
 truck=attach(city,vehicle('truck',0x454948),0,0,0)
 objective='Reach the interchange'
 say('Take the underpass. Ram the striped barriers and dodge the wrecks.',6)
 const R=seeded(792)
 let row=0
 for(let at=35;at<650;at+=26+R()*12){
  let k=row++,lanes=[-5,0,5],open=[1,0,1,2,1,1,0,0,1,2,2,1,0,1,1,2,1,2,1,0,1][k]
  for(let i=0;i<3;i++){
   if(i==open||k%4==1&&R()<.46)continue
   let x=lanes[i]+R()*.5-.25
   let o=vehicle(k%3==0?'suv':'sedan',[0x6d3430,0x343d47,0x756a5c,0x848686][R()*4|0])
   attach(city,o,x,0,-at,(R()-.5)*.51)
   traffic.push({o,x,at,hit:0,soft:false})
  }
  if(k%3==2)for(let x of [-5.32,-2.66,0,2.66,5.32]){
   let o=barricade(city,x,-at-13.5,0,2.58)
   traffic.push({o,x,at:at+13.5,hit:0,soft:true})
  }
 }
}
function drive(dt){
 const throttle=keys.KeyW||keys.ArrowUp,brake=keys.KeyS||keys.ArrowDown
 const input=+(keys.KeyD||keys.ArrowRight||0)-(keys.KeyA||keys.ArrowLeft||0)
 speed=clamp(speed+(transition?-4:throttle?12:brake?-24:-4)*dt,0,32)
 distance+=dt*speed
 steer=mix(steer,input,exp(9,dt))
 carX=clamp(carX+steer*dt*Math.min(11.2,speed*.91),-6.04,6.04)
 let j=config.shake?shake:0
 truck.position.x=carX
 truck.rotation.set(.016*sin(distance*1.2)*speed*.031,-steer*.16,-steer*.053)
 for(let t of traffic){
  const z=distance-t.at;t.o.visible=z<15&&z> -130;t.o.position.z=z
  if(!t.o.visible)continue
  if(t.hit){
   t.hit+=dt;t.o.position.x+=dt*9*t.dir;t.o.rotation.y+=dt*3.4*t.dir
   t.o.rotation.z+=dt*(t.soft?6:2.5)
   t.o.position.y=Math.max(0,t.hit*(t.soft?12:6)-t.hit*t.hit*8)
   if(t.hit>1.5)t.o.visible=false
   continue
  }
  if(z>-(t.soft?3.35:5.11)&&z<1&&Math.abs(t.x-carX)<(t.soft?2.48:2.23)){
   t.hit=.01;t.dir=carX>t.x?-1:1
   shake=t.soft?.018:.067
   sound(t.soft?.42:1.22,.6,1491,68);sparks(t.x,.76,-3.09,12)
   if(!t.soft){wound(12.6);speed*=.61}
   else speed*=.968
  }
 }
 if(distance>120&&nextEnemy==0){nextEnemy++;say('Tunnel ahead. Keep moving, Six.')}
 if(distance>313&&nextEnemy==1){nextEnemy++;say('You’re through. Follow the highway east.')}
 if(distance>533&&nextEnemy==2){nextEnemy++;say('Contacts behind you. I’ll drive. Get on the turret.')}
 if(distance>=660)changeStage()
 camera.position.set(carX*.86,4.41+sin(distance*1.42)*.017,9.52)
 camera.rotation.set(-.226+(rand()-.5)*j,-steer*.062,steer*.017+j*(rand()-.5),'YXZ')
 camera.fov=65+speed*.287
 cockpit.c.visible=driver;truck.visible=!driver
 if(driver){
  cockpit.needle.rotation.z=2.12-speed*.132
  cockpit.wheel.rotation.z=-steer*.46
  camera.position.set(carX,2.09+sin(distance*1.54)*.023,-.58)
  camera.rotation.set(-.053+(rand()-.5)*j,-steer*.102,steer*.012+j*(rand()-.5),'YXZ')
  camera.fov=66+speed*.149
 }else if(speed>12&&rand()<dt*16){
   for(let s of [-1,1])puff(smokeMap,carX+s*1.14,.14,2.21,.44,0x586062,.273,V(s*.67,.9,1),true,1.742)
 }
 for(let t of traffic)if(t.hit&&driver&&t.o.position.z>-.62)t.o.visible=false
}
function pursuitStart(){
 distance=0;speed=23
 objective='Stop the pursuit'
 say('Hostile SUVs on our six. Use the heavy gun.',5)
 const deck=group(city,0,0,0)
 box(deck,0x444846,0,2.36,0,2.21,.3,5.78)
 for(let s of [-1,1]){
  box(deck,metal,s,2.667,-1.62,.091,.32,2.48)
  box(deck,steel,s,2.828,-1.64,.135,.034,2.52)
 }
 bake(deck)
}
function spawnTarget(x,air=false){
 let h=air?helicopter():{p:vehicle('suv',0x222829)}
 const max=air?1160:256
 attach(city,h.p,x,air?10:0,-61,air?0:pi)
 const e={...h,x,air,t:0,hp:max,max,fire:3.1,burst:0,fall:0,hit:0,offset:rand()*TAU}
 pursuers.push(e)
 if(air)boss=e
 else for(let s of [-1,1])sprite(h.p,glowMap,s*.665,.875,-2.37,1.67,1.22,0xffce85,.67)
}
function pursuit(dt){
 speed=24+sin(clock);distance-=dt*speed
 player.x=sin(clock*.72)*.9
 camera.position.set(player.x,3.318+sin(clock*8.26)*.031,0)
 city.children[0].position.x=player.x
 const waves=[[.5,-3.7],[3.6,3.6],[10.2,-.14],[16.25,-4.31],[19.51,4.31],[27.1,0]]
 if(nextEnemy<waves.length&&clock>waves[nextEnemy][0]){
  const lane=waves[nextEnemy][1]
  if(!pursuers.some(e=>e.hp>0&&Math.abs(e.x-lane)<2.71)){
   spawnTarget(lane);nextEnemy++
   if(nextEnemy==4)say('More vehicles coming up on both sides.')
  }
 }
 if(!boss&&nextEnemy==waves.length&&pursuers.every(e=>e.hp<=0)){
  spawnTarget(0,true);objective='Destroy the gunship';say('Gunship overhead! Shoot down its rockets and return fire.');health=Math.max(health,70)
 }
 for(let e of pursuers){
  const o=e.p,v=o.position;e.t+=dt
  if(e.air){e.rotor.rotation.y=clock*27;e.tail.rotation.x=clock*47}
  if(e.hp<=0){
   if(e.fall==0){blast(v.x,v.y+1,v.z,e.air?2:1);popup(e.air?'GUNSHIP DOWN':'VEHICLE DISABLED',1.23)}
   e.fall+=dt
   v.z-=dt*11.22;v.x+=dt*(e.x<0?-4.67:4.67)
   o.rotation.z+=dt*2.63;o.rotation.y+=dt*2.23
   v.y=e.air?Math.max(.62,v.y-9*dt*e.fall):Math.max(0,e.fall*(8-e.fall*7))
   if(e.fall<1.18&&rand()<.43)puff(smokeMap,...v.toArray(),2.09,0x121318,1.02,V(0,1,0),false)
   if(e.fall>2)o.visible=false
   if(e.air&&e.fall>1.53)changeStage()
   continue
  }
  let air=e.air
  v.x=e.x+sin(e.t*(air?.68:.91)+e.offset)*(air?8:.98)
  v.z=mix(-61,air?-28:-18-3.3*sin(e.t*.93+e.offset),1-Math.exp(-e.t*.67))
  if(air){
   v.y=8.48+sin(e.t*1.32)*2
   o.rotation.set(.087,-v.x*.027,-.15*cos(e.t*.68+e.offset))
  }else o.rotation.y=pi-cos(e.t*.91+e.offset)*.054
  if(e.hp<e.max*.38&&rand()<dt*6)puff(smokeMap,v.x,v.y+.92,v.z,1.28,0x3c3d3e,.85,V(0,2,0),false)
  e.fire-=dt
  if(air&&e.t>=1.9&&e.t>=(e.nextShot||0)){e.nextShot=e.t+4.38;launchRocket(v)}
  if(e.fire<=0){
   e.fire=++e.burst%3?.166:air?1.62:2.57
   let p=v.clone();p.z+=2;p.y+=air?-.862:1.732
   puff(flashMap,...p.toArray(),1.52,0xffc873,.124,V(),true,0)
   trace(p,V(player.x+rand()*2.5-1.25,2+rand(),-.9),true);shot(false,v.x*.15)
   if(e.burst%3==0)wound(air?4:5.25,v)
  }
 }
 rocketUpdate(dt)
 if(clock-lastHurt>4.4)health=Math.min(100,health+dt*4)
}

let rockets=[]
function launchRocket(position){
 let start=position.clone();start.y-=.5;start.x+=start.x>0?-2.5:2.5
 let p=group(city,...start.toArray())
 cyl(p,metal,0,0,0,.127,.726,pi/2)
 sprite(p,glowMap,0,0,.41,1.53,1.53,0xff7738)
 sprite(p,flashMap,0,0,.34,.86,.86)
 rockets.push({p,hp:1,t:0,start,rocket:true})
 sound(.27,1.14,156,1308);sound(.13,.327,892,812,'triangle')
 sound(.13,.327,892,812,'triangle',.33)
}
function rocketUpdate(dt){
 for(let i=rockets.length-1;i>=0;i--){
  let r=rockets[i],v=r.p.position
  r.t+=dt*(.43+level*.035)
  if(!r.hp||r.t>1||!boss.hp){
   if(r.hp&&boss.hp>0){blast(player.x,3.1,-2.24,.62);wound(19,boss.p.position)}
   r.p.removeFromParent()
   for(let m of r.p.children)if(m.isSprite)m.material.dispose()
   rockets.splice(i,1)
  }else{
   v.copy(r.start).lerp(V(player.x,3.15,-1.22),r.t);v.y+=sin(pi*r.t)*.65
   if(rand()<dt*22)puff(smokeMap,...v.toArray(),.452,0x5c5752,.48,V(0,0,-26),false,1.92)
  }
 }
}
