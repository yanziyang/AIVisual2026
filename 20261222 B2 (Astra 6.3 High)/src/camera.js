const profile=edge.map(([x,d])=>[x,3.14,10-d]);
const perimeter=[...profile.slice(1).reverse().map(([x,y,z])=>[-x,y,z]),...profile,[0,3.04,10],[-span,3.24,10-front(span)]];
let focus=V(),eye=V(),inspect=null,viewW=1280,viewH=720;
const projectV=V();
function project(p){
 let v=projectV.fromArray(p).applyMatrix4(plane.matrixWorld).project(camera);
 return [(v.x*.5+.5)*viewW,(.5-v.y*.5)*viewH,v.z]
}
function moveCamera(t,lift,spread,dist){
 let fov=36,offset=[.5,.5],fit=0,bank=0;
 function shot(pos,look,f=36,sx=.5,sy=.5,width=0){
  eye.set(...pos);focus.set(...look);fov=f;offset=[sx,sy];fit=width
 }
 function orbit(a,h,r,look,...opts){
  shot([look[0]+sin(a*rad)*r,look[1]+h,look[2]+cos(a*rad)*r],look,...opts)
 }
 if(t<1.82){
  let u=t/1.82;orbit(-30+17*u,13.7-5*u,42,[0,3,-.52],36,.5,.502,.906)
 }else if(t<4.49){
  let u=ramp(2.77,5.62,t);
  orbit(-35*u,65-44*u,.06+u*42,[0,1,0],36,.505-.106*ramp(3.49,4.18,t),.559,.729-.077*ramp(3.49,4.18,t))
 }else if(t<7.63){
  let u=(t-4.49)/3.14;
  orbit(-27-26*u,6.27+7.4*u,21+10*u,[0,2.63,2.1-3.88*u],38,.43,.54)
 }else if(t<10.49){
  let u=(t-7.63)/2.86,v=ramp(9.45,10.74,t);
  orbit(-83-61*u,5.14+1.84*v,5.29-u*1.36+v*3.3,[0,3.88,6.09-v*1.08],35,.432,.522)
 }else if(t<13.64){
  let u=(t-10.49)/3.15;orbit(-141+66*u,11.76-4.32*u,8.75,[0,3.12,-.731],34,.426,.531)
 }else if(t<18.42){
  let u=(t-13.64)/4.78,v=ramp(15.17,17.65,t);
  orbit(-58-55*u,6.81+2.21*sin(PI*u),8.94+2.47*sin(PI*u),[mix(-4.68,4.503,v),3.32,.212],35,.399,.53)
 }else if(t<21.22){
  let u=(t-18.42)/2.8;orbit(49-u*18,9.46+9.49*u,13.05+19.9*u,[11.38*(1-u),3.44,-.48],36,.424,.537)
 }else if(t<28.72){
  let u=(t-21.22)/7.5;
  orbit(35-72*u,24-11.76*u,43.13,[0,3,0],36,.392+.108*ramp(28.08,28.7,t),.586,.697+.201*ramp(28.08,28.78,t))
 }else if(t<34.86){
  let u=(t-28.72)/6.14;
  orbit(-37+42*u,20.7+5.35*spread,97.1,[0,3+12.33*spread,0],35,.5-.131*spread,.504,.883-.278*spread)
 }else if(t<39.23){
  let u=(t-34.86)/4.37;
  orbit(-11+43*u,6.05-u*4.93,45,[0,3,0],36,.5,.53,.9-.043*u)
 }else if(t<41.993){
  // Fixed runway camera. Track the aircraft until it crosses the lens.
  let z=.5*8.91*(41.997-34)**2-dist;
  shot([-2.76,.83,z],[0,3.15+lift,0],41,.5,.499+.078*ramp(40.75,41.96,t))
 }else{
  let u=t-41.993,z=.5*8.91*(41.997-34)**2-dist;
  shot([-2.76,.83,z],[0,3.2+lift,0],41-26*ramp(42.18,44.96,t),.50+.101*ramp(42.4,44.88,t),.57-.198*ramp(42.23,44.86,t));
 }
 if(inspect){
  let {a,b,r,look}=inspect;
  orbit(a,Math.sin(b)*r,Math.cos(b)*r,look,36)
 }
 if(!inspect)fov+=43*gauss((t-41.988)/.207);
 camera.position.copy(eye);camera.up.set(0,1,0);camera.lookAt(focus);camera.rotateZ(bank);
 camera.aspect=viewW/viewH;
 camera.fov=2*Math.atan(Math.tan(.5*fov*rad)*max(1,(16/9)/camera.aspect))/rad;
 camera.updateProjectionMatrix();camera.updateMatrixWorld();plane.updateMatrixWorld();
 let m=camera.projectionMatrix.elements;
 if(fit){
  let a=perimeter.map(p=>V(...p).addScaledVector(up,12.5*spread).applyMatrix4(plane.matrixWorld).project(camera)),xs=a.map(v=>v.x),ys=a.map(v=>v.y);
  let scale=2*fit/(max(...xs)-min(...xs));
  if(spread>0)scale=min(scale,1.43/(max(...ys)-min(...ys)+24.94*spread*m[5]/eye.distanceTo(focus)));
  m[0]*=scale;m[5]*=scale;
  m[8]+=(max(...xs)+min(...xs))*.5*scale;
  m[9]+=(max(...ys)+min(...ys))*.5*scale
 }
 m[8]+=1-offset[0]*2;m[9]+=offset[1]*2-1;
 camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
let lastShadow;
function film(t){
 let spread=ramp(28.85,30.45,t)*(1-ramp(33.23,34.61,t)),dist=.5*8.91*max(0,t-34)**2;
 rollU.value=.5*8.91*max(0,min(t,40.64)-34)**2+59.16*max(0,t-40.64)*exp(-.063*max(0,t-40.64));
 let pitch=rad*10.4*ramp(40.14,41.61,t);
 let rise=max(0,t-40.64),lift=rise<1.24?4.59*rise*rise:7.057+11.38*(rise-1.24);
 plane.rotation.order='YXZ';plane.rotation.set(-pitch,0,-rad*16*ramp(42.23,44.92,t),'YXZ');
 plane.position.y=lift+1.69*sin(pitch);
 drawPlane(t<1.82?28:t,spread);
 moveCamera(t,lift,spread,dist);weather(t,dist,lift,spread);
 const key=t<1.82||t>26.5&&t<28.84?'complete':t>1.82&&t<3.7?'bare':t>30.46&&t<33.22?'layers':t>35.49&&t<40.14?'rolling':t;
 renderer.shadowMap.needsUpdate=lastShadow!==key;lastShadow=key;
 renderer.render(scene,camera);
 return spread
}

