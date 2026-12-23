// All shading. One film frame is the average of several complete renders ("samples"). Each has its own instant in
// the shutter, lens position, sub-pixel offset and skylight direction, so blur and soft light come out of the average.
const NL = 6, NP = 9; // shadowed lights, unshadowed point lights
const G_COMMON = `
float ign(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float h11(float n){return fract(sin(n)*43758.5453);}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
uniform vec3 uCam;uniform float uTime,uJ;
uniform int uNL,uNP;uniform vec4 uLP[${NL}],uLD[${NL}],uLC[${NL}];uniform mat4 uLM[${NL}];uniform vec4 uPP[${NP}],uPC[${NP}];
uniform sampler2DArrayShadow uSh;uniform sampler2D uNz;
uniform vec4 uFog;uniform vec3 uFogA;
// light i at p: irradiance colour, direction to it in L. uLP.w=1: distant sun. uLD.w: cos of the outer edge, uLC.w: softness of the edge
vec3 lit(int i,vec3 p,out vec3 L){
 if(uLP[i].w>.5){L=-uLD[i].xyz;return uLC[i].rgb;}
 vec3 d=uLP[i].xyz-p;float r2=dot(d,d);L=d*inversesqrt(r2);float c=dot(-L,uLD[i].xyz);
 return uLC[i].rgb*smoothstep(uLD[i].w,uLD[i].w+uLC[i].w,c)/(r2+.6);}
float sh1(int i,vec3 p,vec2 o){vec4 q=uLM[i]*vec4(p,1.);if(q.w<.1)return 1.;q.xyz=q.xyz/q.w*.5+.5;q.xy+=o;if(max(abs(q.x-.5),abs(q.y-.5))>.499)return uLP[i].w>.5?1.:0.;return texture(uSh,vec4(q.xy,float(i),q.z-.00002));}
float fogT(vec3 p){vec3 d=p-uCam;float l=length(d);float a=exp(-max(uCam.y,0.)*uFog.y),b=exp(-max(p.y,0.)*uFog.y);float k=max(p.y,0.)-max(uCam.y,0.);float m=abs(k)<.05?.5*(a+b):(a-b)/(uFog.y*k);return exp(-l*(uFog.x*m+uFog.z));}
`;
const G_SKY = `
uniform vec3 uZen,uHor,uSunD,uSunG;uniform float uCloud,uFlashSky;
float cf(vec2 p){return texture(uNz,p).r*.55+texture(uNz,p*2.7+.37).r*.28+texture(uNz,p*7.1+.71).r*.17;}
vec3 sky(vec3 d){float y=max(d.y,0.);vec3 c=mix(uHor,uZen,pow(y,.5));float s=max(dot(d,uSunD),0.);c+=uSunG*(pow(s,6.)*.25+pow(s,60.)*.6+pow(s,900.)*4.);
 vec2 p=d.xz/(y+.16)*.10+uTime*vec2(.0008,.0004);float a=cf(p),b=cf(p+uSunD.xz*.03+.01);float m=smoothstep(.36,.66,a)*smoothstep(-.02,.22,d.y)*uCloud;
 vec3 cc=mix(uHor,uZen,.45)*(.55+1.6*clamp(.5+(a-b)*4.,0.,1.))+uSunG*.30*pow(s,5.)*(1.2-a);c=mix(c,cc,m);
 c+=uFlashSky*vec3(.55,.65,1.)*(.25+a*a*2.4)*smoothstep(-.05,.35,d.y+.15);return c;}
`;
const VS_MESH = `
layout(location=0) in vec3 aPos;layout(location=1) in vec4 aNrm;layout(location=2) in vec2 aUv;layout(location=3) in vec4 aCol;layout(location=4) in vec4 aMi;layout(location=5) in vec4 aBo;
uniform mat4 uVP,uM;
#ifdef SKIN
uniform mat4 uB[16];
#endif
invariant gl_Position;out vec3 vP,vN,vO,vG;out vec2 vUv;out vec4 vC;flat out vec4 vMi;
void main(){vO=aPos;vG=aNrm.xyz;vUv=aUv;vC=aCol;vMi=aMi;
#ifdef SKIN
 mat4 M=uB[int(aBo.x)]*(aBo.z/255.)+uB[int(aBo.y)]*(1.-aBo.z/255.);
#else
 mat4 M=uM;
#endif
 vec4 p=M*vec4(aPos,1.);vP=p.xyz;vN=mat3(M)*aNrm.xyz;gl_Position=uVP*p;}`;
const FS_DEPTH = `void main(){}`;
const FS_MESH = G_COMMON + G_SKY + `
in vec3 vP,vN,vO,vG;in vec2 vUv;in vec4 vC;flat in vec4 vMi;out vec4 oC;
uniform sampler2DArray uTA,uTN;uniform sampler2D uDecal,uRefl;uniform vec4 uRes;uniform float uClip,uEmit;
uniform sampler2DArrayShadow uSkyMap;uniform mat4 uSkyM;uniform float uSkyLay;uniform vec3 uSkyDir,uSkyL,uAmb,uGrd;uniform vec4 uBlob[12];uniform vec4 uVan;uniform float uNormals;
uniform float uWater,uRain,uReveal,uWave;uniform vec3 uWaterC;uniform vec2 uWet;uniform vec4 uRing[4];
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d+1e-5);}
float shadow(int i,vec3 p,vec3 n,float rnd){float s=0.;
#ifdef REFL
 return sh1(i,p+n*.05,vec2(0));
#else
 float rad=uLP[i].w>.5?.0011:.0016;for(int k=0;k<4;k++){float a=6.2832*(rnd+float(k)*.618034),r=sqrt((float(k)+fract(rnd*7.3))/4.);s+=sh1(i,p+n*.045,vec2(cos(a),sin(a))*r*rad);}return s*.25;
#endif
}
// ripple rings of raindrops: slope at p
vec2 drops(vec2 p){vec2 s=vec2(0.);for(int k=0;k<2;k++){vec2 q=p*(k==0?2.6:4.3)+float(k)*17.3;vec2 c=floor(q);float h=h21(c+3.),t=uTime*(1.1+h*.6)+h*9.;float id=floor(t);t=fract(t);vec2 o=vec2(h21(c+id*1.7),h21(c.yx+id*2.3+9.))*.5+.25;vec2 d=fract(q)-o;float r=length(d),w=r-t*.34;s+=d/max(r,.01)*sin(w*62.)*exp(-w*w*900.)*(1.-t)*(1.-t);}return s;}
void main(){
 if(vP.y<uClip)discard;
 int k=int(vMi.y+.5);float lay=vMi.x;vec3 N=normalize(vN),Vv=uCam-vP;float dst=length(Vv);vec3 V=Vv/dst;if(dot(N,V)<0.)N=-N;
 if(uNormals>0.){oC=vec4((N*.49+.5)*.48,1);return;}
 if(k==2){vec3 e=vC.rgb*vC.rgb*uEmit*(.06+.94*pow(max(dot(N,V),0.),.7));oC=vec4(min(e,vec3(40.)),1);return;}
 vec2 sp=gl_FragCoord.xy;float rnd=fract(ign(sp)+uJ*.61803399),rn2=fract(ign(sp.yx+47.)+uJ*.75487767);
 vec3 alb;vec3 n=N;float ro,ao=vC.a,me=vMi.w/255.,F0;vec3 extra=vec3(0);vec3 rf=vec3(0);bool ground=k==3;
 if(ground){
  vec2 u=vP.xz;float a1=texture(uNz,u*.017).r,a2=texture(uNz,u*.071+.3).r,a3=texture(uNz,u*.31+.7).r;
  vec4 A=texture(uTA,vec3(u*.23,0.)),B=texture(uTN,vec3(u*.23,0.)),A2=texture(uTA,vec3(u.yx*.071+.3,0.)),B2=texture(uTN,vec3(u.yx*.071+.3,0.));
  float hgt=A.a*.45+A2.a*.55;float rut=smoothstep(.35,.8,texture(uNz,vec2(u.x*.055,u.y*.004)+.13).r)*.25;
  float lev=(a1*.55+a2*.30+a3*.15-.5)*1.7+(hgt-.5)*.75-rut*.6;float pud=uWater>.5?1.:smoothstep(uWet.x+.06,uWet.x-.03,lev);
  alb=A.rgb*A.rgb*mix(.7,1.25,a1)*vC.rgb*2.;ro=mix(.36,.5,hgt)+.1*a3;vec2 sl=(B.xy*2.-1.)*.75+(B2.xy*2.-1.).yx*.6;
  float edge=smoothstep(uWet.x+.35,uWet.x,lev);ro=mix(ro,.26,edge);alb*=mix(1.,.6,edge);
  vec2 ws=(texture(uNz,u*.13+uTime*vec2(.011,.007)).gb-.5)*.05+(texture(uNz,u.yx*.31-uTime*vec2(.013,.019)).gb-.5)*.05;
  if(uWave>0.){ws*=1.+uWave*2.;ws+=uWave*((texture(uNz,u*.021+uTime*vec2(.006,.010)).gb-.5)*.55+(texture(uNz,u.yx*.047-uTime*vec2(.009,.005)).gb-.5)*.5);ws/=1.+dst*.012;}
  if(uRain>0.&&dst<45.)ws+=drops(u)*.30*uRain*smoothstep(45.,8.,dst);
  for(int i=0;i<4;i++)if(uRing[i].w>0.){vec2 d=u-uRing[i].xy;float r=length(d),w=r-uRing[i].z;ws+=d/max(r,.05)*sin(w*9.)*exp(-w*w*2.2)*uRing[i].w;}
  sl*=.44;ws*=.95;
  float x=abs(u.x),z=abs(mod(u.y+24.,48.)-24.);
  float marks=max(1.-smoothstep(.05,.09,abs(x-6.65)),(1.-smoothstep(.06,.093,min(abs(x-3.45),x)))*step(mod(u.y,6.),2.75));
  if(z<2.2&&x<6.65)marks=step(.46,fract(x+.27));
  if(z>3.3&&z<3.65&&x<6.65)marks=1.;
  alb=mix(alb,vec3(.39,.395,.36),marks*smoothstep(.19,.46,A.a));
  sl=mix(sl,ws,pud);ro=mix(ro,.05,pud);n=normalize(vec3(-sl.x,1.,-sl.y));
  if(uWater>.5)alb=uWaterC;else alb=mix(alb,alb*.35,pud);F0=mix(.035,.022,pud);
  float nv=max(dot(n,V),.02);float F=F0+(max(1.-ro,F0)-F0)*pow(1.-nv,5.);
  vec2 uv=sp*uRes.zw;vec2 off=vec2(-n.x*.10*(V.z>=0.?1.:-1.),0.);vec3 rt=normalize(vec3(V.z,0.,-V.x)),fw=vec3(V.x,0.,V.z);off=vec2(dot(n,rt),dot(n,normalize(fw+1e-4)))*vec2(.13,.30)*(.3+.7/(1.+dst*.05));
  vec2 jt=(vec2(rnd,rn2)-.5)*vec2(.018,.13)*ro*2.;rf=texture(uRefl,clamp(uv+off+jt,.003,.997)).rgb*F*mix(.33,.87,pud);
  float m=1.;for(int i=0;i<12;i++){vec3 q=uBlob[i].xyz-vP;float r=uBlob[i].w;m*=1.-.6*exp(-dot(q.xz,q.xz)/(r*r))*smoothstep(1.6,0.,abs(q.y));}ao*=m;
 }else{
  float sc=lay<.5?.4:lay<1.5?.45:lay<2.5?.5:lay<3.5?2.6:lay<4.5?.4:lay<5.5?3.:lay<6.5?3.:3.4;
  vec3 g=normalize(vG),w=pow(abs(g),vec3(5.));w/=w.x+w.y+w.z;vec3 q=vO*sc,dx=dFdx(q),dy=dFdy(q);float r=rn2;vec2 u,ux,uy;int ax;
  if(r<w.x){u=q.zy;ux=dx.zy;uy=dy.zy;ax=0;}else if(r<w.x+w.y){u=q.xz;ux=dx.xz;uy=dy.xz;ax=1;}else{u=q.xy;ux=dx.xy;uy=dy.xy;ax=2;}
  vec4 A=textureGrad(uTA,vec3(u,lay),ux,uy),B=textureGrad(uTN,vec3(u,lay),ux,uy);alb=A.rgb*A.rgb*vC.rgb*2.;ro=B.z*(vMi.z/127.5);ao*=B.w;vec2 b=B.xy*2.-1.;float ns=1.;

  if(k>=7 && k<=10){
   vec3 photo=texture(uDecal,vUv).rgb; photo*=photo;
   float window=1.-smoothstep(.035,.18,photo.g);
   if(k==7||k==8){
     alb=photo*vC.rgb*1.45;
     vec2 grid=vec2(vUv.x*10.,vUv.y*8.);
     float occ=h21(floor(grid)+floor(vP.xz*.021)*5.);
     vec2 f=abs(fract(grid)-.5);
     float litwin=step(.88,occ)*smoothstep(.31,.24,f.x)*smoothstep(.34,.28,f.y);
     extra=(k==7?litwin*window*sqrt(photo.r)*.85:smoothstep(.07,.54,photo.r)*.32)*vec3(1.,.48,.16);
     ro=mix(.78,.21,window);ns=.1;me=.0;
   }else{
     alb=photo*.87;ro=.35;ns=.09;me=.0;if(k==10)extra=photo*1.65;
   }
  }
  if(k==11){alb=vC.rgb*(.83+.20*A.g);ro=.235;ns=.05;}
  if(k==12){alb*=.8;ns=.12;}
  vec3 bn=ax==0?vec3(0.,b.y,b.x):ax==1?vec3(b.x,0.,b.y):vec3(b.x,b.y,0.);mat3 Mr;bn=bn*ns;
  // object to world for the bump: rotate by the change from vG to N
  vec3 a=g,c=normalize(vN);vec3 vx=cross(a,c);float cs=dot(a,c);vec3 bw=abs(cs)>.9999?bn*sign(cs):bn*cs+cross(vx,bn)+vx*dot(vx,bn)/(1.+cs);n=normalize(N+bw*.8);
  F0=.04;float up=smoothstep(.2,.9,N.y)*uRain;ro=mix(ro,.16,up*.65);alb*=1.-.35*up;ro=mix(ro,ro*.62,uRain*.6*step(.5,uRain));
  if(k==4){alb=vec3(.003,.007,.012);ro=.083;F0=.065;n=normalize(mix(N,n,.04));
   vec3 R=reflect(-V,n);
   vec2 st=vec2(vP.z+R.z*14./max(.2,abs(R.x)),vP.y+R.y*14./max(.2,abs(R.x)));
   vec3 street=texture(uDecal,fract(st*vec2(.0625,-.0625))*.5).rgb;
   extra=street*street*vec3(.06,.098,.14)*smoothstep(-4.,0.,st.y)*smoothstep(25.,15.,st.y);
   extra+=pow(max(0.,cos(st.x*.3927)),80.)*smoothstep(3.,0.,abs(st.y-6.))*vec3(.24,.14,.05);
  }
 }
 ro=clamp(ro,.05,1.);vec3 f0=mix(vec3(F0),alb,me),dif=alb*(1.-me);float a=max(ro*ro,ground?.012:.03),nv=max(dot(n,V),.03);
 vec3 c=vec3(0);
 if(ground||k==7||k==8||k==4||k==11||k==12){
  vec3 lp=vec3(sign(vP.x)*7.5,6.4,round((vP.z-7.)/16.)*16.+7.);
  vec3 d=lp-vP;float ds=dot(d,d);vec3 L=normalize(d);
  float lit=max(0.,dot(n,L));
  c+=vec3(1.,.52,.19)*lit*(dif+f0*min(9.,D(max(dot(n,normalize(L+V)),0.),a)*.15))*11./(ds+2.);
 }
 for(int i=0;i<uNL;i++){vec3 L;vec3 E=lit(i,vP,L);float nl=dot(n,L),gl=dot(N,L);if(nl<=0.||gl<=0.||max(E.r,max(E.g,E.b))<.0004)continue;E*=shadow(i,vP,N,rnd);
  vec3 h=normalize(L+V);float nh=max(dot(n,h),0.),vh=max(dot(V,h),0.);vec3 F=f0+(1.-f0)*pow(1.-vh,5.);float vis=.25/max(mix(nl,1.,a*.5)*mix(nv,1.,a*.5),.05);
  c+=E*nl*(dif/3.1416+F*min(D(nh,a)*vis,ground?9.:30.));}
 for(int i=0;i<uNP;i++){vec3 d=uPP[i].xyz-vP;float r2=dot(d,d);vec3 L=d*inversesqrt(r2);float nl=max(dot(n,L)*.85+.15,0.);vec3 E=uPC[i].rgb/(r2+uPP[i].w);if(max(E.r,E.g)<.0004)continue;
  vec3 h=normalize(L+V);float nh=max(dot(n,h),0.);vec3 F=f0+(1.-f0)*pow(1.-max(dot(V,h),0.),5.);c+=E*nl*(dif/3.1416+F*min(D(nh,a)*.25/max(nv,.2),8.));}
 // skylight: this sample's direction, tested against the depth map of the set seen from that direction
 vec4 q=uSkyM*vec4(vP+N*.12+uSkyDir*.1,1.);q.xyz=q.xyz*.5+.5;vec2 jj=(vec2(rnd,rn2)-.5)*.006;float sk=max(abs(q.x-.5),abs(q.y-.5))<.49&&q.z<1.?texture(uSkyMap,vec4(q.xy+jj,uSkyLay,q.z-.0006)):1.;
 c+=dif*(uSkyL*max(dot(n,uSkyDir),0.)*sk*2.+uAmb+uGrd*(.5-.5*n.y))*ao;
 if(ground)c+=rf;else{vec3 r=reflect(-V,n);vec3 F=f0+(max(vec3(1.-ro),f0)-f0)*pow(1.-nv,5.);vec3 e=mix(uHor,uZen,clamp(r.y,0.,1.))*(.35+.65*sk)*(uSkyL.g>0.?1.:0.)+uAmb*2.+uGrd*max(-r.y,0.);c+=e*F*ao*(1.-ro*.6);}
#ifdef REFL
 c*=1.;
#endif
 if(ground){
 vec2 d=vP.xz-uVan.xy;
 d=abs(vec2(dot(d,uVan.zw),dot(d,vec2(-uVan.w,uVan.z))));
 c*=.14+.86*smoothstep(.02,.73,length(max(d-vec2(.87,2.48),0.)));
 c*=1.-.61*smoothstep(.41,0.,length((d-vec2(.98,1.87))*vec2(1.,.72)));
 }
 c+=extra;float mm=max(c.r,max(c.g,c.b));if(mm>24.)c*=24./mm;oC=vec4(c,1);}`;
const VS_FULL = `out vec3 vD;out vec2 vUv;uniform mat4 uIVP;uniform vec3 uCam;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;vUv=q*.5+.5;gl_Position=vec4(q,.999999,1.);vec4 a=uIVP*vec4(q,1.,1.);vD=a.xyz/a.w-uCam;}`;
const FS_SKY = G_COMMON.replace('uniform vec3 uCam;', 'uniform vec3 uCam;') + G_SKY + `in vec3 vD;in vec2 vUv;out vec4 oC;void main(){oC=vec4(min(sky(normalize(vD)),vec3(24.)),1);}`;
// Air: for every light, samples along the view ray are placed equi-angularly around the lamp, so cones stay smooth close to it.
const FS_AIR = G_COMMON + `in vec3 vD;in vec2 vUv;out vec4 oC;uniform sampler2D uDep;uniform mat4 uIVP;uniform float uFogN;uniform vec3 uSunG,uSunD;
float den(vec3 p){float n=1.;if(uFogN>0.){float a=texture(uNz,p.xz*.021+vec2(uTime*.006,p.y*.03)).r*.6+texture(uNz,p.xy*.047+vec2(-uTime*.011,p.z*.04)).r*.4;n=mix(1.,smoothstep(.25,.75,a)*2.,uFogN);}return uFog.x*exp(-max(p.y,0.)*uFog.y)*n+uFog.z;}
float ph(float c){float g=.55;return .0796*(.35+.65*(1.-g*g)/pow(1.+g*g-2.*g*c,1.5));}
void main(){float z=texelFetch(uDep,ivec2(gl_FragCoord.xy)*${2},0).r;vec4 w=uIVP*vec4(vUv*2.-1.,z*2.-1.,1.);vec3 P=w.xyz/w.w,d=P-uCam;float l=length(d);d/=l;float L=min(l,260.);
 float j0=ign(gl_FragCoord.xy)+uJ*.61803399,j=fract(j0);vec3 I=vec3(0.);float T=fogT(uCam+d*min(l,400.));
 for(int i=0;i<uNL;i++){j=fract(j0+float(i)*.37);
  if(uLP[i].w>.5){float pv=ph(dot(d,-uLD[i].xyz));for(int s=0;s<5;s++){float f=(float(s)+j)/5.,t=L*f*f;vec3 p=uCam+d*t,q;I+=uLC[i].rgb*pv*sh1(i,p,vec2(0))*den(p)*fogT(p)*L*2.*f/5.;}continue;}
  vec3 o=uLP[i].xyz-uCam;float dl=dot(o,d),h=max(sqrt(max(dot(o,o)-dl*dl,0.)),.12);float a0=atan(-dl/h),a1=atan((L-dl)/h);if(max(uLC[i].r,uLC[i].b)*(a1-a0)/h<.002)continue;
  for(int s=0;s<5;s++){float th=mix(a0,a1,(float(s)+j)/5.);float t=dl+h*tan(th);vec3 p=uCam+d*t,ld=uLP[i].xyz-p;float r2=dot(ld,ld);vec3 nn=ld*inversesqrt(r2);float c=dot(-nn,uLD[i].xyz);float m=smoothstep(uLD[i].w,uLD[i].w+uLC[i].w,c);if(m<=0.)continue;
   I+=uLC[i].rgb*m*sh1(i,p,vec2(0))*ph(dot(d,nn))*den(p)*fogT(p)*(a1-a0)/(5.*h);}}
 for(int i=0;i<uNP;i++){vec3 o=uPP[i].xyz-uCam;float dl=dot(o,d),h=sqrt(max(dot(o,o)-dl*dl,0.)+uPP[i].w);float t=clamp(dl,0.,L);vec3 p=uCam+d*t;I+=uPC[i].rgb*.0796*den(p)*fogT(p)*(atan((L-dl)/h)-atan(-dl/h))/h;}
 I+=(uFogA+uSunG*.10*pow(max(dot(d,uSunD),0.),4.))*(1.-T);oC=vec4(min(I,vec3(30.)),T);}`;
const FS_AIRUP = `in vec2 vUv;out vec4 oC;uniform sampler2D uT,uDep;uniform vec4 uRes;
float ld(float z){return .1/(1.0002-z);}
void main(){vec2 p=vUv*uRes.xy*.5-.5;ivec2 b=ivec2(floor(p));vec2 f=fract(p);float z=ld(texelFetch(uDep,ivec2(gl_FragCoord.xy),0).r);vec4 s=vec4(0);float w=0.;ivec2 mx=textureSize(uT,0)-1;
 for(int y=0;y<2;y++)for(int x=0;x<2;x++){ivec2 q=clamp(b+ivec2(x,y),ivec2(0),mx);float k=(x==0?1.-f.x:f.x)*(y==0?1.-f.y:f.y)+.002;float d=ld(texelFetch(uDep,q*2,0).r);k*=1./(.02+abs(d-z)/z);s+=texelFetch(uT,q,0)*k;w+=k;}oC=s/w;}`;
// Sprites: smoke and dust (lit), fire, sparks, tracers, muzzle flashes, lamp glows, splashes
const VS_FX = G_COMMON + `layout(location=0) in vec4 iA;layout(location=1) in vec4 iB;layout(location=2) in vec4 iC;layout(location=3) in vec4 iD;
uniform mat4 uVP;uniform vec3 uR,uU,uFw,uAmb,uSkyL;out vec2 vQ;out vec4 vC;flat out vec4 vD;out vec3 vL;flat out vec3 vLd;out float vZ;
void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.;vQ=q;vC=iC;vD=iD;vec3 p=iA.xyz;float kind=iD.x;vec3 w;
 float len=length(iB.xyz);if(len>1e-4){vec3 ax=iB.xyz/len,v=normalize(p-uCam);vec3 sd=cross(ax,v);float sl=length(sd);sd=sl<.02?uR:sd/sl;w=p+iB.xyz*q.y*.5+sd*q.x*iA.w;}
 else{float c=cos(iB.w),s=sin(iB.w);vec2 r=vec2(c*q.x-s*q.y,s*q.x+c*q.y);w=p+(uR*r.x+uU*r.y)*iA.w;}
 vZ=dot(p-uCam,uFw);float T=fogT(p);vL=vec3(0);vLd=vec3(0,1,0);
 if(kind<.5||kind>4.5&&kind<5.5||kind>6.5){vec3 S=vec3(0),dd=vec3(0,.02,0);vec3 v=normalize(p-uCam);for(int i=0;i<uNL;i++){vec3 L;vec3 E=lit(i,p,L)*sh1(i,p,vec2(0));float g=.6+1.1*pow(max(dot(v,L),0.),3.);S+=E*g;dd+=L*E.g;}for(int i=0;i<uNP;i++){vec3 d=uPP[i].xyz-p;float r2=dot(d,d);vec3 E=uPC[i].rgb/(r2+uPP[i].w+iA.w*iA.w*.3);S+=E;dd+=normalize(d)*E.g;}vL=S*.32+uAmb+uSkyL*.6;vLd=normalize(dd);}
 vC.rgb*=T;vL*=T;if(kind<.5||kind>6.5)vC.a*=T;gl_Position=uVP*vec4(w,1.);}`;
const FS_FX = `in vec2 vQ;in vec4 vC;flat in vec4 vD;in vec3 vL;flat in vec3 vLd;in float vZ;out vec4 oC;uniform sampler2D uNz,uDep;uniform vec3 uR,uU,uFw;uniform float uNear;
void main(){float z=texelFetch(uDep,ivec2(gl_FragCoord.xy*uNear),0).r;float dz=.1/(1.0002-z)-vZ;float k=vD.x,r=length(vQ);
 if(k<.5||k>6.5){ // smoke, dust: noise-eroded puff, shaded by its own bumps
  if(r>1.||dz<0.)discard;vec2 u=vQ*.17+vD.y*vec2(3.7,5.1)+vec2(0.,-vD.z*.06);vec3 n=texture(uNz,u).rgb,n2=texture(uNz,u*2.9+.4).rgb,n3=texture(uNz,u*7.3).rgb;float h=n.r*.55+n2.r*.3+n3.r*.15;float a=smoothstep(0.,.55,(1.-r*r)*.9+(h-.55)*1.7);a*=smoothstep(1.,.55,r)*clamp(dz*.7,0.,1.)*vC.a;
  vec2 g=(n.gb-.5)*1.5+(n2.gb-.5)*.9+(n3.gb-.5)*.4;vec3 N=normalize(uR*(vQ.x*.8+g.x*1.3)+uU*(vQ.y*.8+g.y*1.3)-uFw*.75);float l=.45+.85*max(dot(N,vLd)*.6+.4,0.)*(.6+.8*h);oC=vec4(vC.rgb*vL*l*a,a);return;}
 if(k<1.5){ // fire: brightness falls through a blackbody-like ramp as it burns out
  if(r>1.||dz<0.)discard;vec2 u=vQ*.21+vD.y*vec2(2.3,7.7)+vec2(0.,-vD.z*.16);float h=texture(uNz,u).r*.5+texture(uNz,u*2.3+.3).r*.3+texture(uNz,u*6.1+.1).r*.2;float e=(1.-r*r)*1.15+(h-.52)*2.6-vD.z*.9;float a=smoothstep(.0,.5,e)*clamp(dz*2.,0.,1.);float t=clamp(e*.75*(1.15-vD.z),0.,1.);vec3 c=vec3(1.,.30,.055)*pow(t,1.1)*5.+vec3(1.,.72,.32)*pow(t,3.)*16.;oC=vec4(c*vC.rgb*a,a*vC.a*.55);return;}
 if(dz<0.)discard;
 if(k<3.5){float s=exp(-vQ.x*vQ.x*5.)*(1.-smoothstep(.55,1.,abs(vQ.y)));oC=vec4(vC.rgb*s,0);return;} // spark, tracer
 if(k<4.5){float a=atan(vQ.y,vQ.x);float s=.5+.5*sin(a*3.+vD.y*40.),s2=.5+.5*sin(a*7.+vD.y*91.);float e=exp(-r*(5.5-3.6*s*s-1.2*s2))*smoothstep(1.,.55,r);oC=vec4(vC.rgb*(e*1.6+exp(-r*r*26.)*3.),0);return;}
 if(k<5.5){float s=(1.-smoothstep(.2,1.,r));oC=vec4(vC.rgb*vL*s*vC.a,s*vC.a);return;} // mud, water drops
 {float s=exp(-r*r*7.)*.55+exp(-r*18.)*2.5+exp(-r*3.2)*.10*smoothstep(1.,.2,r);oC=vec4(vC.rgb*s*clamp(dz*3.,0.,1.)*smoothstep(1.,.8,r),0);} }`;
// Rain: streaks in a box that travels with the camera; each drop is lit by the lamps it falls through
const VS_RAIN = G_COMMON + `uniform mat4 uVP;uniform vec3 uFw;uniform vec4 uRn;out float vX;out vec3 vCl;
vec3 h3(float n){return fract(sin(vec3(n,n+17.1,n+31.7)*vec3(12.9898,78.233,37.719))*43758.5453);}
void main(){int id=gl_VertexID/6,c=gl_VertexID%6;vec2 q=c==0?vec2(-1,0):c==1||c==3?vec2(1,0):c==2||c==5?vec2(-1,1):vec2(1,1);if(c==4)q=vec2(1,1);vec3 h=h3(float(id)+.5);float layer=h11(float(id)*1.37);vec3 box=layer<.22?vec3(11.,7.,11.):vec3(44.,24.,44.);
 float sp=8.5+2.*h.y;vec3 vel=vec3(uRn.y,-sp,uRn.z);vec3 o=uCam+uFw*box.z*.45;vec3 p=h*box*vec3(7.1,3.3,5.7)+vel*uTime;p=mod(p-o+box*.5,box)-box*.5+o;vX=q.x;float d=dot(p-uCam,uFw);
 vec3 S=vec3(0);vec3 v=normalize(p-uCam);for(int i=0;i<uNL;i++){vec3 L;vec3 E=lit(i,p,L);if(E.g>.0005)S+=E*sh1(i,p,vec2(0))*(.12+2.2*pow(max(dot(v,L),0.),8.));}for(int i=0;i<uNP;i++){vec3 e=uPP[i].xyz-p;S+=uPC[i].rgb/(dot(e,e)+uPP[i].w)*.25;}
 vec3 dr=normalize(vel),sd=normalize(cross(dr,v));float wd=.0016,px=max(d,.1)*.00062,ww=max(wd,px);vCl=S*min(wd/px,1.)*uRn.w*.31*fogT(p)*smoothstep(.35,1.2,d);
 p+=dr*q.y*sp*uRn.x*3.2+sd*q.x*ww;gl_Position=(p.y<.02||max(S.r,S.b)<.002||d<.3)?vec4(2.,2.,2.,1.):uVP*vec4(p,1.);}`;
const FS_RAIN = `in float vX;in vec3 vCl;out vec4 oC;void main(){oC=vec4(vCl*(1.-vX*vX),0);}`;
const FS_COPY = `in vec2 vUv;out vec4 oC;uniform sampler2D uT;uniform float uW;void main(){vec3 c=texture(uT,vUv).rgb;if(any(isnan(c))||any(isinf(c)))c=vec3(0);oC=vec4(min(c,vec3(40.))*uW,1);}`;
const FS_DOWN = `in vec2 vUv;out vec4 oC;uniform sampler2D uT;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=vec3(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(x==0?2.:1.)*(y==0?2.:1.);vec3 q=texture(uT,vUv+vec2(x,y)*uPx).rgb;if(uTh>0.){float m=max(q.r,max(q.g,q.b));q*=smoothstep(uTh,uTh*3.,m);q=min(q,vec3(14.));}c+=q*k;w+=k;}oC=vec4(c/w,1);}`;
const FS_UP = `in vec2 vUv;out vec4 oC;uniform sampler2D uT;uniform vec2 uPx;uniform float uK;void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(x==0?2.:1.)*(y==0?2.:1.);c+=texture(uT,vUv+vec2(x,y)*uPx).rgb*k;}oC=vec4(c/16.*uK,1);}`;
// anamorphic streak: wide horizontal blur of the bright parts, two passes
const FS_STREAK = `in vec2 vUv;out vec4 oC;uniform sampler2D uT;uniform float uS;void main(){vec3 c=vec3(0);float w=0.;for(int i=-12;i<=12;i++){float k=exp(-abs(float(i))*.22);c+=texture(uT,vUv+vec2(float(i)*uS,0.)).rgb*k;w+=k;}oC=vec4(c/w,1);}`;
const FS_POST = G_COMMON.replace(/uniform sampler2DArrayShadow uSh;/, '').replace(/float sh1[\s\S]*?\n/, '') + `in vec2 vUv;out vec4 oC;uniform sampler2D uT,uB,uSt,uTxt;uniform float uExp,uTxtA,uFrame,uSat,uFade,uCon,uCa,uGrain;uniform vec4 uTxtR;uniform vec3 uTintS,uTintH,uFadeC;uniform float uGlass;
vec3 bead(vec2 q,float s,float seed){
 vec2 v=q*vec2(1.7778,1.)*s+seed;
 vec2 cell=floor(v);float h=h21(cell+seed*7.);
 float t=uFrame/24.+seed*71.,a=t*.247+h*13.;
 float w=fract(a);
 float b=smoothstep(.0,.08,w)*smoothstep(1.,.48,w)*smoothstep(.7,.96,h);
 vec2 p=fract(v)-.5; p.x+=(h21(cell+8.)-.5)*.48+.012*sin(t*3.+h*11.);
 p.y+=.59*(w*w-.4);
 p.y*=.716+.193*sin(h*73.);
 float r=length(p),g=.08+.14*h21(cell+13.);
 float k=smoothstep(g,0.,r)*b;
 return vec3(p*k,k);
}
float gr(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
vec3 film(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
void main(){vec2 q=vUv-.5;float r2=dot(q*vec2(1.,.5625),q*vec2(1.,.5625));vec2 ca=q*(r2*.006+uCa*.01);ivec2 ip=ivec2(gl_FragCoord.xy);vec3 c0=texelFetch(uT,ip,0).rgb,sm=vec3(0);float la=0.,sw=0.;vec3 k[9];
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 e=texelFetch(uT,clamp(ip+ivec2(x,y),ivec2(0),textureSize(uT,0)-1),0).rgb;k[(y+1)*3+x+1]=e;la+=dot(e,vec3(.3,.6,.1));}la=la/9.+.003;float l0=dot(c0,vec3(.3,.6,.1));for(int i=0;i<9;i++){float df=(dot(k[i],vec3(.3,.6,.1))-l0)/la;float w=exp(-df*df*9.)*(i==4?1.3:1.);sm+=k[i]*w;sw+=w;}
 vec3 c=vec3(texture(uT,vUv+ca).r,c0.g,texture(uT,vUv-ca).b)+(sm/sw-c0);
 c+=texture(uB,vUv).rgb*vec3(.075,.070,.072)+texture(uSt,vUv).rgb*vec3(.030,.050,.085);c*=uExp*(1.-1.1*r2);
 c=film(c*1.3);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c=mix(c,c*c*(3.-2.*c),uCon);
 c+=uTintS*(1.-smoothstep(0.,.4,l))*smoothstep(0.,.03,l+.012)+uTintH*smoothstep(.35,1.,l);c=pow(clamp(c,0.,1.),vec3(1./2.2));
 vec2 gp=floor(gl_FragCoord.xy);float g=gr(vec3(gp,uFrame*3.))+gr(vec3(gp,uFrame*3.+1.))-1.;c+=g*uGrain*(1.-.7*abs(l*1.4-.5));
 if(uGlass>0.){
   vec3 b=bead(vUv,5.71,3.1)+bead(vUv,9.3,17.23);
   float f=b.z*uGlass*smoothstep(.043,.23,r2);
   if(f>.003){
    vec3 w=texture(uB,vUv+b.xy*.4).rgb*.19;
    vec3 l=texture(uT,vUv+b.xy*.31).rgb;
    c=mix(c,pow(film((w+l)*uExp*1.29),vec3(.455)),f*.72);
    c+=vec3(.08,.091,.1)*f;
   }
 }
 c=mix(c,uFadeC,uFade);
 if(uTxtA>0.){vec2 t=(gl_FragCoord.xy-uTxtR.xy)/uTxtR.zw;if(all(greaterThan(t,vec2(0)))&&all(lessThan(t,vec2(1)))){vec4 k=texture(uTxt,vec2(t.x,1.-t.y));c=c*(1.-k.a*uTxtA)+k.rgb*uTxtA;}}
 oC=vec4(c,1);}`;
