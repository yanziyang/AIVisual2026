in vec3 vP,vN,vO;in vec2 vT;in vec4 vC,vI;in float vAO;
uniform vec3 uEye,uC0,uC1,uC2;uniform vec4 uAmt,uClip;uniform float uSeed,uWet,uTime,uPix;
layout(location=0) out vec4 o0;layout(location=1) out vec4 o1;layout(location=2) out vec4 o2;layout(location=3) out vec4 o3;
vec3 bump(vec3 n,vec3 p,float s,float a){float e=.02/s;vec3 q=p*s;float h=fbm(q);return normalize(n-a*(vec3(fbm(q+vec3(e*s*8.,0,0)),fbm(q+vec3(0,e*s*8.,0)),fbm(q+vec3(0,0,e*s*8.)))-h)/(.16));}
#ifdef FISH
// colour of the skin at a point of the body, used by scales, fins and head alike
vec4 skin(float u,float a,vec2 cell){
  float th=a*6.2832;vec3 q=vec3(u*3.4,cos(th)*.62,sin(th)*.62)*1.9+uSeed*vec3(3.1,1.7,2.3);q=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6)*q;q+=.28*(n3(q*1.9+5.).xyz-.5)+.10*(n3(q*5.3+15.).yzx-.5);float back=cos(th);
  float n=n3(q*1.+11.).x*.62+n3(q*2.3+3.).y*.28+n3(q*6.).z*.10;
  vec3 c=uC0;float m=0.;
  if(uAmt.x<0.){m=smoothstep(.052,.044,length(vec2(u-.105,sin(th)*.075))-(back<0.?1.:0.)*-.5);}
  else m=smoothstep(.0,.02,n-(1.-uAmt.x)*.92+.16*back-.02+.12*smoothstep(.09,.02,u));
  c=mix(c,uC1*(.86+.28*n3(q*9.).x),m);
  if(uAmt.y>0.){float k=n3(q*1.7+31.).y*.6+n3(q*5.3+9.).z*.4;c=mix(c,uC2,smoothstep(.0,.03,k-(1.-uAmt.y)*.93+.10*back));}
  c=mix(c,c*vec3(1.06,1.03,.98)+.04,smoothstep(.1,-.8,back)*.7);
  return vec4(c,m);
}
#endif
void main(){
#ifdef CLIPUP
  if(vP.y<uClip.x)discard;
#endif
#ifdef CLIPDOWN
  if(vP.y>uClip.x)discard;
#endif
  vec3 V=normalize(uEye-vP),N=normalize(vN),P=vP;vec3 alb=vec3(.5);float rough=.7,trans=0.,spec=.5,wet=0.,ao=vAO,flag=0.;float d=length(uEye-vP);
#ifdef STONE
  {vec3 q=P*.9;float a=fbm(q*.16),b=fbm(q*.55+9.),c=fbm(q*2.6),e=n3(q*7.).x;float lic=smoothstep(.56,.62,fbm(q*.22+vec3(21,3,8)))*smoothstep(.40,.55,b+.12*c),dark=smoothstep(.52,.36,a);
  alb=mix(vec3(.30,.285,.255),vec3(.47,.455,.42),b)*(.62+.62*c);alb*=mix(vec3(1),vec3(.52,.50,.45),dark*.8);alb=mix(alb,vec3(.60,.61,.54)*(.75+.4*e),lic*.75*step(-1.,P.y));
  float spk=smoothstep(.62,.70,n3(q*5.+3.).y);alb=mix(alb,vec3(.13,.12,.115),spk*.55);alb=mix(alb,vec3(.72),smoothstep(.68,.74,n3(q*6.2+40.).z)*.35);
  float gr=smoothstep(.42,.62,fbm(q*.34+50.))*smoothstep(3.6,-3.,P.y);alb=mix(alb,vec3(.105,.125,.045),gr*.65);                  // algae below and on the sides
  float line=smoothstep(1.5+1.2*(b-.5),.15,P.y)*step(abs(P.x),35.)*step(abs(P.z),26.);wet=max(line,uWet*smoothstep(.35,.6,a+.2));alb*=mix(1.,.42,wet);
  if(P.y<0.&&line>0.){alb=mix(alb,vec3(.10,.105,.05),.45*smoothstep(0.,-6.,P.y));wet=0.;}
  rough=mix(.86,.28,wet);N=bump(N,P,.55,.10);N=bump(N,P,2.6,.10*(1.-.5*wet));float cr=smoothstep(.018,.0,abs(fbm(P*.10+70.)-.5));alb*=1.-.45*cr;ao*=1.-.4*cr;}
#endif
#ifdef ROCK
  {vec3 q=P*.7;float a=fbm(q*.13+vI.x*40.),b=fbm(q*.5+9.),c=fbm(q*2.3);alb=mix(vec3(.21,.19,.165),vec3(.42,.39,.34),b)*(.6+.65*c);float ms=smoothstep(.50,.58,fbm(q*.10+33.)+.10*(b-.5)-.06*(N.y-.6));alb=mix(alb,vec3(.10,.135,.028)*(.6+.8*c),ms*.9);rough=.88;N=bump(N,P,.45,.14);N=bump(N,P,2.,.10);}
#endif
#ifdef SOIL
  {vec3 q=P*.8;float b=fbm(q*.4),c=fbm(q*2.2);vec3 soil=mix(vec3(.105,.078,.05),vec3(.23,.18,.125),b)*(.55+.8*c),mo=mix(vec3(.045,.07,.012),vec3(.10,.145,.02),b)*(.45+c);alb=mix(soil,mo,sat(vC.r*1.2));rough=.95;N=bump(N,P,.8,.2);N=bump(N,P,2.7,.2);ao=mix(1.,.6,vC.r);
#ifdef CUSHION
  alb=mo*.6;ao=.45;
#endif
  }
#endif
#ifdef MOSS
  {float h=vT.y,a=vI.y,b=vI.x;vec3 lo=vec3(.035,.055,.008),hi=mix(vec3(.17,.255,.028),vec3(.33,.36,.05),smoothstep(.35,.75,a)*.7+.3*b*b);alb=mix(lo,hi,h*h*.9+.1)*(.75+.5*b);if(b>.97)alb=mix(alb,vec3(.30,.20,.07),.7);trans=.42*h;rough=.62;ao=vAO;N=normalize(N+.25*vec3(b-.5,.6,fract(b*7.)-.5));spec=.35;}
#endif
#ifdef LEAF
  {float b=vI.x,e=vI.y;vec3 g=mix(vec3(.052,.125,.018),vec3(.135,.24,.03),b*.7+.3*e);if(vI.z>.5)g=mix(vec3(.035,.10,.022),vec3(.10,.20,.04),b);alb=g*vC.rgb*1.25;float mid=abs(vT.y-.5);if(vT.y>1.5){alb=vec3(.12,.10,.03);trans=0.;}else{trans=.50;alb*=1.-.25*smoothstep(.04,.0,mid);alb*=.86+.3*n3(P*1.2).x;float br=smoothstep(.70,.80,n3(P*.30+e*9.).y+.12*b);alb=mix(alb,vec3(.30,.17,.045),br*.6);}rough=.46;spec=.45;if(dot(N,V)<0.)N=-N;N=normalize(N+.10*(n3(P*2.3).xyz-.5));}
#endif
#ifdef MAPLE
  {float b=vI.x,e=vI.y,m=abs(vT.y-.5)*2.,t=vT.x;vec3 c=mix(vec3(.62,.045,.018),vec3(.85,.26,.03),smoothstep(.25,.95,b));c=mix(c,vec3(.86,.50,.08),smoothstep(.55,.1,t)*.45*e);c*=.72+.5*n3(vO*9.+b*30.).x;float vein=smoothstep(.10,.02,m)+.55*smoothstep(.12,.0,abs(fract(t*9.-m*2.2)-.5)*1.)*step(m,.95);c=mix(c,vec3(.78,.42,.16),vein*.35);c=mix(c,vec3(.20,.07,.03),smoothstep(.80,1.,t+.1*m)*.4);if(vT.y>2.)c=vec3(.35,.06,.04);alb=c;trans=.55;rough=.42;if(dot(N,V)<0.)N=-N;wet=.25*uWet;}
#endif
#ifdef BAMBOO
  {float x=vT.y,a=vT.x;if(a<2.){float s=n3(vec3(a*70.,x*.25,3.)).x,s2=n3(vec3(a*260.,x*.5,9.)).y,m=fbm(P*.28);alb=mix(vec3(.30,.235,.085),vec3(.52,.44,.21),s*.7+.3*s2);alb=mix(alb,vec3(.20,.20,.07),smoothstep(.45,.65,m)*.55);float nd=1e3;for(int i=0;i<4;i++){float c=NODE0-float(i)*29.6;nd=min(nd,abs(x-c));}alb*=1.-.55*smoothstep(1.1,.1,nd);alb=mix(alb,vec3(.62,.58,.45),smoothstep(.55,.35,abs(nd-1.3))*.4);alb*=.8+.4*n3(P*2.6).z;float stain=smoothstep(.62,.72,fbm(P*.7+20.));alb=mix(alb,vec3(.07,.06,.035),stain*.6);rough=.36+.2*s2;spec=.5;wet=.25+.5*smoothstep(12.,0.,NODE0+11.-x);}
  else if(a<8.){alb=vec3(.12,.085,.04)*(.6+.8*n3(vec3(a*60.,x*.3,1.)).x);rough=.5;wet=.6;}else{alb=vec3(.46,.37,.20)*(.55+.9*n3(P*7.).x);rough=.6;wet=.4;}}
#endif
#ifdef PEBBLE
  {vec4 r=vI;vec3 q=vO*(1.4+r.x)+r.xyz*50.;float a=fbm(q),b=fbm(q*3.),c=n3(q*11.).x;vec3 k=r.w<.30?vec3(.60,.46,.28):r.w<.46?vec3(.44,.39,.32):r.w<.60?vec3(.74,.67,.54):r.w<.79?vec3(.43,.275,.15):r.w<.88?vec3(.25,.245,.235):vec3(.54,.33,.25);
  alb=k*(.40+.62*a);float bd=smoothstep(.42,.5,sin((vO.y+.35*vO.x*r.y+.5*a)*(9.+14.*r.z))*.5+.5);alb*=mix(1.,.82+.25*bd,step(.72,r.y));float vein=smoothstep(.022,.0,abs(a-.5))*step(.62,r.z);alb=mix(alb,vec3(.86,.83,.76),vein*.8);alb=mix(alb,alb*.45,smoothstep(.60,.72,c)*.6*smoothstep(.35,.75,r.y));alb=mix(alb,vec3(.15,.155,.05),smoothstep(.54,.70,fbm(P*.42+7.))*.55*sat(N.y+.4));rough=.5;N=bump(N,P,1.5,.05);
  ao*=mix(.42,1.,smoothstep(-17.6,-12.8,P.y+.9*N.y));}
#endif
#ifdef FISH
#ifdef BODY
  {float pearl=0.,u=vT.x,a=vT.y,th=a*6.2832,sd=abs(sin(th)),up=cos(th);vec3 dp1=dFdx(vP),dp2=dFdy(vP);vec2 du1=dFdx(vT),du2=dFdy(vT);vec3 p2=cross(dp2,N),p1=cross(N,dp1);vec3 T=p2*du1.x+p1*du2.x,B=p2*du1.y+p1*du2.y;float iv=inversesqrt(max(max(dot(T,T),dot(B,B)),1e-20));T*=iv;B*=iv;T=normalize(T+1e-9);B=normalize(B+1e-9);
  float gill=.232-.055*up*up*sign(up)*.6-.03*(1.-sd),body=smoothstep(gill+.004,gill+.022,u);
  const float NU=34.,NA=30.;vec2 g=vec2(u*NU,a*NA);float best=-1e3;vec2 loc=vec2(0),cid=vec2(0);
  for(int j=-1;j<=1;j++)for(int i=-1;i<=2;i++){vec2 c=vec2(floor(g.x)+float(i),floor(g.y)+float(j));c.y+=.5*mod(c.x,2.);vec2 l=vec2(g.x-c.x,(g.y-c.y-.5));float r=length(l*vec2(.80,1.36));if(r<1.02&&-c.x>best){best=-c.x;loc=l;cid=c;}}
  float r=length(loc*vec2(.80,1.36)),hv=fract(sin(dot(cid,vec2(12.9,78.2)))*4375.5);vec4 s0=skin(cid.x/NU,cid.y/NA,cid),s1=skin(u,a,cid);vec4 s=mix(s1,s0,body*.75);alb=s.rgb;
  float edge=smoothstep(.72,1.0,r)*body,fade=sat(1.6-uPix*d*NU/11.*1.4);edge*=fade;
  alb*=mix(1.,.80+.36*hv,body*fade);alb=mix(alb,alb*alb*.85,edge*.50);alb+=body*fade*.07*smoothstep(.75,.35,r)*(.4+.6*s.rgb);alb*=mix(1.,.90+.2*n3(vec3(u*60.,cos(th)*9.,sin(th)*9.)).x,1.-body);
  vec2 tl=loc*vec2(1.1,1.5)*body*fade;N=normalize(N+T*(tl.x*.17-.06*body*fade+(hv-.5)*.11*body*fade)+B*(tl.y*.20+(fract(hv*7.)-.5)*.11*body*fade));
  float ll=smoothstep(.012,.004,abs(a-.24-.01*sin(u*9.)))+smoothstep(.012,.004,abs(a-.76+.01*sin(u*9.)));alb*=1.-.22*ll*body*step(abs(loc.y),.3);
  float cr=exp(-pow((u-gill)/.0075,2.))*smoothstep(-.95,-.5,-abs(up)+.1)*smoothstep(.88,.45,up);alb=mix(alb,alb*vec3(.55,.36,.31),cr*.7);float cs=smoothstep(gill,gill+.003,u)*smoothstep(gill+.030,gill+.004,u);alb*=1.-.22*cs*step(-.9,-abs(up))*smoothstep(.88,.45,up);N=normalize(N+T*cr*.6*sign(u-gill));ao*=1.-.3*cr;
  float hd=1.-body,pu=.178-.055*up-.05*up*up,sdm=smoothstep(.35,.7,sd)*smoothstep(.62,.30,up);
  // the cheek: a curved plate before the gill cover, pearly blotches, a blush of blood near the gills
  {vec3 hq=vec3(u*26.,up*4.,sign(sin(th))*3.+uSeed);vec4 a1=n3(hq*.55),a2=n3(hq*1.7+4.);float bl=a1.x*.65+a2.y*.35,gp=smoothstep(pu-.010,pu,u)*smoothstep(pu+.030,pu+.002,u)*sdm*hd;alb*=1.-.20*gp;N=normalize(N-T*.35*gp+hd*(.16*(a1.xyz-.5)+.10*(a2.xyz-.5)));
  alb*=mix(1.,.80+.40*bl,hd*sdm);alb=mix(alb,alb*vec3(1.02,.66,.52)+vec3(.03,0.,0.),hd*sdm*(.34*smoothstep(gill-.075,gill-.004,u)+.22*smoothstep(.55,.7,a2.z)));pearl=hd*sdm*smoothstep(.48,.62,bl)*smoothstep(pu-.02,pu+.02,u);}
  float mo=exp(-pow((u-.012-.02*sd)/.006,2.))*smoothstep(.25,-.05,up)*smoothstep(-.75,-.35,up);alb=mix(alb,vec3(.16,.04,.03),mo*.8);float lip=smoothstep(.035,.0,u);alb=mix(alb,alb*vec3(1.,.82,.74)+vec3(.04,.01,.005),lip*.7);
  float no=smoothstep(.0055,.003,length(vec2(u-.048,(a<.5?a-.10:.90-a)*.42)));alb*=1.-.75*no;
  float ring=smoothstep(.040,.026,length(vec2(u-.112,(vO.y-.034))))*step(.5,sd);alb=mix(alb,alb*vec3(.62,.52,.46),ring*.7);
  rough=mix(.34,.27,body);spec=.55;flag=uAmt.z*((.35+.65*body)*(.55+.9*hv*fade+.2)+.55*pearl);wet=.55;trans=.10;}
#endif
#ifdef FIN
  {float t=vC.g,s=vC.b,k=vC.r;float nr=k<.2?15.:k<.4?17.:k<.6?8.:k<.8?8.:12.,fan=s*nr+(k<.2?0.:t*.6*s);float w=abs(fract(fan)-.5)*2.,ray=smoothstep(.45,.95,w),br=smoothstep(.55,.95,abs(fract(fan*2.)-.5)*2.)*smoothstep(.35,.7,t);ray=max(ray,br*.8);float seg=.85+.15*step(.25,fract(t*26.+s*3.));
  float u0=k<.2?.99:k<.4?mix(.30,.74,s):k<.6?mix(.73,.85,s):k<.8?.45:.24;vec4 c=skin(u0,k<.2||(k>.4)?(k>.6?.36:.25):.02,vec2(0));float clear=uAmt.w;vec3 base=c.rgb,out_=mix(mix(c.rgb,vec3(.95,.92,.88),clear*.75),c.rgb*1.1,step(.2,-uAmt.y+.2)*0.);
  if(uAmt.y>0.)base=mix(base,uC2,smoothstep(.5,.6,n3(vec3(s*7.,t*2.4,uSeed)*1.3).x)*.8);
  alb=mix(base,out_,smoothstep(.05,.85,t))*(.82+.3*ray*seg);
  float e=n3(vec3(fan*1.7,uSeed,k*9.)).x,al=mix(.97,mix(.52,.18,clear),smoothstep(.0,.55,t));al=mix(al,min(1.,al+.55),ray*seg);{float te=.985-.10*(1.-ray)-.13*e-.05*sin(s*nr*.9+uSeed*3.);al*=smoothstep(te+.012,te-.03,t);}al=max(al,smoothstep(.16,.02,t));if(k>.2)al*=smoothstep(0.,.03,s)*smoothstep(1.,.97,s);
  seed(gl_FragCoord.xy,uSeedF.x);if(rnd()>al)discard;
  vec3 dx=dFdx(vT.x)*vec3(1),Tn=normalize(cross(N,vec3(.3,.9,.2)));N=normalize(N+Tn*(fract(fan)-.5)*.5);if(dot(N,V)<0.)N=-N;trans=.80;rough=.32;spec=.5;flag=uAmt.z*.25*(1.-t);wet=.4;}
#endif
#endif
#ifdef EYE
  {float r=length(vT.xy),an=atan(vT.y,vT.x);float ir=smoothstep(.54,.58,r)*smoothstep(.88,.82,r),st=n3(vec3(an*5.,r*7.,uSeed)).x;vec3 gold=mix(vec3(.42,.20,.03),vec3(.66,.42,.12),st);if(uAmt.x>.25&&uAmt.x<.4)gold=mix(gold,vec3(.8,.28,.04),.5);alb=mix(vec3(.004),gold*(.45+.85*st),ir);alb=mix(alb,vec3(.05,.03,.02),smoothstep(.80,.90,r));if(vC.r<.0)alb=vec3(.02);rough=.17;flag=ir*.4;wet=1.;spec=1.;ao=mix(1.,.35,smoothstep(.72,1.,r));}
#endif
  o0=vec4(sqrt(clamp(alb,0.,1.)),trans);o1=vec4(N,rough);o2=vec4(spec,wet,ao,flag);o3=vec4(P,d);
}
