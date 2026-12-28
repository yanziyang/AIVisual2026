// How things look. Every opaque program writes light in rgb and distance from the eye in alpha (negative = an aircraft, which the camera smear leaves alone).
const V_JET = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aM;layout(location=3)in vec2 aT;uniform mat4 uVP,uM,uPart[13];out vec3 vP,vN,vL;out vec2 vT;out float vA;flat out int vI,vK,vE;
void main(){int k=int(aM.y+.5);mat4 Q=uM*uPart[k];vec4 w=Q*vec4(aP,1.);vP=w.xyz;vN=mat3(Q)*aN.xyz;vL=aP;vT=aT;vA=aN.w;vI=int(aM.x+.5);vK=k;vE=int(aM.z+.5);gl_Position=uVP*w;}`;
const G_CUT = `uniform float uBay,uJet;uniform vec4 uClip,uClip2;
void cut(vec3 L,int m,int part){if(uJet<.5&&m==0&&part==0&&L.y<.75){float q=(9.8-L.z-4.98)/1.30;if(abs(q)<1.&&abs(L.x)<.50*sqrt(1.-q*q)*(1.+.12*q))discard;}if(uBay>0.&&part==0&&m==1&&L.y<-.9&&L.x>.07&&L.x<1.17&&L.z<2.45&&L.z>-1.55)discard;if(dot(uClip.xyz,L)<uClip.w||dot(uClip2.xyz,L)<uClip2.w)discard;}`;
const F_JDEP = `in vec3 vL;flat in int vI,vK;in vec3 vP,vN;in vec2 vT;in float vA;${G_CUT}void main(){cut(vL,vI,vK);}`;
const F_JET = `in vec3 vP,vN,vL;in vec2 vT;in float vA;flat in int vI,vK,vE;out vec4 o;${G_NOISE}${G_LIGHT}${G_SHADOW}${G_CUT}
uniform sampler2D tN,tP0,tP1,tP2;uniform vec3 uCam;uniform mat4 uM;uniform float uSeed,uAB,uShade,uT,uGlass,uBurn,uDirt;uniform vec4 uPL;uniform vec3 uPLc;
vec2 jit(){float a=ign(gl_FragCoord.xy+uSeed*vec2(47.,17.))*6.2831853,r=sqrt(fract(ign(gl_FragCoord.yx+31.)+uSeed*.61803399));return vec2(cos(a),sin(a))*r;}
vec3 bump(vec3 P,vec3 N,float h){vec3 a=dFdx(P),b=dFdy(P);float x=dFdx(h),y=dFdy(h);vec3 r=cross(b,N),s=cross(N,a);float d=dot(a,r);return normalize(abs(d)*N-sign(d)*(x*r+y*s));}
void main(){cut(vL,vI,vK);vec3 v=vP-uCam;float D=length(v);vec3 V=-v/D,N=normalize(vN);if(dot(N,V)<0.)N=-N;float ao=vA,rough=.42,h=0.;vec3 alb=vec3(.05),F0=vec3(.04),em=vec3(0);vec2 T=vT;
 if(vI<=2){vec2 u=T/vec2(${f(SHEET.w)},${f(SHEET.h)});vec4 p=vI==0?texture(tP0,u):vI==1?texture(tP1,u):texture(tP2,u);float mark=p.b;if(uJet<.5&&(vI==0&&vL.x<0.||vI==1&&vL.x>0.))mark=0.;if(vI==2&&T.y>3.2&&((vL.x<0.)!=(vE==1))){mark=texture(tP2,vec2((28.7-T.x)/${f(SHEET.w)},u.y)).b;}
  vec4 n=texture(tN,T/3.1),n2=texture(tN,vec2(T.x*.05,T.y*.33)),n3=texture(tN,T/.7),nl2=textureLod(tN,T/2.3,3.5);float ink=1.-p.r;
  if(uJet<.5){float t=p.g*(.93+.14*n.z)*(.95+.10*n2.z);alb=t*t*.56*vec3(.88,.97,1.08);alb=mix(alb,vec3(.028,.030,.034),mark*.72);alb*=1.-.62*ink;alb*=1.-uDirt*smoothstep(.45,.75,n2.z*.6+n.z*.4)*.35;F0=vec3(.105,.105,.11)*(1.-.5*mark);rough=.30+.16*n.z+.03*n3.z;h=-ink*.0011+(nl2.z-.5)*.006;}
  else{float t=p.g*(.88+.24*n.z);alb=t*t*.62*vec3(.80,.92,1.10);alb=mix(alb,vec3(.55,.022,.015),mark*.92);alb*=1.-.6*ink;F0=vec3(.07);rough=.38+.18*n.z;h=-ink*.0012+(nl2.z-.5)*.006;}
  if(uBurn>0.){float b=smoothstep(.62-uBurn*.5,.80-uBurn*.5,n.y*.6+n3.z*.4);alb=mix(alb,vec3(.012),b);rough=mix(rough,.8,b);em+=vec3(9.,2.2,.25)*uBurn*smoothstep(.10,.0,abs(b-.45))*n3.x*1.5;}
 }else if(vI==4){float a=T.x,k=texture(tN,vec2(T.y*3.,a*.4)).z;alb=mix(vec3(.17,.16,.15),vec3(.10,.085,.075),smoothstep(.5,3.5,a));alb=mix(alb,vec3(.07,.085,.14),smoothstep(2.6,3.4,a)*.5);F0=alb*1.8+.05;rough=.34+.2*k;h=-smoothstep(.04,.0,abs(fract(a*1.5)-.5)-.0)*.003;alb*=.8;em+=vec3(1.6,.35,.05)*uAB*smoothstep(3.2,4.1,a)*.9;
 }else if(vI==5){float d=T.x;alb=vec3(.42,.44,.46)*exp(-d*1.1);ao*=exp(-d*.9);rough=.5;}
 else if(vI==6){alb=vec3(.012);rough=.55;}
 else if(vI==7){float a=abs(vL.x);alb=vec3(.22,.23,.24);alb=mix(alb,vec3(.03),smoothstep(.030,.024,a));F0=vec3(.06);rough=.22;}
 else if(vI==8){alb=vec3(.004);F0=vec3(.30,.20,.10)*1.2;rough=.07;}
 else if(vI==9){vec4 n=texture(tN,vL.xy*1.3+vL.z);alb=vec3(.040,.046,.034)*(.6+.8*n.z);h=(n.z-.5)*.012;rough=.8;}
 else if(vI==10){float s=T.x;alb=vec3(.52,.53,.54);alb*=1.-.55*smoothstep(.012,.006,abs(s-1.45))-.55*smoothstep(.012,.006,abs(s-2.45))-.5*smoothstep(.012,.006,abs(s-.98));alb=mix(alb,vec3(.55,.36,.03),step(abs(s-1.30),.03));alb=mix(alb,vec3(.24,.10,.03),step(abs(s-2.62),.035));rough=.35;F0=vec3(.05);}
 else if(vI==11){alb=vec3(.62,.60,.55);rough=.25;F0=vec3(.05);if(uJet>2.5){alb=vec3(.02);F0=vec3(.5);rough=.08;}}
 else if(vI==12){alb=vec3(.66,.67,.66);vec2 g=abs(fract(T*vec2(1.5,2.6))-.5);alb*=1.-.45*smoothstep(.47,.49,max(g.x,g.y));alb*=.75+.4*texture(tN,T*.4).z;rough=.4;}
 else if(vI==13){float a=T.x,fl=.85+.3*texture(tN,vec2(uT*3.,T.y)).z;alb=vec3(.035);rough=.6;em=mix(vec3(24.,11.,4.),vec3(9.,2.2,.4),smoothstep(0.,1.,a))*uAB*fl+vec3(.9,.16,.02)*(1.-a)*.8;}
 else if(vI==14){alb=vec3(.045,.05,.055);F0=vec3(.08);rough=.4;}
 else if(vI==15){em=T.x>2.5?vec3(.05,.55,.35)*step(.12,fract(T.y*7.)):(T.x<1.5?vec3(30.,1.5,.8):vec3(.8,26.,6.));}
 vec2 J=jit();float sh=sunVis(vP+N*.02,J)*uShade;vec3 R;
 if(uGlass>.5){ // canopy: gold film; the cockpit behind it has already been drawn
  R=reflect(-V,N);float c=sat(dot(N,V)),fr=pow(1.-c,5.),F=(uJet<.5?.17:.10)+.83*fr;vec3 tint=uJet<.5?vec3(1.,.74,.40):vec3(.75,.85,1.);vec3 e=envAt(R,.6)*F*mix(tint,vec3(1.),fr);float g=smoothstep(.9975,.9995,dot(R,SUN));e+=SUNC*sh*(g*26.+pow(sat(dot(R,SUN)),220.)*2.)*mix(tint,vec3(1.),.4)*(F+.1);if(T.x>1.5){o=vec4(e*.5,.06);return;}
  float al=uJet<.5?.50:.55;al=mix(al,.96,fr);o=vec4(e+vec3(.058,.033,.015)*(openSky(N)+SUNC*max(dot(N,SUN),0.)*sh*.2)*(uJet<.5?1.:.2),al);return;}
 vec3 n=h!=0.?bump(vP,N,h*smoothstep(90.,12.,D)):N;float nl=dot(n,SUN),nv=sat(dot(n,V))+1e-3;vec3 H=normalize(V+SUN);float nh=sat(dot(n,H)),a=rough*rough,a2=a*a,g=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));float lv=max(nl,0.);float vis=.25/mix(nv*lv*2.+.05,nv+lv,a);
 vec3 Fh=F0+(1.-F0)*pow(1.-sat(dot(V,H)),5.);vec3 c=alb*SUNC*lv*sh*.3183+SUNC*lv*sh*min(g*vis,40.)*Fh;
 float occ=mix(.25,1.,ao)*ao;c+=alb*openSky(n)*occ;R=reflect(-V,n);vec3 Fe=F0+(max(vec3(1.-rough),F0)-F0)*pow(1.-nv,5.);c+=envAt(R,1.+rough*7.)*Fe*mix(.2,1.,ao)*ao;
 if(uPL.w>0.){vec3 l=uPL.xyz-vP;float d2=dot(l,l);l/=sqrt(d2);float k=uPL.w*uPL.w/(d2+uPL.w*.3);c+=uPLc*k*(alb*(max(dot(n,l),0.)+.12)+Fh*pow(sat(dot(n,normalize(l+V))),24.)*1.4)*mix(.4,1.,ao);}
 c+=em;o=vec4(air(c,uCam,vP),-D);}`;
// ---- sky and sea in one: the sea is a plane met by the view ray, its waves are slopes read from the wave tile ----
const F_SKYSEA = `in vec2 uv;out vec4 o;uniform vec3 uCam;uniform mat3 uRay;uniform sampler2D tN,tW;uniform vec4 uWk[2];uniform vec4 uWk2;${G_NOISE}${G_LIGHT}${G_CLOUD}
void main(){vec3 d=normalize(uRay*vec3(uv*2.-1.,1.));float t=uCam.y/max(-d.y,1e-5);vec3 P=uCam+d*min(t,90000.);vec2 q=P.xz,q2=mat2(.8,-.6,.6,.8)*q;
 vec4 a=texture(tW,q/610.+uT*vec2(.009,.012)),b=texture(tW,q2/83.+uT*vec2(-.03,.041)),c4=texture(tW,q/11.3+uT*vec2(.11,.09)),n=texture(tN,q/370.),n1=texture(tN,q/29.),n2=texture(tN,q/2600.);
 if(d.y>=-1e-5||t>89999.){vec3 c=skyBlur(d,0.);float m=dot(d,SUN);c+=vec3(1.,.66,.34)*(5.*pow(sat(m),420.)+1.1*pow(sat(m),44.));c+=vec3(1.,.84,.58)*1000.*smoothstep(.99989,.99994,m);o=vec4(c,90000.);return;}
 float gust=.55+.9*n2.z;vec2 g=a.rg*.075+(transpose(mat2(.8,-.6,.6,.8))*b.rg)*.095*gust+c4.rg*.07*gust;float var=.0025+.030*smoothstep(150.,9000.,t)*gust;vec3 N=normalize(vec3(-g.x,1.,-g.y));vec3 R=reflect(d,N);if(R.y<.0)R.y=-R.y*.4;R=normalize(R+vec3(0.,.02+var*2.,0.));
 float cs=uCl.x<.9||uDeck.w>0.?cloudShade(P):1.;float F=.02+.98*pow(1.-sat(dot(-d,N)),5.);F=min(F,mix(.92,.55,smoothstep(300.,12000.,t)));
 vec3 deep=mix(vec3(.004,.020,.032),vec3(.010,.060,.070),smoothstep(-1.,1.8,a.b*.8+b.b*.6));vec3 c=deep*(openSky(vec3(0,1,0))*.8+SUNC*SUN.y*cs*.9);c+=vec3(.01,.10,.09)*pow(sat(dot(d,SUN)*.5+.5),3.)*smoothstep(.3,2.2,a.b*.8+b.b*.6)*SUNC*.12*cs;
 c=mix(c,skyBlur(R,1.6)*mix(.75,1.,cs),F);vec3 H=normalize(SUN-d);float nh=dot(N,H),al=var+.004;c+=SUNC*cs*min(al/(3.1416*pow(nh*nh*(al-1.)+1.,2.)),240.)*(.02+.98*pow(1.-sat(dot(H,-d)),5.))*.55*smoothstep(0.,.05,dot(R,vec3(0,1,0)));
 float fo=smoothstep(1.75,2.5,a.b*.75+b.b*.75+(n1.z-.5)*1.4+(n.z-.5)*2.)*smoothstep(.30,.62,n1.x+.10*c4.b)*.75;
 for(int i=0;i<2;i++){if(uWk2[i]<=0.)continue;vec2 r=q-uWk[i].xy,D=uWk[i].zw;float al2=-dot(r,D),ac=abs(dot(r,vec2(D.y,-D.x)));if(al2<-6.||al2>900.)continue;float w=2.2+al2*.045,k=exp(-ac*ac/(w*w))*smoothstep(-6.,14.,al2)*exp(-al2/260.);fo=max(fo,k*uWk2[i]*smoothstep(.18,.75,n1.x*.9+c4.b*.10+k*.45));}
 c=mix(c,vec3(.62,.66,.68)*(SUNC*SUN.y*cs*.42+openSky(vec3(0,1,0))*.62),sat(fo));o=vec4(air(c,uCam,P),t);}`;
// ---- clouds, marched at half size with a different offset in every image of the average ----
const F_VOL = `in vec2 uv;out vec4 o;uniform sampler2D tC;uniform vec3 uCam;uniform mat3 uRay;uniform float uSeed,uSig,uFar;uniform vec4 uPL;uniform vec3 uPLc;${G_NOISE}${G_LIGHT}${G_CLOUD}
float hg(float m,float g){return .0796*(1.-g*g)/pow(1.+g*g-2.*g*m,1.5);}
void main(){ivec2 px=ivec2(gl_FragCoord.xy)*2+ivec2(int(uSeed)&1,(int(uSeed)>>1)&1);float D=abs(texelFetch(tC,px,0).a);vec3 d=normalize(uRay*vec3((vec2(px)+.5)/vec2(${'${W}'}.,${'${H}'}.)*2.-1.,1.));float mu=dot(d,SUN),j=fract(ign(gl_FragCoord.xy)+uSeed*.61803399);
 float yT=uCl.x<.9?uCl.y+uCl.z*.40+450.:-1e4,yB=uCl.x<.9?uCl.y-80.:1e4;if(uDeck.w>0.){yT=max(yT,uDeck.x+uDeck.y*.6+uDeck.z*.5+100.);yB=min(yB,uDeck.x-900.);}
 float t=.5,E=min(D,uFar);if(uCam.y>yT)t=d.y<0.?(yT-uCam.y)/d.y:1e9;else if(uCam.y<yB)t=d.y>0.?(yB-uCam.y)/d.y:1e9;if(d.y>0.)E=min(E,max((yT-uCam.y)/d.y,0.));else if(d.y<0.)E=min(E,(yB-uCam.y)/d.y);
 float ph=hg(mu,.80)*.55+hg(mu,.30)*.45,phB=hg(mu,.45)*.5+.0398;vec3 cc=vec3(0);float ct=1.,tw=0.,ta=0.;
 if(t<E)for(int i=0;i<104;i++){float mn=max(1.+t*.011,t<200.?1.6:5.);vec3 p=uCam+d*t;float r=cDens(p,t,true),dt;if(r<=0.){dt=max(mn*1.5,min(-r*70.,t*.32+60.));t+=dt*(i==0?j:(.7+.6*fract(j+float(i)*.618)));if(t>E)break;continue;}
  float k=min(r*2.4,1.3)*uSig;dt=mn*1.5*(.7+.6*fract(j+float(i)*.618));dt=min(dt,E-t+.01);float q=t+dt*.5;p=uCam+d*q;
  float od=0.,s=22.,g=0.;for(int l=0;l<4;l++){float x=cDens(p+SUN*s*1.3,6000.,l<1);if(l==1||l==2)g+=x*.5;od+=clamp(x*1.7,0.,1.)*s;s*=2.5;}od*=uSig*.8;float face=smoothstep(-.9,1.,min(r,1.2)-g),ht=sat((p.y-yB)/(yT-yB)*1.35);
  vec3 L=vec3(15.2,11.9,8.7)*.95*(ph*exp(-od)*2.5+phB*exp(-od*.27)*2.0+.055*exp(-od*.11)*1.35)*(1.-.5*exp(-r*2.2-od*.3))*mix(.40,1.18,face)+mix(vec3(.24,.33,.56),SKYC*vec3(.88,.95,1.05),ht)*(.34+.62*ht)*.66;
  if(uPL.w>0.){vec3 w=uPL.xyz-p;L+=uPLc*uPL.w*uPL.w/(dot(w,w)+uPL.w*uPL.w)*.10;}
  float a=1.-exp(-k*dt);cc+=ct*a*L;tw+=ct*a*q;ta+=ct*a;ct*=1.-a;t+=dt;if(ct<.015){ct=0.;break;}if(t>E)break;}
 if(ta>0.){vec3 p=uCam+d*(tw/ta);vec3 A=airT(uCam,p);cc=cc*A+hazeC(d)*(1.-A)*ta;}o=vec4(cc,ct);}`.replace(/\$\{W\}/g, W).replace(/\$\{H\}/g, H);
// ---- soft things ----
const G_SOFT = `uniform sampler2D tC;float room(float d,float s){return smoothstep(0.,1.,(abs(texelFetch(tC,ivec2(gl_FragCoord.xy),0).a)-d)/s);}`;
const V_PUFF = `layout(location=0)in vec4 aA;layout(location=1)in vec4 aB;uniform mat4 uVP;uniform vec3 uCam,uR,uUp;out vec2 vQ;out vec4 vB;out vec3 vP;flat out vec4 vR;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vB=aB;float a=aB.w*6.2831853,c=cos(a),s=sin(a);vQ=q;vR=vec4(c,s,aA.w,aB.w);q=mat2(c,s,-s,c)*q;vP=aA.xyz+(uR*q.x+uUp*q.y)*aA.w;gl_Position=uVP*vec4(vP,1.);}`;
const F_PUFF = `in vec2 vQ;in vec4 vB;in vec3 vP;flat in vec4 vR;out vec4 o;uniform highp sampler3D tV;uniform vec3 uCam,uR,uUp;uniform vec4 uPL;uniform vec3 uPLc;${G_NOISE}${G_LIGHT}${G_SOFT}
void main(){float r=dot(vQ,vQ);if(r>1.)discard;vec3 v=vP-uCam;float D=length(v);float z=sqrt(1.-r);vec4 n=textureLod(tV,vec3(vQ*.33,z*.20)+vR.w*vec3(7.1,3.7,5.3),0.),m=textureLod(tV,vec3(vQ*.95,z*.6)+vR.w*vec3(3.1,9.7,1.3),0.);float bil=n.y*.62+m.y*.38;
 float a=vB.x*smoothstep(.0,.55,z*1.05-(1.-bil)*.85);a*=smoothstep(.3,2.2,D)*room(D,vR.z*.8);if(a<.003)discard;
 vec2 e=vec2(m.y-textureLod(tV,vec3(vQ*.95+vec2(.03,0.),z*.6)+vR.w*vec3(3.1,9.7,1.3),0.).y,m.y-textureLod(tV,vec3(vQ*.95+vec2(0.,.03),z*.6)+vR.w*vec3(3.1,9.7,1.3),0.).y)*5.;vec2 q=vQ+e*.8;q=mat2(vR.x,vR.y,-vR.y,vR.x)*q;vec3 N=normalize(uR*q.x+uUp*q.y-v/D*z*.8);
 float mu=dot(v/D,SUN),w=sat(dot(N,SUN)*.6+.4);vec3 L=SUNC*(.30*w*w+.22*pow(sat(mu),5.)*(1.-a*.6))*(.45+.75*bil)+openSky(N)*.62;if(uPL.w>0.){vec3 l=uPL.xyz-vP;L+=uPLc*uPL.w*uPL.w/(dot(l,l)+uPL.w*2.)*.25*(.4+.6*sat(dot(N,normalize(l))));}vec3 c=L*vB.y;
 float ht=vB.z*(.45+1.1*bil)*(.5+.6*z);if(vB.z>0.)c+=vec3(1.,.42*sat(ht*1.1),.10*sat(ht-.3))*36.*pow(sat(ht),3.3);vec3 T=airT(uCam,vP);c=c*T+hazeC(v/D)*(1.-T);o=vec4(c*a,a);}`;
// bright lines: tracers, sparks, flares. Both ends in world space, never thinner than a pixel or so
const V_STRK = `layout(location=0)in vec4 aA;layout(location=1)in vec4 aB;layout(location=2)in vec4 aC;uniform mat4 uVP;out vec2 vQ;out vec3 vC;flat out float vE;out float vD;
void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vec4 a=uVP*vec4(aA.xyz,1.),b=uVP*vec4(aB.xyz,1.);vQ=vec2(0);vC=vec3(0);vE=0.;vD=0.;gl_Position=vec4(2.,2.,2.,1.);if(a.w<.2&&b.w<.2)return;if(a.w<.2)a=mix(b,a,(b.w-.2)/(b.w-a.w));if(b.w<.2)b=mix(a,b,(a.w-.2)/(a.w-b.w));
 vec2 A=a.xy/a.w*vec2(1.7778,1.),B=b.xy/b.w*vec2(1.7778,1.),e=B-A;float l=length(e);vec2 t=l>1e-5?e/l:vec2(1,0),n=vec2(-t.y,t.x);vec4 c=q.x<.5?a:b;float r0=aA.w*2.2/c.w,r=max(r0,.0024);vec2 P=(q.x<.5?A-t*r:B+t*r)+n*(q.y*2.-1.)*r;float L=l+2.*r;vQ=vec2(q.x*L/r,q.y*2.-1.);vE=L/r;vC=aC.rgb*aB.w*min(r0/r,1.);vD=c.w;gl_Position=vec4(P/vec2(1.7778,1.)*c.w,c.z,c.w);}`;
const F_STRK = `in vec2 vQ;in vec3 vC;flat in float vE;in float vD;out vec4 o;${G_SOFT}void main(){float x=min(vQ.x,vE-vQ.x),d=length(vec2(max(1.-x,0.),vQ.y));if(d>1.)discard;float k=1.-d;o=vec4(vC*(k*k*.35+pow(k,6.)*1.4)*room(vD*.995,vD*.004+.3),0.);}`;
// a box whose inside is marched: exhaust flames, wing vapour, fireballs. uB = half size, uI = world to box space
const V_BOX = `uniform mat4 uVP,uBM;uniform vec3 uB,uBc;out vec3 vP;const int I[36]=int[36](0,2,1,1,2,3,4,5,6,5,7,6,0,1,4,1,5,4,2,6,3,3,6,7,0,4,2,2,4,6,1,3,5,3,7,5);void main(){int i=I[gl_VertexID];vec3 q=vec3(i&1,(i>>1)&1,i>>2)*2.-1.;vec4 w=uBM*vec4(uBc+q*uB,1.);vP=w.xyz;gl_Position=uVP*w;}`;
const G_BOX = `in vec3 vP;out vec4 o;uniform highp sampler3D tV;uniform vec3 uCam,uB,uBc;uniform mat4 uI;uniform float uT,uSeed;${G_NOISE}${G_SOFT}
bool span(out vec3 ro,out vec3 rd,out float a,out float b){vec3 d=normalize(vP-uCam);ro=(uI*vec4(uCam,1.)).xyz-uBc;rd=mat3(uI)*d;vec3 i=1./rd,p=(-uB-ro)*i,q=(uB-ro)*i,m=min(p,q),M=max(p,q);a=max(max(m.x,m.y),max(m.z,0.));b=min(min(M.x,M.y),min(M.z,abs(texelFetch(tC,ivec2(gl_FragCoord.xy),0).a)));ro+=uBc;return b>a;}`;
const F_PLUME = `${G_BOX}uniform vec4 uQ;uniform float uPow,uDia;
void main(){vec3 ro,rd;float a,b;if(!span(ro,rd,a,b))discard;const int N=22;float dt=(b-a)/float(N),j=ign(gl_FragCoord.xy+uSeed*5.3);vec3 c=vec3(0);
 for(int i=0;i<N;i++){vec3 p=ro+rd*(a+dt*(float(i)+j));float z=-p.z,t=z/uQ.x;if(t<0.||t>1.)continue;float n=textureLod(tV,vec3(p.xy*.35,(p.z+uT*150.)*.13),0.).y,n2=textureLod(tV,vec3(p.xy*.9,(p.z+uT*190.)*.35),0.).y;float w=uQ.y*(1.+.35*t)*(1.-.55*t*t),h=mix(uQ.z,uQ.y*.72,smoothstep(0.,.55,t))*(1.+.2*t)*(1.-.5*t*t);
  float e=mix(uQ.w,2.,smoothstep(0.,.3,t));float r=pow(pow(abs(p.x)/w,e)+pow(abs(p.y)/h,e),1./e)+(n-.55)*.9*t+(n2-.55)*.30*smoothstep(0.,.2,t);
  float env=pow(1.-t,1.35);float core=exp(-r*r*3.2),sheath=smoothstep(1.05,.75,r)*smoothstep(.25,.95,r);float x=z/uDia,m=abs(fract(x)-.5)*2.,dm=exp(-m*m*7.-r*r*4.5)*exp(-x*.30)*smoothstep(.15,.5,x)*.85;
  c+=(mix(vec3(3.4,2.0,5.2),vec3(5.2,1.9,.55),smoothstep(.05,.6,t))*core+vec3(.9,.8,3.4)*sheath*.55+vec3(17.,11.5,9.)*dm)*env;}
 c*=dt*uPow*.72/max(uQ.y,.1);o=vec4(c,0.);}`;
const F_VAP = `${G_BOX}${G_LIGHT}uniform float uV,uCone,uTip,uSpan;uniform mat4 uBM;
float dens(vec3 p){float x=abs(p.x),sc=uSpan/6.78;vec3 q=vec3(x,p.y,p.z)/sc;float s=9.8-q.z;float n=textureLod(tV,vec3(p.xy*.21,(p.z+uT*95.)*.055),0.).y,n2=textureLod(tV,vec3(p.xy*.55,(p.z+uT*120.)*.16)+.3,0.).y,d=0.;
 if(uV>0.){float le=5.4+q.x*.9004,c=s-le;float ht=.10+.62*smoothstep(0.,3.4,c)*(1.+.4*uV);float sh=smoothstep(1.2,2.3,q.x)*smoothstep(6.7,5.2,q.x)*smoothstep(.15,1.3,c)*smoothstep(10.5*uV+3.,3.*uV+1.,c)*smoothstep(-.12,.10,q.y-.0)*smoothstep(ht*1.5,ht*.45,q.y);d+=uV*sh*(n*1.5+n2*.8-.95)*3.2;
  float k=clamp((s-5.6)/11.,0.,1.);vec2 vc=vec2(1.35+1.5*k,.30+1.25*k);float R=(.16+.75*k)*(.6+.5*uV);vec2 e=q.xy-vc;float r=length(e)/R,an=atan(e.y,e.x);d+=uV*smoothstep(5.4,6.6,s)*smoothstep(19.,12.,s)*smoothstep(1.,.35,r)*(1.1+.7*sin(an*2.+s*2.4+uT*40.)+(n2-.6)*2.)*1.3*(1.-.6*k);}
 if(uCone>0.){float z=-q.z,r=length(q.xy*vec2(1.,1.15)),r0=1.0+(z+2.0)*1.28;float front=smoothstep(-.5,.35,(r0-r)),back=smoothstep(3.7,2.4,z+.0*r),shell=mix(.30,1.,smoothstep(2.6,.0,r0-r));float rim=smoothstep(9.2,6.2,r);d+=uCone*step(-2.2,z)*front*back*shell*rim*smoothstep(.8,1.9,r)*(.75+1.6*(n-.55)+1.1*(n2-.55))*.52;}
 if(uTip>0.){vec2 e=q.xy-vec2(6.76,-.23);float r=length(e)/(.05+.014*max(s-12.2,0.));d+=uTip*smoothstep(12.2,12.7,s)*smoothstep(1.,.2,r)*3.*(.6+.7*n2)*smoothstep(26.,16.,s);}
 return max(d,0.);}
void main(){vec3 ro,rd;float a,b;if(!span(ro,rd,a,b))discard;const int N=44;float dt=(b-a)/float(N),j=ign(gl_FragCoord.xy+uSeed*5.3),T=1.;vec3 c=vec3(0),ls=transpose(mat3(uBM))*SUN;vec3 V=normalize(vP-uCam);float mu=dot(V,SUN);
 for(int i=0;i<N;i++){vec3 p=ro+rd*(a+dt*(float(i)+j));float d=dens(p);if(d<=.004)continue;float l=dens(p+ls*.55);float k=1.-exp(-d*dt*.62);vec3 L=SUNC*(.20+.60*pow(sat(mu),4.))*exp(-l*.75)+openSky(vec3(0,1,0))*.66;c+=T*k*L;T*=1.-k;if(T<.02)break;}
 if(T>.998)discard;o=vec4(c,1.-T);}`;
const F_FIRE = `${G_BOX}${G_LIGHT}uniform vec4 uF;uniform vec2 uF2; // uF: radius, age 0..1, seed, density; uF2: heat, lift
float shade(vec3 p){float R=uF.x;p.y-=uF2.y;float r=length(p)/R;if(r>1.02)return 0.;vec3 w=p/R,s=uF.z*vec3(3.7,1.9,7.3);vec4 a=textureLod(tV,w*.30+s-vec3(0,uT*.05,0),0.),b=textureLod(tV,w*.80+s*1.7-vec3(0,uT*.12,0)+a.xyz*.10,0.);return max(1.02-r-(1.-a.y)*.62-(1.-b.y)*.42*(.5+.8*uF.y)-.16,0.);}
float dens(vec3 p,out float core){core=0.;float R=uF.x;vec3 s=uF.z*vec3(3.7,1.9,7.3);p.y-=uF2.y;float r=length(p)/R;vec3 w=p/R;vec4 a=textureLod(tV,w*.30+s-vec3(0,uT*.05,0),0.);if(1.02-r-(1.-a.y)*.62<=0.)return -1.;vec4 b=textureLod(tV,w*.80+s*1.7-vec3(0,uT*.12,0)+a.xyz*.10,0.),c=textureLod(tV,w*1.9+s*.6-vec3(0,uT*.2,0)+b.xyz*.10,0.),e=textureLod(tV,w*4.3+s-vec3(0,uT*.3,0)+c.xyz*.05,0.);
 float d=1.02-r-(1.-a.y)*.62-(1.-b.y)*.42*(.5+.8*uF.y)-(1.-c.y)*.26-(1.-e.y)*.13;core=sat(1.15-r*1.1+(b.y-.5)*.8+(a.w-.5)*.6+(c.y-.5)*.55+(e.y-.5)*.25);return d;}
void main(){vec3 ro,rd;float a,b;if(!span(ro,rd,a,b))discard;vec3 oc=ro-vec3(0,uF2.y,0);float hb=dot(oc,rd),dc=hb*hb-dot(oc,oc)+1.04*uF.x*uF.x;if(dc<=0.)discard;dc=sqrt(dc);a=max(a,-hb-dc);b=min(b,-hb+dc);if(b<=a)discard;int N=int(clamp(18.+70.*uF.x/length(oc),20.,46.));float dt=(b-a)/float(N),j=ign(gl_FragCoord.xy+uSeed*5.3),T=1.;vec3 c=vec3(0);vec3 V=normalize(vP-uCam);float ag=uF.y;
 for(int i=0;i<N;i++){vec3 p=ro+rd*(a+dt*(float(i)+j));float k,d=dens(p,k);if(d<=0.)continue;float q=1.-exp(-min(d*7.,1.6)*uF.w*dt/uF.x*9.);float l1=shade(p+SUN*uF.x*.16),l2=shade(p+SUN*uF.x*.42);
  float ht=sat((k*1.30-ag*1.45-d*.42+.08)*uF2.x);vec3 em=vec3(1.,.27*pow(ht,.7)+.05+.22*pow(ht,6.),.012+.05*ht+.26*pow(ht,8.))*(25.*pow(ht,3.4)+3.2*ht*ht);float soot=mix(.10,.030,smoothstep(.05,.40,ag));vec3 L=SUNC*exp(-(l1*5.+l2*7.))*.42+openSky(vec3(0,.7,0))*.42*(1.-.5*sat(d*2.));c+=T*q*(L*soot+em*(1.-.75*sat(d*1.6)));T*=1.-q;if(T<.02)break;}
 if(T>.998)discard;vec3 P=(ro+rd*mix(a,b,.4));vec3 A=airT(uCam,vP);c=c*A+hazeC(V)*(1.-A)*(1.-T);o=vec4(c,1.-T);}`;
