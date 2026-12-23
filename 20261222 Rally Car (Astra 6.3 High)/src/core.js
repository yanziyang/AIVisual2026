const T=THREE, $=id=>document.getElementById(id), V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const {sin,cos,tan,atan,atan2,sqrt,abs,min,max,pow,exp,PI,floor}=Math, TAU=2*PI
const sat=x=>max(0,min(1,x)), mix=(a,b,t)=>a+(b-a)*t, wrap=(x,m)=>x-m*floor(x/m)
function smooth(a,b,x){let t=sat((x-a)/(b-a));return t*t*(3-2*t)}
function rng(seed){return ()=>{seed=Math.imul(seed,1664525)+1013904223|0;return (seed>>>0)/4294967296}}
function surface(w,h=w){let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d',{willReadFrequently:false})}
function tex(ctx,color=true,repeat=false){
 const t=new T.CanvasTexture(ctx.canvas)
 if(color)t.colorSpace=T.SRGBColorSpace
 if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping
 t.anisotropy=4; return t
}
const renderer=new T.WebGLRenderer({canvas:$('view'),alpha:false,antialias:false,powerPreference:'high-performance'})
renderer.autoClear=false;renderer.info.autoReset=false
const world=new T.Scene(),car=new T.Scene(),cam=new T.PerspectiveCamera(54,16/9,.025,8)
const outside=new T.PerspectiveCamera(54,16/9,.12,165), mirrorCam=outside.clone()
const target=()=>new T.WebGLRenderTarget(4,4,{colorSpace:T.NoColorSpace})
const scenery=target(),puddle=target()
const U=value=>({value}), clockU=U(0),illum=U(.85),rainU=U(1),speedU=U(1),mirrorM=U(new T.Matrix4()),lens=U(new T.Vector2())
const put=(p,obj,x=0,y=0,z=0)=>{p.add(obj);obj.position.set(x,y,z);return obj}
const group=(p,...args)=>put(p,new T.Group(),...args)
const mesh=(p,g,m,...args)=>put(p,new T.Mesh(g,m),...args)
const basic=(color,attrs={})=>new T.MeshBasicMaterial({color,...attrs})
const mat=(color,gloss=25,shine=0x1a1c1f,attrs={})=>new T.MeshPhongMaterial({color,shininess:gloss,specular:shine,...attrs})
const box=(p,m,x,y,z,w,h,d)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z)
function rounded(p,m,x,y,z,w,h,d,r=.01,n=3){
 let g=new T.BoxGeometry(w,h,d,n*2+1,n*2+1,n*2+1),pos=g.attributes.position,normal=g.attributes.normal
 const half=V(w,h,d).multiplyScalar(.5);r=min(half.x,half.y,half.z,r);half.addScalar(-r)
 for(let i=0;i<pos.count;i++){
  let v=V().fromBufferAttribute(pos,i),a=v.clone()
  for(const k of ['x','y','z']){let s=Math.sign(v[k]),t=abs(v[k])/(half[k]+r);v[k]=s*(half[k]+t*r);a[k]=s*half[k]}
  let b=v.sub(a).normalize();a.addScaledVector(b,r);pos.setXYZ(i,a.x,a.y,a.z);normal.setXYZ(i,b.x,b.y,b.z)
 }
 return mesh(p,g,m,x,y,z)
}
function sphere(p,m,x,y,z,a,b=a,c=a,n=28){let o=mesh(p,new T.SphereGeometry(1,n,Math.round(n*.66)),m,x,y,z);o.scale.set(a,b,c);return o}
const yAxis=V(0,1,0)
function rod(p,m,a,b,r,rb=r,n=12){
 let d=b.clone().sub(a),o=mesh(p,new T.CylinderGeometry(rb,r,d.length(),n),m)
 o.position.lerpVectors(a,b,.5);o.quaternion.setFromUnitVectors(yAxis,d.normalize());return o
}
function tube(p,m,points,r,n=8,steps=0,closed=false){
 let curve=new T.CatmullRomCurve3(points,closed)
 return mesh(p,new T.TubeGeometry(curve,steps||max(8,points.length*3),r,n,closed),m)
}
function ring(p,m,x,y,z,a,r,n=48){return mesh(p,new T.TorusGeometry(a,r,12,n),m,x,y,z)}
function sheet(w,h,fn,flip=false){
 const g=new T.PlaneGeometry(1,1,w,h),p=g.attributes.position,uv=g.attributes.uv
 for(let i=0;i<p.count;i++){let u=uv.getX(i),v=uv.getY(i);let a=fn(flip?1-u:u,v);p.setXYZ(i,a.x,a.y,a.z)}
 g.computeVertexNormals();return g
}
function panel(p,m,points,depth,bevel=.0015){
 const shape=new T.Shape(points.map(([x,y])=>new T.Vector2(x,y)))
 return mesh(p,new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel}),m)
}
// The open road repeats in the longitudinal coordinate. The ends have matching
// position, tangent, banking, surface heights, scenery and vehicle velocity.
const L=720,A=TAU/L
function centre(s){let a=s*A;return 11.4*sin(4*a)+6.5*sin(6*a+1.45)+3.65*sin(9*a+3.3)+1.75*sin(12*a+.4)+.48*sin(18*a+1.1)}
function grade(s){let a=s*A;return 2.6*sin(2*a)+1.12*sin(5*a+.1)+.34*sin(9*a+2.8)+.105*sin(16*a+1.2)}
const slope=s=>(centre(s+.2)-centre(s-.2))*2.5, angle=s=>atan(slope(s))
const bend=s=>(angle(s+2)-angle(s-2))*.25/sqrt(1+slope(s)**2)
const bank=s=>-.037*sat(18*abs(bend(s)))*Math.sign(bend(s))
const halfRoad=s=>2.67+.17*sin(A*s*7)+.085*cos(A*s*23)
function onRoad(s,x=0,h=0){
 const a=angle(s)
 return V(centre(s)+cos(a)*x,grade(s)+bank(s)*x+h,-s+sin(a)*x)
}
function sideHeight(s,x){
 let d=max(0,abs(x)-halfRoad(s)),t=A*s,k=Math.sign(x)
 return -.08*smooth(0,.5,d)+smooth(.3,4,d)*(.64+.42*sin(9*t+k*2)+.2*sin(17*t+k)+.19*sin(27*t+x))+
 max(0,d-3)*(.14+.27*sin(4*t+2*k))+.09*smooth(.2,1.4,d)*sin(92*t+3*x)
}
function rough(s,x){
 let a=s*A
 return .005*sin(131*a+2*x)+.0026*sin(293*a-x)+.0021*sin(451*a+4*x)+.003*sin(70*a+1.2*x)
 +.021*pow(max(0,cos(41*a+.66*x)),16)*sin(a*16+x)
}
const route=[],ds=.25
for(let i=0;i<L/ds;i++){
 let s=i*ds,c=0
 for(let j=-4;j<=20;j+=2)c+=abs(bend(s+j))/13
 route.push({s,v:min(34.5,12.8+23*exp(-40*c)),d:sqrt(1+slope(s)**2)*ds})
}
const at=i=>route[wrap(i,route.length)]
for(let i=route.length*2;i>=-route.length;i--)at(i).v=min(at(i).v,sqrt(at(i+1).v**2+2*at(i).d*8.2))
for(let i=-route.length;i<route.length*2;i++)at(i).v=min(at(i).v,sqrt(at(i-1).v**2+2*at(i).d*5.4))
let duration=0,distance=0
for(const r of route){r.time=duration;r.dist=distance;duration+=r.d/r.v;distance+=r.d}
// Integrate four damped suspension corners at a fixed rate. Cache one lap so
// seeking and slow motion never change the motion of the seat or the lens.
const hz=240, frames=Math.round(duration*hz),poses=[],springs=[0,1,2,3].map(()=>({y:0,v:0}))
let ri=0,g=4,steer=0,neck=0,roll=0,lastShift=-2
for(let i=-frames;i<frames;i++){
 let now=i*duration/frames,t=wrap(i,frames)*duration/frames
 if(t<route[ri].time)ri=0
 while(ri<route.length-1&&route[ri+1].time<=t)ri++
 let r=route[ri],f=(t-r.time)*r.v/r.d,s=r.s+ds*f,sp=mix(r.v,at(ri+1).v,f)
 let k=bend(s+3),turn=bend(s+8),acc=(at(ri+4).v-at(ri-4).v)*sp/(8*r.d)
 let lateral=k*sp*sp,off=.64*Math.tanh(34*k)-.36*Math.tanh(bend(s+19)*32)
 let side=(angle(s+2)-angle(s-2))*.25
 let pitch=atan((grade(s+1.5)-grade(s-1.5))/(3*sqrt(1+slope(s)**2)))
 for(let j=0;j<4;j++){
  let a=springs[j],h=rough(s+(j<2?1.24:-1.24),off+(j%2?.76:-.76))
  a.v+=((h-a.y)*1720-47*a.v)/hz;a.y+=a.v/hz
 }
 const [fl,fr,bl,br]=springs.map(a=>a.y)
 let targetSteer=-1.05*Math.tanh(24*k)-.11*sin(6*now)*min(1,abs(k)*60)-.035*sin(15*now)
 steer+=(targetSteer-steer)*10/hz
 neck+=(-.095-.32*Math.tanh(24*turn)+.043*sin(now*2.4)-neck)*7/hz
 roll+=(.025*Math.tanh(lateral*.085)-roll)*6/hz
 if(now-lastShift>.34){
  if(g<5&&sp>[0,11,16,21.9,28.3][g]){g++;lastShift=now}
  else if(g>2&&sp<[0,0,8,14.9,19.8,25.6][g]){g--;lastShift=now}
 }
 if(i>=0)poses.push({s,sp,off,acc,lateral,steer,neck,g,shift:now-lastShift,roll,
  pitch:pitch+(fl+fr-bl-br)*.24+.0017*acc,heave:(fl+fr+bl+br)*.25,
  yaw:-angle(s)-.063*Math.tanh(19*side)+.004*sin(now*4.7),
  bank:bank(s)+roll+(fr+br-fl-bl)*.4,
  shock:(springs[0].v+springs[1].v)*.5,rpm:sp*[0,490,416,324,253,204][g]-max(0,1-(now-lastShift)*9)*470})
}
function pose(t){return poses[floor(wrap(t,duration)/duration*frames)%frames]}
const carQ=new T.Quaternion(),carPos=V()
let viewIndex=0,wire=false,time=0,playing=true,rate=1
function cameraRig(q,t){
 const wobble=.00085*sin(116*t)+q.shock*.007
 carQ.setFromEuler(new T.Euler(q.pitch,q.yaw,q.bank,'YXZ'))
 carPos.copy(onRoad(q.s,q.off,q.heave))
 cam.up.set(0,1,0)
 let yaw=.142,pitch=-.137,fov=54
 if(viewIndex===0)cam.position.set(.115,1.20,.57)
 if(viewIndex===1){cam.position.set(.315,1.158,.21);yaw=1.13;pitch=-.098;fov=44}
 if(viewIndex===2){cam.position.set(-.307,1.146,.042);yaw=-.078;pitch=-.113;fov=62}
 cam.position.x+=.002*sin(23*t)+q.roll*.14;cam.position.y+=wobble
 cam.rotation.set(pitch+wobble*1.7,yaw+sin(t*17)*.001+.002*sin(30*t),wobble+.002*sin(t*8),'YXZ')
 cam.fov=fov+max(0,1.7-cam.aspect)*21;cam.updateProjectionMatrix();cam.updateMatrixWorld(true)
 outside.position.copy(cam.position).applyQuaternion(carQ).add(carPos)
 outside.quaternion.copy(carQ).multiply(cam.quaternion)
 outside.aspect=cam.aspect;outside.fov=cam.fov;outside.updateProjectionMatrix();outside.updateMatrixWorld(true)
 mirrorCam.copy(outside)
 const normal=V(0,1,0).applyEuler(new T.Euler(q.pitch-q.acc*.0017,q.yaw,q.bank-q.roll,'YXZ'))
 const forward=outside.getWorldDirection(V()).reflect(normal)
 mirrorCam.position.addScaledVector(normal,-2*outside.position.clone().sub(carPos).dot(normal))
 mirrorCam.up.copy(V(0,1,0).applyQuaternion(outside.quaternion)).reflect(normal).negate()
 mirrorCam.lookAt(mirrorCam.position.clone().add(forward));mirrorCam.updateMatrixWorld(true)
 mirrorM.value.multiplyMatrices(mirrorCam.projectionMatrix,mirrorCam.matrixWorldInverse)
 lens.value.set(cam.projectionMatrix.elements[0],cam.projectionMatrix.elements[5])
}
