// The planet below: textures made once at the start, then air, sea, cloud and city light worked out for every pixel. Units here are kilometres.
const RE = 6371, HO = 420, RC = RE + HO, LIMB = Math.asin(RE / RC), TILE = 4600;      // LIMB: angle between straight down and the horizon. The ground texture repeats every TILE km
const G_NOISE = `
uint hu(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v.x;}
float hs(vec2 p,float s){return float(hu(uvec3(ivec3(p,s)+4096)))/4294967296.;}
vec2 hs2(vec2 p,float s){return vec2(hs(p,s),hs(p,s+57.));}
float pn(vec2 p,float per,float s){vec2 i=floor(p),f=p-i;f=f*f*f*(f*(f*6.-15.)+10.);vec2 a=mod(i,per),b=mod(i+1.,per);return mix(mix(hs(a,s),hs(vec2(b.x,a.y),s),f.x),mix(hs(vec2(a.x,b.y),s),hs(b,s),f.x),f.y);}
float pf(vec2 u,float per,int o,float s){float v=0.,a=.5,n=0.;for(int i=0;i<o;i++){v+=a*pn(u*per,per,s+float(i));n+=a;a*=.5;per*=2.;}return v/n;}
float pg(vec2 u,float per,int o,float s,float g){float v=0.,a=1.,n=0.;for(int i=0;i<o;i++){v+=a*pn(u*per,per,s+float(i));n+=a;a*=g;per*=2.;}return v/n;}
float pr(vec2 u,float per,int o,float s){float v=0.,a=.5,n=0.,w=1.;for(int i=0;i<o;i++){float q=1.-abs(2.*pn(u*per,per,s+float(i))-1.);q*=q;v+=a*q*w;w=clamp(q*1.6,0.,1.);n+=a;a*=.5;per*=2.;}return v/n;}
vec3 wor(vec2 u,float per,float s){vec2 p=u*per,i=floor(p),f=p-i;float a=9.,b=9.,id=0.;for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){vec2 g=vec2(x,y),c=mod(i+g,per),q=g+hs2(c,s)-f;float d=dot(q,q);if(d<a){b=a;a=d;id=hs(c,s+9.);}else b=min(b,d);}return vec3(sqrt(a),sqrt(b),id);}
`;
// follow the wind backwards for a while: gives every point the place its air came from, which draws noise out into streaks and whirls
const F_FLOW = G_NOISE + `in vec2 uv;out vec4 o;
float psi(vec2 u){float v=pf(u,5.,3,3.)*.060+pf(u,14.,2,8.)*.010;for(int i=0;i<5;i++){vec2 c=hs2(vec2(i,3.),21.),d=fract(u-c+.5)-.5;float r=.045+.05*hs(vec2(i,7.),5.);v+=(i%2==0?1.:-1.)*.020*exp(-dot(d,d)/(r*r))*(i<3?1.6:.7);}return v;}
void main(){vec2 u=uv;const float e=.002;for(int i=0;i<34;i++){vec2 g=vec2(psi(u+vec2(e,0.))-psi(u-vec2(e,0.)),psi(u+vec2(0.,e))-psi(u-vec2(0.,e)))/(2.*e);u-=vec2(g.y,-g.x)*.0046;}o=vec4(u-uv,0.,1.);}`;
const F_CLOUD = G_NOISE + `in vec2 uv;out vec4 o;uniform sampler2D tFlow;
void main(){vec2 u=uv,d=texture(tFlow,uv).xy,w=u+d,w2=u+d*.45;
 float zone=pf(u+d*.6,3.,3,40.),big=pg(w,7.,10,50.,.56),fine=pg(w2,96.,6,60.,.62),mid=pg(w2,26.,7,70.,.58);
 // weather systems: one rich noise, cut at a level that drifts from region to region, so edges break up by themselves
 float lv=mix(.60,.44,smoothstep(.36,.66,zone)),sh=smoothstep(lv-.012,lv+.085,big+.16*(fine-.5));sh=pow(sh,1.15)*(.50+.62*smoothstep(.34,.66,mid*.6+fine*.4));
 // fair-weather heaps, thrown together in rows
 vec2 r=vec2(w2.x*.9+w2.y*.2,w2.y);float row=pn(vec2(u.x+u.y,u.y*2.-u.x)*120.,120.,9.);float pat=smoothstep(.47,.60,pg(w,11.,4,90.,.55))*(1.-smoothstep(.0,.5,sh)),cu=smoothstep(.56,.68,pg(u+d*.25,300.,4,80.,.62)+.09*(row-.5)+.05*(pat-.6))*pat;
 float cu2=smoothstep(.56,.68,pg(u+d*.2,640.,3,85.,.62)+.06*(row-.5))*smoothstep(.44,.58,pg(w,8.,4,95.,.55))*(1.-smoothstep(0.,.6,sh))*.8;
 // broken grey sheets
 float alto=smoothstep(.52,.64,pg(w,20.,8,110.,.60))*smoothstep(.50,.66,pf(w,5.,3,115.))*(.35+.65*smoothstep(.42,.60,pg(w2,150.,4,118.,.6)))*.75;
 // ice veils, combed out by the wind
 float ci=smoothstep(.50,.86,pr(w+vec2(0.,pn(w*20.,20.,3.)*.01),9.,7,130.)*.55+pg(w,40.,5,140.,.6)*.45)*smoothstep(.45,.62,pf(w,4.,3,145.))*.55;
 float t=max(max(sh,alto),max(cu,cu2));t=clamp(t+ci*(1.-t),0.,1.);float h=max(sh*(.35+.75*mid+.5*(fine-.5)),max(cu*.42,cu2*.22));h=clamp(max(h,alto*.35)*(.55+.9*fine),0.,1.);o=vec4(t,h,ci,1.);}`;
const F_LAND = G_NOISE + `in vec2 uv;out vec4 o;uniform float uSea;
void main(){vec2 u=uv+(vec2(pf(uv,7.,5,200.),pf(uv,7.,5,210.))-.5)*.10;float e=pf(u,3.,9,220.),rg=pr(u,11.,8,230.),mo=pf(u+.03*rg,6.,5,240.),h=e+rg*.10-.03;float land=smoothstep(uSea-.0015,uSea+.0015,h),up=clamp((h-uSea)/.20,0.,1.);
 vec3 deep=vec3(.004,.016,.046),shal=vec3(.02,.13,.16);float sd=smoothstep(uSea-.030,uSea,h);vec3 sea=mix(deep,shal,pow(sd,3.)*.75)*(.85+.3*pf(u,40.,4,250.));
 float dry=smoothstep(.42,.60,mo+up*.12);float fine=pf(u,120.,6,260.);vec3 green=mix(vec3(.022,.048,.016),vec3(.075,.088,.032),fine),sand=mix(vec3(.30,.19,.10),vec3(.46,.34,.21),fine),rock=mix(vec3(.13,.095,.07),vec3(.24,.19,.15),fine);
 vec3 c=mix(green,sand,dry);c=mix(c,rock,smoothstep(.42,.75,up*.8+rg*.45)*.8);c=mix(c,vec3(.72,.76,.80),smoothstep(.78,.98,up*.75+rg*.45));c*=.72+.62*pr(u,46.,6,270.);
 // rivers of light: towns on a net of roads, thick near coasts
 float pop=smoothstep(.44,.66,pf(u,8.,4,300.))*(1.-.75*dry)*(1.-smoothstep(.3,.6,up))+.8*smoothstep(uSea+.03,uSea+.002,h)*smoothstep(.40,.62,pf(u,13.,3,310.));pop*=land;
 vec3 a=wor(u,60.,11.),b=wor(u,190.,12.),k=wor(u,520.,13.);float ln=exp(-pow((a.y-a.x)*16.,2.))*.55+exp(-pow((b.y-b.x)*11.,2.))*.30;float town=exp(-a.x*a.x*70.)*(a.z>.35?3.4*a.z:0.)+exp(-b.x*b.x*55.)*(b.z>.5?1.5*b.z:0.)+exp(-k.x*k.x*38.)*(k.z>.6?.85:0.);float gr=.35+1.3*pow(pf(u,900.,2,320.),2.);float li=pop*(ln*.34*smoothstep(.3,.6,pn(u*700.,700.,5.))+town*gr)*(.55+.9*pf(u,30.,3,330.));
 o=vec4(sqrt(mix(sea,c,land)),clamp(1.-exp(-li*.9),0.,1.));}`;
// optical depth to space for (sun height, altitude): x = Rayleigh, y = haze, z = ozone
const G_AIR = `const float RE=6371.,RT=6471.;const vec3 bR=vec3(5.80,13.56,33.1)*1e-3,bO=vec3(.65,1.88,.085)*1e-3;const float bM=3.6e-3;
vec3 dens(float h){return vec3(exp(-h/8.),exp(-h/1.25),max(0.,1.-abs(h-25.)/15.));}
vec3 ext(vec3 d){return exp(-(bR*d.x+vec3(bM*1.11)*d.y+bO*d.z));}
vec2 odUV(float h,float mu){return vec2(.5+.5*sign(mu+.0)*sqrt(abs(mu)),sqrt(clamp(h/100.,0.,1.)));}`;
const F_OD = G_AIR + `in vec2 uv;out vec4 o;void main(){float q=uv.x*2.-1.,mu=sign(q)*q*q,h=uv.y*uv.y*100.,r=RE+h,b=r*mu,c=r*r-RT*RT,L=-b+sqrt(max(b*b-c,0.));vec3 s=vec3(0);float mn=1e9;for(int i=0;i<64;i++){float t=L*(float(i)+.5)/64.,a=sqrt(r*r+t*t+2.*b*t)-RE;mn=min(mn,a);s+=dens(max(a,-20.))*L/64.;}o=vec4(min(s,vec3(1e5)),smoothstep(-6.,2.,mn));}`;
const G_SKYMAP = `const float LB=${LIMB.toFixed(6)};float vAng(float v){if(v<.5){float q=1.-v*2.;return LB*(1.-q*q*q);}float q=(v-.5)*2.;return LB+q*q*.075;}
float angV(float a){if(a<LB)return .5*(1.-pow(1.-a/LB,1./3.));return .5+.5*sqrt(clamp((a-LB)/.075,0.,1.));}`;
// light scattered towards the camera, for every direction: across = angle from the Sun's compass direction, up = angle from straight down
const F_AIR = G_AIR + G_SKYMAP + `in vec2 uv;out vec4 o;uniform sampler2D tOD;uniform vec3 uSunE;uniform float uGlow;uniform vec2 uSz;
vec3 sunT(float h,float mu){vec4 d=textureLod(tOD,odUV(h,mu),0.);return ext(d.xyz)*d.w;}
void main(){vec2 q=clamp((uv*uSz-.5)/(uSz-1.),0.,1.);float half_=uv.y<.5?clamp((uv.y*uSz.y-.5)/(uSz.y*.5-1.),0.,1.)*.4999:.5001+clamp((uv.y*uSz.y-uSz.y*.5-.5)/(uSz.y*.5-1.),0.,1.)*.4999;
 float az=q.x*q.x*3.14159265,an=vAng(half_);vec3 d=vec3(sin(an)*sin(az),-cos(an),sin(an)*cos(az)),s=vec3(0.,uSunE.y,sqrt(max(1.-uSunE.y*uSunE.y,0.))),C=vec3(0.,${RC}.,0.);
 float b=dot(C,d),cc=dot(C,C)-RT*RT,dd=b*b-cc;vec3 L=vec3(0),T=vec3(0);float gl=0.;if(dd>0.){float t0=max(-b-sqrt(dd),0.),t1=-b+sqrt(dd),g=b*b-(dot(C,C)-RE*RE);if(half_<.5)t1=-b-sqrt(max(g,0.));
  float mu=dot(d,s),pR=.0596831*(1.+mu*mu),g1=.80,pM=.1193662*(1.-g1*g1)/(2.+g1*g1)*(1.+mu*mu)/pow(1.+g1*g1-2.*g1*mu,1.5);const int N=72;float tm=clamp(-b,t0,t1),a0=t0-tm,a1=t1-tm;
  float pv=-1.;for(int i=0;i<N;i++){float x0=float(i)/float(N),x1=float(i+1)/float(N),e0=mix(a0,a1,x0),e1=mix(a0,a1,x1);if(half_>=.5){float A=max(-a0,a1),y0=x0*2.-1.,y1=x1*2.-1.;e0=A*sign(y0)*pow(abs(y0),1.7);e1=A*sign(y1)*pow(abs(y1),1.7);}
   float t=tm+(e0+e1)*.5,dt=e1-e0;vec3 p=C+d*t;float r=length(p),h=r-RE;if(h<0.)h=0.;vec3 D=dens(h);T+=D*dt*.5;float ms=dot(p,s)/r;vec3 S=sunT(h,ms),V=ext(T);
   vec3 amb=vec3(.10,.17,.235)*.42*smoothstep(-.10,.35,ms);L+=V*dt*(bR*D.x*(S*pR+amb*.9)+bM*D.y*(S*pM+amb));T+=D*dt*.5;gl+=dt*exp(-pow((h-92.)/4.5,2.));}
  L=L*vec3(.86,1.12,.98)*uSunE.x+vec3(.32,.62,.30)*gl*uGlow*1.6e-4;}else T=vec3(0);o=vec4(L,1.);}`;
const F_VIEWT = G_AIR + G_SKYMAP + `in vec2 uv;out vec4 o;void main(){float v=uv.y<.5?clamp((uv.y*512.-.5)/255.,0.,1.)*.4999:.5001+clamp((uv.y*512.-256.5)/255.,0.,1.)*.4999,an=vAng(v);vec3 d=vec3(0.,-cos(an),sin(an)),C=vec3(0.,${RC}.,0.),T=vec3(0);float b=dot(C,d),dd=b*b-(dot(C,C)-RT*RT);if(dd>0.){float t0=-b-sqrt(dd),t1=-b+sqrt(dd);if(v<.5)t1=-b-sqrt(max(b*b-(dot(C,C)-RE*RE),0.));for(int i=0;i<160;i++){float t=mix(t0,t1,(float(i)+.5)/160.);T+=dens(max(length(C+d*t)-RE,0.))*(t1-t0)/160.;}}o=vec4(ext(T),1.);}`;
// colour of the Earth, sky and Sun seen along d. Shared by the picture and by the small panorama that lights the metal
const G_EARTH = G_AIR + G_SKYMAP + `
uniform sampler2D tOD,tAir,tVT,tLand,tCloud,tNse;uniform vec3 uSunE,uSunDir,uSunC;uniform vec4 uGround;uniform vec4 uEopt; // uGround: offset x, offset z, turn, scale. uEopt: city lights, moonlight, star strength, seed
vec3 sunAt(float h,float mu){vec4 d=textureLod(tOD,odUV(h,mu),0.);return ext(d.xyz)*d.w;}
vec4 airAt(vec3 d){float an=acos(clamp(-d.y,-1.,1.)),v=angV(an);v=an<LB?(.5+clamp(v*2.,0.,1.)*255.)/512.:(256.5+clamp(v*2.-1.,0.,1.)*255.)/512.;vec2 h=normalize(d.xz+1e-6),s=normalize(uSunDir.xz+1e-6);float az=acos(clamp(dot(h,s),-1.,1.));vec3 L=textureLod(tAir,vec2((.5+sqrt(az/3.14159265)*255.)/256.,v),0.).rgb;if(an>LB+.075)L=vec3(0);return vec4(L,v);}
vec3 viewT(float v,float an){return an>LB+.075?vec3(1.):textureLod(tVT,vec2(.5,v),0.).rgb;}
vec2 gUV(vec3 n){vec2 a=vec2(asin(clamp(n.x,-1.,1.)),atan(n.z,n.y))*RE;float c=cos(uGround.z),s=sin(uGround.z);return (mat2(c,s,-s,c)*a+uGround.xy)/${TILE}.;}
vec3 ground(vec3 d,vec3 cam,float lod){
 vec3 C=vec3(0.,${RC}.,0.)+cam;float b=dot(C,d),q=b*b-(dot(C,C)-RE*RE);float t=-b-sqrt(max(q,0.));vec3 n=normalize(C+d*t);vec2 u=gUV(n);float c=cos(uGround.z),s=sin(uGround.z);
 float mu=dot(n,uSunDir);vec3 S=sunAt(.5,mu)*uSunE.x,Sc=sunAt(6.,mu)*uSunE.x;vec4 L=lod<0.?texture(tLand,u):textureLod(tLand,u,lod);vec3 alb=L.rgb*L.rgb;vec3 K=lod<0.?texture(tCloud,u).rgb:textureLod(tCloud,u,lod).rgb;
 vec2 st=vec2(uSunDir.x,uSunDir.z-uSunDir.y*n.z/max(n.y,.2));st=mat2(c,s,-s,c)*st;float el=max(mu,.035);st=normalize(st+1e-6)*min(length(st)/el,14.)/${TILE}.;      // sideways step for one kilometre up, towards the Sun
 float dn=0.;if(lod<0.){vec4 N1=texture(tNse,u*46.),N2=texture(tNse,u*171.);dn=(N1.r-.5)*.9+(N2.r-.5)*.6;float N3=texture(tNse,u*560.).r-.5;dn+=N3*.45;K.x=clamp(smoothstep(.0,1.,K.x+(dn*.85)*(1.-K.x*.55)*smoothstep(.0,.25,K.x))*1.04,0.,1.);K.y=clamp(K.y*(1.+dn*.95),0.,1.);}
 float shd=1.,self=0.,rel=0.;if(lod<0.&&mu>-.1){float j=uEopt.w;for(int i=0;i<4;i++){float k=(float(i)+j)*.25,z=k*9.;vec2 w=u+st*z;vec2 e=texture(tCloud,w).rg;self+=smoothstep(0.,2.4,e.y*13.-(K.y*13.+z*.7))*e.x*.40;shd*=1.-.55*e.x*smoothstep(z-3.,z+1.,e.y*9.+1.);}}{vec2 q=st*1.6,dr=normalize(st+1e-9)*1.3/${TILE}.;vec2 a=texture(tCloud,u+dr).rg,b=texture(tCloud,u-dr).rg;rel=(b.y*b.x-a.y*a.x)*2.2+dn*.55;}self=clamp((1.-clamp(self,0.,.86))*(1.+clamp(rel,-.75,.45)),.04,1.25);
 float am=smoothstep(-.10,.30,mu);vec3 sky=vec3(.075,.11,.165)*am*uSunE.x;float sea=smoothstep(.0,.05,alb.b-alb.r*.9);
 vec3 E=S*max(mu,0.)*shd+sky;vec3 col=alb*E*.3183;
 {vec3 h=normalize(uSunDir-d);float nh=max(dot(n,h),0.),nv=max(-dot(n,d),.03),wv=.9+(texture(tNse,u*9.).g-.5)*.5,a=.17*wv,a2=a*a*a*a+.0009,D=a2/(3.14159*pow(nh*nh*(a2-1.)+1.,2.)),F=.02+.98*pow(1.-max(dot(h,-d),0.),5.);col+=sea*S*shd*min(D*F*.25/max(nv,.25),9.)*step(0.,mu);col+=sea*sky*.3183*.9*(.03+.6*pow(1.-nv,5.));}
 float wrapd=max((mu+.05)/1.05,0.);vec3 cl=(Sc*wrapd*(.12+.86*self)*mix(.80,.98,K.x)+sky*1.25)*.3183*1.12;col=mix(col,cl,K.x);
 float nt=smoothstep(.02,-.14,mu);col+=nt*uEopt.x*(1.-.86*K.x)*(pow(L.a,1.8)*vec3(1.,.60,.26)*1.0+pow(L.a,6.)*vec3(1.,.86,.62)*1.6);col+=uEopt.y*mix(alb*.6+vec3(.002,.004,.008),vec3(.20,.24,.30)*(.5+.5*K.y),K.x);
 vec3 dd=normalize(d);vec4 A=airAt(dd);return min(col*viewT(A.w,acos(clamp(-dd.y,-1.,1.)))+A.rgb,vec3(200.));}
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.yzx+33.33);return fract((p.x+p.y)*p.z);}
vec3 stars(vec3 d,float px){vec3 c=vec3(0);vec3 a=abs(d);vec3 q=a.x>a.y&&a.x>a.z?vec3(d.yz/d.x,a.x==d.x?1.:2.):a.y>a.z?vec3(d.xz/d.y,a.y==d.y?3.:4.):vec3(d.xy/d.z,a.z==d.z?5.:6.);
 for(int l=0;l<3;l++){float g=l==0?26.:l==1?70.:170.;vec2 p=q.xy*g,i=floor(p);vec3 s=vec3(i,q.z*17.+float(l)*31.);float m=h31(s);vec2 o=vec2(h31(s+3.1),h31(s+7.7))*.8+.1,e=(p-i-o)/g;float b=(l==0?1.8:l==1?.55:.18)*pow(h31(s+1.7),4.)+.02,r=max(px*.62,.00022);float k=exp(-dot(e,e)/(r*r));vec3 t=mix(vec3(1.,.74,.52),vec3(.66,.80,1.),h31(s+5.5));if(m<(l==2?.55:.6))c+=t*b*k*min(1.,3.2e-7/(r*r)*9.);}
 vec3 gp=normalize(vec3(.35,.62,-.70));float w=dot(d,gp),band=exp(-w*w*26.);vec4 n1=textureLod(tNse,q.xy*.9+q.z*.31,1.5),n2=textureLod(tNse,q.xy*2.7+q.z*.13,1.);float dust=smoothstep(.35,.75,n1.r*.7+n2.r*.3);c+=band*(.030+.055*dust)*vec3(.80,.85,1.)*(1.-.75*exp(-w*w*400.)*(1.-n2.r))*.35;return c;}
vec3 earthSky(vec3 d,vec3 cam,float px,bool sun){float an=acos(clamp(-d.y,-1.,1.));if(an<LB)return ground(d,cam,-1.);vec4 A=airAt(d);vec3 T=viewT(A.w,an),c=A.rgb+stars(d,px)*uEopt.z*T;if(sun){float m=dot(d,uSunDir),r=.00465*1.25;float e=acos(clamp(m,-1.,1.));c+=T*uSunE.y*0.+uSunE.z*(T*smoothstep(r,r*.82,e)+uSunC*vec3(1.,.82,.60)*(.0011*exp(-e*26.)+.010*exp(-e*150.)));}return c;}`;
const F_SKY = G_EARTH + `in vec2 uv;layout(location=0)out vec4 o;uniform mat3 uRay;uniform vec3 uCam;uniform float uPx;void main(){vec3 d=normalize(uRay*vec3(uv*2.-1.,1.));o=vec4(earthSky(d,uCam*.001,uPx,true),1e5);}`;
const F_ENV = G_EARTH + `in vec2 uv;out vec4 o;void main(){float p=(uv.x-.5)*6.28318531,q=(1.-uv.y)*3.14159265;vec3 d=vec3(sin(q)*cos(p),cos(q),sin(q)*sin(p));float an=acos(clamp(-d.y,-1.,1.));o=vec4(an<LB?ground(d,vec3(0),3.):airAt(d).rgb,1.);}`;
const F_NOISE = G_NOISE + `in vec2 uv;out vec4 o;void main(){vec2 u=uv;float f=pf(u,8.,7,1.);vec2 w=u+(vec2(pf(u,6.,4,11.),pf(u,6.,4,12.))-.5)*.09;float cloth=pr(w,5.,5,20.)*.6+pf(w,9.,6,24.)*.4;vec3 a=wor(w,13.,30.),b=wor(w,34.,31.);float foil=(a.z*.6+a.x*.7)*.62+(b.z*.5+b.x*.7)*.38;o=vec4(f,cloth,foil,pf(u,3.,5,44.));}`;
function buildEarth() {
  const rep = { wrap: gl.REPEAT, aniso: 8 }; TX.nse = bake(target(1024, 1024, gl.RGBA8, false, { ...rep, levels: 11 }), F_NOISE, {}, { mips: true, strips: 4 }).tex;
  const flow = bake(target(1024, 1024, gl.RG32F, false, { wrap: gl.REPEAT }), F_FLOW, {}, { strips: 32 }), S = window.SMALL ? 2048 : 6144; TX.cloud = bake(target(S, S, gl.RGBA8, false, { ...rep, levels: 13 - (S === 2048 ? 1 : 0) }), F_CLOUD, { tFlow: flow.tex }, { mips: true, strips: 48 }).tex;
  const Q = window.SMALL ? 2048 : 4096; TX.land = bake(target(Q, Q, gl.RGBA8, false, { ...rep, levels: 12 }), F_LAND, { uSea: .545 }, { mips: true, strips: 32 }).tex; gl.deleteTexture(flow.tex); gl.deleteFramebuffer(flow.fb);
  TX.od = bake(target(512, 128, gl.RGBA32F), F_OD, {}).tex; TX.vt = bake(target(4, 512, gl.RGBA16F), F_VIEWT, {}).tex; TX.airT = target(256, 512, gl.RGBA16F); TX.envT = target(512, 256, gl.RGBA16F, false, { levels: 9, wrapS: gl.REPEAT }); TX.pAir = program(FSQ, F_AIR); TX.pEnv = program(FSQ, F_ENV); TX.pSky = program(FSQ, F_SKY);
}
// sunlight reaching the orbit: reddened and cut off when the Sun is behind the air at the edge of the Earth
function sunColour(s) { let T = [0, 0, 0], n = 0; for (let k = -3; k <= 3; k++) { const el = Math.asin(clamp(s[1], -1, 1)) + k / 3.2 * .00465, mu = sin(el), b = RC * mu; let v = [1, 1, 1]; if (b < 0) { const m2 = RC * RC - b * b, m = sqrt(m2) - RE; if (m < 0) v = [0, 0, 0]; else if (m < 100) { const A = sqrt(6471 * 6471 - m2), D = [0, 0, 0], N = 60; for (let i = 0; i < N; i++) { const t = A * pow((i + .5) / N, 1.6) , dt = A * (pow((i + 1) / N, 1.6) - pow(i / N, 1.6)) * 2, h = sqrt(m2 + t * t) - RE; D[0] += exp(-h / 8) * dt; D[1] += exp(-h / 1.25) * dt; D[2] += max(0, 1 - abs(h - 25) / 15) * dt; } v = [0, 1, 2].map(i => exp(-([5.8e-3, 13.56e-3, 33.1e-3][i] * D[0] + 4e-3 * D[1] + [.65e-3, 1.88e-3, .085e-3][i] * D[2]))); } } const w = sqrt(1 - k * k / 12.5); T = add(T, v, w); n += w; } return mul(T, 1 / n); }
