import * as T from './node_modules/three/build/three.module.js'
import {unpack} from './unpack.mjs'
const {PI:P,sin:S,cos:C,sqrt,abs,max,min}=Math
let seed=31415
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
const W=1920,H=1080,canvas=document.createElement('canvas'),ctx=canvas.getContext('2d')
canvas.width=W;canvas.height=H
const renderer=new T.WebGLRenderer({alpha:true,antialias:true,preserveDrawingBuffer:true})
renderer.setSize(1920,1080)
const gl=renderer.getContext()
console.log(gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL))
const scene=new T.Scene(), camera=new T.PerspectiveCamera(30,1920/H,.1,40)
camera.position.z=7
// Rasterize fitted elliptical strokes from the central iron boss, then mirror tile.
async function iron(name){
 const {marks}=unpack(await (await fetch(name+'.json')).json(),1024)
 let N=180,a=new Float32Array(N*N)
 for(let j=0;j<marks.length;j+=8){
 let [x,y,u,v,k,b,h]=marks.subarray(j,j+7);x-=422;y-=422
 let r=Math.hypot(u,v)
 if(h||x<-20||x>N+20||y<-20||y>N+20)continue
 for(let i=max(0,Math.floor(y-2*r));i<min(N,y+2*r);i++)
 for(let l=max(0,Math.floor(x-2*r));l<min(N,x+2*r);l++){
 let X=l-x,Y=i-y,f=(X*u+Y*v)/(r*r),g=(X*v-Y*u)/(r*r*k)
 a[i*N+l]+=b*Math.exp(-1.6*(f*f+g*g))
 }}
 let bytes=new Uint8Array(N*N*4)
 for(let i=0;i<a.length;i++)bytes.set([min(255,max(0,128+a[i]*5)),min(255,max(0,128+(a[i]-a[i-1]||0)*6)),rand()*255,255],i*4)
 let t=new T.DataTexture(bytes,N,N);t.wrapS=t.wrapT=T.MirroredRepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t
}
const clean=await iron('new'),rust=await iron('rusty')
const tau=2*P, V=(...x)=>new T.Vector3(...x), mix=(a,b,f)=>a+(b-a)*f
function ramp(a,b,t){let u=min(1,max(0,(t-a)/(b-a)));return u*u*(3-2*u)}
const time={value:0},scan={value:-4},power={value:0},open={value:0},world=new T.Group()
camera.far=480;camera.near=.025;scene.add(world)
scene.fog=new T.FogExp2(0xad7961,.024)
function mesh(parent,g,m,x=0,y=0,z=0){let o=new T.Mesh(g,m);parent.add(o);o.position.set(x,y,z);return o}
function group(parent){let o=new T.Group();parent.add(o);return o}
function shader(v,f,props={}){return new T.ShaderMaterial({uniforms:{time,scan,power,opened:open,fresh:{value:clean},rust:{value:rust},...props},vertexShader:v,fragmentShader:f,side:T.DoubleSide})}
const vert=`varying vec3 p,n,w;void main(){p=position;w=(modelMatrix*vec4(p,1.)).xyz;n=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}`
const pre=`varying vec3 p,n,w;uniform float time,scan,power,opened;uniform sampler2D fresh,rust;
float sq(float a){return a*a;}
float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.1031,.103,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
float fb(vec2 p){return noise(p)*.51+noise(p*2.13)*.28+noise(p*4.27)*.14+noise(p*8.81)*.07;}
vec3 mist(vec3 c,float d){return mix(c,vec3(.75,.49,.335),1.-exp(-max(0.,d-10.)*.014));}
`
const sky=mesh(scene,new T.SphereGeometry(390,64,40),shader(vert,pre+`
void main(){
 vec3 d=normalize(w-cameraPosition);
 float h=max(0.,d.y);
 vec3 col=mix(vec3(1.,.65,.378),vec3(.17,.246,.307),smoothstep(-.05,.24,h));
 col=mix(col,vec3(.012,.026,.066),smoothstep(.14,.64,h));
 vec2 uv=d.xy/max(.2,-d.z);
 float star=hash(floor(uv*490.));col+=smoothstep(.998,1.,star)*smoothstep(.12,.5,h)*.7;
 vec2 q=uv-vec2(.39,.293);float r=length(q);
 col+=vec3(.25,.39,.41)*exp(-abs(r-.174)*45.)*.52;
 if(d.z<0.&&r<.174){
 vec3 nn=vec3(q/.174,sqrt(1.-sq(r/.174)));
 float l=max(0.,dot(nn,normalize(vec3(-.93,.22,-.28))));
 float b=fb(nn.xy*7.+fb(nn.xy*3.))+noise(vec2(nn.x*6.,nn.y*83.))*.16;
 col=col*.43+vec3(.8,.72,.56)*(l*(.45+b)+pow(1.-nn.z,4.)*.51);
 }
 float cloud=fb(vec2(d.x*6.+time*.022,d.y*66.)+d.z*7.);
 col=mix(col,vec3(1.,.68,.48),smoothstep(.47,.96,cloud)*exp(-h*6.)*.57);
 float sun=length(d-normalize(vec3(-.52,.126,-1.)));
 col+=vec3(1.,.59,.28)*(.42*exp(-sun*4.)+1.5*exp(-sun*26.)+1.-smoothstep(.028,.031,sun));
 gl_FragColor=vec4(col,1.);}`))
const groundMat=shader(vert,pre+`
void main(){
 vec3 L=normalize(vec3(-.92,.32,-.57)),N=normalize(n);
 float d=length(cameraPosition-w),a=fb(w.xz*.63),ripple=sin(w.z*29.+7.*sin(w.x*1.2)+a*28.);
 float light=max(0.,dot(L,N)+.09*ripple);
 vec3 col=mix(vec3(.12,.082,.077),vec3(.63,.345,.192),a)*(.65+light*1.7);
 col+=.032*noise(w.xz*120.)+.025*ripple*exp(-d*.08);
 col*=.34+.66*smoothstep(1.,4.6,length(w.xz*vec2(.8,1.4)-vec2(.65,.35)));
 col+=power*vec3(.025,.44,.58)*exp(-length(w.xz)*.56);
 gl_FragColor=vec4(mist(col,d),1.);}`)
function height(x,z){
 let r=Math.hypot(x,z)
 return (.41*S(x*.51+z*.32)+.19*C(z*.94+.6*S(x))+.087*S(2*x+z)+.033*C(z*4-x*5))*ramp(2,8,r)
 +ramp(24,65,r)*(3+2.4*S(x*.24+z*.14)+2*C(z*.34)+1.2*S(x*.57+z*.4)+.55*S(x*1.14))
}
let terrain=new T.PlaneGeometry(205,205,390,390);terrain.rotateX(-P/2)
let pos=terrain.attributes.position
for(let i=0;i<pos.count;i++)pos.setY(i,height(pos.getX(i),pos.getZ(i)))
terrain.computeVertexNormals();mesh(scene,terrain,groundMat)
scene.add(new T.HemisphereLight(0xffdbb0,0x412936,1.24))
let sun=new T.DirectionalLight(0xffb371,3.5);sun.position.set(-8,4,-4);scene.add(sun)
let rocks=[],dummy=new T.Object3D(),stone=new T.InstancedMesh(new T.DodecahedronGeometry(1,0),new T.MeshStandardMaterial({color:0x583e32,flatShading:true}),1150);scene.add(stone)
for(let i=0;i<stone.count;i++){
 let a=rand()*tau,r=1.5+rand()**2*35,x=r*S(a),z=r*C(a),size=.027+rand()**4*(r>6?.73:.235)
 rocks.push([x,height(x,z),z,size,a,rand()])
}
const body=group(world),cyan=new T.MeshBasicMaterial({color:0x80ffff}),dark=new T.MeshBasicMaterial({color:0x100e10})
function alloy(type){
 return shader(vert,pre+`uniform float kind;
 void main(){
 vec3 V=normalize(cameraPosition-w),N=normalize(n);if(dot(N,V)<0.)N=-N;
 vec2 uv=p.xy+vec2(.47,.71)*p.z;
 vec3 a=texture2D(fresh,uv*1.08).rgb,b=texture2D(rust,uv*.98).rgb;
 float delta=w.y-scan;
 float patina=smoothstep(-.13,.13,delta+.12*(b.r-.5));
 float grain=(mix(a.r,b.r,patina)-.5)*.83+(texture2D(fresh,uv*4.8).b-.5)*.23;
 N=normalize(N+vec3(a.g-.5,b.g-.5,grain)*.21);
 vec3 R=reflect(-V,N),L=normalize(vec3(-.87,.58,.39));
 float F=pow(1.-max(0.,dot(N,V)),3.);
 float key=max(0.,dot(N,L));
 float band=exp(-sq((R.x+.47)/.19))*smoothstep(-.49,.16,R.y);
 vec3 m=kind<.5?vec3(.36,.295,.216):kind<1.5?vec3(.85,.547,.23):vec3(.124,.155,.181);
 float pits=smoothstep(.32,.68,b.r+.36*(noise(uv*17.)-.5));
 m=mix(m,mix(vec3(.175,.10,.066),vec3(.57,.29,.125),pits),patina*.84);
 vec3 col=m*(.23+.73*key+.24*N.y+grain)+vec3(1.,.77,.45)*(band*.54+pow(max(0.,dot(R,L)),21.)*.89+F*.34)*(1.-patina*.61);
 col+=vec3(.13,.59,.69)*max(0.,N.x)*.25;
 float laser=exp(-abs(delta)*38.)+exp(-abs(delta)*7.)*.23;
 float glow=power*(.15+.9*pow(1.-smoothstep(0.,2.45,length(w.xy-vec2(0.,2.38+opened*.62))),2.));
 col+=vec3(.19,.91,1.)*(laser*1.65+glow*(.6+F+abs(N.z)*.25));
 gl_FragColor=vec4(mist(col,length(w-cameraPosition)),1.);}`,{kind:{value:type}})
}
const ironM=alloy(0),gold=alloy(1),obsidian=alloy(2)
function ring(parent,r,t,z,mat,arc=tau,start=0){
 let o=mesh(parent,new T.TorusGeometry(r,t,8,max(10,Math.ceil(100*arc/tau)),arc),mat,0,0,z);o.rotation.z=start;return o
}
function box(parent,m,x,y,z,a,b,c,rot=0){let o=mesh(parent,new T.BoxGeometry(a,b,c),m,x,y,z);o.rotation.z=rot;return o}
function sector(parent,m,r,R,start,end,z,d,bevel=.016){
 let s=new T.Shape();s.absarc(0,0,R,start,end,false);s.absarc(0,0,r,end,start,true);s.closePath()
 return mesh(parent,new T.ExtrudeGeometry(s,{depth:d,bevelSize:bevel,bevelThickness:bevel,bevelSegments:2,curveSegments:28}),m,0,0,z)
}
let glyphs=new T.MeshBasicMaterial({color:0x160f0b}),lit=new T.MeshBasicMaterial({color:0x071314})
const wheel=group(body),iris=group(body),leaves=[],outer=group(body)
for(let [r,t,z,m] of [[2.1,.145,0,ironM],[2.26,.036,.068,gold],[1.85,.1,-.04,obsidian],[1.79,.034,.06,lit],[2.096,.069,.16,gold],[1.92,.028,.135,gold]])ring(outer,r,t,z,m)
for(let i=0;i<24;i++){
 let theta=i*tau/24,g=group(outer);g.rotation.z=theta
 sector(g,i%3?ironM:gold,1.95,2.22,-.111,.111,.122,.12)
 for(let j=-1;j<=1;j++)box(g,i%3===0?lit:obsidian,2.083,j*.077,.266,.145,.026,.02)
 if(i%3===0)box(g,gold,2.285,0,0,.2,.28,.42)
}
for(let i=0;i<12;i++){
 let pivot=group(wheel);pivot.rotation.z=i*tau/12
 let g=group(pivot);leaves.push(g)
 let A=P/12-.022
 sector(g,obsidian,.34,1.86,-A,A,-.19,.32)
 sector(g,ironM,.42,1.81,-A+.011,A-.011,.128,.175)
 sector(g,gold,1.54,1.635,-A+.012,A-.012,.305,.03,.009)
 sector(g,obsidian,.76,1.49,-.127,.127,.305,.026,.007)
 for(let s of [-1,1]){
 let lane=group(g);lane.rotation.z=s*(A-.027)
 box(lane,gold,1.141,0,.331,1.318,.02,.027)
 box(lane,lit,1.26,-s*.033,.328,.93,.018,.01)
 }
 for(let k=0;k<3;k++){
 let h=group(g);h.position.set(.9+k*.22,0,.35)
 box(h,glyphs,0,0,0,.024,.154,.018)
 for(let s of [-1,1])box(h,glyphs,s*.04,s*.038,0,.092,.023,.018,(i+k+s)%3*.58)
 }
 for(let s of [-1,1])mesh(g,new T.SphereGeometry(.042,10,8),gold,1.714,s*.23,.326)
 box(g,lit,.616,0,.329,.18,.035,.028)
}
for(let i=0;i<3;i++){
 let o=ring(iris,.62+.14*i,.032,0,i===1?lit:gold);o.rotation.y=i*.91
}
const core=mesh(body,new T.IcosahedronGeometry(.48,3),shader(vert,pre+`
void main(){vec3 q=normalize(p);float a=fb(q.xy*5.+vec2(sin(q.z*5.+time),time*.91));float f=abs(a-.5);
 vec3 c=mix(vec3(.012,.14,.18),vec3(.13,.96,1.),smoothstep(.15,.83,a))+.8*exp(-25.*f);
 gl_FragColor=vec4(c*power+.02,1.);}`))
let cage=mesh(body,new T.IcosahedronGeometry(.516,1),new T.MeshBasicMaterial({color:0x17232a,wireframe:true}))
const gate=group(body)
for(let i=0;i<3;i++){
 let arm=group(gate);arm.rotation.z=i*tau/3+P/2
 box(arm,gold,.21,0,.445,.064,.79,.09)
 box(arm,lit,.21,0,.498,.019,.686,.014)
}
ring(gate,.453,.048,.41,gold)
ring(gate,.394,.014,.47,lit)

// Distant machines share geometry. Their wake time follows distance.
const count=224,field=group(scene),relics=[]
function instances(geo,m){let o=new T.InstancedMesh(geo,m,count);field.add(o);return o}
const rims=instances(new T.TorusGeometry(1.96,.31,6,28),new T.MeshStandardMaterial({color:0x725441,metalness:.3,roughness:.58}))
const vanes=new T.InstancedMesh(new T.BoxGeometry(.89,.27,.45),new T.MeshStandardMaterial({color:0x936848,metalness:.25,roughness:.62}),count*12)
field.add(vanes)
const halos=instances(new T.TorusGeometry(1.63,.075,5,30),cyan)
const stars=instances(new T.OctahedronGeometry(.59),cyan)
const rays=instances(new T.CylinderGeometry(.022,.1,1,6),new T.MeshBasicMaterial({color:0x70edff,transparent:true,opacity:.65}))
for(let i=0;i<count;i++){
 let x=(i%16-7.5)*8+(rand()-.5)*3,z=-8-7.3*Math.floor(i/16)+rand()*2
 relics.push([x,height(x,z)+2.15,z,rand()-.5,Math.hypot(x,z)])
}
const beam=mesh(world,new T.CylinderGeometry(.035,.123,90,16),cyan)
const dust=Array.from({length:560},()=>[rand()*W,rand()*H,rand(),rand()*tau])
function project(x,y,z){let p=V(x,y,z).project(camera);return [(p.x+1)*960,(1-p.y)*540,p.z]}
function glow(x,y,r,c,alpha=1,scale=1){
 ctx.save();ctx.translate(x,y);ctx.scale(1,scale);ctx.globalAlpha=alpha
 let grad=ctx.createRadialGradient(0,0,0,0,0,r)
 grad.addColorStop(0,c);grad.addColorStop(.26,c+'75');grad.addColorStop(1,c+'00')
 ctx.fillStyle=grad;ctx.fillRect(-r,-r,2*r,2*r);ctx.restore()
}
function title(str,y,size,space,col,opacity){
 ctx.save();ctx.textAlign='center';ctx.font='300 '+size+'px Georgia';ctx.letterSpacing=space+'px'
 ctx.fillStyle=col;ctx.globalAlpha=opacity;ctx.fillText(str,960+space*.5,y);ctx.restore()
}
const bloom=document.createElement('canvas');bloom.width=480;bloom.height=270
const bc=bloom.getContext('2d')
function aim(a,b,fov,roll=0){
 camera.position.set(...a);camera.lookAt(...b);camera.rotateZ(roll);camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld();sky.position.copy(camera.position)
}
window.frameReady=(t,comparison=null)=>{
 time.value=t;let lift=ramp(5,12,t),wake=ramp(17.2,24,t),burst=ramp(29,37,t),fly=ramp(37,42,t)
 power.value=wake*(.57+.4*burst+.03*S(t*4))
 open.value=burst
 let Y=body.position.y=1.24+lift*1.14+burst*.62+.06*S(t*1.66)*lift
 body.rotation.z=.12*(1-lift)+.04*S(t*.86)
 scan.value=comparison??(-1+7*ramp(10,19,t))
 wheel.rotation.z=.15*ramp(19,25,t)+burst*(t-29)*.21
 outer.rotation.z=-.07*t*lift-.27*burst
 leaves.forEach((g,i)=>{
 let u=ramp(27+i%3*.41,33+i%3*.41,t)
 g.position.x=u*(1.02+.08*S(t*2+i*P/6))
 g.position.z=u*(i%2?.44:-.39);g.rotation.x=u*(i%2?.5:-.5)
 })
 gate.scale.setScalar(1-ramp(23,26,t));gate.visible=t<26
 core.rotation.set(t*.27,t*.45,0);cage.rotation.set(-t*.4,t*.2,t*.25)
 core.scale.setScalar(.58+burst*.73);cage.scale.setScalar(.6+burst*.74)
 iris.scale.setScalar(.33+burst);iris.children.forEach((o,j)=>o.rotation.set(t*(.3+j*.13),t*.52+j*1.2,t*.24))
 glyphs.color.setRGB(.01+wake*.13,.005+wake*.91,.004+wake)
 lit.color.setRGB(.014+wake*.08,.017+wake*.81,.02+wake)
 beam.visible=t>41;beam.position.y=Y+45;beam.scale.x=beam.scale.z=ramp(41,42,t)*(1+.19*S(t*7))
 field.visible=t>=46
 if(field.visible){
 relics.forEach(([x,y,z,a,d],i)=>{
 let u=ramp(46+d*.053,47.6+d*.053,t)
 dummy.rotation.set(0,a,0);dummy.position.set(x,y-3.8*(1-u),z);dummy.scale.setScalar(.88);dummy.updateMatrix();rims.setMatrixAt(i,dummy.matrix)
  for(let j=0;j<12;j++){
 let angle=j*tau/12
 dummy.position.set(x+1.32*C(angle)*C(a),y-3.8*(1-u)+1.32*S(angle),z-1.32*C(angle)*S(a))
 dummy.rotation.set(0,a,angle);dummy.scale.setScalar(1);dummy.updateMatrix();vanes.setMatrixAt(i*12+j,dummy.matrix)
 }
 dummy.rotation.set(0,a,0);dummy.position.set(x,y-3.8*(1-u),z)
 dummy.scale.setScalar(u*.88);dummy.updateMatrix();halos.setMatrixAt(i,dummy.matrix);stars.setMatrixAt(i,dummy.matrix)
 dummy.position.y+=u*24;dummy.scale.set(u,u*48,u);dummy.updateMatrix();rays.setMatrixAt(i,dummy.matrix)
 })
 field.children.forEach(o=>o.instanceMatrix.needsUpdate=true)
 }
 rocks.forEach(([x,y,z,s,a,v],i)=>{
 let k=fly*ramp(9,2,Math.hypot(x,z));if(z>1.2&&abs(x)<3.8){s*=.43;k*=.44}
 dummy.position.set(x+k*S(t*.65+a),y+k*(.64+v*4+.49*S(t+a)),z+k*C(t*.65+a))
 dummy.rotation.set(a+k*t*.36,a*8+v*t*k,a);dummy.scale.set(s*1.5,s*.76,s);dummy.updateMatrix();stone.setMatrixAt(i,dummy.matrix)
 });stone.instanceMatrix.needsUpdate=true
 // Match cuts between a buried object, inspection, the mechanism and the field.
 if(t<6)aim([-4.7+t*.56,1.52+.12*t,17-t*1.04],[1.9-t*.28,2.19,0],41)
 else if(t<11)aim([6.2-(t-6)*.71,.68+.16*(t-6),5.2],[0,2.02,0],49,-.063)
 else if(t<17.5){let u=(t-11)/6.5;aim([-3.2+u*2.35,1.14+u*2.52,4.1],[0,1.13+u*2.76,0],36,-.14+.21*u)}
 else if(t<22){let u=(t-17.5)/4.5;aim([1.94-u*1.54,Y+.29-.22*u,1.35-u*.62],[1.36-1.01*u,Y+.18-.15*u,.3],38,.22)}
 else if(t<27){let u=(t-22)/5;aim([.46*(1-u),Y+.39*(1-u),1.57-u*.83],[0,Y,0],43,-u*.64)}
 else if(t<35){let u=(t-27)/8;aim([3.9-6.88*u,Y+.86-1.48*u,4.7+4.8*u],[0,Y,0],41,-.16+.22*u)}
 else if(t<41){let u=(t-35)/6;aim([-2.4+4.56*u,Y+.71-1.3*u,3.27+.53*C(u*tau)],[0,Y,0],40,.24-u*.55)}
 else if(t<46){let u=(t-41)/5;aim([5.2-u*5,.62+u*3,9.6+u*4],[0,Y+.71,0],45)}
 else{let u=ramp(46,59,t);aim([-.5+u*18,4+u*29,13+u*16],[0,2,-2-u*29],46+u*8,-.09*u)}
 renderer.render(scene,camera)
 ctx.drawImage(renderer.domElement,0,0)
 ctx.globalCompositeOperation='lighter'
 bc.filter='brightness(0.90) contrast(230%) blur(5px)';bc.drawImage(renderer.domElement,0,0,480,270)
 ctx.globalAlpha=.145;ctx.drawImage(bloom,0,0,W,H);ctx.globalAlpha=1
 let [x,y,z]=project(0,Y,.36),radius=abs(project(0,Y+1,.36)[1]-y)
 if(z<1&&radius<2600){
 glow(x,y,min(945,radius*2.03),'#12dcff',power.value*.38)
 glow(x,y,min(1780,radius*5.3),'#5cdfff',power.value*.56,.018)
 if(comparison===null&&t>10&&t<19){
 let [sx,sy]=project(0,scan.value,.35)
 glow(sx,sy,1230,'#48fdff',.89*S((t-10)/9*P),.008)
 glow(sx,sy,630,'#02bde9',.34,.071)
 }
 }
 for(let [a,b,k,j] of dust){
 let u=(a+t*(42+144*k)+80*S(j+t*.45))%W,v=(b+H*6+17*S(t+j)-t*(7+k*37))%H
 ctx.globalAlpha=(.14+.28*k)*(.64+.36*C(t*2+j))*(1-.83*ramp(43,52,t))
 ctx.fillStyle=k>.8&&t>21?'#7edfff':'#ffce83';ctx.fillRect(u,v,1+k*2,1+k)
 }
 glow(960,790,1290,'#ff9746',.35*(1-lift),.22)
 ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
 let vign=ctx.createRadialGradient(960,512,290,960,512,1140);vign.addColorStop(0,'#01081600');vign.addColorStop(1,'#030815b0');ctx.fillStyle=vign;ctx.fillRect(0,0,W,H)
 let cut=max(1-ramp(0,1.38,t),ramp(54.5,57.2,t))
 ctx.fillStyle='#03070b';ctx.globalAlpha=cut;ctx.fillRect(0,0,W,H);ctx.globalAlpha=1
 if(t<6)title('KEPLER  /  SURVEY   07',877,21,8,'#fff2d8',ramp(.9,2,t)*(1-ramp(4,5.6,t)))
 if(t>54){
 let f=ramp(54.9,56.8,t)*(1-ramp(58.8,60,t))
 title('THE ARTIFACT',544,101,19+(t-54)*.72,'#e0f5f5',f)
 title('AN ALIEN DISCOVERY',635,24,11,'#82ced7',f)
 }
 ctx.fillStyle='#020406';ctx.fillRect(0,0,W,129);ctx.fillRect(0,951,W,129)
 return canvas.toDataURL('image/jpeg',.957).split(',')[1]
}


