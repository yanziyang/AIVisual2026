// The shared surface shader: baked lamp grid, moon with shadow map, torch, flashes, snow cover, wet reflections, fog.
const SKY_GLSL = `
uniform vec3 uSun,uSkyUp,uSkyDn,uFog; uniform float uDawn,uAurora,uTime;
vec3 skyBase(vec3 d){
  float h=max(d.y,0.);
  vec3 c=mix(uFog,uSkyUp*1.05,1.-exp(-h*5.));
  float s=max(dot(normalize(vec3(d.x,d.y*1.8,d.z)),normalize(vec3(.25,.02,-1.))),0.);
  c+=vec3(1.0,.42,.17)*pow(s,5.)*exp(-h*7.)*(.05+1.5*uDawn)+vec3(1.,.36,.30)*pow(s,2.)*exp(-h*2.6)*.5*uDawn+vec3(.5,.22,.4)*exp(-h*2.)*.16*uDawn;
  return c;
}`;
const FOG_GLSL = `
uniform float uFogK;
vec3 fogged(vec3 c,vec3 wp,vec3 cam){
  vec3 v=wp-cam; float d=length(v); float hf=exp(-max(min(wp.y,cam.y+v.y*.5),0.)*.05);
  float f=1.-exp(-d*uFogK*hf); vec3 fc=uFog+vec3(1.0,.42,.17)*pow(max(dot(v/max(d,.001),normalize(vec3(.25,.02,-1.))),0.),5.)*(.03+.5*uDawn);
  return mix(c,fc,f);
}`;
const VERT = `
precision highp float; precision highp int;
in vec3 position,normal; in vec2 uv; in vec3 color; in vec4 mat;
#ifdef BONES
in vec3 bone; uniform mat4 uBones[BONES];
#endif
uniform mat4 modelMatrix,viewMatrix,projectionMatrix;
out vec3 vW,vN,vC; out vec2 vUv; out vec4 vM; flat out int vL;
void main(){
  vec4 p=vec4(position,1.); vec3 n=normal;
  #ifdef BONES
  mat4 b=uBones[int(bone.x+.5)]*(1.-bone.z)+uBones[int(bone.y+.5)]*bone.z; p=b*p; n=mat3(b)*n;
  #endif
  vec4 w=modelMatrix*p; vW=w.xyz; vN=mat3(modelMatrix)*n; vC=color; vUv=uv; vL=int(mat.x*255.+.5); vM=mat;
  gl_Position=projectionMatrix*viewMatrix*w;
}`;
const LIGHT_GLSL = `
uniform sampler2D uGridA,uGridB; uniform vec4 uGridBox; uniform float uPower;
void gridAt(vec3 p,out vec3 c,out vec3 dir,out float sky){
  vec2 g=(p.xz-uGridBox.xy)/uGridBox.zw;
  if(g.x<0.||g.y<0.||g.x>1.||g.y>1.){c=vec3(0);dir=vec3(0,1,0);sky=1.;return;}
  vec4 a=texture(uGridA,g),b=texture(uGridB,g); sky=mix(a.a,1.,smoothstep(3.9,9.,p.y)); vec3 D=b.xyz,Lv=D-vec3(0,p.y-1.,0);
  float r=(dot(D,D)+2.5)/(dot(Lv,Lv)+2.5); c=a.rgb*min(r,3.5)*mix(1.,uPower,b.w); dir=Lv/max(length(Lv),.05);
}`;
const FRAG = `
precision highp float; precision highp int; precision highp sampler2DArray; precision highp sampler2DShadow;
in vec3 vW,vN,vC; in vec2 vUv; in vec4 vM; flat in int vL;
layout(location=0) out vec4 o;
uniform sampler2DArray uTex,uNrm; uniform vec3 uCam,uSunCol; uniform sampler2DShadow uShadow; uniform mat4 uShadowM; uniform float uShadowOn;
uniform vec4 uDynP[4]; uniform vec3 uDynC[4]; uniform vec3 uSpecP[6],uSpecC[6]; uniform float uTorch; uniform vec3 uTorchP,uTorchD;
uniform float uFlash,uFade,uScroll;
${SKY_GLSL}${FOG_GLSL}${LIGHT_GLSL}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float shadowAt(vec3 p){
  vec4 s=uShadowM*vec4(p,1.); vec3 q=s.xyz/s.w; if(q.x<.01||q.y<.01||q.x>.99||q.y>.99||q.z>1.)return 1.;
  float t=1./1536.; float r=texture(uShadow,q+vec3(-t,-t*.4,0))+texture(uShadow,q+vec3(t*.4,-t,0))+texture(uShadow,q+vec3(t,t*.4,0))+texture(uShadow,q+vec3(-t*.4,t,0));
  vec2 e=smoothstep(vec2(.5),vec2(.42),abs(q.xy-.5)); return mix(1.,r*.25,e.x*e.y);
}
void main(){
  vec3 N=normalize(vN),V=uCam-vW; float dist=length(V); V/=dist;
  #ifdef DOUBLE
  if(!gl_FrontFacing)N=-N;
  #endif
  vec4 tx=texture(uTex,vec3(vUv,float(vL))),nx=texture(uNrm,vec3(vUv,float(vL)));
  float rough=clamp(vM.y*nx.b*1.35,.05,1.); vec3 base=vC*vC*tx.rgb*1.25;
  vec3 wq=vW;
  #ifdef SCROLL
  wq.z+=uScroll;
  #endif
  vec3 Ng=N; vec2 nn=(nx.rg-.5)*2.;
  if(dist<45.){ vec3 a=dFdx(vW),b=dFdy(vW); vec2 c=dFdx(vUv),d=dFdy(vUv); vec3 T=cross(b,N)*c.x+cross(N,a)*d.x,B=cross(b,N)*c.y+cross(N,a)*d.y; float m=max(dot(T,T),dot(B,B)); if(m>0.){m=inversesqrt(m); N=normalize(N+(T*nn.x+B*nn.y)*m*1.1*smoothstep(45.,15.,dist));} }
  float spec=.04, metal=0.;
  if(vL==7){metal=.55*vM.y;}
  // snow settles on whatever faces up
  float sn=0.;
  #ifndef BONES
  if(vM.w>.004){ vec4 s2=texture(uTex,vec3(wq.xz*.09,6.)); float k=Ng.y+(tx.a-.5)*.35+(s2.a-.5)*.3; sn=smoothstep(1.05-vM.w*.75,1.25-vM.w*.75,k)*step(.1,Ng.y); 
    vec4 sc=texture(uTex,vec3(wq.xz*.25,6.)); base=mix(base,vec3(.80,.86,.95)*sc.rgb,sn); rough=mix(rough,.85,sn); N=normalize(mix(N,Ng+vec3(nn.x,0.,nn.y)*.15,sn)); }
  #endif
  vec3 lc,ld; float sky; gridAt(vW+Ng*.45,lc,ld,sky);
  float ndl=max(dot(N,uSun),0.); float sh=1.; if(uShadowOn>.5&&ndl>0.&&sky>.02)sh=shadowAt(vW+Ng*.05);
  float up=N.y*.5+.5; vec3 amb=mix(uSkyDn,uSkyUp,up)*(.06+.94*sky)*(.55+.45*tx.a*0.+.45);
  vec3 diff=amb+uSunCol*ndl*sh*min(sky*4.,1.);
  float gl2=dot(N,ld); diff+=lc*(max(gl2,0.)*.82+.18);
  vec3 sp=vec3(0); float a2=rough*rough; a2*=a2; vec3 H; float nh;
  H=normalize(uSun+V); nh=max(dot(N,H),0.); float den=nh*nh*(a2-1.)+1.; sp+=uSunCol*ndl*sh*sky*a2/(den*den+1e-4)*.25;
  H=normalize(ld+V); nh=max(dot(N,H),0.); den=nh*nh*(a2-1.)+1.; sp+=lc*max(gl2,0.)*a2/(den*den+1e-4)*.2;
  for(int i=0;i<4;i++){ if(uDynP[i].w>0.){ vec3 l=uDynP[i].xyz-vW; float d2=dot(l,l); vec3 ln=l*inversesqrt(d2+1e-4); float f=1./(1.+d2)*smoothstep(uDynP[i].w*uDynP[i].w,0.,d2); vec3 c=uDynC[i]*f*max(dot(N,ln)*.85+.15,0.); diff+=c; sp+=c*rough*0.; } }
  #ifndef VIEWMODEL
  if(uTorch>0.){ vec3 l=uTorchP-vW; float d=length(l); l/=d; float c=dot(-l,uTorchD); float cone=smoothstep(.86,.985,c)*.75+smoothstep(.55,.95,c)*.16; vec3 k=vec3(1.,.95,.86)*cone*uTorch*15./(3.+d*d*.42); diff+=k*max(dot(N,l),0.); H=normalize(l+V); nh=max(dot(N,H),0.); den=nh*nh*(a2-1.)+1.; sp+=k*a2/(den*den+1e-4)*.12; }
  #else
  diff+=vec3(.5,.55,.6)*uTorch*.09*(N.y*.5+.6);
  #endif
  float fr=pow(1.-max(dot(N,V),0.),5.); float F=mix(spec,1.,fr)*(1.-rough*.85); vec3 Fc=mix(vec3(F),base*(.6+fr),metal);
  vec3 R=reflect(-V,N); vec3 env=skyBase(vec3(R.x,abs(R.y),R.z))*(.08+.92*sky)*mix(1.,.55,rough)+lc*.12;
  if(rough<.62&&Ng.y>.7&&sn<.5){ // lamp streaks on ice and wet stone
    for(int i=0;i<6;i++){ vec3 l=uSpecP[i]-vW; float d2=dot(l,l); vec3 h=normalize(l*inversesqrt(d2)+V); vec3 nq=normalize(vec3(N.x*.5,N.y,N.z*.5)); float q=max(dot(nq,h),0.); float r2=.004+a2; float dd=q*q*(r2-1.)+1.; sp+=uSpecC[i]*r2/(dd*dd)*.16/(1.+d2*.012)*(1.-sn); } }
  vec3 c=base*(1.-metal*.75)*diff+env*Fc+sp*mix(vec3(1.),base*2.5,metal);
  float em=vM.z; if(em>.004){ float on=1.; if(vL==13)on=mix(.02,1.,step(.02,em)); c+=vC*vC*tx.rgb*em*em*14.*on*mix(1.,uPower,step(.95,1.-sky)); }
  c+=vec3(1.,.5,.3)*uFlash;
  c=fogged(c,vW,uCam);
  o=vec4(c,1.);
}`;
const allU = Object.fromEntries(Object.entries(U));
function surfaceMat(defs = {}, extra = {}, opt = {}) { return new RawShaderMaterial(Object.assign({ glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG, defines: defs, uniforms: Object.assign({}, U, { uFlash: { value: 0 }, uFade: { value: 1 } }, extra) }, opt)); }
const DEPTH_VERT = `precision highp float; in vec3 position;
#ifdef BONES
in vec3 bone; uniform mat4 uBones[BONES];
#endif
uniform mat4 modelMatrix,viewMatrix,projectionMatrix; void main(){ vec4 p=vec4(position,1.);
#ifdef BONES
p=(uBones[int(bone.x+.5)]*(1.-bone.z)+uBones[int(bone.y+.5)]*bone.z)*p;
#endif
gl_Position=projectionMatrix*viewMatrix*modelMatrix*p; }`;
const DEPTH_FRAG = `precision mediump float; layout(location=0) out vec4 o; void main(){ o=vec4(1.); }`;
const NB = 17;   // bones per soldier
const matWorld = surfaceMat(), matProp = surfaceMat(), matDouble = surfaceMat({ DOUBLE: 1 }, {}, { side: THREE.DoubleSide });
const depthWorld = new RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: DEPTH_VERT, fragmentShader: DEPTH_FRAG, side: THREE.DoubleSide });
