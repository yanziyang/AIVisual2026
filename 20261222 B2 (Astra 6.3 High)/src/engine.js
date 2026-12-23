'use strict';
const $=s=>document.querySelector(s), V=(...p)=>new T.Vector3(...p), C=c=>new T.Color(c);
const {abs,min,max,pow,exp,sqrt,sin,cos,atan2,PI,floor}=Math,TAU=2*PI,rad=PI/180;
const clamp=x=>min(1,max(0,x)), mix=(a,b,u)=>a+(b-a)*u, frac=x=>x-floor(x);
const ease=u=>(u=clamp(u),u*u*(3-2*u)), ramp=(l,h,x)=>ease((x-l)/(h-l));
let seed=991;
function rand(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const range=(lo,hi)=>mix(lo,hi,rand()),pick=a=>a[floor(rand()*a.length)];
function canvas(w,h=w){let c=document.createElement('canvas');c.width=w;c.height=h;return c.getContext('2d')}
function tex(c,repeat=true){let t=new T.CanvasTexture(c.canvas); if(repeat)t.wrapS=t.wrapT=T.RepeatWrapping;return t}
const renderer=new T.WebGLRenderer({canvas:$('#view'),antialias:true,powerPreference:'high-performance',alpha:false});
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;
const scene=new T.Scene(),camera=new T.PerspectiveCamera(36,16/9,.09,4500);
const plane=new T.Group(), runway=new T.Group();
scene.add(plane,runway);
const sun=new T.DirectionalLight(0xffeed8,2.75),skyLight=new T.HemisphereLight(0xddecff,0xeac5a5,1.55);
scene.add(sun,sun.target,skyLight);sun.castShadow=true;
sun.shadow.mapSize.set(1024,1024);renderer.shadowMap.autoUpdate=false;
Object.assign(sun.shadow.camera,{left:-33,right:33,top:33,bottom:-33,near:5,far:155});
sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00027;sun.shadow.normalBias=.034;
scene.fog=new T.FogExp2(0xe1d7c6,.00265);
const clockU={value:0},spreadU={value:0},duskU={value:0},coatU={value:0};
const stageNames=['Landing gear','Airframe','Cockpit & avionics','Weapons bays','Engines & ducts','Fuel & hydraulics','Skin panels','Flight deck glass'];
const stageTimes=stageNames.map(()=>[]),batches=[];
const noiseCtx=canvas(256),pixels=noiseCtx.createImageData(256,256);
for(let i=0;i<pixels.data.length;i+=4)pixels.data.set([rand()*255,rand()*255,rand()*255,255],i);
noiseCtx.putImageData(pixels,0,0);
const noiseTex=tex(noiseCtx);
const marks=canvas(4096,1664),markTex=tex(marks,false);markTex.anisotropy=4;
const noiseGLSL=`
uniform sampler2D uNoise;
float noise2(vec2 p){
 vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
 return texture2D(uNoise,(i+f+.5)/256.).r;
}
float fbm(vec2 p){
 mat2 R=mat2(1.62,1.19,-1.19,1.62);
 return .5*noise2(p)+.275*noise2(R*p)+.15*noise2(R*R*p)+.075*noise2(R*R*R*p);
}`;
// The same vertex motion drives the visible mesh and its cast shadow.
const rollU={value:0};
const movement=`
attribute vec4 arrival;
attribute float clearance;
#ifdef GEAR
 attribute vec3 wheel;
 uniform float uRoll;
 mat2 rotateWheel(){
  float a=wheel.z>0.0 ? uRoll/wheel.z : 0.0;
  return mat2(cos(a),sin(a),-sin(a),cos(a));
 }
#endif
uniform float uTime, uSpread;
#ifdef SHELL
 varying vec3 bodyPos;
#endif
`;
const moveVertex=`
#include <begin_vertex>
#ifdef GEAR
 transformed.yz=rotateWheel()*(transformed.yz-wheel.xy)+wheel.xy;
#endif
#ifdef SHELL
 bodyPos=position;
#endif
float u=clamp((arrival.w-uTime)/TRAVEL,0.,1.);
transformed+=arrival.xyz*(u*u*(2.45-1.45*u));
transformed.y+=uSpread*LIFT+clearance*smoothstep(21.2,22.44,uTime)*(1.-smoothstep(0.,.5,uSpread));
`;
function material(type,layer,duration,depth=false){
 const hull=type==='skin',glass=type==='glass';
 const mat=depth?new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide}):
 new T.MeshPhongMaterial({side:T.DoubleSide,fog:false,vertexColors:true,shininess:glass?105:hull?42:23,specular:glass?0x46546a:hull?0x484950:0x373737});
 mat.shadowSide=T.DoubleSide;
 mat.defines={TRAVEL:duration.toFixed(3),LIFT:[0,5.72,12.48,18.63,24.94][layer].toFixed(2)};
 if(hull||glass)mat.defines.SHELL=1;
 if(layer===0)mat.defines.GEAR=1;
 mat.onBeforeCompile=sh=>{
  Object.assign(sh.uniforms,{uRoll:rollU,uTime:clockU,uSpread:spreadU,uDusk:duskU,uCoat:coatU,uNoise:{value:noiseTex},uMarks:{value:markTex}});
  sh.vertexShader=movement+sh.vertexShader.replace('#include <begin_vertex>',moveVertex);
  if(!depth&&layer===0)sh.vertexShader=sh.vertexShader.replace('#include <beginnormal_vertex>','#include <beginnormal_vertex>\nobjectNormal.yz=rotateWheel()*objectNormal.yz;');
  if(!depth&&(hull||glass)){
   sh.fragmentShader='varying vec3 bodyPos; uniform float uDusk,uCoat; uniform sampler2D uMarks;\n'+noiseGLSL+'\n'+sh.fragmentShader;
   sh.fragmentShader=sh.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    vec2 p=bodyPos.xz;
    float coated=smoothstep(-1.8,1.8,uCoat-abs(p.x)-.36*(10.-p.y));
    vec4 decal=texture2D(uMarks,(p+vec2(26.5,11.25))/vec2(53.,21.53));
    float n=fbm(p*.98)*.48+noise2(p*8.)*.15+noise2(p*44.)*.10;
    diffuseColor.rgb*= ${glass?'vec3(1.)':'mix(vec3(4.95,4.12,1.97),vec3(1.),coated)'}*(.72+.78*n);
    ${glass?'':'if(bodyPos.y>3.12) diffuseColor.rgb=mix(diffuseColor.rgb,decal.rgb*decal.rgb,decal.a*coated);else if(bodyPos.y<2.92){vec2 seam=abs(fract(vec2(p.x*.392,(p.y+.10)*.492)+.5)-.5);float joint=1.-smoothstep(.002,.011,min(seam.x,seam.y));diffuseColor.rgb*=1.-.48*joint*coated;}'}
   `).replace('#include <opaque_fragment>',`
    vec3 V=normalize(vViewPosition);
    float rim=pow(1.-max(0.,dot(normal,V)),3.);
    vec3 R=inverseTransformDirection(reflect(-V,normal),viewMatrix);
    vec3 skylight=mix(vec3(.40,.56,.78),vec3(.90,.55,.41),uDusk);
    float h=1.-smoothstep(.01,.45,abs(R.y));
    outgoingLight+=skylight*(.25+.75*smoothstep(-.08,.12,R.y))*(.64+h*.68)*${glass?'(.015+rim*.31)':'(.018+rim*.19)'};
    #include <opaque_fragment>
   `);
  }
 };
 mat.customProgramCacheKey=()=>type+layer+(depth?'depth':'lit');
 return mat
}
const templates=new Map(), colors=new Map();
function template(key,create){if(!templates.has(key))templates.set(key,create());return templates.get(key)}
function color(k){if(typeof k!=='number')return k;if(!colors.has(k))colors.set(k,C(k));return colors.get(k)}
let batch,time,delta,stage,groupStart,rolling=null;
const identity=new T.Quaternion(),up=V(0,1,0),axisX=V(1,0,0),axisZ=V(0,0,1);
const rotation=(a,b,c)=>new T.Quaternion().setFromEuler(new T.Euler(a,b,c));
const along=d=>new T.Quaternion().setFromUnitVectors(up,d);
const defaultShift=()=>[range(-2,2),range(3,6),range(-2,2)];
function begin(st,layer,duration,type='metal'){
 stage=st;batch={layer,duration,type,parts:[]};batches.push(batch);arrive(0,[0,0,0])
}
function arrive(t,shift=defaultShift()){time=t;delta=shift;groupStart=t}
function add(geo,c,p=[0,0,0],s=[1,1,1],q=identity,delay=0){
 const t=time+delay;
 batch.parts.push({geo,c:color(c),p,s,q,t,shift:delta,rolling});stageTimes[stage].push(t);
}
function box(p,s,c,q=identity,delay=0){add(template('box',()=>new T.BoxGeometry()),c,p,s,q,delay)}
function cyl(p,r,h,c,dir=up,n=12,delay=0,ratio=1){
 add(template('c'+n+'/'+ratio,()=>new T.CylinderGeometry(1,ratio,1,n)),c,p,[r,h,r],along(dir),delay)
}
function rod(a,b,r,c,n=7,delay=0){
 const v=V(...b).sub(V(...a));cyl(a.map((x,i)=>(x+b[i])/2),r,v.length(),c,v.normalize(),n,delay)
}
function beam(a,b,w,h,c,delay=0){
 let v=V(...b).sub(V(...a)),q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().lookAt(v,V(),up));
 box(a.map((x,i)=>(x+b[i])/2),[w,h,v.length()],c,q,delay)
}
function ring(p,r,b,c,axis=axisZ,n=24,m=6,delay=0){
 let k=Math.round(b/r*1000)/1000;
 add(template('o'+k+'-'+n+'-'+m,()=>new T.TorusGeometry(1,k,m,n)),c,p,[r,r,r],new T.Quaternion().setFromUnitVectors(axisZ,axis),delay)
}
function tube(points,r,c,delay=0,segments=16){
 let path=new T.CatmullRomCurve3(points.map(p=>V(...p)));
 add(new T.TubeGeometry(path,segments,r,6,false),c,undefined,undefined,undefined,delay)
}
function surface(nx,ny,point,normal){
 const v=[],idx=[],n=[];
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
  let a=i/nx,b=j/ny,k=j*(nx+1)+i;
  v.push(...point(a,b));if(normal)n.push(...normal(a,b));
  if(i<nx&&j<ny)idx.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1)
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(idx);
 if(normal)g.setAttribute('normal',new T.Float32BufferAttribute(n,3));else g.computeVertexNormals();
 return g
}
// Bake transforms once. A sorted index prefix draws only the parts already in flight.
function bake(b){
 let nv=0,ni=0;b.parts.sort((a,b)=>a.t-b.t);
 for(let {geo:g} of b.parts){nv+=g.attributes.position.count;ni+=g.index.count}
 let positions=new Float32Array(nv*3),normals=new Float32Array(nv*3),col=new Uint8Array(nv*3),arr=new Float32Array(nv*4),idx=new Uint32Array(ni),v=V(),n=V(),i=0,j=0;
 const inset=new Float32Array(nv),pivot=b.layer===0?new Float32Array(nv*3):null;
 b.ends=[];b.times=[];
 for(let {geo,c,p,s,q,t,shift,rolling} of b.parts){
  let data=geo.attributes;
  for(let k of geo.index.array)idx[j++]=i+k;
  for(let k=0;k<data.position.count;k++,i++){
   v.fromBufferAttribute(data.position,k);v.set(v.x*s[0],v.y*s[1],v.z*s[2]).applyQuaternion(q);
   positions[i*3]=v.x+p[0];positions[i*3+1]=v.y+p[1];positions[i*3+2]=v.z+p[2];
   if(rolling)pivot.set(rolling,i*3);
   if(b.layer===2||b.layer===3){
    // Keep flanges underneath the fitted panels during the transition to the final shell.
    const x=positions[3*i],y=positions[3*i+1],d=10-positions[3*i+2],ax=abs(x);
    let hi=skin(x,d)-.088,lo=skin(x,d,false)+.089;
    if(ax>3.29&&ax<6.46&&d>5.7&&d<13.09)hi+=.55;
    inset[i]=max(lo,min(y,hi))-y;
   }
   n.fromBufferAttribute(data.normal,k);n.set(n.x/s[0],n.y/s[1],n.z/s[2]).applyQuaternion(q).normalize().toArray(normals,i*3);
   col[3*i]=Math.round(c.r*255);col[3*i+1]=Math.round(c.g*255);col[3*i+2]=Math.round(c.b*255);
   arr[i*4]=shift[0];arr[i*4+1]=shift[1];arr[i*4+2]=shift[2];arr[i*4+3]=t
  }
  b.ends.push(j);b.times.push(t)
 }
 let geom=new T.BufferGeometry();if(pivot)geom.setAttribute("wheel",new T.BufferAttribute(pivot,3));geom.setAttribute("clearance",new T.BufferAttribute(inset,1));geom.setIndex(new T.BufferAttribute(idx,1));
 for(let [k,a,size,norm] of [['position',positions,3],['normal',normals,3],['color',col,3,true],['arrival',arr,4]])geom.setAttribute(k,new T.BufferAttribute(a,size,norm));
 let mesh=new T.Mesh(geom,material(b.type,b.layer,b.duration));mesh.customDepthMaterial=material(b.type,b.layer,b.duration,true);
 mesh.frustumCulled=false;mesh.castShadow=mesh.receiveShadow=true;plane.add(mesh);b.mesh=mesh;b.parts=null;
}
function upper(a,t){let i=0,j=a.length;while(i<j){let k=(i+j)>>1;if(a[k]>t)j=k;else i=k+1}return i}
function drawPlane(t,spread){
 clockU.value=t;spreadU.value=spread;coatU.value=mix(-3,37,ramp(26.25,27.85,t));
 for(let b of batches){
  let count=upper(b.times,t+b.duration);
  b.mesh.visible=count>0 && (!(b.layer===2||b.layer===3)||t<26.45||spread>0);
  b.mesh.geometry.setDrawRange(0,b.ends[count-1]||0)
 }
}

