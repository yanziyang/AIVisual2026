// All shaders. One big material shader draws every solid thing; water, lit air, dust and the lens have their own.
const G_NOISE = `float h1(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}vec2 h2(vec2 p){return vec2(h1(p),h1(p+71.7));}
float pn(vec2 p,vec2 m){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
#define L(o) h1(mod(i+o,m)+m*3.)
 return mix(mix(L(vec2(0)),L(vec2(1,0)),f.x),mix(L(vec2(0,1)),L(vec2(1)),f.x),f.y);}
float pf(vec2 p,vec2 m,int o){float s=0.,a=.5,n=0.;for(int i=0;i<o;i++){s+=a*pn(p*m,m);n+=a;a*=.5;m*=2.;}return s/n;}
vec3 wor(vec2 p,vec2 m){p*=m;vec2 i=floor(p),f=fract(p);float a=9.,b=9.,id=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 g=vec2(x,y),c=mod(i+g,m),o=h2(c+m);float d=length(g+o-f);if(d<a){b=a;a=d;id=h1(c+9.);}else b=min(b,d);}return vec3(a,b-a,id);}`;
const F_TEX1 = `in vec2 uv;out vec4 o;` + G_NOISE + `void main(){vec2 w=uv+.045*(vec2(pf(uv,vec2(5),4),pf(uv+.37,vec2(5),4))-.5);vec3 a=wor(w,vec2(7)),b=wor(w+.3,vec2(17));float cr=min(a.y*1.0,b.y*.9+.10+.5*smoothstep(.45,.6,pf(uv+.1,vec2(3),3)));o=vec4(clamp((pf(uv,vec2(6),7)-.5)*1.9+.5,0.,1.),wor(uv,vec2(14)).x,smoothstep(0.,.09,cr),clamp((pf(uv,vec2(56),4)-.5)*1.8+.5,0.,1.));}`;
const F_TEX2 = `in vec2 uv;out vec4 o;` + G_NOISE + `void main(){float w=pf(uv,vec2(2,5),3);float g=pn(vec2(uv.x*6.,uv.y*70.+w*18.),vec2(6,88))*.5+pf(uv+vec2(0,w*.1),vec2(10,190),3)*.5;float s=pf(uv+vec2(.02*pf(uv,vec2(8),2),0),vec2(46,3),4);float fi=pow(pn(uv*vec2(500,9),vec2(500,9)),6.)+pow(pn(uv.yx*vec2(420,7)+.5,vec2(420,7)),7.);o=vec4(g,clamp((s-.5)*2.+.5,0.,1.),fi,clamp((pf(uv+.61,vec2(5),7)-.5)*1.9+.5,0.,1.));}`;
const G_COM = `
#define PI 3.14159265
uniform vec3 uCam,uSun,uSunC,uZen,uHor,uGnd;uniform float uT,uExp;uniform vec3 uDay;uniform vec4 uLampK;uniform sampler2DShadow uSh;uniform mat4 uShM;uniform float uShT;uniform highp sampler3D uA0,uA1,uB0,uB1,uV;uniform vec3 uG0,uG1;uniform vec4 uWat;
float ign(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
vec3 lin(vec3 c){return mix(c/12.92,pow((c+.055)/1.055,vec3(2.4)),step(.04045,c));}
float lum(vec3 c){return dot(c,vec3(.3,.6,.1));}
float shade(vec3 p){vec4 q=uShM*vec4(p,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c,vec3(.001)))||any(greaterThan(c,vec3(.999))))return 1.;float s=0.;for(int i=0;i<4;i++)s+=texture(uSh,c+vec3((vec2(i&1,i>>1)-.5)*uShT*1.1,0.));return s*.25;}
float shade1(vec3 p){vec4 q=uShM*vec4(p,1.);vec3 c=q.xyz*.5+.5;if(any(lessThan(c,vec3(.001)))||any(greaterThan(c,vec3(.999))))return 1.;return texture(uSh,c);}
// lamps light up one after the other along uLampK.yz from the front at uLampK.w
float lampAt(vec3 p){return uLampK.x*(uLampK.y==0.&&uLampK.z==0.?1.:smoothstep(0.,1.4,uLampK.w-dot(p.xz,uLampK.yz)));}
vec3 gcoord(vec3 p){return clamp((p-uG0)/(uG1-uG0),0.,1.)*(1.-1./vec3(textureSize(uA0,0)))+.5/vec3(textureSize(uA0,0));}
vec3 sky(vec3 d){vec3 c=d.y>0.?mix(uHor,uZen,pow(d.y,.55)):mix(uHor,uGnd,min(1.,-d.y*6.));float s=max(0.,dot(d,uSun));return c+uSunC*(.05*pow(s,24.)+.25*pow(s,400.));}
`;
// soft wind; heavy cloth (curtain) moves more towards its lower end
const G_WIND = `vec3 wind(vec3 p,float s,float m){if(s<=0.)return p;vec3 a=vec3(sin(uT*1.7+p.x*1.3+p.y*.7)+.5*sin(uT*3.9+p.z*2.7+p.y*3.),.35*sin(uT*2.3+p.x*2.1),sin(uT*1.3+p.z*1.1+2.)+.5*sin(uT*4.3+p.x*3.1));if(m>22.5&&m<23.5){float k=s*s;return p+uWind.xyz*k*(1.+.35*sin(uT*2.1-p.y*2.2+p.z*1.6)+.16*sin(uT*4.6-p.y*5.+p.z*5.));}return p+a*s*uWind.w;}`;
const V_MAIN = `layout(location=0)in vec3 aP;layout(location=1)in vec4 aN;layout(location=2)in vec2 aU;layout(location=3)in vec4 aC;layout(location=4)in vec4 aE;layout(location=5)in vec4 aLa;layout(location=6)in vec4 aLb;layout(location=7)in vec4 aDa;layout(location=8)in vec4 aDb;
uniform mat4 uVP;uniform float uT;uniform vec4 uWind;invariant gl_Position;
#ifdef RIG
uniform mat4 uB[64];
#endif
out vec3 vP,vN,vL;out vec2 vU;out vec4 vC,vE;flat out int vM;
#ifndef RIG
out vec3 vLa,vLb,vDa,vDb;
#endif
` + G_WIND + `void main(){float m=floor(aN.w*127.+.5);vec3 p=aP;vN=aN.xyz;vL=aP;
#ifdef RIG
mat4 B=uB[int(aE.w*255.+.5)];p=(B*vec4(p,1.)).xyz;vN=mat3(B)*vN;
#else
p=wind(p,aE.x,m);vLa=aLa.rgb;vLb=aLb.rgb;vDa=aDa.xyz;vDb=aDb.xyz;
#endif
vP=p;vU=aU;vC=aC;vE=aE;vM=int(m);gl_Position=uVP*vec4(p,1.);}`;
const F_DEPTH = `in vec3 vP;in vec2 vU;flat in int vM;uniform vec3 uCam,uFwd;out vec4 o;void main(){o=vec4(dot(vP-uCam,uFwd));}`, F_NONE = `void main(){}`;
const F_MAIN = `in vec3 vP,vN,vL;in vec2 vU;in vec4 vC,vE;flat in int vM;
#ifndef RIG
in vec3 vLa,vLb,vDa,vDb;
#endif
layout(location=0)out vec4 o;` + G_COM + `
uniform sampler2D uN1,uN2,uSign,uDep,uRefl;uniform samplerCube uEnv;uniform vec4 uEnvL;uniform vec3 uBandA,uBandB;uniform float uBandY,uClip,uDust;uniform vec4 uScr;uniform vec3 uFwd,uR,uUp;uniform float uWet;uniform vec4 uEye;uniform vec4 uTorch,uTorchD;
struct S{vec3 a;float r,m,h,t;vec3 e;float cc;};
vec4 T1(vec2 u){return texture(uN1,u);}vec4 T2(vec2 u){return texture(uN2,u);}
vec3 ramp(vec3 a,vec3 b,vec3 c,float t){return t<.5?mix(a,b,t*2.):mix(b,c,t*2.-1.);}
float gFw=0.;
void brick(inout S s,vec2 u){float far=smoothstep(.003,.009,gFw);vec2 b=vec2(.25,.078);float row=floor(u.y/b.y);u.x+=.125*mod(row,2.);vec2 id=vec2(floor(u.x/b.x),row),f=fract(u/b)*b;float n=T1(u*.9).a;vec2 e=min(f,b-f);float k=smoothstep(.004,.011,min(e.x,e.y)-.004*(n-.4));k=mix(k,.8,far);float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5);h=mix(h,.5,far*.8);s.a=mix(vec3(.36,.33,.28)*(.7+.5*n),mix(vec3(.30,.085,.045),vec3(.42,.17,.09),h)*(.55+.8*n),k);s.h=(k*.008+n*.004)*(1.-far);s.r=.92;}
void plaster(inout S s,vec2 u,vec3 c,float w){vec4 a=T1(u*.31),b=T1(u*1.3);float cr=mix(1.,a.b,smoothstep(.35,.6,T2(u*.17).a)*w);s.a=c*(.62+.5*a.r+.22*(b.a-.5))*mix(.42,1.,cr);s.h=(cr-1.)*.004+b.a*.0018+a.r*.004;s.r=.93;}
// chipped paint: returns how much paint is left (0..1), raises curled edges
float chips(inout S s,float f,float thr,float ed){float k=f-thr,fk=min(fwidth(f),.08)*.8,p=smoothstep(-fk,ed+fk,k);s.h+=p*.0010+.0018*exp(-pow((k-ed*1.4)/(ed*2.2),2.))*step(0.,k);return p;}
void wallM(inout S s,vec2 u,vec3 P){float w=vC.a,y=P.y;vec4 a=T1(u*.21+vE.z),b=T2(u*.57+vE.z*3.),c=T1(u*2.1);float f=a.r*.52+b.a*.36+c.a*.12;float fl=uWat.w>0.?uWat.x:0.;float damp=exp(-max(0.,y-fl)*1.6);float thr=.30+(w-.5)*.42+damp*.10+.07*smoothstep(.5,.9,b.g)*smoothstep(fl+2.,fl+6.,y);
 plaster(s,u,vec3(.50,.43,.33),1.);float deep=thr-.150-f,fd=min(fwidth(f),.08)*.8;if(deep>-fd){S q=s;brick(q,u);float k=smoothstep(-fd,.012+fd,deep);s.a=mix(s.a*.75,q.a,k);s.h=mix(s.h,q.h-.018*(1.-smoothstep(.0025,.0055,gFw)),k);}
 float line=uBandY+.004*(c.a-.5);vec3 pc=mix(uBandA,uBandB,smoothstep(line-.003,line+.003,y));pc=mix(pc,uBandA*.35,smoothstep(.030,.026,abs(y-uBandY-.03))*.8);pc*=.80+.35*a.r+.12*(c.a-.5);S q=s;float p=chips(s,f,thr,.006);float cr=T1(u*.83+.4).b;pc*=mix(.55,1.,mix(1.,cr,.55*smoothstep(.09,.0,f-thr)));s.a=mix(s.a,pc*(1.+.25*exp(-pow((f-thr-.012)/.012,2.))),p);s.r=mix(s.r,.62+.2*c.a,p);
 float st=T2(vec2(u.x*.31,u.y*.045)+vE.z).g,st2=T2(vec2(u.x*.9,u.y*.09)).g;float g=smoothstep(.52,.86,st)*.6+smoothstep(.6,.9,st2)*.35;s.a*=mix(vec3(1),vec3(.44,.36,.25),clamp(g*(.35+w),0.,.85)*smoothstep(.40,.72,T1(vec2(u.x*.13+vE.z,.3)).r+.12*b.a));s.a=mix(s.a,vec3(.035,.045,.022),clamp(damp*1.25-.25+.8*(a.r-.55),0.,.78)*smoothstep(.25,.6,b.a+damp*.3));}
void wood(inout S s,vec2 u,vec3 c,float w){float g=T2(u*vec2(.35,.9)+vE.z).r,g2=T2(u*vec2(1.1,3.1)+.3).r,n=T1(u*.7+vE.z).r;s.a=c*(.42+.75*g)*(.7+.5*g2);s.h=(g*.6+g2*.4)*.0016;s.r=mix(.42,.86,w);float d=smoothstep(.35,.75,n+w*.35-.15);s.a=mix(s.a,vec3(dot(s.a,vec3(.4)))*vec3(1.15,1.05,.9)+.035,d*w*.75);s.r=mix(s.r,.95,d*w);}
void rust(inout S s,vec2 u,float k){vec4 a=T1(u*1.7),b=T1(u*6.);vec3 r=ramp(vec3(.055,.022,.012),vec3(.24,.085,.03),vec3(.42,.19,.075),clamp(a.r*.8+b.a*.4-.1,0.,1.));s.a=mix(s.a,r,k);s.r=mix(s.r,.95,k);s.m=mix(s.m,0.,k);s.h+=k*(b.a*.0016-.0008);}
void surf(inout S s,vec2 u,vec3 N){vec3 c=lin(vC.rgb);float w=vC.a,sd=vE.z;s.a=c;s.r=.8;s.m=0.;s.h=0.;s.t=0.;s.e=vec3(0);s.cc=0.;
 switch(vM){
 case 1:wallM(s,u,vP);break;
 case 2:{vec4 a=T1(u*.27+sd),b=T1(u*1.7),q=T2(u*.4);float cr=mix(1.,a.b,smoothstep(.45,.65,q.a));s.a=c*(.55+.55*a.r+.25*(b.a-.5))*mix(.4,1.,cr);s.a*=1.-.35*smoothstep(.35,.1,b.g)*step(.55,q.a);s.h=(cr-1.)*.005+b.a*.003-.004*smoothstep(.3,.1,b.g);s.r=.88;s.a*=mix(vec3(1),vec3(.45,.38,.28),smoothstep(.55,.9,T2(vec2(u.x*.4,u.y*.07)).g)*.7);break;}
 case 3:wood(s,u,c,w);break;
 case 4:{float W=.09;float row=floor(u.y/W);float off=fract(sin(row*17.3)*431.7);vec2 q=vec2(u.x+off*2.,u.y);float col=floor(q.x/1.3);float id=fract(sin(dot(vec2(row,col),vec2(12.9,78.2)))*43758.5);wood(s,q+id*7.,c*(.62+.65*id),w);float gx=min(fract(q.x/1.3),1.-fract(q.x/1.3))*1.3,gy=min(fract(u.y/W),1.-fract(u.y/W))*W;float g=smoothstep(.0008,.0032,min(gx,gy));s.a*=mix(.12,1.,g);s.h+=(g-1.)*.003+id*.0016;s.r=mix(.45,.9,w*T1(u*.4).r*1.4);break;}
 case 5:{float f=T1(u*.9+sd).r*.6+T2(u*2.3+sd).a*.4;s.a=c*(.75+.4*T1(u*.4).r);s.r=.45;s.m=0.;float p=chips(s,f,.22+w*.36,.008);rust(s,u,1.-p);s.a*=mix(vec3(1),vec3(.5,.3,.18),p*smoothstep(.55,.85,T2(vec2(u.x*2.,u.y*.3)).g)*w);break;}
 case 6:case 30:{float f=T1(u*2.7+sd).r*.6+T1(u*9.).a*.4;s.a=c;s.m=1.;s.r=.18+.30*w+.16*(f-.5);float t=smoothstep(.72-.42*w,.92-.38*w,f);s.a=mix(s.a,vec3(.075,.055,.03),t*.85);s.m=1.-t*.7;s.r=mix(s.r,.8,t);float v=smoothstep(.62,.8,T2(u*1.9+sd).a+w*.18-.1);s.a=mix(s.a,vec3(.12,.24,.18),v*w*.7);s.m*=1.-v*w*.7;break;}
 case 7:{float f=T2(u*6.).b;s.a=c*(.55+.7*T1(u*.8+sd).r)*(.85+.2*sin(u.x*1800.)*sin(u.y*1800.)*0.+.25*f);s.r=.97;s.h=f*.0008;break;}
 case 8:{vec4 a=T1(u*1.1+sd),b=T1(u*7.+sd);float cr=T1(u*3.3+sd).b;s.a=c*(.5+.6*a.r)*mix(.5,1.,mix(1.,cr,w*.8));float wr=smoothstep(.55,.8,a.r*.6+b.a*.4+w*.15);s.a=mix(s.a,c*1.6+.05,wr*.45*w);s.r=.42+.35*wr+.2*w*.5;s.h=(cr-1.)*.0012*w+b.g*.0005;break;}
 case 9:{float v=abs(vU.x-.5)*2.;s.a=c*mix(vec3(1),vec3(1.25,1.05,.6),w*.4)*(.72+.4*T1(vU*.6+sd).r)*mix(1.18,1.,smoothstep(0.,.08,v));s.r=.42+.25*sd;s.t=1.;break;}
 case 10:{vec4 a=T1(u*vec2(2.2,.45)+sd);s.a=c*(.35+.9*a.r)*mix(.45,1.,a.b);s.h=a.b*.006+a.r*.006;s.r=.95;float m=smoothstep(.5,.7,T1(u*.9).r)*smoothstep(-.2,.8,N.y+.35);s.a=mix(s.a,vec3(.09,.14,.03),m*.7);break;}
 case 11:{s.a=c*.9;s.r=.16;s.cc=1.;float f=T1(u*.55+sd).r*.6+T2(u*1.4+sd).a*.4;float p=chips(s,f,.30,.006);rust(s,u,1.-p);s.cc*=p;float d=clamp(.30+.75*N.y,0.,1.)*smoothstep(.25,.7,T1(u*.8).r+.25)+.35*smoothstep(.5,.8,T2(vec2(u.x*.6,u.y*.2)).g);d+=.9*smoothstep(.62,.40,vP.y+.12*T1(u*.7).r)*step(.01,uWat.w);d=clamp(d,0.,.93);vec3 du=mix(vec3(.25,.21,.14),vec3(.10,.12,.05),smoothstep(.4,.7,T2(u*.7).a));s.a=mix(s.a,du*(.7+.5*T1(u*3.).a),d*.88);s.r=mix(s.r,.93,d);s.cc*=1.-d*.92;break;}
 case 12:{s.a=c*(.7+.6*T1(u*2.).r);s.a=mix(s.a,vec3(.20,.17,.12),.45*w*T1(u*.9+.2).r);s.r=.85;break;}
 case 13:{float Z=.55;vec2 q=u/Z,id=floor(q),f=fract(q);float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5),ck=mod(id.x+id.y,2.);vec4 a=T1(u*.33+h*3.),b=T1(u*.12+sd);float ve=smoothstep(.25,.0,abs(a.r-.5))*.25+(1.-T1(u*.45+h).b)*.4;vec3 t=mix(c,vec3(.10,.16,.145),ck);s.a=t*(.8+.25*h)*(1.-ve*(ck>.5?-.9:.5));vec2 e=min(f,1.-f)*Z;float g=smoothstep(.001,.005,min(e.x,e.y)-.002*(T1(u*3.).a-.5));float brk=T1(u*.41+h*5.).b;brk=mix(1.,brk,step(.55,h));s.h=(g-1.)*.0025+(brk-1.)*.003+h*.0010;s.a*=mix(.3,1.,g)*mix(.35,1.,brk);s.r=.24+.25*a.r;
   float d=smoothstep(.22,.62,b.r*.55+T2(u*.29).a*.45+.13*(uDust-.5)*2.);d=max(d*.92,1.-g);vec3 du=vec3(.36,.30,.215)*(.62+.6*T1(u*1.6).a);s.a=mix(s.a,du,d*.86);s.r=mix(s.r,.95,d);s.h+=d*.0016*T1(u*4.).a;float pu=smoothstep(.70-.2*uWet,.74-.2*uWet,T1(u*.075+.31).r+.10*(T2(u*.35).a-.5))*step(.7,N.y);s.a=mix(s.a,s.a*.35,pu);s.r=mix(s.r,.035,pu);s.h*=1.-pu;break;}
 case 14:{float f=T1(u*2.+sd).r;s.a=c*(.62+.5*f)*(1.-.35*smoothstep(.3,.12,abs(fract(u.y*42.)-.5))*step(.35,sd)*step(.1,fract(u.y*3.+.2)));s.r=.95;s.t=.25;break;}
 case 15:s.a=c*.5;s.r=.3;s.e=c*vE.y*lampAt(vP)*28.;break;
 case 16:{float f=T1(vL.xy*3.1+vL.z*2.3+sd).r*.55+T2(vL.zy*4.7+vL.x*3.).a*.45;s.a=c*(.86+.25*T1(vL.xy*1.7).r);s.r=.26;s.cc=.8;float p=chips(s,f,.14+w*.36,.007);S q=s;q.a=vec3(.42,.40,.36);q.m=.5;q.r=.5;float in1=smoothstep(.0,-.05,f-(.14+w*.36));s.a=mix(mix(q.a,s.a,p),s.a*0.+vec3(.0),0.);s.m=mix(.4,0.,p);rust(s,vL.xy*2.+vL.z,in1);s.cc*=p;s.r=mix(.6,s.r,p);float d=smoothstep(.45,.75,T1(vL.zx*2.3+vL.y).r)*.5+.55*smoothstep(.3,1.,N.y)*.7;s.a=mix(s.a,vec3(.20,.165,.11),d*uDust*.7);s.r=mix(s.r,.9,d*uDust*.8);s.cc*=1.-d*uDust*.8;break;}
 case 17:{vec2 q=u/.62;vec2 f=abs(fract(q)-.5);float fan=0.;for(int i=0;i<4;i++){float r=.12+.1*float(i);fan=max(fan,smoothstep(.014,.006,abs(length(vec2(f.x,fract(q.y)))-r)));}float dia=smoothstep(.02,.008,abs(f.x+f.y-.5));vec3 p=mix(c,vec3(.55,.38,.13),max(fan,dia)*.85);float n=T1(u*.35+sd).r,k=T2(u*.8).a;s.a=p*(.45+.55*n)*(.8+.4*T1(u*18.).a);float d=smoothstep(.35,.75,k*.6+n*.4+w*.2);s.a=mix(s.a,vec3(.25,.205,.145),d*.72);s.r=.98;s.h=T1(u*11.).a*.003;break;}
 case 18:{vec2 q=vec2(vU.x/.42,vU.y/.6);vec2 f=vec2(abs(fract(q.x)-.5),fract(q.y+.5*mod(floor(q.x*1.),1.)));float fan=0.;for(int i=0;i<5;i++)fan=max(fan,smoothstep(.016,.007,abs(length(vec2(f.x*1.2,f.y-.05))-.12-.1*float(i))));fan*=step(.05,f.y);float st=smoothstep(.02,.012,abs(f.x-.47));vec3 pa=mix(c,vec3(.62,.44,.17),max(fan,st)*.8)*(.72+.45*T1(u*.3).r);vec4 a=T1(u*vec2(.35,.17)+sd),b=T2(u*.5+sd);float f2=a.r*.6+b.a*.4;S z=s;plaster(s,u,vec3(.47,.40,.30),1.);float p=chips(s,f2,.24+w*.36,.012);s.a=mix(s.a,pa*(1.+.3*exp(-pow((f2-(.24+w*.36)-.02)/.02,2.))),p);s.a*=mix(vec3(1),vec3(.42,.34,.22),smoothstep(.5,.85,T2(vec2(u.x*.3,u.y*.05)+sd).g)*.75);s.r=.88;break;}
 case 20:{vec4 t=texture(uSign,vU);s.a=lin(t.rgb)*c;float n=T1(vP.xy*1.7+vP.z).r;s.a*=mix(1.,.45+.75*n,w);s.r=mix(.4,.9,w);s.a=mix(s.a,vec3(.27,.23,.16),w*.3*T2(vP.xz*.9+vP.y).a);s.e=s.a*vE.y*lampAt(vP)*9.;break;}
 case 21:plaster(s,u,c,w);break;
 case 22:brick(s,u);break;
 case 23:{float g=T2(vec2(u.x*1.4,u.y*.2)).g;s.a=c*(.72+.4*T1(u*.4).r)*(1.-.4*smoothstep(.5,.9,g)*smoothstep(.8,0.,vP.y));s.r=1.;s.t=.9;break;}
 case 24:{s.a=c*(.35+.9*T1(u*.5).r)*(.6+.7*T1(u*2.7).a);s.h=T1(u*2.7).a*.02;s.r=1.;break;}
 case 25:s.a=vec3(.05);s.r=.05;s.cc=2.5;s.e=vec3(1.,.72,.42)*lampAt(vP)*(.3+3.*pow(max(0.,sin(vP.x*91.+vP.y*77.+vP.z*83.+uT*.7)),18.));break;
 case 26:{float b=T1(vL.zy*9.+vL.x*4.).a;vec2 q=vL.zy*vec2(60.,90.);s.a=c*(.7+.5*b)*(.86+.14*sin(q.x+3.*sin(q.y)));s.r=.8;s.t=.2;s.h=b*.0004;break;}
 case 27:s.a=c*.6;s.r=vE.y>0.?.09:.7;s.cc=vE.y>0.?1.:0.;break;
 case 31:s.a=vec3(.02);s.r=.05;break;
 case 28:{float sl=smoothstep(.75,.45,N.y);vec2 us=vec2(vP.z+vP.x*.6,vP.y*.55);vec4 a=mix(T1(vP.xz*.045+sd),T1(us*.07+sd),sl),b=mix(T1(vP.xz*.29),T1(us*.33),sl);s.a=c*(.45+.8*a.r)*(.55+.8*b.r)*(1.-.5*sl*smoothstep(.35,.8,T2(vec2(vP.z*.09+vP.x*.05,vP.y*.012)).g))*mix(mix(.45,.85,sl),1.,a.b);s.h=a.r*.5+b.r*.08;s.r=.95;float m=smoothstep(.40,.80,N.y+1.1*(b.r-.5)+.5*(a.r-.5));s.a=mix(s.a,vec3(.09,.115,.035)*(.6+.8*b.r),m*.85);break;}
 case 29:{s.a=c*(.85+.2*T2(u*9.).b);s.r=.7;s.t=1.;s.h=T2(u*9.).b*.0002;break;}
 }
 if(uWat.w>0.&&vM!=9&&vM!=15){float wl=smoothstep(uWat.x+.14+.1*T1(vP.xz*.4+vP.y).r,uWat.x-.02,vP.y);s.a*=mix(vec3(1),vec3(.42,.45,.36),wl);s.r=mix(s.r,min(s.r,.28),wl);s.a=mix(s.a,vec3(.05,.075,.02),smoothstep(.55,.75,T1(vP.xz*.9+vP.y*.8).r)*wl*.7);}
}
vec3 bump(vec3 N,vec3 P,float H){vec3 a=dFdx(P),b=dFdy(P);float x=dFdx(H),y=dFdy(H),fw=length(a)+length(b),fk=clamp(.0085/fw-.45,0.,1.);x*=fk;y*=fk;vec3 r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1);return normalize(abs(d)*N-clamp(sign(d)*(x*r1+y*r2),-abs(d)*1.6,abs(d)*1.6));}
float ggx(float nh,float r){float a=r*r;a*=a;float d=nh*nh*(a-1.)+1.;return a/(PI*d*d);}
float vis(float nl,float nv,float r){float k=r*r*.5+.02;return .25/((nl*(1.-k)+k)*(nv*(1.-k)+k));}
vec2 dfg(float r,float nv){vec4 q=r*vec4(-1,-.0275,-.572,.022)+vec4(1,.0425,1.04,-.04);float a=min(q.x*q.x,exp2(-9.28*nv))*q.x+q.y;return vec2(-1.04,1.04)*a+q.zw;}
float caus(vec2 p,float b){vec2 a=p*.21,c=vec2(p.y,-p.x)*.17+.4;float x=textureLod(uN1,a+uT*vec2(.011,.007)+.02*sin(uT*.6+p.yx*1.3),1.+b).b,y=textureLod(uN1,c-uT*vec2(.009,.012)+.02*sin(uT*.5+p*1.1),1.+b).b;return pow(1.-min(x*.9+.1,y*.9+.1)*.96,1.9)*2.3+.20;}
void main(){
#ifdef MIRROR
 if(vP.y<uClip-(uWat.x>0.?.3:0.))discard;
#endif
 gFw=length(fwidth(vP));vec3 N=normalize(vN),V=normalize(uCam-vP);if(vM==23)N=normalize(cross(dFdx(vP),dFdy(vP)));bool thin=vM==9||vM==23||vM==14||vM==29||vM==26;if(thin&&dot(N,V)<0.)N=-N;vec3 Ng=N;S s;surf(s,vU,N);
#if !defined(MIRROR)&&!defined(CUBE)
 if(s.h!=0.)N=bump(N,vP,s.h);
#endif
 float nv=max(dot(N,V),.03);
 // bounced light: from the vertices for the set, from the grid for things that move
 vec3 La,Lb,da,db;
#ifdef RIG
 vec3 gc=gcoord(vP+Ng*.18);vec4 a0=texture(uA0,gc),b0=texture(uB0,gc);da=texture(uA1,gc).xyz;db=texture(uB1,gc).xyz;La=a0.rgb*max(0.,1.+1.9*dot(da,N));Lb=b0.rgb*max(0.,1.+1.9*dot(db,N));vec3 Lm=a0.rgb;
#else
 da=vDa;db=vDb;La=vLa*clamp((.45+dot(da,N))/max(.2,.45+dot(da,Ng)),.25,2.2);Lb=vLb*clamp((.45+dot(db,N))/max(.2,.45+dot(db,Ng)),.25,2.2);vec3 Lm=vLa*.6;
#endif
 La*=uDay;Lb*=lampAt(vP);float ao=1.;
#if !defined(MIRROR)&&!defined(CUBE)&&!defined(GLASSY)
 {vec2 px=gl_FragCoord.xy;float z=dot(vP-uCam,uFwd),ph=ign(px+uScr.z*5.588)*6.2832,R=.42;float rs=min(R/z*uScr.w,220.);float oc=0.;for(int i=0;i<7;i++){float t=(float(i)+fract(ph*1.7+uScr.z*.618))/7.;float an=ph+float(i)*2.399;vec2 q=px+vec2(cos(an),sin(an))*rs*t*t+.0;ivec2 iq=ivec2(clamp(q,vec2(0),uScr.xy-1.));float d=texelFetch(uDep,iq,0).x;vec2 nd=(vec2(iq)+.5-px)/uScr.w;/* offset on the view plane */vec3 base=(vP-uCam)/z;vec3 v=(base+uR*nd.x+uUp*nd.y)*d-(vP-uCam);float vv=dot(v,v);oc+=max(0.,dot(v,Ng)-.012-z*.0012)/(vv+.012)*smoothstep(R*R*2.2,0.,vv);}ao=clamp(1.-oc*.115,0.,1.);ao*=ao;}
#endif
 float nl=dot(N,uSun),sh=0.;vec3 sun=uSunC*uDay;vec3 ps=vP+Ng*(.012+.02*(1.-abs(nl)));if(nl>0.||s.t>0.)sh=shade(thin?vP+uSun*.02:ps);
 vec3 dif=La+Lb,spe=vec3(0);vec3 aoc=mix(vec3(ao),vec3(1),s.a*.6*(1.-ao));vec3 col=s.a*(1.-s.m)*dif*aoc;
 vec3 F0=mix(vec3(.04),s.a,s.m);float r=clamp(s.r,.045,1.);
#ifdef GLASSY
 ao=1.;
#endif
 if(sh>0.){float l=max(nl,0.);col+=s.a*(1.-s.m)/PI*sun*l*sh;vec3 H=normalize(uSun+V);float nh=max(dot(N,H),0.),vh=max(dot(V,H),0.);vec3 F=F0+(1.-F0)*pow(1.-vh,5.);if(l>0.)spe+=min(ggx(nh,max(r,.07))*vis(l,nv,r),60.)*F*sun*l*sh;if(s.cc>0.&&l>0.)spe+=min(ggx(nh,.09)*vis(l,nv,.09),90.)*(.04+.96*pow(1.-vh,5.))*sun*l*sh*min(s.cc,1.);
  if(s.t>0.){float bk=vM==23||vM==29?.55:.75;col+=s.a*(vM==9?vec3(1.25,1.3,.45):vec3(1.))*s.t*bk/PI*sun*max(-dot(N,uSun)*.75+.25,0.)*sh;}}
 if(s.t>0.)col+=s.a*s.t*.35*(La+Lb);
 // the moving lamp on Otto's chest and his eyes
 if(uTorch.w>0.){vec3 l=uTorch.xyz-vP;float d2=dot(l,l);l/=sqrt(d2);float cn=smoothstep(uTorchD.w,uTorchD.w+.25,dot(-l,uTorchD.xyz));float k=uTorch.w*cn/(d2+.03);col+=s.a*(1.-s.m)*k*max(dot(N,l),0.)*vec3(1.,.72,.38);spe+=k*2.*ggx(max(dot(N,normalize(l+V)),0.),max(r,.12))*.25*F0*vec3(1.,.72,.38)*max(dot(N,l),0.);}
 if(uWat.w>0.&&vP.y>uWat.x){vec3 L=vec3(-uSun.x,uSun.y,-uSun.z);float t=(vP.y-uWat.x)/L.y;vec3 Q=vP-L*t;float dn=max(dot(N,-L),0.);float ca=caus(Q.xz,min(t*1.2,5.));if(dn>0.&&shade1(Q+vec3(0,.02,0))>.0&&abs(Q.x)<11.9&&abs(Q.z)<8.9)col+=s.a*sun*dn*uWat.w*ca*shade(Q+vec3(0,.02,0))*aoc;col*=1.+uWat.z*(ca-.55)*exp(-t*.10)*step(.0,1.);}
 else if(uWat.w>0.)col*=.55+1.0*caus(vP.xz+uSun.xz*.3,.5);
#ifndef CUBE
 {vec3 R=reflect(-V,N);vec2 fg=dfg(r,nv);vec3 F=F0*fg.x+fg.y;float loc=clamp((lum(La+Lb)+.02)/uEnvL.x,.04,2.2);vec3 e=textureLod(uEnv,R,r*8.5).rgb*loc;float so=clamp(pow(nv+ao,exp2(-16.*r-1.))-1.+ao,0.,1.);vec3 en=e;
#ifndef MIRROR
 if(uScr.x>0.&&Ng.y>.9&&abs(vP.y-uClip)<.06&&vM!=9){float lod=r<.08?0.:clamp(1.+r*7.,0.,6.);vec2 q=gl_FragCoord.xy/uScr.xy;q.y=q.y;en=textureLod(uRefl,q+N.xz*.045*(1.-r),lod).rgb;so=mix(so,1.,.6);}
#endif
 spe+=en*F*so*smoothstep(1.0,.55,r*.75);if(s.cc>0.){float f=(.04+.96*pow(1.-nv,5.))*min(s.cc,3.);col*=1.-f*.3;spe+=textureLod(uEnv,R,1.6).rgb*loc*f*so;}}
#endif
 col+=spe+s.e;
#ifndef CUBE
 if(vM==31){vec3 q=refract(-V,N,.75);float lc=clamp((lum(La+Lb)+.02)/uEnvL.x,.1,2.5);col=textureLod(uEnv,q,1.5).rgb*lc*vec3(.93,.97,.96)+spe;}
#endif
#ifdef EYES
 if(vE.y>0.&&vM==27)col+=vec3(1.,.62,.2)*uEye.x*.65*vE.y;
#endif
#ifdef GLASSY
 {float n=T1(vU*.45+vE.z).r*.6+T2(vU*vec2(.8,.3)+vE.z).g*.4;float d=clamp(smoothstep(.75-.65*vC.a,1.15-.5*vC.a,n+.12)+.10,0.,1.);d=max(d,smoothstep(.85,1.,vC.a)*.92);float f=.04+.96*pow(1.-nv,5.);vec3 tr=lin(vC.rgb)*(.45+.6*n)/PI*sun*sh*max(abs(dot(N,uSun))*.6,.0)+lin(vC.rgb)*.35*(La+Lb);if(vC.a>.85)tr*=.35;vec3 R=reflect(-V,N);vec3 e=textureLod(uEnv,R,1.4).rgb*clamp((lum(La+Lb)+.02)/uEnvL.x,.04,2.2);float a=clamp(d*.75+f,0.,1.);o=vec4(tr*d+e*f+spe*.35,a);o.rgb=min(o.rgb,60.);return;}
#endif
 o=vec4(min(col,vec3(90.)),1.);}`;
// the outside: sky with clouds, painted behind everything
const F_SKY = `in vec2 uv;out vec4 o;uniform mat4 uIVP;uniform sampler2D uN1;uniform float uSea;` + G_COM + `
float cl(vec2 p){return texture(uN1,p).r*.62+texture(uN1,p*2.7+.3).r*.27+texture(uN1,p*7.+.1).a*.11;}
void main(){vec4 q=uIVP*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-uCam);vec3 c=sky(d);if(uSea>-900.&&d.y<-.0005){float t=(uSea-uCam.y)/d.y;vec3 p=uCam+d*t;vec2 a=p.xz;vec3 n=vec3(0,1,0);float at=1./(1.+t*.004);for(int i=0;i<4;i++){float f=.013*pow(2.6,float(i));vec2 w=vec2(uT*.35/(1.+float(i)),uT*.22);n.xz+=(vec2(texture(uN1,(a+w)*f).r,texture(uN1,(a.yx-w)*f+.4).r)-.5)*(.34+.05*float(i))*at;}n=normalize(n);float nv=max(dot(n,-d),.02),f=.02+.98*pow(1.-nv,5.);f=min(f,.75);vec3 r=reflect(d,n);r.y=abs(r.y)+.02;vec3 h=normalize(uSun-d);float g=ggxs(max(dot(n,h),0.));vec3 deep=mix(vec3(.010,.075,.115),vec3(.02,.17,.20),smoothstep(300.,30.,t));c=deep*(uZen*.5+uSunC*.06)+0.;c=mix(c,sky(normalize(r)),f)+uSunC*g*.05;float foam=smoothstep(.80,.92,texture(uN1,a*.031+uT*.002).r*.5+texture(uN1,a*.17).a*.5);c+=foam*.35*uHor*.5*smoothstep(900.,60.,t);c=mix(sky(normalize(vec3(d.x,.012,d.z))),c,exp(-t*.00042));}
 else{vec2 p=d.xz/(max(d.y,0.)+.09);float n=cl(p*.032+uT*.0004),m=cl((p+uSun.xz*.35)*.032+uT*.0004);float a=smoothstep(.50,.72,n)*smoothstep(.0,.13,d.y);float l=clamp(.62+(n-m)*3.2,0.,1.4);vec3 cc=mix(uZen*.55+uHor*.25,uSunC*.17+uHor*.35,l);c=mix(c,cc,a*.88);float s=dot(d,uSun);c+=uSunC*smoothstep(.99992,.99996,s)*12.*(1.-a)*step(0.,d.y);}
 o=vec4(min(c*uDay,vec3(120.)),1.);}`.replace('float cl(', 'float ggxs(float nh){float a=.0036;float k=nh*nh*(a-1.)+1.;return a/(3.14159*k*k);}\nfloat cl(');
const V_WATER = `out vec3 vP;uniform mat4 uVP;uniform vec4 uWat,uPool;void main(){vec2 q=vec2(gl_VertexID&1,gl_VertexID>>1);vP=vec3(mix(uPool.x,uPool.z,q.x),uWat.x,mix(uPool.y,uPool.w,q.y));gl_Position=uVP*vec4(vP,1.);}`;
const F_WATER = `in vec3 vP;out vec4 o;` + G_COM + `uniform sampler2D uN1,uCol,uDep,uRefl;uniform vec4 uScr;uniform vec3 uFwd;uniform vec4 uRing[24];uniform mat4 uVP;
void main(){float z=dot(vP-uCam,uFwd);ivec2 px=ivec2(gl_FragCoord.xy);if(texelFetch(uDep,px,0).x<z-.002)discard;vec2 p=vP.xz,g=vec2(0);float at=1./(1.+z*.09);
 g+=(vec2(texture(uN1,p*.23+uT*vec2(.012,.02)).r,texture(uN1,p.yx*.23+uT*vec2(.017,-.011)).r)-.5)*.050;g+=(vec2(texture(uN1,p*.71-uT*vec2(.03,.02)).r,texture(uN1,p.yx*.67+uT*vec2(.02,.035)).r)-.5)*.030*at;
 for(int i=0;i<24;i++){vec4 r=uRing[i];if(r.w==0.)continue;float a=uT-r.z;if(a<0.||a>6.)continue;vec2 d=p-r.xy;float l=length(d)+1e-4,w=l-a*.62;float e=exp(-w*w*22./(1.+a*.7))*r.w/(1.+a*1.6)*smoothstep(0.,.08,l);g+=d/l*cos(w*34./(1.+a*.35))*e;}
 vec3 n=normalize(vec3(-g.x,1.,-g.y)),V=normalize(uCam-vP);vec2 s=gl_FragCoord.xy/uScr.xy;float dz=texelFetch(uDep,px,0).x-z;vec2 rf=-g*.55*clamp(dz*1.5,0.,1.)/(1.+z*.25);float d2=texture(uDep,s+rf).x-z;if(d2<.0){rf=vec2(0);d2=dz;}float path=d2/max(dot(-V,uFwd),.1);vec3 gc=gcoord(vP+vec3(0,.4,0));vec3 amb=texture(uA0,gc).rgb*uDay+texture(uB0,gc).rgb*lampAt(vP);float sh=shade(vP+vec3(0,.01,0));vec3 sun=uSunC*uDay;
 vec3 tr=exp(-path*vec3(1.35,.62,.74));vec3 c=texture(uCol,s+rf).rgb*tr+(1.-tr)*vec3(.040,.115,.095)*(amb*2.4+sun*sh*.33);
 float f=.02+.98*pow(1.-max(dot(n,V),0.),5.);vec2 rq=s+vec2(g.x,g.y)*vec2(.55,.75)/(1.+z*.05);c=mix(c,textureLod(uRefl,clamp(rq,.001,.999),.6).rgb,clamp(f*1.25,0.,1.));vec3 h=normalize(uSun+V);float nh=max(dot(n,h),0.);float a=.0025,q=nh*nh*(a-1.)+1.;c+=min(a/(PI*q*q),70.)*.02*sun*sh;
 float du=smoothstep(.62,.80,texture(uN1,p*.13+.2).r*.6+texture(uN1,p*.9).a*.4+.05);c=mix(c,vec3(.20,.19,.11)*(amb+sun*sh*.25),du*.35);o=vec4(min(c,vec3(60.)),1.);}`;
// lit air: marches through the shadow map, so every hole and leaf cuts its own shaft
const F_AIR = `in vec2 uv;out vec4 o;` + G_COM + `uniform sampler2D uDep;uniform mat4 uIVP;uniform vec3 uFwd;uniform vec4 uFog,uFogB;uniform float uSeed,uFar;
void main(){float z=texture(uDep,uv).x;vec4 q=uIVP*vec4(uv*2.-1.,1.,1.);vec3 d=normalize(q.xyz/q.w-uCam);float L=min(z/max(dot(d,uFwd),.05),uFar),j=fract(ign(gl_FragCoord.xy)+uSeed*.618034);const int N=18;float c=dot(d,uSun),ph=.55*(1.-.49)/pow(1.49-1.4*c,1.5)*.5+.45*.5;ph=min(ph,1.9);vec3 s=vec3(0);float T=1.,a0=0.;for(int i=0;i<N;i++){float x=(float(i)+j)/float(N);float a=L*x*x,dl=L*2.*x/float(N);vec3 p=uCam+d*a;vec3 gc=gcoord(p);float n=texture(uV,p*.11+uT*vec3(.006,-.004,.005)).x*.65+texture(uV,p*.37-uT*vec3(.012,-.02,.01)).x*.35;float de=uFog.x*(.25+1.5*n*n*2.)*mix(1.,exp(-max(0.,p.y-uFogB.y)*uFogB.x),step(.001,uFogB.x));vec3 l=uSunC*uDay*shade1(p)*ph*uFog.y+(texture(uA0,gc).rgb*uDay+texture(uB0,gc).rgb*lampAt(p))*uFog.z;float e=exp(-de*dl);s+=T*(1.-e)*l/PI;T*=e;}o=vec4(s,T);}`;
const F_AIRUP = `in vec2 uv;out vec4 o;uniform sampler2D uAir,uDep;uniform vec4 uScr;void main(){vec2 h=uScr.xy*.5;float z=texelFetch(uDep,ivec2(gl_FragCoord.xy),0).x;vec2 p=uv*h-.5,b=floor(p),f=p-b;vec4 s=vec4(0);float w=0.;for(int i=0;i<4;i++){vec2 k=vec2(i&1,i>>1);vec2 q=(b+k+.5)/h;float d=texture(uDep,q).x;vec2 m=mix(1.-f,f,k);float g=m.x*m.y/(.02+abs(d-z)/(z*.06+.01))+1e-5;s+=texture(uAir,q)*g;w+=g;}o=s/w;}`;
// dust in the light: every speck asks the shadow map whether the sun reaches it
const V_MOTE = `uniform mat4 uVP;uniform vec4 uMote;uniform vec3 uFwd;uniform vec4 uScr;out float vA;out float vS;out float vZ;` + G_COM + `float h(float n){return fract(sin(n)*43758.5453);}void main(){float i=float(gl_VertexID);vec3 q=vec3(h(i*1.13+.7),h(i*2.31+.3),h(i*3.77+.9));vec3 v=(vec3(h(i*4.1),h(i*5.3),h(i*6.7))-.5)*vec3(.12,.07,.12);vec3 c=floor(uCam/uMote.x)*0.+uCam+uFwd*uMote.x*.42;vec3 p=q*uMote.x+v*uT+.05*sin(uT*vec3(.7,.9,.6)+i);p=mod(p-c+uMote.x*.5,uMote.x)-uMote.x*.5+c;float z=dot(p-uCam,uFwd);float s=shade1(p);float r0=.0011+.0022*pow(h(i*9.1),6.),r=max(r0,uMote.z*abs(z-uMote.w)/uMote.w*.42);float px=r*uScr.w/max(z,.05);gl_PointSize=clamp(px*2.,1.6,26.);vA=s*uMote.y*min(1.,px*px*2.)*r0*r0/(r*r)*2.2*smoothstep(.12,.5,z)*smoothstep(uMote.x*.9,uMote.x*.3,z);vS=px;vZ=z;gl_Position=s>0.&&z>.05?uVP*vec4(p,1.):vec4(2,2,2,1);}`;
const F_MOTE = `in float vA;in float vS;in float vZ;out vec4 o;uniform vec3 uSunC;uniform vec3 uDay;uniform sampler2D uDep;void main(){if(vZ>texelFetch(uDep,ivec2(gl_FragCoord.xy),0).x)discard;vec2 q=gl_PointCoord*2.-1.;float r=dot(q,q);if(r>1.)discard;o=vec4(uSunC*uDay*vA*(1.-r)*.16,0.);}`;
// puffs of dust, drops, sparks, petals: kind in aC.x — 0 dust cloud, 1 drop of water, 2 spark or glow, 3 chip or paper
const V_PUFF = `layout(location=0)in vec4 aA;layout(location=1)in vec4 aB;layout(location=2)in vec4 aC;uniform mat4 uVP;uniform vec3 uR,uUp;out vec2 q;out vec3 vP;flat out vec4 vB,vC;flat out float vR;void main(){q=vec2(gl_VertexID&1,gl_VertexID>>1)*2.-1.;float a=aC.y;vec2 k=mat2(cos(a),sin(a),-sin(a),cos(a))*(q*vec2(1.,aC.z));vP=aA.xyz+(uR*k.x+uUp*k.y)*aA.w;vB=aB;vC=aC;vR=aA.w;gl_Position=uVP*vec4(vP,1.);}`;
const F_PUFF = `in vec2 q;in vec3 vP;flat in vec4 vB,vC;flat in float vR;out vec4 o;` + G_COM + `uniform vec3 uR,uUp,uFwd;uniform sampler2D uDep;void main(){float r=length(q),k=vC.x;if(r>1.)discard;float z=dot(vP-uCam,uFwd),far=texelFetch(uDep,ivec2(gl_FragCoord.xy),0).x;if(z>far)discard;vec3 V=normalize(uCam-vP),gc=gcoord(vP);vec3 am=texture(uA0,gc).rgb*uDay+texture(uB0,gc).rgb*lampAt(vP);vec3 c=lin(vB.rgb);
 if(k<.5){vec3 n=normalize(uR*q.x+uUp*q.y+V*sqrt(max(0.,1.-r*r)));vec3 x=vec3(q*.45,vC.w*7.+uT*.12);float b=texture(uV,x*.5).x*.6+texture(uV,x*1.6).x*.4;float a=smoothstep(.30,.75,(1.-r)*.75+b*.6-.12);float s=shade1(vP);c*=am*1.25+uSunC*uDay*s*(.10+.16*smoothstep(-.4,.7,dot(n,uSun)));a*=vB.a*smoothstep(0.,vR*.45+.02,far-z)*smoothstep(.1,.9,z);o=vec4(c*a,a);return;}
 if(k<1.5){float s=shade1(vP);vec2 h=q-vec2(-.35,.4);float a=vB.a*(.25+.75*smoothstep(.5,1.,r));vec3 l=c*(am*1.3+uSunC*uDay*s*.12)*(.5+.8*smoothstep(-1.,1.,q.y))+uSunC*uDay*(s*.5+.02)*exp(-dot(h,h)*26.)+am*1.6*exp(-dot(h,h)*14.);o=vec4(l*a+0.,a*.7);return;}
 if(k<2.5){o=vec4(c*vB.a*exp(-r*r*4.5)*(1.-smoothstep(.8,1.,r)),0.);return;}
 float e=max(abs(q.x),abs(q.y));if(e>.75)discard;c*=am*1.5+uSunC*uDay*shade1(vP)*.22;o=vec4(c*vB.a,vB.a);}`;
const F_ADD = `in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform float uK;void main(){vec4 c=texture(uTex,uv);o=vec4(min(c.rgb,vec3(48.))*uK,uK);}`, F_COPY = `in vec2 uv;out vec4 o;uniform sampler2D uTex;void main(){o=texture(uTex,uv);}`;
const F_DOWN = `in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uTh;void main(){vec3 c=vec3(0);float w=0.;for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec3 t=texture(uTex,uv+vec2(x,y)*uPx).rgb;float k=(2.-abs(float(x)))*(2.-abs(float(y)));if(uTh>0.){float l=dot(t,vec3(.3,.6,.1));k/=1.+l*uTh;}c+=t*k;w+=k;}o=vec4(c/w,1.);}`;
const F_UP = `in vec2 uv;out vec4 o;uniform sampler2D uTex;uniform vec2 uPx;uniform float uK;void main(){vec3 c=vec3(0);for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture(uTex,uv+vec2(cos(a),sin(a))*uPx*1.4).rgb;}o=vec4(c/8.*uK,1.);}`;
// film finish: glow, exposure, filmic curve, warm lights over teal shadows, vignette, grain, titles
const F_FINAL = `in vec2 uv;out vec4 o;uniform sampler2D uTex,uBl,uTitle;uniform vec4 uLook,uGrade,uFade;uniform vec2 uPx;uniform float uSeed,uExp,uTi;
vec3 aces(vec3 c){c=mat3(.59719,.07600,.02840,.35458,.90834,.13383,.04823,.01566,.83777)*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.4329510)+.238081);return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*c,0.,1.);}
float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
void main(){vec2 c=uv-.5;float r2=dot(c*vec2(1.,.62),c*vec2(1.,.62));vec2 k=c*r2*.0065;vec3 x=vec3(texture(uTex,uv-k).r,texture(uTex,uv).g,texture(uTex,uv+k).b);vec3 bl=(texture(uTex,uv+vec2(uPx.x,0)).rgb+texture(uTex,uv-vec2(uPx.x,0)).rgb+texture(uTex,uv+vec2(0,uPx.y)).rgb+texture(uTex,uv-vec2(0,uPx.y)).rgb)*.25;vec3 dt=clamp(x-bl,-.18*(x+.02),.18*(x+.02));x+=dt*.55;x=max(x,0.);vec3 b=texture(uBl,uv).rgb;x=mix(x,b,uLook.x)+b*uLook.y;x*=uExp*(1.-uLook.z*smoothstep(.06,.52,r2)*1.0);x=aces(x*1.35);x=pow(x,vec3(1./2.2));float l=dot(x,vec3(.3,.59,.11));x=mix(vec3(l),x,uGrade.x);x=mix(x,x*x*(3.-2.*x),uGrade.y);x+=uGrade.z*(vec3(-.030,.006,.024)*(1.-smoothstep(0.,.5,l))*smoothstep(0.,.10,l)+vec3(.034,.012,-.034)*smoothstep(.35,.9,l));
 float g=h(gl_FragCoord.xy+uSeed*vec2(37.,17.))+h(gl_FragCoord.xy*1.+uSeed*vec2(11.,53.)+7.)-1.;x+=g*uLook.w*(.35+.65*(1.-l));x=mix(x,uFade.rgb,uFade.a);if(uTi>0.){vec4 t=texture(uTitle,vec2(uv.x,1.-uv.y));x=mix(x,t.rgb/max(t.a,.001),t.a*uTi);}o=vec4(x+(h(gl_FragCoord.xy+.5)-.5)/255.,1.);}`;
