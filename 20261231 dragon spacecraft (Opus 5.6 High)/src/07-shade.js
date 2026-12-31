// How surfaces look. One program for every solid thing: the material number picks the recipe, the light is the same for all.
const V_OBJ = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec4 aC;layout(location=3)in vec2 aT;uniform mat4 uM,uVP;out vec3 vP,vN;out vec4 vC;out vec2 vT;flat out int vM;
void main(){vec4 p=uM*vec4(aP,1.);vP=p.xyz;vN=mat3(uM)*aN.xyz;vC=aC;vT=aT;vM=int(aN.w*127.+.5);gl_Position=uVP*p;}`;
const V_DEP = `layout(location=0)in vec3 aP;uniform mat4 uM,uVP;void main(){gl_Position=uVP*(uM*vec4(aP,1.));}`, F_DEP = 'void main(){}';
const F_OBJ = `in vec3 vP,vN;in vec4 vC;in vec2 vT;flat in int vM;layout(location=0)out vec4 o;
uniform sampler2D tNse,tEnv,tHull,tHullB;uniform highp sampler2DShadow tS0,tS1,tS2,tS3;uniform mat4 uS[4];uniform vec4 uSd[4];uniform vec3 uCam,uKeyDir,uKeyE,uBounce;uniform vec4 uLp[4],uLd[4];uniform vec3 uLc[4];uniform float uEmit,uWin,uTex;
vec2 DX,DY;float FW;
float h2(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec4 N4(vec2 u,float s){return textureGrad(tNse,u*s,DX*s,DY*s);}
float ln(float d,float w){return clamp((w+FW*.5-d)/max(FW,.0006),0.,1.)*min(1.,2.*w/max(FW,.0001)+.0);}
// panel layout of the metal skin: x = seam, y = rivet, z = panel number, w = second number
vec4 skin(vec2 u){vec2 S=vec2(1.18,.84),g=u/S;float r=floor(g.y);g.x+=.37*mod(r,3.);vec2 c=vec2(floor(g.x),r),f=vec2(fract(g.x),fract(g.y));float id=h2(c+3.);vec2 e=min(f,1.-f)*S;if(id>.55){float m=abs(f.x-.5)*S.x;e.x=min(e.x,m);c.x+=step(.5,f.x)*.5;id=h2(c+9.);}
 float a=min(e.x,e.y),s=ln(a,.0035),al=e.x<e.y?u.y:u.x;vec2 q=vec2((fract(al/.085)-.5)*.085,a-.028);float rv=FW<.02?clamp((.0065+FW*.5-length(q))/max(FW,.0008),0.,1.)*min(1.,.013/FW):0.;return vec4(s,rv,id,h2(c+21.));}
float H(int m,vec2 u){
 if(m==1){vec4 s=skin(u);float q=fract(s.w*7.);return -.0035*s.x+.0022*s.y+(N4(u,.55).r-.5)*.012+(q>.80?(N4(u,1.3).g-.5)*.022:0.);}
 if(m==2)return (N4(u,.62).g-.5)*.040+(N4(u,2.3).g-.5)*.010-.006*ln(abs(fract(u.y/.62)-.5)*.62,.004);
 if(m==3)return N4(u,.9).b*.050+N4(u,3.1).b*.012;
 if(m==13)return (N4(u,.7).g-.5)*.020+(N4(u,2.2).r-.5)*.010-.012*ln(abs(fract(u.x/.36)-.5)*.36,.005)-.012*ln(abs(fract(u.y/.41)-.5)*.41,.005);
 if(m==4||m==5)return (N4(u,.35).r-.5)*.006;
 if(m==6)return -.002*ln(abs(fract(u.y/.28)-.5)*.28,.003)+(N4(u,.25).r-.5)*.006;
 if(m==8)return (textureGrad(tHullB,u,DX,DY).r-.5)*.018+(N4(u*vec2(11.,3.4),.35).r-.5)*.0045;
 if(m==14||m==0)return (N4(u,.7).r-.5)*.0025;return 0.;}
float sh(highp sampler2DShadow t,mat4 m,vec3 p,vec3 n,vec4 d){float k=max(dot(n,d.xyz),0.);vec3 q=(m*vec4(p+n*d.w*(1.6+1.8*(1.-k)),1.)).xyz*.5+.5;if(any(greaterThan(abs(q.xy-.5),vec2(.496)))||q.z>1.||q.z<0.)return 1.;return texture(t,q);}
vec2 eUV(vec3 d){return vec2(atan(d.z,d.x)/6.28318531+.5,1.-acos(clamp(d.y,-1.,1.))/3.14159265);}
void main(){
 vec3 Vv=uCam-vP;float dst=length(Vv);vec3 V=Vv/dst,Ng=normalize(vN);bool front=dot(Ng,V)>0.;if(!front)Ng=-Ng;int m=vM;vec2 u=vT;DX=dFdx(u);DY=dFdy(u);vec2 fw=abs(DX)+abs(DY);FW=max(fw.x,fw.y);
 vec3 N=Ng,al=vC.rgb,em=vec3(0),tr=vec3(0);al*=al;float ro=.5,me=0.,so=1.;vec4 ns=N4(u,.33),nf=N4(u,2.1);
 if(m==0||m==14){ro=.42+.25*(ns.r-.4);al*=.93+.14*ns.r;}
 else if(m==1){vec4 s=skin(u);float q=fract(s.w*7.);al*=.88+.40*s.z;al*=mix(vec3(1.),vec3(1.04,1.,.93),s.w);me=.38;ro=.36+.22*s.w+.2*(ns.r-.5);if(q>.80){al=vec3(.60,.59,.56);me=0.;ro=.8;}else if(q<.07){al=vec3(.70,.52,.24);me=.9;ro=.35;}al*=1.-.75*s.x;al=mix(al,vec3(.55),s.y*.6);al*=.86+.28*ns.a;}
 else if(m==2){ro=.82;al*=.90+.2*ns.g;}
 else if(m==3){ro=.20;me=1.;}
 else if(m==13){ro=.58;al*=.85+.3*ns.g;al*=1.-.5*max(ln(abs(fract(u.x/.36)-.5)*.36,.005),ln(abs(fract(u.y/.41)-.5)*.41,.005));}
 else if(m==4||m==5){float P=m==4?.082:.070;vec2 c=fract(u/P),e=min(c,1.-c)*P;float g=max(ln(e.x,.0022),ln(e.y,.0022));vec2 cc=floor(u/P);float t=h2(cc),big=max(ln(abs(fract(u.y/(P*5.))-.5)*P*5.,.006),ln(abs(fract(u.x/(P*8.)+.5)-.5)*P*8.,.005));
  float far=smoothstep(.02,.12,FW);if(m==4){if(front){vec3 cell=mix(vec3(.006,.012,.036),vec3(.010,.019,.054),t);al=mix(mix(cell,vec3(.40,.27,.13),max(g*.8,big)),vec3(.026,.034,.054),far*.7)*(.88+.22*h2(floor(u/vec2(P*8.,P*5.))));ro=.16;me=.25;}else{al=mix(vec3(.46,.255,.085),vec3(.30,.15,.05),max(g,big)*.6)*(.85+.3*t);ro=.38;}tr=vec3(.60,.29,.075)*(.88+.16*h2(floor(u/vec2(P*8.,P*5.))))*(1.-.35*max(g,big));}
  else{if(front){al=mix(mix(vec3(.006,.010,.030),vec3(.012,.018,.050),t),vec3(.30,.30,.32),max(g*.35,big*.7));ro=.13;me=.2;}else{al=vec3(.22,.20,.17);ro=.5;}tr=vec3(.05,.03,.012);}}
 else if(m==6){float g=ln(abs(fract(u.y/.28)-.5)*.28,.003);al*=(1.-.35*g)*(.94+.12*ns.r);ro=.30;}
 else if(m==7){ro=.045;me=0.;al=vec3(.004);if(vC.a>.02){float r=length(u);em=vC.rgb*vC.rgb*uWin*(.35+.9*N4(u,.9).r)*vC.a*pow(max(dot(N,V),0.),.35);}}
 else if(m==8){vec4 a=textureGrad(tHull,u,DX,DY),b=textureGrad(tHullB,u,DX,DY);al=a.rgb*a.rgb*.97;ro=mix(.55,.30,b.b);if(b.g>.4){ro=.03;al=vec3(.003);em=vec3(1.,.62,.30)*uWin*.10*smoothstep(.4,.9,b.g)*pow(max(dot(N,V),0.),1.5)*(.3+1.2*N4(u*vec2(11.,3.4),1.2).r);}}
 else if(m==9){vec2 S=vec2(.0975,.155),c=fract(u/S),e=min(c,1.-c)*S;float g=max(ln(e.x,.0018),ln(e.y,.0018)),bb=ln(abs(c.x-.5)*S.x,.0009)*.6,st=ln(abs(fract(u.y/.93)-.5)*.93,.010);al=mix(mix(vec3(.004,.006,.016),vec3(.008,.012,.030),h2(floor(u/S))),vec3(.42,.42,.44),max(g*.55,bb));al=mix(al,vec3(.45),st);ro=.10;me=.05;}
 else if(m==10){me=1.;float tl=N4(vec2(u.x*.05,u.y*16.),1.).r;ro=.28+.08*(ns.r-.45)+.10*(nf.r-.5)+.16*(tl-.5);al*=.90+.20*tl;al*=1.-.25*smoothstep(.55,.75,ns.a);}
 else if(m==11){ro=.62;}
 else if(m==12){em=vC.rgb*uEmit*vC.a;al=vec3(.6);}
 // relief: slope of the height recipe, carried onto the surface
 if(m!=7&&m!=9&&m!=10&&m!=11&&m!=12&&FW<.6){vec3 px=dFdx(vP),py=dFdy(vP);float det=DX.x*DY.y-DX.y*DY.x;if(abs(det)>1e-14){vec3 T=(px*DY.y-py*DX.y)/det,B=(py*DX.x-px*DY.x)/det;float e=m==8?.00025:max(.0022,FW*.7);vec2 ev=m==8?vec2(e,e*3.3):vec2(e);float h0=H(m,u),hu=H(m,u+vec2(ev.x,0.)),hv=H(m,u+vec2(0.,ev.y));vec3 g=T/max(dot(T,T),1e-9)*(hu-h0)/ev.x+B/max(dot(B,B),1e-9)*(hv-h0)/ev.y;float gl=length(g);if(gl>1.1)g*=1.1/gl;N=normalize(Ng-g);if(dot(N,V)<.02)N=normalize(N+V*(.03-dot(N,V)));}}
 float s0=sh(tS0,uS[0],vP,Ng,uSd[0]),s1=sh(tS1,uS[1],vP,Ng,uSd[1]),s2=sh(tS2,uS[2],vP,Ng,uSd[2]),s3=sh(tS3,uS[3],vP,Ng,uSd[3]);
 vec3 F0=mix(vec3(.04),al,me),kd=al*(1.-me)*.31830989;float nv=max(dot(N,V),.001);vec3 c=em;
 {vec3 L=uKeyDir,Hh=normalize(L+V);float nl=dot(N,L),nh=max(dot(N,Hh),0.),vh=max(dot(V,Hh),0.),a=max(ro*ro,.0025),a2=a*a+.00004,D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)),k=(ro+1.)*(ro+1.)*.125,G=1./((nv*(1.-k)+k)*(max(nl,0.)*(1.-k)+k)*4.);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);if(dot(Ng,L)>0.&&nl>0.)c+=(kd*(1.-F)+min(D*G*F,vec3(60.)))*nl*uKeyE*s0;
  if(tr.r>0.){float b=max(-dot(Ng,L),0.);float sb=sh(tS0,uS[0],vP,-Ng,uSd[0]);c+=tr*b*uKeyE*.31831*sb*.55;}}
 // the Earth as a lamp that fills almost half the sky, two directions per picture; and one direction into the dark half, where only neighbours can give light
 vec3 E=vec3(0);{float n1=max(dot(N,uSd[1].xyz),0.),n2=max(dot(N,uSd[2].xyz),0.),n3=max(dot(N,uSd[3].xyz),0.);E+=mix(uBounce,textureLod(tEnv,eUV(uSd[1].xyz),4.).rgb,s1)*n1*2.05+mix(uBounce,textureLod(tEnv,eUV(uSd[2].xyz),4.).rgb,s2)*n2*2.05+uBounce*(1.-s3)*n3*8.4;}c+=kd*E;
 vec3 R=reflect(-V,N);vec4 rr=ro*vec4(-1.,-.0275,-.572,.022)+vec4(1.,.0425,1.04,-.04);float a4=min(rr.x*rr.x,exp2(-9.28*nv))*rr.x+rr.y;vec2 ab=vec2(-1.04,1.04)*a4+rr.zw;float oc=mix(1.,(s1+s2)*.5,.55);vec3 en=textureLod(tEnv,eUV(R),sqrt(ro)*6.5-.6).rgb;c+=(F0*ab.x+ab.y)*(en*oc+uBounce*(1.-oc)*.7);
 for(int i=0;i<4;i++){if(uLp[i].w<=0.)continue;vec3 q=uLp[i].xyz-vP;float d2=dot(q,q);vec3 L=q/sqrt(d2);float cone=smoothstep(uLd[i].w,min(uLd[i].w+.18,1.),dot(-L,uLd[i].xyz)),nl=max(dot(N,L),0.);vec3 Hh=normalize(L+V);float a=max(ro*ro,.02),a2=a*a,nh=max(dot(N,Hh),0.),D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.));c+=(kd+F0*min(D*.25/max(nv,.2),12.))*nl*cone*uLc[i]*uLp[i].w/(d2+.02);}
 o=vec4(min(c,vec3(900.)),dst);}`;
// gas from the small engines: thins out with distance and angle, lit by the Sun, with a faint glow of its own. Added up along the line of sight
const V_PLUME = `layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;uniform mat4 uVP;uniform vec3 uCam;flat out vec4 v0,v1;out vec3 vP;void main(){v0=a0;v1=a1;vec3 c=a0.xyz+a1.xyz*a0.w*.5,f=normalize(c-uCam),r=normalize(cross(f,abs(f.y)>.9?vec3(1,0,0):vec3(0,1,0))),u=cross(r,f);vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vP=c+(r*q.x+u*q.y)*a0.w*.75;gl_Position=uVP*vec4(vP,1.);}`;
const F_PLUME2 = `flat in vec4 v0,v1;in vec3 vP;layout(location=0)out vec4 o;uniform sampler2D tC,tNse;uniform vec3 uCam,uKeyE;uniform float uW,uT;void main(){vec3 d=normalize(vP-uCam);float ds=abs(texelFetch(tC,ivec2(gl_FragCoord.xy),0).a),L=v0.w,tc=dot(v0.xyz+v1.xyz*L*.5-uCam,d),a=max(tc-L*.75,.0),b=min(tc+L*.75,ds);if(b<=a){o=vec4(0);return;}float s=0.,gl=0.,dt=(b-a)/18.;float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))));
 for(int i=0;i<18;i++){vec3 q=uCam+d*(a+(float(i)+j)*dt)-v0.xyz;float r=length(q),c=dot(q,v1.xyz)/max(r,1e-4);if(c<=0.)continue;float n=texture(tNse,vec2(atan(q.x,q.z)*.6+v0.x,r*.35/L-uT*2.2)).r;float k=pow(c,26.)+.10*pow(c,5.);float w=k*smoothstep(1.,.25,r/L)*(.45+1.1*n)/(r*r/(L*L)*30.+.06);s+=w*dt*15.;gl+=w*exp(-r*r/(L*L)*60.)*dt;}
 o=vec4((vec3(.80,.90,1.)*uKeyE*.016*s+vec3(.55,.72,1.)*gl*.16+vec3(1.,.72,.45)*gl*.03)*v1.w*uW/L,0.);}`;
// loose specks: ice from the engines and dust, tumbling and flashing in the Sun
const V_SPECK = `layout(location=0)in vec4 a0;layout(location=1)in vec4 a1;uniform mat4 uVP;uniform vec3 uCam;uniform vec2 uPix;out vec2 q;flat out vec3 vc;flat out float dd;void main(){vec4 p=uVP*vec4(a0.xyz,1.);dd=length(a0.xyz-uCam);float r=max(a0.w/max(p.w,.01)*uPix.x,1.0/1080.),k=min(1.,a0.w/max(p.w,.01)*uPix.x*1080.);q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;vc=a1.rgb*a1.a*k*k;if(p.w<.05)p=vec4(9.,9.,9.,1.);gl_Position=p+vec4(q*r*vec2(uPix.y,1.)*p.w*1.6,0.,0.);}`;
const F_SPECK = `in vec2 q;flat in vec3 vc;flat in float dd;layout(location=0)out vec4 o;uniform sampler2D tC;uniform float uW;void main(){float r=dot(q,q);if(r>1.||abs(texelFetch(tC,ivec2(gl_FragCoord.xy),0).a)<dd)discard;o=vec4(vc*exp(-r*3.5)*uW,0.);}`;
// curtains of light above the air: marched once per frame at half size
const F_AURORA = `const float RE=6371.;in vec2 uv;layout(location=0)out vec4 o;uniform mat3 uRay;uniform sampler2D tNse;uniform float uT,uK;
float bow(float a,float k){return exp(-a*k);}
vec2 cur(vec2 p,float t){vec2 w=p*.00032;vec4 W=textureLod(tNse,w*.8+t*.002,1.);w+=(W.ra-.5)*.55;float fold=(textureLod(tNse,p*.0021+t*.004,1.).r-.5)*.055;float a=abs(textureLod(tNse,w*.55+vec2(0.,t*.0012),2.).r-.47+fold),b=abs(textureLod(tNse,w*.42+vec2(.37,.11)-t*.001,2.).r-.55-fold),r=bow(a,330.)+.7*bow(b,300.),veil=.10*bow(a,45.);
 float ray=pow(textureLod(tNse,p*.0046+vec2(t*.010,0.),0.).r,2.6)*4.6+.22;float on=smoothstep(.34,.60,textureLod(tNse,p*.00011+.3,2.).r+.10);return vec2(r*ray+veil,.45+.8*ray)*vec2(on,1.);}
void main(){vec3 d=normalize(uRay*vec3(uv*2.-1.,1.)),C=vec3(0.,${RC}.,0.);float b=dot(C,d),cc=dot(C,C),top=RE+460.;vec3 s=vec3(0);float q=b*b-(cc-top*top);if(q<0.){o=vec4(0);return;}float low=sqrt(max(cc-b*b,0.))-RE,g=b*b-(cc-pow(RE+94.,2.)),t0=max(0.,-b-sqrt(q)),t1=min(-b+sqrt(q),4700.),far=smoothstep(2.,26.,low);if(b>0.)far=1.;
 float hole0=1e9,hole1=1e9;if(g>0.&&b<0.){hole0=-b-sqrt(g);hole1=-b+sqrt(g);if(far<=0.)t1=hole0;}
 float j=fract(52.9829*fract(dot(floor(gl_FragCoord.xy),vec2(.06711,.00584))));const int N=260;float dt=(t1-t0)/float(N);for(int i=0;i<N;i++){float t=t0+dt*(float(i)+j);if(t>hole0&&t<hole1)continue;vec3 p=C+d*t;float r=length(p),h=r-RE;vec2 u=vec2(asin(p.x/r),atan(p.z,p.y))*RE;vec2 k=cur(u,uT);k.x*=smoothstep(450.,1150.,t)*smoothstep(4700.,3300.,t)*(t>-b?far:1.);if(k.x<.002)continue;
  float e=smoothstep(95.,107.,h)*exp(-max(h-107.,0.)/(26.*k.y)),rd=smoothstep(135.,215.,h)*exp(-max(h-205.,0.)/52.)*smoothstep(460.,360.,h)*.30;s+=k.x*(vec3(.10,1.,.36)*e+vec3(.85,.10,.30)*rd+vec3(.62,.14,.80)*exp(-pow((h-98.)/4.5,2.))*.40);}o=vec4(s*dt*uK*.0052,1.);}`;
