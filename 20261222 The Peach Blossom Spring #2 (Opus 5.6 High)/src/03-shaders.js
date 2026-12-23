// All shading. One frame is the average of many samples; each sample uses its own instant in time, lens position,
// sun-disc position and one direction of skylight, so blur, soft shadow and skylight occlusion come out of the average.
const G_NOISE = `
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
`;
const G_SKY = `
uniform vec3 uSunDir,uSunCol,uZen,uHor,uGlow;uniform float uCloud,uNight,uSkyT;uniform vec3 uMoonDir;
uniform sampler2D uNz;
vec3 skyBase(vec3 d){float y=max(d.y,0.);float s=max(dot(d,uSunDir),0.);
 vec3 c=mix(uHor,uZen,pow(y,.55));c+=uGlow*(pow(s,5.)*.35+pow(s,40.)*.8)*(1.-.6*y);return c;}
float cfbm(vec2 p){return texture(uNz,p).r*.5+texture(uNz,p*2.03+.37).r*.27+texture(uNz,p*4.1+.71).r*.15+texture(uNz,p*8.3+.13).r*.08;}
vec3 sky(vec3 d,bool disc){vec3 c=skyBase(d);
 if(uNight>.01&&d.y>0.){vec2 q=d.xz/(d.y+.35)*90.;vec2 i=floor(q);float r=fract(sin(dot(i,vec2(12.9898,78.233)))*43758.5453);vec2 o=fract(q)-.5-.3*vec2(fract(r*57.),fract(r*131.))+.15;c+=uNight*step(.965,r)*smoothstep(.12,.0,length(o))*(.3+2.*fract(r*917.))*smoothstep(0.,.25,d.y);float m=dot(d,uMoonDir);c+=uNight*(vec3(1.,.96,.86)*3.*smoothstep(.99955,.99968,m)+vec3(.10,.13,.18)*pow(max(m,0.),60.));}
 if(d.y>.005){vec2 p=d.xz/(d.y+.12)*.045+uSkyT*vec2(.010,.004);float a=cfbm(p),b=cfbm(p+uSunDir.xz*.018+.004);float k=1.-uCloud;float m=smoothstep(k*.55+.22,k*.55+.50,a)*smoothstep(.0,.16,d.y);
  float lit=clamp(.55+(a-b)*3.2,0.,1.);float s=max(dot(d,uSunDir),0.);vec3 cc=mix(uHor*.62+uZen*.25,uSunCol*.20+uHor*.85,lit)+uSunCol*.18*pow(s,10.)*(1.-m*.6);c=mix(c,cc,m*.88);}
 if(disc&&uNight<.25){float s=dot(d,uSunDir);c+=uSunCol*(8.*smoothstep(.99985,.99994,s));}
 return c;}
`;
const G_VS = `
layout(location=0) in vec3 aPos;layout(location=1) in vec4 aNrm;layout(location=2) in vec2 aUv;layout(location=3) in vec4 aCol;layout(location=4) in vec4 aMisc;layout(location=5) in vec3 aOff;layout(location=6) in vec4 aBone;
layout(location=8) in vec4 iA;layout(location=9) in vec4 iB;layout(location=10) in vec4 iC;
uniform mat4 uVP;uniform vec3 uLodCam;uniform float uTime,uWind;uniform vec4 uMapR;uniform sampler2D uMap;
uniform float uLodK;
#ifdef SKIN
uniform mat4 uBones[16];
#endif
invariant gl_Position;out vec3 vP,vN,vO;out vec2 vUv;out vec4 vC;flat out float vLayer;out vec3 vMisc;flat out vec4 vI;
mat3 rot(vec3 r){float a=cos(r.x),b=sin(r.x),c=cos(r.y),d=sin(r.y),e=cos(r.z),f=sin(r.z);return mat3(a*e+b*d*f,c*f,-b*e+a*d*f,-a*f+b*d*e,c*e,b*f+a*d*e,b*c,-d,a*c);}
vec3 windAt(vec3 p,float sway,float seed){float g=.55+.45*sin(uTime*.37+p.x*.05+p.z*.07);float a=uTime*1.15+p.x*.21+p.z*.17+seed;return uWind*sway*g*vec3(sin(a)+.5*sin(a*2.3+1.),.12*sin(a*1.7),.7*cos(a*.83)+.35*sin(a*2.9));}
void main(){
 vec3 p=aPos,n=aNrm.xyz;vC=aCol;vUv=aUv;vLayer=aMisc.x;float sway=aMisc.y/255.,rank=aMisc.z/255.;vMisc=vec3(aMisc.w,sway,rank);vI=vec4(iB.w,iC.rgb);
#ifdef SKIN
 mat4 M=uBones[int(aBone.x)]*(aBone.z/255.)+uBones[int(aBone.y)]*(1.-aBone.z/255.);p=(M*vec4(p,1)).xyz;n=mat3(M)*n;
#endif
 mat3 R=rot(iB.xyz);
#ifdef GRASS
 vec3 w=vec3(iA.x,0.,iA.z)+R*(p*iA.w);vec4 mp=textureLod(uMap,(w.xz-uMapR.xy)*uMapR.zw,0.);
 float dd=distance(w,uLodCam);float f=clamp(uLodK/max(dd,.1),0.,1.);float want=iC.a>1.5?step(.5,mp.a):clamp(mp.g*iC.a,0.,1.);
 float r=rank;float sc=smoothstep(f*want,f*want*.75-.001,r)*(.55+.45*want)*pow(max(f,.05),-.35);
 vec3 o=R*aOff*iA.w*sc;w.y=mp.r-.02;float hh=o.y;
 vec3 ww=windAt(w,1.,iB.w)*.20*hh*hh/(.4+hh);o.xz+=ww.xz;o.y-=length(ww.xz)*.3;
 p=w+o;n=normalize(R*n);if(sc<=.001)p=vec3(0.,-50.,0.);vO=p;
#else
 vec3 w=iA.xyz+R*(p*iA.w);n=normalize(R*n);
 #ifdef LEAF
 float dd=distance(iA.xyz,uLodCam);float f=clamp(uLodK*iA.w/max(dd,.1),.035,1.);float sc=smoothstep(f*1.0001,f*.8,rank)*pow(f,-.5);
 vec3 o=R*aOff*iA.w*min(sc,4.5);
 w+=windAt(w,sway,iB.w)*.30;float fl=uTime*3.1+w.x*1.7+w.y*2.3+w.z*1.9;o+=uWind*sway*length(o)*.16*vec3(sin(fl),cos(fl*1.3),sin(fl*.7+1.));
 w+=o;
 #else
 w+=windAt(iA.xyz,sway,iB.w)*.30;
 #endif
 p=w;vO=aPos*iA.w;
#endif
 vP=p;vN=n;gl_Position=uVP*vec4(p,1);
}`;
const G_LIGHT = `
uniform vec3 uCam;uniform float uTime,uJ;uniform sampler2DArrayShadow uSun;uniform sampler2DArray uSunRaw;uniform mat4 uSunM[3];uniform vec3 uSunRg;
uniform sampler2DArrayShadow uSkyMap;uniform mat4 uSkyM[2];uniform float uSkyLay;uniform vec3 uSkyDir,uSkyL,uSkyAvg,uGround;
uniform vec4 uLamp[4];uniform vec3 uTab;uniform vec3 uLampC;uniform vec4 uBlob[12];uniform vec4 uPortA,uPortB;uniform vec3 uPortAC,uPortBC;uniform float uDrift,uClip;
in vec3 vP,vN,vO;in vec2 vUv;in vec4 vC;flat in float vLayer;in vec3 vMisc;flat in vec4 vI;out vec4 oC;
float cloudSh(vec3 p){return mix(1.,smoothstep(.36,.56,texture(uNz,(p.xz-uSunDir.xz/max(uSunDir.y,.15)*p.y)*.0028+uSkyT*vec2(.006,.002)).r),uDrift);}
float sunVis(vec3 p,vec3 n,float rnd){
 for(int c=0;c<3;c++){float bias=c==0?.018:c==1?.07:.3;vec3 q=(uSunM[c]*vec4(p+n*bias,1)).xyz*.5+.5;
  if(max(abs(q.x-.5),abs(q.y-.5))<.485&&q.z<1.&&q.z>0.){
   float rg=c==0?uSunRg.x:c==1?uSunRg.y:uSunRg.z,sr=(c==0?.35:c==1?.7:1.6)/rg,bl=0.,nb=0.,z=q.z-.0002;
   for(int i=0;i<3;i++){float a=6.2832*(rnd+float(i)*.381966),r=sqrt((float(i)+fract(rnd*7.13))/3.);float d=textureLod(uSunRaw,vec3(q.xy+vec2(cos(a),sin(a))*r*sr*.5,float(c)),0.).r;if(d<z){bl+=d;nb+=1.;}}
   if(nb<.5)return 1.;float pen=clamp((z-bl/nb)*400.*.022,.012,c==0?.45:1.6)/rg*.5+.35/2048.,s=0.;
   for(int i=0;i<4;i++){float a=6.2832*(rnd*3.7+float(i)*.618034),r=sqrt((float(i)+fract(rnd*3.31))/4.);s+=texture(uSun,vec4(q.xy+vec2(cos(a),sin(a))*r*pen,float(c),z));}
   return s*.25;}}
 return 1.;}
float skyVis(vec3 p,vec3 n,float rnd){vec2 j=vec2(cos(rnd*6.2832),sin(rnd*6.2832))*(.4+fract(rnd*5.7));
 vec3 q=(uSkyM[0]*vec4(p+n*.05+uSkyDir*.05,1)).xyz*.5+.5;if(max(abs(q.x-.5),abs(q.y-.5))<.485&&q.z<1.)return texture(uSkyMap,vec4(q.xy+j*.0018,uSkyLay*2.,q.z-.0004));
 q=(uSkyM[1]*vec4(p+n*.3+uSkyDir*.2,1)).xyz*.5+.5;if(max(abs(q.x-.5),abs(q.y-.5))<.495&&q.z<1.)return texture(uSkyMap,vec4(q.xy+j*.0016,uSkyLay*2.+1.,q.z-.0008));return 1.;}
float D(float nh,float a){float a2=a*a,d=nh*nh*(a2-1.)+1.;return a2/(3.1416*d*d+1e-5);}
float caveMask(vec3 p){return smoothstep(.2,-2.5,p.z)*smoothstep(-42.5,-39.5,p.z)*step(p.y,13.);}
vec3 caveLight(vec3 p,vec3 n,float ao){vec3 a=uPortA.xyz-p,b=uPortB.xyz-p;float da=length(a),db=length(b);a/=da;b/=db;
 return uPortAC*uPortA.w*(.10+.90*max(dot(n,a)*.8+.2,0.))/(1.+da*da*.06)*exp(-da*.05)+uPortBC*uPortB.w*(.10+.90*max(dot(n,b)*.8+.2,0.))/(1.+db*db*.016)*exp(-db*.022)+vec3(.170,.160,.145)*ao;}
struct Srf{vec3 p,n,ng,alb,tr;float rough,ao,spec;};
vec3 shade(Srf s,float rnd,bool leaf){
 vec3 v=normalize(uCam-s.p),L=uSunDir;float cm=caveMask(s.p);float nl=dot(s.n,L);
 float sv=(nl>0.||leaf)?sunVis(s.p,s.ng,rnd)*cloudSh(s.p):0.;
 vec3 sun=uSunCol*sv;float dif=leaf?max(nl*.75+.25,0.):max(nl,0.);
 vec3 c=s.alb*sun*dif/3.1416;
 if(leaf){float bk=max(-nl*.6+.4,0.);float fw=pow(max(dot(-v,L),0.),4.);c+=s.tr*sun*(bk*.8+fw*1.1)/3.1416;}
 vec3 h=normalize(v+L);float nh=max(dot(s.n,h),0.),vh=max(dot(v,h),0.);float F=s.spec+(1.-s.spec)*pow(1.-vh,5.);
 float a=s.rough*s.rough;c+=sun*max(nl,0.)*min(D(nh,max(a,.02))*F*.25/(max(vh*vh,.1)*(a+.5)),6.);
 float sk=skyVis(s.p,s.ng,fract(rnd*1.618+.3));float nd=dot(s.n,uSkyDir);if(leaf)nd=nd*.7+.3;
 vec3 am=uSkyL*max(nd,0.)/max(uSkyDir.y,.28)*sk;if(leaf)am+=uSkyL*.25*sk*(s.tr/(s.alb+.05));
 float up=.5-.5*s.n.y;vec3 bounce=uGround*(up*.85+.10)*(.35+.65*sk);
 float bo=1.;if(s.ng.y>.3)for(int i=0;i<12;i++){vec3 q=uBlob[i].xyz-s.p;float r=uBlob[i].w;bo*=1.-.62*exp(-dot(q.xz,q.xz)/(r*r))*smoothstep(1.2,.0,abs(q.y));}
 c+=s.alb*(am+bounce)*s.ao*bo*(1.-cm);
 vec3 r=reflect(-v,s.n);float fr=s.spec+(max(1.-s.rough,s.spec)-s.spec)*pow(1.-max(dot(s.n,v),0.),5.);c+=skyBase(normalize(vec3(r.x,abs(r.y)+.05,r.z)))*fr*sk*s.ao*(1.-s.rough*.7)*(1.-cm);
 if(cm>0.)c=c*(1.-cm)+cm*(c+s.alb*caveLight(s.p,s.n,s.ao)*s.ao+vec3(.6,.75,.8)*caveLight(s.p,normalize(s.n+v*.2),s.ao)*.10*pow(1.-max(dot(s.n,v),0.),3.)*(1.-s.rough));
 for(int i=0;i<4;i++){vec3 q=uLamp[i].xyz-s.p;float d2=dot(q,q);if(i==0&&uLamp[0].w>0.&&s.p.y<uTab.x-.03){vec2 h=abs(s.p.xz+q.xz*(uTab.x-s.p.y)/max(q.y,.05)-uTab.yz)-vec2(.86,.33);float o=smoothstep(-.10,.10,max(h.x,h.y));d2/=max(o,.06);}c+=s.alb*uLampC*uLamp[i].w*max(dot(s.n,q)/sqrt(d2)*.8+.2,0.)/(d2+.12)*s.ao;}
 return c;}
uniform float uFogOn;uniform vec4 uFog;uniform vec3 uFogA,uFogS;
vec3 fogFlat(vec3 c,vec3 p){if(uFogOn<.5)return c;vec3 d=p-uCam;float l=length(d);float dens=uFog.x*exp(-max((p.y+uCam.y)*.5,0.)*uFog.y)+uFog.z;float T=exp(-l*dens);float s=max(dot(d/l,uSunDir),0.);return c*T+(uFogA+uFogS*(.08+.5*pow(s,6.)))*(1.-T);}
vec3 lim(vec3 c){float m=max(c.r,max(c.g,c.b));return m>14.?c*14./m:c;}
`;
const G_TEX = `
uniform sampler2DArray uTexA,uTexN;uniform sampler2D uAtlas,uMap;uniform vec4 uMapR;
mat3 cot(vec3 N,vec3 p,vec2 uv){vec3 a=dFdx(p),b=dFdy(p);vec2 c=dFdx(uv),d=dFdy(uv);vec3 e=cross(b,N),f=cross(N,a);vec3 T=e*c.x+f*d.x,B=e*c.y+f*d.y;float m=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));return mat3(T*m,B*m,N);}
void tri(vec3 p,vec3 n,float lay,float sc,float str,out vec3 alb,out vec3 nn,out vec2 ra){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;vec3 q=p*sc;
 vec4 a=texture(uTexA,vec3(q.zy,lay))*w.x+texture(uTexA,vec3(q.xz,lay))*w.y+texture(uTexA,vec3(q.xy,lay))*w.z;
 vec4 x=texture(uTexN,vec3(q.zy,lay)),y=texture(uTexN,vec3(q.xz,lay)),z=texture(uTexN,vec3(q.xy,lay));
 vec2 X=(x.xy*2.-1.)*str,Y=(y.xy*2.-1.)*str,Z=(z.xy*2.-1.)*str;
 nn=normalize(n+w.x*vec3(0.,X.y,X.x)+w.y*vec3(Y.x,0.,Y.y)+w.z*vec3(Z.x,Z.y,0.));alb=a.rgb*a.rgb;ra=x.zw*w.x+y.zw*w.y+z.zw*w.z;}
`;
const FS_SOLID = G_NOISE + G_SKY + G_LIGHT + G_TEX + `
void main(){
#ifndef PRE
 if(vP.y<uClip)discard;
#endif
 vec3 N=normalize(vN);vec3 V=normalize(uCam-vP);if(dot(N,V)<0.&&vMisc.x>4.5)N=-N;Srf s;s.p=vP;s.ng=N;float rnd=ign(gl_FragCoord.xy+uJ*5.588238);
 vec3 alb;vec2 ra;vec3 n;int k=int(vMisc.x+.5);
 if(k==1||k==3||k==6){tri(k==1?vP:vO,N,vLayer,vLayer==2.?.22:.45,vLayer==2.?1.5:.9,alb,n,ra);vec3 a2,n2;vec2 r2;if(vLayer==2.){tri(vP.yzx,N.yzx,vLayer,.9,.8,a2,n2,r2);alb=alb*(.62+a2*2.2);n=normalize(n+(n2.zxy-N)*.7);
   float mo=smoothstep(.45,.85,n.y*.75+texture(uNz,vP.xz*.09+vP.y*.05).r*.75-.25)*vC.a;if(k==1)mo*=1.-caveMask(vP);vec3 am,nm;vec2 rm;tri(vP,N,3.,.8,1.,am,nm,rm);alb=mix(alb*vC.rgb*2.,am,mo);n=normalize(mix(n,nm,mo));ra=mix(ra,rm,mo);
   float fl=caveMask(vP)*smoothstep(.55,.85,N.y);if(fl>.01){vec4 e=texture(uTexA,vec3(vP.xz*.5,1.)),g=texture(uTexN,vec3(vP.xz*.5,1.));alb=mix(alb,e.rgb*e.rgb*.8,fl);n=normalize(mix(n,normalize(vec3(N.x+g.x*2.-1.,N.y,N.z+g.y*2.-1.)),fl));}
   float wet=smoothstep(.45,-.1,vP.y)*(1.-caveMask(vP))*step(0.,vP.z);float st=smoothstep(.45,.8,texture(uNz,vec2(vP.x+vP.z*.7,vP.y*.12)*.13).r);alb*=1.-.45*max(wet,st*.7);ra.x=mix(ra.x,.28,max(wet,.35*caveMask(vP)));}
  else alb*=vC.rgb*2.;}
 else{vec4 t=texture(uTexA,vec3(vUv,vLayer)),m=texture(uTexN,vec3(vUv,vLayer));alb=t.rgb*t.rgb*vC.rgb*2.;n=normalize(cot(N,vP,vUv)*vec3((m.xy*2.-1.),1.));if(dot(n,n)<.5||any(isnan(n)))n=N;ra=m.zw;}
 if(k==2){oC=vec4(vC.rgb*vC.rgb*14.*(.85+.15*sin(uTime*9.+vP.x*7.)),1);return;}
 s.n=n;s.alb=alb;s.tr=vec3(0);s.rough=clamp(ra.x,.08,1.);s.ao=ra.y*vC.a;s.spec=.04;
 if(k==4||k==6){s.rough*=.8;s.spec=.028;}
 vec3 c=shade(s,rnd,false);
 if(k==6){float w=max(dot(N,uSunDir)*.5+.5,0.);c+=alb*vec3(1.,.35,.22)*uSunCol*.035*w;}
 oC=vec4(lim(fogFlat(c,vP)),1);}`;
const FS_TERRAIN = G_NOISE + G_SKY + G_LIGHT + G_TEX + `
void main(){
#ifndef PRE
 if(vP.y<uClip)discard;
#endif
 vec3 N=normalize(vN);Srf s;s.p=vP;s.ng=N;float rnd=ign(gl_FragCoord.xy+uJ*5.588238);vec4 mp=texture(uMap,(vP.xz-uMapR.xy)*uMapR.zw);
 vec2 u=vP.xz;float nz=texture(uNz,u*.021).r,nz2=texture(uNz,u*.13+.3).r;mat2 r2=mat2(.8,-.6,.6,.8);
 vec4 ta=mix(texture(uTexA,vec3(u*.42,0.)),texture(uTexA,vec3(r2*u*.29+.4,0.)),smoothstep(.4,.6,nz2)),tn=mix(texture(uTexN,vec3(u*.42,0.)),texture(uTexN,vec3(r2*u*.29+.4,0.)),smoothstep(.4,.6,nz2));
 vec3 alb=ta.rgb*ta.rgb*mix(vec3(.80,.95,.62),vec3(1.25,1.15,.8),nz);vec3 n=normalize(vec3(N.x+(tn.x*2.-1.)*.8,N.y,N.z+(tn.y*2.-1.)*.8));vec2 ra=tn.zw;
 vec4 sa=mix(texture(uTexA,vec3(u*.36,1.)),texture(uTexA,vec3(r2*u*.21,1.)),.5),sn=texture(uTexN,vec3(u*.36,1.));
 float so=smoothstep(.25,.75,mp.b+(sa.a-.5)*.5);vec3 snn=normalize(vec3(N.x+(sn.x*2.-1.)*.9,N.y,N.z+(sn.y*2.-1.)*.9));
 alb=mix(alb,sa.rgb*sa.rgb,so);n=normalize(mix(n,snn,so));ra=mix(ra,sn.zw,so);
 float wet=vP.z>-20.?smoothstep(.34,.06,vP.y+(nz2-.5)*.12):smoothstep(.36,.24,vP.y+(nz2-.5)*.05);
 vec4 pa=texture(uTexA,vec3(u*.55,9.)),pn=texture(uTexN,vec3(u*.55,9.));alb=mix(alb,pa.rgb*pa.rgb*.62,wet);n=normalize(mix(n,normalize(vec3(N.x+(pn.x*2.-1.),N.y,N.z+(pn.y*2.-1.))),wet));ra=mix(ra,vec2(.32,pn.w),wet);
 float cl=smoothstep(.80,.62,N.y+(nz-.5)*.25);if(cl>.01){vec3 a,nn;vec2 r;tri(vP,N,2.,.16,1.3,a,nn,r);vec3 a3,n3;vec2 r3;tri(vP,N,2.,.62,.9,a3,n3,r3);a*=.5+a3*1.7;nn=normalize(nn+(n3-N)*.8);float mo=smoothstep(.5,.8,nn.y+nz*.6);a=mix(a,vec3(.045,.075,.022),mo*.8);alb=mix(alb,a,cl);n=normalize(mix(n,nn,cl));ra=mix(ra,r,cl);}
 s.n=n;s.alb=alb;s.tr=vec3(0);s.rough=ra.x;s.ao=ra.y*vC.a;s.spec=.035;oC=vec4(lim(fogFlat(shade(s,rnd,false),vP)),1);}`;
const FS_LEAF = G_NOISE + G_SKY + G_LIGHT + G_TEX + `
void main(){
#ifndef PRE
 if(vP.y<uClip)discard;
#endif
 vec4 t=texture(uAtlas,vUv);float rnd=ign(gl_FragCoord.xy+uJ*5.588238);
#ifdef GRASS
#ifndef PRE
 if(vMisc.x>7.5&&t.a<.4)discard;
#endif
 if(vMisc.x<7.5)t=vec4(1);
#elif !defined(PRE)
 float lod=max(0.,log2(max(length(dFdx(vUv)),length(dFdy(vUv)))*4096.));if(t.a*(1.+lod*.22)<.30+.35*fract(rnd*2.7))discard;
#endif
 vec3 N=normalize(vN),fn=normalize(cross(dFdx(vP),dFdy(vP)));if(dot(fn,N)<0.)fn=-fn;
 Srf s;s.p=vP;s.ng=N;s.n=normalize(N+fn*.55);
#ifdef GRASS
 s.n=normalize(vec3(0,1,0)+N*.5);
#endif
 vec3 tc=t.rgb*t.rgb;s.alb=tc*vC.rgb*2.*(.82+.36*vI.yzw);s.tr=s.alb*vec3(1.05,1.0,.55);
 if(vMisc.x>8.5||(vMisc.x>.5&&vMisc.x<1.5)){s.tr=s.alb*vec3(1.02,.90,.93);}
 if(vMisc.x>1.5&&vMisc.x<2.5)s.tr=vec3(0);
#ifdef GRASS
 s.alb*=.74;s.tr=s.alb*vec3(.80,.78,.40);
#endif
 s.rough=.55;s.ao=vC.a;s.spec=.03;oC=vec4(lim(fogFlat(shade(s,rnd,true),vP)),1);}`;
const FS_DEPTH = `in vec2 vUv;in vec3 vMisc;uniform sampler2D uAtlas;uniform float uJ;float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}void main(){
#ifdef LEAF
#ifdef GRASS
 if(vMisc.x>7.5&&texture(uAtlas,vUv).a<.4)discard;
#else
 float a=texture(uAtlas,vUv).a;if(uJ<0.){if(a<.4)discard;}else{float lod=max(0.,log2(max(length(dFdx(vUv)),length(dFdy(vUv)))*4096.));if(a*(1.+lod*.22)<.30+.35*fract(ign(gl_FragCoord.xy+uJ*5.588238)*2.7))discard;}
#endif
#endif
}`;
const FS_WATER = G_NOISE + G_SKY + G_LIGHT + G_TEX + `
uniform sampler2D uRefl;uniform vec4 uRes;uniform vec3 uFlow;uniform vec4 uWake;uniform vec3 uWaterC;uniform float uRain;
vec2 slope(vec2 p){vec2 f=uFlow.xy*uTime;vec2 s=(texture(uNz,p*.11+f*.10).gb-.5)*1.1+(texture(uNz,mat2(.8,.6,-.6,.8)*p*.23+f*.17+uTime*.004).gb-.5)*.8+(texture(uNz,mat2(.3,.95,-.95,.3)*p*.61+f*.33-uTime*.011).gb-.5)*.42;return s*uFlow.z;}
void main(){vec3 d=vP-uCam;float l=length(d);vec3 V=-d/l;float rnd=ign(gl_FragCoord.xy+uJ*5.588238);
 vec4 mp=texture(uMap,(vP.xz-uMapR.xy)*uMapR.zw);float dep=max(vP.y-mp.r,0.);if(dep<=.0)discard;
 vec2 sl=slope(vP.xz);
 vec2 q=vP.xz-uWake.xy;vec2 wd=vec2(sin(uWake.z),cos(uWake.z));float al=dot(q,wd),ac=abs(dot(q,vec2(wd.y,-wd.x)));float wk=uWake.w*exp(-abs(ac-.45-max(al,0.)*.28)*2.6)*smoothstep(-3.2,-1.,al)*exp(-max(al,0.)*.16);sl+=vec2(wd.y,-wd.x)*sign(dot(q,vec2(wd.y,-wd.x)))*wk*.16*sin(ac*13.-al*4.-uTime*5.);
 float sh=smoothstep(.0,.35,dep);sl*=mix(.4,1.,sh);
 vec3 n=normalize(vec3(-sl.x,1.,-sl.y));float nv=max(dot(n,V),.0);float F=.02+.98*pow(1.-max(nv,.02),5.);
 vec2 uv=gl_FragCoord.xy*uRes.zw;vec2 off=vec2(dot(n.xz,vec2(-d.z,d.x)/max(length(d.xz),.01)),dot(n.xz,-normalize(d.xz+1e-4)))*vec2(.10,.26)*(.35+.65/(1.+l*.06));
 vec3 rf=texture(uRefl,clamp(uv+off,.002,.998)).rgb;
 vec3 rd=refract(-V,n,.75);vec3 bp=vP+rd*(dep/max(-rd.y,.25));vec4 pa=texture(uTexA,vec3(bp.xz*.55,9.));vec3 bed=pa.rgb*pa.rgb*.75;
 float ca=pow(1.-abs(texture(uNz,bp.xz*.23+uTime*.021).r-texture(uNz,bp.zx*.27-uTime*.017).r)*4.,6.);ca=clamp(ca,0.,1.);
 float sv=sunVis(vP,vec3(0,1,0),rnd)*cloudSh(vP),sk=skyVis(vP,vec3(0,1,0),rnd);float path=dep*(1.+1./max(-rd.y,.3));
 vec3 T=exp(-path*uWaterC);vec3 E=uSunCol*sv*max(uSunDir.y,0.)/3.1416+uSkyL*sk;vec3 body=bed*E*T*(1.+ca*sv*.9*exp(-dep))+vec3(.020,.040,.030)*E*(1.-T);
 vec3 h=normalize(V+uSunDir);float gl=D(max(dot(n,h),0.),.0075+.0004*l)*.02;
 vec3 c=mix(body,rf,F)+uSunCol*sv*min(gl,3.)*(.3+.7*F);
 oC=vec4(lim(fogFlat(c,vP)),1);}`;
const VS_FULL = `out vec3 vD;uniform mat4 uIVP;uniform vec3 uCam;void main(){vec2 q=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.;gl_Position=vec4(q,.999999,1.);vec4 a=uIVP*vec4(q,1.,1.);vD=a.xyz/a.w-uCam;}`;
const FS_SKY = G_SKY + `in vec3 vD;out vec4 oC;uniform float uFogOn;uniform vec4 uFog;uniform vec3 uFogA,uFogS;
void main(){vec3 d=normalize(vD);vec3 c=min(sky(d,true),vec3(14.));if(uFogOn>.5){float T=exp(-(uFog.x/max(uFog.y,.001)*.5+uFog.z*500.)*1./max(d.y+.08,.05)*.12);c=c*T+(uFogA+uFogS*(.08+.5*pow(max(dot(d,uSunDir),0.),6.)))*(1.-T);}oC=vec4(c,1);}`;
// participating air: marches the view ray through the sun's shadow volume, so shafts and mist fall out of the average
const FS_AIR = G_NOISE + G_SKY + `in vec3 vD;out vec4 oC;uniform vec3 uCam;uniform mat4 uIVP;uniform sampler2D uCol,uDep;uniform vec4 uRes;uniform vec4 uFog;uniform vec3 uFogA,uFogS;uniform float uJ,uW,uTime,uShaft;uniform sampler2DArrayShadow uSun;uniform mat4 uSunM[3];
float vis(vec3 p){for(int c=1;c<3;c++){vec3 q=(uSunM[c]*vec4(p,1)).xyz*.5+.5;if(max(abs(q.x-.5),abs(q.y-.5))<.49&&q.z<1.)return texture(uSun,vec4(q.xy,float(c),q.z-.0006));}return 1.;}
void main(){vec2 uv=gl_FragCoord.xy*uRes.zw;vec3 c=texelFetch(uCol,ivec2(gl_FragCoord.xy),0).rgb;float z=texelFetch(uDep,ivec2(gl_FragCoord.xy),0).r;vec4 w=uIVP*vec4(uv*2.-1.,z*2.-1.,1.);vec3 P=w.xyz/w.w;vec3 d=P-uCam;float l=length(d);d/=l;bool far=z>=.99999;float L=min(l,far?120.:420.);
 float j=ign(gl_FragCoord.xy+17.+uJ*5.588238);float s=max(dot(d,uSunDir),0.);float ph=.07+.30*pow(s,4.)+.75*pow(s,24.);vec3 T=vec3(1.),I=vec3(0.);float t0=0.;
 for(int i=0;i<6;i++){float f=(float(i)+1.)/6.;float t1=L*f*f*(.3+.7*f);float t=mix(t0,t1,j);vec3 p=uCam+d*t;float n=texture(uNz,p.xz*.012+vec2(uTime*.0035,p.y*.03)).r*.65+texture(uNz,p.xz*.041+vec2(-uTime*.006,p.y*.08)).r*.35;
  float inC=smoothstep(.2,-2.5,p.z)*smoothstep(-42.5,-39.5,p.z)*step(p.y,13.);float den=(uFog.x*exp(-max(p.y,0.)*uFog.y)*mix(1.,smoothstep(.25,.75,n)*2.,uFog.w)+uFog.z)*(1.-.75*inC);float dt=t1-t0;float e=exp(-den*dt);
  float v=vis(p);vec3 S=uFogA*mix(1.,.55+.45*v,.6)*(1.-.93*inC)+uFogS*ph*v*uShaft;I+=T*S*(1.-e);T*=e;t0=t1;}
 oC=vec4((c*T+I)*uW,1.);}`;
const FS_DOWN = `in vec2 vUv;out vec4 oC;uniform sampler2D uT;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=vec3(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(x==0?2.:1.)*(y==0?2.:1.);vec3 q=texture(uT,vUv+vec2(x,y)*uPx).rgb;if(uTh>0.){float m=max(q.r,max(q.g,q.b));q*=smoothstep(uTh,uTh*3.,m);q=min(q,vec3(9.));}c+=q*k;w+=k;}oC=vec4(c/w,1);}`;
const FS_UP = `in vec2 vUv;out vec4 oC;uniform sampler2D uT;uniform vec2 uPx;uniform float uK;void main(){vec3 c=vec3(0);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){float k=(x==0?2.:1.)*(y==0?2.:1.);c+=texture(uT,vUv+vec2(x,y)*uPx).rgb*k;}oC=vec4(c/16.*uK,1);}`;
const FS_POST = G_NOISE + `in vec2 vUv;out vec4 oC;uniform sampler2D uT,uB,uTxt;uniform float uExp,uTxtA,uFrame,uSat,uWarm,uFade,uCon;uniform vec4 uTxtR;
vec3 aces(vec3 x){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=A*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(B*x,0.,1.);}
void main(){vec2 q=vUv-.5;float r2=dot(q*vec2(1.,.5625),q*vec2(1.,.5625));vec2 ca=q*r2*.0045;vec3 c0=texture(uT,vUv).rgb,sm=vec3(0.);float sw=0.;{ivec2 ip=ivec2(gl_FragCoord.xy);float la=0.;vec3 k[9];for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 e=texelFetch(uT,clamp(ip+ivec2(x,y),ivec2(0),textureSize(uT,0)-1),0).rgb;k[(y+1)*3+x+1]=e;la+=dot(e,vec3(.3,.6,.1));}la=la/9.+.004;float l0=dot(c0,vec3(.3,.6,.1));for(int i=0;i<9;i++){float df=(dot(k[i],vec3(.3,.6,.1))-l0)/la;float w=exp(-df*df*13.)*(i==4?1.2:1.);sm+=k[i]*w;sw+=w;}}
 vec3 c=vec3(texture(uT,vUv+ca).r,c0.g,texture(uT,vUv-ca).b)+(sm/sw-c0);
 vec3 b=texture(uB,vUv).rgb;c+=b*vec3(.085,.075,.070);c*=uExp*(1.-.85*r2);c*=mix(vec3(.95,1.,1.07),vec3(1.06,1.,.92),uWarm);
 c=aces(c*1.35);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);
 c=mix(c,c*c*(3.-2.*c),uCon);c+=vec3(-.006,.004,.012)*(1.-smoothstep(0.,.35,l))+vec3(.010,.004,-.010)*smoothstep(.45,1.,l);c=clamp(c,0.,1.);
 c=pow(c,vec3(1./2.2));
 float g=h21(floor(gl_FragCoord.xy)+fract(uFrame*.61803)*vec2(311.,173.))+h21(floor(gl_FragCoord.xy)*1.37+fract(uFrame*.7548)*vec2(127.,411.))-1.;c+=g*.011*(1.-abs(l-.4));
 if(uTxtA>0.){vec2 t=(gl_FragCoord.xy-uTxtR.xy)/uTxtR.zw;if(all(greaterThan(t,vec2(0)))&&all(lessThan(t,vec2(1)))){vec4 k=texture(uTxt,vec2(t.x,1.-t.y));c=mix(c,k.rgb/max(k.a,.001),k.a*uTxtA);}}
 c=mix(c,vec3(.93,.93,.915),uFade);oC=vec4(c,1);}`;
