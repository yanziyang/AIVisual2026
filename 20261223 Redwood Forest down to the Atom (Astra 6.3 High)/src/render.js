const $=id=>document.getElementById(id)
const {sin,cos,PI,pow,sqrt,exp,abs,min,max,floor,random,hypot}=Math
let seed=2441
const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
const range=(a,b)=>a+(b-a)*rand(), clamp=x=>max(0,min(1,x)), smooth=(a,b,x)=>{x=clamp((x-a)/(b-a));return x*x*(3-2*x)}
const v=(...a)=>new T.Vector3(...a)
const context=$('view').getContext('webgl2',{alpha:false,powerPreference:'high-performance',antialias:false})
if(!context){
 $('loading').textContent='Enable WebGL 2 and hardware acceleration to play Redwood.'
 throw new Error('WebGL 2 unavailable')
}
const renderer=new T.WebGLRenderer({canvas:$('view'),context,alpha:false,powerPreference:'high-performance',antialias:false})
const gl=renderer.getContext(), debug=gl.getExtension('WEBGL_debug_renderer_info')
const software=debug&&/swiftshader|llvmpipe|basic render/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL))
const cam=new T.PerspectiveCamera(2*Math.atan(.5)*180/PI,1,.035,48)
const tex={}, stages=[], uniform={clock:{value:0},zoom:{value:0},pixels:{value:720},viewH:{value:1},bark:{value:null},fibers:{value:null},grove:{value:null}}
async function textures(){
  for(const [k,url] of Object.entries(images)){
    const img=new Image();img.src=url;await img.decode()
    const t=new T.Texture(img);t.needsUpdate=true;t.wrapS=t.wrapT=T.MirroredRepeatWrapping
    tex[k]=t;uniform[k].value=t
  }
}
const common=`
uniform float clock,zoom,viewH,pixels;
uniform sampler2D bark,fibers,grove;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){
 vec3 p3=fract(p.xyx*vec3(.1031,.103,.0973));
 p3+=dot(p3,p3.yzx+33.33);
 return fract((p3.x+p3.y)*p3.z);
}
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
`
function shader(vs,fs,opts={}){
 return new T.ShaderMaterial({uniforms:uniform,side:T.DoubleSide,vertexShader:common+vs,fragmentShader:common+fs,...opts})
}
function obj(s,g,m){const o=new T.Mesh(g,m);o.frustumCulled=false;s.add(o);return o}
function stage(unit,start,end,build){
 let s=new T.Scene()
 stages.push({s,unit,start,end,build,ready:false,seed:2441+stages.length*719})
}
const vert=`
varying vec3 P,N,C,V;
varying vec2 U;
attribute vec3 tint;
void main(){
 vec4 mv=modelViewMatrix*vec4(position,1.);
 P=position; N=normalMatrix*normal; C=tint;V=-mv.xyz;U=uv;
 gl_Position=projectionMatrix*mv;
}`
const frag=`varying vec3 P,N,C,V;varying vec2 U;
vec3 light=vec3(.74,.54,.4);
`
class Surface{
 constructor(){this.xyz=[];this.col=[];this.uv=[];this.idx=[]}
 add(x,y,z,c,u=0,w=0){this.xyz.push(x,y,z);this.col.push(...c);this.uv.push(u,w);return this.xyz.length/3-1}
 quad(a,b,c,d){this.idx.push(a,b,c,a,c,d)}
 mesh(s,m){
  const g=new T.BufferGeometry()
  for(let [k,arr,n] of [['position',this.xyz,3],['tint',this.col,3],['uv',this.uv,2]])g.setAttribute(k,new T.Float32BufferAttribute(arr,n))
  g.setIndex(this.idx);g.computeVertexNormals()
  return obj(s,g,m)
 }
}
const fullscreen='varying vec2 uv0;void main(){uv0=uv;gl_Position=vec4(position.xy,1.,1.);}'
const frame=new T.PlaneGeometry(2,2)
const targets=[0,1].map(()=>new T.WebGLRenderTarget(2,2,{depthTexture:new T.DepthTexture(2,2),minFilter:T.LinearFilter,magFilter:T.LinearFilter}))
Object.assign(uniform,{A:{value:targets[0].texture},B:{value:targets[1].texture},da:{value:targets[0].depthTexture},db:{value:targets[1].depthTexture},blend:{value:0},aspect:{value:1}})
const post=new T.Scene()
obj(post,frame,shader(fullscreen,`
varying vec2 uv0;
uniform sampler2D A,B,da,db;
uniform float blend,aspect;
vec3 lens(sampler2D col,sampler2D dep,vec2 q,float r){
 float depth=texture2D(dep,q).r;
 float delta=abs((1.-depth*(1.-.035/48.))/.035-1.);
 float blur=min(.023,delta*mix(.00092,.017,smoothstep(.65,3.,zoom))*(1.-.83*smoothstep(10.,10.58,zoom))+.003*r*r*r);
 vec3 c=texture2D(col,q).rgb;
 if(blur*pixels<.65)return c;
 float phi=hash(gl_FragCoord.xy)*6.28;
 vec2 p=vec2(cos(phi),sin(phi));
 float weight=1.;
 for(int i=0;i<${software?7:18};i++){
  p=mat2(-.73737,.67549,-.67549,-.73737)*p;
  vec2 off=p*vec2(1./aspect,1.)*blur*sqrt((float(i)+.5)/${software?'7.':'18.'});
  vec3 tap=texture2D(col,q+off).rgb;
  float w=1.+dot(tap,tap)*.5;
  c+=tap*w;weight+=w;
 }
 return c/weight;
}
void main(){
 vec2 q=uv0, pos=q-.5;
 float r=length(pos*vec2(1.18,1.36));
 vec3 c=lens(A,da,q,r);
 if(blend>0.){
  float mask=blend*2.08-.99*r+.15*(noise(q*6.)-.5)-.075;
  c=mix(c,lens(B,db,q,r),smoothstep(0.,1.,mask));
 }
 if(zoom<.96){
  vec2 sun=.5+vec2((.313+.02*zoom)/min(1.,aspect/1.777),.391)/(1.-.24*smoothstep(0.,1.,zoom));
  vec2 d=(q-sun)*vec2(aspect,1.);
  float a=atan(d.y,d.x),b=length(d);
  float rays=noise(vec2(a*28.,1.))*.46+noise(vec2(a*90.,.8))*.24+.3;
  c+=vec3(1.,.78,.39)*(.104+.46*exp(-b*6.))*rays*(1.-smoothstep(.08,.86,zoom))*exp(-1.45*b);
 }
 c*=1.04-.5*pow(r,2.);
 c+=.022*(hash(gl_FragCoord.xy+fract(clock)*50.)-.5);
 gl_FragColor=vec4(c,1.);
}`,{depthTest:false,depthWrite:false}))
let W,H
function resize(){
 W=innerWidth;H=innerHeight
 const f=min(devicePixelRatio,Math.sqrt((software?650000:3600000)/(W*H)))
 const w=Math.round(W*f),h=Math.round(H*f)
 renderer.setSize(w,h,false);for(let rt of targets)rt.setSize(w,h)
 cam.aspect=uniform.aspect.value=W/H;uniform.pixels.value=h
}
function prepare(layer){
 seed=layer.seed
 layer.build(layer.s);layer.ready=true
}
function draw(d,t){
 const h=16*10**(-d)
 uniform.clock.value=t;uniform.zoom.value=d
 let i=0
 while(i+1<stages.length&&d>=stages[i+1].end)i++
 const next=stages[i+1],k=next?clamp((d-next.start)/(next.end-next.start)):0
 uniform.blend.value=k
 const entry=1-smooth(0,1.02,d)
 const a=.26*sin(2.42*d)*smooth(.05,1.3,d)+.12*sin(5*d)+.79*smooth(9.39,10.25,d)
 const b=.22*sin(2*d+.3)*smooth(.15,2,d)-.09*entry-.4*smooth(9.72,10.26,d)
 const roll=.18*sin(2.35*d)*smooth(.55,3,d)+.38*smooth(3.5,6,d)-.43*smooth(6.4,8,d)+.25*smooth(9,10.7,d)
 for(let j=0;j<=(k>0?1:0);j++){
  const layer=stages[i+j]
  const size=uniform.viewH.value=h/layer.unit
  if(!layer.ready)prepare(layer)
  cam.position.set(sin(a)*cos(b),sin(b),cos(a)*cos(b))
  cam.up.set(0,1,0);cam.lookAt(0,0,0);cam.rotateZ(roll)
  cam.position.multiplyScalar(size)
  cam.near=.035*size;cam.far=48*size
  cam.updateProjectionMatrix();cam.projectionMatrix.elements[8]=.19*entry*min(1,W/H)
  renderer.setRenderTarget(targets[j]);renderer.render(layer.s,cam)
 }
 renderer.setRenderTarget(null);renderer.render(post,cam)
}

