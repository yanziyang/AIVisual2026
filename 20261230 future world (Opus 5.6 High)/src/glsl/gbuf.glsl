in vec3 vP,vO,vN,vNo,vRo;in vec4 vE;in vec3 vC;in vec2 vT;flat in vec4 vS;flat in int vM;
layout(location=0) out vec4 g0;layout(location=1) out vec4 g1;layout(location=2) out vec4 g2;
uniform sampler2D uNoise,uSigns,uCarSide,uCarTop;uniform vec3 uEye;uniform float uTime,uWet,uDrops,uClipY,uHair;uniform vec2 uRain;
#define STD 0.
#define COAT 1.
#define PLANAR 2.
#define LEAF 3.
#define FURM 4.
#define RAW 5.
vec4 nz(vec2 p){return texture(uNoise,p);}
vec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;return nz(p.zy)*w.x+nz(p.xz)*w.y+nz(p.xy)*w.z;}
// rings of rain drops hitting a wet surface: returns a slope
vec2 ripples(vec2 p){vec2 s=vec2(0);for(int k=0;k<2;k++){vec2 q=p*(1.6+float(k)*1.1)+float(k)*7.7,i=floor(q);for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=i+vec2(x,y),h=h22(g+float(k)*31.);float ph=uTime*(.9+h.x*.5)+h.y*7.,cy=floor(ph),f=ph-cy;vec2 c=g+.15+.7*h22(g+cy*3.1),d=q-c;float r=length(d),w=(r-f*.75)*26.;s+=d/(r+1e-3)*cos(w)*exp(-w*w*.09)*(1.-f)*(1.-f);}}return s;}
// standing water beads: height field of round caps
float beads(vec2 p,float k){vec2 i=floor(p),f=fract(p);float h=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),q=h22(i+g);float R=.12+.33*pow(h12(i+g+9.),2.);if(h12(i+g+4.)>k)continue;float d=length(g+.15+.7*q-f)/R;h=max(h,max(0.,1.-d*d)*R*.6);}return h;}
// a room behind each pane, found by intersecting the view ray with a box; nothing is modelled there
vec3 room(vec2 o,vec3 rd,vec2 S,float D,vec2 key,out float glow){vec2 id=floor(o/S),f=o-id*S;vec3 h=h32(id*1.7+key),h2=h32(id*2.3+key+5.);vec3 p=vec3(f,0.),ir=1./rd;vec3 t3=max((vec3(S,0.)-p)*ir,(vec3(0.,0.,-D)-p)*ir);t3.z=(-D)*ir.z;float t=min(t3.x,min(t3.y,t3.z));vec3 q=p+rd*t;
glow=step(h.x,.46);vec3 warm=mix(vec3(1.,.56,.24),vec3(1.,.76,.50),h.y);if(h2.x>.78)warm=vec3(.62,.86,1.);if(h2.x>.95)warm=vec3(1.,.28,.42);
vec3 wall=mix(vec3(.55,.42,.32),vec3(.36,.42,.42),h2.y)*(.6+.4*h2.z);vec3 c=wall;vec2 wv;if(t==t3.z){wv=q.xy;c*=.9;vec2 u=q.xy/S;float sh=step(.2,u.y)*step(u.y,.8);vec2 b=vec2(floor(u.x*(5.+4.*h.z)),floor(u.y*5.));vec3 r=h32(b+id*7.);c=mix(c,r*vec3(.8,.6,.45)*.8,sh*step(.42,r.x)*step(.5,h2.y+.3));}else if(t==t3.x){wv=q.zy;c*=.7;}else{wv=q.xz;c=rd.y>0.?vec3(.62)*wall*1.5:wall*.35;}
if(rd.y>0.&&t==t3.y){vec2 a=abs(q.xz-vec2(S.x*.5,-D*.4));c+=8.*step(a.x,S.x*.28)*step(a.y,.09);}
float at=1./(1.+.25*dot(q-vec3(S.x*.5,S.y*.95,-D*.4),q-vec3(S.x*.5,S.y*.95,-D*.4)));vec3 col=c*warm*(at*1.5+.16);
// furniture and people as dark shapes on a plane inside
float tz=-1.1*ir.z;vec2 m=p.xy+rd.xy*tz;if(tz<t){float cx=floor(m.x*2.2),k=h12(vec2(cx,id.y)+id*3.+key);float top=k>.45?S.y*(.18+.34*h12(vec2(cx,1.)+id)):0.;if(m.y<top)col*=.16;vec2 pp=vec2(m.x-S.x*(.25+.5*h.z),m.y);if(h2.z>.72){float bd=max(abs(pp.x)-.2-.05*sin(m.y*5.),pp.y-1.35),hd=length(pp-vec2(0.,1.55))-.13;if(min(bd,hd)<0.)col*=.1;}}
if(h.z<.34){float cu=smoothstep(.0,.02,abs(f.x-S.x*.5)-S.x*(.08+.4*h2.x));vec3 cc=mix(vec3(.75,.45,.28),vec3(.5,.55,.5),h2.y)*warm*(.30+.14*sin(f.x*34.)+.08*sin(f.x*13.+2.));col=mix(col,cc,cu);}else if(h.z>.78){float bl=step(.35,fract(f.y*11.))*step(S.y*(.15+.6*h2.y),f.y);col=mix(col,warm*.22,bl*.9);}
return col;}
void main(){if(vP.y<uClipY)discard;
vec3 N=normalize(vN),V=normalize(uEye-vP);if(dot(N,V)<0.&&vM!=3)N=-N;vec3 alb=vC*vC,em=vec3(0);float ro=vE.x,me=vE.y,md=STD;float px=length(fwidth(vP));vec4 S=vS;float up=N.y;
if(vM==3){ // window
 vec3 rd=normalize(vRo);rd.z=min(rd.z,-.03);float gl;vec2 sz=vec2(vE.z,vE.w)*8.5;vec3 c=room(vO.xy,rd,sz,3.6,vec2(S.x*91.7,S.x*37.1)+floor(vO.z),gl);vec2 id=floor(vO.xy/sz);float fl=h12(id+S.x*51.);float on=gl*S.z;if(fl>.985)on*=.35+.65*step(.4,h11(floor(uTime*11.)+fl*99.));float nn=nz(vO.xy*.35+S.x).r;em=c*on*(2.4+2.2*h12(id+3.+S.x*7.))*(.65+.5*nn);em+=c*vec3(.02,.03,.04)*(1.-gl);alb=vec3(.012,.016,.019);ro=.07+.1*nn;}
else if(vM==1){vec3 t=h32(vec2(S.x*17.,3.));alb*=mix(vec3(.72,.80,.84),vec3(1.06,.96,.84),t.x)*(.65+.55*t.y);vec4 a=tri(vO*.09+S.x,N),b=tri(vO*.55,N);float st=nz(vec2((vO.x+vO.z)*.11+S.x*3.,vO.y*.012)).g*.65+a.g*.35,d=a.r*.6+b.g*.4;alb*=mix(.5,1.2,d)*mix(.68,1.08,smoothstep(.34,.6,st));alb=mix(alb,vec3(.10,.062,.038),smoothstep(.63,.76,a.b*.6+st*.4)*.55);float wt=uWet*smoothstep(.62,.36,st);ro=mix(.86,.30,wt);alb*=1.-.35*wt;N=normalize(N+(b.xyz-.5)*.12);}
else if(vM==2){vec4 a=tri(vO*.23+S.x,N),b=tri(vO*1.7,N);float r=smoothstep(.56,.72,a.r*.55+a.b*.3+b.g*.2);alb*=.72+.5*b.g;alb=mix(alb,mix(vec3(.12,.05,.022),vec3(.22,.10,.04),b.r),r*.8);me*=1.-r;ro=mix(ro,.82,r);ro=mix(ro,.2,uWet*smoothstep(.55,.4,a.g)*.7);N=normalize(N+(b.xyz-.5)*.07);}
else if(vM==18){float s=sin(vT.x*42.);N=normalize(N+normalize(cross(N,vec3(0,1,.3)))*s*.0+dFdx(vT.x)*0.+vec3(cos(vT.x*42.)*.4,0,0)*step(.3,up));vec4 a=nz(vP.xz*.2+S.x);alb*=.5+.8*a.r;alb=mix(alb,vec3(.13,.055,.025),smoothstep(.5,.7,a.b));ro=mix(.6,.22,uWet);}
else if(vM==4){float fl=1.;if(vE.w>.5)fl=smoothstep(.0,.15,fract(uTime*.7+S.x*7.))*smoothstep(.5,.2,fract(uTime*.7+S.x*7.));em=vC*vC*vE.z*40.*S.z*fl;alb=vec3(.05);md=RAW;}
else if(vM==5){vec2 cell=vec2(mod(S.y,8.),floor(S.y/8.));vec4 t=texture(uSigns,(cell+vT*vec2(.98,.99)+.005)/vec2(8.,2.));float fl=1.;if(S.w>.9)fl=mix(.25,1.,step(.25,h11(floor(uTime*17.)+S.x*50.)));em=pow(t.rgb,vec3(2.2))*S.z*7.*fl;alb=vec3(.02);ro=.2;}
else if(vM==16){float seg=smoothstep(.08,.16,fract(vT.x*vE.w*255.))*smoothstep(.98,.9,fract(vT.x*vE.w*255.));float x=abs(vT.x-.5)*2.,on=smoothstep(x-.02,x+.02,S.w*1.1);vec2 q=vec2(vT.x,abs(vT.y-.5)*2.);float core=exp(-q.y*q.y*5.);em=vC*vC*S.z*on*mix(.35,1.,seg)*(.35+1.4*core);em+=vC.r*vec3(1.,.5,.35)*S.z*on*pow(core,6.)*.35;alb=vC*.06;ro=.12;}
else if(vM==17){em=vC*vC*S.z*vE.z*30.;if(vC.r<.4){vec2 q=vec2(abs(vO.x)-.43,vO.y-.475)/.103;float r=length(q),a=atan(q.y,q.x)*17./6.2832+r*1.1;float va=smoothstep(.10,.34,abs(fract(a)-.5));float hot=smoothstep(.30,.42,r)*smoothstep(1.,.8,r);em=mix(em,vec3(lum(em))*vec3(1.5,.75,.38),smoothstep(.95,.35,r)*.75)*(hot*(.12+1.5*va)+.05+1.2*smoothstep(.05,.0,abs(r-.94)));}alb=vec3(.02);md=RAW;}
else if(vM==6){ // car paint, with panel gaps, glass and trim from drawn maps
 vec3 n=normalize(vNo);vec2 us=vec2((vO.z+2.5)/5.,vO.y/1.25),ut=vec2((vO.z+2.5)/5.,(vO.x+1.1)/2.2);float sd=smoothstep(.55,.62,abs(n.x));vec4 a=mix(texture(uCarTop,ut),texture(uCarSide,us),sd);float rec=vE.x,cab=vE.y;
 float gl=a.g*step(.5,cab)*step(rec,.5),gr=a.r,tr=max(a.b,smoothstep(.4,.6,rec));vec4 fk=nz(vO.xz*9.+vO.y*7.);
 alb=vec3(.070,.092,.112)*S.y;me=.82;ro=.34+.05*fk.w;md=COAT;alb=mix(alb,vec3(.004),gl);me=mix(me,0.,gl);
 if(tr>.5&&gl<.5){alb=vec3(.016)*(.7+.6*fk.g);me=.2;ro=.42;md=STD;}if(vO.y<.3||n.y<-.75){alb=vec3(.012);me=.1;ro=.5;md=STD;}
 alb*=1.-.92*gr;if(gr>.45){md=STD;ro=.7;me=0.;}
 if(a.a<.5&&gl<.5&&md==COAT)alb=mix(vec3(.55,.60,.62),alb,smoothstep(.2,.5,a.a));
 if(uDrops>0.&&rec<.5){vec3 ax=abs(n);float fl=uRain.y;vec2 p=ax.y>.5?vec2(vO.x,vO.z+fl*.0):ax.x>.5?vec2(vO.z,vO.y):vec2(vO.x,vO.y);float K=46.,e=.02;
  #define BD(q) (beads((q)*K,.72)/K+.5*beads((q)*K*2.7+3.,.6)/K/2.7)
  vec2 e2=vec2(e/K,0);float h0=BD(p);vec2 g=vec2(BD(p+e2.xy)-h0,BD(p+e2.yx)-h0)/e2.x*uDrops*smoothstep(.004,.0008,px)*(1.-smoothstep(.02,.2,rec));vec3 T=ax.y>.5?vec3(1,0,0):ax.x>.5?vec3(0,0,1):vec3(1,0,0),B=ax.y>.5?vec3(0,0,1):vec3(0,1,0);vec3 dn=T*g.x+B*g.y;vec3 sgn=normalize(vN);N=normalize(N-.75*(dn-n*dot(dn,n)));if(h0>0.&&md==STD){md=COAT;}}
}
else if(vM==7){md=COAT;alb=vec3(.004);me=0.;ro=.1;}
else if(vM==19){md=COAT;}
else if(vM==8){ // glass tower: pale floor edges, coated glass that mirrors the sky, a few lit rooms. uv in metres
 vec2 q=vT;float ty=h11(S.x*31.+.7),fh=4.2,bw=mix(2.8,5.6,step(.6,ty)),sw=mix(.17,.34,step(.45,ty));vec2 id=floor(q/vec2(bw,fh)),f=fract(q/vec2(bw,fh));float aa=fwidth(q.y)/fh,ax=fwidth(q.x)/bw;
 float sl=smoothstep(sw+aa,sw-aa,f.y);sl=mix(sl,sw,sat(aa*1.5-.4));float mu=smoothstep(.05+ax,.05-ax,min(f.x,1.-f.x))*sat(1.2-ax*2.);float tech=smoothstep(.5,.0,abs(mod(id.y,24.)-22.5)-1.);tech*=sat(1.5-aa);
 vec3 clad=mix(vec3(.66,.60,.52),vec3(.30,.23,.17),step(.7,h11(S.x*57.)));clad*=.8+.3*nz(q*.02+S.x).r;float solid=max(max(sl,mu*.8),tech*.9);
 vec3 tint=mix(vec3(.26,.36,.44),vec3(.44,.37,.28),smoothstep(.55,.75,h11(S.x*19.+3.)));float ind=h12(id+S.x*33.),lit=step(1.-.055*S.w,h12(vec2(floor(id.x/(2.+floor(3.*h11(id.y+S.x)))),id.y)+S.x*77.));lit=mix(lit,.055*S.w,sat(aa*1.6-.3));
 vec3 wc=mix(vec3(1.,.60,.26),vec3(1.,.80,.52),ind);em=wc*lit*(.3+.7*ind)*(1.-solid)*.62*S.z;em+=vec3(1.,.72,.42)*step(.965,h12(vec2(id.y,S.x*9.)))*sl*1.6*S.z;
 alb=mix(tint*(.75+.4*h12(id+5.)),clad,solid);me=1.-solid;ro=mix(.035+.05*h12(id+2.),.5,solid);vec2 tl=(h22(id+S.x)-.5)*.022*(1.-solid)*sat(1.3-aa);N=normalize(N+vec3(tl.x,tl.y,tl.x));}
else if(vM==9){ // distant block: windows as a pattern. uv in metres
 vec2 q=vE.w>.5?vT*S.yw:vT,c=vec2(4.,3.2);vec2 id=floor(q/c),f=fract(q/c);float ay=fwidth(q.y)/c.y,ax=fwidth(q.x)/c.x;float w=smoothstep(.18-ax,.18+ax,f.x)*smoothstep(.82+ax,.82-ax,f.x)*smoothstep(.25-ay,.25+ay,f.y)*smoothstep(.8+ay,.8-ay,f.y);w=mix(w,.35,sat(max(ax,ay)-.4));float r=h12(id+S.x*71.),row=h12(vec2(floor(id.x/6.),id.y)+S.x*13.);float l=step(.86-.1*step(.8,row),r);vec3 wc=mix(vec3(1.,.55,.24),vec3(1.,.82,.58),h12(id+8.));if(r>.985)wc=vec3(.5,.85,1.);em=wc*w*l*2.6*S.z;vec4 a=nz(q*.012+S.x);alb=mix(vec3(.07,.08,.085),vec3(.12,.11,.10),h11(S.x*9.))*(.5+.9*a.r)*(1.-.6*w);ro=mix(.8,.12,w);}
else if(vM==10){md=LEAF;float r=h11(floor(vS.x*977.)+floor(vE.w*255.));alb*=.6+.9*r;alb.r*=.8+.9*vS.w;vec2 q=vT*2.-1.;float s=length(q*vec2(1.7-.7*q.y,1.));if(s>1.)discard;alb*=.75+.5*(1.-s);ro=.5;N=normalize(N+V*.2);}
else if(vM==13){float r=nz(vec2(vO.x*.35+vO.z*.02,vO.z*2.1)).r,g=nz(vec2(vO.x*1.5,vO.z*14.)).g;alb=mix(vec3(.055,.018,.009),vec3(.17,.062,.026),smoothstep(.3,.7,r))*(.45+.9*g);float pl=smoothstep(.012,.004,abs(fract(vO.z/.21)-.5)-.488)*0.;ro=.16+.25*g;md=COAT;me=0.;float w=nz(vO.xz*.8).b;ro=mix(ro,.05,smoothstep(.62,.7,w)*uWet);}
else if(vM==14){vec4 a=nz(vP.xz*.045),b=nz(vP.xz*.6);float pud=smoothstep(.40,.56,a.r*.7+b.r*.3);vec2 tl=abs(fract(vP.xz/3.)-.5);float seam=smoothstep(.494,.498,max(tl.x,tl.y));alb=vec3(.06,.064,.068)*(.5+.8*b.g)*(1.-.5*pud)*(1.-.6*seam);if(vE.w>.5){float s=step(.5,fract((vP.x+vP.z)*.9));alb=mix(alb,mix(vec3(.02),vec3(.75,.42,.03),s)*(.4+.6*b.g),.85);}ro=mix(.34,.03,pud);vec2 r=ripples(vP.xz)*.035*pud*uRain.x+(b.rg-.5)*mix(.06,.004,pud);N=normalize(vec3(-r.x,1.,-r.y));md=PLANAR;me=0.;}
else if(vM==15){md=PLANAR;vec2 p=vP.xz;float t=uTime;float D=length(uEye-vP);vec2 s=(nz(p*.021+t*vec2(.011,.006)).rg-.5)*.32+(nz(p.yx*.075-t*vec2(.017,.012)).rg-.5)*.30+(nz(p*.31+t*vec2(.03,-.04)).rg-.5)*.20*exp(-D*.012);s+=ripples(p*.8)*.05*uRain.x*exp(-D*.03);N=normalize(vec3(-s.x,1.6,-s.y));alb=vec3(.004,.010,.012);ro=.04;me=0.;}
else if(vM==11){md=COAT;me=0.;int k=int(vE.z*10.+.5);
 if(k==1){float a=atan(vO.z,vO.x),y=vO.y;float w=0.;w=max(w,step(.0625,y)*step(y,.066));w=max(w,step(.012,y)*step(y,.0145));float s=fract(a*8./6.2832);w=max(w,step(abs(y-.040-.0095*sin(a*16.)),.0016));w=max(w,step(length(vec2((s-.5)*.055,y-.040)),.0065)*step(.0035,length(vec2((s-.5)*.055,y-.040))));alb=mix(alb,vec3(.03,.075,.26),w*step(.5,vE.w));}
 if(k==2){vec2 p=vO.xz;float r=length(p);float o=0.;for(int i=0;i<16;i++){vec2 c=(h22(vec2(float(i),3.))-.5)*.15;float R=.003+.009*h11(float(i)*3.7);o=max(o,smoothstep(R,R*.8,length(p-c))*(.5+.5*smoothstep(R*.6,R,length(p-c))));}alb=mix(vec3(.30,.105,.018),vec3(.62,.30,.05),o)*(.7+.5*nz(p*6.).r);float A=S.y;vec2 g=vec2(0);if(A>0.){float w=(r-S.w)*190.;g=p/(r+1e-4)*cos(w)*exp(-w*w*.02)*A;}g+=(nz(p*5.+uTime*.03).rg-.5)*.05;N=normalize(vec3(-g.x,1.,-g.y));ro=.03;}}
else if(vM==20){md=COAT;me=0.;vec3 n=normalize(vNo);float a=length(n.xy),th=atan(n.y,n.x);float pu=mix(.10,.62,S.y);vec2 q=n.xy/vec2(pu*.62,.62);float pup=smoothstep(1.06,.94,length(vec2(q.x*(1.+.5*q.y*q.y*(1.-S.y)),q.y*mix(.92,1.15,S.y))));float fib=nz(vec2(th*1.2,a*.35)).g*.6+nz(vec2(th*3.,a*.9)).g*.4;vec3 ir=mix(vec3(.20,.34,.05),vec3(.62,.40,.05),smoothstep(.72,.30,a))*(.10+2.0*fib*fib)*smoothstep(1.,.84,a)*mix(1.35,.55,smoothstep(-.5,.7,n.y));alb=mix(ir,vec3(.002),pup);alb*=step(0.,n.z);em=alb*S.z*.5;ro=.03;}
else if(vM==12){md=FURM;}
else{vec4 b=tri(vO*1.3+S.x,N);alb*=.8+.4*b.g;if(vE.z>0.)em=vC*vC*vE.z*10.*S.z;}
if(uWet>0.&&up>.75&&md==STD&&vM!=4&&vM!=3){vec2 r=ripples(vP.xz)*.05*uRain.x*smoothstep(.05,.01,px);float w=uWet*smoothstep(.35,.55,nz(vP.xz*.11).r+.12);ro=mix(ro,.09,w);alb*=1.-.45*w;N=normalize(N+vec3(-r.x,0.,-r.y)*w);}
g0=vec4(sqrt(sat(alb)),(md+.5)/8.);g1=vec4(N,ro);g2=vec4(min(em,vec3(200.)),me);}
