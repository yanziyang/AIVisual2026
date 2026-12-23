const skiff=new T.Group();scene.add(skiff)
function boat(){
 const curve=(d,side,top)=>P(side*(.695-.052*d*d)*(top?1:.78),top?.4+.024*d*d:.058,d)
 for(let i=0;i<24;i++){
  let d=-2.6+i*.25,u=d+.25
  for(let side of [-1,1]){
   let a=curve(d,side,1),b=curve(u,side,1)
   quad(a,b,curve(u,side,0),curve(d,side,0),0x915534)
   stick(a,b,.061,.062,0x643922,7)
   if(i%4===0)stick(a,curve(d,side,0),.04,.04,dark,6)
  }
  quad(curve(d,-1,0),curve(d,1,0),curve(u,1,0),curve(u,-1,0),C(0x915a30,r(.78,1.09)))
  if(d>2.12||i===14)quad(curve(d,-1,1),curve(d,1,1),curve(u,1,1),curve(u,-1,1),C(0xbe8150,r(.84,1.07)))
 }
 for(let i=0;i<6;i++){
  let y=.595+i*.019
  for(let j=0;j<22;j++){
   let t=j*tau/22,u=(j+1)*tau/22
   stick(P(.17*cos(t),y+.019*cos(2*t),2.63+.16*sin(t)),P(.17*cos(u),y+.019*cos(2*u),2.63+.16*sin(u)),.019,.019,0xc39252,4)
  }
 }
 stick(P(.02,.65,3.1),P(.02,.94,3.1),.063,.056,0x7a4024,7,true)
 for(let i=0;i<5;i++)stick(P(.02,.73+i*.024,3.1),P(.02,.753+i*.024,3.1),.083,.085,0xd29a54,10)
 flush(skiff)
}
boat()
const paddle=new T.Group();skiff.add(paddle)
stick(v(0,0,0),v(1.52,-1.09,-1.21),.04,.049,timber,8,true)
stick(v(1.5,-1.08,-1.18),v(2.06,-1.47,-1.66),.088,.145,0xb17644,7,true)
flush(paddle)
const motes=new T.Group();scene.add(motes)
for(let i=0;i<868;i++){
 let d=r(-6,65)
 card(P(river(d)+r(-6,6),r(0,8),d),r(.051,.128),r(.048,.099),14,pick([0xffefef,0xffb8c3,0xffffff]),0,r(-PI,PI))
}
for(let i=0;i<590;i++){
 let d=r(85,175)
 card(P(route(d)+r(-5,5),ground(d)+r(0,8),d),.098,.067,14,0xffffff,0,r(-PI,PI))
}
const petalMat=shader(solid.vertexShader.replace('a+=kind.y*u+kind.z*w;',`
 float off=a.x*8.+a.z*23.;
 float k=a.z < -85.? .47+3.3*(1.-smoothstep(86.,117.,-a.z)):0.;
 a.y=k+mod(a.y-k-time*(.29+.115*sin(off)),8.);
 a.x+=sin(time*1.23+off)*.52;
 a.z+=sin(time*.44+off)*1.3;
 float rot=time*1.83+off;
 if(length(cameraPosition-a)<.72) a.y=-1.;
 a+=(kind.y*cos(rot)-kind.z*sin(rot))*u+(kind.z*cos(rot)+kind.y*sin(rot))*w*cos(time*3.+off);
`),solid.fragmentShader.replace('c*=tint;', 'c*=vec3(1.12,1.0,1.0);'))
flush(motes,petalMat)
const duration=172, track=[[0,0],[12,10],[37,46],[48,57],[54,60],[59,64],[74,81],[79,85],[86,89],[113,119],[121,127],[144,150],[153,156],[162,157],[172,157.26]]
function travel(t){
 let i=1;while(i<track.length-1&&track[i][0]<t)i++
 let [a,b]=track[i-1],[x,y]=track[i],p=track[max(0,i-2)],q=track[min(i+1,track.length-1)],u=sat((t-a)/(x-a))
 return mix(b,y,u*u*(3-2*u))+(x-a)*u*(1-u)*((1-u)*(y-p[1])/(x-p[0])-u*(q[1]-b)/(q[0]-a))
}
// A small flock passes over the valley as the view rises.
const flock=[]
for(let i=0;i<11;i++){
 const bird=new T.Group()
 for(let side of [-1,1]){
   let wing=new T.Group()
   tri(v(),v(.21*side,.1,.075),v(.46*side,.09,-.06),0x393b3e)
   tri(v(.2*side,.1,.075),v(.46*side,.09,-.06),v(.86*side,.02,.19),0x393b3e)
   flush(wing);bird.add(wing)
 }
 life.add(bird);flock.push(bird)
}
let yaw=0,pitch=0
function frame(t){
 const d=travel(t),walk=step(55.6,59.42,d),land=ground(d),boatD=min(d,55.86)
 let x=route(d),bob=sin(t*1.72)*.038,bridge=d>119&&d<127?.09+.39*sin((d-119)*PI/8):0
 skiff.position.copy(P(route(boatD),bob*.63,boatD));skiff.rotation.y=-Math.atan((route(boatD+3.4)-route(boatD))/3.4);skiff.rotation.z=.019*sin(t*1.49)
 skiff.visible=d<68
 paddle.position.set(.21,1.016+.22*sin(t*2),-.12)
 paddle.rotation.set(.13*cos(t*2),.46*sin(t*2+.9),.14*sin(t*2+.7))
 const shore=step(55,57.7,d)*step(59.82,58,d),footstep=.034*sin(d*9.05)*step(156.7,153,d)
 let height=mix(1.495+bob,1.63+max(.1,land)+bridge+footstep,walk)+.35*shore
 cam.position.copy(P(x+.043*sin(d*4.525)*walk+shore*.62,height,d))
 let ahead=mix(7.2,2.24,step(53,65,d)*step(87,81,d)),look=(route(d+ahead)-x)/ahead
 const sway=.079*sin(.345*t)*step(49,40,d)+.22*sin(.28*t)*step(82,94,d)*step(151,141,t)
 let down=-.07+.305*step(61,72,d)*step(84,75,d)-.07*step(53,58,d)*step(64,59,d)-.187*step(82,90,d)*step(119,106,d)+.7*step(155,169,t)
 cam.rotation.order='YXZ';cam.rotation.set(down+pitch+.012*sin(t*.83),-Math.atan(look)-sway+yaw,.008*sin(1.2*t))
 cam.fov=60+5*step(76,85,d)*step(106,91,d)+min(19,max(0,(1.32-cam.aspect)*23))
 U.cave.value=step(62.5,70,d)*step(85,80,d)
 U.flash.value=step(80,84,d)*step(89,84,d);U.evening.value=step(115,162,t)
 for(let animate of actors)animate(t,d)
 flock.forEach((bird,i)=>{
   let u=t<124?t-85:t-163
   bird.position.copy(P(u*2.43+1.92*i-6,15+1.55*sin(2*i)+.21*u+(t<124?0:4),t<124?131-i*.93:192-i*.72))
   bird.children[0].rotation.z=.52*sin(i+t*5)
   bird.children[1].rotation.z=-.52*sin(i+t*5)
 })
 draw(t,d)
}
