// What everything is made of, and where a ray hits. Used by the visible-surface pass and by every traced ray, so reflections agree with the picture.
uniform highp sampler2D uBox,uBvh;uniform highp sampler3D uVol;uniform sampler2D uNoise,uSky;
uniform int uNN,uNT,uDrOn;uniform vec4 uTr[14];uniform mat4 uDI[3],uDM[3];uniform vec4 uEyeS,uEyeL;
uniform float uTime,uWave,uStat,uCellK,uSkyK,uTrainL,uWaterY;uniform vec3 uSunD,uSunC,uAmb;
#define WAVEC vec2(0.,1300.)
vec4 nz(vec2 p){return texture(uNoise,p);}
vec4 tri(vec3 p,vec3 n){vec3 w=pow(abs(n),vec3(6.));w/=w.x+w.y+w.z;return nz(p.zy)*w.x+nz(p.xz)*w.y+nz(p.xy)*w.z;}
vec3 sky(vec3 d,float l){return textureLod(uSky,sphUV(d),l).rgb;}
// lamps know when they get power: seed 0..1 always, 1..2 when the wave from the spire arrives, 2..3 one after another in the station
float power(float seed,vec3 wp){if(seed<1.)return 1.;if(seed<2.){float d=uWave-length(wp.xz-WAVEC)-max(0.,200.-wp.y)*.35-seed*30.+30.;if(d<0.)return 0.;return smoothstep(0.,18.,d)*(1.+5.*exp(-d/45.));}
 float t0=fract(seed)*10.,d=uStat-t0;if(d<0.)return 0.;return d<.5?step(.45,fract(sin(floor(d*26.)+seed*77.)*43758.5))*1.3:1.;}
// office windows; q in metres across the wall
vec3 facade(vec2 q,float seed,float par,vec3 wp,float fw,out float gl,out vec3 alb){float s1=h11(seed*91.7),s2=h11(seed*37.3);vec2 c=vec2(1.7+2.6*s1,3.1+.7*s2),id=floor(q/c),f=fract(q/c);float ax=fw/c.x,ay=fw/c.y;
 float bx=mix(.05,.16,s2),by=mix(.10,.30,s1);float w=smoothstep(bx-ax,bx+ax,f.x)*smoothstep(1.-bx+ax,1.-bx-ax,f.x)*smoothstep(by-ay,by+ay,f.y)*smoothstep(.94+ay,.94-ay,f.y);w=mix(w,.55,sat(max(ax,ay)-.5));
 float r=h12(id+seed*61.),row=h12(vec2(floor(id.x/5.),id.y)+seed*19.);float p=power(1.+h11(seed*7.1+floor(q.y/30.)*.37),wp),lit=step(mix(.80,.50,h11(seed*53.9))-.28*step(.80,row),r)*p;
 vec3 wc=mix(vec3(1.,.44,.13),vec3(1.,.72,.38),h12(id+8.));if(row>.86)wc=vec3(.50,.80,1.);if(s2>.80)wc=mix(wc,vec3(.22,.80,1.),.75);else if(s2>.70)wc=mix(wc,vec3(1.,.28,.55),.6);else if(s2<.22)wc=mix(wc,vec3(1.,.42,.12),.6);else if(s2<.34)wc=vec3(.86,.92,1.);
 vec3 e=wc*lit*w*(.16+2.5*pow(h12(id+3.),3.2))*mix(.40,1.45,h11(seed*29.3))*mix(1.,.5+.8*f.y,.7);e+=vec3(1.,.25,.06)*step(.992,h12(id+seed*5.))*w*.10*(1.-sat(p));gl=w;
 alb=mix(mix(vec3(.085,.095,.11),vec3(.15,.125,.105),h11(seed*13.)),vec3(.012,.018,.024),w);return e*2.6;}
// the train's side. x along the car from its middle, y height in the world
float bandWin(float x,float y,float fw,out float door){float a=abs(x);door=smoothstep(.86,.84,abs(a-5.2));float u=fract((x+100.)/1.95)-.5;float inW=step(.94,abs(a-5.2))*step(a,8.9);float w=(1.-smoothstep(.40-fw*.4,.40+fw*.4,abs(u)))*inW*smoothstep(.93-fw,.93+fw,y)*(1.-smoothstep(1.93-fw,1.93+fw,y));
 float d2=abs(a-5.2);w=max(w,(1.-smoothstep(.30-fw,.30+fw,abs(d2-.40)))*step(.05,d2)*smoothstep(.7-fw,.7+fw,y)*(1.-smoothstep(1.95-fw,1.95+fw,y)));return w;}
const vec3 WIN=vec3(1.,.70,.40),WIC=vec3(.42,.78,1.);
struct Hit{float t;int k;float id;vec3 n;vec3 lp;};
bool slab(vec3 o,vec3 id,vec3 a,vec3 b,float tm,out float t0,out vec3 n){vec3 u=(a-o)*id,v=(b-o)*id,lo=min(u,v),hi=max(u,v);t0=max(lo.x,max(lo.y,lo.z));float t1=min(hi.x,min(hi.y,hi.z));n=t0==lo.x?vec3(-sign(id.x),0.,0.):t0==lo.y?vec3(0.,-sign(id.y),0.):vec3(0.,0.,-sign(id.z));return t1>max(t0,0.)&&t0<tm;}
vec3 qrot(vec4 q,vec3 v){return v+2.*cross(q.xyz,cross(q.xyz,v)+q.w*v);}
vec4 bx(int i,int k){int a=i*4+k;return texelFetch(uBox,ivec2(a&1023,a>>10),0);}
// distance field of the drone: two blocks stacked in one 3D texture
const vec3 HB=vec3(.36,.25,.25),HD=vec3(.21,.08,.19);
vec4 vol(vec3 p,vec3 H,float part){vec3 u=p/H*.5+.5;u=clamp(u,vec3(.006,.01,.008),vec3(.994,.99,.992));u.z=(u.z+part)*.5;vec4 s=textureLod(uVol,u,0.);s.a=(s.a-.25)*.12;return s;}
void drone(vec3 o,vec3 d,bool sh,inout Hit h){for(int k=0;k<3;k++){vec3 H=k==0?HB:HD,ol=(uDI[k]*vec4(o,1.)).xyz,dl=mat3(uDI[k])*d,n;float t0,pt=k==0?0.:1.;if(!slab(ol,1./dl,-H,H,h.t,t0,n))continue;float t=max(t0,0.);
 for(int i=0;i<26;i++){vec3 p=ol+dl*t;if(any(greaterThan(abs(p),H*1.01)))break;float s=vol(p,H,pt).a;if(s<.0022){if(t<.018&&i<4){t+=.005;continue;}if(t<h.t){h.t=t;h.k=3;h.id=float(k);h.lp=p;if(sh)return;vec2 e=vec2(.008,0);h.n=normalize(vec3(vol(p+e.xyy,H,pt).a-vol(p-e.xyy,H,pt).a,vol(p+e.yxy,H,pt).a-vol(p-e.yxy,H,pt).a,vol(p+e.yyx,H,pt).a-vol(p-e.yyx,H,pt).a)+1e-5);h.n=normalize(mat3(uDM[k])*h.n);}break;}t+=max(s*.92,.003);if(t>h.t)break;}
 if(sh&&h.k>0)return;}}
// nearest hit, or with any=true just "is something in the way". The box tree is stored six times, once per main direction, each in front-to-back order with skip links: no stack.
Hit trace(vec3 o,vec3 d,float tm,bool sh){Hit h;h.t=tm;h.k=0;h.id=-1.;h.n=vec3(0,1,0);h.lp=vec3(0);d+=vec3(1e-6);vec3 id=1./d,n;float t0;
 if(uDrOn>0){vec3 oc=o-uDM[0][3].xyz;float b=dot(oc,d);if(b*b>dot(oc,oc)-.52&&(b<0.||dot(oc,oc)<.52)){drone(o,d,sh,h);if(sh&&h.k>0)return h;}}
 for(int i=0;i<uNT;i++){vec4 c=uTr[i];if(slab(o,id,vec3(c.x-1.43,-.92,c.y-c.z),vec3(c.x+1.43,2.80,c.y+c.z),h.t,t0,n)&&t0>.0){h.t=t0;h.k=2;h.id=float(i);h.n=n;h.lp=vec3(0.,0.,o.z+d.z*t0-c.y);if(sh)return h;}}
 if(d.y<0.){t0=(uWaterY-o.y)*id.y;if(t0>0.&&t0<h.t){h.t=t0;h.k=4;h.n=vec3(0,1,0);if(sh)return h;}}
 vec3 a=abs(d);int ax=a.x>a.y?(a.x>a.z?0:2):(a.y>a.z?1:2),od=ax*2+(d[ax]<0.?1:0),i=od*uNN,e=i+uNN,g=0;
 while(i<e&&g++<220){vec4 A=texelFetch(uBvh,ivec2((i*2)&2047,(i*2)>>11),0),B=texelFetch(uBvh,ivec2((i*2+1)&2047,(i*2+1)>>11),0);
  if(slab(o,id,A.xyz,B.xyz,h.t,t0,n)){if(B.w>=0.){float f=fract(B.w);if(f>.25){int p=int(B.w);vec4 q=bx(p,3);q.xyz=-q.xyz;vec3 C=bx(p,0).xyz,H=bx(p,1).xyz,ol=qrot(q,o-C),dl=qrot(q,d);if(slab(ol,1./dl,-H,H,h.t,t0,n)&&t0>.001){h.t=t0;h.k=1;h.id=float(p);q.xyz=-q.xyz;h.n=qrot(q,n);h.lp=ol+dl*t0;if(sh)return h;}}
   else if(t0>.001){h.t=t0;h.k=1;h.id=floor(B.w);h.n=n;h.lp=vec3(1e9);if(sh)return h;}i++;}else i++;}
  else i=int(A.w);}
 return h;}
// ---- lamps: up to 64 glowing boxes, drawn by an alias table so that important ones come up more often
uniform highp sampler2D uLit;uniform int uNL;uniform float uLsum;
uint rs;void seed(uvec2 p,uint f){rs=p.x*1973u+p.y*9277u+f*26699u+1u;rs=(rs^61u)^(rs>>16);rs*=9u;rs^=rs>>4;rs*=0x27d4eb2du;rs^=rs>>15;}
float rnd(){rs=rs*747796405u+2891336453u;uint w=((rs>>((rs>>28)+4u))^rs)*277803737u;w=(w>>22)^w;return float(w)*2.3283064365e-10;}
struct Ls{vec3 p,e;float r;};
Ls lamp(out float inv){int i=min(int(rnd()*float(uNL)),uNL-1);vec4 q=texelFetch(uLit,ivec2(i,4),0);if(rnd()>q.x)i=int(q.y);vec4 a=texelFetch(uLit,ivec2(i,0),0),b=texelFetch(uLit,ivec2(i,1),0),c=texelFetch(uLit,ivec2(i,2),0);inv=1./max(texelFetch(uLit,ivec2(i,4),0).z,1e-6);
 Ls l;l.p=a.xyz+b.xyz*(vec3(rnd(),rnd(),rnd())*2.-1.);l.e=c.rgb;l.r=a.w;l.e*=1.;l.p=l.p;l.r=a.w;if(b.w>0.)l.r=-float(i)-1.;return l;}
// light arriving at p from lamp sample l, before the cosine
vec3 arrive(Ls l,vec3 p,vec3 dl,float d2){vec3 e=l.e/(d2+.004);if(l.r<0.){int i=int(-l.r)-1;vec4 k=texelFetch(uLit,ivec2(i,3),0);float c=dot(-dl,k.xyz);e*=smoothstep(k.w,mix(k.w,1.,.6),c)+.012;}return e;}
// choose the best of M lamp samples in proportion to what each would add
bool pick(vec3 p,vec3 n,float wrap,int M,out vec3 L,out float dist,out vec3 E){float W=0.,g=0.;vec3 bE=vec3(0),bp=p;for(int m=0;m<M;m++){float inv;Ls l=lamp(inv);vec3 v=l.p-p;float d2=dot(v,v);vec3 dl=v*inversesqrt(d2);float c=wrap>0.?1.:max(dot(n,dl),0.);if(c<=0.)continue;vec3 e=arrive(l,p,dl,d2)*c;float s=lum(e),w=s*inv;W+=w;if(rnd()*W<w){bE=e;g=s;bp=l.p;dist=l.r<0.?.35:l.r;}}
 if(g<=0.)return false;vec3 v=bp-p;float d=length(v);L=v/d;dist=max(d-dist,0.);E=bE/g*W/float(M);return true;}
vec3 cosDir(vec3 n){float a=rnd()*6.2831853,z=rnd()*2.-1.;vec3 s=vec3(sqrt(max(0.,1.-z*z))*vec2(cos(a),sin(a)),z);return normalize(n+s*.999);}
vec3 sunDir(){float a=rnd()*6.2831853,r=sqrt(rnd())*.022;vec3 x=normalize(cross(uSunD,vec3(0,1,0))),y=cross(x,uSunD);return normalize(uSunD+(x*cos(a)+y*sin(a))*r);}
// colour and glow at a hit. own=true: the glow is already counted by the lamp samples, leave it out
struct Srf{vec3 a,e;float r,m;bool own;};
Srf surf(Hit h,vec3 o,vec3 d){Srf s;s.a=vec3(.05);s.e=vec3(0);s.r=.5;s.m=0.;s.own=false;vec3 wp=o+d*h.t;
 if(h.k==1){int i=int(h.id);vec4 A=bx(i,0),B=bx(i,1),C=bx(i,2);int m=int(A.w);s.a=C.rgb;if(m==3){s.e=C.rgb*C.w*power(B.w,wp);s.own=true;s.a=vec3(.02);}else if(m==4){float gl;vec2 q=abs(h.n.x)>.5?vec2(wp.z,wp.y):vec2(wp.x,wp.y);if(abs(h.n.y)<.5){s.e=facade(q,B.w,C.w,wp,.1+h.t*.002,gl,s.a);}else s.a=vec3(.05);}else if(m==7)s.e=C.rgb*C.w*.4*power(B.w,wp);else if(m==5)s.a=vec3(.02,.03,.04);}
 else if(h.k==2){int i=int(h.id);s.a=vec3(.10,.105,.115);if(abs(h.n.x)>.5){float dr,w=bandWin(h.lp.z,wp.y,.04+h.t*.002,dr);s.a=mix(s.a,vec3(.02),w);s.e=(uTr[i].w>1.5?WIC:WIN)*w*uTrainL*1.35;s.own=true;float st=smoothstep(.03,.02,abs(wp.y-.62));s.e+=vec3(1.,.12,.04)*st*5.;}else s.a*=.4;}
 else if(h.k==3){vec3 H=h.id<.5?HB:HD;vec4 v=vol(h.lp-0.,H,h.id<.5?0.:1.);s.a=v.rgb*v.rgb;s.r=.3;if(h.id<.5){vec3 p=h.lp;if(length(p.xy-vec2(0,-.178))<.056&&abs(p.z+.005)<.105)s.e=vec3(.06,.85,1.)*uCellK*2.2;if(p.z>.15&&length(vec2(abs(p.x)-.082,p.y-.012))<.040)s.e=vec3(.35,.90,1.)*uEyeS.x*2.;}}
 else if(h.k==4){s.a=vec3(.004,.010,.013);s.r=.05;}
 return s;}
