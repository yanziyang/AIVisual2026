// All light and all surfaces have four bands: red, green, blue and ultraviolet (rgba = R, G, B, UV).
// Only the last pass (POST_FS) turns the four bands into the three a screen can show.
const NOISE_GLSL = `
uniform sampler2D uN;
vec4 tn(vec2 p){return texture(uN,p);}
float fbm(vec2 p){return tn(p).r*.5+tn(p*2.03+.17).g*.25+tn(p*4.1+.31).b*.125+tn(p*8.3+.77).a*.0625;}
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
const float PI=3.14159265;
vec2 equi(vec3 d){return vec2(atan(d.x,-d.z)/(2.*PI)+.5,asin(clamp(d.y,-1.,1.))/PI+.5);}
`;
// Stereographic eye: every direction within 150 x 93 degrees lands on the screen and small round things stay round.
const PROJ_GLSL = `
uniform vec3 uEye;uniform mat3 uCam;uniform vec4 uProj;uniform float uNear;
vec4 project(vec3 wp){vec3 v=(wp-uEye)*uCam;float d=max(length(v),1e-5);float c=-v.z/d;vec2 q=2.*v.xy/(d*max(1.+c,.02));
 if(c<-.72)return vec4(0.,0.,0.,0.)/0.;
 float f=12000.;return vec4((q*uProj.xy+uProj.zw)*d,d*(f+uNear)/(f-uNear)-2.*f*uNear/(f-uNear),d);}
`;
const VEG_VS = NOISE_GLSL + PROJ_GLSL + `
layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aD;
#ifdef INST
layout(location=4) in vec4 iA;layout(location=5) in vec4 iB;
uniform vec4 uFade;
#endif
uniform mat4 uM;uniform mat4 uLVP;uniform float uT,uWash,uSeed;uniform vec4 uWind;
uniform vec4 uA[56],uB[56],uC[56];
out vec3 vP;out vec3 vN;out vec4 vD;out vec3 vO;out float vSeed;flat out vec4 vA,vB,vC;
void main(){
 vec3 p=aP,n=aN.xyz;int m=int(aD.z+.5);vec3 wp;float seed=uSeed;
#ifdef INST
 seed=iB.w;float rank=fract(iB.w),s=iA.w;float dist=length(iA.xyz-uEye);
 float f=1.-clamp((dist-uFade.x)/(uFade.y-uFade.x),0.,1.);float k=smoothstep(0.,.18,f-rank);
 if(k<=0.){gl_Position=vec4(0.,0.,0.,0.)/0.;return;}
 vec3 c=cos(iB.xyz),q=sin(iB.xyz);
 mat3 R=mat3(c.x,0.,-q.x,0.,1.,0.,q.x,0.,c.x)*mat3(1.,0.,0.,0.,c.y,q.y,0.,-q.y,c.y)*mat3(c.z,q.z,0.,-q.z,c.z,0.,0.,0.,1.);
 p*=s*vec3(1.,k,1.);wp=R*p+iA.xyz;n=R*n;vec3 root=iA.xyz;
#else
 wp=(uM*vec4(p,1.)).xyz;n=mat3(uM)*n;vec3 root=uM[3].xyz;
#endif
 float fx=max(aN.w,0.);if(fx>0.){float ph=dot(root.xz,vec2(.41,.27)),sd=floor(seed)*.37;
  float g=sin(uT*1.5+ph)+.55*sin(uT*3.3+ph*2.3+sd)+.25*sin(uT*7.1+sd*3.);
  wp.xz+=uWind.xz*(.6+g)*fx*fx*uWind.w;wp.y-=abs(g)*fx*fx*length(uWind.xz)*uWind.w*.3;
  vec3 fd=abs(uC[m].x-1.)<.5?n:vec3(.35,.12,.25);wp+=fd*sin(uT*11.+sd*5.+root.x*40.)*fx*uWind.y*.004;
  float dw=length(wp-uEye);wp+=normalize(vec3(sin(uT*31.+sd),-.6,cos(uT*27.+sd*2.)))*uWash*fx*exp(-dw*7.);}
 vP=wp;vN=normalize(n);vD=vec4(aD.x/255.,aD.y/255.,aD.z,aD.w/255.);vO=aP;vSeed=seed;vA=uA[m];vB=uB[m];vC=uC[m];
#ifdef SHADOW
 gl_Position=uLVP*vec4(wp,1.);
#else
 gl_Position=project(wp);
#endif
}`;
const SHADOW_FS = `in vec3 vP;in vec3 vN;in vec4 vD;in vec3 vO;in float vSeed;flat in vec4 vA,vB,vC;void main(){}`;
const LIGHT_GLSL = `
uniform sampler2DShadow uS0,uS1,uS2;uniform sampler2D uSky;uniform mat4 uL0,uL1,uL2;uniform vec3 uSunD;uniform vec4 uSun,uAmbU,uAmbH,uGnd,uHazeC;uniform vec4 uHazeK;uniform float uFrame,uWet,uShOn;
float rnd;
float tap(sampler2DShadow s,vec3 q,float tx){float a=rnd*6.283;vec2 o=vec2(cos(a),sin(a))*sqrt(fract(rnd*7.13+.3))*tx;return .5*(texture(s,vec3(q.xy+o,q.z))+texture(s,vec3(q.xy-o.yx*vec2(1.,-1.)*.7,q.z)));}
float shadow(vec3 P,vec3 N){if(uShOn<.5)return 1.;
 vec3 q=(uL0*vec4(P+N*.0012,1.)).xyz;if(max(abs(q.x-.5),abs(q.y-.5))<.485)return tap(uS0,q,.0016);
 q=(uL1*vec4(P+N*.008,1.)).xyz;if(max(abs(q.x-.5),abs(q.y-.5))<.485)return tap(uS1,q,.0012);
 q=(uL2*vec4(P+N*.07,1.)).xyz;if(max(abs(q.x-.5),abs(q.y-.5))<.485)return tap(uS2,q,.0011);return 1.;}
vec4 amb(vec3 n){float y=n.y;return y>0.?mix(uAmbH,uAmbU,y):mix(uAmbH*.75,uGnd,min(1.,-y*1.6));}
vec4 haze(vec4 c,vec3 P){float d=length(P-uEye);vec4 k=exp(-d*uHazeK*exp(-max(P.y,0.)*.0004));vec3 v=normalize(P-uEye);float m=pow(max(dot(v,uSunD),0.),6.);return c*k+(uHazeC+uSun*vec4(.16,.14,.1,.06)*m)*(1.-k);}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(PI*d*d);}
vec4 shade(vec3 P,vec3 N,vec3 V,vec4 alb,vec4 trans,float spec,float rough,float ao){
 float sh=shadow(P,N),nl=dot(N,uSunD);vec3 H=normalize(uSunD+V);
 vec4 c=alb*uSun*(max(nl,0.)*sh)+trans*uSun*(max(-nl,0.)*.8+.12)*sh;
 float a2=ao*ao;c+=alb*amb(N)*mix(a2,ao,.5)+trans*amb(-N)*.45*ao;
 rough=mix(rough,rough*.45,uWet);float fr=.04+max(.96-rough*1.15,.02)*pow(1.-max(dot(N,V),0.),5.);spec=mix(spec,max(spec,.75),uWet*.8);
 if(spec>.01){c+=uSun*min(ggx(max(dot(N,H),0.),rough),14.)*fr*spec*max(nl,0.)*sh*1.6;
  vec3 R=reflect(-V,N);c+=textureLod(uSky,equi(R),2.+rough*5.)*fr*spec*(1.-rough*.55)*ao*(R.y<0.?.35:1.);}
 return c;}
`;
const VEG_FS = NOISE_GLSL + `uniform vec3 uEye;` + LIGHT_GLSL + `
in vec3 vP;in vec3 vN;in vec4 vD;in vec3 vO;in float vSeed;flat in vec4 vA,vB,vC;out vec4 o;uniform float uCover,uGlow;
void main(){
 rnd=fract(h12(gl_FragCoord.xy)+uFrame*.61803);
 vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;
 float u=vD.x,v=vD.y,ao=vD.w,sd=floor(vSeed);int ty=int(vC.x+.5);float spec=vC.y,rough=vC.z,tr=vC.w;
 vec4 A=mix(vA,vB,u);vec4 T=vec4(0.);float hs=fract(sd*.6180);
 if(ty==1){ // leaf blade: midrib, fine veins, some dry tips
  float r=abs(v-.5)*2.;A*=.82+.36*hs;A=mix(A,vec4(.36,.30,.13,.05),smoothstep(.72,1.,u)*step(.62,hs)*.8);
  float ve=sin(v*48.)*.5+.5;A*=.9+.12*ve;A*=1.+.35*smoothstep(.16,.0,r);T=A*vec4(1.25,1.5,.5,.03)*tr;}
 else if(ty==2){ // petal with an ultraviolet guide: visible colour is even, UV changes along the petal
  float k=smoothstep(.42,.56,u+(tn(vec2(v*.7,hs)).r-.5)*.12);A=vec4(mix(vA.rgb,vB.rgb,u*.25),mix(vA.a,vB.a,k));
  float ve=pow(abs(sin(v*19.)),6.);A*=1.-.14*ve;A*=.92+.16*tn(vec2(u*3.+hs,v*.9)).b;A.rgb*=.92+.16*hs;T=A*tr;}
 else if(ty==3){ // scarlet gilia: pale flecks near the throat
  float fl=smoothstep(.60,.78,tn(vec2(u*3.6+hs,v*1.5+hs*3.)).g+(.18-abs(u-.32))*.8);
  A=mix(vA,vB,fl*.55);A=mix(A,vA*vec4(1.2,1.6,1.3,1.),.35*pow(abs(sin(v*15.7)),3.)*(1.-u));A*=.90+.2*tn(vec2(u*5.,v*2.6)).b;A*=.86+.22*tn(vec2(u*.4,v*.25+hs)).b+.1*hs;A*=mix(.62,1.,smoothstep(0.,.16,u));T=A*tr;}
 else if(ty==4){ // aspen bark
  vec2 q=vec2(v*3.,vO.y*.55);float e=tn(q*vec2(.12,.22)+sd*.13).r,l=tn(q*vec2(.05,1.7)+sd*.31).g;
  float eye=smoothstep(.70,.76,tn(q*vec2(.21,.30)+sd*.21).b+e*.12);float ln=smoothstep(.66,.74,l);
  A=mix(vA*(.75+.4*e),vB,max(eye,ln*.7));A=mix(A,vA*vec4(.8,1.,.6,.6),.25*tn(q*.1).a);N=normalize(N+(vec3(e,l,e)-.5)*.35*eye);}
 else if(ty==5){ // feathers: overlapping scales
  vec2 q=vec2(v*64.,u*52.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-vec2(.5,.0);float d=length(f*vec2(1.,.8));
  float ed=smoothstep(.62,.40,d);float ba=.5+.5*sin((f.x*5.+f.y*22.));A=mix(vA,vB,tn(floor(q)*.013).r)*(.74+.34*ed)*(.92+.12*ba);
  N=normalize(N+vec3(f.x*.5,(f.y-.4)*.35,0.)*ed*.7);spec*=.5+.5*ed;T=A*.1;}
 else if(ty==6){ // gorget: mirror-like scales whose colour depends on the angle
  vec2 q=vec2(v*58.,u*46.);q.x+=.5*mod(floor(q.y),2.);vec2 f=fract(q)-vec2(.5,.0);float d=length(f*vec2(1.,.8)),ed=smoothstep(.62,.44,d);
  N=normalize(N+vec3(f.x,(f.y-.4),0.)*.22+(tn(floor(q)*.031).rgb-.5)*.12);float c=pow(max(dot(N,V),0.),1.6);
  vec4 ir=mix(vec4(.55,.42,.04,.06),vA,smoothstep(.15,.6,c));A=vec4(.03,.014,.01,.01)+ir*(.18+.82*c)*(.35+.65*ed)*uGlow;}
 else if(ty==7){ // lichen, silk and plant down
  float e=fbm(vO.xz*22.+vO.y*17.+sd);A=mix(vA,vB,smoothstep(.36,.6,e));float e2=tn(vec2(atan(vO.x,vO.z)*2.4+vO.y*30.,vO.y*48.)).g;A*=.35+1.1*e2;N=normalize(N+(vec3(e2,e,e2)-.5)*.9);}
 else if(ty==8){A=mix(vA,vB,smoothstep(.2,.9,tn(vO.xz*vec2(21.,21.)+vO.y*13.).r))*(.8+.3*hs);T=A*tr;}
 else if(ty==9){ // wing: thin vane with shafts, see-through
  float sh=smoothstep(.12,.02,abs(fract(v*10.)-.5)*u);A=mix(vA,vB,sh);T=A*.6;}
 else if(ty==10){ // simple petals
  A*=.85+.3*hs;A*=.93+.1*sin(v*30.);T=A*tr;}
 else if(ty==11){ // spruce bark
  float e=tn(vec2(v*.9,vO.y*.7)+sd*.1).r,f=tn(vec2(v*2.1,vO.y*2.3)).g;A=mix(vA,vB,smoothstep(.35,.65,e*.6+f*.4));N=normalize(N+(vec3(e,f,e)-.5)*.5);}
 else{A*=.85+.3*hs;T=A*tr;}
 A=mix(A,A*vec4(.72,.74,.70,.8),uWet);
 if(uCover<1.&&fract(rnd*3.7+.13)>uCover)discard;
 o=haze(shade(vP,N,V,A,T,spec,rough,ao),vP);
}`;
// ground close to the eye: a polar grid whose height comes from a texture
const GROUND_VS = NOISE_GLSL + PROJ_GLSL + `layout(location=0) in vec3 aP;uniform sampler2D uHgt;uniform vec3 uHs;uniform mat4 uLVP;out vec3 vP;out vec3 vN;
float hg(vec2 p){return texture(uHgt,p*uHs.x+.5).r;}
void main(){vec2 p=uEye.xz+aP.xz;float e=max(.6,length(aP.xz)*.03);float y=hg(p);vP=vec3(p.x,y,p.y);vN=normalize(vec3(hg(p-vec2(e,0.))-hg(p+vec2(e,0.)),2.*e,hg(p-vec2(0.,e))-hg(p+vec2(0.,e))));
#ifdef SHADOW
 gl_Position=uLVP*vec4(vP,1.);
#else
 gl_Position=project(vP);
#endif
}`;
const GROUND_FS = NOISE_GLSL + `uniform vec3 uEye;` + LIGHT_GLSL + `in vec3 vP;in vec3 vN;out vec4 o;
void main(){rnd=fract(h12(gl_FragCoord.xy)+uFrame*.61803);vec3 V=normalize(uEye-vP),N=normalize(vN);float d=length(vP-uEye);vec2 p=vP.xz;
 float a=tn(p*.9).r,b=tn(p*3.7).g,c=tn(p*.021).r,g=tn(p*.0043+.3).g;
 vec4 soil=mix(vec4(.055,.038,.022,.012),vec4(.19,.145,.085,.05),a*b*1.7);
 vec4 grass=mix(vec4(.055,.105,.018,.010),vec4(.13,.155,.04,.016),c)*(.7+.6*tn(p*.31).b);grass=mix(grass,vec4(.17,.15,.06,.02),smoothstep(.5,.75,g)*.5);
 // drifts of flowers too far away to be drawn one by one
 float fl=smoothstep(.62,.8,tn(p*.13).b)*smoothstep(.42,.62,tn(p*.012+.6).r)*exp(-d*.004);grass=mix(grass,vec4(.55,.42,.05,.22),fl*.4);
 fl=smoothstep(.62,.8,tn(p*.17+.4).a)*smoothstep(.45,.62,tn(p*.010+.1).g)*exp(-d*.004);grass=mix(grass,vec4(.30,.22,.5,.32),fl*.4);
 float far=smoothstep(3.,26.,d);vec4 A=mix(soil,grass,mix(.25,1.,far));N=normalize(N+vec3(a-.5,0.,b-.5)*mix(.9,.25,far));
 A=mix(A,A*.7,uWet);o=haze(shade(vP,N,V,A,vec4(0.),.1,.8,mix(.42,.86,far)),vP);}`;
const MOUNT_VS = NOISE_GLSL + PROJ_GLSL + `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aD;out vec3 vP;out vec3 vN;out vec4 vD;void main(){vP=aP;vN=aN.xyz;vD=aD/255.;gl_Position=project(aP);}`;
const MOUNT_FS = NOISE_GLSL + `uniform vec3 uEye;` + LIGHT_GLSL + `in vec3 vP;in vec3 vN;in vec4 vD;out vec4 o;uniform float uCloudSh;
void main(){rnd=.5;vec3 V=normalize(uEye-vP),N=normalize(vN);vec2 p=vP.xz;
 float a=tn(p*.0011).r,b=tn(p*.0047+vP.y*.003).g,c=tn(p*.021+vP.y*.01).b,st=tn(vec2(vP.y*.012+a*.5,dot(p,vec2(.0006)))).r;
 N=normalize(N+(vec3(b,c,a)-.5)*vec3(.8,.2,.8));float sl=N.y;
 vec4 rock=mix(vec4(.17,.135,.115,.075),vec4(.33,.28,.25,.16),st*.6+c*.5);vec4 mead=mix(vec4(.10,.135,.035,.014),vec4(.16,.17,.06,.02),b);
 vec4 wood=vec4(.018,.034,.014,.006)*(.5+1.1*c);vec4 asp=vec4(.085,.14,.03,.012)*(.6+.8*c);
 float h=vP.y+(a-.5)*260.+(c-.5)*60.;float tl=1.-smoothstep(560.,700.,h);
 vec4 A=mix(rock,mead,smoothstep(.62,.8,sl)*(1.-smoothstep(700.,900.,h)));
 float w=smoothstep(.40,.50,a*.55+b*.5)*tl*smoothstep(.3,.5,sl);A=mix(A,wood,w);A=mix(A,asp,smoothstep(.55,.62,tn(p*.0021+.4).g)*tl*(1.-w*.6)*.8);
 float sn=smoothstep(.57,.66,tn(p*vec2(.0023,.0031)+.2).b+(vP.y-900.)*.00016)*smoothstep(620.,860.,h)*smoothstep(.35,.6,sl);A=mix(A,vec4(.82,.85,.9,.88),sn);
 float cs=1.-uCloudSh*smoothstep(.45,.6,tn(p*.00023+.1).g);float nl=max(dot(N,uSunD),0.);
 o=haze(A*(uSun*nl*cs+amb(N)*.9),vP);}`;
// sky painted once per shot into a panorama
const SKY_FS = NOISE_GLSL + `in vec2 vUv;out vec4 o;uniform vec3 uSunD;uniform vec4 uZen,uHor,uGlow4,uCloudL,uCloudD;uniform vec4 uCl;
float dens(vec2 p){float b=tn(p*.021+uCl.y).r*.55+tn(p*.055+uCl.y*1.7).g*.27+tn(p*.13).b*.13+tn(p*.31).a*.07+tn(p*.71).r*.04;return b;}
void main(){float az=(vUv.x-.5)*2.*PI,el=(vUv.y-.5)*PI;vec3 d=vec3(sin(az)*cos(el),sin(el),-cos(az)*cos(el));
 float y=max(d.y,0.);vec4 c=mix(uHor,uZen,pow(y,.42));float m=max(dot(d,uSunD),0.);
 c+=uGlow4*(.55*pow(m,5.)*(1.-y*.6)+1.6*pow(m,48.)+7.*pow(m,900.));
 if(d.y>.005){vec2 p=d.xz/(d.y+.12)*2.3;float n=dens(p),k=smoothstep(uCl.x,uCl.x+uCl.z,n);
  vec2 sd=uSunD.xz/(uSunD.y+.25);float n2=dens(p+sd*.32),n3=dens(p+sd*.9);float lit=exp(-max(0.,(n2-uCl.x))*7.-max(0.,n3-uCl.x)*4.);
  vec4 cl=mix(uCloudD,uCloudL,lit)*(1.-.25*k)+uGlow4*pow(m,9.)*(1.-k)*1.4;k*=smoothstep(.005,.13,d.y)*uCl.w;c=mix(c,cl,k);}
 if(d.y<0.)c=mix(uHor,uHor*vec4(.35,.4,.25,.12),smoothstep(0.,-.25,d.y));o=c;}`;
const BACK_FS = NOISE_GLSL + `in vec2 vUv;out vec4 o;uniform sampler2D uSky;uniform mat3 uCam;uniform vec4 uProj;uniform vec3 uSunD;uniform vec4 uSun;uniform vec4 uBow;
void main(){vec2 q=(vUv*2.-1.-uProj.zw)/uProj.xy;float r2=dot(q,q)*.25;vec3 v=vec3(q,-(1.-r2))/(1.+r2);vec3 d=normalize(uCam*v);
 vec4 c=textureLod(uSky,equi(d),0.);float s=dot(d,uSunD);c+=uSun*smoothstep(.99995,.99999,s)*30.*uBow.w;
 if(uBow.x>0.){float a=degrees(acos(clamp(-s,-1.,1.)));c*=1.-smoothstep(42.6,43.4,a)*(1.-smoothstep(49.2,50.4,a))*.12*uBow.x;}
 o=c;}`;
// rainbow, added in front of the mountains. Each band of light leaves the drops at its own angle; ultraviolet lies inside violet.
// Angles from the refractive index of water near 620, 540, 450 and 360 nm.
const BOW_FS = `in vec2 vUv;out vec4 o;uniform mat3 uCam;uniform vec4 uProj;uniform vec3 uSunD;uniform vec4 uBow;
void main(){vec2 q=(vUv*2.-1.-uProj.zw)/uProj.xy;float r2=dot(q,q)*.25;vec3 d=normalize(uCam*(vec3(q,-(1.-r2))/(1.+r2)));float a=degrees(acos(clamp(-dot(d,uSunD),-1.,1.)));
 vec4 w=vec4(.42,.42,.46,.62),b=exp(-pow((a-vec4(42.25,41.80,41.20,39.95))/w,vec4(2.)))+exp(-pow((a-vec4(50.58,51.39,52.48,54.75))/(w*1.7),vec4(2.)))*.20;float ins=smoothstep(41.4,37.5,a)*.07;
 o=(b*vec4(1.,.90,1.05,1.35)+ins)*uBow.x*uBow.y*smoothstep(uBow.z-.02,uBow.z+.16,d.y)*(.55+.45*smoothstep(.0,.45,d.y));}`;
// falling water: each drop bends the scene behind it upside down
const DROP_FS = NOISE_GLSL + `uniform vec3 uEye;` + LIGHT_GLSL + `in vec3 vP;in vec3 vN;in vec4 vD;in vec3 vO;in float vSeed;flat in vec4 vA,vB,vC;out vec4 o;
void main(){vec3 V=normalize(uEye-vP),N=normalize(vN);if(dot(N,V)<0.)N=-N;vec3 T=refract(-V,N,.752);T=refract(reflect(-T,N)*-1.,N,.9);if(dot(T,T)<.1)T=-V;
 vec3 d=normalize(mix(-V,-N,1.35));float fr=.03+.97*pow(1.-max(dot(N,V),0.),4.);
 vec4 c=d.y>0.?textureLod(uSky,equi(d),2.5):mix(uAmbH*vec4(.5,.6,.35,.3),uGnd*1.3,min(1.,-d.y*2.));c*=.35+.65*smoothstep(.05,.55,dot(N,V));
 c=mix(c,textureLod(uSky,equi(reflect(-V,N)),2.),fr);vec3 h=normalize(uSunD+V);c+=uSun*pow(max(dot(N,h),0.),500.)*8.+uSun*pow(max(dot(-N,uSunD),0.),60.)*.8;o=haze(c,vP);}`;
const COPY_FS = `in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform float uK;void main(){o=min(texelFetch(uTex,ivec2(gl_FragCoord.xy),0),vec4(24.))*uK;}`;
const BRIGHT_FS = `in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform float uExp;void main(){vec2 px=1./vec2(textureSize(uTex,0));vec4 c=vec4(0.);for(int i=0;i<4;i++)for(int j=0;j<4;j++)c+=min(texture(uTex,vUv+(vec2(i,j)-1.5)*px)*uExp,vec4(9.));c/=16.;o=max(c-.85,0.)+c*.035;}`;
const BLUR_FS = `in vec2 vUv;out vec4 o;uniform sampler2D uTex;uniform vec2 uD;void main(){vec4 c=vec4(0.);float s=0.;for(int i=-8;i<=8;i++){float w=exp(-float(i*i)/22.);c+=texture(uTex,vUv+uD*float(i))*w;s+=w;}o=c/s;}`;
const POST_FS = NOISE_GLSL + `in vec2 vUv;out vec4 o;uniform sampler2D uTex,uBl1,uBl2,uCap;uniform float uExp,uBird,uLid,uAcu,uGrain,uSat;uniform vec4 uWave,uCapA;uniform vec2 uHalf;
// Four bands to three. The "human" picture drops the ultraviolet. The "bird" picture has to put it somewhere:
// it is shown as extra violet-magenta light, and visible blue moves a little towards cyan to make room.
vec3 human(vec4 c){return c.rgb;}
vec3 bird(vec4 c){vec3 v=c.rgb;float u=c.a;
 vec3 r=vec3(v.r*.84+u*.17,v.g*.92+v.b*.12-u*.04,v.b*.52+u*.52);
 float l=dot(v,vec3(.3,.5,.2)),ex=max(u-l*.85,0.),de=max(l*.55-u,0.);
 r+=vec3(.15,-.04,.36)*ex;r*=1.+de*0.;r-=vec3(-.05,.0,.10)*de;return max(r,0.);}
vec3 tone(vec3 x){x*=.82;return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec4 smp(vec2 u,float r){if(r<.35)return texture(uTex,u);vec2 p=r/vec2(textureSize(uTex,0));vec4 c=texture(uTex,u)*.22;for(int i=0;i<6;i++){float a=float(i)*1.0472+.4;c+=texture(uTex,u+vec2(cos(a),sin(a))*p)*.13;}return c;}
void main(){vec2 q=(vUv*2.-1.)*uHalf;float r=length(q),th=2.*atan(r*.5);
 // sharp areas of the two retinas: about 16 and 59 degrees to each side; softer in between
 vec3 d=vec3(q/max(r,1e-4)*sin(th),-cos(th));float az=degrees(atan(abs(d.x),-d.z)),el=degrees(asin(d.y));
 float a1=length(vec2((az-16.)*.75,el*.9+2.)),a2=length(vec2(az-59.,el+4.));float soft=smoothstep(14.,46.,min(a1,a2));
 vec4 c=smp(vUv,soft*uAcu);c+=texture(uBl1,vUv)*.10/uExp+texture(uBl2,vUv)*.09/uExp;c*=uExp;
 float b=uBird;if(uWave.w>.5){float w=(r+(fbm(q*.13)-.5)*.35)-uWave.x;b=1.-smoothstep(-.12,.12,w);c.a+=.20*exp(-w*w*60.)*(c.b+.15);}
 vec3 x=mix(human(c),bird(c),b);float l=dot(x,vec3(.25,.6,.15));x=max(mix(vec3(l),x,uSat),0.);
 x=tone(x);x*=1.-.20*smoothstep(1.0,1.95,r);x=pow(x,vec3(1./2.2));
 // eyelids
 if(uLid>0.){float e=(1.-uLid)*1.25;float y=q.y+.10-.10*(1.-uLid),yy=y>0.?y/1.0:-y/1.15;float ed=e*sqrt(max(0.,1.-pow(abs(q.x)/2.3,2.)));float k=smoothstep(ed-.16*(.3+e),ed+.02,yy);x=mix(x,vec3(.028,.012,.010)*(1.-uLid),k);x*=(1.-.35*uLid)*(1.-smoothstep(.9,.99,uLid));}
 x+=(h12(gl_FragCoord.xy+uGrain*vec2(13.7,7.1))-.5)*.0085;
 if(uCapA.x>0.){vec4 t=texture(uCap,vUv);x=mix(x*(1.-t.r*.40*uCapA.x),vec3(1.,.985,.955),t.g*uCapA.x);}
 o=vec4(clamp(x,0.,1.),1.);}`;
