const duration=20,hz=480,frames=duration*hz,poses=[],route=[]
let total=0,distance=0
for(let j=0;j<3600;j++){
 let s=j*.1,ds=.1*sqrt(1+slope(s)**2),v=13+13*exp(-22*abs(bend(s+4)))
 route.push({s,t:total,d:distance,v});distance+=ds;total+=ds/v
}
const samplePath=t=>{
 t=wrap(t,duration)*total/duration
 let lo=0,hi=route.length
 while(hi-lo>1){let i=(lo+hi)>>1;if(route[i].t>t)hi=i;else lo=i}
 let a=route[lo],b=route[hi]||{t:total,s:L,v:route[0].v,d:distance},r=(t-a.t)/(b.t-a.t)
 return {s:mix(a.s,b.s,r),d:mix(a.d,b.d,r),sp:mix(a.v,b.v,r)*total/duration}
}
let springs=[{y:0,v:0},{y:0,v:0}],lean=0,neck=0,heave=0,shift=-1,g=3,sp=16
for(let i=-frames;i<frames;i++){
 const t=i/hz,q=samplePath(t),s=q.s,sl=sqrt(1+slope(s)**2),k=bend(s),turn=bend(s+6)
 let prev=sp;sp+=(q.sp-sp)*5/hz
 const acc=(sp-prev)*hz,off=.32*sin(A*s*4+.7)
 const pitch=atan((grade(s+.6)-grade(s-.6))/(1.2*sl))
 for(let j=0;j<2;j++){
  const a=springs[j],z=s+(j?-.72:.72)/sl
  a.h=rough(z,off)+(grade(z)-grade(s))*.3-(j?-.72:.72)*tan(pitch)*.3
  a.v+=((a.h-a.y)*1480-37*a.v)/hz;a.y+=a.v/hz
 }
 let [f,b]=springs,shock=(f.v+b.v)*.5
 lean+=(.46*Math.tanh(bend(s+1)*sp*sp/10)-lean)*9/hz
 neck+=(-.48*Math.tanh(turn*30)-.11*sin(3.455752*t)-neck)*8/hz
 heave+=((f.y+b.y)*.5-heave)*14/hz
 if(t-shift>.42){
 if(g<5&&sp>[0,10,15,20.8,24][g]){g++;shift=t}
 if(g>2&&sp<[0,0,8,13,18.5,22][g]){g--;shift=t}
 }
 if(i>=0)poses.push({...q,sp,off,acc,lean,shock,neck,heave,g,shift:t-shift,
 rpm:sp*[0,700,453,344,277,239][g]-max(0,1-(t-shift)*10)*490,
 pitch,yaw:-angle(s)-.022*cos(A*s*4),steer:-1.65*k+.013*sin(12.25*t)+.012*sin(t*6.9),
 rise:(f.y+b.y)*.5+.005*sin(7.854*t),tilt:(f.y-b.y)*.684+.002*acc,
 front:f.h-f.y,rear:b.h-b.y})
}
const pose=t=>poses[floor(wrap(t,duration)*hz)%frames]
const flatCam=new T.Camera(),ground=new T.Matrix4(),carQ=new T.Quaternion(),carPos=V()
const key=put(car,new T.DirectionalLight(0xffe2b6,2.95),-3,4,5)
const fill=put(car,new T.HemisphereLight(0xcfdeff,0xb69b88,1.34))
const rim=put(car,new T.DirectionalLight(0xd9efff,1.4),4,2,-3)
let viewIndex=0,wire=false,time=0,playing=true,rate=1
function animate(q,t){
 carQ.setFromEuler(new T.Euler(q.pitch,q.yaw,bank(q.s),'YXZ'));carPos.copy(onRoad(q.s,q.off))
 ground.compose(carPos,carQ,V(1,1,1));terrainMat.uniforms.localRoad.value.copy(ground).invert()
 lookQ.value.setFromMatrix4(ground)
 bike.position.y=q.rise+.025*(1-cos(q.lean))
 bike.rotation.set(q.tilt,0,-q.lean,'ZXY')
 fork.rotation.y=q.steer
 fslide.position.y=q.front;fslide.position.z=q.front*.41
 rear.position.y=q.rear
 fWheel.rotation.x=-q.d/.352;rWheel.rotation.x=-q.d/.338*1.017
 const crouch=.045+.044*sin(1.57*t+.5)+.022*sin(3.14*t)+q.heave-q.rise
 body.position.set(-q.lean*.134,.995+crouch,.085-.18*crouch)
 body.rotation.set(-.32+.11*sin(1.88496*t)+q.acc*.004,q.neck*.19,q.lean*.42,'ZXY')
 head.position.copy(V(0,.612,-.148).applyQuaternion(body.quaternion).add(body.position))
 head.rotation.set(-.065+.048*sin(t*4.397)-.023*q.shock,q.neck,.64*q.lean-.112*q.neck,'ZXY')
 fork.updateWorldMatrix(true,true)
 for(let {up,low,s,glove} of arms){
  let a=V(s*.202,.403,-.099).applyQuaternion(body.quaternion).add(body.position)
  let b=V(0,.014,.023).add(glove.position).add(steer.position).applyQuaternion(fork.quaternion).add(fork.position)
  let dir=b.clone().sub(a),l=dir.length();dir.normalize()
  let perpendicular=V(s*.76,-.49,.54);perpendicular.addScaledVector(dir,-perpendicular.dot(dir)).normalize()
  let e=a.clone().lerp(b,.52).addScaledVector(perpendicular,sqrt(max(.006,.314**2-l*l*.25)))
  fit(up,a,e);fit(low,e,b)
 }
 for(let {s,thigh,shin} of legs){
  let hip=body.position.clone().add(V(.105*s,0,0)),ankle=V(s*.172,.536,.059)
  const knee=V(s*.209,.791+crouch*.67,-.193+crouch*.32)
  fit(thigh,hip,knee);fit(shin,knee,ankle)
 }
 illum.value=.75+.22*sin(.382*q.s)+.116*sin(1.41*q.s+.8)
 key.position.copy(V(-3,4,5).applyQuaternion(carQ.clone().invert()));key.intensity=1.8+illum.value*1.7
 fill.intensity=.96+.59*illum.value
 car.updateMatrixWorld(true)
}
const headPos=(x,y,z)=>head.localToWorld(V(x,y,z))
const focus=U(2),cameraMotion=U(new T.Matrix4()),depth=U(null)
let shot=1
function cameraRig(q,t,v){
 shot=v||(t<4.5?1:t<8?2:t<12?3:t<14?6:t<17.5?4:5)
 let target=V(),pos=V(),fov=41.5,banking=q.lean*.08
 if(shot===1){
  let a=v?1.05+.74*sin(.628*t+.3):1.18-.83*smooth(0,4.95,t)
  pos.set(3.23*sin(a),.683+.237*cos(1.3*t),-3.23*cos(a));target.set(.04+q.lean*.53,.93,-.086)
 }
 if(shot===2){
  let a=v?.52*sin(1.57*t):.91-.385*(t-4.5)
  pos.copy(headPos(.04,.014,0)).add(V(sin(a)*.712,.014+.069*cos(1.57*t),-cos(a)*.712))
  target.copy(headPos(.008,-.004,-.106));fov=37
 }
 if(shot===3){
  pos.copy(headPos(0,.008,.332));pos.x*=.78
  target.set(pos.x+q.neck*(-.7),pos.y-.544,-1.68)
  banking=-q.lean*.51;fov=79
 }
 if(shot===4){
  let a=v?.52*sin(1.57*t):.93-.37*(t-14)
  pos.set(sin(a)*3.82,1.01+.53*cos(1.89*t),cos(a)*3.82)
  target.set(q.lean*.52,.89,-.07);fov=36
 }
 if(shot===5){
  let a=v?-.74+.4*sin(t):-.24-.49*(t-17.5)
  pos.set(3.35*sin(a),.61+.25*sin(t*1.31),-3.35*cos(a))
  target.set(q.lean*.61,.912,-.102);fov=39.5
 }
 if(shot===6){
  pos.set(-1.12,.265,-1.48+.34*sin(2.2*t));target.copy(fWheel.getWorldPosition(V())).add(V(0,.075,.129));fov=44
 }
 const shake=.0032*sin(t*53)+q.heave*.52+q.shock*.004
 cam.position.copy(pos);cam.position.y+=shake*(shot===2?.29:1)
 cam.up.set(0,1,0);cam.lookAt(target);cam.rotateZ(banking+shake*.22)
 body.visible=shot!==3;for(let arm of arms)arm.up.visible=shot!==3;cam.fov=fov+max(0,1.69-cam.aspect)*19;cam.updateProjectionMatrix();cam.updateMatrixWorld()
 focus.value=pos.distanceTo(target)
 head.visible=shot!==3
 outside.position.copy(cam.position).applyMatrix4(ground)
 outside.quaternion.copy(carQ).multiply(cam.quaternion)
 outside.aspect=cam.aspect;outside.fov=cam.fov;outside.updateProjectionMatrix();outside.updateMatrixWorld(true)
 mirrorCam.copy(outside)
 let normal=V(0,1,0).applyQuaternion(carQ)
 mirrorCam.position.addScaledVector(normal,-2*cam.position.y)
 mirrorCam.up.copy(V(0,1,0).applyQuaternion(outside.quaternion)).reflect(normal).negate()
 mirrorCam.lookAt(mirrorCam.position.clone().add(outside.getWorldDirection(V()).reflect(normal)))
 mirrorCam.updateMatrixWorld(true)
 mirrorM.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse)
 probe.position.copy(headPos(0,.013,-.174)).applyMatrix4(ground)
 const slide=V(0,0,-q.sp*(shot===3?.005:.011)).applyQuaternion(carQ)
 let matrix=new T.Matrix4().multiplyMatrices(outside.projectionMatrix,outside.matrixWorldInverse)
 cameraMotion.value.copy(matrix).multiply(new T.Matrix4().makeTranslation(...slide)).multiply(matrix.clone().invert())
}

