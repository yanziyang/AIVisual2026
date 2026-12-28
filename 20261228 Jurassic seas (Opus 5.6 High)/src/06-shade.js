// Shaders. All of them include G_WATER, so light, colour loss and fog agree everywhere.
const G_WATERV = G_WATER.replace(/,b\)\.r/g, ").r"); // vertex programs have no blur argument
const V_ANIMAL = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;
uniform mat4 uVP;uniform vec4 uB[${NB * 3}],uFl[4];uniform vec3 uPv[2];uniform vec2 uHinge;uniform float uL,uScale,uJaw,uRest,uLag;
out vec3 vP,vN,vR,vT,vU,vRN;out vec4 vC,vE;flat out float vFl;
vec2 rot(vec2 p,float a){float c=cos(a),s=sin(a);return vec2(c*p.x-s*p.y,s*p.x+c*p.y);}
void main(){vec3 p=aP,n=normalize(aN.xyz);vR=p;vRN=n;vC=aC;vE=aE;int fl=int(aN.w*127.+.5);vFl=float(fl);
 if(aC.w>0.){float a=aC.w*(uRest-uJaw);p.xy=uHinge+rot(p.xy-uHinge,a);n.xy=rot(n.xy,a);}
 if(fl>0){float sd=p.z>0.?1.:-1.;vec4 f=uFl[(fl-1)*2+(sd>0.?0:1)];vec3 pv=uPv[fl-1]*vec3(1.,1.,sd);float u=aE.x,w=smoothstep(.0,.34,u);vec3 q=p-pv;float tw=w*f.w*cos(f.z-uLag*u),fa=w*(f.x+f.y*sin(f.z-uLag*u))*(.72+.45*u)*-sd;q.xy=rot(q.xy,tw);n.xy=rot(n.xy,tw);q.yz=rot(q.yz,fa);n.yz=rot(n.yz,fa);p=pv+q;}
 float s=clamp(p.x/uL,0.,.99999)*${NB - 1}.;int i=int(s);float f=s-float(i);int j=i*3;vec3 T=normalize(mix(uB[j+1].xyz,uB[j+4].xyz,f)),U=normalize(mix(uB[j+2].xyz,uB[j+5].xyz,f)),Z=cross(T,U);
 vec3 o=mix(uB[j].xyz,uB[j+3].xyz,f)+T*(p.x-clamp(p.x,0.,uL))*uScale;vP=o+(U*p.y+Z*p.z)*uScale;vN=T*n.x+U*n.y+Z*n.z;vT=T;vU=U;gl_Position=uVP*vec4(vP,1.);}`;
const F_NONE = `void main(){}`;
const F_ANIMAL = G_WATER + `in vec3 vP,vN,vR,vT,vU,vRN;in vec4 vC,vE;flat in float vFl;out vec4 o;uniform int uKind;uniform vec3 uEC,uEA;uniform float uER,uPupil,uRefl,uWet,uScale;uniform vec3 uFill;uniform sampler2D tE;uniform mat4 uEM;
float line(vec3 p,vec3 a,vec3 b,float w){vec3 d=b-a;float t=clamp(dot(p-a,d)/dot(d,d),0.,1.);return smoothstep(w,w*.3,length(p-a-d*t))*smoothstep(0.,.1,t)*smoothstep(1.,.8,t);}
void main(){
 vec3 Z=cross(vT,vU),r=vR,ra=vec3(r.xy,abs(r.z)),n=normalize(vN),rn=normalize(vRN);float ao=vC.x*vC.x,cav=vC.y,mat=vC.z;vec3 al;float ro=.45,f0=.03,tr=0.,cb=0.;
 vec3 V=normalize(uCam-vP);
 if(mat>.8){ // eyeball
  vec3 d=normalize(ra-uEC);float an=acos(clamp(dot(d,uEA),-1.,1.));vec3 e1=normalize(cross(uEA,vec3(0.,1.,0.))),e2=cross(e1,uEA);vec2 q=vec2(dot(d,e1),dot(d,e2));
  // look a little below the clear cornea, so that the iris sits inside the eye
  vec3 vr=vec3(dot(V,vT),dot(V,vU),dot(V,Z)*sign(r.z));q-=vec2(dot(vr,e1),dot(vr,e2))*.16;float rr=length(q),th=atan(q.y,q.x);
  float iR=uKind==1?.84:uKind==0?.74:.86,sl=uKind==1?1.:0.,pr=uPupil*iR,pd=mix(rr,length(vec2(q.x*3.4,q.y*.92)),sl);
  float fib=nz(vec3(cos(th)*.9,sin(th)*.9,rr*.35)).w+.6*nz(vec3(cos(th)*2.7,sin(th)*2.7,rr*.5)).w,u=smoothstep(pr,iR,rr);
  vec3 ic=uKind==1?mix(vec3(.62,.36,.05),vec3(.16,.15,.03),u):uKind==0?mix(vec3(.78,.42,.10),vec3(.22,.085,.03),u):uKind==3?vec3(.35,.33,.26):vec3(.42,.30,.12);ic*=clamp(.72+.95*fib,.22,1.7);ic+=vec3(.5,.35,.12)*exp(-pow((rr-pr*1.12)/.05,2.))*.8;
  float px=fwidth(pd)+.012;al=mix(ic,vec3(.004),1.-smoothstep(pr-px,pr+px,pd));al=mix(al,vec3(.015,.012,.012),smoothstep(iR-.07,iR,rr));al=mix(al,uKind==0?vec3(.05,.06,.075):vec3(.10,.075,.055),smoothstep(iR,iR+.12,rr));
  vec3 c=lit(al,n,vP,max(ao,.55),.28,.02,.15,3.);
  vec3 R=reflect(-V,n);float F=.025+.975*pow(1.-max(dot(V,n),0.),5.);vec3 rf=uAir>.5?skyc(R):glow(R,vP.y);
  if(uRefl>0.){vec4 k=uEM*vec4(R,0.);if(k.w>0.){vec2 g=k.xy/k.w*.5+.5;if(all(greaterThan(g,vec2(0.)))&&all(lessThan(g,vec2(1.)))){float ed=smoothstep(1.,.35,length(g*2.-1.));rf=mix(rf,texture(tE,g).rgb*2.2,ed*uRefl);F=mix(F,.62,ed*uRefl*smoothstep(iR*1.05,pr*.9,pd));}}}
  c=mix(c,rf,F);float gli=pow(max(dot(R,normalize(uSun+vec3(.1,0.,.2))),0.),260.);c+=uSunC*downT(vP.y)*gli*(uAir>.5?1.:1.4);
  o=vec4(fogged(c,vP),length(vP-uCam));return;}
 if(mat>.4){ // tooth: worn ivory, stained at the root
  float t=vC.y;al=mix(vec3(.34,.22,.11),vec3(.90,.82,.64),smoothstep(.05,.45,t));al*=.82+.45*nz(vec3(r.xy*1.6,r.z*1.6)).w+.1;vec3 c=lit(al,n,vP,ao,.22,.045,.25,2.);o=vec4(fogged(c,vP),length(vP-uCam));return;}
 float k=uKind==3?.28:1.,big=nz(r*.21*k+.13).w,md=nz(r*.75*k+.4).w,sm=nz(r*2.6*k).w;vec3 g=vec3(0.);float dst=length(uCam-vP)/uScale,near=smoothstep(14.,2.,dst*k),nr2=smoothstep(4.,.7,dst*k);
 float thin=smoothstep(.12,.9,vE.x)*step(.5,vFl)+vE.z;tr=.32*thin;
 if(uKind==0){ // ichthyosaur: smooth, blue-black above, pale below
  float b=r.y+.10-.10*smoothstep(2.4,3.4,r.x)+.13*big+.04*md;b+=.9*smoothstep(.02,.4,vE.x)*step(.5,vFl)*(rn.y>0.?1.:.35);b=mix(b,.2,smoothstep(.9,.2,r.x));float bk=smoothstep(-.06,.10,b);vec3 dk=mix(vec3(.040,.070,.105),vec3(.075,.125,.165),smoothstep(-.2,.3,md));dk=mix(dk,vec3(.02,.032,.05),smoothstep(.12,.34,r.y));al=mix(vec3(.70,.70,.64),dk,bk);
  float sp=smoothstep(.18,.50,nz(r*2.3+.7).w+.5*nz(r*6.).w)*bk*smoothstep(3.1,2.4,r.x);al=mix(al,vec3(.13,.20,.25),sp*.5);al=mix(al,vec3(.55,.58,.56),.25*smoothstep(.05,.0,abs(b-.05))*bk);
  float eb=length((ra-uEC)*vec3(1.,1.25,1.));al=mix(al,vec3(.018,.024,.034),smoothstep(.20,.10,eb)*.85);al=mix(al,vec3(.5,.52,.5),0.);
  {vec3 ed=(ra-uEC);float er=length(ed.xy),ea=atan(ed.y,ed.x);g+=vec3(-ed.y,ed.x,0.)/max(er,.02)*cos(ea*22.+nz(r*5.).w*3.)*.055*smoothstep(.20,.12,er)*smoothstep(.07,.10,er)*nr2*step(2.7,r.x);}g+=nz(r*vec3(4.,8.,8.)).xyz*.020*near+nz(r*17.).xyz*.016*nr2+nz(r*47.).xyz*.010*nr2;al*=1.-.35*smoothstep(.05,.45,-nz(r*9.).w)*nr2;ro=.30;f0=.035;al*=1.+.25*sm;al*=mix(.45,1.,smoothstep(.30,.50,cav));
  float scr=line(ra,vec3(2.1,.02,.33),vec3(1.72,.12,.27),.006)+line(ra,vec3(2.12,-.03,.33),vec3(1.75,.06,.28),.005)+line(ra,vec3(2.10,-.08,.33),vec3(1.80,.0,.28),.005);al=mix(al,vec3(.55,.55,.55),scr*.6);}
 else if(uKind==1){ // pliosaur: charcoal hide, scars, wrinkled neck
  float b=r.y+.16+.22*big+.10*md-.04*smoothstep(4.8,5.6,r.x);b+=.5*smoothstep(.05,.4,vE.x)*step(.5,vFl)*(rn.y>0.?1.:.2);float bk=smoothstep(-.10,.10,b);vec3 dk=mix(vec3(.050,.056,.058),vec3(.135,.130,.115),smoothstep(-.18,.32,md+.5*big));dk=mix(dk,vec3(.022,.026,.030),smoothstep(.05,.28,nz(r*.42+.31).w)*.85);al=mix(vec3(.50,.47,.40),dk,bk);al=mix(al,al*vec3(.62,.60,.56),smoothstep(.1,.3,sm)*.6);
  float hd=smoothstep(4.7,5.1,r.x),nk=smoothstep(4.0,4.6,r.x)*smoothstep(5.35,4.9,r.x);vec4 w1=nz(vec3(r.x*5.2,r.y*1.4,r.z*1.4)),w2=nz(r*6.5),w3=nz(r*19.);
  g=w1.xyz*vec3(1.,.27,.27)*.052*nk*near+w2.xyz*.017*near+w3.xyz*.010*nr2+nz(r*2.4).xyz*.030;al*=1.-.55*smoothstep(-.02,-.30,w1.w*nk+w2.w*.5)*near;
  float s=line(ra,vec3(5.55,.20,.10),vec3(5.95,.05,.16),.010)+line(ra,vec3(5.50,.16,.17),vec3(5.86,.01,.19),.008)+line(ra,vec3(4.6,.15,.36),vec3(4.1,.30,.36),.018)+line(ra,vec3(4.55,.08,.40),vec3(4.0,.22,.45),.014)+line(ra,vec3(4.5,.0,.42),vec3(3.95,.13,.52),.014)+line(ra,vec3(3.2,.30,.46),vec3(2.7,.12,.60),.02)+line(ra,vec3(5.2,-.12,.31),vec3(5.5,-.17,.22),.012);al=mix(al,vec3(.27,.245,.22),clamp(s,0.,1.)*(.35+.5*smoothstep(-.1,.2,nz(r*7.).w)));
  float bc=smoothstep(.36,.62,nz(r*3.7+.2).w+.35*nz(r*11.).w)*smoothstep(.0,.35,big+.1);al=mix(al,vec3(.34,.33,.28),bc*.55);ro=.44;f0=.04;al*=mix(.35,1.,smoothstep(.22,.48,cav));al=mix(al,al*.35,smoothstep(.105,.055,length(ra-uEC))*.8);
  float m=vE.y;if(m>0.){vec3 fl=mix(vec3(.46,.15,.14),vec3(.70,.36,.31),smoothstep(-.2,.3,md));fl=mix(fl,vec3(.24,.05,.06),smoothstep(5.75,5.05,r.x));float rg=sin(r.x*95.+md*5.);g+=vec3(rg*.10,0.,0.)*m*near*smoothstep(5.2,5.5,r.x);al=mix(al,fl,m);ro=mix(ro,.20,m);ao*=mix(1.,.8,m);tr+=.06*m;}}
 else if(uKind==2){ // long-necked plesiosaur: warm bronze with bands
  float b=r.y+.10+.14*big+.05*md;b+=.4*smoothstep(.05,.4,vE.x)*step(.5,vFl)*(rn.y>0.?1.:.1);float bk=smoothstep(-.07,.08,b);float st=smoothstep(-.05,.22,sin(r.x*9.5+4.*big+2.*md)*.5*smoothstep(-.10,.2,r.y)+md*.35);vec3 dk=mix(vec3(.30,.215,.085),vec3(.075,.085,.050),st);al=mix(vec3(.80,.72,.52),dk,bk);al*=.85+.5*sm+.15;
  g=nz(r*vec3(7.,4.,4.)).xyz*.034*near+nz(r*17.).xyz*.026*nr2+nz(r*43.).xyz*.016*nr2;al*=1.-.4*smoothstep(.0,.45,-nz(r*7.).w)*near;ro=.40;f0=.035;al*=mix(.4,1.,smoothstep(.25,.48,cav));}
 else{ // Leedsichthys: dappled giant
  float b=r.y+.55+.9*big+.3*md+2.*smoothstep(.0,.3,vE.x)*step(.5,vFl)*(rn.y>0.?1.:.3);float bk=smoothstep(-.35,.35,b);vec3 q=r*.62;float v1=nz(q*.55).w,v2=nz(q*1.3+.4).w,vein=smoothstep(.10,.0,abs(v1+.35*v2));vec3 dk=mix(vec3(.045,.085,.115),vec3(.16,.25,.29),vein*.75);float dots=smoothstep(.24,.40,nz(q*2.3+.1).w);dk=mix(dk,vec3(.36,.46,.47),dots*.55*smoothstep(-.3,.6,r.y));al=mix(vec3(.62,.66,.62),dk,bk);al*=.9+.4*sm;
  float sc=0.;if(near>0.){vec2 sq=vec2(r.x*5.,(r.y+r.z*.35)*5.);sq.x+=.5*mod(floor(sq.y),2.);vec2 fq=fract(sq)-.5;sc=smoothstep(.34,.5,length(fq*vec2(1.,1.)));}al*=1.-.18*sc*near*(1.-vE.y);
  g=nz(r*.9).xyz*.030+nz(r*3.4).xyz*.018*near;ro=.38;f0=.05;tr=.22*thin;al*=mix(.45,1.,smoothstep(.2,.46,cav));
  float m=vE.y;if(m>0.){float rk=smoothstep(.2,.9,sin(atan(r.z,r.y+.1)*150.)*.5+.5);vec3 fl=mix(vec3(.50,.27,.24),vec3(.80,.60,.52),rk);fl*=mix(.02,1.,smoothstep(11.2,15.6,r.x));al=mix(al,fl,m);ao*=mix(1.,smoothstep(11.,16.,r.x),m);}}
 g-=rn*dot(g,rn);n=normalize(n-(vT*g.x+vU*g.y+Z*g.z));ao*=mix(.75,1.,smoothstep(.2,.5,cav));
 if(uWet>0.){al*=.72;ro*=.5;f0=.045;}
 vec3 c=lit(al,n,vP,ao,ro,f0,tr,0.);c+=uFill*(al*.8+.012)*ao*pow(max(dot(n,normalize(V+vec3(.15,.75,.1))),0.),1.6);o=vec4(fogged(c,vP),length(vP-uCam));}`;

const V_ROCK = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;uniform mat4 uVP,uM;out vec3 vP,vN;out vec4 vC;void main(){vP=(uM*vec4(aP,1.)).xyz;vN=mat3(uM)*aN.xyz;vC=aC;gl_Position=uVP*vec4(vP,1.);}`;
const F_ROCK = G_WATER + `in vec3 vP,vN;in vec4 vC;out vec4 o;uniform float uSand,uWarm;
void main(){vec3 n=normalize(vN),p=vP;float d=length(uCam-p),nr=smoothstep(22.,3.,d),n2=smoothstep(6.,1.,d);float a=nz(p*.06).w,b=nz(p*.23).w,c=nz(p*.9).w,e=nz(p*3.1).w;vec3 g=nz(p*.7).xyz*.055+nz(p*2.3).xyz*.055*nr+nz(p*7.).xyz*.035*n2;vec3 al;float ro=.85;
 float up=smoothstep(.55,.86,n.y+.35*b);
 vec3 sand=mix(vec3(.34,.31,.24),vec3(.46,.42,.32),a+.5)*(.85+.3*c+.25*e);
 if(uSand>.5){al=sand;float w=sin(dot(p.xz,vec2(5.2,2.1))+4.*b*3.+a*9.);g=vec3(cos(dot(p.xz,vec2(5.2,2.1))+12.*b+a*9.)*vec2(.93,.37),0.).xzy*.16*smoothstep(30.,8.,d)*smoothstep(-.1,.2,a+.1)+nz(p*3.).xyz*.05*nr;al*=.92+.1*w;al=mix(al,vec3(.20,.22,.13),smoothstep(.12,.34,b+.4*a)*.65);}
 else{al=mix(vec3(.20,.175,.15),vec3(.36,.31,.25),smoothstep(-.3,.35,b+.4*c));al=mix(al,vec3(.11,.115,.11),smoothstep(.05,.3,nz(p*.13+.4).w));
  // crusts of algae and sponge
  float k1=smoothstep(.10,.20,nz(p*.37+.2).w+.25*e),k2=smoothstep(.16,.25,nz(p*.31+.6).w+.25*c),k3=smoothstep(.18,.26,nz(p*.52+.85).w+.2*e);al=mix(al,vec3(.38,.13,.20),k1*.75*uWarm);al=mix(al,vec3(.60,.32,.09),k2*.70*uWarm);al=mix(al,vec3(.17,.25,.09),k3*.7*uWarm);al=mix(al,sand*.9,up*.55);al*=.75+.55*(e+.5);}
 g-=n*dot(g,n);n=normalize(n-g);float ao=uSand>.5?1.:vC.x*vC.x;al*=uSand>.5?1.:mix(.55,1.1,smoothstep(.25,.6,vC.y));
 vec3 L=lit(al,n,p,ao,ro,.03,0.,0.);o=vec4(fogged(L,p),d);}`;
// reef life: instance = position+size, up+turn, three random numbers
const V_PROP = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;layout(location=4) in vec4 iP;layout(location=5) in vec4 iN;layout(location=6) in vec4 iS;uniform mat4 uVP;uniform float uT;uniform vec3 uCam;uniform float uFar;out vec3 vP,vN;out vec4 vC;flat out vec3 vS;flat out float vW;
void main(){float cd=distance(iP.xyz,uCam);if(cd>uFar||cd<.9){gl_Position=vec4(2.,2.,2.,1.);vP=vN=vec3(0.);vC=vec4(0.);vS=vec3(0.);vW=0.;return;}vec3 u=iN.xyz,a=normalize(cross(u,vec3(cos(iN.w),.01,sin(iN.w)))),b=cross(a,u);vec3 p=(a*aP.x+u*aP.y+b*aP.z)*iP.w*smoothstep(.9,1.8,cd);p+=iP.xyz;float w=aE.x*aE.x*iP.w;p+=w*vec3(.13*sin(uT*1.3+iP.x*.7+iS.x*2.+aP.y*2.),-.02,.10*sin(uT*1.05+iP.z*.8+aP.y*3.+aE.y*4.))+aE.z*w*.08*vec3(sin(uT*2.6+aP.y*9.+aE.y*30.),0.,cos(uT*2.2+aP.y*8.+aE.y*20.));vP=p;vN=a*aN.x+u*aN.y+b*aN.z;vC=aC;vS=iS.xyz;vW=max(aE.x,.0);gl_Position=uVP*vec4(p,1.);}`;
const F_PROP = G_WATER + `in vec3 vP,vN;in vec4 vC;flat in vec3 vS;flat in float vW;out vec4 o;uniform vec3 uTintA,uTintB;uniform float uWarm;void main(){vec3 n=normalize(vN),V=uCam-vP;if(dot(n,V)<0.)n=-n;vec3 al=vC.rgb*mix(uTintA,uTintB,vS.x);al=mix(al,al.gbr,.55*smoothstep(.72,.95,vS.y));al=mix(vec3(dot(al,vec3(.35))),al,uWarm);float e=nz(vP*2.7).w;al*=.8+.6*(e+.4)*.6;vec3 g=nz(vP*4.).xyz*.10;n=normalize(n-(g-n*dot(g,n)));o=vec4(fogged(lit(al,n,vP,vC.a,.7,.03,.35,0.),vP),length(V));}`;
// fish, shells, belemnites: instance = position+size, forward+phase, up+shade
const V_FISH = `layout(location=0) in vec3 aP;layout(location=1) in vec4 aN;layout(location=2) in vec4 aC;layout(location=3) in vec4 aE;layout(location=4) in vec4 iP;layout(location=5) in vec4 iF;layout(location=6) in vec4 iU;uniform mat4 uVP;uniform float uT;uniform int uWhat;out vec3 vP,vN,vR;out vec4 vC;flat out float vS;
void main(){vec3 f=normalize(iF.xyz),z=normalize(cross(f,iU.xyz)),u=cross(z,f),p=aP;if(uWhat==0)p.z+=sin(iF.w-aE.x*5.)*(.015+.10*aE.x*aE.x);else if(aE.x>0.){float w=aE.x*aE.x;p+=w*vec3(.05*sin(uT*2.3+aE.y*9.),.06*sin(uT*2.9+aE.y*17.),.06*cos(uT*2.1+aE.y*13.));}if(uWhat==2&&aE.y>.4&&aE.x==0.)p.y+=.05*sin(uT*9.+aP.x*14.)*step(.06,abs(aP.z));vR=aP;vP=iP.xyz+(f*p.x+u*p.y+z*p.z)*iP.w;vN=f*aN.x+u*aN.y+z*aN.z;vC=aC;vS=iU.w;gl_Position=uVP*vec4(vP,1.);}`;
const F_FISH = G_WATER + `in vec3 vP,vN,vR;in vec4 vC;flat in float vS;uniform int uWhat;out vec4 o;void main(){vec3 n=normalize(vN),V=normalize(uCam-vP);if(dot(n,V)<0.)n=-n;vec3 al;float ro=.25,f0=.05,tr=0.,ao=1.;vec3 add_=vec3(0.);
 if(uWhat==0){float y=vC.x;al=mix(vec3(.62,.66,.66),vec3(.05,.11,.15),smoothstep(.62,.86,y));al=mix(al,vec3(.75,.55,.18),.55*smoothstep(.07,.02,abs(y-.64)));float s=sin(vR.x*150.)*sin(vR.y*190.);n=normalize(n+.10*s*vec3(1.,.4,-.6));f0=mix(.62,.06,smoothstep(.6,.8,y));ro=.22;if(vC.a>.5){al=vec3(.30,.34,.30);f0=.05;tr=.5;}if(length(vR.xy-vec2(.40,.022))<.022){al=vec3(.01);f0=.05;}al*=.8+.4*vS;}
 else if(uWhat==1){if(vC.a>.5){if(vC.g>.9){al=vec3(.015);ro=.08;}else{al=mix(vec3(.72,.36,.26),vec3(.90,.70,.52),vC.b);al*=.75+.7*nz(vR*3.).w+.2;tr=.25;ro=.35;}}else{float t=vC.r,q=vC.g;float fl=smoothstep(-.05,.10,sin(t*150.+3.*nz(vR*1.2).w)*.5+.9*(q-.62)+.4*nz(vR*2.1).w);al=mix(vec3(.86,.74,.56),mix(vec3(.55,.17,.06),vec3(.25,.08,.05),vS),fl);al=mix(al,vec3(.6,.7,.65),.25*nz(vR*.9).w);ro=.24;f0=.07;ao=mix(.45,1.,smoothstep(.0,.45,q));}}
 else{al=mix(vec3(.72,.38,.30),vec3(.92,.70,.60),nz(vR*4.).w+.4);float ch=smoothstep(.10,.22,nz(vR*vec3(5.,8.,8.)+vS).w);al=mix(al,vec3(.38,.08,.08),ch*.7);tr=.5;ro=.25;f0=.04;if(vC.g>.95){al=vec3(.01);ro=.08;tr=0.;}
  vec3 r=normalize(vR+1e-4);float ph=step(.985,h1(floor(vR*46.)+vS*9.));add_=vec3(.10,.55,1.)*ph*.9*exp(vP.y*.004)*uDeep.b*9.;}
 vec3 c=lit(al,n,vP,ao,ro,f0,tr,1.)+add_;o=vec4(fogged(c,vP),length(uCam-vP));}`;
// the surface, seen from below or above
const V_SEA = `uniform mat4 uVP;uniform vec2 uC;out vec3 vP;` + G_WATERV + `void main(){const int NA=420,NR=300;int q=gl_VertexID/6,c=gl_VertexID%6;ivec2 g=ivec2(q%NA,q/NA)+ivec2(c==1||c==2||c==4?1:0,c==2||c==4||c==5?1:0);float a=float(g.x)/float(NA)*6.2831853,r=.05*(exp(float(g.y)/float(NR)*9.8)-1.);vec2 x=uC+vec2(cos(a),sin(a))*r;float y=sea(x,clamp(log2(r*.02*73.),0.,7.)).x*exp(-r*r*2e-5);vP=vec3(x.x,y,x.y);gl_Position=uVP*vec4(vP,1.);}`;
const F_SEA = G_WATER + `in vec3 vP;uniform vec4 uFoam[2];uniform float uFoamT;out vec4 o;void main(){vec3 v=vP-uCam;float d=length(v);v/=d;float lod=max(log2(d*.0006/max(abs(v.y),.03)*73.),0.);vec3 s=sea(vP.xz,lod);vec3 n=normalize(vec3(-s.y,1.,-s.z));vec3 c;
 if(uAir<.5){vec3 m=-n;float ci=max(dot(v,n),.001);vec3 t=refract(v,m,1.333);float k=1.-1.777*(1.-ci*ci);vec3 rf=glow(reflect(v,m),vP.y)*1.0;if(k>0.){float ct=sqrt(k),a=(1.333*ci-ct)/(1.333*ci+ct),b=(ci-1.333*ct)/(ci+1.333*ct),F=clamp(.5*(a*a+b*b),0.,1.);vec3 sk=skyc(normalize(vec3(t.x,max(t.y,.0),t.z)));vec3 sD=refract(-uSun,vec3(0.,1.,0.),1.333);c=mix(sk*mix(uAmb/max(uAmb.b,.01),vec3(1.),.45),rf,F);}else c=rf;
  // sunlight glittering through
  float g=max(dot(v,normalize(uSun-vec3(s.y,0.,s.z)*.35)),0.);c+=uSunC*(.45*pow(g,220.)+.05*pow(g,24.));o=vec4(fogged(c,vP),d);return;}
 vec3 V=-v;float nv=max(dot(n,V),.0);n=normalize(mix(n,vec3(0.,1.,0.),smoothstep(60.,900.,d)*.6));vec3 R=reflect(v,n);R.y=abs(R.y);float F=.02+.98*pow(1.-max(dot(n,V),0.),5.);F=mix(F,min(F,.55),smoothstep(100.,1500.,d));vec3 rf=min(skyc(R),vec3(14.));float bk=max(dot(v,normalize(vec3(uSun.x,0.,uSun.z))),0.);
 vec3 dp=vec3(.008,.030,.045)+vec3(.02,.17,.16)*(smoothstep(-.3,1.3,s.x)*bk*.55+.10)*vec3(1.,.8,.7);c=mix(dp,rf,F);
 float fm=0.;for(int i=0;i<2;i++){vec4 q=uFoam[i];if(q.w<=0.)continue;float l=length(vP.xz-q.xy),a=nz(vec3(vP.xz*.16,uFoamT*.05)).w+.7*nz(vec3(vP.xz*.6,uFoamT*.1)).w+.5*nz(vec3(vP.xz*2.1,.4)).w;fm=max(fm,q.w*smoothstep(-.25,.45,a+1.35*(1.-l/q.z)));}
 fm=max(fm,.55*smoothstep(.55,.95,s.x*.55+.5*nz(vec3(vP.xz*.25,.2)).w+.3*nz(vec3(vP.xz*1.3,.6)).w));float ft=nz(vec3(vP.xz*.9,uFoamT*.2)).w+.7*nz(vec3(vP.xz*3.3,uFoamT*.3)).w;fm*=smoothstep(-.55,.15,ft);vec3 fo=vec3(.34,.28,.35)*(.75+.7*ft)+uSunC*.055*(max(dot(n,uSun),0.)+.35)+vec3(.5,.22,.08)*bk;c=mix(c,fo,clamp(fm,0.,1.)*.9);o=vec4(fogged(c,vP),d);}`;
const F_BACK = G_WATER + `in vec2 uv;uniform mat3 uRay;out vec4 o;void main(){vec3 d=normalize(uRay*vec3(uv*2.-1.,1.));o=uAir>.5?vec4(d.y>-.02?skyc(vec3(d.x,max(d.y,.0),d.z)):uAmb,4000.):vec4(glow(d,uCam.y+d.y*7.),400.);}`;
// light beams: walks along every line of sight and asks at each step whether the sun gets there
const F_VOL = G_WATER + `in vec2 uv;uniform mat3 uRay;uniform sampler2D tC;uniform float uVol,uVMax;out vec4 o;void main(){vec3 d=normalize(uRay*vec3(uv*2.-1.,1.));float D=min(textureLod(tC,uv,0.).a,uVMax);const int N=18;float j=fract(ign(gl_FragCoord.xy)+uSeed*.61803);vec3 s=vec3(0.);float c=max(dot(d,uSun),0.),ph=.30+.9*pow(c,4.)+2.2*pow(c,18.),t0=0.;for(int i=0;i<N;i++){float e=(float(i)+1.)/float(N),t1=D*e*sqrt(e),t=mix(t0,t1,j),dt=t1-t0;t0=t1;vec3 p=uCam+d*t;if(p.y>0.)continue;s+=downT(p.y)*exp(-uSig*t)*shafts(p)*shadowAt(p,.003)*dt;}o=vec4(s*uSunC*uAmb/max(uAmb.b,.02)*ph*uVol*.0085,1.);}`;
const F_COMP = `in vec2 uv;uniform sampler2D tC,tV;out vec4 o;void main(){vec4 c=texture(tC,uv);o=vec4(c.rgb+texture(tV,uv).rgb,c.a);}`;
// adds one image to the frame, smeared along the way the camera moved until the next one
const F_SMEAR = `in vec2 uv;uniform sampler2D tC;uniform mat3 uRay;uniform mat4 uNext;uniform vec3 uCam;uniform float uW,uSeed;out vec4 o;void main(){vec4 c=texture(tC,uv);vec3 d=normalize(uRay*vec3(uv*2.-1.,1.));vec4 q=uNext*vec4(uCam+d*min(c.a,900.),1.);vec2 m=q.w>0.?q.xy/q.w*.5+.5-uv:vec2(0.);m=clamp(m,-.05,.05);if(length(m*vec2(1920.,1080.))>.7){vec3 s=vec3(0.);float j=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584)))+uSeed*.618);for(int i=0;i<5;i++)s+=min(texture(tC,uv-m*(float(i)+j)/5.).rgb,vec3(40.));c.rgb=s/5.;}o=vec4(min(c.rgb,vec3(40.))*uW,1.);}`;
// bubbles, spray, silt and drifting specks. Instance: start+time, velocity+size, kind/life/seed/strength
const V_PART = `layout(location=0) in vec4 a0;layout(location=1) in vec4 a1;layout(location=2) in vec4 a2;uniform mat4 uVP2;uniform mat4 uVP;uniform float uDt,uBox,uFocus,uAper,uPx,uSnowS;uniform vec3 uDrift;` + G_WATERV + `out vec2 vQ;out vec3 vL;out float vA;flat out float vK,vS;out vec3 vP;
vec3 at(float t,out float g){vec3 p;g=1.;float k=a2.x;if(k<.5){vec3 b=vec3(uBox);p=(fract(a0.xyz+(uDrift*t+.12*vec3(sin(t*.7+a0.w*40.),cos(t*.5+a0.w*70.),sin(t*.6+a0.w*90.)))/uBox-uCam/b+.5)-.5)*b+uCam;return p;}
 float e=t-a0.w;if(k<1.5){float q=1.-exp(-3.*e);p=a0.xyz+a1.xyz*q/3.;p.y+=(.35+.9*sqrt(a1.w*8.))*(e-q/3.);float w=min(e,1.)*.05;p.xz+=w*vec2(sin(e*7.+a2.z*60.),cos(e*6.+a2.z*80.));g=1.+.12*e;}
 else if(k<2.5){float q=.10;p=a0.xyz+a1.xyz*(1.-exp(-q*e))/q;p.y-=4.9*e*e;}
 else if(k<3.5){float q=1.5;p=a0.xyz+a1.xyz*(1.-exp(-q*e))/q;p.y-=1.2*e*e;g=1.+1.6*e;}
 else{float q=2.2;p=a0.xyz+a1.xyz*(1.-exp(-q*e))/q;g=1.+1.1*sqrt(max(e,0.));}return p;}
void main(){float g,g2,e=uT-a0.w,k=a2.x;vK=k;vS=a2.z;vA=0.;vQ=vec2(0.);vL=vec3(0.);vP=vec3(0.);gl_Position=vec4(3.,3.,3.,1.);if(k>.5&&(e<0.||e>a2.y))return;vec3 p=at(uT,g);if(k>.5&&k<1.5&&p.y>-.05)return;if(k>1.5&&k<3.5&&p.y<-.3)return;
 vec4 A=uVP*vec4(p,1.),B=uVP2*vec4(at(uT+uDt,g2),1.);if(A.w<.12||B.w<.12)return;vP=p;vec2 S=vec2(960.,540.),a=A.xy/A.w*S,b=B.xy/B.w*S,d=b-a;float L=min(length(d),260.);vec2 u=L>.01?d/max(length(d),.01):vec2(1.,0.);if(k>2.5){L=0.;u=vec2(1.,0.);}vec2 w=vec2(-u.y,u.x);
 float r=(k<.5?uSnowS*(.4+1.2*a0.w*a0.w):a1.w*g)*uPx/A.w,coc=uAper*abs(1./A.w-1./uFocus)*uPx,R=max(sqrt(r*r+coc*coc),.65);if(R>700.)return;int i=gl_VertexID;vec2 q=vec2(i&1,i>>1)*2.-1.;vec2 s=a+u*(L*.5+q.x*(R+L*.5))+w*q.y*R;vQ=q;vA=(r*r)/(R*R)*R/(R+L*.5);
 float near=smoothstep(.45,1.8,A.w);vA*=near;if(k>.5)vA*=smoothstep(a2.y,a2.y*.6,e)*smoothstep(0.,.05,e+.02)*a2.w;gl_Position=vec4(s/S,A.z/A.w,1.);
 vec3 T=downT(p.y);if(uAir>.5)vL=vec3(1.);else{float sh=mix(k>.5?.5:0.,1.,shadowAt(p,.002));vL=uSunC*T*sh*(k>2.5?mix(1.,shafts(p),.3):shafts(p))*.45+glow(vec3(0.,1.,0.),p.y);float D=length(p-uCam);vL*=exp(-uSig*D);}}`;
const F_PART = G_WATER + `in vec2 vQ;in vec3 vL,vP;in float vA;flat in float vK,vS;uniform float uSnowB;out vec4 o;void main(){float r=length(vQ);if(r>1.)discard;vec3 V=normalize(vP-uCam);
 if(vK<.5){float a=smoothstep(1.,.0,r);o=vec4(vL*a*a*vA*uSnowB,0.);}
 else if(vK<1.5){vec3 n=vec3(vQ,sqrt(1.-r*r));float rim=smoothstep(.55,.98,r)*smoothstep(1.,.96,r),hi=pow(max(dot(n,normalize(vec3(.25,.8,.55))),0.),24.),lo=pow(max(dot(n,normalize(vec3(-.2,-.75,.6))),0.),8.);float m=vA*.95;o=vec4(vL*(rim*.95+hi*2.4+lo*.35+.10)*m,m*(.22+.35*rim));}
 else if(vK<2.5){float a=smoothstep(1.,.35,r)*min(vA*1.5,1.);float s=max(dot(V,uSun),0.);vec3 c=vec3(.26,.21,.26)+uSunC*(.05+.22*pow(s,3.)+.7*pow(s,16.));o=vec4(c*a*.8,a*.55);}
 else if(vK<3.5){float n=nz(vec3(vQ*.22+vS*7.,vS*3.+uT*.02)).w+.6*nz(vec3(vQ*.7+vS*3.,vS)).w;float a=smoothstep(1.,.15,r+.55*n)*smoothstep(1.,.6,r)*vA;float s=max(dot(V,uSun),0.);float sh=.55+.45*smoothstep(-.35,.35,n-.6*vQ.y);vec3 c=(vec3(.17,.13,.17)+uSunC*(.012+.050*pow(s,3.)+.12*pow(s,18.)))*sh;a=clamp(a,0.,1.);o=vec4(c*a,a);}
 else{float n=nz(vec3(vQ*.2+vS*7.,vS*3.+uT*.03)).w+.6*nz(vec3(vQ*.6+vS*3.,vS)).w;float a=clamp(smoothstep(1.,.1,r+.6*n)*smoothstep(1.,.6,r)*vA,0.,1.);vec3 c=vK<4.5?vL*vec3(.40,.34,.26)*.55:vL*vec3(.62,.84,.95)*.36;o=vec4(c*a,a);}}`;
const F_DOWN = `in vec2 uv;uniform sampler2D tC;uniform vec2 uE;uniform int uFirst;out vec4 o;void main(){vec3 s=vec3(0.);float w=0.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec3 c=texture(tC,uv+vec2(i,j)*uE*1.25).rgb;float k=(i==0?2.:1.)*(j==0?2.:1.);if(uFirst==1)k/=1.+max(c.r,max(c.g,c.b))*.35;s+=c*k;w+=k;}o=vec4(s/w,1.);}`;
const F_UP = `in vec2 uv;uniform sampler2D tC,tB;uniform vec2 uE;uniform float uK;out vec4 o;void main(){vec3 s=vec3(0.);for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++)s+=texture(tC,uv+vec2(i,j)*uE).rgb*(i==0?2.:1.)*(j==0?2.:1.);o=vec4(texture(tB,uv).rgb+s/16.*uK,1.);}`;
const F_FINAL = G_NOISE + `in vec2 uv;uniform sampler2D tC,tB,tTx;uniform float uExp,uFade,uWhite,uTxt,uBloom,uCA,uSat,uBar,uFrame,uCon,uVig;uniform vec3 uTintS,uTintH;out vec4 o;
vec3 aces(vec3 x){const mat3 a=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777),b=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);x=a*x;x=(x*(x+.0245786)-.000090537)/(x*(.983729*x+.4329510)+.238081);return clamp(b*x,0.,1.);}
void main(){vec2 q=uv-.5;float r2=dot(q*vec2(1.,.5625),q*vec2(1.,.5625))*4.;vec2 k=q*uCA*r2;vec3 c=vec3(texture(tC,uv-k).r,texture(tC,uv).g,texture(tC,uv+k).b),b=texture(tB,uv).rgb/7.;c=mix(c,b,uBloom);c+=b*vec3(1.,.55,.35)*uBloom*.12;c*=uExp*(1.-uVig*smoothstep(.15,1.35,r2));
 c=aces(c*1.35);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,uSat);c*=mix(uTintS,uTintH,smoothstep(.05,.65,l));c=mix(c,c*c*(3.-2.*c),uCon);c=pow(max(c,0.),vec3(1./2.2));
 float g=h1(vec3(gl_FragCoord.xy,mod(uFrame,61.)*7.3))+h1(vec3(gl_FragCoord.yx+91.,mod(uFrame,53.)*3.1))-1.;c+=g*.020*(1.-.6*l);c=mix(c,vec3(1.),uWhite);c*=uFade;
 float bar=uBar*138./1080.;c*=smoothstep(bar-.0006,bar+.0006,uv.y)*smoothstep(1.-bar+.0006,1.-bar-.0006,uv.y);float t=texture(tTx,uv).r,ts=0.;if(uTxt>0.){for(int i=0;i<16;i++){float a=float(i)*2.4;ts+=texture(tTx,uv+vec2(cos(a),sin(a)*1.78)*.0028*sqrt(float(i)+.5)).r/16.;}c*=1.-.55*min(ts*1.6,1.)*uTxt;}c=mix(c,vec3(.97,.98,.96),t*uTxt);o=vec4(c+(h1(vec3(gl_FragCoord.xy,uFrame))-.5)/255.,1.);}`;
