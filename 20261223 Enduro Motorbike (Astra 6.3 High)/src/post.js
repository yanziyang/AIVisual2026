// Depth-dependent lens and shutter integration for the passing scenery.
scenery.depthTexture=new T.DepthTexture(4,4,T.UnsignedIntType)
depth.value=scenery.depthTexture
const plane=new T.Scene(),blur=new T.ShaderMaterial({depthTest:false,depthWrite:false,
 uniforms:{inputFrame:U(scenery.texture),zTex:depth,motion:cameraMotion,focus,pixel:texel},
 vertexShader:finish.vertexShader,fragmentShader:`varying vec2 st;
 uniform sampler2D inputFrame,zTex;uniform mat4 motion;uniform float focus;uniform vec2 pixel;
 void main(){
 float dep=texture2D(zTex,st).x;
 vec4 p=motion*vec4(2.*st-1.,2.*dep-1.,1.);
 vec2 v=(.5+.5*p.xy/p.w-st);
 float dist=.018/(1.000106-dep);
 float blur=clamp(3.1*abs(1./dist-1./focus),.24,9.);
 vec3 c=vec3(0.);
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00583))));
 for(int i=0;i<16;i++){
 float t=(float(i)+noise)/16.;
 vec2 jitter=vec2(cos(float(i)*2.4),sin(float(i)*2.4))*sqrt(t)*blur*pixel;
 c+=texture2D(inputFrame,st+v*(t-.5)+jitter).rgb;
 }
 gl_FragColor=vec4(c/16.,1.);
 }`})
mesh(plane,new T.PlaneGeometry(2,2),blur)
const sprayScene=new T.Scene()
let sprayMat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:clockU,rain:rainU},vertexShader:`
 uniform float time,rain;attribute vec3 tint;varying vec4 c;
 void main(){
 float life=fract(position.x+time*tint.x);
 float side=position.y;
 float len=tint.z;
 float z=position.z+life*len;
 float h=.04+life*(tint.y-1.85*life);
 float x=side*(.039+life*.55);
 vec3 p=vec3(x,h,z);
 if(position.z>4.){
 p=vec3(side*4.,mod(tint.y*4.-time*5.,4.),mod(len*5.+time*15.,9.)-4.5);
 c=vec4(.84,.9,1.,.145*rain);
 }else{
 c=vec4(mix(vec3(.19,.145,.106),vec3(.71,.67,.58),step(.36,position.x)),(1.-life)*(.37+.12*rain));
 }
 vec4 a=modelViewMatrix*vec4(p,1.);
 gl_Position=projectionMatrix*a;
 gl_PointSize=clamp((position.z>4.?3.:4.+2.8*tint.x)/-a.z,1.,16.);
 }`,fragmentShader:`varying vec4 c;void main(){vec2 a=gl_PointCoord-.5;
 float f=1.-smoothstep(.07,.25,dot(a,a));gl_FragColor=vec4(c.rgb,c.a*f);}`})
let ps=[],cs=[],pr=rng(1234)
for(let i=0;i<5200;i++){
 let rain=i>2750
 ps.push(pr(),pr()*2-1,rain?6:i<2130?.74:-.65)
 cs.push(1.6+pr()*1.6,pr()*(i<2130?2.9:1.15)+.22,(i<2130?3.81:.97)*(.4+pr()))
}
const dust=new T.Points(geometry(ps,null,Array.from({length:5200},(_,i)=>i),cs),sprayMat);dust.frustumCulled=false;sprayScene.add(dust)
const reflected=cam.clone()
function frame(t,v=0,w=false,rain=1){
 viewIndex=v;wire=w;rainU.value=rain;clockU.value=t
 renderer.info.reset()
 let q=pose(t)
 animate(q,t);cameraRig(q,t,v)
 sky.position.copy(outside.position)
 renderer.setRenderTarget(puddle);renderer.clear();terrain.visible=false;renderer.render(world,mirrorCam)
 if(shot!==2&&shot!==3){
 reflected.copy(mirrorCam);reflected.position.applyMatrix4(terrainMat.uniforms.localRoad.value)
 reflected.quaternion.premultiply(carQ.clone().invert());reflected.updateMatrixWorld(true)
 renderer.clearDepth();renderer.render(car,reflected)
 }
 terrain.visible=true
 {renderer.autoClear=true;probe.update(renderer,world);renderer.autoClear=false}
 renderer.setRenderTarget(scenery);renderer.clear();renderer.render(world,outside)
 renderer.setRenderTarget(filmBuffer);renderer.clear();renderer.render(plane,flatCam);renderer.render(car,cam)
 renderer.render(sprayScene,cam)
 if(wire)compare()
 resolveFrame(t,q)
}

