import {atmosphere} from './air.mjs'
import {T,N,R,device,fs} from './base.mjs'
import {scene,build,meshes,stagP,H,sm,cl,mix,lerp,norm,cross,mul,add,sub,len,up} from './land.mjs'
import {makeWorld,pipeline} from './shade.mjs'
import {spawn,spawnSync} from 'node:child_process'
import {once} from 'node:events'
const args=process.argv.slice(2)
const w=+(args.shift()||768),h=w*9/16,full=w>=1920
const film=args[0]==='movie'
const S=full?3072:1792
const rt=(w,h,mips=false,samples=0)=>new T.RenderTarget(w,h,{type:T.HalfFloatType,generateMipmaps:mips,minFilter:mips?T.LinearMipmapLinearFilter:T.LinearFilter,samples})
const shadow=rt(S,S),world=rt(w,h,false,full?4:0),mirror=rt(w/2,h/2),light=rt(w,h,true),out=new T.RenderTarget(w,h)
const atl=new T.DataTexture(new Uint8Array(fs.readFileSync('maps/atlas.raw')),4096,4096)
atl.magFilter=T.LinearFilter;atl.minFilter=T.LinearMipmapLinearFilter;atl.generateMipmaps=true;atl.needsUpdate=true
const u3=()=>N.uniform(new T.Vector3()),u4=()=>N.uniform(new T.Vector4())
const U={sun:u4(),state:u4(),eye:u3(),F:u3(),X:u3(),Y:u3(),M:N.uniform(new T.Matrix4()),info:u4(),atlas:N.texture(atl),shadow:N.texture(shadow.texture),world:N.texture(world.texture),mirror:N.texture(mirror.texture),light:N.texture(light.texture)}
const [depth,draw]=makeWorld(U),[air,grade]=pipeline(U)
for(let m of [depth,draw,air.material,grade.material]){m.blending=T.NoBlending;m.transparent=false;m.premultipliedAlpha=false}
const camera=new T.PerspectiveCamera(50,w/h,.046,3400),mirrorCam=camera.clone(),sunCam=new T.OrthographicCamera(-20,20,20,-20,.1,103)
const {sin,cos,PI}=Math
function shot(t){
 let p,q,fov,focus,iris=5
 if(t<7){
  let a=t/7
  p=lerp([-5.283,2.69,25.1],[-3.65,1.47,19.96],a)
  q=lerp([-4.147,6.85,18.97],[-4.33,.19,16.5],sm(-1.46,7.91,t))
  fov=56-7*a;focus=6-2.6*a
 }else if(t<14){
  let a=(t-7)/7
  p=lerp([-5.31,.622,18.76],[-3.679,1.202,15.51],a);p[1]-=.212*sin(a*PI)
  q=lerp([-3.96,-.433,16.983],[-3.7,1.994,12.16],sm(.06,1.21,a))
  fov=48+a*5;focus=1.87+a;iris=5
 }else if(t<24){
  let a=(t-14)/10
  p=lerp([-4,1.714,12.06],[-2.654,3.163,8.815],a);p[1]+=.55*sin(a*PI)
  q=lerp([-1.65,2.61,5.45],[-2.325,3.391,3.45],a)
  fov=54-16*a;focus=len(sub(p,stagP));iris=8
 }else if(t<32){
  let a=(t-24)/8
  p=lerp([-4.424,3.24,6.266],[-1.78,3.52,6.24],a)
  q=lerp([-2.361,3.802,3.41],[-2.528,4.108,3.41],a)
  fov=39+7.88*a;focus=len(sub(p,q));iris=26
 }else if(t<40){
  let a=(t-32)/8
  p=lerp([-2.64,2.897,9.618],[.963,3.55,8.74],a)
  q=lerp([-2.126,3.36,2.24],[1.614,3.222,-3.4],a)
  fov=51+7*sin(a*PI);focus=8
 }else if(t<51){
  let a=(t-40)/11
  p=lerp([1.446,3.31,8.17],[.167,2.685,-1.59],a);p[0]+=.793*sin(a*PI)
  q=lerp([4.923,3.834,-1.86],[2.47,2.846,-3.641],a)
  fov=47+8*a;focus=len(sub(p,q));iris=6
 }else{
  let a=(t-51)/9
  p=lerp([.41,2.55,-3.26],[-2.5,3.36,-8.977],a)
  q=lerp([1.927,2.76,-8.6],[-5.146,4.721,-19.],sm(-.31,1.36,a))
  fov=53+5*a;focus=14
 }
 return {p,q,fov,focus,iris}
}
function frame(t,compare,j,dx,dy){
 let {p,q,fov,focus,iris}=shot(t)
 let F=norm(sub(q,p)),X=norm(cross(F,up)),Y=cross(X,F),sy=Math.tan(fov*PI/360)
 let night=sm(33.85,40,t),dusk=sm(12,34,t)
 let az=mix(-.27,-.383,dusk)+.12*night,elev=mix(.483,-.053,sm(12.4,39.87,t))+.319*night
 let L=norm([az,elev,-1])
 U.eye.value.set(...p);U.F.value.set(...add(F,add(mul(X,2*sy*dx/h),mul(Y,-2*sy*dy/h))));U.X.value.set(...mul(X,sy*w/h));U.Y.value.set(...mul(Y,sy))
 U.sun.value.set(...L,t);U.state.value.set(night,dusk,Number(compare),sm(32,38,t));U.info.value.set(focus,iris,.744+.328*night,sm(0,1.1,t)*(1-sm(58.42,60,t)))
 let center=[0,3.4,8.18]
 sunCam.coordinateSystem=T.WebGPUCoordinateSystem;sunCam.updateProjectionMatrix();sunCam.position.set(...add(center,mul(L,48)));sunCam.lookAt(...center);sunCam.updateMatrixWorld()
 U.M.value.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse)
 function aim(cam,p,q){
  cam.position.set(...p);cam.lookAt(...q);cam.fov=fov;cam.setViewOffset(w,h,dx,cam===camera?dy:-dy,w,h);cam.updateProjectionMatrix();cam.updateMatrixWorld()
 }
 aim(camera,p,q);aim(mirrorCam,[p[0],-p[1],p[2]],[q[0],-q[1],q[2]])
 R.setClearColor(0xffffff,1);R.setRenderTarget(shadow);scene.overrideMaterial=depth
 for(let m of meshes){m.visible=!['Ridge','Island','Passage'].includes(m.name)}
 R.render(scene,sunCam)
 R.setClearColor(0,0);scene.overrideMaterial=draw
 for(let m of meshes){m.visible=m.name!=='Passage'||t>=51}
 R.setRenderTarget(mirror);R.render(scene,mirrorCam)
 R.setRenderTarget(world);R.render(scene,camera)
 R.setRenderTarget(light);air.render(R);R.autoClear=false;R.render(motes,camera);R.autoClear=true;R.setRenderTarget(mixTarget);R.autoClear=(j===0);grade.render(R);R.autoClear=true
}
const fps=60, samples=+(process.env.SAMPLES||12)
const mixTarget=rt(w,h)
grade.material.blending=T.CustomBlending
grade.material.blendSrc=T.OneFactor;grade.material.blendDst=T.OneFactor
grade.material.blendEquation=T.AddEquation;grade.material.transparent=true
grade.material.depthTest=false;grade.material.depthWrite=false
const resolveMat=new T.MeshBasicNodeMaterial()
resolveMat.blending=T.NoBlending
resolveMat.fragmentNode=N.vec4(N.texture(mixTarget.texture,N.screenUV).rgb.div(N.float(samples)),N.float(1))
const resolve=new T.QuadMesh(resolveMat)
async function render(t,compare=false){
 for(let j=0;j<samples;j++){
  let a=(j+.5)/samples-.5,b=(((j*(samples%2===0?samples-1:2))%samples)+.5)/samples-.5
  if(samples===12)b=([6,1,9,4,11,3,8,0,7,2,10,5][j]+.5)/samples-.5
  if(samples===6)b=([3,0,4,1,5,2][j]+.5)/samples-.5
  if(samples===8)b=([3,6,1,4,7,2,5,0][j]+.5)/samples-.5
  if(samples===4)b=([1,3,0,2][j]+.5)/samples-.5
  frame(t+(.45+a*.72)/fps,compare,j,a,b)
  if(samples>4&&j%4===3&&j<samples-1)await device.queue.onSubmittedWorkDone()
 }
 R.setRenderTarget(out);resolve.render(R)
 const data=await R.readRenderTargetPixelsAsync(out,0,0,w,h)
 return Buffer.from(data.buffer,data.byteOffset,data.byteLength)
}
build()
const motes=atmosphere(U)
for(let m of meshes){m.material=draw;if(m.name==='Passage')m.frustumCulled=false}
if(film){
 let start=+args[1],end=+args[2],prefix=args[3]||'part'
 const cuts=[0,7,14,24,32,40,51,60].map(x=>x*fps)
 let startTime=Date.now(),stamp=startTime
 for(let base=start;base<end;){
 let stop=Math.min(end,cuts.find(v=>v>base),base+fps*4)
 let file=prefix+String(base).padStart(4,'0')+'.mp4'
 let enc=spawn('ffmpeg',['-loglevel','error','-y','-f','rawvideo','-pixel_format','rgba','-video_size',w+'x'+h,'-framerate',String(fps),'-i','-','-vf','scale=out_color_matrix=bt709,format=yuv420p','-c:v','libx264','-preset','fast','-threads','3','-crf','14','-g','120','-colorspace','bt709','-color_trc','bt709','-color_primaries','bt709',file],{stdio:['pipe','inherit','inherit']})
 const done=once(enc,'exit')
 for(let i=base;i<stop;i++){
  let pix=await render(i/fps)
  if(!enc.stdin.write(pix))await once(enc.stdin,'drain')
  if((i-start)%15===0||i===stop-1){
   let msg=[new Date().toISOString(),i,((Date.now()-startTime)/(i-start+1)).toFixed(1),'ms/frame',process.memoryUsage().rss>>20,'MiB'].join(' ')
   console.log(msg);fs.appendFileSync(prefix+'render.log',msg+'\n')
  }
 }
 enc.stdin.end();let [code]=await done;if(code)process.exit(code);base=stop
 }
 process.exit(0)
}else{
 for(let a of args){
  let t=parseFloat(a);console.time(a)
  let pix=await render(t,a.endsWith('c'))
  console.timeEnd(a)
  fs.writeFileSync('view'+a+'.raw',pix)
 }
 process.exit(0)
}
