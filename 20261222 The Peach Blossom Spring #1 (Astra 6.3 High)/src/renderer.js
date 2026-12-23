'use strict'
const $=id=>document.getElementById(id), PI=Math.PI, tau=2*PI, {sin,cos,abs,pow,sqrt,min,max,floor,exp}=Math
const v=(x=0,y=0,z=0)=>new T.Vector3(x,y,z), P=(x,y,d)=>v(x,y,-d), mix=(a,b,k)=>a+(b-a)*k, sat=x=>min(1,max(0,x)), step=(a,b,t)=>{let k=sat((t-a)/(b-a));return k*k*(3-2*k)}
let seed=55537
function r(a=0,b=1){seed=seed*16807%2147483647;return mix(a,b,seed/2147483647)}
const pick=arr=>arr[floor(r(0,arr.length))], plus=(a,b)=>a.clone().add(b)
const canvas=$('film'), renderer=new T.WebGLRenderer({canvas,powerPreference:'high-performance',alpha:false,antialias:false})
const scene=new T.Scene(), cam=new T.PerspectiveCamera(63,1,.038,380), mirCam=cam.clone()
const sunCam=new T.OrthographicCamera(-32,32,32,-32,1,170),sun=v(.52,.79,-.55).normalize()
const target=(w,h,depth)=>new T.WebGLRenderTarget(w,h,{depthTexture:depth?new T.DepthTexture(w,h,T.UnsignedIntType):null})
const gl=renderer.getContext(),debugGL=gl.getExtension('WEBGL_debug_renderer_info')
const software=debugGL&&/swiftshader|llvmpipe|software/i.test(gl.getParameter(debugGL.UNMASKED_RENDERER_WEBGL))
let shadow=software?target(1024,1024,true):target(2048,2048,true),view=target(1,1,true),reflection=target(1,1,false)
let noiseData=new Uint8Array(256*256)
for(let i=0;i<noiseData.length;i++)noiseData[i]=r(0,256)
const noiseTex=new T.DataTexture(noiseData,256,256,T.RedFormat)
noiseTex.wrapS=noiseTex.wrapT=T.RepeatWrapping
noiseTex.minFilter=noiseTex.magFilter=T.LinearFilter
noiseTex.needsUpdate=true
const U={}
for(const [key,value] of Object.entries({time:0,chart:null,grain:noiseTex,pass:0,light:sun,lightVP:new T.Matrix4(),shade:shadow.depthTexture,refl:reflection.texture,mirrorVP:new T.Matrix4(),picture:view.texture,depth:view.depthTexture,invVP:new T.Matrix4(),eye:v(),px:new T.Vector2(),cave:0,flash:0,evening:0}))U[key]={value}
const common=`
uniform float time,pass,cave,flash,evening;
uniform mat4 lightVP;
uniform sampler2D grain,shade;
uniform vec3 light;
float noise2(vec2 p){vec2 a=fract(p);return texture2D(grain,(floor(p)+a*a*(3.-2.*a)+.5)/256.).r;}
float fbm(vec2 q){return .56*noise2(q)+.26*noise2(q*2.13)+.12*noise2(q*4.42)+.06*noise2(q*9.23);}
vec3 solar=normalize(vec3(.33,.28,-1.));
vec3 haze(vec3 rgb,vec3 pos){
 vec3 to=pos-cameraPosition;
 float d=length(to), hot=pow(max(0.,dot(to/d,solar)),7.);
 vec3 mist=mix(vec3(.68,.81,.82),vec3(1.12,.955,.73),hot*.94+evening*.06);
 float f=1.-exp(-max(0.,d-2.)*(.015+evening*.002));
 return mix(rgb,mist,f*.91*(1.-.72*cave))+hot*vec3(.107,.068,.023)*smoothstep(0.,14.,d)*(1.-cave);
}
float sunAt(vec3 p){
 vec3 q=(lightVP*vec4(p,1.)).xyz*.5+.5;
 float border=smoothstep(.44,.499,max(abs(q.x-.5),abs(q.y-.5)));
 if(border>=1.)return 1.;
 vec4 sd=vec4(texture2D(shade,q.xy+vec2(-.00032,-.00012)).r,texture2D(shade,q.xy+vec2(.00012,-.00032)).r,texture2D(shade,q.xy+vec2(.00032,.00012)).r,texture2D(shade,q.xy+vec2(-.00012,.00032)).r);
 return mix(dot(smoothstep(vec4(q.z-.00112),vec4(q.z-.00034),sd),vec4(.25)),1.,border);
}
`
const shader=(vertexShader,fragmentShader,opts={})=>new T.ShaderMaterial({uniforms:U,vertexShader,fragmentShader,side:T.DoubleSide,...opts})
const solid=shader(`
uniform float time,pass;
attribute vec3 tint;
attribute vec4 kind;
varying vec3 world,col;
varying vec2 st;
varying float type;
void main(){
 vec3 a=(modelMatrix*vec4(position,1.)).xyz;
 type=kind.x;
 if(type>0.){
  vec3 u=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),w=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
  float bend=sin(time*1.65+a.z*.61+a.x*.8)*.063;
  if(type>=5.&&type<=8.){w=vec3(bend,1.,.04);u.y=0.;u=normalize(u);}
  a+=kind.y*u+kind.z*w;
  a.x+=bend*kind.w;
 }
 world=a;col=tint;st=uv;
 gl_Position=projectionMatrix*viewMatrix*vec4(a,1.);
}`,common+`
uniform sampler2D chart;
varying vec3 world,col;
varying vec2 st;
varying float type;
void main(){
 if(pass>1.5&&world.y<-.018) discard;
 vec3 c=col;
 if(type>.5){
   vec4 flower=texture2D(chart,st);
   if(flower.a<.44) discard;
   c*=flower.rgb;
 }
 if(pass>.5&&pass<1.5){gl_FragColor=vec4(1.);return;}
 vec2 p=world.xz+world.y*vec2(.39,-.86);
 float n=noise2(p*1.3),speck=noise2(p*13.);
 if(type<-.5){
   float pat=.77+.33*n+.14*speck;
   if(type< -1.5)pat=.83+.25*noise2(vec2(world.x*2.+world.z*3.,world.y*40.+n))+.08*speck;
   c*=pat;
 }
 float sunlit=sunAt(world);
 float under=smoothstep(63.,68.,-world.z)*(1.-smoothstep(79.,85.,-world.z))*float(world.y<9.);
 vec3 tint=mix(vec3(.54,.636,.762),vec3(1.11,1.02,.88),sunlit);
 if(type>.5&&type<4.5)tint+=vec3(.13,.085,.076);
 if(type>=4.99 && type<8.01){
   float base=fract(st.y*4.);
   if(base<.19&&base<.18*noise2(world.xz*32.))discard;
 }
 c*=tint;
 c=mix(c,c*vec3(.43,.5,.58)+vec3(.018,.026,.041),under*(1.-sunlit));
 c*=mix(.73,1.,smoothstep(-.16,.28,world.y));
 if(type< -2.5)c=col;
 gl_FragColor=vec4(haze(c,world),1.);
}`)
const sky=new T.Mesh(new T.SphereGeometry(309,40,24),shader(`
varying vec3 ray;
void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+ray,1.);}
`,common+`
varying vec3 ray;
void main(){
 vec3 rd=normalize(ray);
 vec2 q=rd.xz/max(.025,rd.y+.1)*2.4;
 float f=fbm(q+vec2(time*.01,0.));
 float glow=max(0.,dot(rd,solar));
 vec3 sky=mix(vec3(.99,.914,.776),vec3(.255,.65,.799),smoothstep(.01,.66,rd.y));
 sky=mix(sky,vec3(1.,.979,.9),smoothstep(.44,.71,f)*.86);
 sky+=vec3(.26,.155,.076)*pow(glow,8.)+vec3(.65,.56,.38)*pow(glow,200.);
 gl_FragColor=vec4(sky,1.);
}`,{depthWrite:false}))
sky.frustumCulled=false;sky.renderOrder=2;scene.add(sky)
const water=new T.Mesh(new T.PlaneGeometry(64,228),shader(`
varying vec3 wp;
void main(){
 wp=(modelMatrix*vec4(position,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
}`,common+`
varying vec3 wp;
uniform sampler2D refl;
uniform mat4 mirrorVP;
void main(){
 vec2 p=wp.xz;
 float d=length(wp-cameraPosition);
 vec3 rd=normalize(wp-cameraPosition);
 vec2 a=p*vec2(2.1,11.);
 float b=noise2(a*.31+time*.49);
 float rip=noise2(a+time*vec2(.7,1.3)+b)+.44*noise2(a*2.6-1.5*time)-.72;
 vec4 q=mirrorVP*vec4(wp,1.);
 vec2 uv=q.xy/q.w*.5+.5;
 uv+=vec2((b-.5)*.025,rip*.063)*min(1.,7./d);
 vec3 reflCol=texture2D(refl,clamp(uv,.002,.998)).rgb;
 float lit=sunAt(wp);
 float grainy=noise2(a*.52+b);
 float k=pow(1.-abs(rd.y),3.);
 vec3 base=mix(vec3(.046,.235,.262),vec3(.21,.67,.606),lit*.81+.19*b);
 base+=vec3(.145,.165,.11)*grainy*lit;
 vec3 c=mix(haze(base,wp),reflCol,.31+.61*k+rip*.1);
 float shine=pow(max(0.,dot(reflect(rd,normalize(vec3((b-.5)*.32,1.,rip*.39))),solar)),370.);
 c+=lit*(shine*vec3(1.7,1.44,1.02)+smoothstep(.48,.59,rip)*vec3(.67,.78,.69));
 gl_FragColor=vec4(c,1.);
}`))
water.rotation.x=-PI/2;water.position.z=-90;scene.add(water)
const post=new T.Scene(),flatCam=new T.Camera()
post.add(new T.Mesh(new T.PlaneGeometry(2,2),shader(`
varying vec2 st;
void main(){st=uv;gl_Position=vec4(position.xy,0.,1.);}
`,common+`
varying vec2 st;
uniform sampler2D picture,depth;
uniform mat4 invVP;
uniform vec3 eye;
uniform vec2 px;
void main(){
 vec2 q=st;
 vec3 c=texture2D(picture,q).rgb;
 vec3 nearCol=(texture2D(picture,q+px*vec2(.54,.54)).rgb+texture2D(picture,q-px*vec2(.54,.54)).rgb+texture2D(picture,q+px*vec2(-.54,.54)).rgb+texture2D(picture,q-px*vec2(-.54,.54)).rgb)*.25;
 c=mix(c,nearCol,.38);
 vec4 w=invVP*vec4(q*2.-1.,texture2D(depth,q).r*2.-1.,1.);
 vec3 delta=w.xyz/w.w-eye,rd=normalize(delta);
 float m=min(24.,length(delta));
 float speck=texture2D(grain,gl_FragCoord.xy/256.).r;
 vec3 a=(lightVP*vec4(eye,1.)).xyz*.5+.5;
 vec3 dir=(lightVP*vec4(rd,0.)).xyz*.5*m/12.;
 float lightSum=0.;
 for(int i=0;i<12;i++){
   vec3 s=a+dir*(float(i)+speck);
   lightSum+=step(s.z,texture2D(shade,s.xy).r);
 }
 float glow=pow(max(0.,dot(rd,solar)),5.);
 c+=vec3(1.,.82,.52)*m*(.00013+.00071*glow)*lightSum;
 c+=flash*vec3(.169,.14,.112);
 c=(c-.5)*1.073+.5;
 c*=mix(vec3(1.026,1.,.976),vec3(1.09,.96,.823),evening);
 c*=1.-.34*dot(q-.5,q-.5);
 c+=(speck-.5)*.022;
 gl_FragColor=vec4(c,1.);
}`,{depthTest:false,depthWrite:false})))
let lastShadow=Infinity,scale=1
function resize(){
 const ratio=min(devicePixelRatio,1.65,sqrt((software?1140000:2240000)/(innerWidth*innerHeight)))*scale
 let w=max(4,floor(innerWidth*ratio)),h=max(4,floor(innerHeight*ratio))
 renderer.setSize(w,h,false);view.setSize(w,h);reflection.setSize(floor(w*.49),floor(h*.49))
 cam.aspect=w/h;U.px.value.set(1/w,1/h)
}
function draw(t,d){
 for(let o of creekObjects)o.visible=d<70
 for(let o of caveObjects)o.visible=d<97
 for(let o of villageObjects)o.visible=d>70;life.visible=d>70
 U.time.value=t;U.eye.value.copy(cam.position)
 cam.updateProjectionMatrix();cam.updateMatrixWorld()
 U.invVP.value.multiplyMatrices(cam.matrixWorld,cam.projectionMatrixInverse)
 if(abs(lastShadow-d)>8 || (lastShadow>70)!==(d>70)){
   let focus=P(cam.position.x,2,d+10)
   sunCam.position.copy(focus).addScaledVector(sun,85);sunCam.lookAt(focus);sunCam.updateMatrixWorld()
   U.lightVP.value.multiplyMatrices(sunCam.projectionMatrix,sunCam.matrixWorldInverse)
   U.pass.value=1;U.shade.value=null;water.visible=sky.visible=false;skiff.visible=motes.visible=false;life.visible=d>70
   renderer.setRenderTarget(shadow);renderer.render(scene,sunCam)
   U.shade.value=shadow.depthTexture;sky.visible=true;skiff.visible=d<68;motes.visible=true;life.visible=d>70;lastShadow=d
 }
 water.visible=d<60||d>85&&d<130
 if(water.visible){
   mirCam.copy(cam);mirCam.position.y*=-1
   let aim=cam.getWorldDirection(v());aim.y*=-1
   mirCam.up.copy(v(0,1,0).applyQuaternion(cam.quaternion));mirCam.up.y*=-1
   mirCam.lookAt(plus(mirCam.position,aim));mirCam.updateMatrixWorld()
   U.mirrorVP.value.multiplyMatrices(mirCam.projectionMatrix,mirCam.matrixWorldInverse)
   water.visible=false;U.pass.value=2;renderer.setRenderTarget(reflection);renderer.render(scene,mirCam);water.visible=true
 }
 U.pass.value=0;renderer.setRenderTarget(view);renderer.render(scene,cam)
 renderer.setRenderTarget(null);renderer.render(post,flatCam)
}
